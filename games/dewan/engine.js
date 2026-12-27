'use strict';
const R=require('./rules.cjs');
const index=(g,pid)=>g.revoked.includes(pid)?-1:g.players.findIndex(x=>x.pid===pid);
function snapshot(g){
 g.history.set(g.rev,JSON.stringify(R.tableView(g)));
 if(g.history.size>400)g.history.delete(g.history.keys().next().value);
}
function start(ctx,opts){
 const g=R.newGame(ctx.onlineIds(),opts);
 g.ctx=ctx;g.history=new Map();snapshot(g);return g;
}
function cover(g,pid){
 if(g.turn<0||!g.ctx.isHost(pid))return false;
 const p=g.players[g.turn].pid;
 return g.revoked.includes(p)||!g.ctx.onlineIds().includes(p);
}
function view(g,pid){
 const i=index(g,pid);
 if(i<0&&!g.opts.watch)return {id:g.id,phase:'private',match:g.match,rev:g.rev,cover:cover(g,pid)};
 return {...R.tableView(g,i),cover:cover(g,pid),earliest:g.history.keys().next().value};
}
function replay(g,pid,rev){
 if((index(g,pid)<0&&!g.opts.watch)||!g.history.has(rev))return;
 return {...JSON.parse(g.history.get(rev)),replay:true,earliest:g.history.keys().next().value};
}
function pick(g,pid,m){
 const fail=error=>({ok:false,error});
 if(!m||m.rev!==g.rev||m.match!==g.match)return fail('The table changed. Please choose again.');
 let i=index(g,pid),cmd=m.action;
 if(m.cover&&cover(g,pid)){
  i=g.turn;cmd=R.choose(R.tableView(g,i));
 }
 if(i<0||i!==g.turn)return fail('Wait for your turn.');
 if(!R.act(g,i,cmd))return fail('That move cannot be played.');
 snapshot(g);g.ctx.broadcast();return {ok:true};
}
function bot(g,pid){
 if(g.turn<0||g.turn!==index(g,pid))return null;
 const action=R.choose(R.tableView(g,g.turn));
 return action?{move:{match:g.match,rev:g.rev,action},delay:action.kind==='place'?1200:900}:null;
}
module.exports={name:'Dewan',minPlayers:2,defaults:R.defaults,cleanSettings:R.cleanSettings,canStart:R.canStart,
 start,view,publicView:g=>R.tableView(g),replay,pick,bot,
 playersChanged(g){if(!g.ctx.playerIds)return;const members=new Set(g.ctx.playerIds());for(const p of g.players)if(!members.has(p.pid)&&!g.revoked.includes(p.pid))g.revoked.push(p.pid)},
 playerJoined(){},result:g=>g.phase==='final'?g.winners:null,stop(g){g?.history?.clear()}};
