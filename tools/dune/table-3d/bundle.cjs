
const fs=require('fs'),sharp=require('sharp')
if (!fs.existsSync('build/cards.json')) throw new Error('Restore the tracked board textures and card catalog before building.')
;(async()=>{
let keys=['victory-point','solari','spice','water','troop','persuasion','swordmaster','combat','dreadnought','specimen','shipping','tleilaxu','emperor','fremen','bene-gesserit','spacing-guild'],icons={}
for(let k of keys)icons[k]='data:image/png;base64,'+(await sharp('pack/symbols/png/'+k+'.png').resize(108).png().toBuffer()).toString('base64')
const face=id=>'data:image/png;base64,'+fs.readFileSync('build/face-'+id+'.png').toString('base64')
fs.writeFileSync('game/faces.json',JSON.stringify({first:face('first'),atomics:face('atomics')}))
fs.writeFileSync('game/icons.json',JSON.stringify(icons))
const page=await require('./standalone.cjs')()
fs.writeFileSync('Dune-Table-3D.html',page)
console.log(page.length)
})().catch(e=>{console.error(e);process.exitCode=1})
