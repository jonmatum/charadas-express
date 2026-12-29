import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createMatch,startTurn,markCard,finishTurn,turnInfo,leaderboard,wordFontSize} from '../src/game.mjs';
import {newTiltState,processTilt,calibrationStep,classify,gravitySample,gravityVector,canStartLandscape,portraitHold} from '../src/tilt.mjs';
const cards=['Gato','Perro','Tucán','Tortuga','Manzana','Limón','Soda','Mango'];
test('team order rotates fairly over multiple rounds with an immutable score',()=>{
 let m=createMatch({names:['Rojo','Azul','Verde'],rounds:2,duration:45,words:cards},()=>.4);
 const order=[];const old=m;
 while(turnInfo(m)){const info=turnInfo(m);order.push(info.team.name+':'+info.round);let t=startTurn(m,()=>.4);t=markCard(t,'correct');t=markCard(t,'passed');m=finishTurn(m,t)}
 assert.deepEqual(order,['Rojo:1','Azul:1','Verde:1','Rojo:2','Azul:2','Verde:2']);
 assert.ok(m.teams.every(t=>t.score===2&&t.turns===2));assert.equal(old.teams[0].score,0);assert.equal(leaderboard(m)[0].score,2)
});
test('many teams, deck recycle, duplicate finish protection and no duplicate card in turn',()=>{
 let m=createMatch({names:Array.from({length:12},(_,i)=>'Equipo '+(i+1)),rounds:2,duration:30,words:cards},()=>.3);
 let turn=startTurn(m,()=>.3);const seen=[];
 while(turn.card){seen.push(turn.card);turn=markCard(turn,'correct')}
 assert.equal(new Set(seen).size,cards.length);m=finishTurn(m,turn);const duplicate=finishTurn(m,turn);assert.equal(duplicate,m);
 for(let i=1;i<24;i++){let t=startTurn(m,()=>.3);assert.ok(t.card);m=finishTurn(m,markCard(t,'correct'))}
 assert.equal(m.turnIndex,24);assert.equal(turnInfo(m),null);
});
test('quick mode plays one round; unanswered words not scored',()=>{
 let m=createMatch({mode:'quick',names:[],rounds:5,duration:60,words:cards});const t=startTurn(m);m=finishTurn(m,t);assert.equal(m.teams[0].score,0);assert.equal(turnInfo(m),null);assert.equal(m.remaining.length,cards.length)
});
function simulate(sequence){let state=newTiltState();let now=0;let calibration={center:false,down:0,up:false,posture:'unknown'};const gestures=[];
 for(const [vector,count] of sequence)for(let i=0;i<count;i++){const event=processTilt(state,vector,now);now+=60;state=event.state;if(event.gesture)gestures.push({direction:event.gesture,posture:state.posture});calibration=calibrationStep(calibration,event)}
 return{gestures,calibration,state}
}
const neutral=(x,y)=>({x,y,z:0});
const tilt=(angle,side=1,y=0)=>{const r=angle*Math.PI/180;return{x:side*9.81*Math.cos(r),y,z:9.81*Math.sin(r)}};
test('landscape left and right use screen down for correct, up for pass',()=>{
 for(const side of [1,-1]){
   const r=simulate([[tilt(0,side),10],[tilt(30,side),4],[tilt(0,side),10],[tilt(-30,side),4]]);
   assert.deepEqual(r.gestures.map(g=>classify(g.direction,g.posture)),['correct','passed']);assert.equal(r.calibration.up,true);
 }
});
test('portrait and in-plane rotations cannot score',()=>{
 const portrait=simulate([[neutral(0,9.81),10],[{x:0,y:7,z:7},10],[{x:0,y:7,z:-7},10]]);
 assert.deepEqual(portrait.gestures,[]);
 const rotation=simulate([[tilt(0),10],[neutral(0,9.81),10],[tilt(0,-1),10]]);
 assert.equal(rotation.gestures.length,0);assert.equal(rotation.state.posture,'landscape');
 assert.equal(gravitySample({x:NaN,y:0,z:0}),null);
});
test('quick 24-degree gesture registers once and requires returning to center',()=>{
 const r=simulate([[tilt(0),8],[tilt(24),4],[tilt(55),15],[tilt(-55),15],[tilt(0),8],[tilt(-24),4]]);
 assert.deepEqual(r.gestures.map(g=>g.direction),[1,-1]);assert.ok(r.calibration.up);
});
test('minor movements, biased neutral and single-sample spikes are ignored',()=>{
 const r=simulate([[tilt(8),8],[tilt(19),6],[tilt(39),1],[tilt(8),8],[tilt(34),4],[tilt(8),9],[tilt(-20),4]]);
 assert.deepEqual(r.gestures.map(x=>x.direction),[1,-1]);
});
test('rotation to portrait or opposite edge invalidates an armed gesture',()=>{
 const r=simulate([[tilt(0),8],[neutral(0,9.81),1],[{x:0,y:7,z:7},7],[tilt(55,-1),5],[tilt(0,-1),8],[tilt(-30,-1),4]]);
 assert.deepEqual(r.gestures.map(x=>x.direction),[-1]);
});
test('steep 90-degree landscape gesture keeps established axis',()=>{
 const r=simulate([[tilt(0,-1),8],[tilt(90,-1),4],[tilt(0,-1),8],[tilt(-90,-1),4]]);
 assert.deepEqual(r.gestures.map(x=>x.direction),[1,-1]);
});
test('motion subtraction extracts gravity from hand acceleration',()=>{
 const vector=tilt(30);
 const linear={x:5,y:3,z:-8};
 const total={x:vector.x+linear.x,y:vector.y+linear.y,z:vector.z+linear.z};
 const gravity=gravityVector({accelerationIncludingGravity:total,acceleration:linear});
 assert.ok(Math.abs(gravitySample(gravity).angle-30)<.01);
 assert.deepEqual(gravityVector({accelerationIncludingGravity:vector}),vector);
 assert.equal(gravityVector({accelerationIncludingGravity:linear,acceleration:linear}),null);
 assert.equal(gravityVector({accelerationIncludingGravity:null}),null);
});
test('calibration confirms expected ordering, never learns a reversed sign',()=>{
 const r=simulate([[tilt(0),8],[tilt(-35),4],[tilt(0),8],[tilt(35),4],[tilt(0),8],[tilt(-35),4]]);
 assert.deepEqual(r.gestures.map(x=>x.direction),[-1,1,-1]);
 assert.equal(r.calibration.down,1);assert.equal(r.calibration.up,true);
 assert.equal(classify(1,'portrait'),null);
});
test('alignment gates viewport and stable physical landscape, with manual fallback',()=>{
 for(const status of ['active','waiting','checking','buttons','denied','unavailable'])assert.equal(canStartLandscape(false,status,true),false);
 assert.equal(canStartLandscape(true,'active',false),false);
 assert.equal(canStartLandscape(true,'active',true),true);
 assert.equal(canStartLandscape(true,'waiting',true),false);
 for(const status of ['buttons','denied','unavailable'])assert.equal(canStartLandscape(true,status,false),true);
});
test('font size bounded for narrow and landscape displays',()=>{assert.ok(wordFontSize(290,150,'Construir un castillo de arena')<=140);assert.ok(wordFontSize(700,190,'Tucán')>70);});
import {validateSavedMatch} from '../src/game.mjs';
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
const root=path.dirname(path.dirname(fileURLToPath(import.meta.url)));
test('ties share the same rank and invalid stored sessions are rejected',()=>{
 let match=createMatch({names:['Sol','Luna','Mar'],rounds:2,duration:30,words:cards});
 assert.deepEqual(leaderboard(match).map(t=>t.rank),[1,1,1]);assert.equal(validateSavedMatch(match),true);
 assert.equal(validateSavedMatch({...match,rounds:undefined}),false);
 assert.equal(validateSavedMatch({...match,turnIndex:1}),false);
 assert.equal(validateSavedMatch({...match,remaining:['Not in deck']}),false);
});
test('audio assets are distinct valid PCM WAV files and microphone permission is off',()=>{
 const files=['count','start','correct','pass','end','tick'];
 const bytes=files.map(f=>fs.readFileSync(path.join(root,'assets/sfx',f+'.wav')));
 for(const b of bytes){assert.equal(b.toString('ascii',0,4),'RIFF');assert.equal(b.toString('ascii',8,12),'WAVE');assert.equal(b.readUInt16LE(20),1);assert.equal(b.readUInt16LE(22),1);assert.ok(b.length>1000)}
 assert.equal(new Set(bytes.map(b=>b.toString('base64'))).size,6);
 const app=JSON.parse(fs.readFileSync(path.join(root,'app.json'),'utf8'));
 const audio=app.expo.plugins.find(x=>x[0]==='expo-audio')[1];assert.equal(audio.microphonePermission,false);assert.equal(audio.recordAudioAndroid,false);
 assert.ok(JSON.parse(fs.readFileSync(path.join(root,'src/decks.json'),'utf8')).every(d=>typeof d.icon==='string'&&!('emoji'in d)));
});

test('physical portrait only pauses after sustained reading; intentional tilt does not',()=>{
 let gate=portraitHold(null,{posture:'portrait'},0);assert.equal(gate.blocked,false);
 gate=portraitHold(gate.since,{posture:'portrait'},80);assert.equal(gate.blocked,false);
 gate=portraitHold(gate.since,{posture:'unknown'},120);assert.deepEqual(gate,{since:null,blocked:false});
 gate=portraitHold(gate.since,{posture:'portrait'},200);
 gate=portraitHold(gate.since,{posture:'portrait'},360);assert.equal(gate.blocked,true);
 assert.deepEqual(portraitHold(gate.since,{posture:'landscape'},400),{since:null,blocked:false});
});
