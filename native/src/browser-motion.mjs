// W3C DeviceMotion uses acceleration opposing gravity: face-up Z is +g.
// Convert to the native engine's gravity convention (face-down +Z).
const finite=v=>v&&[v.x,v.y,v.z].every(Number.isFinite);
export function browserMotionVector(e){
 const v=e?.accelerationIncludingGravity;
 if(!finite(v))return null;
 const a=e.acceleration;
 const g=finite(a)?{x:v.x-a.x,y:v.y-a.y,z:v.z-a.z}:v;
 const n=Math.hypot(g.x,g.y,g.z);
 if(n<4||n>16)return null;
 return{x:-g.x,y:-g.y,z:-g.z};
}
// W3C intrinsic beta/gamma rotation: world vertical in device coordinates.
export function browserOrientationVector(e){
 if(!Number.isFinite(e?.beta)||!Number.isFinite(e?.gamma))return null;
 const b=e.beta*Math.PI/180,g=e.gamma*Math.PI/180;
 return{x:Math.cos(b)*Math.sin(g)*9.81,y:-Math.sin(b)*9.81,z:-Math.cos(b)*Math.cos(g)*9.81};
}
export async function requestBrowserMotion(win=globalThis.window){
 if(!win?.isSecureContext)return 'unavailable';
 const apis=[win.DeviceMotionEvent,win.DeviceOrientationEvent].filter(Boolean);
 if(!apis.length)return 'unavailable';
 // Call every permission function synchronously inside the trusted tap.
 const pending=apis.map(api=>{try{return typeof api.requestPermission==='function'?Promise.resolve(api.requestPermission()):Promise.resolve('granted')}catch{return Promise.resolve('denied')}});
 return (await Promise.allSettled(pending)).some(r=>r.status==='fulfilled'&&r.value==='granted')?'waiting':'denied';
}
export function subscribeBrowserMotion(onSample,win=globalThis.window,now=()=>Date.now()){
 let lastMotion=-Infinity,lastSample=-Infinity,lastSource='';
 function emit(vector,source){
   if(!vector)return;
   const t=now(),reset=lastSource!==source||t-lastSample>500;
   lastSource=source;lastSample=t;onSample(vector,reset,source);
 }
 function motion(e){const v=browserMotionVector(e);if(v){lastMotion=now();emit(v,'motion')}}
 function orientation(e){if(now()-lastMotion<450)return;emit(browserOrientationVector(e),'orientation')}
 win.addEventListener('devicemotion',motion,{passive:true});
 win.addEventListener('deviceorientation',orientation,{passive:true});
 return {remove(){win.removeEventListener('devicemotion',motion);win.removeEventListener('deviceorientation',orientation)}};
}

// Browsers may expose opposite physical gravity conventions (observed on
// Safari). Never infer a score from an uncalibrated browser source.
// A one-time center → screen-down → center → screen-up exercise learns the
// source's physical convention, without changing the fixed native mapping.
const PROFILE_KEY='charadas.web.gestures.v2';
export function readBrowserProfile(win=globalThis.window){
 try{const p=JSON.parse(win?.localStorage?.getItem(PROFILE_KEY)||'{}');
 return Object.fromEntries(Object.entries(p||{}).filter(([k,v])=>['motion','orientation'].includes(k)&&[1,-1].includes(v)))}catch{return {}}
}
export function saveBrowserDirection(profile,source,direction,win=globalThis.window){
 if(!['motion','orientation'].includes(source)||![1,-1].includes(direction))return profile;
 const next={...profile,[source]:direction};
 try{win?.localStorage?.setItem(PROFILE_KEY,JSON.stringify(next))}catch{}
 return next;
}
export function browserCalibrationStep(previous,event){
 if(event.sample?.posture==='portrait')return {posture:'portrait',center:false,down:0,up:false};
 const state={...previous};
 if(event.state.posture==='landscape')state.posture='landscape';
 if(event.neutral)state.center=true;
 if(!state.center||!event.gesture)return state;
 if(!state.down){state.down=event.gesture;return state}
 if(event.gesture===-state.down)state.up=true;
 return state;
}
export function browserGestureResult(direction,posture,source,profile){
 if(posture!=='landscape'||![1,-1].includes(direction)||![1,-1].includes(profile?.[source]))return null;
 return direction===profile[source]?'correct':'passed';
}
