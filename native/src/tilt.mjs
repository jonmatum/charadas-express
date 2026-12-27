const clamp=(n,min,max)=>Math.max(min,Math.min(max,n));
const valid=v=>v&&[v.x,v.y,v.z].every(Number.isFinite);
const rad=180/Math.PI;

// Native Expo reports (gravity + user acceleration) and user acceleration
// separately, in m/s². Subtract the latter so a quick hand movement does
// not masquerade as a tilt. Core Motion's gravity points down; Expo also
// corrects Android's accelerometer sign to match. +Z = screen toward floor.
export function gravityVector(event){
 const total=event?.accelerationIncludingGravity;
 if(!valid(total))return null;
 const linear=event?.acceleration;
 if(!valid(linear))return total;
 const difference={x:total.x-linear.x,y:total.y-linear.y,z:total.z-linear.z};
 // Reject impossible gravity, rather than falling back to noisy acceleration.
 const g=Math.hypot(difference.x,difference.y,difference.z);
 return g>=4&&g<=16?difference:null;
}
export function gravitySample(vector){
 if(!valid(vector))return null;
 const norm=Math.hypot(vector.x,vector.y,vector.z);
 if(norm<.2||norm>20)return null;
 const x=vector.x/norm,y=vector.y/norm,z=vector.z/norm;
 // Portrait is explicitly invalid even when the interface is landscape.
 // At large intentional tilts X approaches zero; retain the established side
 // as long as Y (rotation in the screen plane) stays small.
 const posture=Math.abs(y)>.40?'portrait':Math.abs(x)>.64?'landscape':'unknown';
 return {angle:Math.asin(clamp(z,-1,1))*rad,posture,side:Math.abs(x)>.28?Math.sign(x):0};
}
export function newTiltState(){return {center:null,posture:'unknown',side:0,neutralSince:null,armed:false,direction:0,since:null,lastGesture:-Infinity}}
const reset=(previous,posture='unknown')=>({...newTiltState(),posture,lastGesture:previous.lastGesture});
export function processTilt(previous,vector,now){
 const sample=gravitySample(vector);
 if(!sample)return {state:reset(previous),gesture:0,neutral:false,sample:null};
 const {angle,posture,side}=sample;
 let state={...previous};
 const neutralPose=posture==='landscape'&&Math.abs(angle)<=20&&side!==0;
 if(posture==='portrait'||(state.side&&side&&state.side!==side)){
   state=reset(state,posture);
   return {state,gesture:0,neutral:false,sample};
 }
 if(state.center===null){
   if(neutralPose){state.center=angle;state.neutralSince=now;state.posture='landscape';state.side=side;}
   return {state,gesture:0,neutral:false,sample};
 }
 const delta=angle-state.center;
 if(!state.armed&&neutralPose&&Math.abs(delta)>11){
   state.center=angle;state.neutralSince=now;state.direction=0;state.since=null;
   return {state,gesture:0,neutral:false,sample};
 }
 if(neutralPose&&Math.abs(delta)<=11){
   state.neutralSince=state.neutralSince??now;
   if(now-state.neutralSince>=120&&now-state.lastGesture>=280){
     state.armed=true;
     state.center=state.center*.98+angle*.02;
   }
   state.direction=0;state.since=null;
   return {state,gesture:0,neutral:state.armed,sample};
 }
 state.neutralSince=null;
 if(!state.armed||now-state.lastGesture<280)return {state,gesture:0,neutral:false,sample};
 const direction=delta>=22&&angle>=15?1:delta<=-22&&angle<=-15?-1:0;
 if(!direction){state.direction=0;state.since=null;return {state,gesture:0,neutral:false,sample}}
 if(direction!==state.direction){state.direction=direction;state.since=now;return {state,gesture:0,neutral:false,sample}}
 if(state.since!==null&&now-state.since>=60){
   state.armed=false;state.lastGesture=now;state.direction=0;state.since=null;
   return {state,gesture:direction,neutral:false,sample};
 }
 return {state,gesture:0,neutral:false,sample};
}
export function calibrationStep(previous,event){
 let state={...previous};
 if(event.sample?.posture==='portrait'){return {posture:'portrait',center:false,down:0,up:false}}
 if(event.state.posture==='landscape')state.posture='landscape';
 if(event.neutral)state.center=true;
 if(!state.center||!event.gesture)return state;
 if(event.gesture===1&&!state.down){state.down=1;return state}
 if(event.gesture===-1&&state.down===1)state.up=true;
 return state;
}
export function classify(direction,posture){
 if(posture!=='landscape')return null;
 return direction===1?'correct':direction===-1?'passed':null;
}
export const canStartLandscape=(landscape,sensorStatus,neutral)=>landscape&&
 (sensorStatus==='active'?neutral:['buttons','unavailable','denied'].includes(sensorStatus));

// Wait for stable portrait rather than pausing on a single transient sample.
export function portraitHold(since,sample,now){
 if(sample?.posture!=='portrait')return {since:null,blocked:false};
 const start=since??now;
 return {since:start,blocked:now-start>=160};
}
