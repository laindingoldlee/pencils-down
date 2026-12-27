// node build.cjs /absolute/output.html  (esbuild 0.25.5)
const fs=require('node:fs');
const path=require('node:path');
const {buildSync}=require('esbuild');
const read=n=>fs.readFileSync(path.join(__dirname,'public',n));
const files={};
for(const n of fs.readdirSync(path.join(__dirname,'public')).filter(n=>/\.(webp|bin|glb)$/.test(n))){
  files[n]='data:'+(!n.endsWith('.webp')?'application/octet-stream':'image/webp')+';base64,'+read(n).toString('base64');
}
const cast=fs.readFileSync(path.join(__dirname,'../../public/foyer/cast.js'),'utf8');
for(const id of require('../../public/foyer/cast').ids){
  const file=id+'.glb';
  files[file]='data:model/gltf-binary;base64,'+fs.readFileSync(path.join(__dirname,'../../rooms/lantern-bay/bay/art',file)).toString('base64');
}
const js=buildSync({entryPoints:[path.join(__dirname,'offline.js')],bundle:true,write:false,minify:true,format:'iife'}).outputFiles[0].text;
const css=read('style.css').toString().replace(/url\(([^)]+)\)/g,(_,name)=>'url('+files[name]+')');
fs.writeFileSync(process.argv[2],'<!doctype html><html lang="zh-Hant"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover"><title>出包魔法師 3D</title><style>body{margin:0}'+css+'</style><main></main><!--'+read('THREE-LICENSE.txt')+'--><script>'+cast+'window.ABRACA_FILES='+JSON.stringify(files)+';'+js.replace(/<\/script/ig,'<\\/script')+'</script></html>');
