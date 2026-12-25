
const safe=x=>String(x).replaceAll('&','&amp;').replaceAll('"','&quot;').replaceAll('<','&lt;').replaceAll('>','&gt;')
const modal=$('#modal'),icons={solari:'solari',water:'water',spice:'spice',vp:'victory-point',troops:'troop',battle:'combat',persuasion:'persuasion',ships:'dreadnought',specimen:'specimen',beetle:'tleilaxu',freight:'shipping',agents:'swordmaster'}
const resourceNames={solari:'Solari',water:'Water',spice:'Spice',troops:'Garrison',battle:'In combat',vp:'Victory points',ships:'Dreadnoughts',agents:'Available agents',persuasion:'Persuasion',specimen:'Specimens',beetle:'Tleilaxu',freight:'Freight'}
const icon=k=>'<img src="'+ICONS[icons[k]||k]+'" alt="">',btn=(text,action,cls='',disable=false)=>'<button class="'+cls+'" onclick="'+action+'" '+(disable?'disabled':'')+'>'+text+'</button>',bar=s=>'<div class="bar">'+s+'</div>',title=()=>labels[BOARD_KEYS.indexOf(S.key)]
function show(label,name,html,maintain=false){
 let y=modal.scrollTop
 $('#content').innerHTML='<small>'+label+'</small><h2>'+name+'</h2>'+html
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
 $('#profiles').innerHTML=switcher()
 $('#players').innerHTML=S.players.map((a,i)=>'<div class="player '+(i===S.turn?'current':'')+'">'+dot(a)+'<span>'+a.name+'</span><em>'+(a.passed?'Revealed':i===S.turn?'Turn':'')+'</em>'+icon('vp')+'<b>'+a.vp+'</b></div>').join('')
 $('#round').innerHTML='<small>'+(S.finished?'Final':S.combat?'Combat':'Round')+'</small><h3>'+S.round+' / 10</h3>'
 $('#stats').innerHTML=['water','spice','solari','troops','agents','persuasion',...(ixOn()?['ships','freight']:[]),...(imOn()?['specimen','beetle']:[])].map(k=>'<span title="'+resourceNames[k]+'">'+icon(k)+p[k]+'</span>').join('')
 $('#turn').textContent=p.name+' · '+p.agents+' agents'
 $('#mobile').textContent=p.name+' · '+S.round+'/10 · Menu'
 $('#last').textContent=selected>=0?CARDS[p.hand[selected]].title+' selected. Choose an agent space.':S.last
 $('#next').textContent=S.finished?'New game':S.combat?'Recall':S.placed?'End turn':'Reveal'
 $('#undo').disabled=!historyStack.length
 save();invalidate()
}
function mobileMenu(){show('Round '+S.round,title(),'<p>'+S.last+'</p>'+bar(btn('Manage pieces','ledger()')+btn('Cards','showHand()')+btn('Board spaces','actionList()')))}
function settings(){
 show('Local table · Preview','Table setup','<p>Switch between four saved tables. Each setup keeps its own players, pieces and draw piles on this device.</p><div class="grid">'+switcher()+'</div><p>'+title()+' · '+S.players.length+' players · Round '+S.round+'</p>'+bar(btn('Change leader','leaderList()')+btn('View cards','showHand()')+btn('Fit table','viewHome();closeDialog()'))+'<h3 style="margin-top:20px">Start a fresh deal</h3><p>Choose a player count to redeal the current setup. Two seats use manual play without House Hagal.</p>'+bar([2,3,4].map(i=>btn(i+' players','redeal('+i+')')).join(''))+'<p class="notice">Private pass-and-play preview. Card text, trading and final scoring need manual resolution.</p>')
}
function redeal(i){show('Fresh deal',title(),'<p>This replaces the progress on this setup only. Deal a new table for '+i+' players?</p>'+bar(btn('Cancel','settings()')+btn('Deal cards',"activate('"+S.key+"',"+i+")",'primary')))}
function help(){
 show('Local play · '+title(),'At the table','<p><b>1. Select a card.</b> Tap a card in the near row to inspect it or play it. Use its printed access symbols to choose a matching space. Access is manual, so you can also send an agent directly.</p><p><b>2. Place an agent.</b> Tap the illustration on a board space. Confirm to pay the cost and collect the basic rewards. Use Manage pieces for troop deployment and any adjustments.</p><p><b>3. Pass the device.</b> Choose End turn. When ready to stop placing agents, choose Reveal, apply remaining card effects, buy from the top row and end your turn.</p><p><b>4. Resolve combat.</b> Once all players reveal, inspect the face-up conflict. Award rewards in Manage pieces, then choose Recall for the next round.</p><p><b>Expansions.</b> Tap a freight space to recall, a technology stack to acquire, or an adjacent research hex to advance. The two Tleilaxu cards sit to the left. The Table menu switches setups.</p><p><b>Manual rules.</b> Check card access, leader abilities, purchases, combat, alliances, control, track bonuses and final scores against your cards. Hands are visible to whoever holds this device. This preview has no online rooms, bots or automatic winner.</p><p><b>View.</b> Drag to orbit, right drag or Shift-drag to pan, and scroll or pinch to zoom. Press Home to recenter. Use Undo to reverse the latest move, including a turn change.</p>'+bar(btn('Back to table','closeDialog()','primary')))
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
 change(p.name+' · Pieces adjusted.',()=>{if(Number.isInteger(f))p.influence[f]=clamp(p.influence[f]+amount,0,6);else p[k]=clamp(p[k]+amount,0,limits[k]||99)})
 ledger(i,true)
}
function deploy(i,amount){
 let p=S.players[i]
 change(p.name+(amount>0?' deployed a troop.':' returned a troop.'),()=>{p.battle+=amount;p.troops-=amount});ledger(i,true)
}
function ledger(i=S.turn,keep=false){
 let p=S.players[i]
 function counter(k,name,symbol,n){
  let act="adjust("+i+",'"+k+"',"
  return '<div class="counter">'+icon(symbol)+'<span>'+name+'</span>'+btn('−',act+'-1)','',!n)+'<b>'+n+'</b>'+btn('+',act+'1)','',n>=(Number.isInteger(k)?6:limits[k]||99))+'</div>'
 }
 show('Current turn · '+player().name,'Manage pieces',bar(S.players.map((q,j)=>btn(q.name,'ledger('+j+')',j===i?'active':'')).join(''))+bar(btn('Deploy troop','deploy('+i+',1)','',!p.troops||p.battle>=12)+btn('Return troop','deploy('+i+',-1)','',!p.battle||p.troops>=12))+'<p>'+p.name+' · '+p.troops+' in garrison · '+p.battle+' in combat</p>'+resources().map(k=>counter(k,resourceNames[k],k,p[k])).join('')+houses.map((n,j)=>counter(j,n,['emperor','spacing-guild','bene-gesserit','fremen'][j],p.influence[j])).join('')+bar(btn('Done','closeDialog()','primary')),keep)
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
 if(kind==='action')return space(id)
 if(kind==='research')return researchNext(id)
 if(kind==='agent')return actionList()
 if(kind==='garrison')return ledger(id)
 if(kind==='shipping')return shipping()
 if(['combat','resources','influence','score','tleilaxu'].includes(kind))return ledger()
 if(kind==='personal'||kind==='intrigue')return takeOne(kind==='intrigue')
 if(kind==='conflicts')return inspect('conflict',0,S.conflicts[S.round-1])
 if(kind==='imperium')return show('Imperium deck','Market row',thumbs(S.row,'market'))
 if(kind==='discard')return showHand()
 if(kind==='played')return inspect(kind,p.played.length-1,card)
 inspect(kind,id,card)
}

