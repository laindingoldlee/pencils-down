
const gold='#c69a53',felt='#203b3b',ivory='#fffdf7'
function homePiece(i){return [BW/2+7.3+i*4.5,32]}
function stamp(x,y,z,w,d,c){flat(x,y,z,w,.18,c,5);flat(x,y,z+d,w,.18,c,5);flat(x-w/2,y,z+d/2,.18,d,c,5);flat(x+w/2,y,z+d/2,.18,d,c,5)}
function troopSlot(i,j,battle){
 const slot=clamp(j,0,11),q=positions[battle?'battlefield':'garrison-'+(i+1)]
 const x=q.x+(slot%3-1)*1.9,z=q.z
 return battle?[x+(i%2-.5)*6.1,.62+Math.floor(slot/6)*1.7,z+(Math.floor(slot/3)%2-.5)*1.85+(Math.floor(i/2)-.5)*6]:
  [x,.62+Math.floor(slot/9)*1.77,z+(Math.floor(slot/3)%3-1)*1.88]
}
function stageStack(i,battle,p,now){
 const mine=order?.index===i,prop=battle?'battle':'troops'
 const count=mine?order.plan[prop]:p[prop],move=mine&&order.move
 for(let j=0;j<Math.min(count,12);j++){
  let point=troopSlot(i,j,battle)
  if(move&&move.toBattle===battle&&j===count-1){
   const t=clamp((now-move.start)/move.duration,0,1),f=t*t*(3-2*t)
   point=point.map((v,k)=>move.origin[k]+(v-move.origin[k])*f)
   point[1]+=Math.sin(t*Math.PI)*4.2
  }
  troop(...point,mine&&j>=p[prop]?'#bbf7f8':p.color)
 }
}
function frameTarget(q,active){
 const {x,z,w,d}=q
 const length=Math.min(w,d)*.21,ink=active?'#b8f8ff':'#ffc763'
 flat(x,.602,z,w,d,'#77ddee',8)
 for(const a of [-1,1])for(const b of [-1,1]){
  flat(x+a*(w-length)/2,.609,z+b*d/2,length,.2,ink)
  flat(x+a*w/2,.609,z+b*(d-length)/2,.2,length,ink)
 }
}
function scene(now){
 const me=player(),edge=BW/2
 flat(0,-.6,0,1200,1200,'#ffffff',2)
 block(0,-.55,0,194,.32,141,'#352114',2);block(0,-.23,0,191,.09,139,gold,5);block(0,-.14,0,190,.14,138,felt,3)
 stamp(0,.015,-67.8,187,135.6,'#938057')
 for(let i of [-1,1])for(let j of [-1,1]){disc(i*92,0,j*66,.8,.18,gold,5);disc(i*92,.18,j*66,.36,.13,'#64411e')}
 shade(0,0,0,BW+4,86);block(0,.02,0,BW+.65,.43,84.65,'#523321');block(0,.45,0,BW+.27,.12,84.27,'#e0bc76',5);flat(0,.59,0,BW,84,ivory,1,S.key)
 for(let [id,{x,z,w,d,kind,label}] of Object.entries(positions)){
  if(kind==='agent')hit(label,x,.65,z,w+1,d+1,'action',id)
  else if(kind==='research'||kind==='shipping'||kind==='tleilaxu'||kind==='influence'||kind==='score')hit(kind==='research'?'Research · '+id.split('-')[1]:kind==='shipping'?'Recall freighter':kind==='tleilaxu'?'Tleilaxu track':kind==='score'?'Victory points':'Faction influence',x,.66,z,w,d,kind,id)
 }
 for(let [name,num] of Object.entries(S.bonus)){let q=positions[name];for(let i=0;i<num;i++)piece('spice-1',q.x+9,.60+i*.68,q.z-2,'#f57821',1.7,.13*i)}
 const card=(key,x,z,w,kind,id,lift=0,count=1,back='',title='',maxD=100)=>{
  if(!key&&!back)return
  const d=Math.min(maxD,w/(CARDS[key]?.ratio||.71)),h=.11+Math.min(count-1,46)*.061,L=kind==='hand'&&selected===id
  const active=hot&&hot.kind===kind&&hot.id===id
  shade(x+.4+h*.24,lift,z+.25,w+2,d+1)
  if(L||active){flat(x,lift+.04,z,w+.8,d+.8,L?'#ffcb54':'#fff3b7');lift+=L?1:.15}
  block(x,lift+.052,z,w,h,d,'#c4ac8a',7)
  flat(x,lift+h+.07,z,w,d,back||'#ffffff',back?6:1,back?'':key)
  hit(title||CARDS[key]?.title,x,lift+h+.07,z,w,d,kind,id,{card:key})
 }
 S.row.forEach((id,i)=>card(id,(i-2)*16,-54,14.6,'market',i))
 card('',-49,-54,14.3,'imperium',0,0,Math.max(1,S.market.length),'#63301d','Imperium deck · '+S.market.length)
 card('',49,-54,12.2,'intrigue',0,0,Math.max(1,S.intrigue.length),'#241b2c','Intrigue deck · '+S.intrigue.length)
 card(me.leader,-edge-14,-30,22,'leader',0)
 card('',-edge-14,-10.1,12,'personal',0,0,Math.max(1,me.deck.length),'#315451','Draw pile · '+me.deck.length)
 if(me.discard.length)card(me.discard.at(-1),edge+14,-30,12,'discard',0,0,me.discard.length)
 else stamp(edge+14,.02,-39,12,17,'#a08452')
 if(imOn()){
  S.trow.forEach((id,i)=>card(id,-edge-14,11+i*19,12.6,'tleilax',i))
 }else{
  card('base-reserve-arrakis-liaison',-edge-14,11,12.6,'reserve','base-reserve-arrakis-liaison',0,Math.max(1,S.reserves['base-reserve-arrakis-liaison']))
  card('base-reserve-the-spice-must-flow',-edge-14,30,12.6,'reserve','base-reserve-the-spice-must-flow',0,Math.max(1,S.reserves['base-reserve-the-spice-must-flow']))
 }
 const reveal=positions['conflict-reveal'],stack=positions['conflict-stack']
 if(S.round<10)card('',stack.x,stack.z,7.1,'conflicts',0,.6,10-S.round,'#8d3526','Conflict deck · '+(10-S.round))
 card(S.conflicts[S.round-1],reveal.x,reveal.z,7.1,'conflict',0,.61)
 if(ixOn())S.tech.forEach((a,i)=>{let q=positions['tech-stack-'+(i+1)];if(a.length)card(a[0],q.x,q.z,q.w-.28,'tech',i,.6,a.length,'','',q.d-.2)})
 let stride=Math.min(14.2,86/Math.max(me.hand.length,1))
 me.hand.forEach((id,i)=>card(id,(i-(me.hand.length-1)*.5)*stride,52,12.45,'hand',i,.025*i))
 if(me.played.length)card(me.played.at(-1),edge+13,51,12.45,'played',0,0,me.played.length)
 // A small brass tray for each player's physical resource counters
 for(let [i,resource] of ['water','spice','solari'].entries()){
  let x=edge+13,z=-13+13*i
  shade(x,0,z,13);disc(x,.025,z,5.9,.45,'#a77843',5,36);disc(x,.5,z,5.35,.18,'#242122')
  lathe(x,.68,z,[[5.1,0],[5.48,.88],[5.86,.88],[5.89,-.24]],gold,5,36)
  supply(x,z,resource,me[resource])
  hit(resource+' · '+me[resource],x,1,z,12,12,'resources',resource)
 }
 for(let i=0;i<me.agents;i++){let [x,z]=homePiece(i);pawn(x,0,z,me.color,me.mentat&&i===me.agents-1);hit('Available agent',x,2,z,4.9,7,'agent',i)}
 for(let [id,index] of Object.entries(S.placements)){
  let {x,z}=positions[id],y=.6
  if(animation?.id===id){let f=clamp((now-animation.start)/animation.duration,0,1),a=f*f*(3-2*f);x=x*a+animation.origin[0]*(1-a);z=z*a+animation.origin[1]*(1-a);y=.6*a+sin(f*Math.PI)*10}
  pawn(x,y,z,S.players[index].color,S.mentatAt===id)
 }
 if(S.placements.mentat==null){let m=positions.mentat;pawn(m.x+5.18,.60,m.z,'#282629',true)}
 if(S.turn===S.first)piece('first',-edge-12,.03,50,'#ffffff',2.68)
 if(imOn())piece('atomics',-edge-21,.03,50,'#ffffff',2.8)
 const marker=(id,p,i,rad=.8,sz=2,kind="score",diam=1.16)=>{
  let q=positions[id];if(!q)return
  let x=q.x+((i%2)-.5)*sz,z=q.z+(sz?(Math.floor(i/2)-.5)*Math.min(1.65,q.d*.4):0)
  shade(x,.6,z,rad*2.3);piece(kind,x,.607,z,p.color,2*rad/diam)
 }
 if(order){
  frameTarget(positions['garrison-'+(order.index+1)],hot?.kind==='garrison')
  frameTarget(positions.battlefield,hot?.kind==='combat')
 }
 S.players.forEach((p,i)=>{
  marker('vp-'+p.vp,p,i)
  const battle=order?.index===i?order.plan.battle:p.battle
  marker('combat-'+Math.min(20,battle*2),p,i,.52,1.12,'combat',1.312)
  p.influence.forEach((a,j)=>{let q=positions[spaces[j]+'-influence-'+a];troop(q.x+(i-1.5)*1.6,.6,q.z,p.color,1.2)})
  let q=positions['garrison-'+(i+1)]
  stageStack(i,false,p,now)
  hit(p.name+' · '+p.troops+' in garrison · Deploy or withdraw',q.x,1,q.z,q.w,q.d,'garrison',i)
  if(p.council)marker('high-council-seat-'+(i+1),p,0,.95,0,'councilor',1.397)
  stageStack(i,true,p,now)
  if(ixOn()){
   marker('shipping-'+p.freight,p,i,.74,1.9,'freighter',1.442)
   for(let j=0;j<p.ships;j++){let x=q.x+4.4*j-2.2,z=q.z+4.6;shade(x,.6,z,4.3);piece('dreadnought',x,.615,z,p.color,1.53,.07*j)}
  }
  if(imOn()){marker(p.study,p,i,.69,1.44,'research',1.098);marker('tleilaxu-'+p.beetle,p,i,.76,1.58,'tleilaxu',1.041)
   let tank=positions['axlotl-tanks']
   for(let j=0;j<Math.min(6,p.specimen);j++)troop(tank.x+(i-1.5)*1.8,.64+Math.floor(j/3)*1.65,tank.z+(j%3-1)*1.85,p.color,1.6)
  }
 })
 const field=positions.battlefield
 hit('Combat · Deploy or withdraw',field.x,.7,field.z,field.w,field.d,'combat',0)
 if(!order&&hot?.kind==='combat')frameTarget(field,true)
 if(!order&&hot?.kind==='garrison')frameTarget(positions['garrison-'+(hot.id+1)],true)
 if(hot?.kind==='action'){let q=positions[hot.id];flat(q.x,.62,q.z,q.w,q.d,'#ffce69',8);stamp(q.x,.64,q.z-q.d/2,q.w,q.d,'#ffe288')}
}

