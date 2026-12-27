import {test} from 'node:test';
import assert from 'node:assert/strict';
import {browserMotionVector,browserOrientationVector,requestBrowserMotion,subscribeBrowserMotion,browserCalibrationStep,browserGestureResult,readBrowserProfile,saveBrowserDirection} from '../src/browser-motion.mjs';
import {gravitySample,newTiltState,processTilt,classify} from '../src/tilt.mjs';
const approx=(a,b)=>assert.ok(Math.abs(a-b)<.01,`${a} != ${b}`);
test('W3C face-up gravity is positive Z; adapter maps screen-down correctly',()=>{
 assert.equal(gravitySample(browserMotionVector({accelerationIncludingGravity:{x:0,y:0,z:-9.81}})).angle,90);
 assert.equal(gravitySample(browserMotionVector({accelerationIncludingGravity:{x:0,y:0,z:9.81}})).angle,-90);
 assert.equal(browserMotionVector({accelerationIncludingGravity:{x:null,y:null,z:9}}),null);
 const g={x:7,y:0,z:-7},a={x:3,y:4,z:-2};
 const v=browserMotionVector({accelerationIncludingGravity:{x:g.x+a.x,y:g.y+a.y,z:g.z+a.z},acceleration:a});
 assert.deepEqual(v,{x:-7,y:-0,z:7});
});
test('orientation fallback normalizes both horizontal grips and pitch direction',()=>{
 for(const side of [-1,1]){
   let v=browserOrientationVector({beta:0,gamma:90*side});approx(gravitySample(v).angle,0);
   assert.equal(gravitySample(v).posture,'landscape');
   const up=browserOrientationVector({beta:0,gamma:60*side});approx(gravitySample(up).angle,-30);
   const down=browserOrientationVector({beta:180,gamma:-60*side});approx(gravitySample(down).angle,30);
   assert.equal(gravitySample(v).side,gravitySample(down).side);
 }
});
test('permission requests invoked synchronously; deny or insecure gets button fallback',async()=>{
 let n=0;
 const win={isSecureContext:true,DeviceMotionEvent:{requestPermission(){n++;return Promise.resolve('granted')}},DeviceOrientationEvent:{requestPermission(){n++;return Promise.resolve('denied')}}};
 const p=requestBrowserMotion(win);assert.equal(n,2);assert.equal(await p,'waiting');
 assert.equal(await requestBrowserMotion({isSecureContext:false}),'unavailable');
 assert.equal(await requestBrowserMotion({isSecureContext:true,DeviceMotionEvent:{requestPermission(){return 'denied'}}}),'denied');
 assert.equal(await requestBrowserMotion({isSecureContext:true}),'unavailable');
});
test('motion priority, source transitions, and stale readings reset the gesture state',()=>{
 let t=0;let calls=[];
 const win=new EventTarget();const sub=subscribeBrowserMotion((v,reset)=>calls.push({v,reset}),win,()=>t);
 function emit(type,data){const e=new Event(type);Object.assign(e,data);win.dispatchEvent(e)}
 emit('deviceorientation',{beta:0,gamma:90});assert.equal(calls[0].reset,true);
 t=50;emit('devicemotion',{accelerationIncludingGravity:{x:-9.81,y:0,z:0}});assert.equal(calls[1].reset,true);
 t=100;emit('deviceorientation',{beta:0,gamma:60});assert.equal(calls.length,2);
 t=600;emit('deviceorientation',{beta:0,gamma:90});assert.equal(calls[2].reset,true);
 t=640;emit('deviceorientation',{beta:0,gamma:60});assert.equal(calls[3].reset,false);
 t=1300;emit('deviceorientation',{beta:0,gamma:90});assert.equal(calls[4].reset,true);
 sub.remove();emit('deviceorientation',{beta:0,gamma:90});assert.equal(calls.length,5);
});
test('browser sensor normalization scores screen-down and up only after stable horizontal center',()=>{
 for(const side of [-1,1]){let s=newTiltState(),time=0;const results=[];
 for(const [angle,count] of [[0,8],[30,5],[0,8],[-30,5]]){
   const rad=angle*Math.PI/180;for(let i=0;i<count;i++){
     const direction=browserMotionVector({accelerationIncludingGravity:{x:-side*9.81*Math.cos(rad),y:0,z:-9.81*Math.sin(rad)}});
     const e=processTilt(s,direction,time);time+=60;s=e.state;if(e.gesture)results.push(classify(e.gesture,e.state.posture));
   }
 }
 assert.deepEqual(results,['correct','passed']);}
});

test('browser calibration learns either physical sign and isolates sensor sources',()=>{
 const memory=new Map(),win={localStorage:{getItem:k=>memory.get(k),setItem:(k,v)=>memory.set(k,v)}};
 for(const sign of [1,-1]){
   let c={posture:'unknown',center:false,down:0,up:false};
   const event=(gesture,neutral=false)=>({state:{posture:'landscape'},sample:{posture:'landscape'},gesture,neutral});
   assert.equal(browserGestureResult(sign,'landscape','motion',{}),null);
   c=browserCalibrationStep(c,event(0,true));c=browserCalibrationStep(c,event(sign));assert.equal(c.down,sign);
   c=browserCalibrationStep(c,event(sign));assert.equal(c.up,false);
   c=browserCalibrationStep(c,event(-sign));assert.equal(c.up,true);
   const profile=saveBrowserDirection({},'motion',c.down,win);assert.deepEqual(readBrowserProfile(win),profile);
   assert.equal(browserGestureResult(sign,'landscape','motion',profile),'correct');
   assert.equal(browserGestureResult(-sign,'landscape','motion',profile),'passed');
   assert.equal(browserGestureResult(sign,'landscape','orientation',profile),null);
   assert.equal(browserGestureResult(sign,'portrait','motion',profile),null);
 }
});
