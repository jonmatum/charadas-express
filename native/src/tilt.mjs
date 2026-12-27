const clamp=(n,min,max)=>Math.max(min,Math.min(max,n));
export function gravitySample(vector){
 const {x,y,z}=vector||{};
 if(![x,y,z].every(Number.isFinite))return null;
 const norm=Math.hypot(x,y,z);
 // Expo DeviceMotion reports m/s²; normalize to the unit vector so the
 // classifier is invariant to orientation and works with +/- gravity units.
 if(norm<.2||norm>20)return null;
 const ux=x/norm,uy=y/norm;
 const posture=Math.abs(ux)>Math.abs(uy)*1.2?'landscape':Math.abs(uy)>Math.abs(ux)*1.2?'portrait':'unknown';
 return {angle:Math.asin(clamp(z/norm,-1,1))*180/Math.PI,posture};
}
export function newTiltState(){return {center:null,posture:'unknown',neutralSince:null,armed:false,direction:0,since:null,lastGesture:-Infinity}}
export function processTilt(previous,vector,now){
 const sample=gravitySample(vector);
 if(!sample)return {state:previous,gesture:0,neutral:false,sample:null};
 let state={...previous};const {angle,posture}=sample;
 if(Math.abs(angle)<=20&&posture!=='unknown'&&posture!==state.posture){
   state={...newTiltState(),posture,lastGesture:state.lastGesture};
 }
 if(state.center===null){
   if(Math.abs(angle)<=25){state.center=angle;state.neutralSince=now;state.posture=posture;}
   return {state,gesture:0,neutral:false,sample};
 }
 const delta=angle-state.center;
 if(Math.abs(delta)<=11){
   state.neutralSince=state.neutralSince??now;
   if(now-state.neutralSince>=160&&now-state.lastGesture>=350){state.armed=true;state.center=state.center*.97+angle*.03;}
   state.direction=0;state.since=null;
   return {state,gesture:0,neutral:state.armed,sample};
 }
 state.neutralSince=null;
 if(!state.armed||now-state.lastGesture<350)return {state,gesture:0,neutral:false,sample};
 const direction=delta>=27?1:delta<=-27?-1:0;
 if(!direction){state.direction=0;state.since=null;return {state,gesture:0,neutral:false,sample}}
 if(direction!==state.direction){state.direction=direction;state.since=now;return {state,gesture:0,neutral:false,sample}}
 if(state.since!==null&&now-state.since>=100){
   state.armed=false;state.lastGesture=now;state.direction=0;state.since=null;
   return {state,gesture:direction,neutral:false,sample};
 }
 return {state,gesture:0,neutral:false,sample};
}
export function calibrationStep(previous,event){
 let state={...previous};
 const pose=event.state.posture;
 if(pose!=='unknown'&&state.posture!=='unknown'&&pose!==state.posture)return {posture:pose,center:false,down:0,up:false};
 if(pose!=='unknown')state.posture=pose;
 if(event.neutral)state.center=true;
 if(!state.center||!event.gesture)return state;
 if(!state.down){state.down=event.gesture;return state}
 if(event.gesture===-state.down)state.up=true;
 return state;
}
export function classify(direction,posture,profile={}){
 const down=profile[posture]===1?1:-1;
 if(!direction)return null;
 return direction===down?'correct':'passed';
}
