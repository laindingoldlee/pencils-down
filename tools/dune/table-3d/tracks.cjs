
paint(r(1116,304,67,873,'#16120e',sand,1,3,.72)+g(p('M1 11H66V234L33.5 228L1 234Z',fill('banner'),'#ffe5a3',1),1116,304))
for(let i=0;i<13;i++)paint(middle('vp-'+i,t(i,0,5,22,cream,900)+p('M-29 27L0 22L29 27','none',cream,.8,.75)+c(-29,27,1,cream)+c(29,27,1,cream)+(i===1?t('4P',20,-16,10,'#ffe887'):'')))
paint(ico('vp',1149.5,318,68))
paint(p(frame(602,701,491,473,10),'#251d13','#f7e6c2',.9,.28)+ar(4,i=>middle('garrison-'+(i+1),c(0,0,60,'#ecd8a4',cream,1.3,.34)+c(0,0,57,'none',cream,.65,.72)+c(0,0,63,'none',sand,.5,.5)))+ico('combat',845,851,360,.26)+middle('combat-0',c(0,0,17,'none',cream,.8)+c(0,0,14,'none',cream,.5))+ico('cube',982,1019,27)+t('= 2',1008,1024,14)+ico('strength',1045,1019,27)+t('= 1',1072,1024,14))
paint(p('M617 1045H640L645 1059H617Z','#843120')+t('0',629,1056,11))
for(let j=1;j<=20;j++)paint(middle('combat-'+j,r(-23.15,-21,46.3,42,'#c4ab78','#f3e8ca',1,0,.21)+r(-23.15,21,46.3,15,'#843326','none',0,0,.9)+t(j,0,32.5,11,wh,900)))
for(let id of ['conflict-stack','conflict-reveal'])paint(middle(id,p(frame(-52,-79,104,158,7),'#2b2114',sand,1,.35)+p(frame(-48,-75,96,150,6),'none',sand,.7,.48)))
paint(line(357,972,573,972,sand))
;['round-start','player-turns','combat','makers','recall'].forEach((id,i)=>paint(ico(id,376,994+i*40,28)+t(id.replace('-',' ').toUpperCase(),405,1000+i*40,17.5,wh,500,'start',1.15,'Liberation Serif')))
if(hasIx){
 plate('IX',1225,44,W-1250)
 let [x,y]=rect['tech-negotiation'],w=hasIm?256:292
 paint(panel(x-34,y-36,w,hasIm?266:287,'olive')+v('Ix',x-16,y+96))
 action('tech-negotiation',x+w-46,'landsraad',null,ico('p1',0,-21,31)+ico('market',-26,14,29)+ico('spice-discount-1',-40,5,21)+ico('slash',-2,14,18)+ico('gear',24,14,29))
 action('dreadnought',x+w-46,'landsraad','m3',ico('ship',0,-19,32)+ico('market',0,17,31))
 let [nx,ny,nw,nh]=rect.negotiators
 paint(g(p('M0 0H'+nw+'V'+nh+'L'+nw/2+' '+nh*1.28+'L0 '+nh+'Z','#2e2419',cream,1.1,.86)+ico('gear',nw/2,nh*.5,68,.85),nx,ny))
 for(let i=1;i<=3;i++){
 let [x,y,w,h]=rect['tech-stack-'+i]
 paint(p(frame(x-4,y-4,w+8,h+8,8),'#0f1118',cream,1.3,.73)+p(frame(x,y,w,h),'none',sand,.55)+ico('market',x+w/2,y+h/2,65,.1))
 }
}
if(hasIm){
 let [sx,sy,sw,sh]=rect['tleilaxu-0']
 plate('BENE TLEILAX',1225,sy-(hasIx?39:68),550)
 paint(panel(1217,sy-4,565,sh+8,'stone'))
 let xx=[1221,1294,1354,1414,1474,1590,1650,1710,1777]
 for(let i=0;i<8;i++){
  let x=xx[i],w=xx[i+1]-x,f=sh/2
  let shpath='M0 0H'+w+(i===0||i===7?'V'+sh:'l10 '+f+'l-10 '+f)+'H0'+(i<2?'Z':'l10 -'+f+'Z')
  paint(g(p(shpath,i?i===4?'#756759':'#4e413e':'#b8a58f',cream,.9,.7)+(i===0?ar(4,j=>c(19+35*(j%2),sh*(j<2?.28:.72),14,'#211f24',sand,.65,.65)):''),x,sy))
  let sub=i===4?ico('vp',-33,0,36)+ico('plus',-10,1,14)+t('1st',0,-13,9)+p(poly(21,0,17,6),'#66554a',sand,1.2)+t('2',21,6,18):i===7?ico('vp',0,0,37):[2,6].includes(i)?ico('int',0,0,27):''
  paint(middle('tleilaxu-'+i,sub,15))
 }
 let y=hasIx?903:558,dy=hasIx?84:107,h=dy/2-1.8,gy=hasIx?1112:821
 let cells=[['spec'],['spec','beetle'],['research','trash spec','beetle spec'],['beetle','spec','research'],['research','spec','m1'],['s1','beetle','advance'],['beetle','cycle','trash spec'],['s2','beetle','seven']]
 paint(g(p('M-21 -'+dy+'H5L24 -'+dy*.5+'L8 0L24 '+dy*.5+'L5 '+dy+'H-21Z','#683d67','#f4b8f1')+ar(4,i=>c(-3,(i-1.5)*dy*.45,dy*.165,'#341b34','#ba89b9',.8))+ico('research',-2,dy*.52,37,.26),1244,y))
 const pos=(i,j)=>{let[x,y,w,h]=rect['research-'+(i+1)+'-'+(j+1)];return[x+w/2,y+h/2]}
 cells.forEach((col,i)=>col.forEach((v,j)=>{
 let [x,y]=pos(i,j)
 if(i<7)cells[i+1].forEach((_,a)=>{let [x2,y2]=pos(i+1,a);if(Math.abs(y2-y)<dy*.6)paint(line(x,y,x2,y2,'#ecc2ea',7,.88))})
 }))
 cells.forEach((col,i)=>col.forEach((v,j)=>{
 let [x,y]=pos(i,j),end=i===7,edge=i===3||end
 let path='M-37 0L-19 -'+h+'H'+(end?'34V'+h:'19L37 0L19 '+h)+'H-19Z'
 let prize=v==='cycle'?row('trash-intrigue exchange card int',0,0,15,12):v==='seven'?row('m7 exchange beetle beetle',4,0,16,13):row(v,0,0,24,23)
 paint(g(p(path,fill(i<3?'glass':'lab'),edge?'#ffe8fa':i<3?'#ad9ca6':'#e195d4',edge?1.7:1.2)+g(p(path,'none','#f1daf4',.6,.45),0,0,.93)+p('M-34 0H32L'+(end?32:17)+' '+(h-2)+'H-17Z','#e8bddc','none',0,.15)+g(prize,0,h*.46),x,y))
 if(edge&&!j)paint(g(p('M-12 -7H12L9 0H-9Z',wh),x,y-h))
 if(edge&&j===2)paint(g(p('M-10 0H10L13 6H-13Z',wh),x,y+h)+line(x,y+h,x,gy-17,wh,2))
 }))
 paint(line(1483,gy,1730,gy,wh,1.5)+ar(3,i=>c(1545+i*61.75,gy,5,'#986da0',wh,1.5))+g(panel(-31,-17,62,34,'lab')+ico('dna',-16,0,25)+ico('genetic-draw',10,0,26),1483,gy)+g(panel(-47,-17,94,34,'lab')+ico('dna',-35,0,23)+ico('dna',-21,0,23)+ico('research',-2,0,18)+t('=',11,4,13)+ico('card',29,0,22),1726,gy))
 let [x,y0,w,h1]=rect['axlotl-tanks']
 paint(panel(x-4,y0-4,w+8,h1+8,'glass','#966d95')+middle('axlotl-tanks',ico('spec',0,0,85,.36)))
}
paint(r(3,3,W-6,H-6,'none','#141315',6)+r(6,6,W-12,H-12,'none',fill('brass'),1.3)+r(9,9,W-18,H-18,'none',sand,.45))
for(let [x,y,a] of [[8,8,0],[W-8,8,90],[W-8,H-8,180],[8,H-8,270]])paint(g(p('M0 0H39L27 2H3V27L0 39Z',fill('brass'))+p('M0 4L4 0L7 3L3 7Z',sand),x,y,1,a))
const full=svg(W,H,b,d,W*sc,H*sc)
;(async()=>{
 if(sc===1)return png(full,'build/'+k+'.png')
 const {crc32}=require('zlib'),be=n=>{let a=Buffer.alloc(4);a.writeUInt32BE(n);return a}
 const tag=(k,v)=>{const z=Buffer.concat([buf('iTXt'+k),Buffer.alloc(5),buf(v)]);return Buffer.concat([be(z.length-4),z,be(crc32(z))])}
 const a=await sharp(buf(full)).png({compressionLevel:5}).toBuffer()
 const tags=meta.tags.concat(['gold-orbital','ivory-wash','card-print','v3'])
 const out=Buffer.concat([a.subarray(0,33),tag('Setup',k),tag('Keywords',tags.join(', ')),tag('Status','Done'),a.subarray(33)])
 fs.writeFileSync('pack/boards/'+meta.file,out)
 fs.writeFileSync('build/'+k+'.json',JSON.stringify({...meta,tags,sha256:crypto.createHash('sha256').update(out).digest('hex')}))
 await sharp(out).resize({height:2440}).webp({quality:91}).toFile('build/'+k+'.webp')
 console.log(k,out.length)
})()

