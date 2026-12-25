
let lib=require('./original/boards.json')
const k=process.argv[2]||'both',sc=+(process.argv[3]||1),meta=lib.boards[k],W=meta.units[0],H=1200,hasIx=['ix','both'].includes(k),hasIm=['immortality','both'].includes(k)
let rect=Object.fromEntries(meta.regions.map(({id,rect})=>[id,rect]))
let b='',paint=shape=>{b+=shape},d=symbolDefs
let colors={brass:['#f6d796','#966a38','#c39453','#593713','#f6d796'],stone:['#504b47','#362f2e','#282527'],red:['#932f2e','#722824','#451b1b'],bluegrey:['#395767','#273f4d','#1a2b3b'],magenta:['#71448d','#4b2e68','#271636'],olive:['#50582e','#363f21','#222811'],brown:['#a66632','#733f18','#442510'],silver:['#59574d','#403f36','#282720'],banner:['#ba8b3e','#815827','#412a0e'],glass:['#242226','#131317','#0e0d13'],lab:['#46334f','#271b30','#6e3b69']}
for(let id in colors)d+=grad('panel-'+id,colors[id])
const fill=id=>u('panel-'+id),frame=(x,y,w,h,l=6)=>'M'+(x+l)+' '+y+'h'+(w-l*2)+'l'+l+' '+l+'v'+(h-l*2)+'l-'+l+' '+l+'h-'+(w-2*l)+'l-'+l+' -'+l+'v-'+(h-2*l)+'Z'
d+='<pattern id="hatch" width="5" height="5" patternUnits="userSpaceOnUse"><path d="M0 5L5 0" stroke="#fff2d4" stroke-width=".55" opacity=".071"/></pattern><image id="places" width="1448" height="1086" xlink:href="'+uri('art/wash.png')+'"/>'
const panel=(x,y,w,h,style,border='#d3be95')=>p(frame(x,y+3,w,h),black,'none',0,.65)+p(frame(x,y,w,h),fill(style),border,.8)+p(frame(x+3,y+3,w-6,h-6,5),u('hatch'),border,.45,.55)
const v=(name,x,y,f=12.5)=>g(t(name.toUpperCase(),0,0,f,wh,700,'middle',1.75),x,y,1,-90)
const s=symbol
const aliases={vp:'victory-point',card:'draw-card',int:'intrigue',cube:'troop',ship:'dreadnought',market:'technology',beetle:'tleilaxu',spec:'specimen',dna:'genetic-marker',gear:'negotiator',advance:'influence',cost:'spice-trade',bonus:'bonus-spice',slash:'choice',council:'council-seat'}
const ico=(id,x=0,y=0,sz=26,o=1)=>s(aliases[id]||id.replace(/^m(\d+)$/,'solari-$1').replace(/^s(\d+)$/,'spice-$1').replace(/^p(\d+)$/,'persuasion-$1'),x,y,sz,o)
const row=(ids,x=0,y=0,n=26,gap=25)=>{let a=ids.split(' ');return a.map((id,i)=>ico(id,x+(i-(a.length-1)/2)*gap,y,id==='plus'?n*.65:n)).join('')}
const titles=Object.fromEntries(meta.regions.filter(a=>a.kind=='agent').map(a=>[a.id,a.label]))
const middle=(id,body,dy=0)=>{let[x,y,w,h]=rect[id];return g(body,x+w/2,y+h/2+dy)}
const plate=(name,x,y,w)=>paint(line(x,y,x+w*.27,y,sand,.8)+p(poly(x+w*.27,y,2.5,4),sand)+line(x+w*.73,y,x+w,y,sand,.8)+p(poly(x+w*.73,y,2.5,4),sand)+t(name,x+w/2,y+6,20,wh,500,'middle',2.6,'Liberation Serif'))
paint(r(0,0,W,H,black)+imgtag('planet',0,0,1200,1200)+r(0,0,1200,1200,'#140f0c','none',0,0,.13))
if(W>1200){
 const crop=hasIm?(hasIx?'0 0 887 1774':'30 707 808 1065'):'66 0 705 1250'
 paint('<svg x="1200" width="'+(W-1200)+'" height="1200" viewBox="'+crop+'" preserveAspectRatio="none" overflow="hidden">'+imgtag('extension',0,0,887,1774)+'</svg>'+line(1201,10,1201,1190,sand,.9))
}
paint('<path d="M326 590Q662 210 1192 270" fill="none" stroke="#fff8da" stroke-dasharray="1 4" opacity=".7" stroke-width="1.3"/>')
const action=(id,end,access,cost,reward,art=-1,req='',once=false,clr='')=>{
 let [x,y,w,h]=rect[id],top=y-(req?20:7),left=x-6,rh=h+(req?27:14),face='M0 0H'+(w-11)+'L'+w+' 11V'+h+'H11L0 '+(h-11)+'Z'
 paint(clr?panel(left,top,end-left,rh,clr):p(frame(left,top,end-left,rh),'#0e0c0b','#eacfb2',.65,.5))
 const label=titles[id].toUpperCase(),f=label.length>19?10.1:11
 paint(t(label,left+4,top-4,f,black,900,'start',.5)+t(label,left+4,top-5,f,wh,900,'start',.5))
 if(req)paint(g(p('M2 1H124L114 15H2Z',req==='fremen'?'#244865':'#803029')+s(req,14,8,15)+t('2 Influence',27,11,9,wh,800,'start'),left,top))
 let inside=''
 if(art>=0){
  d+='<clipPath id="cp-'+id+'">'+p(face,'white')+'</clipPath>'
  const height=344*h/w,left=362*(art%4)+8,up=362*Math.floor(art/4)+Math.min(350-height,[55,55,72,34,55,84,24,54,88,36][art])
  inside='<g clip-path="url(#cp-'+id+')"><svg width="'+w+'" height="'+h+'" viewBox="'+left+' '+up+' 344 '+height+'" preserveAspectRatio="none"><use xlink:href="#places"/></svg></g>'+c(w-12,h-12,10,'#23170c','none',0,.58)+s('combat',w-12,h-12,20)
 }else inside=s('space-'+id,w*.54,h*.49,Math.min(50,h*.72),.40)
 let fg=p(face,fill('glass'),black,3)+inside+p(face,'none',wh,1.4)+g(p(face,'none','#ffecc5',.72),2.7,2.2,.94)
 if(once)fg+=t('Once / game',w/2,h-5,7,wh,900)
 fg+=ico(access,9,10,26.5)
 if(cost)fg+=cost==='water2'?row('water water',12,32,18,13.5):ico(cost,9,33,cost==='water'?20:23)
 paint(g(fg,x,y)+g(reward,(x+w+end)/2,top+rh*.5))
}
const factions=['emperor','spacing-guild','bene-gesserit','fremen']
factions.forEach((id,i)=>{
 const y=18+293*i
 paint(panel(14,y,314,282,['silver','red','magenta','bluegrey'][i])+s(id,251,y+51,103,.14)+v(id.replace('-',' '),33,y+141))
 let track=''
 for(let j=0;j<7;j++){
 const a=[0,33,66,106,148,197,237,270],h=a[j],z=a[j+1]
 track+=p('M0 '+h+(j?'L50 '+(h-8)+'L100 '+h:'H100')+'V'+z+(j<6?'L50 '+(z-8)+'L0 '+z:'H0')+'Z',j<3?fill('banner'):'#111118',j===2?'#ffdc75':'#b39974',.8,.88)
 }
 track+=c(50,49,39,'none',cream,.7,.7)+s(id,50,49,73,.25)+ico('vp',50,169,37)+ar(4,j=>r(6+j*23,242,19,20,'#0b0a0a','#938777',.7,1.25))
 track+=i?ico(['','m3','int','water'][i],14,81,25):ico('cube',13,73,16)+ico('cube',13,89,16)
 paint(g(track+p('M0 106L50 98L100 106','none','#fcd374',2),41,y+6))
})
action('conspire',320,'emperor','s4',ico('m5',0,-20,28)+row('cube int',0,5,22,27)+ico('cube',-13.5,25,22))
action('wealth',320,'emperor',null,ico('m2',0,0,30))
action('heighliner',320,'spacing-guild','s6',row('cube cube',0,-22,21,25)+row('cube cube cube',0,-3,21,20)+row('water water',0,20,24,23),7)
action('foldspace',320,'spacing-guild',null,ico('foldspace',0,0,33))
action('selective-breeding',320,'bene-gesserit','s2',ico('trash',0,-19,27)+p('M-5 -5H5L0 1Z',wh)+row('card card',0,17,28,24))
action('secrets',320,'bene-gesserit',null,ico('int',0,-20,29)+ico('steal-intrigue',0,17,31))
action('hardy-warriors',320,'fremen','water',row('cube cube',0,0,26,25),8)
action('stillsuits',320,'fremen',null,ico('water',0,0,30),9)
const cx=hasIx?604:590
paint(panel(342,18,hasIx?410:550,214,'olive')+v('Landsraad Council',359,125,12.3))
action('high-council',hasIx?740:712,'landsraad','m5','',-1,'',true)
paint(ar(3,j=>c(cx,82,25+j*6,'none',cream,.6,.5))+p(poly(cx,82,25,4),'#1e3341',cream,.8)+ico('p2',cx,82,38)+ar(4,i=>middle('high-council-seat-'+(i+1),ico('council',0,0,37))))
action('mentat',hasIx?546:532,'landsraad','m2',ico('card',-15,0,28)+ico('mentat',15,0,45))
action('swordmaster',hasIx?740:881,'landsraad','m8',ico('swordmaster',0,0,40),-1,'',true)
if(!hasIx){
 action('hall-of-oratory',881,'landsraad',null,ico('cube',0,-14,27)+ico('p1',0,14,28))
 action('rally-troops',712,'landsraad','m4',row('cube cube',0,-12,25,24)+row('cube cube',0,12,25,24))
 paint(panel(904,18,280,214,'brown')+v('CHOAM',922,125))
 action('sell-melange',1170,'cost','spice-variable',ar(4,j=>ico('s'+(j+2),-41+j*27,-15,26)+g(p('M-4 -1H4L0 5Z',wh),-41+j*27,0)+ico('m'+(6+j*2),-41+j*27,16,25)))
 action('secure-contract',1110,'cost',null,ico('m3',0,0,31))
}else{
 paint(panel(763,18,421,214,'brown')+v('CHOAM',782,125))
 action('interstellar-shipping',967,'cost',null,ico('shipping',0,-9,25)+ico('shipping',0,17,25),-1,'spacing-guild')
 action('smuggling',967,'cost',null,ico('m1',0,-14,27)+ico('shipping',0,15,25))
 for(let j=0;j<3;j++){
 let z=977,y=29+j*51
 paint(g(p('M0 0H112V49L56 42L0 49Z',j?'#392619':fill('banner'),sand,1.25)+p('M115 0H196V43L155 50L115 43Z',j?'#60371c':'#79552c',sand,1.1)+[ico('market',160,24,37)+ico('spice-discount-2',140,12,22),row('cube cube',155,11,20,26)+ico('advance',155,32,22),ico('m1',126,12,11)+ico('m1',136,10,11)+ico('m1',144,17,11)+row('m5 slash s2',155,25,24,22)][j],z,y))
 }
 paint(p(frame(977,183,196,37),'#261a14',sand)+ar(4,j=>c(1008+j*45,201,14,'none',sand,.7,.8)))
}
for(let [j,id] of ['arrakeen','carthag','research-station','sietch-tabr','imperial-basin','hagga-basin','the-great-flat'].entries()){
 let [x,y]=rect[id],rid=id+'-control'
 if(rect[rid])paint(middle(rid,ico('home',0,0,45)+ico(j===4?'s1':'m1',43,1,22)+p('M24 -3H31L28 3Z',cream)))
 let rew=j>=4?row('s'+(j-3)+' plus bonus',0,0,29,27):j===2?row(hasIm?'card card research':'card card card',0,0,25,23):row(['cube card','cube int','','cube water'][j],0,j===3?4:0,28,29)
 action(id,x+(j>=4?193:176),j>=4?'cost':'city',j===2||j===6?'water2':j===5?'water':null,rew,j,j===3?'fremen':'',false,j>=4?'brown':'stone')
}

