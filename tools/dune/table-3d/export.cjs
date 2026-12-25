
;(async()=>{
const records=[]
for(let [id,{body,category,set,title}] of Object.entries(icons)){
 if(!body)throw Error('Unregistered '+id)
 let art=svg(100,100,body,'',512,512,'-50 -50')
 let src='svg/'+id+'.svg',dst='png/'+id+'.png'
 fs.writeFileSync('pack/symbols/'+src,art)
 await png(art,'pack/symbols/'+dst)
 const data=await sharp('pack/symbols/'+dst).ensureAlpha().raw().toBuffer()
 let border=0,total=0
 for(let i=0;i<512*512;i++){if(data[i*4+3]<6)continue;total++;if(i%512==0||i%512==511||i<512||i>=512*511)border++}
 if(border>0||!total) throw Error('Check bounds of '+id)
 records.push({id,title,category,set,src,dst,format:body.includes('<image ')?'Self-contained SVG with printed artwork':'Vector',source:icons[id].reference||'supplied-board-photograph',method:icons[id].method||'Vector based on the supplied board',tags:['dune-imperium','board','symbol',set,category,'card-print','v3','done']})
}
fs.writeFileSync('pack/symbols/index.json',JSON.stringify(records,null,2))
console.log(records.length)
let h=950,art=r(0,0,1300,h,'#16181b')
art+=symbol('victory-point',115,115,182)+t('DUNE  /  IMPERIUM',252,77,17,'#e4bd74',800,'start',4)+t('Printed symbols',250,141,62,wh,400,'start',1,'Liberation Serif')+t('CLASSIC     •     RISE OF IX     •     IMMORTALITY',253,180,14,'#cfcbc1',700,'start',2)
art+=symbol('victory-point',945,119,86)+symbol('victory-point',1060,119,54)+symbol('victory-point',1147,119,31)+symbol('victory-point',1215,119,22)
let groups=[['Access','emperor spacing-guild bene-gesserit fremen landsraad city spice-trade'],['Resources','water spice-3 solari-5 persuasion-2 troop strength combat'],['Cards','draw-card intrigue steal-intrigue trash foldspace bonus-spice council-seat'],['Rise of Ix','shipping dreadnought technology negotiator influence spice-discount-1 spice-discount-2'],['Immortality','specimen tleilaxu research genetic-marker trash-intrigue genetic-draw exchange'],['Phases &amp; agents','round-start player-turns combat makers recall mentat swordmaster']]
for(let [j,[title,list]] of groups.entries()){
 let y=225+116*j;art+=line(50,y,1250,y,'#a78953',1,.45)+t(title,58,y+66,24,'#f3e8cf',500,'start',0,'Liberation Serif')
 for(let [i,id] of list.split(' ').entries())art+=symbol(id,322+144*i,y+48,64)+t(icons[id].title,322+144*i,y+100,14,'#d3cabc',600)
}
await png(svg(1300,h,art,symbolDefs),'build/proof.png')
})()

