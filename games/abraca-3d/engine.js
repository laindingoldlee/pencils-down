'use strict';

// The server owns the draw order. Rack indices are positions, never stone identities.
const {minSeats,maxSeats,defaultSeats,rules,session} = require('../../rooms/lantern-bay/bay/games/abraca-3d/table.json');
const defaults = () => ({randomFirst:false, spectators:session.spectators});
const cleanSettings = (p, base) => Object.fromEntries(
  Object.keys(defaults()).map(k=>[k,typeof p[k]==='boolean'?p[k]:!!base?.[k]]));
const canStart = (_, n) => n < minSeats || n > maxSeats ? '需要 2 至 5 位魔法師。' : null;
const numbers = [1,2,3,4,5,6,7,8];
const random = n => Math.floor(Math.random() * n);
const die = () => 1 + random(3);
const reject = error => ({ok:false,error});

function start(ctx, settings = defaults()) {
  const order = ctx.onlineIds().slice();
  const host = order.findIndex(id => ctx.isHost(id));
  const match = globalThis.crypto?.randomUUID?.() || Date.now().toString(36)+'-'+Math.random().toString(36).slice(2);
  const g = { id:'abraca', match, spectators:settings.spectators===true, ctx, order, seats:order.map(pid => ({pid, score:0})),
    i: settings.randomFirst ? random(order.length) : Math.max(0,host), rev:0, round:0 };
  deal(g);
  return g;
}

function deal(g) {
  g.round++;
  g.phase = 'play';
  g.chain = 0;
  g.history = [];
  g.reason = null;
  g.winners = [];
  g.roll = 1;
  g.deck = numbers.flatMap(n => Array(n).fill(n));
  for (let i = 35; i > 0; i--) {
    const j = random(i+1);
    [g.deck[i], g.deck[j]] = [g.deck[j], g.deck[i]];
  }
  for (const s of g.seats) Object.assign(s,{hp:rules.life, earned:0, hand:g.deck.splice(0,rules.defaultRack), secrets:[]});
  g.owl = g.deck.splice(0,rules.owl);
  g.board = g.deck.splice(0,Math.max(0,(4-g.order.length)*6));
}

function finish(g, reason) {
  const caster = g.seats[g.i];
  g.reason = reason;
  g.phase = 'round';
  for (const s of g.seats) {
    if (reason === 'empty' && s !== caster) s.hp = 0;
    s.earned = s.hp ? (s === caster ? 3 : 1) + s.secrets.length : 0;
    s.score += s.earned;
  }
  const best = Math.max(...g.seats.map(s => s.score));
  if (best >= session.target) {
    g.phase = 'over';
    let ties = g.seats;
    for (const key of ['score','earned','hp']) {
      const max = Math.max(...ties.map(s => s[key]));
      ties = ties.filter(s => s[key] === max);
    }
    g.winners = ties.map(s => s.pid);
  }
}

function pass(g) {
  const s = g.seats[g.i];
  while (s.hand.length < rules.defaultRack && g.deck.length) s.hand.push(g.deck.pop());
  g.chain = 0;
  g.i = (g.i + 1) % g.order.length;
}

function cast(g, n) {
  const seats = g.seats, count = seats.length, s = seats[g.i];
  const index = s.hand.indexOf(n);
  const hit = index >= 0;
  const roll = n === 1 || (hit && n === 3) ? die() : 0;
  if (roll) g.roll = roll;
  const ev = {pid:s.pid, n, hit, roll, index};
  g.history.push(ev);
  if (!hit) {
    s.hp = Math.max(0,s.hp - (roll || 1));
    if (!s.hp) finish(g,'miss');
    else pass(g);
    return;
  }
  s.hand.splice(index,1);
  g.board.push(n);
  g.chain = n;
  const left = seats[(g.i + 1) % count], right = seats[(g.i + count - 1) % count];
  const heal = k => { s.hp = Math.min(rules.life,s.hp+k); };
  const hurt = (t,k) => { t.hp = Math.max(0,t.hp-k); };
  switch(n) {
    case 1: case 2:
      for (const t of seats) if (t !== s) hurt(t,roll || 1);
      if (n === 2) heal(1);
      break;
    case 3: heal(roll); break;
    case 4:
      if (g.owl.some(Boolean)) g.phase = 'owl';
      break;
    case 5: for (const t of new Set([left,right])) hurt(t,1); break;
    case 6: hurt(left,1); break;
    case 7: hurt(right,1); break;
    case 8: heal(1); break;
  }
  // A last owl is claimed before calculating the survival bonus.
  if (!s.hand.length && g.phase !== 'owl') finish(g,'empty');
  else if (seats.some(t => !t.hp)) finish(g,'attack');
}

function pick(g, pid, data) {
  if (!g.order.includes(pid)) return reject('觀戰者不能施法。');
  if (!data || g.stopped || data.rev !== g.rev || (data.match!=null && data.match!==g.match)) return reject('桌面已更新，請重新選擇。');
  const {kind,n} = data;
  if (kind === 'next' && g.phase === 'round' && g.ctx.isHost(pid)) {
    g.i = (g.i + 1) % g.order.length;
    deal(g);
  } else {
    if (g.order[g.i] !== pid) return reject('還沒輪到你。');
    if (g.phase === 'owl' && kind === 'owl' && Number.isInteger(n) && n >= 0 && n < g.owl.length && g.owl[n]) {
      const s = g.seats[g.i];
      s.secrets.push(g.owl[n]);
      g.owl[n] = 0;
      g.phase = 'play';
      g.history.push({pid,owl:n});
      if (!s.hand.length) finish(g,'empty');
    } else if (g.phase === 'play' && kind === 'pass' && g.chain) {
      g.history.push({pid,pass:true});
      pass(g);
    } else if (g.phase === 'play' && kind === 'cast' && numbers.includes(n) && n >= g.chain) {
      cast(g,n);
    } else return reject('請依序施法或選擇可用的秘石。');
  }
  g.rev++;
  playersChanged(g);
  g.ctx.broadcast();
  return {ok:true};
}

function view(g,pid) {
  if(!g.order.includes(pid)){
    if(!g.spectators)return {id:g.id,waiting:true,seats:[]};
    return publicView(g);
  }
  return project(g,pid);
}
function publicView(g){return project(g,null);}
function project(g,pid) {
  const {id,rev,round,phase,reason,chain,roll,winners} = g;
  const avatarEffects={};
  for(const [i,s] of g.seats.entries()){
    if(g.winners.includes(s.pid))avatarEffects[i]='winner';
    else if(!s.hp)avatarEffects[i]='stunned';
    else if(i===g.i&&['play','owl'].includes(g.phase))avatarEffects[i]='turn';
  }
  return {id,avatarEffects,match:g.match,spectator:pid===null,rev,round,phase,reason,chain,roll,winners:[...winners],turn:g.order[g.i],
    deck:g.deck.length, board:[...g.board], owl:g.owl.map(Boolean),
    history:g.history.slice(-40).map(ev => ({...ev})),
    seats:g.seats.map(s => ({pid:s.pid, hp:s.hp, score:s.score, earned:s.earned,
      hand:s.hand.map(n => s.pid === pid || !g.order.includes(pid) ? 0 : n),
      secrets:s.secrets.map(n => s.pid === pid ? n : 0)}))};
}

// Inference is entirely from the same redacted information available to a human.
function bot(g,pid) {
  if (g.order[g.i] !== pid || g.stopped || !['owl','play'].includes(g.phase)) return null;
  const v = view(g,pid);
  const plan = (kind,n) => ({move:{kind,n,rev:v.rev},delay:g.history.at(-1)?.hit ? 2870 : 1350});
  if (v.phase === 'owl') return plan('owl',v.owl.indexOf(true));
  const me = v.seats.find(s => s.pid === pid);
  const left = [0,...numbers];
  for (const k of [...v.board,...me.secrets,...v.seats.flatMap(s => s.hand)]) if (k) left[k]--;
  const unknown = left.reduce((a,b) => a+b);
  const options = [];
  for (const n of numbers) {
    if (!left[n] || n < v.chain) continue;
    let miss = 1;
    for (let j=0;j<me.hand.length;j++) miss *= Math.max(0,unknown-left[n]-j)/(unknown-j);
    const benefit = [0,1.3,1.6,me.hp<5?1.15:.6,1.2,1.4,1.2,1.2,me.hp<6?1:.68][n];
    options.push({n,chance:1-miss, value:(1-miss)*benefit*(.85+Math.random()*.3)});
  }
  options.sort((a,b) => b.value-a.value);
  if (v.chain && (!options.length || options[0].chance < (me.hp < 3 ? .68 : .43))) return plan('pass');
  return plan('cast',options[0].n);
}

// Allow reconnects, then substitute a bot only while that seat is offline.
function playersChanged(g) {
  clearTimeout(g.away);
  const pid = g.order[g.i];
  if (g.stopped || !['play','owl'].includes(g.phase) || g.ctx.onlineIds().includes(pid)) return;
  g.away = setTimeout(() => {
    if (g.ctx.onlineIds().includes(pid)) return;
    const plan = bot(g,pid);
    if (plan) pick(g,pid,plan.move);
  },rules.botDelaySeconds*1000);
  g.away.unref?.();
}
function stop(g) { g.stopped = true; clearTimeout(g.away); }

module.exports = {id:'abraca',name:'出包魔法師',defaultSeats,minPlayers:minSeats,publicView,defaults,cleanSettings,canStart,
  start,stop,view,pick,bot,playersChanged,playerJoined:playersChanged,
  result:g => g.phase === 'over' ? g.winners : null};
