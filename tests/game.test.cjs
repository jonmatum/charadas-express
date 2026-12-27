'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const vm=require('node:vm');
const fs=require('node:fs');
const path=require('node:path');
const html=fs.readFileSync(path.join(__dirname,'../index.html'),'utf8');
const script=html.match(/<script>([\s\S]*?)<\/script>/)[1];
function harness(){
  let now=10000,id=0;const timers=new Map();const nodes=new Map();
  class Element {
    constructor(){this.style={};this.dataset={};this.children=[];this.attributes={};this.textContent='';this.value='';this.handlers={};this.classList={add(){},remove(){},toggle(){}}}
    append(...children){this.children.push(...children)}
    replaceChildren(){this.children=[]}
    addEventListener(type,fn){this.handlers[type]=fn}
    setAttribute(key,val){this.attributes[key]=val}
    focus(){}
  }
  function element(key){if(!nodes.has(key))nodes.set(key,new Element());return nodes.get(key)}
  const document={getElementById:element,createElement:()=>new Element(),querySelectorAll:()=>element('decks').children,addEventListener(){},visibilityState:'visible'};
  const window={DeviceMotionEvent:function(){},addEventListener(){},scrollTo(){}};
  const env={document,window,DeviceMotionEvent:window.DeviceMotionEvent,navigator:{},matchMedia:()=>({matches:false}),performance:{now:()=>now},location:{protocol:'file:'},setInterval:(f,ms)=>{timers.set(++id,{f,ms,at:now+ms,repeat:true});return id},setTimeout:(f,ms)=>{timers.set(++id,{f,ms,at:now+ms});return id},clearInterval:id=>timers.delete(id),clearTimeout:id=>timers.delete(id)};
  vm.createContext(env);vm.runInContext(script,env);
  function advance(ms){const end=now+ms;while(true){const next=[...timers].sort((a,b)=>a[1].at-b[1].at)[0];if(!next||next[1].at>end)break;const [key,t]=next;now=t.at;if(t.repeat)t.at+=t.ms;else timers.delete(key);t.f()}now=end}
  return {run:(source)=>vm.runInContext(source,env),element,advance};
}
test('custom deck rejects fewer than two distinct cards; results track three unique cards',async()=>{
  const h=harness();assert.ok(h.run('allWords.length')>=300);assert.equal(h.element('decks').children.length,10);
  h.run("selected='custom'");h.element('customWords').value='Uno';await h.run('start()');assert.match(h.element('notice').textContent,/dos palabras/);
  h.element('customWords').value='Uno\nDos\nTres';h.element('duration').value='30';h.element('motionMode').value='buttons';await h.run('start()');h.advance(3000);
  assert.equal(h.run('phase'),'playing');const first=h.element('word').textContent;h.run("mark('correct')");h.advance(480);const second=h.element('word').textContent;assert.notEqual(first,second);h.run("mark('passed')");h.advance(480);h.run("mark('correct')");h.advance(480);
  assert.equal(h.run('phase'),'results');assert.equal(h.element('score').textContent,2);assert.equal(h.element('history').children.length,3);assert.equal(h.run('new Set(records.map(r=>r.word)).size'),3);
});
test('clock expires, and new round resets scores',async()=>{
  const h=harness();h.element('duration').value='30';h.element('motionMode').value='buttons';await h.run('start()');h.advance(3000);h.run("mark('correct')");h.advance(30000);
  assert.equal(h.run('phase'),'results');assert.equal(h.element('score').textContent,1);await h.run('start()');h.advance(3000);assert.equal(h.element('liveScore').textContent,'✓ 0');assert.equal(h.element('timer').textContent,'0:30');
});
test('synthetic motion counts once and rearms after neutral, supports pass',async()=>{
  const h=harness();h.element('motionMode').value='motion';h.element('duration').value='60';await h.run('start()');h.advance(3000);
  const sample=z=>h.run('motionHandler({accelerationIncludingGravity:{x:9,y:0,z:'+z+'}})');
  for(let i=0;i<6;i++){sample(0);h.advance(70)}for(let i=0;i<14;i++){sample(-7);h.advance(70)}
  assert.equal(h.run('records.length'),1);assert.equal(h.run('records[0].result'),'correct');
  for(let i=0;i<8;i++){sample(0);h.advance(70)}for(let i=0;i<5;i++){sample(7);h.advance(70)}
  assert.equal(h.run('records.length'),2);assert.equal(h.run('records[1].result'),'passed');
});
test('orientation fallback supports iPhone-style landscape tilt and single-score lock',async()=>{
  const h=harness();
  h.run('window.DeviceOrientationEvent=function(){}; window.DeviceMotionEvent=null');
  h.element('motionMode').value='motion';h.element('duration').value='60';await h.run('start()');
  const sample=(beta,gamma)=>h.run('orientationHandler({beta:'+beta+',gamma:'+gamma+'})');
  for(let i=0;i<12;i++){sample(0,90);h.advance(300)}
  assert.equal(h.run('phase'),'playing');
  for(let i=0;i<10;i++){sample(180,35);h.advance(75)}
  assert.equal(h.run('records.length'),1);assert.equal(h.run('records[0].result'),'correct');
  for(let i=0;i<10;i++){sample(0,90);h.advance(75)}
  for(let i=0;i<7;i++){sample(0,35);h.advance(75)}
  assert.equal(h.run('records.length'),2);assert.equal(h.run('records[1].result'),'passed');
});
test('requests both iOS permissions on the same tap and tolerates denial from one',async()=>{
  const h=harness();
  h.run("var calls=[]; var grant; window.DeviceOrientationEvent={requestPermission(){calls.push('orientation');return new Promise(r=>grant=r)}};window.DeviceMotionEvent={requestPermission(){calls.push('motion');return Promise.resolve('denied')}};mode='motion'");
  const pending=h.run('requestMotion()');
  assert.equal(h.run("calls.join(',')"),'orientation,motion');
  h.run("grant('granted')");assert.equal(await pending,true);
  h.run("window.DeviceOrientationEvent={requestPermission:()=>Promise.resolve('denied')}");
  assert.equal(await h.run('requestMotion()'),false);
  assert.equal(h.run('permissionState'),'denied');
});
test('install manifest has correct native icon sizes and offline assets',()=>{
  const manifest=JSON.parse(fs.readFileSync(path.join(__dirname,'../manifest.webmanifest'),'utf8'));
  assert.equal(manifest.display,'standalone');assert.equal(manifest.scope,'./');
  assert.match(html,/rel="apple-touch-icon"/);
  for(const icon of [...manifest.icons,{src:'apple-touch-icon.png',sizes:'180x180'}]){
    const data=fs.readFileSync(path.join(__dirname,'..',icon.src));
    const [width,height]=icon.sizes.split('x').map(Number);
    assert.equal(data.readUInt32BE(16),width);assert.equal(data.readUInt32BE(20),height);
    assert.ok(fs.readFileSync(path.join(__dirname,'../sw.js'),'utf8').includes(icon.src));
  }
});
test('guided physical-motion check uses the same gesture locks as gameplay',async()=>{
  const h=harness();h.element('motionMode').value='motion';await h.run('testMotion()');
  const sample=(z)=>h.run('motionHandler({accelerationIncludingGravity:{x:9,y:0,z:'+z+'}})');
  for(let i=0;i<6;i++){sample(0);h.advance(70)}
  assert.equal(h.run('testResults.center'),true);
  for(let i=0;i<7;i++){sample(-7);h.advance(70)}
  assert.equal(h.run('testResults.down'),true);assert.equal(h.run('testResults.up'),false);
  for(let i=0;i<10;i++){sample(7);h.advance(70)} // Must return center before second gesture.
  assert.equal(h.run('testResults.up'),false);
  for(let i=0;i<8;i++){sample(0);h.advance(70)}for(let i=0;i<6;i++){sample(7);h.advance(70)}
  assert.equal(h.run('testResults.up'),true);assert.match(h.element('sensorStatus').textContent,/Prueba completa/);
  assert.equal(h.run('records.length'),0);assert.equal(h.run('phase'),'home');
});
test('sound cues are distinct, unlock on user action and respect mute',async()=>{
  const h=harness();
  h.run("var frequencies=[];window.AudioContext=class{constructor(){this.state='running';this.currentTime=0;this.destination={}}createOscillator(){return {frequency:{setValueAtTime(v){frequencies.push(v)},exponentialRampToValueAtTime(){}},connect(){},start(){},stop(){},disconnect(){}}}createGain(){return {gain:{setValueAtTime(){},exponentialRampToValueAtTime(){}},connect(){},disconnect(){}}}}");
  h.run("unlockAudio();playSfx('correct');playSfx('passed');playSfx('time')");
  assert.equal(h.run('new Set(frequencies).size'),3);
  h.run("toggleSound();playSfx('correct')");assert.equal(h.run('frequencies.length'),3);
  assert.equal(h.element('soundToggle').attributes['aria-pressed'],'false');
});
test('portrait and both landscape grips trigger the same physical tilt and no in-plane rotation score',async()=>{
  const h=harness();h.element('motionMode').value='motion';h.element('duration').value='60';await h.run('start()');h.advance(3000);
  const sample=(x,y,z)=>h.run('motionHandler({accelerationIncludingGravity:{x:'+x+',y:'+y+',z:'+z+'}})');
  const series=(x,y,z,n=8)=>{for(let i=0;i<n;i++){sample(x,y,z);h.advance(70)}};
  series(0,9.81,0);assert.equal(h.run('posture'),'portrait');
  series(9.81,0,0);assert.equal(h.run('posture'),'landscape');assert.equal(h.run('records.length'),0);
  series(7,0,-7);assert.equal(h.run('records[0].result'),'correct');
  series(9.81,0,0,14);series(7,0,7);assert.equal(h.run('records[1].result'),'passed');
  series(-9.81,0,0,14);series(-7,0,-7);assert.equal(h.run('records[2].result'),'correct');
  series(0,9.81,0,14);assert.equal(h.run('posture'),'portrait');assert.equal(h.run('records.length'),3);
  series(0,7,7);assert.equal(h.run('records[3].result'),'passed');
});
test('guided test learns reverse sensor sign locally and maintains separate portrait calibration',async()=>{
  const h=harness();h.element('motionMode').value='motion';await h.run('testMotion()');
  const series=(x,y,z,n=9)=>{for(let i=0;i<n;i++){h.run('motionHandler({accelerationIncludingGravity:{x:'+x+',y:'+y+',z:'+z+'}})');h.advance(70)}};
  series(9.81,0,0);series(7,0,7); // user follows downward instruction; this device reports positive
  series(9.81,0,0,14);series(7,0,-7);
  assert.equal(h.run("calibrations['motion:landscape']"),1);assert.equal(h.run("calibrations['motion:portrait']"),undefined);
  h.element('duration').value='60';await h.run('start()');h.advance(3000);
  series(-9.81,0,0);series(-7,0,7);assert.equal(h.run('records[0].result'),'correct');
  series(0,9.81,0,14);series(0,7,-7);assert.equal(h.run('records[1].result'),'correct');
});
test('motion gravity takes precedence when orientation and motion are both delivered',async()=>{
  const h=harness();h.element('motionMode').value='motion';h.element('duration').value='60';await h.run('start()');h.advance(3000);
  for(let i=0;i<9;i++){h.run("motionHandler({accelerationIncludingGravity:{x:9.81,y:0,z:0}});orientationHandler({beta:90,gamma:0})");h.advance(70)}
  assert.equal(h.run('sensorSource'),'motion');assert.equal(h.run('posture'),'landscape');
  for(let i=0;i<7;i++){h.run("motionHandler({accelerationIncludingGravity:{x:7,y:0,z:-7}});orientationHandler({beta:0,gamma:35})");h.advance(70)}
  assert.equal(h.run('records.length'),1);assert.equal(h.run('records[0].result'),'correct');
});
test('font fitter chooses largest size that fits, and custom deck rejects oversized cards',async()=>{
 const h=harness();assert.equal(h.run('bestFontSize(14,144,x=>x<=67)'),67);assert.equal(h.run('bestFontSize(14,48,x=>x<=48)'),48);
 h.run("selected='custom'");h.element('customWords').value='W'.repeat(101)+'\nGato';await h.run('start()');assert.match(h.element('notice').textContent,/100 caracteres/);
});
