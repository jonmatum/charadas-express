const assert=require('node:assert/strict');
const pw=require('playwright')[process.env.QA_BROWSER||'chromium'];
const http=require('node:http'),fs=require('node:fs'),path=require('node:path');
const root=path.resolve(__dirname,'../dist-web');
const base=process.env.PWA_BASE_PATH||'';
const shotDir=path.resolve(__dirname,'../qa-output');fs.mkdirSync(shotDir,{recursive:true});
const types={'.html':'text/html','.js':'application/javascript','.png':'image/png','.ttf':'font/ttf','.wav':'audio/wav','.ico':'image/x-icon','.webmanifest':'application/manifest+json','.json':'application/json'};
(async()=>{
 const server=http.createServer((req,res)=>{const url=new URL(req.url,'http://localhost');const rel=decodeURIComponent(url.pathname.slice(base.length));if(base&&!url.pathname.startsWith(base+'/')){res.statusCode=404;res.end();return}const p=path.join(root,rel==='/'?'index.html':rel);if(!fs.existsSync(p)||!fs.statSync(p).isFile()){res.statusCode=404;res.end();return}res.setHeader('Content-Type',types[path.extname(p)]||'application/octet-stream');res.end(fs.readFileSync(p));});
 await new Promise((r,j)=>{server.once('error',j);server.listen(0,'127.0.0.1',r)});
 const browser=await pw.launch({...(process.env.QA_CHROMIUM_PATH?{executablePath:process.env.QA_CHROMIUM_PATH,args:['--no-sandbox','--disable-dev-shm-usage','--disable-gpu']}:{}),headless:true});
 const page=await browser.newPage({viewport:{width:390,height:844},deviceScaleFactor:2,isMobile:true,hasTouch:true});
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.addInitScript(()=>{window.sfxEvents=[];const fn=AudioBufferSourceNode.prototype.start;AudioBufferSourceNode.prototype.start=function(...args){const event={src:this.buffer?.length,context:this.context.state};const result=fn.apply(this,args);window.sfxEvents.push({...event,resolved:true});return result}});
 await page.goto('http://127.0.0.1:'+server.address().port+base+'/',{waitUntil:'networkidle'});
 await page.getByText('Preparar partida',{exact:true}).waitFor();
 const manifest=await (await page.request.get('http://127.0.0.1:'+server.address().port+base+'/manifest.webmanifest')).json();
 assert.equal(manifest.display,'standalone');assert.equal(manifest.orientation,'landscape');assert.deepEqual(manifest.icons.map(i=>i.sizes),['192x192','512x512']);
 for(const icon of manifest.icons)assert.equal((await page.request.get('http://127.0.0.1:'+server.address().port+base+'/'+icon.src)).status(),200);
 assert.equal(await page.locator('link[rel=apple-touch-icon]').count(),1);
 await page.screenshot({path:path.join(shotDir,'home-390x844.png')});
 const viewportCheck=async(width,height,labels)=>{
   await page.setViewportSize({width,height});await page.waitForTimeout(180);
   const dims=await page.evaluate(()=>({w:innerWidth,h:innerHeight,scroll:document.documentElement.scrollWidth}));
   assert.ok(dims.scroll<=dims.w+1,'Horizontal overflow '+width+'x'+height);
   for(const label of labels){const l=page.getByRole('button',{name:label,exact:true});const b=await l.boundingBox();assert.ok(b&&b.x>=-1&&b.y>=-1&&b.x+b.width<=width+1&&b.y+b.height<=height+1&&b.height>=43,'Out of viewport or small target: '+label+' '+width+'x'+height+' '+JSON.stringify(b))}
 };
 for(const [w,h] of [[320,568],[390,844],[844,390],[667,250],[768,1024],[1440,900]])await viewportCheck(w,h,['Preparar partida']);
 await page.setViewportSize({width:390,height:844});
 console.log('Setup layout verified at six viewport sizes');
 // Three teams and two rounds, with a deterministic custom deck.
 await page.getByRole('switch',{name:'Movimiento'}).click();
 await page.getByRole('button',{name:'Agregar equipo (2/12)'}).click();
 await page.getByLabel('Nombre del equipo 1').fill('Sol');
 await page.getByLabel('Nombre del equipo 2').fill('Luna');
 await page.getByLabel('Nombre del equipo 3').fill('Mar');
 await page.getByText('Personalizada',{exact:true}).click();
 await page.getByLabel('Palabras personalizadas').fill('Gato\nTucán\nConstruir un castillo de arena en la playa\nCocodrilo\nBicicleta');
 await page.getByText('30 s',{exact:true}).click();
 await page.getByRole('radio',{name:'2',exact:true}).click();
 await page.getByRole('button',{name:'Preparar partida'}).click();
 const results=[];
 for(let i=0;i<6;i++){
  const expected=['Sol','Luna','Mar'][i%3];
  await page.getByText('LE TOCA A',{exact:true}).waitFor();
  await page.getByText(expected,{exact:true}).first().waitFor();
  await page.getByRole('button',{name:'Empezar turno'}).click();
  await page.getByRole('button',{name:'Acerté'}).waitFor();
  if(i===0){
    await page.getByText('Girá el teléfono',{exact:true}).waitFor();
    const timer=await page.getByLabel(/Tiempo restante/).getAttribute('aria-label');
    for(const [w,h] of [[320,568],[390,844]])await viewportCheck(w,h,['Pasar','Acerté','Terminar turno']);
    assert.equal(await page.getByRole('button',{name:'Acerté'}).getAttribute('aria-disabled'),'true');
    await page.waitForTimeout(1500);
    assert.equal(await page.getByLabel(/Tiempo restante/).getAttribute('aria-label'),timer);
    console.log('Portrait start holds timer and disables scoring');
  }
  await page.setViewportSize({width:844,height:390});
  await page.waitForFunction(()=>document.querySelector('[aria-label="Acerté"]')?.getAttribute('aria-disabled')!=='true');
  await page.waitForTimeout(100);
  if(i===0){
   for(const [w,h] of [[568,320],[667,250],[844,390],[1024,768]])await viewportCheck(w,h,['Pasar','Acerté','Terminar turno']);
   await page.setViewportSize({width:844,height:390});
   await page.screenshot({path:path.join(shotDir,'play-844x390.png')});
   console.log('Round controls fit four landscape viewport sizes');
   await page.setViewportSize({width:390,height:844});
   await page.getByText('Girá el teléfono',{exact:true}).waitFor();
   assert.equal(await page.getByRole('button',{name:'Pasar'}).getAttribute('aria-disabled'),'true');
   const rotatedTimer=await page.getByLabel(/Tiempo restante/).getAttribute('aria-label');
   await page.waitForTimeout(1200);
   assert.equal(await page.getByLabel(/Tiempo restante/).getAttribute('aria-label'),rotatedTimer);
   await page.setViewportSize({width:844,height:390});
   await page.getByRole('button',{name:'Continuar'}).click();
   console.log('Rotation during round pauses timer and prevents scoring until explicit resume');
   await page.evaluate(()=>{Object.defineProperty(document,'visibilityState',{value:'hidden',configurable:true});document.dispatchEvent(new Event('visibilitychange'))});
   await page.getByRole('button',{name:'Continuar'}).waitFor();const before=await page.getByLabel(/Tiempo restante/).getAttribute('aria-label');await page.waitForTimeout(1200);
   assert.equal(await page.getByLabel(/Tiempo restante/).getAttribute('aria-label'),before,'Timer advanced while paused');
   await page.evaluate(()=>{Object.defineProperty(document,'visibilityState',{value:'visible',configurable:true});document.dispatchEvent(new Event('visibilitychange'))});
   await page.getByRole('button',{name:'Continuar'}).click();
   console.log('AppState interruption pauses the timer and resumes on explicit tap');
  }
  if(i===1){
   await page.getByRole('button',{name:'Silenciar efectos'}).click();
   var mutedCount=await page.evaluate(()=>window.sfxEvents.length);
  }if(i===2){await page.getByRole('button',{name:'Activar efectos'}).click()}
  await page.getByRole('button',{name:'Acerté'}).click();
  await page.waitForTimeout(420);
  await page.getByRole('button',{name:'Pasar'}).click();
  await page.waitForTimeout(420);
  await page.getByRole('button',{name:'Terminar turno'}).click();
  await page.getByText('Resultado del turno',{exact:true}).waitFor();
  const body=await page.locator('body').innerText();
  assert.match(body,/1 tarjeta pasada/);assert.match(body,/Aciertos/);
  if(i===1){assert.equal(await page.evaluate(()=>window.sfxEvents.length),mutedCount,'Mute failed');console.log('Mute verified')}
  results.push(expected);
  await page.setViewportSize({width:390,height:844});
  await page.getByRole('button',{name:i===5?'Ver clasificación final':'Siguiente equipo'}).click();
 }
 await page.getByText('Clasificación final',{exact:true}).waitFor();
 await page.getByText('¡Empate!',{exact:true}).waitFor();
 await page.screenshot({path:path.join(shotDir,'leaderboard.png')});
 console.log('Team sequence',results.join(', '),'tie verified');
 const sounds=await page.evaluate(()=>window.sfxEvents);assert.ok(sounds.filter(s=>s.resolved).length>3,'No successful playback attempts');assert.ok(new Set(sounds.filter(s=>s.resolved).map(s=>s.src)).size>=4,'Missing distinct audio cues');console.log('Decoded web audio playback calls:',sounds.filter(s=>s.resolved).length);
 console.log('Page errors',errors);
 assert.deepEqual(errors,[]);
 await page.reload();await page.getByRole('button',{name:'Ver resultado'}).waitFor();await page.getByRole('button',{name:'Ver resultado'}).click();await page.getByText('Clasificación final',{exact:true}).waitFor();
 console.log('Persistence verified');
 await page.evaluate(()=>navigator.serviceWorker.ready);
 await page.waitForFunction(()=>!!navigator.serviceWorker.controller);
 await page.context().setOffline(true);
 await page.reload({waitUntil:'networkidle'});
 await page.getByRole('button',{name:'Ver resultado'}).waitFor();
 await page.getByRole('button',{name:'Ver resultado'}).click();
 await page.getByText('Clasificación final',{exact:true}).waitFor();
 console.log('PWA offline reload retained match and cached application shell');
 // The root service worker must not return the app shell for unrelated
 // nested preview routes. Restore connectivity and verify network 404.
 await page.context().setOffline(false);
 const nested=await page.goto('http://127.0.0.1:'+server.address().port+base+'/not-a-game-route/',{waitUntil:'networkidle'});
 assert.equal(nested.status(),404,'Parent PWA intercepted a nested site');
 await page.goto('http://127.0.0.1:'+server.address().port+base+'/',{waitUntil:'networkidle'});
 await page.getByRole('button',{name:'Ver resultado'}).click();
 await page.getByText('Clasificación final',{exact:true}).waitFor();
 await page.context().setOffline(true);
 console.log('Service worker does not intercept unrelated child navigation');

 await page.getByRole('button',{name:'Nueva partida'}).click();
 await page.getByText('Rápida',{exact:true}).click();await page.getByText('Personalizada',{exact:true}).click();
 const long1='W'.repeat(100),long2='Construir un castillo de arena gigantesco con una pala y un balde en la playa';
 await page.getByLabel('Palabras personalizadas').fill(long1+'\n'+long2);await page.getByText('30 s',{exact:true}).click();
 await page.getByRole('button',{name:'Preparar partida'}).click();await page.getByRole('button',{name:'Empezar turno'}).click();
 await page.setViewportSize({width:844,height:390});
 await page.waitForFunction(()=>document.querySelector('[aria-label="Acerté"]')?.getAttribute('aria-disabled')!=='true');
 for(let i=0;i<2;i++){
   for(const [w,h] of [[568,320],[667,250],[844,390],[1024,768]]){
    await viewportCheck(w,h,['Pasar','Acerté','Terminar turno']);
    const word=page.getByText(i===0?new RegExp('^('+long1+'|'+long2+')$'):new RegExp('^('+long1+'|'+long2+')$'));
    await word.waitFor();
    const geometry=await word.evaluate(e=>({scrollHeight:e.scrollHeight,clientHeight:e.clientHeight,scrollWidth:e.scrollWidth,clientWidth:e.clientWidth}));
    assert.ok(geometry.scrollHeight<=geometry.clientHeight+2&&geometry.scrollWidth<=geometry.clientWidth+2,'Long card overflow at '+w+'x'+h+' '+JSON.stringify(geometry));
   }
   await page.getByRole('button',{name:'Acerté'}).click();await page.waitForTimeout(420);
 }
 console.log('Extreme 100-character cards fit four landscape viewports each, entirely offline');
 assert.ok((await page.evaluate(()=>window.sfxEvents)).some(s=>s.resolved&&s.context==='running'),'Offline audio cues did not start');
 await page.context().setOffline(false);
 assert.deepEqual(errors,[]);
 await page.close();
 // Two browser implementations can report opposite raw Z signs. Calibrate and
 // exercise both, then reload to verify that the learned mapping is retained.
 for(const rawSign of [1,-1]){
   const sensorPage=await browser.newPage({viewport:{width:844,height:390},isMobile:true,hasTouch:true});
   await sensorPage.addInitScript(()=>{
     window.requestedSensors=[];Object.defineProperty(DeviceMotionEvent,'requestPermission',{value:()=>{window.requestedSensors.push('motion');return Promise.resolve('granted')}});
     Object.defineProperty(DeviceOrientationEvent,'requestPermission',{value:()=>{window.requestedSensors.push('orientation');return Promise.resolve('granted')}});
   });
   const samples=async(angle,count=5,side=1)=>{for(let i=0;i<count;i++){await sensorPage.evaluate(({angle,side,rawSign})=>{const r=angle*Math.PI/180;const e=new Event('devicemotion');Object.defineProperties(e,{accelerationIncludingGravity:{value:{x:-side*9.81*Math.cos(r),y:0,z:-rawSign*9.81*Math.sin(r)}},acceleration:{value:{x:0,y:0,z:0}}});window.dispatchEvent(e)},{angle,side,rawSign});await sensorPage.waitForTimeout(65)}};
   async function setup(){await sensorPage.getByText('Rápida',{exact:true}).click();await sensorPage.getByRole('button',{name:'Preparar partida'}).click();await sensorPage.getByRole('button',{name:'Empezar turno'}).click();}
   async function verifyGestures(){
     await samples(0,8);await samples(35,5);await sensorPage.getByText('Correcto',{exact:true}).waitFor();
     await sensorPage.waitForTimeout(400);await samples(0,8);await samples(-35,5);await sensorPage.getByText('Siguiente',{exact:true}).waitFor();
     await sensorPage.waitForTimeout(400);await sensorPage.getByRole('button',{name:'Terminar turno'}).click();
     await sensorPage.getByText('Resultado del turno',{exact:true}).waitFor();assert.match(await sensorPage.locator('body').innerText(),/1 tarjeta pasada/);
   }
   await sensorPage.goto('http://127.0.0.1:'+server.address().port+base+'/',{waitUntil:'networkidle'});
   await setup();await sensorPage.getByText('Listos…',{exact:true}).waitFor();
   await samples(0,8);await sensorPage.getByText('Abajo',{exact:true}).waitFor();
   for(const [w,h] of [[568,320],[667,250],[844,390],[1024,768]]){
     await sensorPage.setViewportSize({width:w,height:h});await sensorPage.waitForTimeout(70);
     const word=await sensorPage.getByText('Abajo',{exact:true}).boundingBox(),btn=await sensorPage.getByRole('button',{name:'Jugar con botones'}).boundingBox();
     assert.ok(word.height>=35&&btn.y>=0&&btn.y+btn.height<=h+1,'Calibration UI too small '+w+'x'+h);
   }
   await sensorPage.setViewportSize({width:844,height:390});await samples(0,8);
   await samples(35,5);await sensorPage.getByText('Arriba',{exact:true}).waitFor();
   await samples(0,8);await samples(-35,5);await samples(0,8);
   await sensorPage.waitForFunction(()=>document.querySelector('[aria-label="Acerté"]')?.getAttribute('aria-disabled')!=='true');
   assert.deepEqual(await sensorPage.evaluate(()=>window.requestedSensors),['motion','orientation']);
   assert.equal(await sensorPage.evaluate(()=>JSON.parse(localStorage.getItem('charadas.web.gestures.v2')).motion),rawSign);
   await verifyGestures();
   await sensorPage.reload({waitUntil:'networkidle'});await setup();await sensorPage.getByText('Listos…',{exact:true}).waitFor();await samples(0,8);
   await sensorPage.waitForFunction(()=>document.querySelector('[aria-label="Acerté"]')?.getAttribute('aria-disabled')!=='true');
   assert.equal(await sensorPage.getByText('Calibración rápida (una vez)',{exact:true}).count(),0);
   await verifyGestures();
   console.log('Browser calibration, actual DeviceMotion events, both gesture signs and reload persisted:',rawSign);
   await sensorPage.close();
 }
 const deniedPage=await browser.newPage({viewport:{width:844,height:390},isMobile:true,hasTouch:true});
 await deniedPage.addInitScript(()=>{Object.defineProperty(DeviceMotionEvent,'requestPermission',{value:()=>Promise.resolve('denied')});Object.defineProperty(DeviceOrientationEvent,'requestPermission',{value:()=>Promise.resolve('denied')})});
 await deniedPage.goto('http://127.0.0.1:'+server.address().port+base+'/',{waitUntil:'networkidle'});
 await deniedPage.getByText('Rápida',{exact:true}).click();await deniedPage.getByRole('button',{name:'Preparar partida'}).click();await deniedPage.getByRole('button',{name:'Empezar turno'}).click();
 await deniedPage.waitForFunction(()=>document.querySelector('[aria-label="Acerté"]')?.getAttribute('aria-disabled')!=='true');
 await deniedPage.getByRole('button',{name:'Acerté'}).click();await deniedPage.getByText('Correcto',{exact:true}).waitFor();
 console.log('Denied permission falls back to working manual controls');
 await deniedPage.close();
 const installPage=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
 await installPage.addInitScript(()=>{window.installedCalled=0;Object.defineProperty(navigator,'install',{value:()=>{window.installedCalled++;return Promise.resolve({installed:true})}})});
 await installPage.goto('http://127.0.0.1:'+server.address().port+base+'/',{waitUntil:'networkidle'});
 await installPage.getByRole('button',{name:'Instalar aplicación'}).click();
 assert.equal(await installPage.evaluate(()=>window.installedCalled),1);
 console.log('Browser-supported install API runs from button tap');
 await installPage.close();
 await browser.close();server.close();
})().catch(e=>{console.error(e);process.exit(1)})
