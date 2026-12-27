const fs=require('node:fs'),path=require('node:path'),sharp=require('sharp');
const src=path.resolve(process.argv[2]),folder=path.resolve(__dirname,'../../../games/dewan'),out=folder+'/public/art/';
fs.mkdirSync(out,{recursive:true});
const stories=require(src+'/v6/assets/Dewan-Stories.json').tiles.map(({id,workingTitle:name,points,fire,symbols})=>({id,name,points,fire,symbols}));
const atlas=require(src+'/v8/index.json');
fs.writeFileSync(folder+'/pieces.json',JSON.stringify({...atlas,stories},null,2));
fs.copyFileSync(src+'/v8/layout.js',folder+'/layout.js');
(async()=>{
for(const [v,names,w,ext='jpg'] of [[6,[...stories.map(a=>a.id),'reverse'],640],[8,[...atlas.faces.map(a=>a.id),'compass','A','C','P','R'],432],[4,['well','hull0','hull1','hull2','hull3'],1280,'png']])
for(const n of names)await sharp(src+'/v'+v+'/art/'+n+'.'+ext).resize({width:w,withoutEnlargement:true}).webp({quality:88}).toFile(out+n+'.webp');
})();
