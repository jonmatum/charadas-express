'use strict';
const PREFIX='charadas-pwa-next:'+self.registration.scope+':';
const CACHE=PREFIX+"8b41f99b6b4a360e";
const FILES=["./_expo/static/js/web/index-140c356e09d8c944623e35ab38f00854.js","./assets/assets/icon.f748ee9787d97e20acaf768bbb1b1c13.png","./assets/node_modules/@expo/vector-icons/build/vendor/react-native-vector-icons/Fonts/Ionicons.b4eb097d35f44ed943676fd56f6bdc51.ttf","./favicon.ico","./icons/icon-180.png","./icons/icon-192.png","./icons/icon-512.png","./index.html","./manifest.webmanifest","./metadata.json","./sounds/correct.wav","./sounds/count.wav","./sounds/end.wav","./sounds/pass.wav","./sounds/start.wav","./sounds/tick.wav"];
const SCOPE=new URL(self.registration.scope);
const ASSETS=new Set(FILES.map(file=>new URL(file,SCOPE).href));
self.addEventListener('install',event=>event.waitUntil(caches.open(CACHE).then(cache=>cache.addAll(FILES))));
self.addEventListener('activate',event=>event.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith(PREFIX)&&k!==CACHE).map(k=>caches.delete(k)))).then(()=>self.clients.claim())));
self.addEventListener('fetch',event=>{
 const req=event.request,url=new URL(req.url);
 if(req.method!=='GET'||url.origin!==self.location.origin||!url.href.startsWith(self.registration.scope))return;
 // A root-scoped worker must not answer navigation or assets from isolated preview paths.
 const shell=url.pathname===SCOPE.pathname||url.pathname===new URL('index.html',SCOPE).pathname;
 if(req.mode==='navigate'?!shell:!ASSETS.has(url.href))return;
 event.respondWith(caches.open(CACHE).then(async cache=>{
   if(req.mode==='navigate')return (await cache.match('./index.html'))||fetch(req);
   const hit=await cache.match(req);if(hit)return hit;
   return fetch(req);
 }));
});
