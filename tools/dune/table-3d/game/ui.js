
const safe=x=>String(x).replaceAll('&','&amp;').replaceAll('"','&quot;').replaceAll('<','&lt;').replaceAll('>','&gt;')
const modal=$('#modal'),icons={solari:'solari',water:'water',spice:'spice',vp:'victory-point',troops:'troop',battle:'combat',persuasion:'persuasion',ships:'dreadnought',specimen:'specimen',beetle:'tleilaxu',freight:'shipping',agents:'swordmaster'}
const resourceNames={solari:'Solari',water:'Water',spice:'Spice',troops:'Garrison',battle:'In combat',vp:'Victory points',ships:'Dreadnoughts',agents:'Available agents',persuasion:'Persuasion',specimen:'Specimens',beetle:'Tleilaxu',freight:'Freight'}
// A brief filtered impact, generated locally so the offline table needs no audio assets.
let audioDevice,soundOn=true
try{soundOn=localStorage.getItem('arrakis-preview-sound')!=='off'}catch{}
function contact(heavy){
 if(!soundOn||!window.AudioContext)return
 try{
  const ctx=audioDevice||=new AudioContext()
  if(ctx.state==='suspended')ctx.resume().catch(()=>{})
  const len=heavy ? .12 : .068
  const buffer=ctx.createBuffer(1,Math.floor(ctx.sampleRate*len),ctx.sampleRate)
  const data=buffer.getChannelData(0)
  let noise=0
  for(let i=0;i<data.length;i++){
   const t=i/ctx.sampleRate
   noise=.62*noise+.38*(Math.random()*2-1)
   data[i]=(.15*noise+.058*Math.sin(t*(heavy?1820:3660)))*Math.min(1,t*1200)*Math.exp(-(heavy?52:85)*t)
  }
  const sound=ctx.createBufferSource();sound.buffer=buffer;sound.connect(ctx.destination);sound.start()
 }catch{/* The browser may restrict playback. */}
}
function toggleSound(){
 soundOn=!soundOn
 try{localStorage.setItem('arrakis-preview-sound',soundOn?'on':'off')}catch{}
 updateSound();contact(false)
}
function updateSound(){
 $('#sound').setAttribute('aria-pressed',soundOn)
 $('#sound').setAttribute('aria-label',soundOn?'Mute piece sounds':'Enable piece sounds')
 $('#sound').title=$('#sound').getAttribute('aria-label')
}
const icon=k=>'<img src="'+ICONS[icons[k]||k]+'" alt="">',btn=(text,action,cls='',disable=false)=>'<button class="'+cls+'" onclick="'+action+'" '+(disable?'disabled':'')+'>'+text+'</button>',bar=s=>'<div class="bar">'+s+'</div>',title=()=>labels[BOARD_KEYS.indexOf(S.key)]
function show(label,name,html,maintain=false){
 if(order)return
 resetGesture()
 let y=modal.scrollTop
 $('#content').innerHTML='<small>'+label+'</small><h2 id="modalTitle">'+name+'</h2>'+html
 if(!modal.open)modal.showModal()
 modal.scrollTop=maintain?y:0;$('#tip').hidden=true
}
function closeDialog(){modal.close();$('#tip').hidden=true}
modal.addEventListener('click',ev=>{if(ev.target===modal){let a=modal.getBoundingClientRect();if(ev.clientX<a.left||ev.clientX>a.right||ev.clientY<a.top||ev.clientY>a.bottom)closeDialog()}})
let toastTimer=0
function toast(msg){$('#toast').textContent=msg;$('#toast').hidden=false;clearTimeout(toastTimer);toastTimer=setTimeout(()=>$('#toast').hidden=true,3500)}
function dot(p){return '<i class="dot" style="--ink:'+p.color+'"></i>'}
function switcher(){return BOARD_KEYS.map((k,i)=>btn(labels[i],"activate('"+k+"')",k===S.key?'active':'')).join('')}
function refresh(){
 let p=player()
 updateSound()
 $('#profiles').innerHTML=switcher()
 $('#players').innerHTML=S.players.map((a,i)=>btn(dot(a)+'<span>'+a.name+'</span><em>'+(a.passed?'Revealed':i===S.turn?'Turn':'')+'</em>'+icon('vp')+'<b>'+a.vp+'</b>','ledger('+i+')','player '+(i===S.turn?'current':''))).join('')
 $('#round').innerHTML='<small>'+(S.finished?'Final':S.combat?'Combat':'Round')+'</small><h3>'+S.round+' / 10</h3>'
 $('#stats').innerHTML=['water','spice','solari','troops','agents','persuasion',...(ixOn()?['ships','freight']:[]),...(imOn()?['specimen','beetle']:[])].map(k=>
  '<span title="'+resourceNames[k]+'">'+icon(k)+'<b>'+p[k]+'</b><small>'+({agents:'Agents',ships:'Ships'}[k]||resourceNames[k])+'</small></span>').join('')
 $('#deploy').innerHTML=icon('battle')+'Move troops <b>'+p.battle+'</b>'
 $('#seat').innerHTML=dot(p)+p.name+' · Resources'
 $('#mobileOrder').innerHTML=icon('battle')+'Troops'
 $('#turn').textContent=p.name+' · '+p.agents+' agents'
 $('#mobile').innerHTML=dot(p)+p.name+' · '+S.round+'/10'
 $('#mobile').setAttribute('aria-label',p.name+' · Round '+S.round+' · Open table menu')
 $('#last').textContent=selected>=0?CARDS[p.hand[selected]].title+' selected. Choose an agent space.':S.last
 $('#last').title=$('#last').textContent
 $('#mobileStats').innerHTML='<strong>'+safe(selected>=0?CARDS[p.hand[selected]].title:S.combat?'Combat':title())+'</strong>'+
  ['water','spice','solari','agents','persuasion'].map(k=>'<span aria-label="'+p[k]+' '+resourceNames[k]+'">'+icon(k)+p[k]+'</span>').join('')
 $('#next').textContent=S.finished?'New game':S.combat?'Recall':S.placed?'End turn':'Reveal'
 $('#undo').disabled=!historyStack.length
 save();invalidate()
}
function mobileMenu(){
 show('Round '+S.round,title(),'<p>'+safe($('#last').textContent)+'</p>'+bar(btn('Move troops','openOrder()','primary')+btn('Manage pieces','ledger()')+btn('Cards','showHand()')+btn('Board spaces','actionList()'))+viewTools())
}
function viewTools(){
 const mode=(key,label)=>btn(label,"closeDialog();viewHome('"+key+"')")
 return '<h3 style="margin-top:18px">Camera</h3>'+bar(mode('top','Overhead')+mode('board','Board')+mode('angle','Angle')+mode('hand','Hand')+mode('market','Market'))+
  '<p>Drag to pan. Pinch or scroll to zoom. Shift-drag or right-drag to rotate.</p>'+
  bar(btn('← Left','closeDialog();panView(-1,0)')+btn('↑ Up','closeDialog();panView(0,-1)')+btn('↓ Down','closeDialog();panView(0,1)')+btn('→ Right','closeDialog();panView(1,0)'))
}
function settings(){
 show('Local table · Manual play','Table setup',
  '<p>Each setup keeps its own players, pieces and draw piles on this device.</p>'+
  '<div class="grid">'+switcher()+'</div><p>'+title()+' · '+S.players.length+' players · Round '+S.round+'</p>'+
  bar(btn('Change leader','leaderList()')+btn('View cards','showHand()')+btn('Manage pieces','ledger()'))+
  viewTools()+
  '<h3 style="margin-top:20px">Start a fresh deal</h3><p>Choose how many players will share this table. Two seats use manual play without House Hagal.</p>'+
  bar([2,3,4].map(i=>btn(i+' players','redeal('+i+')')).join(''))+
  '<p class="notice">Hands are visible on this device. Resolve card text, trading and final scoring manually.</p>')
}
function redeal(i){show('Fresh deal',title(),'<p>This replaces the progress on this setup only. Deal a new table for '+i+' players?</p>'+bar(btn('Cancel','settings()')+btn('Deal cards',"activate('"+S.key+"',"+i+")",'primary')))}
function help(){
 show('Local play · '+title(),'At the table',
  '<p><b>1. Select a card.</b> Choose a card in the near row. Use its printed access symbols to find a matching space. You can also send an agent directly if you need to resolve a special effect.</p>'+
  '<p><b>2. Place an agent.</b> Select a board space and confirm to pay the cost and collect its basic rewards. Manage pieces handles additional adjustments.</p>'+
  '<p><b>3. Move troops.</b> Select a garrison, the battlefield or Move troops. Use + or tap the battlefield to preview a deployment. Use − or tap your garrison to withdraw. Each troop is worth two strength. Confirm moves the whole group. Undo returns it in one step.</p>'+
  '<p><b>4. Pass the device.</b> Choose End turn. When ready to stop placing agents, choose Reveal, apply card effects, buy from the top row and end your turn.</p>'+
  '<p><b>5. Resolve combat.</b> Once everyone has revealed, inspect the face-up conflict. Award rewards in Manage pieces, then choose Recall for the next round.</p>'+
  '<p><b>Expansions.</b> Tap a freight space to recall, a technology stack to acquire or an adjacent research hex to advance. The Tleilaxu cards sit on the left.</p>'+
  '<p><b>Manual rules.</b> Check access, leader abilities, combat limits, purchases, alliances, control, bonuses and final scores against the cards. This shared screen shows the active hand. There are no online rooms, bots or automatic winner here.</p>'+
  viewTools()+
  '<p><b>Keyboard.</b> Arrow keys pan the table. Home resets the view. Use F for overhead, B for the board, S for an angle, H for hand and M for market. D previews troops. Use + and − to adjust units during a preview or zoom otherwise. Escape cancels and Ctrl or Cmd + Z undoes a move.</p>'+
  bar(btn('Back to table','closeDialog()','primary')))
}
function actionList(){show('Send an agent','Board spaces','<div class="grid">'+Object.entries(positions).filter(([id,q])=>q.kind==='agent').map(([id,q])=>btn(q.label,"space('"+id+"')")).join('')+'</div>')}
function space(id){
 const p=player(),[txt,price,_,f]=actions[id],isTrade=id==='sell-melange',fail=issue(id,isTrade?{spice:2}:price)
 show('Agent space'+(f==null?'':' · '+houses[f]),positions[id].label,'<p>'+(imOn()&&id==='research-station'?'2 water · Draw 2 cards and advance research once. Choose the next hex on the board.':txt)+'</p>'+(f!=null?'<p>Gain one faction influence.</p>':'')+(selected>=0?'<p>Play <b>'+safe(CARDS[p.hand[selected]].title)+'</b>. Check the printed access symbols.</p>':'<p>Free placement in table preview. To play a card, select it from your hand first.</p>')+(fail?'<p class="notice">'+fail+'</p>':'')+bar((isTrade?[2,3,4,5].map(n=>btn(n+' → '+(2*n+2),"place('"+id+"',"+n+")",'primary',!!fail||p.spice<n)).join(''):btn('Send agent',"place('"+id+"')",'primary',!!fail))+btn('Manage pieces','ledger()')))
}
const resources=()=>['water','spice','solari','vp','troops','battle','persuasion','agents',...(ixOn()?['ships','freight']:[]),...(imOn()?['specimen','beetle']:[])]
const limits={vp:12,agents:4,freight:3,ships:2,beetle:7,troops:12,battle:12}
function adjust(i,k,amount){
 const p=S.players[i],f=+k
 change(p.name+' · Pieces adjusted.',()=>{
  if(Number.isInteger(f))p.influence[f]=clamp(p.influence[f]+amount,0,6)
  else p[k]=clamp(p[k]+amount,0,Math.max(p[k],limits[k]||99))
 })
 ledger(i,true)
}
// This is a reversible view over the player's existing counters. Only the
// Confirm action enters the normal state/undo/save pipeline.
let order=null
function openOrder(index=S.turn,fromLedger=false){
 if(order||!S.players[index])return
 const p=S.players[index]
 closeDialog()
 order={index,fromLedger,player:p,snapshot:[p.troops,p.battle],plan:planTroops(p),
  camera:{...cam},focus:document.activeElement,move:null}
 document.body.classList.add('ordering')
 for(const selector of ['header','aside','#dock','#mobile'])$(selector).inert=true
 $('#order').hidden=false
 $('#orderTitle').innerHTML=dot(p)+safe(p.name)+' · Troops'
 $('#conflict').textContent=CARDS[S.conflicts[S.round-1]].title
 $('#order').style.setProperty('--house',p.color)
 updateOrder()
 viewHome('combat')
 invalidate()
 $('#orderTitle').focus({preventScroll:true})
}
function updateOrder(){
 const {player:p,plan:q}=order
 $('#strength').textContent=p.battle*2+' → '+q.battle*2
 $('#stock').textContent=q.troops+' in garrison'
 $('#deployed').textContent=q.battle
 $('#removeTroop').disabled=q.delta<=q.lo
 $('#addTroop').disabled=q.delta>=q.hi
 $('#confirm').disabled=!q.delta
 $('#orderReset').disabled=!q.delta
 $('#movement').textContent=q.delta?(q.delta<0?'Withdraw ':'Deploy ')+Math.abs(q.delta)+(Math.abs(q.delta)===1?' troop':' troops'):
  q.hi||q.lo?'No changes yet':'No transfer available'
 const pips=(total,base)=>Array.from({length:Math.min(12,total)},(_,j)=>'<i class="'+(j>=base?'pending':'')+'"></i>').join('')
 $('#units').innerHTML=pips(q.battle,p.battle)
 $('#units').setAttribute('aria-label',q.battle+' troops in combat')
}
function stepOrder(by){
 if(!order||![-1,1].includes(by))return
 const prev=order.plan,next=planTroops(order.player,prev.delta+by)
 if(next.delta===prev.delta)return
 const toBattle=by>0
 const origin=troopSlot(order.index,(toBattle?prev.troops:prev.battle)-1,!toBattle)
 order.move=matchMedia('(prefers-reduced-motion: reduce)').matches?null:{start:performance.now(),duration:300,origin,toBattle}
 order.plan=next
 updateOrder();invalidate();contact(false)
}
function zeroOrder(){
 if(!order)return
 order.move=null;order.plan=planTroops(order.player)
 updateOrder();invalidate()
}
function hideOrder(){
 const previous=order
 order=null
 document.body.classList.remove('ordering')
 $('#order').hidden=true
 for(const selector of ['header','aside','#dock','#mobile'])$(selector).inert=false
 resetGesture()
 Object.assign(cam,previous.camera)
 updateViews();camera();invalidate()
 if(previous.focus?.isConnected)previous.focus.focus({preventScroll:true})
 return previous
}
function cancelOrder(){
 if(!order)return
 const prev=hideOrder()
 if(prev.fromLedger)ledger(prev.index)
}
function commitOrder(){
 if(!order?.plan.delta)return
 const {index,fromLedger,plan,player:p,snapshot}=hideOrder()
 if(S.players[index]!==p||p.troops!==snapshot[0]||p.battle!==snapshot[1]||!moveTroops(index,plan.delta)){
  toast('The troop counts changed. Review the position and try again.')
  return
 }
 contact(true)
 if(fromLedger)ledger(index)
}
function ledger(i=S.turn,keep=false){
 const p=S.players[i]
 function counter(k,name,symbol,n){
  const act="adjust("+i+",'"+k+"',"
  const step=(amount,disabled)=>'<button aria-label="'+(amount>0?'Increase ':'Decrease ')+name+'" onclick="'+act+amount+')" '+(disabled?'disabled':'')+'>'+(amount>0?'+':'−')+'</button>'
  return '<div class="counter">'+icon(symbol)+'<span>'+name+'</span>'+step(-1,!n)+'<b>'+n+'</b>'+step(1,n>=(Number.isInteger(k)?6:limits[k]||99))+'</div>'
 }
 show('Current turn · '+player().name,'Manage pieces',
  bar(S.players.map((q,j)=>btn(dot(q)+q.name,'ledger('+j+')',j===i?'active':'')).join(''))+
  '<div class="ledger-order">'+icon('troops')+'<span>'+p.troops+' in garrison<br>'+p.battle+' in combat</span>'+btn('Move troops','openOrder('+i+',true)','primary')+'</div>'+
  resources().map(k=>counter(k,resourceNames[k],k,p[k])).join('')+houses.map((n,j)=>counter(j,n,['emperor','spacing-guild','bene-gesserit','fremen'][j],p.influence[j])).join('')+
  bar(btn('Done','closeDialog()','primary')),keep)
}
function thumbs(a,kind){return '<div class="list">'+a.map((id,i)=>btn('<img alt="" src="'+CARDS[id].img+'">'+safe(CARDS[id].title),"inspect('"+kind+"',"+i+",'"+id+"')")).join('')+'</div>'}
function leaderList(){let a=activeCards(S.key).filter(c=>c.deck==='leader'&&!S.players.some(p=>p.leader===c.id)).map(c=>c.id);show('Unclaimed leaders',player().name+' · Choose a leader',thumbs(a,'choose'))}
function showHand(){
 let p=player(),section=(n,a,kind)=>a.length?'<h3>'+n+'</h3>'+thumbs(a,kind):''
 show('Personal deck · '+p.deck.length+' remaining',p.name+' · Cards',bar(btn('Draw','takeOne(false)')+btn('Draw Intrigue','takeOne(true)')+btn('Leader',"inspect('leader',0,'"+p.leader+"')"))+'<p>Choose a card to inspect, play or discard.</p>'+section('Hand',p.hand,'hand')+section('In play',p.played,'played')+section('Intrigues',p.intrigues,'intrigues')+section('Technology',p.tech,'owned')+section('Discard pile',p.discard,'discard')+section('Reserve',Object.keys(S.reserves).filter(k=>S.reserves[k]),'reserve'))
}
function takeOne(itr){let p=player();if(itr?!S.intrigue.length:!p.deck.length&&!p.discard.length)return toast('No cards left.');change(itr?'Drew an Intrigue.':'Drew a card.',()=>itr?deal(p):draw(p,1));showHand()}
function handAction(kind,i,mode){
 let p=player()
 if(mode==='select'){selected=selected===i?-1:i;closeDialog();refresh();return}
 change(mode==='trash'?'Card trashed.':'Card moved.',()=>{let card=p[kind].splice(i,1)[0];if(mode==='discard')p.discard.push(card);if(mode==='return')p.hand.push(card)})
 showHand()
}
function acquire(kind,i,id){
 const p=player(),cost=+$('#cost').value,k={tech:'spice',tleilax:'specimen',market:'persuasion',reserve:id.endsWith('reclaimed-forces')?'specimen':'persuasion'}[kind]
 if(!Number.isInteger(cost)||cost<0||cost>p[k]){$('#warning').textContent='Check your available '+k+'.';return}
 change('Acquired '+CARDS[id].title+'.',()=>{
  p[k]-=cost
  if(kind==='tech'){p.tech.push(S.tech[i].shift());return}
  if(kind==='reserve'){if(id.endsWith('reclaimed-forces'))return;S.reserves[id]--}
  else {let row=kind==='market'?S.row:S.trow,pile=kind==='market'?S.market:S.tlei;if(pile.length)row[i]=pile.shift();else row.splice(i,1)}
  p.discard.push(id);if(id==='base-reserve-the-spice-must-flow')p.vp++
 })
}
function chooseLeader(id){change('Leader selected.',()=>player().leader=id)}
function inspect(kind,i,id){
 let p=player(),c=CARDS[id];if(!c)return
 let html='<img class="feature" src="'+c.img+'" alt="'+safe(c.title)+'">',buttons=''
 const act=mode=>"handAction('"+kind+"',"+i+",'"+mode+"')"
 if(kind==='hand')buttons+=btn(selected===i?'Deselect':'Play with agent',act('select'),'primary',S.placed||S.combat||S.finished)+btn('Discard',act('discard'))
 if(['hand','discard','played','intrigues'].includes(kind))buttons+=btn(kind==='intrigues'?'Use Intrigue':'Trash',act('trash'))
 if(kind==='discard')buttons+=btn('Return to hand',act('return'))
 if(kind==='leader')buttons+=btn('Change leader','leaderList()')
 if(kind==='choose')buttons+=btn('Select leader',"chooseLeader('"+id+"')",'primary')
 if(['market','tleilax','tech','reserve'].includes(kind)){
  let res=kind==='tech'?'spice':kind==='tleilax'||id.endsWith('reclaimed-forces')?'specimen':'persuasion'
  html+='<div class="counter"><label for="cost">Cost in '+res+' · '+p[res]+' available</label><input type="number" id="cost" min="0" max="'+p[res]+'" step="1" value="0"></div><p id="warning">Enter the printed cost after discounts. Use 0 for a free acquisition or manual payment.</p>'
  buttons+=btn(id.endsWith('reclaimed-forces')?'Pay and resolve manually':'Acquire',"acquire('"+kind+"','"+i+"','"+id+"')",'primary',kind==='reserve'&&!S.reserves[id])
 }
 show(c.deck+' · '+labels[BOARD_KEYS.indexOf(c.box)],safe(c.title),html+bar(buttons+btn('Close','closeDialog()')))
}
function shipping(){
 let p=player()
 if(!p.freight)return ledger()
 show('Rise of Ix','Recall freight','<p>Return from level '+p.freight+'. Select the first reward below. Resolve troop and influence rewards and technology discounts in Manage pieces.</p>'+bar(btn('5 Solari · others get 1',"recall('solari')",'primary')+btn('2 spice',"recall('spice')")))
}
function recall(k){change('Freighter recalled. Resolve any higher-level rewards.',()=>{if(k==='solari')S.players.forEach(a=>a.solari+=a===player()?5:1);else player().spice+=2;player().freight=0})}
function interact(a){
 if(!a)return
 let {kind,id,card}=a,p=player()
 if(order){
  if(kind==='combat')stepOrder(1)
  if(kind==='garrison'&&id===order.index)stepOrder(-1)
  return
 }
 if(kind==='action')return space(id)
 if(kind==='research')return researchNext(id)
 if(kind==='agent')return actionList()
 if(kind==='garrison')return openOrder(id)
 if(kind==='combat')return openOrder()
 if(kind==='shipping')return shipping()
 if(['resources','influence','score','tleilaxu'].includes(kind))return ledger()
 if(kind==='personal'||kind==='intrigue')return takeOne(kind==='intrigue')
 if(kind==='conflicts')return inspect('conflict',0,S.conflicts[S.round-1])
 if(kind==='imperium')return show('Imperium deck','Market row',thumbs(S.row,'market'))
 if(kind==='discard')return showHand()
 if(kind==='played')return inspect(kind,p.played.length-1,card)
 inspect(kind,id,card)
}

