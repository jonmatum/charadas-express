const names=['count','start','correct','pass','end','tick'];

// A single AudioContext, synchronously resumed by the user's tap, plays the
// same short local PCM WAV cues as native. No autoplay, remote audio or mic.
export function createBrowserAudio(win=globalThis.window){
 let ctx,ready=null;
 const buffers=new Map();
 function unlock(){
   const C=win?.AudioContext||win?.webkitAudioContext;
   if(!C)return;
   try{
     ctx??=new C();
     if(ctx.state!=='running')ctx.resume().catch(()=>{});
     if(!ready){
       ready=Promise.all(names.map(async name=>{
         try{
           const response=await win.fetch(new URL('sounds/'+name+'.wav',win.location.href));
           if(!response.ok)return;
           const data=await response.arrayBuffer();
           const decoded=await ctx.decodeAudioData(data);
           buffers.set(name,decoded);
         }catch{}
       }));
     }
   }catch{}
 }
 function play(name){
   if(!ctx)return;
   const started=Date.now();
   const playNow=()=>{if(ctx?.state!=='running'||!buffers.has(name))return;
     try{const node=ctx.createBufferSource(),gain=ctx.createGain();node.buffer=buffers.get(name);gain.gain.value=.95;node.connect(gain);gain.connect(ctx.destination);node.onended=()=>{node.disconnect();gain.disconnect()};node.start()}catch{}
   };
   if(buffers.has(name))playNow();else ready?.then(()=>{if(Date.now()-started<300)playNow()});
 }
 return {unlock,play};
}
