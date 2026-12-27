
const all=Object.values(CARDS),BOARD_KEYS=['base','ix','immortality','both'],labels=['Classic','Rise of Ix','Immortality','Ix + Immortality'],colors=['#ef5444','#54a1ed','#47b47d','#e1b54e']
const shuffle=arr=>{let a=arr.slice();for(let j=a.length-1;j>0;j--){let i=Math.floor(Math.random()*(j+1));[a[i],a[j]]=[a[j],a[i]]}return a}
const expansion=(key,box)=>box==='base'||key===box||key==='both'
const activeCards=k=>all.filter(x=>expansion(k,x.box))
const take=(bag,n)=>bag.splice(0,n)
const setup=(key,n=3)=>{
 const cards=activeCards(key),pile=(type,test=()=>true)=>shuffle(cards.filter(a=>a.deck===type&&test(a)).flatMap(a=>Array(a.copies).fill(a.id)))
 const leaders=pile('leader'),im=expansion(key,'immortality')
 const start=cards.filter(a=>a.deck==='starter'&&a.box!=='ix'&&(!im||!a.id.endsWith('dune-the-desert-planet'))).flatMap(a=>Array(a.perPlayer).fill(a.id))
 const players=Array.from({length:n},(_,i)=>{
  let deck=shuffle(start)
  return{color:colors[i],name:['Red','Blue','Green','Yellow'][i],leader:leaders[i],hand:take(deck,5),deck,discard:[],intrigues:[],played:[],tech:[],agents:2,solari:0,water:1,spice:0,troops:3,battle:0,ships:0,persuasion:0,vp:n===4?1:0,influence:[0,0,0,0],freight:0,study:'research-0',beetle:0,specimen:0,council:false,passed:false}
 })
 const market=pile('imperium'),tech=pile('tech'),tlei=pile('tleilax'),conflicts=[1,2,3].flatMap((tier,i)=>pile('conflict',a=>a.tier===tier).slice(0,[1,5,4][i]))
 return{key,players,round:1,first:0,turn:0,placed:false,placements:{},market,row:take(market,5),tech:[take(tech,6),take(tech,6),take(tech,6)],tlei,trow:take(tlei,2),conflicts,intrigue:pile('intrigue'),reserves:Object.fromEntries(cards.filter(c=>c.deck==='reserve').map(c=>[c.id,c.copies])),bonus:{'imperial-basin':0,'hagga-basin':0,'the-great-flat':0},last:'Choose a space to send your first agent.'}
}
let S,BW,positions,historyStack=[],selected=-1,matchCache={},savedKey='both'
const player=()=>S.players[S.turn],ixOn=()=>expansion(S.key,'ix'),imOn=()=>expansion(S.key,'immortality')
const spaces=['emperor','guild','bene','fremen'],houses=['Emperor','Spacing Guild','Bene Gesserit','Fremen']
const actions={
 'conspire':['4 spice · Gain 5 Solari, 2 troops and an Intrigue.',{spice:4},{solari:5,troops:2},0],
 'wealth':['Gain 2 Solari.',{},{solari:2},0],
 'heighliner':['6 spice · Gain 5 troops and 2 water.',{spice:6},{troops:5,water:2},1],
 'foldspace':['Take a Foldspace card.',{},{},1],
 'selective-breeding':['2 spice · Trash one card manually. Draw two.',{spice:2},{},2],
 'secrets':['Draw an Intrigue. Resolve any theft manually.',{},{},2],
 'hardy-warriors':['1 water · Gain 2 troops.',{water:1},{troops:2},3],
 'stillsuits':['Gain 1 water.',{},{water:1},3],
 'high-council':['5 Solari · Take a seat and gain 2 persuasion on reveal.',{solari:5},{}],
 'swordmaster':['8 Solari · Unlock a third agent.',{solari:8},{}],
 'mentat':['2 Solari · Draw one and gain a temporary agent.',{solari:2},{}],
 'hall-of-oratory':['Gain 1 troop and 1 persuasion.',{},{troops:1,persuasion:1}],
 'rally-troops':['4 Solari · Gain 4 troops.',{solari:4},{troops:4}],
 'secure-contract':['Gain 3 Solari.',{},{solari:3}],
 'sell-melange':['Trade spice for Solari.',{},{}],
 'interstellar-shipping':['Requires 2 Guild influence. Advance shipping twice. Use the track for a recall.',{},{}],
 'smuggling':['Gain 1 Solari and advance shipping. Tap the track to recall.',{},{solari:1}],
 'tech-negotiation':['Gain 1 persuasion. Apply your discount or send a negotiator manually.',{},{persuasion:1}],
 'dreadnought':['3 Solari · Add a dreadnought. Tap a tech stack to buy.',{solari:3},{ships:1}],
 'arrakeen':['Gain 1 troop and draw a card.',{},{troops:1}],
 'carthag':['Gain 1 troop and draw an Intrigue.',{},{troops:1}],
 'research-station':['2 water · Draw three cards.',{water:2},{}],
 'sietch-tabr':['Requires 2 Fremen influence. Gain 1 troop and 1 water.',{},{troops:1,water:1}],
 'imperial-basin':['Harvest 1 spice and the accumulated bonus.',{},{spice:1}],
 'hagga-basin':['1 water · Harvest 2 spice and the accumulated bonus.',{water:1},{spice:2}],
 'the-great-flat':['2 water · Harvest 3 spice and the accumulated bonus.',{water:2},{spice:3}]
}
function draw(p,n){while(n-->0){if(!p.deck.length)p.deck=shuffle(p.discard.splice(0));if(!p.deck.length)break;p.hand.push(p.deck.shift())}}
function deal(p){if(S.intrigue.length)p.intrigues.push(S.intrigue.shift())}
function save(){
 matchCache[S.key]=S
 try{localStorage.setItem('arrakis-preview-2',JSON.stringify({savedKey:S.key,matchCache}))}catch{}
}
function activate(key,reset=0){
 S=reset?setup(key,reset):matchCache[key]||setup(key)
 BW=BOARDS[key].units[0]*.07
 positions=Object.fromEntries(BOARDS[key].regions.map(({id,rect:[x,y,w,d],kind,label})=>[id,{x:(x+w/2)*.07-BW/2,z:(y+d/2)*.07-42,w:w*.07,d:d*.07,kind,label}]))
 selected=-1;historyStack=[];animation=null;hot=null;closeDialog();viewHome();refresh()
}
function change(msg,fn){
 historyStack.push(JSON.stringify(S));if(historyStack.length>80)historyStack.shift()
 fn();S.last=msg;selected=-1;closeDialog();refresh()
}
function undo(){if(!historyStack.length)return;S=JSON.parse(historyStack.pop());animation=null;selected=-1;closeDialog();refresh()}
// Manual tables allow adjustments at any time. The two stacks have independent
// limits and a player can have more than twelve in reserve after collecting
// rewards. Never truncate an existing stack or save a half-finished order.
function planTroops(p,amount=0){
 const lo=0-Math.min(p.battle,Math.max(0,12-p.troops))
 const hi=Math.min(p.troops,Math.max(0,12-p.battle))
 const delta=Number.isInteger(amount)?Math.max(lo,Math.min(hi,amount)):0
 return {lo,hi,delta,troops:p.troops-delta,battle:p.battle+delta}
}
function moveTroops(index,amount){
 const p=S.players[index]
 if(!p||!Number.isInteger(amount)||!amount)return false
 const plan=planTroops(p,amount)
 if(plan.delta!==amount)return false
 const count=Math.abs(amount)
 change(p.name+(amount>0?' deployed ':' withdrew ')+count+(count===1?' troop.':' troops.'),()=>{
  p.troops=plan.troops
  p.battle=plan.battle
 })
 return true
}
function issue(id,price){
 const p=player()
 if(S.finished||S.combat)return 'Resolve the round before sending another agent.'
 if(S.placed)return 'End this turn before placing another agent.'
 if(S.placements[id]!=null)return 'This space is occupied.'
 if(!p.agents)return 'All agents are on the board. Reveal to finish the round.'
 if(id==='high-council'&&p.council||id==='swordmaster'&&p.master)return 'You already have this upgrade.'
 if(id==='dreadnought'&&p.ships>=2)return 'You already have two dreadnoughts.'
 if(id==='interstellar-shipping'&&p.influence[1]<2)return 'You need 2 Spacing Guild influence.'
 if(id==='sietch-tabr'&&p.influence[3]<2)return 'You need 2 Fremen influence.'
 for(let key in price)if(p[key]<price[key])return 'You need '+price[key]+' '+key+'.'
 return ''
}
function place(id,trade=2){
 const p=player(),[desc,cost,prize,f]=actions[id],r=positions[id]
 if(id==='sell-melange'){cost.spice=trade;prize.solari=2*trade+2}
 let fail=issue(id,cost);if(fail){toast(fail);return}
 let origin=homePiece(p.agents-1),card=selected>=0?p.hand[selected]:null
 change(p.name+' · '+r.label+(id==='research-station'&&imOn()?' · Tap a Research hex to advance.':' · End turn when ready.'),()=>{
  for(let key in cost)p[key]-=cost[key]
  for(let key in prize)p[key]+=prize[key]
  if(card)p.played.push(p.hand.splice(selected,1)[0])
  if(id in S.bonus){p.spice+=S.bonus[id];S.bonus[id]=0}
  if(f!==undefined&&p.influence[f]<6){p.influence[f]++;if(p.influence[f]===2)p.vp++;if(p.influence[f]===4){if(f===0)p.troops+=2;if(f===1)p.solari+=3;if(f===2)deal(p);if(f===3)p.water++}}
  if(id==='high-council')p.council=true
  if(id==='swordmaster'){p.master=true;p.agents++}
  if(p.mentat){ S.mentatAt=id; p.mentat=false }
  if(id==='mentat'){p.mentat=true;p.agents++;draw(p,1)}
  if(id==='arrakeen')draw(p,1)
  if(id==='selective-breeding')draw(p,2)
  if(['secrets','carthag','conspire'].includes(id))deal(p)
  if(id==='foldspace'&&S.reserves['base-reserve-foldspace']){p.discard.push('base-reserve-foldspace');S.reserves['base-reserve-foldspace']--}
  if(id==='research-station')draw(p,imOn()?2:3)
  if(id==='smuggling'||id==='interstellar-shipping')p.freight=Math.min(3,p.freight+(id==='smuggling'?1:2))
  if(card==='immortality-starter-experimentation')p.specimen++
  p.agents--;S.placed=true;S.placements[id]=S.turn
  animation={id,origin,start:performance.now(),duration:matchMedia('(prefers-reduced-motion: reduce)').matches?1:560}
 })
}
function advance(){
 const p=player()
 if(S.finished)return settings()
 if(S.combat)return change(S.round===10?'Game complete. Compare final scores.':'Agents recalled. A new conflict is in play.',()=>{
  if(S.round===10){S.finished=true;S.combat=false;return}
  for(let id in S.bonus)if(S.placements[id]==null)S.bonus[id]++
  S.round++;S.placements={};S.mentatAt=null;S.first=(S.first+1)%S.players.length;S.turn=S.first;S.combat=false;S.placed=false
  S.players.forEach(p=>{p.discard.push(...p.hand.splice(0),...p.played.splice(0));p.battle=0;p.mentat=false;p.passed=false;p.agents=p.master?3:2;p.persuasion=0;draw(p,5)})
 })
 if(!S.placed&&!p.passed)return change(p.name+' revealed. Take cards from the market, then end your turn.',()=>{
  p.passed=true;S.placed=true;p.persuasion+=(p.council?2:0)+p.hand.reduce((n,id)=>n+(id.includes('convincing-argument')?2:/diplomacy|dune-the-desert-planet|reconnaissance|signet-ring|experimentation/.test(id)?1:0),0)
 })
 let next=(S.turn+1)%S.players.length
 const end=S.players.every(x=>x.passed)
 if(!end)while(S.players[next].passed)next=(next+1)%S.players.length
 change(end?'Combat · Award the conflict rewards manually, then recall agents.':S.players[next].name+' to play. Select a card or choose an action space.',()=>{
  S.placed=false;S.combat=end;if(!end)S.turn=next
 })
}
function researchNext(id){
 let p=player(),curr=positions[p.study],next=positions[id]
 if(!next||next.kind!=='research')return
 if(p.study==='research-0'?id!=='research-1-1':Math.abs(next.x-curr.x-4.3225)>.1||Math.abs(next.z-curr.z)>4.1)return toast('Choose an adjacent hex one column to the right.')
 let bonus={'1-1':'specimen','2-1':'specimen','2-2':'beetle','3-1':'study','3-2':'trash','3-3':'pair','4-1':'beetle','4-2':'specimen','4-3':'study','5-1':'study','5-2':'specimen','5-3':'solari','6-1':'spice','6-2':'beetle','6-3':'influence','7-1':'beetle','7-2':'cycle','7-3':'trash','8-1':'double','8-2':'beetle','8-3':'trade'}[id.slice(9)]
 change('Research advanced. Resolve optional exchanges and genetic bonuses manually.',()=>{
  p.study=id;if(['pair','specimen'].includes(bonus))p.specimen++;if(['pair','beetle'].includes(bonus))p.beetle=Math.min(7,p.beetle+1)
  if(bonus==='solari')p.solari++;if(bonus==='spice')p.spice++;if(bonus==='double')p.spice+=2
 })
}

