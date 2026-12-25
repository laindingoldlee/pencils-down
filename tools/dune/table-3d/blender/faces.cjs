// Flat counter faces for the Blender kit, built from the same printed symbols as the board.
const fs=require('fs'),sharp=require('sharp')
process.chdir(__dirname+'/..')
const factions=['emperor','spacing-guild','bene-gesserit','fremen']
const medallion=(fill,body)=>'<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="320" height="320" viewBox="-100 -100 200 200"><rect x="-101" y="-101" width="202" height="202" fill="#15100f"/><circle r="96" stroke="#120c0b" stroke-width="3" fill="'+fill+'"/><circle r="88" fill="none" stroke="#eccd89" stroke-width="2"/><circle r="83" fill="none" stroke="#e0a659" stroke-width="1"/>'+body+'</svg>'
const icon=(id,sz)=>'<image x="'+(-sz/2)+'" y="'+(-sz/2)+'" width="'+sz+'" height="'+sz+'" xlink:href="data:image/png;base64,'+fs.readFileSync('pack/symbols/png/'+id+'.png').toString('base64')+'"/>'
const rays=(n,deg,path)=>Array.from({length:n},(_,j)=>'<g transform="rotate('+deg*j+')">'+path+'</g>').join('')
async function run(){
  const all={first:medallion('#66422a',rays(18,20,'<path fill="#ffc569" d="M0 -83l4 13h-8z"/>')+icon('makers',136)),
    atomics:medallion('#36202f',rays(3,120,'<path fill="#f6cb65" stroke="#f7e5b8" stroke-width="2" d="M-33 -57 A66 66 0 0 1 33 -57 L11 -19 A22 22 0 0 0 -11 -19 Z"/>')+'<circle r="13" fill="#ffe192"/>')}
  factions.forEach((f,i)=>{
    for(const kind of ['alliance','baron','snooper']){
      const a=kind==='alliance',s=kind==='snooper'
      const bg=a?['#443a26','#852927','#6e386b','#145376'][i]:s?'#163330':'#25182d'
      const deco=a?rays(4,90,'<path fill="#f2d184" d="M-9 -79L0 -71L9 -79Z"/>'):s?'<path d="M-79 0Q0 -78 79 0Q0 78 -79 0Z" fill="#0a1820" stroke="#f1cf87" stroke-width="4"/>':'<path d="M0 -75L75 0L0 75L-75 0Z" stroke="#c1b6cb" fill="#14111a" stroke-width="3"/>'
      all[kind+'-'+i]=medallion(bg,deco+icon(f,a?128:s?80:87))
    }
  })
  for(let [k,svg] of Object.entries(all))await sharp(Buffer.from(svg)).png().toFile('build/face-'+k+'.png')
}
run().catch(e=>{console.error(e);process.exitCode=1})
