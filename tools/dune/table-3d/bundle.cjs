
const fs=require('fs'),sharp=require('sharp')
if (!fs.existsSync('build/cards.json')) throw new Error('Run npm run assets -- <extracted v3 directory> before building the offline table.')
;(async()=>{
let keys=['victory-point','solari','spice','water','troop','persuasion','swordmaster','combat','dreadnought','specimen','shipping','tleilaxu','emperor','fremen','bene-gesserit','spacing-guild'],icons={}
for(let k of keys)icons[k]='data:image/png;base64,'+(await sharp('pack/symbols/png/'+k+'.png').resize(108).png().toBuffer()).toString('base64')
const boards=require('./pack/boards/boards.json').boards
for(let [k,v] of Object.entries(boards))v.img='data:image/webp;base64,'+fs.readFileSync('build/'+k+'.webp').toString('base64')
const lib='const CARDS='+fs.readFileSync('build/cards.json','utf8')+',BOARDS='+JSON.stringify(boards)+',ICONS='+JSON.stringify(icons)+';\n'
const script=['render','state','scene','ui','control'].map(k=>fs.readFileSync('game/'+k+'.js','utf8')).join('\n;\n')
new Function(script)
const page=fs.readFileSync('game/shell.html','utf8').replace('/*BUNDLE*/',()=>lib+script)
fs.writeFileSync('Dune-Table-3D.html',page)
console.log(page.length)
})()

