'use strict';
const { randomInt,randomUUID }=require('node:crypto');
const { cards,nobles,orient,cities }=require('./splendor-deck');
const R=require('../public/games/splendor/rules');
const { sum,zero,owed,payment,canBuy,qualifies,takes,has }=R;
const fail=error=>({ok:false,error});
const switches=Object.keys(R.modules);
const options=(patch,old={})=>Object.fromEntries(switches.map(key=>[key,
  typeof patch[key]==='boolean'?patch[key]:old[key]===true]));
const defaults=()=>({first:'',...options({})});
function cleanSettings(patch,old=defaults()) {
  const id=patch.first;
  return {...options(patch,old),first:id==='' || (typeof id==='string' && /^[a-z0-9]{8,32}$/.test(id))?id:old.first};
}
function canStart(settings,n) {
  if(n<2 || n>4) return 'Splendor needs 2–4 players, including bots.';
}
function shuffle(list) {
  const copy=list.slice();
  for(let i=copy.length-1;i>0;i--) {
    const j=randomInt(i+1);
    [copy[i],copy[j]]=[copy[j],copy[i]];
  }
  return copy;
}
function start(ctx,settings=defaults()) {
  const order=ctx.onlineIds(), first=Math.max(0,order.indexOf(settings.first));
  const seats=order.slice(first).concat(order.slice(0,first)), mods=options(settings);
  const decks=(mods.orient?cards.concat(orient):cards).map(shuffle);
  const portraits=shuffle([0,1,2,3,4,5]);
  // Each expansion box adds one bonus noble. No nobles are used with Cities.
  const court=nobles.slice();
  if(mods.posts) court.push({id:10,points:3,cost:[0,3,3,0,3]});
  if(mods.orient || mods.forts) court.push({id:11,points:3,cost:[4,0,0,4,0]});
  return {
    ctx,id:'splendor',match:randomUUID(),rev:0,phase:'play',mods,
    players:seats.map((pid,i)=>({pid,portrait:portraits[i],chips:zero(),bonus:[0,0,0,0,0],
      score:0,bought:[],visits:[],hand:[],posts:[]})),
    bank:Array(5).fill([0,0,4,5,7][seats.length]).concat(5),
    decks,market:decks.map((d,i)=>d.splice(0,i<3?4:2)),
    nobles:mods.cities?[]:shuffle(court).slice(0,seats.length+1),
    cities:mods.cities?shuffle(cities).slice(0,3).map(pair=>pair[randomInt(2)]):[],
    forts:{},queue:[],vacant:[],out:[],step:null,
    turn:0,round:1,finalRound:false,winners:[],history:[]
  };
}
function hidden(c) {return {level:c.level};}
// Never send the snapshots (including other hands) over the wire. A stack
// covers just one seat's consecutive, information-preserving decisions.
const undoStacks=new WeakMap();
function availableUndo(g,pid) {
  const entry=undoStacks.get(g)?.at(-1);
  return entry && entry.event.pid===pid && g.phase!=='final' ? entry : null;
}
function view(g,pid) {
  const {id,match,rev,phase,bank,market,nobles,turn,round,finalRound,winners,history,mods,cities,forts,step}=g;
  const current=g.players[turn];
  return {
    id,match,rev,phase,bank,market,nobles,turn,round,finalRound,winners,history,mods,cities,forts,step,
    remaining:g.decks.map(d=>d.length),
    peek:phase==='peek' && current.pid===pid ? g.decks[step.level].slice(-2).reverse() : [],
    undoAction:availableUndo(g,pid)?.event.action||null,
    canPass:phase==='play' && stuck(g,current),
    players:g.players.map(p=>({...p,hand:p.pid===pid?p.hand:p.hand.map(hidden)}))
  };
}
function stuck(g,p) {
  if(g.bank.slice(0,5).some(Boolean)) return false;
  const visible=R.marketCards(g,p);
  if(p.hand.length<3 && (visible.length || g.decks.some(d=>d.length))) return false;
  return !p.hand.concat(visible).some(c=>canBuy(p,c));
}
function transfer(g,p,amounts,sign) {
  amounts.forEach((n,i)=>{g.bank[i]-=sign*n;p.chips[i]+=sign*n;});
}
function validSpend(p,amounts) {
  return Array.isArray(amounts) && amounts.length===6 &&
    p.chips.every((n,i)=>Number.isInteger(amounts[i]) && amounts[i]>=0 && amounts[i]<=n);
}
function finishTurn(g,p,event) {
  if(g.mods.cities) {
    const city=g.cities.find(t=>R.meets(p,t));
    if(city) {event.city=city.name;g.finalRound=true;}
  } else if(p.score>=15) g.finalRound=true;
  g.step=null;
  g.phase='play';
  if(++g.turn<g.players.length) return;
  g.turn=0;
  if(!g.finalRound) {g.round++;return;}
  g.phase='final';
  const pool=g.mods.cities?g.players.filter(q=>g.cities.some(c=>R.meets(q,c))):g.players;
  const best=Math.max(...pool.map(q=>q.score));
  const leaders=pool.filter(q=>q.score===best);
  const fewest=Math.min(...leaders.map(q=>q.bought.length));
  g.winners=leaders.filter(q=>q.bought.length===fewest).map(q=>q.pid);
}
function visit(g,p,n,event) {
  g.nobles.splice(g.nobles.indexOf(n),1);
  p.visits.push(n);
  p.score+=n.points;
  event.visit=n.id;
}
function post(p,id,event) {
  p.posts.push(id);
  event.post=id;
  if(has(p,4)) {
    event.tribute=id===4?p.posts.length:1;
    p.score+=event.tribute;
  }
}
// Resolve a turn in order, pausing for each decision. Reconnecting players
// see the same step. A free card can add another effect, never a new purchase.
function resolve(g,p,event) {
  while(g.queue.length) {
    const step=g.queue.shift();
    switch(step.kind) {
      case 'gem': if(!R.extraGems(g,step.except).length) continue;break;
      case 'gift': if(!R.freeCards(g,p,step.row).length) continue;break;
      case 'fort': if(!R.fortMoves(g,p).length) continue;break;
      case 'conquest': if(!R.conquest(g,p)) continue;break;
      case 'refill':
        event.refill=g.vacant.splice(0);
        for(const [level,slot] of event.refill) g.market[level][slot]=g.decks[level].pop() || null;
        continue;
      case 'return': if(sum(p.chips)<=10) continue;break;
      case 'noble': {
        const eligible=g.nobles.filter(t=>qualifies(p,t));
        if(eligible.length>1) break;
        if(eligible.length) visit(g,p,eligible[0],event);
        continue;
      }
      case 'post': {
        const eligible=R.eligiblePosts(p);
        if(eligible.length>1) break;
        if(eligible.length) post(p,eligible[0].id,event);
        continue;
      }
    }
    g.step=step;
    g.phase=step.kind;
    return;
  }
  finishTurn(g,p,event);
}
function reward(g,p,c,e,m) {
  // Assign the copy before any replacement or free card is visible.
  const copied=R.isCopy(c)?p.bought.find(b=>b.id===m.copy):null;
  const owned=copied?{...c,color:copied.color,mult:copied.mult||1}:c;
  p.bought.push(owned);
  if(owned.color!=null) p.bonus[owned.color]+=owned.mult||1;
  p.score+=c.points;
  e.card=owned;
  if(c.effect==='gift' || c.effect==='pair') g.queue.unshift({kind:'gift',row:c.level%3-1});
}
function discard(g,p,ids) {
  for(const id of ids) {
    const i=p.bought.findIndex(c=>c.id===id);
    const [old]=p.bought.splice(i,1);
    if(old.color!=null) p.bonus[old.color]-=old.mult||1;
    p.score-=old.points;
    g.out.push(old);
  }
}
function validCopy(p,c,m) {
  return !R.isCopy(c) || p.bought.some(b=>b.id===m.copy && b.color!=null);
}
// Return the exact developments to remove or null if the payment is invalid.
function spending(p,c,m) {
  if(!validCopy(p,c,m) || !validSpend(p,m.pay)) return null;
  if(c.effect==='trade') {
    const ids=m.discard;
    if(sum(m.pay) || m.virtual || !Array.isArray(ids) || ids.length!==2 || ids[0]===ids[1]) return null;
    const pool=R.tradeCards(p,c);
    const found=pool.filter(b=>ids.includes(b.id));
    if(found.length!==2 || found.filter(R.isCopy).length!==Math.min(2,pool.filter(R.isCopy).length)) return null;
    return ids;
  }
  if(owed(p,c).some((n,i)=>m.pay[i]>n)) return null;
  const need=R.goldDue(p,c,m.pay)-m.pay[5];
  const n=m.virtual??0, available=R.vouchers(p);
  if(need<0 || n!==Math.ceil(need/2) || n>available.length) return null;
  return available.slice(0,n).map(b=>b.id);
}
function removeVisible(g,c,e) {
  const row=g.market[c.level];
  e.slot=row.indexOf(c);
  row[e.slot]=null;
  delete g.forts[c.id];
  g.vacant.push([c.level,e.slot]);
}
function hold(g,p,c,e) {
  e.action='reserve';
  e.level=c.level;
  p.hand.push(c);
  e.gold=g.bank[5]>0;
  if(e.gold) transfer(g,p,[0,0,0,0,0,1],1);
}
function purchase(g,p,c,e,m) {
  const removed=spending(p,c,m);
  if(!removed) return fail('Check the gems, copied bonus or cards in your payment.');
  if(p.hand.includes(c)) {
    e.fromHand=true;
    p.hand.splice(p.hand.indexOf(c),1);
  } else removeVisible(g,c,e);
  e.level=c.level;
  e.amounts=m.pay;
  e.removed=removed;
  transfer(g,p,m.pay,-1);
  discard(g,p,removed);
  if(g.mods.forts) g.queue.unshift({kind:'fort'});
  reward(g,p,c,e,m);
  if(has(p,0)) g.queue.unshift({kind:'gem'});
}
function standard(g,p,m,e) {
  if(m.action==='take') {
    if(!Array.isArray(m.colors) || !takes(g.bank).some(row=>row.length===m.colors.length && row.every((v,i)=>v===m.colors[i])))
      return fail('Choose different colours or take a pair from a stack of four or more.');
    e.amounts=zero();
    for(const i of m.colors) e.amounts[i]++;
    transfer(g,p,e.amounts,1);
    if(has(p,2) && m.colors[0]===m.colors[1]) g.queue.push({kind:'gem',except:m.colors[0]});
  } else if(m.action==='reserve') {
    if(p.hand.length>=3) return fail('You can reserve up to three cards.');
    if(m.level!==undefined) {
      const deck=Number.isInteger(m.level) && g.decks[m.level];
      if(!deck?.length || m.id!==undefined) return fail('Choose an available deck.');
      if(has(p,1) && deck.length>=2) {
        e.action='look';e.deck=m.level;
        g.queue.push({kind:'peek',level:m.level});
      } else hold(g,p,deck.pop(),e);
    } else {
      const c=R.marketCards(g,p).find(x=>x.id===m.id);
      if(!c) return fail('Choose an available card.');
      e.card=c;
      removeVisible(g,c,e);
      hold(g,p,c,e);
    }
  } else if(m.action==='buy') {
    const c=p.hand.concat(R.marketCards(g,p)).find(x=>x.id===m.id);
    if(!c || m.level!==undefined) return fail('Choose an available card.');
    const error=purchase(g,p,c,e,m);
    if(error) return error;
  } else if(m.action!=='pass' || !stuck(g,p)) return fail('Choose a legal action.');
  if(g.mods.forts) g.queue.push({kind:'conquest'});
  g.queue.push({kind:'refill'},{kind:'return'},{kind:'noble'});
  if(g.mods.posts) g.queue.push({kind:'post'});
}
function decide(g,p,m,e) {
  if(g.phase==='play') return standard(g,p,m,e);
  if(g.phase==='conquest') {
    if(m.action==='decline') return;
    const c=R.conquest(g,p);
    if(m.action!=='buy' || !c || c.id!==m.id) return fail('Choose the occupied card or decline.');
    e.conquest=true;
    return purchase(g,p,c,e,m);
  }
  if(m.action!==g.phase) return fail('Resolve the current decision first.');
  switch(g.phase) {
    case 'peek': {
      const d=g.decks[g.step.level];
      if(![0,1].includes(m.index)) return fail('Choose one of the two cards.');
      const top=d.pop(),second=d.pop();
      d.unshift(m.index?top:second);
      hold(g,p,m.index?second:top,e);
      break;
    }
    case 'gem':
      if(!R.extraGems(g,g.step.except).includes(m.color)) return fail('Choose a different available gem.');
      e.amounts=zero();e.amounts[m.color]=1;transfer(g,p,e.amounts,1);
      break;
    case 'gift': {
      const c=R.freeCards(g,p,g.step.row).find(x=>x.id===m.id);
      if(!c || !validCopy(p,c,m)) return fail('Choose an eligible free development and any required bonus.');
      e.level=c.level;removeVisible(g,c,e);reward(g,p,c,e,m);
      break;
    }
    case 'fort': {
      const move=R.fortMoves(g,p).find(o=>o.id===m.id && (o.remove?m.remove===true:!m.remove && o.from===m.from));
      if(!move) return fail('Choose a legal tower move.');
      e.fort=move;
      if(move.remove) {
        e.owner=g.forts[move.id].pid;
        delete g.forts[move.id];
      } else {
        if(move.from!=null && --g.forts[move.from].n===0) delete g.forts[move.from];
        const target=g.forts[move.id]??={pid:p.pid,n:0};
        e.towers=++target.n;
      }
      break;
    }
    case 'return':
      if(!validSpend(p,m.amounts) || sum(p.chips)-sum(m.amounts)!==10) return fail('Return exactly the excess chips.');
      transfer(g,p,m.amounts,-1);e.amounts=m.amounts;
      break;
    case 'noble': {
      const n=g.nobles.find(t=>t.id===m.id);
      if(!n || !qualifies(p,n)) return fail('Choose an eligible noble.');
      visit(g,p,n,e);break;
    }
    case 'post':
      if(!R.eligiblePosts(p).some(t=>t.id===m.id)) return fail('Choose an eligible trading post.');
      post(p,m.id,e);break;
    default:return fail('Unknown choice.');
  }
}
function checkpoint(g) {
  // A deck change always discards the checkpoint. The turn's mutable state
  // includes queued powers, delayed refills, automatic rewards and final round.
  const {players,turn,round,phase,step,queue,vacant,out,market,bank,forts,nobles,finalRound}=g;
  const state={players,turn,round,phase,step,queue,vacant,out,market,bank,forts,nobles,finalRound};
  const copy=typeof structuredClone==='function'?structuredClone(state):JSON.parse(JSON.stringify(state));
  return {...copy,history:g.history.slice()};
}
function remember(g,event,before) {
  // A later decision (such as placing a tower) may be the step that actually
  // reveals the replacement. Never rewind past that step, even indirectly.
  const revealed=event.refill?.some(([level,slot])=>g.market[level][slot]);
  const safe=['take','return','gem','noble','post','fort','decline','pass','buy','gift'];
  if (!before || g.phase==='final' || !safe.includes(event.action) || event.fromHand || revealed) {
    undoStacks.delete(g);
    return;
  }
  const stack=availableUndo(g,event.pid)?undoStacks.get(g):[];
  stack.push({event,before});
  undoStacks.set(g,stack);
}
function publish(g,e) {
  g.rev++;
  g.history.unshift(e);
  g.history.length=Math.min(40,g.history.length);
  g.ctx.broadcast();
  return {ok:true};
}
function undo(g,pid) {
  const entry=availableUndo(g,pid);
  if (!entry) return fail('That move can no longer be undone.');
  const {event,before}=entry;
  undoStacks.get(g).pop();
  g.ctx.cancelBotMoves?.();
  Object.assign(g,before);
  // The revision must keep increasing, so a pending move cannot be replayed.
  return publish(g,{pid,action:'undo',undone:event.action,round:g.round,amounts:event.amounts});
}
function pick(g,pid,m,covered=false) {
  if(!m || m.match!==g.match || m.rev!==g.rev || g.phase==='final') return fail('The table has changed.');
  if(m.action==='undo') return undo(g,pid);
  const p=g.players[g.turn];
  if(m.action==='cover') {
    if(!g.ctx.isHost(pid) || g.ctx.onlineIds().includes(p.pid)) return fail('Only an absent seat can be covered.');
    const plan=bot(g,p.pid);
    return plan?pick(g,p.pid,plan.move,true):fail('No move available.');
  }
  if(p.pid!==pid) return fail('Wait for your turn.');
  const e={pid,action:m.action,round:g.round};
  const before=covered || g.ctx.isBot?.(pid) ? null : checkpoint(g);
  const error=decide(g,p,m,e);
  if(error) return error;
  resolve(g,p,e);
  remember(g,e,before);
  return publish(g,e);
}
// Bots use the same private view and legal choices as a human seat.
function bot(game,pid) {
  if(game.phase==='final' || game.players[game.turn].pid!==pid) return null;
  const g=view(game,pid),p=g.players[g.turn],owned=R.counts(p);
  const {enter,hold,exit}=R.revealTime;
  const allowUndo=undoStacks.get(game)?.length && g.history[0].pid!==pid;
  const delay=allowUndo?5000:R.marketReservation(g.history[0])?enter+hold+exit+300:g.phase==='play'?null:630;
  const plan=(action,fields={})=>({move:{action,...fields,rev:g.rev,match:g.match},
    ...(delay==null?{}:{delay})});
  const targets=g.mods.cities?g.cities:g.nobles;
  const weight=i=>sum(targets.map(t=>Number(t.cost[i]>owned[i] || (t.other && !t.cost[i] && owned[i]<t.other))))+
    (g.mods.posts?R.posts.filter(t=>!has(p,t.id) && t.cost[i]>owned[i]).length*.45:0);
  const copy=R.playableCopies(p).sort((a,b)=>(weight(b.color)+(b.mult||1))-(weight(a.color)+(a.mult||1)))[0];
  const value=c=>3*c.points+(c.color==null?1:weight(c.color))+(p.hand.includes(c)?.6:0)
    +(c.mult||1)+(c.effect==='gift'?4:c.effect==='pair'?2:0)-sum(owed(p,c))*.15
    -(c.effect==='trade'?3*sum(R.tradeCards(p,c).slice(0,2).map(b=>b.points)):0);
  const prefer=(a,b)=>value(b)-value(a);
  const buy=c=>{
    const pay=payment(p,c);
    const virtual=Math.ceil(Math.max(0,pay[5]-p.chips[5])/2);
    pay[5]=Math.min(pay[5],p.chips[5]);
    return plan('buy',{id:c.id,pay,virtual,copy:copy?.id,
      discard:c.effect==='trade'?R.tradeCards(p,c).slice(0,2).map(b=>b.id):undefined});
  };
  switch(g.phase) {
    case 'noble': return plan('noble',{id:g.nobles.find(t=>qualifies(p,t)).id});
    case 'post': return plan('post',{id:R.eligiblePosts(p).sort((a,b)=>b.id-a.id)[0].id});
    case 'peek': return plan('peek',{index:Number(prefer(g.peek[0],g.peek[1])>0)});
    case 'gift': return plan('gift',{id:R.freeCards(g,p,g.step.row).sort(prefer)[0].id,copy:copy?.id});
    case 'conquest': return buy(R.conquest(g,p));
    case 'fort': {
      const moves=R.fortMoves(g,p);
      const priority=m=>{
        const c=g.market.flat().find(x=>x?.id===m.id);
        return m.remove?-1:((g.forts[c.id]?.n||0)*4+(m.from==null?2:0)+(canBuy(p,c)?2:0)+value(c)*.22);
      };
      return plan('fort',moves.sort((a,b)=>priority(b)-priority(a))[0]);
    }
  }
  const visible=R.marketCards(g,p);
  const options=[...p.hand,...visible].filter(c=>!(R.isCopy(c) && !copy) && (c.effect!=='trade'||canBuy(p,c)));
  const short=c=>Math.max(0,payment(p,c)[5]-R.wealth(p));
  const sorted=options.sort((a,b)=>short(a)-short(b)||prefer(a,b));
  const target=sorted[0], due=target?owed(p,target):zero();
  if(g.phase==='gem') {
    const score=i=>due[i]-p.chips[i]+weight(i)*.15;
    return plan('gem',{color:R.extraGems(g,g.step.except).sort((a,b)=>score(b)-score(a))[0]});
  }
  if(g.phase==='return') {
    const amounts=zero();
    for(let k=sum(p.chips)-10;k>0;k--) {
      const choices=[0,1,2,3,4,5].filter(i=>p.chips[i]>amounts[i]);
      const spare=i=>i===5?-100:p.chips[i]-amounts[i]-due[i];
      amounts[choices.sort((a,b)=>spare(b)-spare(a))[0]]++;
    }
    return plan('return',{amounts});
  }
  if(target && canBuy(p,target)) return buy(target);
  const choices=takes(g.bank);
  const gain=row=>sum(row.map((c,j)=>Number(due[c]>p.chips[c]+(j===1 && row[0]===c?1:0))))+row.length*.05;
  choices.sort((a,b)=>gain(b)-gain(a));
  if(p.hand.length<3 && (!choices.length || (g.bank[5] && gain(choices[0])<1))) {
    if(has(p,1)) {
      const level=g.remaining.findIndex(n=>n>=2);
      if(level>=0) return plan('reserve',{level});
    }
    const c=sorted.find(c=>visible.includes(c))||visible[0];
    if(c) return plan('reserve',{id:c.id});
    const level=g.remaining.findIndex(Boolean);
    if(level>=0) return plan('reserve',{level});
  }
  return choices.length?plan('take',{colors:choices[0]}):plan('pass');
}
module.exports={
  name:'Splendor',minPlayers:2,defaults,cleanSettings,canStart,start,view,pick,bot,
  result:g=>g.phase==='final'?g.winners:null,
  stop(){},playersChanged(){},playerJoined(){}
};
