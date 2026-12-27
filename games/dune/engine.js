'use strict';
const { randomInt, randomUUID } = require('node:crypto');
const C = require('./dune-content');
const { groups, leaders, cards, flags, research } = C;
const defaults = () => ({ix:true,imm:true,watch:false,variant:'standard',draft:'dice',style:'balanced',difficulty:'normal'});
function cleanSettings(patch={},old=defaults()) {
  const settings = {...old};
  for (const k of ['ix','imm','watch']) if (typeof patch[k]==='boolean') settings[k]=patch[k];
  for (const [k,values] of Object.entries({
    variant:['standard','epic','eleven'],draft:['dice','reverse','random'],
    style:['balanced','combat','economic'],difficulty:['easy','normal','hard']
  })) if (values.includes(patch[k])) settings[k]=patch[k];
  if ((!settings.ix && settings.variant==='epic') || (!settings.imm && settings.variant==='eleven')) settings.variant='standard';
  return settings;
}
const canStart=(_,n)=>n<2 || n>4?'Choose 2–4 seats, including practice bots.':null;
function shuffle(xs) {
  const a=xs.slice();
  for (let i=a.length-1;i>0;i--) {
    const j=randomInt(i+1);
    [a[i],a[j]]=[a[j],a[i]];
  }
  return a;
}
const active=g=>g.players.find(p=>p.pid===g.turn);
const byId=(g,id)=>g.players.find(p=>p.pid===id) || (id==='hagal'?g.hagal:null);
const everyone=g=>g.hagal?[...g.players,g.hagal]:g.players;
const has=(p,id)=>p.tech.some(t=>t.printId===id);
const hero=p=>leaders.find(l=>l.id===p.leader);
const supply=p=>12-p.garrison-p.troops-p.specimen-p.negotiators;
const deployed=p=>p.troops+p.dreads;
const strength=p=>deployed(p)?2*p.troops+(p.leader==='rhombur'?4:3)*p.dreads+
  p.sword:0;
const score=(g,p)=>p.rival?0:p.vp+p.inf.filter(x=>x>=2).length+g.alliances.filter(x=>x===p.pid).length;
function log(g,text,p=null) {
  g.log.unshift({round:g.round,pid:p?.pid,text});
  g.log.length=Math.min(g.log.length,100);
}
function player(pid,color) {
  return {pid,color,seat:null,leader:null,roll:[],vp:0,solari:0,water:1,spice:0,inf:[0,0,0,0],
    garrison:0,troops:0,dreads:0,hangar:0,negotiators:0,freighter:0,tech:[],
    x:0,y:0,beetle:0,specimen:0,atomics:false,agents:0,master:false,council:false,
    sword:0,persuasion:0,spoken:false,revealed:false,deck:[],discard:[],hand:[],played:[],intrigue:[]};
}
// Ties only reroll within the tied group. Compare successive dice lexicographically.
function rollOrder(players) {
  if (players.length<2) return players;
  const buckets=Array.from({length:6},()=>[]);
  for(const p of players) {
    const die=randomInt(1,7);
    p.roll.push(die);
    buckets[die-1].push(p);
  }
  return buckets.reverse().flatMap(rollOrder);
}
function start(ctx,options=defaults()) {
  const opts=cleanSettings(options),players=ctx.onlineIds().map(player);
  if(canStart(opts,players.length)) throw new RangeError('Invalid player count');
  const {leaders:roster,reserve}=C.composition(opts);
  const order=opts.draft==='dice'?rollOrder(players):shuffle(players);
  const g={ctx,opts,players,roster,id:'dune',match:randomUUID(),rev:0,phase:'draft',
    draftOrder:order.map(p=>p.pid),round:0,log:[],step:0,turn:order[0].pid,
    spaces:C.board(opts),occupied:{},alliances:Array(4).fill(null),bonus:{},control:{},blockade:{},
    queue:[],reserve,first:0,reactions:[],voices:[],removed:[],
    goal:opts.variant==='epic'?12:opts.variant==='eleven' && players.length<4?11:10};
  if(opts.draft!=='dice') {
    const randomLeaders=shuffle(roster);
    order.forEach((p,i)=>{p.seat=i+1;if(opts.draft==='random')p.leader=randomLeaders[i].id;});
    g.step=players.length;
    g.turn=order.at(-1).pid;
    if(opts.draft==='random'){setup(g);settle(g);}
  }
  g.revoked=[];
  g.history=new Map();
  record(g);
  return g;
}
function draftOptions(g,p,add) {
  const n=g.players.length;
  function choose(key,value,label) {
    p[key]=value;
    log(g,'chose '+label,p);
    if(++g.step===2*n) return setup(g);
    g.turn=g.draftOrder[g.step<n?g.step:2*n-1-g.step];
  }
  if(!p.seat) for(let i=1;i<=n;i++) if(!g.players.some(q=>q.seat===i))
    add('seat','Seat '+i,()=>choose('seat',i,'seat '+i),{seat:i},6-i);
  if(!p.leader) for(const l of g.roster) if(!g.players.some(q=>q.leader===l.id))
    add('leader',l.name,()=>choose('leader',l.id,l.name),{leader:l.id},4);
}
function setup(g) {
  g.players.sort((a,b)=>a.seat-b.seat);
  const {ix,imm,variant}=g.opts,epic=variant==='epic';
  const pool=C.composition(g.opts);
  const tier=(k,n)=>shuffle(pool.conflicts.filter(c=>c.tier===k)).slice(0,n);
  g.conflicts=[...tier(1,epic?0:1),...tier(2,5),...tier(3,epic?5:4)];
  g.deck=shuffle(pool.imperium);g.market=g.deck.splice(0,5);
  g.samples=shuffle(pool.tleilax);g.row=g.samples.splice(0,2);g.prize=imm?2:0;
  const tiles=shuffle(pool.tech);
  g.stacks=ix?[0,6,12].map(i=>tiles.slice(i,i+6)):[];
  g.plots=shuffle(pool.plots);g.spent=[];
  for(const p of g.players) {
    p.deck=shuffle(pool.starter);p.discard=pool.discard.slice();
    p.garrison=epic?5:3;p.vp=Number(g.players.length===4 && variant!=='eleven');
    p.atomics=imm;
    if(epic)intrigue(g,p);
    if(p.leader==='beast')p.solari=p.spice=1;
    if(p.leader==='yuna')p.water=0;
    if(p.leader==='tessia')p.snoopers=[0,1,2,3];
  }
  if(g.players.length===2) {
    g.hagal={...player('hagal',4),rival:true,water:0};
    g.rivalDeck=[];
  }
  const baron=g.players.find(p=>p.leader==='baron');
  if(baron){g.phase='secret';g.turn=baron.pid;}
  else openingIntel(g);
}
function openingIntel(g) {
  const p=g.players.find(q=>q.leader==='hundro');
  if(!p)return beginRound(g);
  g.phase='intel';g.turn=p.pid;queue(g,'inspectPlot');
}
function resetTurn(p) {
  p.sent=null;p.fresh=p.newShip=p.deployedNow=p.unitsNow=p.carry=p.spiceGuild=0;
  p.envoy=p.bypass=p.ambush=p.gainedSpice=p.started=false;
  delete p.ilesaIndex;
}
function giveTurn(g,p) {
  resetTurn(p);
  g.phase='agent';g.turn=p.pid;
  g.voices=g.voices.filter(v=>v.pid!==p.pid);
  if(p.aside && p.turns===1){
    p.ilesaIndex=p.hand.length;
    p.hand.push(p.aside);
    log(g,'revealed '+cards[p.aside].name+' for One Step Ahead',p);
    delete p.aside;
  }
}
function draw(p,n=1) {
  for(let i=0;i<n;i++) {
    if(!p.deck.length){p.deck=shuffle(p.discard);p.discard=[];}
    if(!p.deck.length)break;
    p.hand.push(p.deck.pop());
  }
}
function intrigue(g,p,n=1) {
  for(let i=0;i<n;i++) {
    if(!g.plots.length){g.plots=shuffle(g.spent);g.spent=[];}
    if(g.plots.length)p.intrigue.push(g.plots.pop());
  }
}
function beginRound(g) {
  g.round++;
  g.conflict=g.conflicts.shift();
  g.occupied={};g.voices=[];g.phase='agent';g.mentat=!g.nextMentat;
  g.turn=g.players[g.first].pid;
  for(const p of everyone(g)) {
    p.agents=p.rival?3:2+Number(p.master)+Number(g.nextMentat===p.pid);
    p.sword=p.persuasion=0;
    p.revealed=p.spoken=p.topdeck=p.disposed=false;p.discount=0;
    p.bonusP=p.turns=p.extraTurns=p.push=0;
    p.held=[];p.reveal=[];p.shownSwords=0;p.bashars=0;
    resetTurn(p);
    p.returnIds=[];p.playRefs=[];p.revealRefs=[];p.nextRef=0;
    for(const t of p.tech)t.used=false;
    if(!p.rival)draw(p,5+Number(has(p,'ix-tech-holtzman-engine')));
    if(has(p,'ix-tech-shuttle-fleet'))p.solari+=2;
  }
  delete g.nextMentat;
  g.combatPlays=[];
  log(g,g.conflict.name+' · Conflict '+['','I','II','III'][g.conflict.tier]);
  const ilesa=g.players.find(q=>q.leader==='ilesa');
  if(ilesa && ilesa.hand.length){g.phase='setAside';g.turn=ilesa.pid;return;}
  defense(g);
}
function defense(g) {
  g.phase='agent';g.turn=g.players[g.first].pid;
  const def=controller(g,g.conflict.flag);
  if(def && supply(def)) {
    if(def.rival)def.troops++;
    else {g.phase='defense';g.turn=def.pid;}
  }
}
function controller(g,name) {
  return byId(g,g.blockade[name]?.pid || g.control[name]);
}
function money(g,p,n) {
  if(n<=0)return;
  p.solari+=n+Number(p.pid===g.turn && p.leader==='yuna' && ['agent','resolve','buy'].includes(g.phase));
}
function trackBonus(g,p,i) {
  if(i===0)recruit(g,p,2);
  if(i===1)money(g,p,3);
  if(i===2)intrigue(g,p);
  if(i===3)p.water++;
}
function influence(g,p,i,n=1) {
  for(let j=0;j<n && p.inf[i]<6;j++){
    p.inf[i]++;
    if(p.inf[i]===4 && !p.rival)trackBonus(g,p,i);
    const owner=byId(g,g.alliances[i]);
    if(p.inf[i]>=4 && (!owner || owner.inf[i]<p.inf[i])) {
      g.alliances[i]=p.pid;
      log(g,'formed an alliance with '+groups[i],p);
    }
    if(p.inf[i]===2 && p.snoopers?.includes(i)) {
      p.snoopers=p.snoopers.filter(k=>k!==i);
      const collected=4-p.snoopers.length;
      if(collected===1)queue(g,'snoopDiscard');
      if(collected===2 || collected===4)trackBonus(g,p,i);
      if(collected>=3)influence(g,p,i);
    }
  }
}
function loseInfluence(g,p,i) {
  p.inf[i]--;
  if(g.alliances[i]!==p.pid)return;
  const ahead=everyone(g).filter(q=>q.inf[i]>=4 && q.inf[i]>p.inf[i]).sort((a,b)=>b.inf[i]-a.inf[i]);
  if(ahead.length || p.inf[i]<4)g.alliances[i]=ahead[0]?.pid??null;
}
function recruit(g,p,n) {
  const added=Math.min(supply(p),n);
  p.garrison+=added;
  if(g.turn===p.pid && ['agent','resolve'].includes(g.phase))p.fresh+=added;
  return added;
}
function countShips(g,p) {
  return p.hangar+p.dreads+Object.values(g.blockade).filter(t=>t.pid===p.pid).length;
}
function commission(g,p) {
  if(countShips(g,p)>=2)return;
  p.hangar++;
  if(g.turn===p.pid && ['agent','resolve'].includes(g.phase))p.newShip++;
}
function beetle(g,p) {
  if(p.beetle>=7)return;
  p.beetle++;
  if([2,6].includes(p.beetle))intrigue(g,p);
  if(p.beetle===4){gainSpice(g,p,g.prize);g.prize=0;}
  if([4,7].includes(p.beetle))p.vp++;
}
const tokens=s=>s?s.split(' '):[];
const parse=s=>{const [key,n='1']=s.split(':');return [key,+n];};
function queue(g,s,meta={}) {
  for(const token of tokens(s))g.queue.push({token,...meta});
}
const inPlay=p=>p.played.concat(p.reveal||[]);
const affiliation=(id,i)=>cards[id]?.affiliations.includes(i);
const allies=(p,i)=>inPlay(p).filter(id=>affiliation(id,i)).length;
const occupiedBy=(g,p)=>Object.keys(g.occupied).filter(k=>g.occupied[k].includes(p.pid));
const canTop=(p,tle)=>has(p,'ix-tech-spaceport') || p.topdeck || (tle && p.x>=4);
const flowCount=p=>[...p.deck,...p.discard,...p.hand,...inPlay(p)].filter(x=>x==='flow').length;
function gainSpice(g,p,n) {
  p.spice+=n;
  if(n>0 && g.turn===p.pid && ['agent','resolve','buy'].includes(g.phase)) {
    p.gainedSpice=true;
    while(p.spiceGuild>0){p.spiceGuild--;influence(g,p,1);}
  }
}
function onRemoved(g,id,discard=false) {
  if(cards[id].unload)queue(g,cards[id].reveal,{source:id});
  if(!discard) {
    if(Object.hasOwn(g.reserve,id))g.reserve[id]++;
    else g.removed.push(id);
    queue(g,cards[id].trash);
  }
}
function copyLabel(p,zone,i){
  const pile=p[zone];
  if(pile.indexOf(pile[i])===pile.lastIndexOf(pile[i]))return '';
  return ' #'+(i+1)+(zone==='played'&&p.returnIds.includes(p.playRefs[i])?' (Chairdog)':'');
}
function trashCard(g,p,zone,i,discard=false) {
  const [id]=p[zone].splice(i,1);
  if(zone==='played')p.playRefs.splice(i,1);
  if(zone==='reveal')p.revealRefs.splice(i,1);
  if(zone==='hand' && p.ilesaIndex!=null) {
    if(p.ilesaIndex===i)delete p.ilesaIndex;
    else if(p.ilesaIndex>i)p.ilesaIndex--;
  }
  if(discard)p.discard.push(id);
  onRemoved(g,id,discard);
  log(g,(discard?'discarded ':'trashed ')+cards[id].name,p);
}
// Several copies can have the same printId. References exist only for
// the time a physical copy can still be targeted by its own or a Graft effect.
function sourceLocation(p,id,ref) {
  if(!id)return null;
  if(ref!=null && ref===p.borrowRef && p.borrowed===id)return ['borrowed',0];
  for(const zone of ['played','reveal']){
    const refs=zone==='played'?p.playRefs:p.revealRefs;
    const i=ref==null?p[zone].lastIndexOf(id):refs.indexOf(ref);
    if(i>=0&&p[zone][i]===id)return [zone,i];
  }
  return null;
}
function removeSource(g,p,id,ref) {
  const loc=sourceLocation(p,id,ref);
  if(!loc)return false;
  if(loc[0]==='borrowed'){delete p.borrowed;delete p.borrowRef;onRemoved(g,id);}
  else trashCard(g,p,...loc);
  return true;
}
function returnPlayed(p,ref) {
  const j=p.playRefs.indexOf(ref);
  if(j<0)return;
  p.playRefs.splice(j,1);
  p.hand.push(...p.played.splice(j,1));
}
function deploy(g,p,n,ships=0) {
  p.garrison-=n;p.troops+=n;p.hangar-=ships;p.dreads+=ships;
  p.deployedNow+=n;p.unitsNow+=n+ships;
  if(p.deployedNow>=4 && p.secret) {
    for(const i of p.secret)influence(g,p,i);
    log(g,'revealed Masterstroke · '+p.secret.map(i=>groups[i]).join(' and '),p);
    p.secret=null;
  }
  if(p.ambush)for(let i=0;i<n;i++)queue(g,'forceRetreat');
}
function retreat(p,n,ships=0) {
  p.troops-=n;p.garrison+=n;p.dreads-=ships;p.hangar+=ships;
}
function reaction(g,p,token) {
  for(let i=1;i<g.players.length;i++){
    const q=g.players[(p.seat-1+i)%g.players.length];
    if(!q.revealed || token==='humanityChoice' && q.troops)g.reactions.push({pid:q.pid,token});
  }
}
function automatic(g,p) {
  for(let i=0;i<g.queue.length;) {
    const e=g.queue[i],[key,n]=parse(e.token);
    // Let a pending research advance unlock a marker before checking it.
    // A player can instead cash in the conditional at the current marker.
    if(['reflex','dnaSpice','dnaBeetle','dnaPersuasion','dnaPlot'].includes(key)
        && p.x<8 && !e.now && g.queue.some(q=>q.token==='research')){i++;continue;}
    switch(key) {
      case 'solari':money(g,p,n);break;
      case 'spice':gainSpice(g,p,n);break;
      case 'water':case 'vp':case 'persuasion':case 'sword':p[key]+=n;break;
      case 'troop':recruit(g,p,n);break;
      case 'deployFresh':{const added=recruit(g,p,n);deploy(g,p,added);p.fresh=Math.max(0,p.fresh-added);break;}
      case 'shippingTroops':{
        const transports=has(p,'ix-tech-troop-transports');
        const added=recruit(g,p,transports?3:2);
        if(transports && added && !g.deployment)queue(g,'deployTroop:'+added);
        break;
      }
      case 'draw':draw(p,n);break;
      case 'intrigue':intrigue(g,p,n);break;
      case 'specimen':p.specimen+=Math.min(n,supply(p));break;
      case 'negotiator':p.negotiators+=Math.min(n,supply(p));break;
      case 'beetle':for(let j=0;j<n;j++)beetle(g,p);break;
      case 'research':if(p.x<8){i++;continue;}draw(p);break;
      case 'harvest':
        gainSpice(g,p,n+(g.bonus[e.space]||0)+(p.carry||0)*n-Number(p.leader==='ariana'));
        g.bonus[e.space]=0;
        if(p.leader==='ariana')draw(p);
        break;
      case 'steal':
        for(const q of g.players)if(q!==p && q.intrigue.length>=4)
          p.intrigue.push(...q.intrigue.splice(randomInt(q.intrigue.length),1));
        break;
      case 'fold':if(g.reserve.fold){if(canTop(p,false)){i++;continue;}g.reserve.fold--;p.discard.push('fold');}break;
      case 'master':p.master=true;p.agents++;break;
      case 'council':p.council=true;if(p.leader==='earl')queue(g,'influence');break;
      case 'mentat':if(g.mentat){p.agents++;g.mentat=false;}break;
      case 'speech':p.spoken=true;break;
      case 'muster':recruit(g,p,g.alliances.includes(p.pid)?2:1);break;
      case 'ifGrafted':if(e.mate)beetle(g,p);break;
      case 'reflex':if(p.x>=4)draw(p,2);break;
      case 'returnMate':p.returnIds.push(e.mateRef);break;
      case 'consume':removeSource(g,p,e.source,e.sourceRef);break;
      case 'double':case 'doubleHarvest':case 'anywhere':case 'graftAccess':case 'borrow':
      case 'heighlinerDiscount':case 'bypass':break; // evaluated during placement
      case 'talents':p.sword+=2+2*Number(p.x>=4)+2*Number(p.x===8);break;
      case 'emperor':case 'guild':case 'bene':case 'fremen':
        influence(g,p,['emperor','guild','bene','fremen'].indexOf(key),n);break;
      case 'flowDiscount':p.discount+=3;break;
      case 'emperorAlliance':if(g.alliances[0]===p.pid)p.persuasion+=4;break;
      case 'guildAlliance':if(g.alliances[1]===p.pid)gainSpice(g,p,3);break;
      case 'guildDraw':if(p.inf[1]>=2)draw(p,2);break;
      case 'countFremen':p.persuasion+=2*allies(p,3);break;
      case 'wormSwords':p.sword+=4*Number(p.inf[3]>=2)+2*Number(g.alliances[3]===p.pid);break;
      case 'bondFremen':case 'bondSwords':case 'bondSpice':case 'bondReverend':case 'bondPersuasion':
        if(allies(p,3)>1)queue(g,({bondFremen:'fremen',bondSwords:'sword:'+n,bondSpice:'spice:'+n,
          bondReverend:'persuasion:3 spice',bondPersuasion:'persuasion:3'})[key],{source:e.source});
        break;
      case 'bgSpice':case 'bgInfluence':case 'bgDiscard':case 'bgFreight':case 'bgFremen':
        if(allies(p,2)>Number(affiliation(e.source,2) && p.played.includes(e.source))){
          if(key==='bgDiscard')reaction(g,p,'discardTwo');
          else queue(g,({bgSpice:'spice:2',bgInfluence:'influence',bgFreight:'freight freight',bgFremen:'fremen'})[key]);
        }
        break;
      case 'testHumanity':reaction(g,p,'humanityChoice');break;
      case 'raidGarrison':for(const q of everyone(g))if(q!==p && q.garrison)q.garrison--;break;
      case 'graftSpice':if(e.mate)gainSpice(g,p,2);break;
      case 'graftRecruit':if(e.mate)queue(g,'troop draw');break;
      case 'graftLab':if(e.mate)queue(g,'research specimen');break;
      case 'graftInfluence':if(affiliation(e.mate,0)||affiliation(e.mate,1))queue(g,'influence');break;
      case 'emperorSpice':if(p.inf[0]>=2)gainSpice(g,p,2);break;
      case 'countMate':money(g,p,e.iconCount);break;
      case 'spiceGuild':if(p.gainedSpice)influence(g,p,1);else p.spiceGuild++;break;
      case 'dnaSpice':if(p.x>=4)gainSpice(g,p,1);break;
      case 'dnaPersuasion':p.persuasion+=Number(p.x>=4)+Number(p.x===8);break;
      case 'dnaBeetle':if(p.x>=4)beetle(g,p);break;
      case 'dnaPlot':if(p.x===8)intrigue(g,p);break;
      case 'fremenReturn':if(g.alliances[3]===p.pid){
        returnPlayed(p,e.sourceRef);
      }break;
      case 'combatSpace':g.deployment=true;break;
      case 'bountyBonus':if(e.enemy)money(g,p,2);break;
      case 'desertAmbush':p.ambush=true;break;
      case 'dreadSwords':p.sword+=3*p.dreads;break;
      case 'basharBonus':p.bashars++;break;
      case 'imperialSwords':if(agentsOn(g,p,0))p.sword+=3;break;
      case 'webGains':
        if(p.inf[0]>=2)money(g,p,2);
        if(p.inf[1]>=2)draw(p);
        if(p.inf[3]>=2)p.water++;
        break;
      case 'extraTurn':p.extraTurns++;break;
      case 'nextMentat':g.nextMentat=p.pid;break;
      case 'infiltrate':p.bypass=true;break;
      case 'envoy':p.envoy=true;break;
      case 'charisma':if(g.phase==='buy')p.persuasion+=n;else p.bonusP+=n;break;
      case 'mission':p.topdeck=true;queue(g,'charisma');break;
      case 'refocus':p.deck=shuffle(p.deck.concat(p.discard));p.discard=[];draw(p);break;
      case 'turrets':
        p.sword+=2;for(const q of everyone(g))if(q!==p && q.dreads)retreat(q,0,1);
        break;
      case 'push':p.push++;break;
      case 'bindu':draw(p);queue(g,'binduPass');break;
      case 'poison':
        if(!p.deck.length){p.deck=shuffle(p.discard);p.discard=[];}
        if(p.deck.length)queue(g,'peekChoice');
        break;
      case 'harvestCells':queue(g,'specimen:2 harvestBuy');break;
      case 'inspectPlot':
        if(!e.pair){
          const pair=[];
          while(pair.length<2){
            if(!g.plots.length){g.plots=shuffle(g.spent);g.spent=[];}
            if(!g.plots.length)break;
            pair.push(g.plots.pop());
          }
          if(pair.length<2){p.intrigue.push(...pair);break;}
          e.pair=pair;
        }
        i++;continue;
      default:i++;continue;
    }
    g.queue.splice(i,1);
  }
}
function agentsOn(g,p,i) {
  return g.spaces.some(s=>s.group===i && g.occupied[s.name]?.includes(p.pid));
}
function price(p,s,ids) {
  if(!s.cost)return ['',0];
  const [resource,n]=parse(s.cost);
  const discount=Number(p.leader==='leto' && s.group===4 && resource==='solari')
    +2*Number(s.name==='Heighliner' && ids.includes('accord'));
  return [resource,Math.max(0,n-discount)];
}
function icons(g,p,id,grafted) {
  if(id==='blank' && grafted)return [0,1,2,3,4,5,6];
  if(id==='reach' && allies(p,2))return [4,5,6];
  if(id==='show' && everyone(g).every(q=>q===p || q.troops<p.troops))return [4,6];
  return cards[id].icons;
}
function accessible(g,p,s,ids) {
  const anywhere=ids.includes('kwisatz');
  if(g.voices.some(v=>v.space===s.name && v.pid!==p.pid))return false;
  if(!anywhere && !(p.envoy && s.group<4) && !ids.some(id=>icons(g,p,id,ids.length===2).includes(s.group)))return false;
  const occupants=g.occupied[s.name]||[];
  if(!anywhere && occupants.includes(p.pid))return false;
  if(occupants.length && !anywhere && !p.bypass && !ids.includes('infiltrator') &&
    !(p.leader==='helena' && [4,5].includes(s.group)) &&
    !ids.some(id=>cards[id].infiltrate?.includes(s.group)))return false;
  const [resource,n]=price(p,s,ids);
  if(resource && p[resource]<n)return false;
  switch(s.name) {
    case 'Sietch Tabr':return p.inf[3]>=2;
    case 'Interstellar Shipping':return p.inf[1]>=2;
    case 'High Council':return !p.council;
    case 'Swordmaster':return !p.master;
    default:return true;
  }
}
function recallAgent(g,p,name) {
  const occupants=g.occupied[name];
  occupants.splice(occupants.indexOf(p.pid),1);
  if(!occupants.length)delete g.occupied[name];
  p.agents++;
}
function place(g,p,s,indices,borrow,origin) {
  const ids=indices.map(i=>p.hand[i]);
  if(origin)recallAgent(g,p,origin);
  const enemy=!!g.occupied[s.name]?.some(pid=>pid!==p.pid);
  if(indices.includes(p.ilesaIndex)) {
    if(icons(g,p,p.hand[p.ilesaIndex],ids.length===2).length===1)gainSpice(g,p,1);
    else money(g,p,1);
  }
  delete p.ilesaIndex;
  for(const i of indices.slice().reverse())p.hand.splice(i,1);
  while(p.playRefs.length<p.played.length)p.playRefs.push(++p.nextRef);
  const refs=ids.map(()=>++p.nextRef);
  p.played.push(...ids);p.playRefs.push(...refs);
  if(borrow>=0){
    p.borrowed=takeRow(g,'market',borrow);p.borrowRef=++p.nextRef;
    ids.push(p.borrowed);refs.push(p.borrowRef);
  }
  p.agents--;p.sent=s.name;p.started=true;
  g.phase='resolve';g.lastSpace=s.name;g.deployment=s.combat;
  (g.occupied[s.name]??=[]).push(p.pid);
  const [resource,n]=price(p,s,ids);
  if(resource)p[resource]-=n;
  if(resource==='solari' && n && p.leader==='ilban')draw(p);
  if(s.group<4)influence(g,p,s.group,ids.some(id=>tokens(cards[id].agent).includes('double'))?2:1);
  controlBonus(g,s.name);
  queue(g,s.effect,{space:s.name});
  ids.forEach((id,i)=>{
    const mate=ids[1-i];
    let effect=cards[id].agent;
    if(effect==='copy')effect=cards[mate].agent;
    if(effect==='ring')effect=hero(p).ring;
    if(effect==='doubleHarvest')p.carry++;
    if(effect!=='copy')queue(g,effect,{source:id,sourceRef:refs[i],mate,mateRef:refs[1-i],enemy,group:s.group,
      iconCount:mate?icons(g,p,mate,true).length:0});
  });
  log(g,'sent '+ids.map(k=>cards[k].name).join(' + ')+' to '+s.name,p);
}
function controlBonus(g,space) {
  const q=controller(g,space);
  if(q && !q.rival) {
    if(space==='Imperial Basin')gainSpice(g,q,1);
    else money(g,q,1);
  }
}
function agentOptions(g,p,add) {
  {
    const play=(indices,borrow=-1)=>{
      const ids=indices.map(i=>p.hand[i]);
      if(borrow>=0)ids.push(g.market[borrow]);
      if(!p.agents && !ids.includes('kwisatz'))return;
      const origins=ids.includes('kwisatz')?[...(p.agents?[null]:[]),...occupiedBy(g,p)]:[null];
      for(const s of g.spaces)if(accessible(g,p,s,ids)) {
        let weight=s.group<4?8+(p.inf[s.group]%2===1?4:0)-p.inf[s.group]:4;
        if(s.name==='Swordmaster')weight=22-g.round;
        if(s.name==='High Council')weight=15-g.round/2;
        if(s.name==='Interstellar Shipping')weight=13;
        if(s.name==='Dreadnought' && !countShips(g,p))weight=11;
        if(s.name==='Smuggling')weight+=3;
        if(s.name==='Mentat')weight+=4;
        if(s.name==='Sell Melange' && p.spice>=3)weight+=5;
        if(s.combat && (p.garrison+p.hangar || s.effect.includes('troop')))
          weight+=g.opts.style==='combat'?6:2;
        if(s.group===6)weight+=(g.bonus[s.name]||0)+(g.opts.style==='economic'?4:1);
        if((ids.includes('power') || ids.includes('treachery')) && s.group<4)weight+=4;
        if(ids.includes('dagger') || ids.includes('seek'))weight+=1;
        if(ids.length===2)weight+=1;
        for(const origin of origins) {
          const detail=[borrow>=0?'Usurp '+cards[ids[1]].name:'',origin?'from '+origin:''].filter(Boolean).join(' · ');
          add('place',s.name,()=>place(g,p,s,indices,borrow,origin),{indices,space:s.name,detail},weight);
        }
      }
    };
    p.hand.forEach((id,i)=>{
      if(!cards[id].graft)play([i]);
      if(id==='usurp')g.market.forEach((_,slot)=>play([i],slot));
      for(let j=i+1;j<p.hand.length;j++)
        if(cards[id].graft || cards[p.hand[j]].graft)play([i,j]);
    });
  }
  add('reveal','Reveal hand',()=>{
    g.phase='buy';p.started=true;
    if(p.aside){p.hand.push(p.aside);delete p.aside;}
    for(const ref of p.returnIds)returnPlayed(p,ref);
    p.discount=0;p.spentP=0;
    p.persuasion+=Number(p.spoken)+2*Number(p.council)+p.bonusP+Number(has(p,'ix-tech-minimic-film'));
    if(has(p,'ix-tech-restricted-ordnance') && p.council)p.sword+=4;
    if(p.leader==='armand' && g.spaces.filter(s=>s.group>=4).reduce((a,s)=>a+(g.occupied[s.name]||[]).filter(x=>x===p.pid).length,0)>=2)
      queue(g,'trashPlay');
    p.reveal=p.hand.splice(0);
    for(const id of p.reveal){
      const sourceRef=++p.nextRef;p.revealRefs.push(sourceRef);
      const card=cards[id];
      if(/\bsword\b/.test(card.reveal) || (card.reveal.includes('bondSwords') && allies(p,3)>1)
        || (id==='riders' && p.inf[3]>=2))p.shownSwords++;
      queue(g,card.reveal,{source:id,sourceRef});
    }
    log(g,'revealed '+(p.reveal.map(id=>cards[id].name).join(', ')||'an empty hand'),p);
  },{},p.persuasion+p.hand.filter(x=>x==='argument').length*2>=9?12:0);
}
function takeRow(g,source,i) {
  const row=g[source],deck=source==='row'?g.samples:g.deck;
  const id=row[i];
  if(deck.length)row[i]=deck.shift();else row.splice(i,1);
  return id;
}
function acquire(g,p,id,source,i,dest) {
  if(source==='reserve')g.reserve[id]--;
  else if(source==='held')p.held.splice(i,1);
  else takeRow(g,source,i);
  p[dest].push(id);
  queue(g,cards[id].acquire,{source:id});
  log(g,'acquired '+cards[id].name+(dest==='deck'?' on top':''),p);
}
function purchaseOptions(g,p,add,harvest=0) {
  function offer(id,source,i) {
    const card=cards[id],tle=source==='row',resource=tle?'specimen':'persuasion';
    const cost=Math.max(0,card.cost-(source==='held'?1:0)-(id==='flow'?p.discount:0));
    if(p[resource]<cost)return;
    const topAllowed=canTop(p,tle);
    for(const top of topAllowed?[true,false]:[false]) {
      add('buy',card.name+(top?' · top of deck':topAllowed?' · discard':''),()=>{
        p[resource]-=cost;
        if(!tle)p.spentP+=cost;
        if(harvest)g.queue.splice(harvest-1,1);
        acquire(g,p,id,source,i,top?'deck':'discard');
      },{source,i,id,top,cost},(id==='flow'?50:card.cost)+(tle?3:0)+Number(top));
    }
  }
  if(!harvest){
    g.market.forEach((id,i)=>offer(id,'market',i));
    p.held.forEach((id,i)=>offer(id,'held',i));
    for(const id of ['liaison','flow'])if(g.reserve[id])offer(id,'reserve',id);
  }
  g.row.forEach((id,i)=>offer(id,'row',i));
  if(g.opts.imm && p.specimen>=cards.forces.cost)for(const [effect,label] of [['troop:2','Recruit 2 troops'],['beetle','Advance Tleilaxu']])
    add('forces',label,()=>{
      if(harvest)g.queue.splice(harvest-1,1);
      p.specimen-=cards.forces.cost;queue(g,effect);
      log(g,'used Reclaimed Forces · '+label,p);
    },{id:'forces'},effect==='beetle' && p.beetle<7?6:1);
  if(!harvest && !g.queue.length)add('done','Finish reveal',()=>{
    p.sword+=Number(has(p,'ix-tech-artillery'))*p.shownSwords+p.bashars*Math.max(0,p.shownSwords-1);
    p.discard.push(...p.played,...p.reveal,...p.hand);
    g.removed.push(...p.held);
    p.playRefs=[];p.revealRefs=[];p.returnIds=[];
    p.played=[];p.reveal=[];p.hand=[];p.held=[];p.revealed=true;p.persuasion=0;
    nextPlayer(g,p);
  },{},0);
}
function lockedChoice(e) {
  return e.pair || e.second || ['peekChoice','binduPass','cross','loseTroop','probe','blackmail','finesse'].includes(e.token);
}
function effectOptions(g,p,add) {
  g.queue.forEach((e,index)=>{
    const [key,n]=parse(e.token);
    // Do not mix choices from a private look or a partially paid discard
    // with another effect that could change those cards.
    const lock=g.queue.find(lockedChoice);
    if(lock && lock!==e)return;
    const option=(label,run,priority=5,meta={})=>add('effect',label,()=>{
      g.queue.splice(index,1);
      run();
      if(!['scheme','admin','trash','breed','inspectPlot','peekChoice','exchangePlot','snoopers'].includes(key))log(g,label,p);
    },{key,index,...meta},priority);
    let optional=true;
    const trade=(kind,cost,gain,label)=>{
      if(p[kind]>=cost)option(label,()=>{p[kind]-=cost;queue(g,gain);},7);
    };
    switch(key) {
      case 'reflex':case 'dnaSpice':case 'dnaBeetle':case 'dnaPersuasion':case 'dnaPlot':
        optional=false;
        option('Resolve at current DNA level',()=>g.queue.push({...e,now:true}),-1);
        break;
      case 'influence':
        optional=p.inf.every(x=>x>=6);
        groups.slice(0,4).forEach((name,i)=>{
          if(p.inf[i]<6)option('+'+n+' '+name,()=>influence(g,p,i,n),p.inf[i]%2?9:5-p.inf[i]*.25);
        });
        break;
      case 'research':
        optional=false;
        for(const [y,reward] of Object.entries(research[p.x+1])) {
          if(p.x && Math.abs(+y-p.y)!==1)continue;
          const direction=+y<p.y?'Upper':+y>p.y?'Lower':'Forward';
          option(direction+' path',()=>{p.x++;p.y=+y;queue(g,reward);},
            reward.includes('beetle')?8:reward.includes('research')?7:4,{reward,y:+y});
        }
        break;
      case 'invest':trade('solari',7,'beetle beetle','7 Solari → 2 Tleilaxu');break;
      case 'exchange':
        if(p.intrigue.length)p.intrigue.forEach((c,i)=>option('Trash '+c.name+' → intrigue',()=>{
          p.intrigue.splice(i,1);intrigue(g,p);
        },-2));
        break;
      case 'freight':
        if(p.freighter<3)option('Advance to level '+(p.freighter+1),()=>p.freighter++,p.freighter<2?9:5);
        if(p.freighter)option('Recall from level '+p.freighter,()=>{
          queue(g,'dividend');
          if(p.freighter>=2)queue(g,'shippingTroops influence');
          if(p.freighter===3)queue(g,'tech:2');
          p.freighter=0;
        },p.freighter>=2?8:3);
        break;
      case 'dividend':
        optional=false;
        option('Collect 2 spice',()=>gainSpice(g,p,2),p.solari>=8?9:5);
        option('5 Solari · rivals gain 1',()=>g.players.forEach(q=>money(g,q,q===p?5:1)),7);
        break;
      case 'negotiate':case 'bargain':case 'tech':case 'imperialTech':{
        if(key==='imperialTech' && p.inf[0]<2)break;
        const discount=key==='negotiate'?1:key==='tech'?n:0;
        if(['negotiate','bargain'].includes(key) && supply(p))option('Send a negotiator',()=>p.negotiators++,4);
        g.stacks.forEach((stack,i)=>{
          const t=stack[0];
          if(!t)return;
          const cost=Math.max(0,t.cost-discount);
          for(const pay of key==='imperialTech'?['solari','spice']:['spice'])
          for(let use=Math.min(p.negotiators,cost);use>=Math.max(0,cost-p[pay]);use--)
            option(t.name+' · '+(cost-use)+' '+pay+(use?' + '+use+' neg.':''),()=>{
              p.negotiators-=use;p[pay]-=cost-use;
              p.tech.push({...stack.shift(),used:false});
              queue(g,t.gain);
            },6+t.cost+use*.1,{tile:i});
        });
        break;
      }
      case 'ship':if(countShips(g,p)<2)option('Commission a dreadnought',()=>commission(g,p),10);break;
      case 'sell':
        optional=false;
        for(let extra=0;extra<=Math.min(3,p.spice);extra++){
          const amount=6+2*extra;
          option('Sell '+(extra+2)+' spice for '+amount+' Solari',()=>{p.spice-=extra;money(g,p,amount);},amount);
        }
        break;
      case 'breed':case 'trash':case 'admin':
        for(const zone of key==='admin'?['hand']:['discard','played','reveal','hand']) {
          (p[zone]||[]).forEach((id,i)=>{
            const verb=key==='admin'?'Discard':'Trash';
            option(verb+' '+cards[id].name+' · '+zone+copyLabel(p,zone,i),()=>{
              trashCard(g,p,zone,i,key==='admin');
              if(key==='breed')draw(p,2);
              if(key==='admin')queue(g,'trash');
            },['dagger','dune','recon'].includes(id)?6:-1);
          });
        }
        break;
      case 'scheme':trade('solari',1,'intrigue','1 Solari → intrigue');break;

      case 'passage':trade('spice',1,'freight','1 spice → freight');break;
      case 'waterTrade':trade('water',1,'troop draw','1 water → troop and card');break;
      case 'inspectPlot':
        optional=false;
        e.pair.forEach((c,i)=>option('Keep '+c.name,()=>{
          p.intrigue.push(c);g.plots.push(e.pair[1-i]);
        }));
        break;
      case 'fold':
        optional=false;
        for(const dest of ['deck','discard'])option('Foldspace → '+dest,()=>{
          if(g.reserve.fold){g.reserve.fold--;p[dest].push('fold');}
        });
        break;
      case 'peekChoice':
        optional=false;
        if(!p.deck.length){option('No card',()=>{});break;}
        option('Draw '+cards[p.deck.at(-1)].name,()=>draw(p));
        option('Trash '+cards[p.deck.at(-1)].name,()=>trashCard(g,p,'deck',p.deck.length-1),2);
        break;
      case 'manipulate':
        optional=!g.market.length;
        g.market.forEach((id,i)=>option('Set aside '+cards[id].name,()=>p.held.push(takeRow(g,'market',i))));
        break;
      case 'conscript':case 'dnaAcquire':case 'bypassPurchase':{
        if(key==='dnaAcquire' && p.x<4)break;
        const limit=key==='dnaAcquire'?6:3;
        function offer(id,source,i) {
          const cost=cards[id].cost;
          if(cost<=limit)for(const dest of key==='dnaAcquire' && p.x===8?['hand']:canTop(p,false)?['deck','discard']:['discard'])
            option(cards[id].name+' → '+dest,()=>acquire(g,p,id,source,i,dest),4+cost);
          if(key==='bypassPurchase' && cost<=5 && p.spice>=2)
            option('2 spice → '+cards[id].name+' on top',()=>{p.spice-=2;acquire(g,p,id,source,i,'deck');},3+cost);
        }
        g.market.forEach((id,i)=>offer(id,'market',i));
        if(g.reserve.liaison)offer('liaison','reserve','liaison');
        break;
      }
      case 'politics':case 'gripTrade':case 'shadowInfluence':
        for(let i=0;i<4;i++) {
          if(key==='politics' && p.spice && everyone(g).some(q=>q.inf[i]>p.inf[i]))
            option('1 spice → '+groups[i],()=>{p.spice--;influence(g,p,i);});
          if(key==='gripTrade' && i!==0 && p.solari>=2 && p.inf[i]<6)
            option('2 Solari → '+groups[i],()=>{p.solari-=2;influence(g,p,i);});
          if(key==='shadowInfluence' && i!==2)
            option('+1 '+groups[i],()=>influence(g,p,i));
        }
        if(key==='shadowInfluence')optional=false;
        break;
      case 'duplicity':case 'shiftTrade':case 'finesse':case 'blackmail':case 'beneTrade':
        if(key==='shiftTrade' && p.spice<2 || key==='beneTrade' && g.alliances[2]!==p.pid)break;
        if((key==='blackmail'||key==='finesse') && p.inf.some(Boolean))optional=false;
        p.inf.forEach((v,i)=>{
          if(!v)return;
          if(['blackmail','beneTrade'].includes(key)){
            option('Lose 1 '+groups[i],()=>{loseInfluence(g,p,i);queue(g,key==='blackmail'?'sword:5':'vp');});
            return;
          }
          p.inf.forEach((w,j)=>{
            if(i===j || w===6 || key==='duplicity' && !p.snoopers.includes(j))return;
            const amount=key==='shiftTrade'?2:1;
            option('−1 '+groups[i]+' → +'+amount+' '+groups[j],()=>{
              if(key==='shiftTrade')p.spice-=2;
              loseInfluence(g,p,i);influence(g,p,j,amount);
            });
          });
        });
        break;
      case 'chooseFactions':case 'chooseHorror':case 'arrakeenChoice':{
        optional=false;
        const set=key==='chooseHorror'?['water','troop','trash','beetle']:key==='arrakeenChoice'?
          ['intrigue','spice:2','solari:3']:['emperor','guild','bene','fremen'];
        for(let i=0;i<set.length;i++)for(let j=i+1;j<set.length;j++)
          option(set[i]+' + '+set[j],()=>queue(g,set[i]+' '+set[j]));
        break;
      }
      case 'demand':
        optional=false;
        option('Gain one influence',()=>queue(g,'influence'));
        trade('spice',2,'influence:2','2 spice → 2 influence');
        break;
      case 'sisterChoice':case 'guildOrSpice':case 'troopOrTrash':case 'intrigueOrWater':
      case 'intrigueOrSpice':case 'priorityChoice':case 'tactician':{
        if(key==='priorityChoice' && p.inf[1]<2)break;
        optional=false;
        const list={sisterChoice:['persuasion:2','sword:2'],guildOrSpice:['guild','spice:2'],
          troopOrTrash:['troop','trash'],intrigueOrWater:['intrigue','water'],intrigueOrSpice:['intrigue','spice'],
          priorityChoice:['draw','combatSpace'],tactician:['sword:3','retreat:3']}[key];
        for(const token of list)option(token,()=>{
          if(key==='sisterChoice' && token==='sword:2')p.shownSwords++;
          queue(g,token);
        });
        break;
      }
      case 'memoryDraw':
        optional=false;
        option('Draw a card',()=>draw(p));
        p.discard.forEach((id,i)=>{if(affiliation(id,2))option('Take '+cards[id].name,()=>p.hand.push(...p.discard.splice(i,1)));});
        break;
      case 'graftFaction':
        if(e.group<4)for(const [id,ref] of [[e.source,e.sourceRef],[e.mate,e.mateRef]])if(sourceLocation(p,id,ref)){
          optional=false;
          option('Trash '+cards[id].name+' → '+groups[e.group],()=>{removeSource(g,p,id,ref);influence(g,p,e.group);});
        }
        break;
      case 'engineerTrade':case 'spyTrade':case 'dissect':case 'dnaSelfVP':{
        if(key==='dnaSelfVP' && p.x<8 || key==='engineerTrade' && p.tech.length<3)break;
        const id=key==='dissect'?e.mate:e.source,ref=key==='dissect'?e.mateRef:e.sourceRef;
        const reward=key==='dissect'?'specimen':key==='spyTrade'?'intrigue':'vp';
        if(sourceLocation(p,id,ref))
          option('Trash '+cards[id].name+' → '+reward,()=>{if(removeSource(g,p,id,ref))queue(g,reward);},10);
        break;
      }
      case 'silence':
        optional=false;
        for(const space of g.spaces)option('Block '+space.name,()=>g.voices.push({space:space.name,pid:p.pid}));
        break;
      case 'recallAgent':case 'recallSent':
        for(const name of occupiedBy(g,p))if(key==='recallAgent'||name===p.sent)
          option('Recall from '+name,()=>recallAgent(g,p,name));
        break;
      case 'binduPass':
        option('Pass this turn',()=>nextPlayer(g,p),-1);
        break;
      case 'retreat':case 'redeploy':case 'deployTroop':case 'secondWave':case 'withdrawalTrade':
        if(key==='redeploy' || key==='retreat')for(let i=1;i<=Math.min(p.troops,n);i++)
          option('Retreat '+i,()=>retreat(p,i),-3,{units:{kind:'retreat',troops:i,ships:0}});
        if(['deployTroop','redeploy','secondWave'].includes(key)){
          const max=key==='secondWave'?2:n;
          for(let d=0;d<=(key==='secondWave'?Math.min(p.hangar,max):0);d++)
            for(let i=d?0:1;i<=Math.min(p.garrison,max-d);i++)
              option('Deploy '+i+' troops + '+d+' ships',()=>deploy(g,p,i,d),3+i+d,{units:{kind:'deploy',troops:i,ships:d}});
        }
        if(key==='withdrawalTrade')for(let d=0;d<=p.dreads;d++)if(p.troops>=3-d)
          option('Retreat '+(3-d)+' troops + '+d+' ships',()=>{retreat(p,3-d,d);queue(g,'influence');},5,
            {units:{kind:'retreat',troops:3-d,ships:d}});
        break;
      case 'forceRetreat':case 'cross':
        for(const q of everyone(g))if(q!==p){
          const label=q.rival?'rival':'seat '+q.seat;
          if(q.troops)option(label+' · troop',()=>{
            if(key==='cross'){q.troops--;p.garrison++;deploy(g,p,1);}
            else retreat(q,1);
          });
          if(key==='forceRetreat' && q.dreads)option(label+' · dreadnought',()=>retreat(q,0,1));
        }
        if(key==='cross' && everyone(g).some(q=>q!==p && q.troops))optional=false;
        break;
      case 'troopSpecimens':case 'loseTroop':
        for(let i=0;i<=(key==='loseTroop'?1:2);i++){
          const j=(key==='loseTroop'?1:2)-i;
          if(i<=p.troops && j<=p.garrison)
            option('Lose '+i+' deployed and '+j+' garrisoned',()=>{
              p.troops-=i;p.garrison-=j;queue(g,key==='loseTroop'?e.gain:'specimen:2');
            },5,{units:{kind:'lose',troops:i,ships:0,garrison:j}});
        }
        if(key==='loseTroop' && (p.troops || p.garrison))optional=false;
        break;
      case 'exchangePlot':case 'snoopers':
        p.intrigue.forEach((c,i)=>option('Return '+c.name,()=>{
          g.plots.unshift(...p.intrigue.splice(i,1));
          if(key==='snoopers')queue(g,'snoopers',{returned:(e.returned||0)+1});
          else intrigue(g,p);
        },-1));
        if(key==='snoopers'){
          optional=false;option('Draw '+(e.returned||0)+' replacement cards',()=>intrigue(g,p,e.returned||0));
        }
        break;
      case 'snoopDiscard':case 'discardDraw':case 'discardWater':case 'discardSpice':case 'shadowTrade':
      case 'discardShip':case 'invasion':case 'discardTwo':case 'humanityChoice':case 'probe':
        if(key==='discardSpice' && p.inf[3]<2 || key==='shadowTrade' && p.inf[2]<2)break;
        if(key==='discardShip' && !e.second && (p.hand.length<2 || countShips(g,p)>=2))break;
        if(key==='humanityChoice' && p.troops){
          optional=false;option('Lose a deployed troop',()=>p.troops--);
        }
        p.hand.forEach((id,i)=>{
          if(['discardTwo','humanityChoice','probe'].includes(key) || e.second)optional=false;
          option('Discard '+cards[id].name,()=>{
            trashCard(g,p,'hand',i,true);
            if(['discardTwo','discardShip','probe'].includes(key) && !e.second) {
              if(p.hand.length)queue(g,key,{second:true});
            }else queue(g,({discardDraw:'draw',discardWater:'spice water',discardSpice:'spice:2',
              shadowTrade:'shadowInfluence',snoopDiscard:'spice',discardShip:'ship',probe:'draw:2',invasion:'infiltrate'})[key]);
          });
        });
        break;
      case 'trashPlay':case 'trashDraw':case 'trashTroops':
        for(const zone of key==='trashPlay'?['played','reveal']:['hand','played','reveal','discard'])
          p[zone].forEach((id,i)=>option('Trash '+cards[id].name+' · '+zone+copyLabel(p,zone,i),()=>{
            trashCard(g,p,zone,i);
            if(key!=='trashPlay')queue(g,key==='trashDraw'?'draw':'troop:2');
          },['dagger','dune','recon'].includes(id)?6:-1));
        break;
      case 'spiceForTrashTroop':trade('spice',1,'trash troop','1 spice → trash and recruit');break;
      case 'campTrade':trade('spice',2,'troop:3','2 spice → 3 troops');break;
      case 'esmarTrade':trade('spice',1,'guild draw','1 spice → Guild influence and draw');break;
      case 'smuggle':trade('spice',2,'guild solari:3','2 spice → Guild influence and 3 Solari');break;
      case 'delivery':trade('solari',7,'influence troop spice','7 Solari → influence, troop and spice');break;
      case 'contacts':if(g.reserve.fold)trade('solari',1,'fold','1 Solari → Foldspace');break;
      case 'farmerTrade':trade('solari',5,'beetle','5 Solari → Tleilaxu');break;
      case 'sellSpecimen':trade('specimen',1,'solari:4','1 specimen → 4 Solari');break;
      case 'specimensTrade':trade('specimen',2,'beetle:2','2 specimens → 2 Tleilaxu');break;
      case 'fenceTrade':
        trade('spice',2,'solari:5','2 spice → 5 Solari');
        trade('solari',5,'spice:4','5 Solari → 4 spice');break;
      case 'allianceSpiceVP':if(g.alliances[1]===p.pid)trade('spice',3,'vp','3 spice → VP');break;
      case 'spiceVP':trade('spice',4,'vp','4 spice → VP');break;
      case 'opulenceTrade':case 'solariVP':trade('solari',6,'vp','6 Solari → VP');break;
      case 'waterVP':trade('water',3,'vp','3 water → VP');break;
      case 'musterPaid':
        if(p.solari>=3)for(let k=0;k<=Math.min(2,supply(p));k++)
          option('3 Solari → recruit two, deploy '+k,()=>{p.solari-=3;recruit(g,p,2);deploy(g,p,k);},5+k,
            {units:{kind:'muster',troops:k,ships:0,recruit:Math.min(2,supply(p))}});
        break;
      case 'harvestBuy':purchaseOptions(g,p,add,index+1);break;
      default:throw new Error('Unknown effect '+key);
    }
    if(optional)option('Skip',()=>{},0,{skip:true});
  });
}
function freeOptions(g,p,add) {
  if(p.atomics && g.deck.length)add('atomics','Use Family Atomics',()=>{
    p.atomics=false;g.removed.push(...g.market);g.market=g.deck.splice(0,5);
    log(g,'used Family Atomics to replace the Imperium Row',p);
  },{},-5);
  if(g.phase==='buy' && has(p,'ix-tech-disposal-facility') && !p.disposed && p.persuasion+p.spentP>=6 && inPlay(p).length)
    add('activate','Disposal Facility',()=>{p.disposed=true;queue(g,'trashPlay');},{},9);
  p.tech.forEach((t,i)=>{
    if(!t.active || t.used)return;
    if(t.active==='flagship' && p.solari<4 || t.active==='satellites' && p.spice<3 ||
      t.active==='invasion' && (!p.hand.length || g.phase!=='agent') ||
      t.active==='discardDraw' && !p.hand.length || t.active==='snoopers' && !p.intrigue.length)return;
    add('activate',t.name,()=>{
      t.used=true;
      if(['snoopers','satellites'].includes(t.active))p.tech.splice(i,1);
      if(t.active==='flagship'){p.solari-=4;recruit(g,p,3);}
      else if(t.active==='satellites'){p.spice-=3;p.vp++;}
      else queue(g,t.active);
      log(g,'activated '+t.name,p);
    },{i},['snoopers','satellites'].includes(t.active)?-1:8);
  });
}
// A card with two windows is a single card. Pay its costs only after the
// server accepts the selected move. Never mutate state while listing moves.
function plotPlan(g,p,c,when) {
  const effect=c.windows?.[when] ?? (c.when===when?c.effect:null);
  if(!effect || when==='combat' && !deployed(p))return;
  const pay=(currency,n,reward,allowed=true)=>allowed && p[currency]>=n?
    ()=>{p[currency]-=n;queue(g,reward);}:null;
  const gain=(ok,reward)=>ok?()=>queue(g,reward):null;
  const high=p.inf.filter(x=>x>=3).length;
  switch(effect) {
    case 'armada':return pay('spice',2,'sword:7',g.alliances.includes(p.pid));
    case 'bribe':return pay('solari',2,'influence');
    case 'bindu':return gain(g.phase==='agent' && !p.started,'bindu');
    case 'hire':return pay('spice',1,'mentat',g.mentat);
    case 'shares':return pay('solari',7,'vp');
    case 'corner':{
      const copies=flowCount(p);
      const most=g.players.every(q=>q===p || flowCount(q)<copies) && (!g.hagal || copies>2);
      const n=Number(copies>=2)+Number(most);
      return gain(n,'vp:'+n);
    }
    case 'dispensation':return gain(p.council,'spice:2');
    case 'envoy':case 'infiltrate':return gain(g.phase==='agent' && !p[effect==='envoy'?'envoy':'bypass'],effect);
    case 'cross':return pay('solari',1,'cross',supply(p)>0 && everyone(g).some(q=>q!==p && q.troops));
    case 'plans':return gain(high>=3,'vp:'+(high-2));
    case 'poison':return gain(p.deck.length || p.discard.length,effect);
    case 'privateArmy':return pay('spice',2,'sword:5');
    case 'reinforce':return p.solari>=3?()=>{
      p.solari-=3;const added=recruit(g,p,3);
      if(g.phase==='buy' && added)queue(g,'deployTroop:'+added);
    }:null;
    case 'incident':return pay('troops',3,'vp');
    case 'sleeper':return pay('spice',4,'vp');
    case 'recallAgent':return gain(occupiedBy(g,p).length,effect);
    case 'life':return p.water && p.spice?()=>{p.water--;p.spice--;draw(p,3);}:null;
    case 'counter':return gain(g.combatPlays.some(pid=>pid!==p.pid),'sword:4');
    case 'bureaucrat':return gain(p.x>=4,p.x===8?'spice influence':'spice');
    case 'economic':return p.troops>=2?()=>{retreat(p,2);money(g,p,3);}:null;
    case 'wealthVP':return gain(p.solari>=10,'vp');
    case 'sacrifice':return pay('troops',2,'beetle specimen:2');
    case 'study':return gain(p.x===8 && p.spice>=3,'vp');
    case 'puppet':return gain(p.x===8 && p.council,'vp');
    case 'weaponry':return pay('solari',3,'ship',countShips(g,p)<2);
    case 'techCombat':return gain(p.tech.length>=3,'sword:4');
    case 'blackmail':case 'finesse':return gain(p.inf.some(Boolean) &&
      (effect==='blackmail' || p.inf.some(n=>n<6)),effect);
    case 'cull':return pay('solari',1,'trash',p.hand.length+inPlay(p).length+p.discard.length>0);
    case 'diversion':return gain(p.unitsNow>=4,'freight');
    case 'expedite':return pay('spice',1,'freight');
    case 'glimpse':return pay('spice',1,'water draw');
    case 'grand':{
      const n=[countShips(g,p)===2,flowCount(p)>0,p.inf.filter(x=>x>=4).length>=2,p.council].filter(Boolean).length;
      return gain(n>=3,'vp:'+(n-2));
    }
    case 'probe':return gain(p.hand.length>=2,effect);
    case 'culture':return gain(p.tech.length>=3,'vp');
    case 'quid':{
      const factions=[0,1,2,3].filter(i=>agentsOn(g,p,i));
      return p.spice>=2 && factions.length?()=>{p.spice-=2;for(const i of factions)influence(g,p,i);}:null;
    }
    case 'secretForces':return gain(p.council,'troop:2');
    case 'strongarm':{
      const i=g.spaces.find(s=>s.name===p.sent)?.group;
      return i<4 && p.troops+p.garrison?()=>queue(g,'loseTroop',{gain:['emperor','guild','bene','fremen'][i]}):null;
    }
    case 'warChest':return pay('solari',2,'sword:4');
    default:return ()=>queue(g,effect);
  }
}
function plotOptions(g,p,add,when) {
  p.intrigue.forEach((c,i)=>{
    const run=plotPlan(g,p,c,when);
    if(!run)return;
    add('plot',c.name,()=>{
      p.intrigue.splice(i,1);
      if(when==='combat'){g.passes=0;g.combatPlays.push(p.pid);}
      run();
      if(when==='plot')p.started=true;
      log(g,'played '+c.name,p);
      g.spent.push(c);
    },{i},when==='combat' && strength(p)>Math.max(0,...everyone(g).filter(q=>q!==p).map(strength))?-1:15);
  });
}
function deploymentOptions(g,p,add) {
  const fresh=g.deployment?p.fresh:0,newShip=g.deployment?p.newShip:0,extra=g.deployment?2:0;
  for(let ships=0;ships<=Math.min(p.hangar,newShip+extra);ships++){
    const max=Math.min(p.garrison,fresh+extra-Math.max(0,ships-newShip));
    for(let troops=0;troops<=max;troops++) {
      const label=troops+ships?'Deploy '+[troops?troops+' troop'+(troops===1?'':'s'):'',ships?ships+' dreadnought'+(ships===1?'':'s'):''].filter(Boolean).join(' + '):'End turn';
      add('deploy',label,()=>{
        deploy(g,p,troops,ships);
        if(troops+ships)log(g,label,p);
        g.deployment=null;
        if(p.borrowed)removeSource(g,p,p.borrowed,p.borrowRef);
        g.phase='afterDeploy';
      },{troops,ships},2*troops+ships*3);
    }
  }
}
function endAgent(g,p) {
  if(g.hagal && g.players[g.first]===p)rivalTurn(g);
  if(g.phase!=='rivalChoice')nextPlayer(g,p);
}
// Two-player spoiler. The sample Hagal deck models visit, recruit and combat
// icons separately from board rewards. A Rival never spends or earns resources.
function rivalCard(g) {
  if(!g.rivalDeck.length) {
    const cards=[];
    for(const [space,count,troops] of [
      ['Carthag',3,1],['Hardy Warriors',2,2],['Stillsuits',2,0],['Heighliner',2,2],
      ['Foldspace',2,0],['Secrets',2,0],['Selective Breeding',2,1],['Wealth',2,1],
      ['Conspire',2,2],['Harvest',4,0],['Research Station',1,1],
      ...g.opts.ix?[['Dreadnought',2,0],['Interstellar Shipping',3,0]]:
        [['Hall of Oratory',2,1],['Rally Troops',2,3]]
    ]) for(let i=0;i<count;i++)cards.push({space,troops,swords:cards.length%4});
    g.rivalDeck=shuffle(cards);
  }
  return g.rivalDeck.pop();
}
function rivalTurn(g) {
  const p=g.hagal;
  if(!p.agents)return;
  for(let attempt=0;attempt<60;attempt++) {
    const card=rivalCard(g);
    let name=card.space;
    if(name==='Harvest') {
      const open=g.spaces.filter(s=>s.effect.startsWith('harvest') && !g.occupied[s.name]);
      name=open.sort((a,b)=>(g.bonus[b.name]||0)-(g.bonus[a.name]||0))[0]?.name;
    }
    if(!name || g.occupied[name])continue;
    if(name==='Dreadnought' && countShips(g,p)>=2)continue;
    if(name==='Interstellar Shipping' && p.inf[1]<2)continue;
    const s=g.spaces.find(a=>a.name===name);
    g.occupied[name]=[p.pid];p.agents--;
    log(g,'occupied '+name,p);
    if(s.group<4)influence(g,p,s.group);
    if(s.effect.startsWith('harvest'))g.bonus[name]=0;
    if(name==='Dreadnought')commission(g,p);
    if(name==='Interstellar Shipping')for(let i=0;i<2;i++){
      if(p.freighter===2) {
        p.freighter=0;recruit(g,p,2);
        g.players.forEach(q=>money(g,q,1));
        g.phase='rivalChoice';
      } else p.freighter++;
    }
    controlBonus(g,name);
    const extra=Math.min(2,p.hangar+p.garrison);
    recruit(g,p,card.troops);
    if(s.combat) {
      const ships=Math.min(p.hangar,extra),troops=Math.min(p.garrison,extra-ships+card.troops);
      p.hangar-=ships;p.dreads+=ships;p.garrison-=troops;p.troops+=troops;
    }
    return;
  }
}
function nextPlayer(g,p) {
  p.turns++;
  if(!p.revealed && p.extraTurns>0){p.extraTurns--;giveTurn(g,p);return;}
  const n=g.players.length;
  for(let i=1;i<=n;i++) {
    const q=g.players[(p.seat-1+i)%n];
    if(!q.revealed){giveTurn(g,q);return;}
  }
  g.phase='combat';g.passes=0;
  g.combatants=[...g.players.slice(g.first),...g.players.slice(0,g.first)].filter(deployed).map(q=>q.pid);
  if(g.hagal && deployed(g.hagal))g.hagal.sword=rivalCard(g).swords;
  if(!g.combatants.length)resolveCombat(g);
  else g.turn=g.combatants[0];
}
function rewards(g) {
  const fighters=everyone(g).filter(deployed).sort((a,b)=>strength(b)-strength(a));
  return fighters.map(p=>{
    const rank=fighters.filter(q=>strength(q)>strength(p)).length;
    const tied=fighters.some(q=>q!==p && strength(q)===strength(p));
    const place=rank+Number(tied);
    return {p,place,reward:place<(g.players.length===4?3:2)?g.conflict.rewards[place]:null};
  });
}
function occupy(g,p,name) {
  p.dreads--;
  g.blockade[name]={pid:p.pid,round:g.round};
  log(g,'stationed a dreadnought at '+name,p);
}
// Each reward belongs to a specific seat, including choices nested in that
// reward. Finish a seat's queue before resolving the next one.
function resolveCombat(g) {
  const result=rewards(g),winner=result.find(r=>r.place===0)?.p;
  g.battle=result.map(({p,place,reward})=>({pid:p.pid,strength:strength(p),place,reward:p.rival?null:reward}));
  g.victor=winner?.pid;
  log(g,winner?'won '+g.conflict.name:'No winner · '+g.conflict.name,winner);
  if(winner && g.conflict.flag)g.control[g.conflict.flag]=winner.rival?null:winner.pid;
  g.awards=[];
  for(const {p,reward} of result)if(!p.rival && reward)g.awards.push({pid:p.pid,reward});
  if(winner && !winner.rival)g.awards.push({pid:winner.pid,window:'win'});
  for(const {p} of result)if(!p.rival && p.troops>=3)g.awards.push({pid:p.pid,window:'loss'});
  nextAward(g);
}
function nextAward(g) {
  while(g.awards.length) {
    const {pid,reward,window}=g.awards.shift(),p=byId(g,pid);
    g.turn=pid;g.phase=window||'reward';
    if(reward) {
      queue(g,reward);automatic(g,p);log(g,'earned '+reward.replaceAll(':',' ×'),p);
      if(g.queue.length)return;
    } else {
      if(window==='win'){
        if(has(p,'ix-tech-windtraps'))p.water++;
        if(p.push)money(g,p,p.push*2);
      } else {
        // Lost troops reach the supply before Harvest Cells creates specimens.
        p.troops=0;
      }
      if(p.intrigue.some(c=>plotPlan(g,p,c,window)))return;
    }
  }
  const winner=byId(g,g.victor);
  if(winner?.dreads) {
    const open=flags.filter(k=>!g.blockade[k]);
    if(!winner.rival && open.length){g.phase='occupy';g.turn=winner.pid;return;}
    if(open.length)occupy(g,winner,open.find(k=>g.control[k] && g.control[k]!==winner.pid)||open.find(k=>!g.control[k])||open[0]);
  }
  recall(g);
}
function recall(g) {
  for(const [name,token] of Object.entries(g.blockade))if(token.round<g.round) {
    byId(g,token.pid).hangar++;
    delete g.blockade[name];
  }
  for(const p of everyone(g)){p.troops=0;p.hangar+=p.dreads;p.dreads=p.sword=0;}
  for(const s of g.spaces)if(s.effect.startsWith('harvest') && !g.occupied[s.name])
    g.bonus[s.name]=(g.bonus[s.name]||0)+1;
  if(!g.conflicts.length || g.players.some(p=>score(g,p)>=g.goal)) {
    g.phase='end';g.endIndex=0;g.turn=g.players[g.first].pid;
    log(g,'Endgame · play final intrigues');
  } else {
    g.first=(g.first+1)%g.players.length;
    beginRound(g);
  }
}
function finish(g) {
  for(const p of g.players){
    if(has(p,'ix-tech-holtzman-engine') && flowCount(p)>=2)p.vp++;
    if(has(p,'ix-tech-memocorders') && p.inf.every(x=>x>=3))p.vp++;
    if(has(p,'ix-tech-spy-satellites'))p.vp+=p.inf.filter(x=>x<=1).length;
  }
  const compare=(a,b)=>score(g,b)-score(g,a)||Number(has(b,'ix-tech-chaumurky'))-Number(has(a,'ix-tech-chaumurky'))||
    b.spice-a.spice||b.solari-a.solari||b.water-a.water||b.garrison-a.garrison;
  const top=g.players.slice().sort(compare)[0];
  g.winners=g.players.filter(p=>!compare(p,top)).map(p=>p.pid);
  g.phase='final';g.turn=null;
}
function choices(g) {
  const p=active(g),items=[];
  const add=(kind,label,run,data={},weight=1)=>items.push({kind,label,run,...data,weight});
  if(!p)return items;
  const openTurn=['agent','resolve','buy'].includes(g.phase);
  if(p.specimen && !['draft','secret','intel'].includes(g.phase))
    add('release','Return one specimen',()=>p.specimen--,{},-5);
  const locked=g.queue.some(lockedChoice);
  if(openTurn && !locked){
    freeOptions(g,p,add);plotOptions(g,p,add,'plot');
  }
  if(g.queue.length) {
    effectOptions(g,p,add);
    if(g.phase!=='buy' || locked)return items;
  }
  switch(g.phase) {
    case 'draft':draftOptions(g,p,add);break;
    case 'secret':
      for(let a=0;a<4;a++)for(let b=a+1;b<4;b++)add('secret',groups[a]+' + '+groups[b],()=>{
        p.secret=[a,b];openingIntel(g);
      },{factions:[a,b]});
      break;
    case 'setAside':
      p.hand.forEach((id,i)=>add('aside','Set aside '+cards[id].name,()=>{
        p.aside=p.hand.splice(i,1)[0];defense(g);
      },{i},cards[id].icons.length===1?6:1));
      break;
    case 'afterDeploy':
      plotOptions(g,p,add,'plot');
      add('done','End turn',()=>endAgent(g,p),{},0);break;
    case 'win':case 'loss':
      plotOptions(g,p,add,g.phase);
      add('done','Continue',()=>nextAward(g),{},0);break;
    case 'defense':
      for(const deploy of [true,false])add('defense',deploy?'Deploy a defending troop':'Skip defense',()=>{
        if(deploy){p.troops++;log(g,'deployed a defending troop',p);}
        g.phase='agent';g.turn=g.players[g.first].pid;
      },{},Number(deploy));
      break;
    case 'agent':if(!g.queue.length)agentOptions(g,p,add);break;
    case 'resolve':if(!g.queue.length)deploymentOptions(g,p,add);break;
    case 'buy':purchaseOptions(g,p,add);break;
    case 'rivalChoice':
      g.hagal.inf.forEach((x,i)=>{
        if(x===Math.min(...g.hagal.inf))add('rival','House Hagal · '+groups[i],()=>{
          influence(g,g.hagal,i);nextPlayer(g,p);
        });
      });
      break;
    case 'combat':
      plotOptions(g,p,add,'combat');
      add('pass','Pass combat',()=>{
        log(g,'passed in combat',p);
        const remaining=g.combatants.filter(pid=>deployed(byId(g,pid)));
        if(deployed(p))g.passes++;
        if(g.passes>=remaining.length)return resolveCombat(g);
        const i=g.combatants.indexOf(p.pid);
        g.turn=g.combatants.slice(i+1).concat(g.combatants.slice(0,i+1)).find(pid=>remaining.includes(pid));
      },{},0);
      break;
    case 'occupy':
      if(has(p,'ix-tech-detonation-devices'))add('occupy','Detonate for 1 VP',()=>{p.dreads--;p.vp++;recall(g);},{},12);
      for(const name of flags)if(!g.blockade[name])add('occupy',name,()=>{
        occupy(g,p,name);recall(g);
      },{},g.control[name]===p.pid?0:2);
      break;
    case 'end':
      plotOptions(g,p,add,'end');
      add('finish','Confirm final score',()=>{
        if(++g.endIndex===g.players.length)finish(g);
        else g.turn=g.players[(g.first+g.endIndex)%g.players.length].pid;
      },{},0);
      break;
  }
  return items;
}
// Public fields are opt-in. Private draws, choices and hidden pairs never
// enter the spectator or replay stream, even during nested responses.
const visibleFields='pid color seat leader roll rival vp solari water spice inf garrison troops dreads hangar negotiators freighter tech x y beetle specimen atomics agents master council sword persuasion spoken revealed discard played reveal held snoopers sent discount borrowed'.split(' ');
function seated(g,pid) {
  return !g.revoked.includes(pid) && g.players.some(p=>p.pid===pid);
}
function view(g,pid) {
  if (!seated(g,pid)) {
    if (!g.opts.watch || g.revoked.includes(pid))return {
      id:g.id,match:g.match,rev:g.rev,phase:'private',moves:[],queue:[],players:g.players.map(({pid})=>({pid})),
      cover:g.ctx.isHost(pid) && !!g.turn && (!g.ctx.onlineIds().includes(g.turn)||g.revoked.includes(g.turn))
    };
    return {...publicView(g),cover:!!g.turn && g.ctx.isHost(pid) && (!g.ctx.onlineIds().includes(g.turn)||g.revoked.includes(g.turn))};
  }
  return snapshot(g,pid);
}
function publicView(g) { return snapshot(g,null); }
function snapshot(g,pid) {
  const mine=pid!=null && g.turn===pid;
  return {
    revoked:g.revoked,cue:g.cue,mentat:g.mentat,plotSize:g.plots?.length,sampleSize:g.samples?.length,
    nextTier:g.conflicts?.[0]?.tier,earliest:g.history.keys().next().value??0,
    id:g.id,match:g.match,rev:g.rev,phase:g.phase,opts:g.opts,goal:g.goal,round:g.round,
    turn:g.turn,first:g.players[g.first].pid,draftOrder:g.draftOrder,step:g.step,roster:g.roster,
    spaces:g.spaces,voices:g.voices,occupied:g.occupied,bonus:g.bonus,alliances:g.alliances,control:g.control,
    blockade:g.blockade,conflict:g.conflict,battle:g.battle,log:g.log,winners:g.winners,
    market:g.market,row:g.row,reserve:g.reserve,deckSize:g.deck?.length,prize:g.prize,
    stacks:g.stacks?.map(s=>({tile:s[0],left:s.length})),lastSpace:g.lastSpace,
    queue:mine?g.queue.map(e=>e.token):[],groups,cards,research:g.opts.imm?research:undefined,
    players:everyone(g).map(p=>{
      const {secret,deck,hand,intrigue,aside,ilesaIndex}=p;
      const pub={};
      for(const k of visibleFields)if(Object.hasOwn(p,k))pub[k]=p[k];
      return {...pub,points:score(g,p),strength:strength(p),supply:supply(p),
        handSize:hand.length,deckSize:deck.length,intrigueSize:intrigue.length,
        ...(pid===p.pid?{hand,intrigue,secret,aside,ilesaIndex,peek:p.leader==='paul'?deck.at(-1):undefined}:{})};
    }),
    // The index is only valid for this match revision and this seat.
    moves:mine?choices(g).map(({run,weight,...data},i)=>({...data,move:i})):[],
    cover:!!pid && !!g.turn && g.ctx.isHost(pid) && (!g.ctx.onlineIds().includes(g.turn)||g.revoked.includes(g.turn))
  };
}
// History lives no longer than the match. Share immutable reference data
// only when serving one frame. Store no chat, audio or private action labels.
function record(g){
  const {cards,groups,spaces,roster,research,log,queue,moves,...frame}=publicView(g);
  g.history.set(g.rev,JSON.stringify({...frame,log:log.slice(0,2)}));
  if(g.history.size>800)g.history.delete(g.history.keys().next().value);
}
function replay(g,pid,rev){
  if((!seated(g,pid)&&!g.opts.watch)||g.revoked.includes(pid)||!g.history.has(rev))return null;
  return {...JSON.parse(g.history.get(rev)),replay:true,moves:[],queue:[],cover:false,earliest:g.history.keys().next().value};
}
function playersChanged(g){
  if(!g.ctx.playerIds)return;
  const members=new Set(g.ctx.playerIds());
  for(const p of g.players)if(!members.has(p.pid)&&!g.revoked.includes(p.pid))g.revoked.push(p.pid);
}
// Resume the acting player after each opponent has made their own private
// choice. No action closures, private selections or queue metadata go to views.
function settle(g) {
  while(g.turn) {
    const p=active(g);
    automatic(g,p);
    if(g.phase==='response' && g.queue.length)return;
    if(g.phase==='response'){
      Object.assign(g,g.resume);delete g.resume;continue;
    }
    if(g.reactions.length){
      const {pid,token}=g.reactions.shift();
      g.resume={phase:g.phase,turn:g.turn,queue:g.queue};
      g.phase='response';g.turn=pid;g.queue=[];queue(g,token);continue;
    }
    if(g.queue.length)return;
    if(g.phase==='reward'){nextAward(g);continue;}
    if(g.phase==='intel'){beginRound(g);continue;}
    if(g.phase==='afterDeploy' && !p.intrigue.some(c=>c.windows?.plot==='diversion' && p.unitsNow>=4)){
      endAgent(g,p);continue;
    }
    return;
  }
}
function pick(g,pid,m) {
  const fail=error=>({ok:false,error});
  if(!m || m.match!==g.match || m.rev!==g.rev || !g.turn)return fail('The table has changed.');
  if(m.cover) {
    if(!g.ctx.isHost(pid) || (g.ctx.onlineIds().includes(g.turn)&&!g.revoked.includes(g.turn)))return fail('That seat is connected.');
    const plan=bot(g,g.turn);
    if(!plan)return fail('No move available.');
    m=plan.move;pid=g.turn;
  } else if(!seated(g,pid))return fail('That seat is unavailable.');
  if(pid!==g.turn)return fail('Wait for your turn.');
  if(!Number.isSafeInteger(m.move) || m.move<0)return fail('Choose a legal move.');
  const option=choices(g)[m.move];
  if(!option)return fail('Invalid choice.');
  option.run();
  settle(g);
  g.rev++;
  g.cue={rev:g.rev,pid,kind:['place','deploy','buy','reveal','leader','seat','activate','plot'].includes(option.kind)?option.kind:'decision'};
  record(g);
  g.ctx.broadcast();
  return {ok:true};
}
function bot(g,pid) {
  if(!g.turn || g.turn!==pid)return null;
  const list=choices(g);
  if(!list.length)return null;
  const noise={easy:12,normal:5,hard:1}[g.opts.difficulty];
  const value=list.map(o=>o.weight+randomInt(1000)/1000*noise);
  const move=value.indexOf(Math.max(...value));
  return {move:{match:g.match,rev:g.rev,move},delay:list[move].kind==='place'?950:520};
}
module.exports={
  name:'Dune: Imperium',minPlayers:2,defaults,cleanSettings,canStart,start,view,pick,bot,
  result:g=>g.phase==='final'?g.winners:null,stop(g){g?.history?.clear();},playersChanged,playerJoined(){},publicView,replay
};
