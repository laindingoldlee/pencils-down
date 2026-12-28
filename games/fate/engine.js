'use strict';
const F=require('./rules.cjs');
function start(ctx){const ids=ctx.onlineIds();return {ctx,ids,id:'fate',phase:'playing',s:F.start(ids.length)}}
function view(g,pid){return {...F.view(g.s,g.ids.indexOf(pid)),ids:g.ids,phaseName:g.phase}}
function pick(g,pid,m){
 const next=m?.key==='nextGame';
 if(g.closed||!(next?g.ctx.isHost?.(pid)&&F.nextGame(g.s,m.rev):F.act(g.s,g.ids.indexOf(pid),m)))return {ok:false,error:'牌局已更新，請重新選擇。'};
 if(next)g.ctx.cancelBotMoves?.();
 g.phase=g.s.history.length===3?'over':'playing';
 g.ctx.broadcast();schedule(g);return {ok:true}
}
function bot(g,pid){
 const move=F.bot(view(g,pid));
 // Let everyone see the reveal before the first bot of the next turn plays.
 return move?{move,delay:g.s.tally?.seq===g.s.rev?4650:780}:null
}
function result(g){
 if(g.s.history.length!==3)return null;
 const scores=g.ids.map((_,i)=>g.s.history.reduce((total,row)=>total+row[i],0));
 return g.ids.filter((_,i)=>scores[i]===Math.max(...scores))
}
function schedule(g){
 clearTimeout(g.timer);if(g.closed||g.s.win)return;
 const absent=g.ids.filter(id=>!g.ctx.onlineIds().includes(id)&&!g.ctx.isBot(id));
 if(absent.some(id=>bot(g,id))&&g.ctx.onlineIds().some(id=>!g.ctx.isBot(id)))g.timer=setTimeout(()=>{
   for(const id of absent)if(!g.ctx.onlineIds().includes(id)){const m=bot(g,id);if(m)pick(g,id,m.move)}
 },6000).unref()
}
module.exports={start,view,pick,bot,name:'FATE 命運三部曲',minPlayers:4,defaults:()=>({}),cleanSettings:()=>({}),canStart:(_,n)=>n<4||n>8?'需要 4–8 位玩家。':null,stop(g){g.closed=true;clearTimeout(g.timer)},playerJoined:schedule,playersChanged:schedule,result};
