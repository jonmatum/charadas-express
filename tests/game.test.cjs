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
