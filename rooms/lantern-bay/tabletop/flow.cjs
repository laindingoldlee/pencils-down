'use strict';
const { randomInt } = require('node:crypto');
const defaults = {
  mode:'realtime', order:'clockwise', first:0, teams:0, clock:'none', seconds:60,
  bots:0, difficulty:'normal', personality:'balanced', undo:'safe', disconnect:'skip',
  late:'open', spectators:false, expansions:[], houseRules:[], victory:'sandbox', target:5
};
function integer(value,min,max) {
  return Number.isInteger(value) && value>=min && value<=max;
}
function options(game,n,requested={}) {
  if (!requested || typeof requested!=='object' || Array.isArray(requested)) return;
  const opts = {...defaults,...game.settings.session,...requested};
  if (Object.keys(opts).some(k=>!Object.hasOwn(defaults,k))) return;
  const choices = {
    mode:['realtime','sequential','simultaneous'], order:['clockwise','counterclockwise','random'],
    clock:['none','turn','round','chess'], difficulty:['easy','normal','hard'],
    personality:['balanced','calm','bold'], undo:['safe','free','off'],
    disconnect:['pause','skip','bot'], late:['open','closed','replace'],
    victory:game.victories || ['sandbox']
  };
  for (const key of Object.keys(choices)) if (!choices[key].includes(opts[key])) return;
  if (!integer(opts.first,-1,n-1) || !integer(opts.teams,0,n) || !integer(opts.bots,0,n-1) ||
      !integer(opts.seconds,1,86400) || !integer(opts.target,1,9999) ||
      typeof opts.spectators!=='boolean' || (opts.spectators && !game.publicView) ||
      ((opts.bots>0 || opts.disconnect==='bot') && !game.bot)) return;
  for (const key of ['expansions','houseRules']) {
    if (!Array.isArray(opts[key]) || new Set(opts[key]).size!==opts[key].length ||
        opts[key].some(item=>!(game[key]||[]).includes(item))) return;
  }
  if (game.allowOptions && !game.allowOptions(opts,n)) return;
  return structuredClone(opts);
}
function create(game,n,opts) {
  const order = Array.from({length:n},(_,i)=>i);
  if (opts.order==='random') {
    for (let i=n-1;i>0;i--) {
      const j=randomInt(i+1);
      [order[i],order[j]]=[order[j],order[i]];
    }
  } else if (opts.order==='counterclockwise') order.reverse();
  const first = opts.first===-1 ? randomInt(n) : opts.first;
  order.push(...order.splice(0,order.indexOf(first)));
  const teams = Array.from({length:n},(_,i)=>opts.teams ? i%opts.teams : -1);
  const bots = Array.from({length:opts.bots},(_,i)=>n-opts.bots+i);
  const play = { board:game.start(n,opts,teams), round:1, done:[], winner:-1, phase:0, steps:0,
    remaining:opts.seconds*1000, banks:Array(n).fill(opts.seconds*1000), expired:[], finished:false };
  return {
    options:opts, order, teams, bots, formerBots:[...bots], claims:Array(n).fill(null), avatars:Array(n).fill(-1),
    play, paused:false, waiting:[], undo:null, checkpoint:null, history:-1, revision:0, knowledge:0
  };
}
function participants(room) {
  const s = room.table;
  return s.order.filter(i=>(room.seats[i] || s.bots.includes(i)) && !s.play.expired.includes(i));
}
function paused(room) {
  const s = room.table;
  return s.paused || s.waiting.length>0 || !room.seats.some(Boolean);
}
function active(room) {
  const {play:p,options:o} = room.table;
  if (p.finished || paused(room)) return [];
  const seats = participants(room);
  if (o.mode==='realtime') return seats;
  const left = seats.filter(i=>!p.done.includes(i));
  return o.mode==='sequential' ? left.slice(0,1) : left;
}
function nextRound(s) {
  s.play.done=[];
  s.play.round++;
  s.play.phase = s.revision+1;
  s.play.remaining = s.options.seconds*1000;
}
function progress(room,seat) {
  const s = room.table, p = s.play, o = s.options;
  if (!p.done.includes(seat)) p.done.push(seat);
  if (participants(room).every(i=>p.done.includes(i))) nextRound(s);
  if (o.clock==='turn') p.remaining = o.seconds*1000;
}
function normalize(room) {
  const s = room.table, present = participants(room);
  if (present.length && present.every(i=>s.play.done.includes(i))) nextRound(s);
}
function remaining(room) {
  const {options:o,play:p} = room.table;
  if (o.clock==='none' || p.finished) return -1;
  const ms = o.clock==='chess' ? Math.min(...active(room).map(i=>p.banks[i])) : p.remaining;
  return Number.isFinite(ms) ? Math.max(0,Math.ceil(ms/1000)) : -1;
}
// Advance by elapsed wall time, never by client-reported ticks. Time offline is frozen.
function advance(room,now) {
  const delta = Math.max(0,now-room.stamp);
  room.stamp=now;
  const s = room.table, o=s.options, p=s.play;
  if (o.clock==='none' || !delta) return false;
  const seats=active(room);
  if (!seats.length) return false;
  if (o.clock==='chess') {
    const out=[];
    for (const i of seats) {
      p.banks[i]=Math.max(0,p.banks[i]-delta);
      if (p.banks[i]===0) out.push(i);
    }
    if (!out.length) return false;
    p.expired.push(...out);
    const left = participants(room);
    if (left.length<=1) {
      p.finished=true;
      p.winner=left[0]??-1;
    } else normalize(room);
  } else {
    p.remaining=Math.max(0,p.remaining-delta);
    if (p.remaining>0) return false;
    if (o.clock==='turn' && o.mode==='sequential') progress(room,seats[0]);
    else nextRound(s);
  }
  s.undo=null;
  return true;
}
function apply(room,game,seat,move) {
  const s=room.table, p=s.play;
  if (!active(room).includes(seat) || !move || typeof move!=='object' || Array.isArray(move)) return false;
  const next = structuredClone(p.board);
  // Rules may return true or {ok:true, safe:true}. Safe undo requires explicit opt-in.
  const result = game.act(next,seat,move,s.options,s.teams);
  if (result!==true && result?.ok!==true) return false;
  const safe=result?.safe===true || game.undoSafe?.(p.board,seat,move,next)===true;
  if (!safe) s.knowledge++;
  s.undo = s.options.undo==='free' || (s.options.undo==='safe' && safe)
    ? {actor:seat,play:structuredClone(p)} : null;
  p.board=next;
  p.steps++;
  progress(room,seat);
  const winner=game.winner?.(p.board,s.options,s.teams);
  if (integer(winner,0,room.seats.length-1)) {
    p.winner=winner;
    p.finished=true;
  }
  return true;
}
function summary(room, viewer, persistent) {
  const s=room.table, p=s.play, seats=active(room);
  return {
    host:0, options:s.options, turn:s.options.mode==='sequential' ? seats[0]??-1 : -1,
    round:p.round,bots:s.bots,teams:s.teams,active:seats,paused:paused(room),
    remaining:remaining(room),banks:s.options.clock==='chess' ? p.banks.map(x=>Math.ceil(x/1000)) : [],
    winner:p.winner,finished:p.finished,history:s.history,
    canUndo:s.undo?.actor===viewer && !paused(room),persistent,
    checkpoint:Boolean(s.checkpoint),waiting:s.waiting
  };
}
module.exports = {options,create,active,paused,summary,apply,normalize,advance,integer};
