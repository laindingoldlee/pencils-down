'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const {once}=require('node:events'),{io:connect}=require('socket.io-client');
const {server,io}=require('../../../server');
const delay=t=>new Promise(r=>setTimeout(r,t));
const wait=async f=>{for(let i=0;i<150;i++){if(f())return;await delay(12)}throw Error('Missing room state: '+f)};
const cmd=(s,k,p={})=>s.timeout(3500).emitWithAck(k,p);
async function ok(s,k,p){const a=await cmd(s,k,p);assert.ok(a.ok,JSON.stringify(a));return a}
test('Shared table, concurrent requests, avatar recovery, public replay and crew isolation',{timeout:18000},async t=>{
 server.listen(0,'127.0.0.1');await once(server,'listening');
 const origin='http://127.0.0.1:'+server.address().port,all=[];
 t.after(()=>{all.forEach(c=>c.disconnect());io.close()});
 function peer(){
  const socket=connect(origin,{forceNew:true,transports:['websocket'],reconnection:false});
  socket.on('state',v=>socket.st=v);all.push(socket);return socket;
 }
 const people=['Fern','Otis','Reader'].map((name,i)=>({name,pid:'player00'+i,secret:'privateseat000'+i,avatar:['owl','owl','raccoon'][i]}));
 const a=peer(),b=peer(),watch=peer();
 const {code}=await ok(a,'create',people[0]);
 await ok(a,'select',{game:'dewan'});await ok(b,'join',{code,...people[1]});
 await ok(a,'settings',{game:'dewan',patch:{watch:true}});await ok(a,'start');
 await wait(()=>a.st?.game?.match&&b.st?.game?.match);
 const match=a.st.game.match;
 await ok(watch,'join',{code,...people[2]});await wait(()=>watch.st?.game?.match);
 for(const s of [a,b,watch]){
  const g=s.st.game;assert.equal(g.n,2);assert.equal(g.me,[a,b].indexOf(s));
  assert.equal(g.players.filter(p=>p.hand).length,s===watch?0:1);
  assert.equal(g.supply,undefined);assert.equal(g.pile,undefined);assert.equal(g.draw,undefined);
  s.emit('dewan:crew',match,true);
 }
 const turn=[a,b][a.st.game.turn],action=turn.st.game.moves[0],payload={rev:0,match,action};
 assert.equal((await cmd(watch,'pick',payload)).ok,false);
 const r=await Promise.all([cmd(turn,'pick',payload),cmd(turn,'pick',payload)]);
 assert.equal(r.filter(v=>v.ok).length,1);await wait(()=>watch.st.game.rev===1);
 const frame=once(watch,'dewan:frame');watch.emit('dewan:history',match,0);
 const [snap]=await frame;assert.ok(snap.replay&&snap.players.every(p=>!p.hand)&&!snap.moves.length);
 let leaked=0;watch.on('dewan:voice',()=>leaked++);watch.on('dewan:wave',()=>leaked++);
 const wave=once(b,'dewan:wave'),voice=once(b,'dewan:voice');
 a.emit('dewan:wave',match);assert.equal((await wave)[1],people[0].pid);
 a.emit('dewan:voice',match,Buffer.alloc(640,1));const audio=await voice;
 assert.equal(audio[1],people[0].pid);assert.equal(audio[2].length,640);
 const hand=b.st.game.players[1].hand;
 b.disconnect();await delay(45);
 const c=peer();assert.equal((await cmd(c,'join',{code,...people[1],secret:'invalidkey'})).ok,false);
 await ok(c,'join',{code,...people[1],avatar:'fox'});await wait(()=>c.st?.game?.match);
 assert.equal(c.st.players.find(p=>p.pid===people[1].pid).avatar,'owl');
 assert.deepEqual(c.st.game.players[1].hand,hand);assert.equal(leaked,0);
 await ok(a,'toRoom');await wait(()=>!a.st.game);
});
