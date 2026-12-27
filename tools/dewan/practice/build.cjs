'use strict';
const fs=require('node:fs'),path=require('node:path');
const root=path.resolve(__dirname,'../../..'),src=p=>fs.readFileSync(path.join(root,p),'utf8');
const dest=path.resolve(process.argv[2]||'Dewan-Riverwatch.html');
const bay='rooms/lantern-bay/',game='games/dewan/',pub=game+'public/',base='tools/dewan/practice/';
const assets={},modules={};
function asset(url,p){
 const a=fs.readFileSync(path.join(root,p));
 assets[url]=[({'webp':'image/webp','ttf':'font/ttf','glb':'model/gltf-binary'})[p.split('.').pop()]||'application/octet-stream',a.toString('base64')];
}
for(const name of require('../../../public/foyer/cast').ids){
 asset('/bay/'+name+'.glb',bay+'bay/art/'+name+'.glb');
 asset('/foyer/'+name+'.webp','public/foyer/'+name+'.webp');
}
asset('/bay/watchroom.glb',bay+'bay/tabletop/watchroom.glb');
asset('/bay/DM.ttf',bay+'bay/fonts/DMSans_400Regular.ttf');
asset('/bay/Lora.ttf',bay+'bay/fonts/Lora_400Regular.ttf');
for(const name of fs.readdirSync(path.join(root,pub+'art')))asset('/games/dewan/art/'+name,pub+'art/'+name);
const vendor=f=>src(bay+'web/vendor/'+f);
modules['three-core']=vendor('build/three.core.min.js');
modules.three=vendor('build/three.webgpu.min.js').replaceAll('./three.core.min.js','three-core');
modules['three/tsl']=vendor('build/three.tsl.min.js');
modules['@tweenjs/tween.js']=vendor('dist/tween.esm.js');
modules.animejs=vendor('lib/anime.esm.min.js');
modules['geometry-utils']=vendor('examples/jsm/utils/BufferGeometryUtils.js');
modules['gltf-loader']=vendor('examples/jsm/loaders/GLTFLoader.js').replaceAll('../utils/BufferGeometryUtils.js','geometry-utils');
for(const name of ['catalog.mjs','crew.mjs','foley.mjs','navigation.mjs','controls.mjs','workshop.mjs','scene.mjs','client.js']){
 modules['practice/'+name]=src(pub+name).replaceAll('/bay/lib/examples/jsm/loaders/GLTFLoader.js','gltf-loader')
  .replace(/(['"])\.\/([\w-]+\.m?js)\1/g,"'practice/$2'");
}
modules['practice/crew-voice.mjs']='export function connectCrew({onWave,places,pid}){const idle=()=>{};return {orient:idle,sync:idle,speaking:()=>false,dispose:idle,mic:idle,mute:idle,mutePlayer:idle,wave:()=>onWave([...places.keys()].find(x=>x!==pid)),micOn:false}}';
const registry=['layout.js','rules.cjs','engine.js'].map(f=>
 'register("./'+(f==='rules.cjs'?f:f.split('.')[0])+'",function(module,require){\n'+src(game+f)+'\n})').join('\n');
modules['practice/ui']='const db={"./pieces.json":'+src(game+'pieces.json')+'};function register(n,fn){const m={exports:{}};fn(m,k=>db[k]);db[n]=m.exports}\n'+registry+'\nconst E=db["./engine"],profile='+src(bay+'bay/games/dewan/table.json')+';\n'+src(base+'practice.mjs');
const licenses=['web/licenses/three.js.txt','web/licenses/tween.js.txt','web/licenses/anime.txt','bay/fonts/DM-OFL.txt','bay/fonts/Lora-OFL.txt'].map(name=>name+'\n'+src(bay+name)).join('\n\n');
const css=src(pub+'style.css');
const shell=src(base+'shell.html').replace('<!--cast-->',()=>'<script>'+src('public/foyer/cast.js')+'</script>');
fs.writeFileSync(dest,shell.replace('<!--payload-->',()=>JSON.stringify({assets,modules,css,licenses}).replaceAll('<','\\u003c')));
console.log('Practice file',dest,fs.statSync(dest).size);
