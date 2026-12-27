const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const root=path.resolve(__dirname,'..');
const read=f=>fs.readFileSync(path.join(root,f),'utf8');
test('production manifest and shell match GitHub Pages base path',()=>{
 const manifest=JSON.parse(read('manifest.webmanifest')),html=read('index.html');
 assert.equal(manifest.scope,'./');assert.equal(manifest.start_url,'./');
 assert.equal(manifest.display,'standalone');assert.equal(manifest.orientation,'landscape');
 assert.match(html,/viewport-fit=cover/);assert.match(html,/lang="es"/);
 assert.match(html,/apple-touch-icon/);
 for(const icon of manifest.icons)assert.ok(fs.existsSync(path.join(root,icon.src)));
 const js=html.match(/src="\/charadas-express\/([^"]+\.js)"/);
 assert.ok(js&&fs.statSync(path.join(root,js[1])).size>0,'main bundle missing');
});
test('offline precache includes every declared local resource including original WAVs',()=>{
 const sw=read('sw.js'),files=JSON.parse(sw.match(/const FILES=(\[.*?\]);/)[1]);
 for(const file of files)assert.ok(fs.statSync(path.join(root,file)).isFile(),file);
 for(const name of ['correct','count','end','pass','start','tick']){
   assert.ok(files.includes('./sounds/'+name+'.wav'));
   const b=fs.readFileSync(path.join(root,'sounds',name+'.wav'));assert.equal(b.toString('ascii',0,4),'RIFF');
 }
 assert.match(sw,/req\.mode==='navigate'\?!shell:!ASSETS\.has\(url\.href\)/);
});
