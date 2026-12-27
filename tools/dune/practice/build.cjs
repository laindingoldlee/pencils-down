'use strict';
// Run from the repository root with Node 18+. No downloads, network server or bundler.
const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname,'../../..');
const dest = path.resolve(process.argv[2] || 'Dune-Practice.html');
const read = name=>fs.readFileSync(path.resolve(root,name));
const source = name=>read(name).toString('utf8');
const game='games/dune/', pub=game+'public/', bay='rooms/lantern-bay/', art='tools/dune/table-3d/';
const local=name=>source('tools/dune/practice/'+name);
const assets = {}, modules = {};
const extension = {glb:'model/gltf-binary',json:'application/json',webp:'image/webp',jpeg:'image/jpeg',png:'image/png',ttf:'font/ttf',wav:'audio/wav'};
function asset(url,file) {
  assets[url]=[extension[file.split('.').at(-1)],read(file).toString('base64')];
}
for (const name of require('../../../public/foyer/cast').ids) {
  asset('/bay/'+name+'.glb',bay+'bay/art/'+name+'.glb');
  asset(name+'.webp','public/foyer/'+name+'.webp');
}
asset('/bay/watchroom.glb',bay+'bay/tabletop/watchroom.glb');
asset('/bay/DM.ttf',bay+'bay/fonts/DMSans_400Regular.ttf');
asset('/bay/Lora.ttf',bay+'bay/fonts/Lora_400Regular.ttf');
for(const name of ['desert.webp','scenes.webp','room.glb'])asset(name,pub+name);
for(const name of fs.readdirSync(path.resolve(root,pub+'backs')))
  asset('/games/dune/backs/'+name,pub+'backs/'+name);
for(const key of ['base','both','ix','immortality'])
  asset('/games/dune/boards/'+key+'.webp',art+'build/'+key+'.webp');
asset('/games/dune/boards/boards.json',art+'pack/boards/boards.json');
asset('/games/dune/pieces.glb',art+'blender/Dune-Pieces.glb');
asset('/games/dune/atelier.glb',pub+'atelier.glb');
for(const id of ['card','tile','troop'])asset('/games/dune/sounds/'+id+'.wav',pub+'sounds/'+id+'.wav');
const fronts=JSON.parse(source(art+'build/cards.json'));
for(const id of require(path.resolve(root,game+'dune-content.js')).definitions.keys()) {
  const img=fronts[id]?.img;
  if (!img?.startsWith('data:image/webp;base64,')) throw Error('Missing front '+id);
  assets['/games/dune/front/'+id+'.webp']=['image/webp',img.split(',')[1]];
}

const vendor=file=>source(bay+'web/vendor/'+file);
modules['three-core']=vendor('build/three.core.min.js');
modules.three=vendor('build/three.webgpu.min.js').replaceAll('./three.core.min.js','three-core');
modules['three/tsl']=vendor('build/three.tsl.min.js');
modules['@tweenjs/tween.js']=vendor('dist/tween.esm.js');
modules.animejs=vendor('lib/anime.esm.min.js');
modules['geometry-utils']=vendor('examples/jsm/utils/BufferGeometryUtils.js');
modules['gltf-loader']=vendor('examples/jsm/loaders/GLTFLoader.js').replaceAll('../utils/BufferGeometryUtils.js','geometry-utils');

// Make local imports addressable by name. Browser Blob URLs have no directory.
// The interactive renderer and rules are the game branch's own code. Adapt only
// file paths, online wording and controls that would otherwise need a socket.
function patch(s,pattern,replacement) {
  const out=s.replace(pattern,replacement);
  if (out===s)throw Error('Update practice bundle mapping for '+pattern);
  return out;
}
for(const name of ['client.js',...fs.readdirSync(path.resolve(root,pub)).filter(f=>f.endsWith('.mjs')&&f!=='crew-voice.mjs')]) {
  let s=source(pub+name)
    .replaceAll('/bay/lib/examples/jsm/loaders/GLTFLoader.js','gltf-loader')
    .replace(/(['"])\.\/([\w-]+\.m?js)\1/g,"'practice/$2'");
  if(name==='chamber.mjs') s=patch(s,"new URL('room.glb',import.meta.url).href","practiceAsset('room.glb')");
  if(name==='board.mjs') s=patch(s,"fetch(base+'boards/boards.json')","fetch(practiceAsset(base+'boards/boards.json'))");
  if(name==='client.js') {
    s=patch(s,`src="/games/dune/front/'+esc(item.printId)+'.webp"`,`src="'+practiceAsset('/games/dune/front/'+item.printId+'.webp')+'"`);
    s=s.replaceAll('Return to room','Return to setup').replaceAll('Return to the room?','Return to setup?')
      .replace('This ends the match for everyone. Your room and settings stay.','This ends your current match. Your setup choices will stay.')
      .replaceAll('The server assigns','The game assigns');
  }
  if(name==='controls.mjs') {
    s=s.replaceAll('Return to room','Return to setup');
  }
  modules['practice/'+name]=s;
}
modules['practice/crew-voice.mjs']='export function connectCrew(){const idle=()=>{};return {orient:idle,sync:idle,speaking:()=>false,dispose:idle,mic:idle,mute:idle,mutePlayer:idle,wave:idle,micOn:false}}';
modules['practice/ui']=local('practice.mjs');
const inventory=JSON.parse(source('tools/dune/Dune-Imperium-Inventory.json')).items
  .map(({id,title,deck,set,copies,tier,perPlayer})=>({id,title,deck,set,copies,tier,perPlayer}));
const records = ['./printed','./dune-content','./engine'].map(name=>
  'register('+JSON.stringify(name)+',function(module,require){\n'+source(game+name.slice(2)+'.js')+'\n});').join('\n');
modules['practice/rules']=local('rules.mjs')
  .replace('/*inventory*/',()=>JSON.stringify({items:inventory})).replace('/*modules*/',()=>records);
const licenses = ['web/licenses/three.js.txt','web/licenses/tween.js.txt','web/licenses/anime.txt','bay/fonts/DM-OFL.txt','bay/fonts/Lora-OFL.txt']
  .map(name=>name.split('/').at(-1)+'\n\n'+source(bay+name)).join('\n\n');
const payload=JSON.stringify({assets,modules,licenses,css:source(pub+'style.css')+'\n'+local('practice.css')}).replaceAll('<','\\u003c');
const html=local('shell.html').replace('<!--cast-->',()=>'<script>'+source('public/foyer/cast.js')+'</script>')
  .replace('<!--payload-->',()=>payload);
fs.mkdirSync(path.dirname(dest),{recursive:true});
fs.writeFileSync(dest,html);
console.log('Built',dest,Object.keys(assets).length,'assets,',Math.ceil(fs.statSync(dest).size/1048576),'MiB');
