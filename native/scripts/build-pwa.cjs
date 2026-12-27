const fs=require('node:fs');
const path=require('node:path');
const crypto=require('node:crypto');
const {spawnSync}=require('node:child_process');
const root=path.resolve(__dirname,'..');
const out=path.join(root,'dist-web');
const base=process.env.PWA_BASE_PATH||'';
if(base&&(!/^\/[a-zA-Z0-9_/-]+$/.test(base)||base.endsWith('/')))throw new Error('PWA_BASE_PATH must be an absolute URL path, without a trailing slash');
const expo=spawnSync(process.execPath,[require.resolve('expo/bin/cli'),'export','--platform','web','--output-dir',out],{cwd:root,stdio:'inherit',env:{...process.env,CI:'1'}});
if(expo.status!==0)process.exit(expo.status||1);
fs.cpSync(path.join(root,'pwa/icons'),path.join(out,'icons'),{recursive:true});
fs.cpSync(path.join(root,'assets/sfx'),path.join(out,'sounds'),{recursive:true});
const manifest={id:'./',name:'Charadas Express',short_name:'Charadas',lang:'es',description:'Charadas familiares, sin cuentas ni anuncios.',start_url:'./',scope:'./',display:'standalone',orientation:'landscape',background_color:'#14152b',theme_color:'#14152b',icons:[192,512].map(n=>({src:'icons/icon-'+n+'.png',type:'image/png',sizes:n+'x'+n,purpose:'any'}))};
fs.writeFileSync(path.join(out,'manifest.webmanifest'),JSON.stringify(manifest,null,2)+'\n');
// Expo's generated shell gets install links and safe-area support. No inline external resources.
const htmlPath=path.join(out,'index.html');
let html=fs.readFileSync(htmlPath,'utf8').replace(/<html lang="en">/i,'<html lang="es">').replace(/<meta name="viewport"[^>]*>/i,'<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">');
if(!html.includes('viewport-fit=cover'))html=html.replace('</head>','<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover"></head>');
html=html.replace('</head>','<meta name="theme-color" content="#14152b"><meta name="apple-mobile-web-app-capable" content="yes"><meta name="apple-mobile-web-app-title" content="Charadas"><meta name="apple-mobile-web-app-status-bar-style" content="black-translucent"><link rel="manifest" href="./manifest.webmanifest"><link rel="apple-touch-icon" href="./icons/icon-180.png"><style>html,body,#root{height:100%;background:#14152b}body{overscroll-behavior:none}</style></head>');
html=html.replace('</body>', '<script>if("serviceWorker" in navigator)window.addEventListener("load",()=>navigator.serviceWorker.register("./sw.js").catch(()=>{}));</script></body>');
fs.writeFileSync(htmlPath,html);
function walk(dir){return fs.readdirSync(dir,{withFileTypes:true}).flatMap(entry=>entry.isDirectory()?walk(path.join(dir,entry.name)):[path.join(dir,entry.name)])}
const files=walk(out).filter(f=>!f.endsWith('.map')&&!f.endsWith('/sw.js')).map(f=>path.relative(out,f).split(path.sep).join('/')).sort();
const hash=crypto.createHash('sha256');
for(const f of files){hash.update(f);hash.update(fs.readFileSync(path.join(out,f)))}
const revision=hash.digest('hex').slice(0,16);
// Different scope prefix from the legacy Pages app; don't clear its caches.
const worker=`'use strict';
const PREFIX='charadas-pwa-next:'+self.registration.scope+':';
const CACHE=PREFIX+${JSON.stringify(revision)};
const FILES=${JSON.stringify(files.map(f=>'./'+f))};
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
`;
fs.writeFileSync(path.join(out,'sw.js'),worker);
fs.writeFileSync(path.join(out,'.nojekyll'),'');
console.log('PWA ready:',files.length,'precache assets, revision',revision,'base',base||'/');
