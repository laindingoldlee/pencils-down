'use strict';
// A complete adapter example. Empty options preserve free movement.
const {randomInt} = require('node:crypto');
const settings = require('../bay/tabletop/table.json');
const portCount = n => Math.max(12,n+4);
const cargo = ['Amber lantern','Moon compass','Ivory shell','Star chart','Sea glass','Jade anchor'];
const color = ['efbb51','b4adfa','fdf2d6','8acbdf','61bdab','78d689'];
const includes = (list,id) => list?.includes(id);
function legal(board,seat,options={}) {
  const n=portCount(board.berths.length), start=board.berths[seat];
  const result=[];
  for (let k=0;k<n;k++) {
    if (board.berths.includes(k)) continue;
    const d=Math.abs(k-start);
    if (includes(options.houseRules,'short') && Math.min(d,n-d)>3) continue;
    result.push(k);
  }
  // The short-trip rule opens the nearest free port if every close berth is full.
  if (!result.length && includes(options.houseRules,'short')) {
    const all=legal(board,seat);
    const distance=k=>Math.min(Math.abs(k-start),n-Math.abs(k-start));
    const closest=Math.min(...all.map(distance));
    return all.filter(k=>distance(k)===closest);
  }
  return result;
}
function score(port,opts) {
  return includes(opts.expansions,'tide') && (port+1)%2===0 ? 2 : 1;
}
function present(state,seat,ctx={}) {
  const board={berths:[...state.berths],scores:[...state.scores],avatarEffects:{}};
  if (ctx.winner>=0) board.avatarEffects[ctx.winner]='winner';
  else if (ctx.turn>=0) board.avatarEffects[ctx.turn]='turn';
  if (seat>=0 && ctx.active?.includes(seat)) board.legalBerths=legal(state,seat,ctx.options);
  if (!state.cargo) return board;
  const parts=[{id:'deck',kind:'deck',zone:'center',seat:-1,visibility:'faceDown'}];
  const actions=[];
  for (const [i,item] of state.cargo.entries()) {
    const id='cargo-'+i;
    parts.push({id:'die-'+i,kind:'die',zone:'dice',seat:i,visibility:'public',value:item.roll,
      color:'b45237',serial:item.serial,title:'Roll for cargo',rules:'Roll a six-sided die.',cue:'roll'});
    if (item.card>=0) parts.push({id,kind:'card',seat:i,zone:'hand',visibility:item.open?'public':'private',
      showBack:true,from:'deck',title:cargo[item.card],color:color[item.card],value:item.card+1,
      rules:'Reveal to score one point. Match the die for a bonus point.',cue:item.open?'flip':'draw'});
    if (seat!==i || !ctx.active?.includes(i)) continue;
    actions.push({component:'die-'+i,label:'Roll',move:{kind:'roll'}});
    if (item.card<0 || item.open) actions.push({component:'deck',label:'Draw',move:{kind:'draw'}});
    else actions.push({component:id,label:'Reveal',move:{kind:'reveal'}});
  }
  board.components=parts;
  board.componentActions=actions;
  return board;
}
module.exports={
  id:'harbor',
  settings,
  privateSeats:false, // New titles with private state should set this to true.
  hasSecrets:opts=>includes(opts.expansions,'cargo'),
  victories:['sandbox','points'],
  expansions:['tide','cargo'],
  houseRules:['short'],
  start(n=settings.defaultSeats,opts={}) {
    const ports=portCount(n);
    const board={berths:Array.from({length:n},(_,i)=>Math.floor((i+.5)*ports/n)),scores:Array(n).fill(0)};
    if (includes(opts.expansions,'cargo')) {
      board.cargo=Array.from({length:n},()=>({card:-1,open:false,roll:1,serial:0}));
    }
    return board;
  },
  validateSave(b,n,opts) {
    return Array.isArray(b.berths) && b.berths.length===n && new Set(b.berths).size===n &&
      b.berths.every(i=>Number.isInteger(i) && i>=0 && i<portCount(n)) &&
      Array.isArray(b.scores) && b.scores.length===n && b.scores.every(i=>Number.isInteger(i) && i>=0) &&
      (includes(opts.expansions,'cargo') ? Array.isArray(b.cargo) && b.cargo.length===n &&
        b.cargo.every(x=>Number.isInteger(x.card) && x.card>=-1 && x.card<6 && typeof x.open==='boolean' &&
          Number.isInteger(x.roll) && x.roll>0 && x.roll<=6) : b.cargo===undefined);
  },
  view:present,
  publicView:(state,ctx)=>present(state,-1,ctx),
  act(state,seat,move,opts={}) {
    if (!move) return false;
    if (move.kind==='sail') {
      if (move.ship!==seat || !legal(state,seat,opts).includes(move.to)) return false;
      state.berths[seat]=move.to;
      state.scores[seat]+=score(move.to,opts);
      return true;
    }
    const item=state.cargo?.[seat];
    if (!item) return false;
    if (move.kind==='draw' && (item.open || item.card<0)) {
      item.card=randomInt(cargo.length);
      item.open=false;
    } else if (move.kind==='roll') {
      item.roll=randomInt(1,7);
      item.serial++;
    }
    else if (move.kind==='reveal' && item.card>=0 && !item.open) {
      item.open=true;
      state.scores[seat]+=item.card+1===item.roll ? 2 : 1;
    } else return false;
    return true;
  },
  undoSafe:(_before,_seat,move)=>move.kind==='sail',
  winner(board,opts,teams) {
    if (opts.victory!=='points') return -1;
    return board.scores.findIndex((x,i)=>{
      const points=teams[i]===-1 ? x : board.scores.reduce((sum,v,j)=>sum+(teams[j]===teams[i] ? v : 0),0);
      return points>=opts.target;
    });
  },
  bot(board,seat,opts) {
    const choices=legal(board,seat,opts);
    if (!choices.length) {
      const action=board.componentActions?.find(a=>a.move.kind!=='roll');
      return action?.move;
    }
    if (opts.difficulty!=='easy') {
      const sign=opts.personality==='bold' ? -1 : 1;
      const distance=x=>Math.abs(x-board.berths[seat]);
      choices.sort((a,b)=>(opts.difficulty==='hard' ? score(b,opts)-score(a,opts) : 0) ||
        sign*(distance(a)-distance(b)));
    }
    const to=opts.difficulty==='easy' ? choices[randomInt(choices.length)] : choices[0];
    return {kind:'sail',ship:seat,to};
  }
};
