'use strict';
const R=require('../../../../../games/dewan/rules.cjs');
const settings=require('../../../bay/games/dewan/table.json');
const expansions=Object.keys(settings.options.expansions);
const variant=o=>o?.expansions?.[0]||'base';
function view(g,i,ctx){
 const b=R.tableView(g,i);b.avatarEffects={};
 if(g.turn>=0)b.avatarEffects[g.turn]='turn';
 else for(const k of g.winners)b.avatarEffects[k]='winner';
 if(ctx?.active&&ctx.active.length<g.n){b.moves=[];b.waiting=true}
 if(i>=0){
  // Keep one affordable suggestion per destination within the native packet limit.
  if(JSON.stringify(b).length>43000){
   const seen=new Set();
   b.moves=b.moves.filter(m=>{
    if(!m.path)return true;
    const to=m.path.at(-1);
    if(seen.has(to))return false;
    seen.add(to);return true;
   });
  }
 }
 return b;
}
module.exports={
 id:'dewan',settings,saveVersion:1,privateSeats:true,hasSecrets:()=>true,
 victories:['points'],expansions,houseRules:[],
 allowOptions(o,n){
  return o.mode==='realtime'&&o.undo==='off'&&o.clock==='none'&&o.disconnect!=='skip'&&
    o.expansions.length<=1&&n>=2&&n<=4&&(!o.teams||o.teams===2&&variant(o)==='teams')&&
    !R.canStart({variant:variant(o)},n);
 },
 start(n=settings.defaultSeats,o=settings.session){
  return R.newGame(Array.from({length:n},(_,i)=>String(i)),{variant:variant(o),difficulty:o.difficulty});
 },
 act:R.act,view,publicView:(g,ctx)=>view(g,-1,ctx),
 winner:g=>g.phase==='final'?Number(g.winners[0]):-1,
 bot:(b,i)=>b.turn===i&&b.moves.length?R.choose(b):null,
 validateSave(g,n,o){
  if(!g||g.id!=='dewan'||g.version!==1||g.n!==n||g.opts?.variant!==variant(o)||
    !Number.isInteger(g.turn)||g.turn!==(g.phase==='final'?-1:g.turn)||g.turn>=n||g.turn<0&&g.phase!=='final')return false;
  if(!Array.isArray(g.cells)||g.cells.length!==n*14||!Array.isArray(g.players)||g.players.length!==n)return false;
  if(!g.players.every((p,i)=>p.pid===String(i)&&Array.isArray(p.hand)&&Array.isArray(p.stored)&&Array.isArray(p.stories)&&
    p.camps?.length<=9&&p.camps[0]===i*7&&p.camps.every(k=>g.cells[k]?.owner===i)))return false;
  return g.players.reduce((a,p)=>a+p.hand.length+p.stored.length,0)+g.supply.length+g.row.length+g.draw.length+g.discard.length===55&&
   g.players.reduce((a,p)=>a+p.stories.length,0)+g.market.length+g.pile.length===(variant(o)==='downpour'?19:24);
 }
};
