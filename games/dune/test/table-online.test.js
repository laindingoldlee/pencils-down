'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const {once} = require('node:events');
const {io:client} = require('socket.io-client');
const G = require('../engine');

const people = ['player01','player02','player03','player04'];
function table(n=4, options={}) {
  const members = new Set(people.slice(0,n));
  const online = new Set(members);
  const ctx = {
    playerIds:()=>[...members], onlineIds:()=>[...online],
    isHost:id=>id===people[0],broadcast(){}
  };
  return {g:G.start(ctx,{draft:'reverse',...options}),members,online};
}
const command = (g,move=0)=>({match:g.match,rev:g.rev,move});
function choose(g,kind,filter=()=>true) {
  const actor = g.turn;
  const option = G.view(g,actor).moves.find(m=>m.kind===kind && filter(m));
  assert(option,'Expected '+kind+' during '+g.phase);
  const move = command(g,option.move);
  assert(G.pick(g,actor,move).ok);
  assert.equal(g.rev,move.rev+1);
  return actor;
}
function publicOnly(view) {
  assert.deepEqual(view.moves,[]);
  assert.deepEqual(view.queue,[]);
  assert.equal(view.cover,false);
  for (const key of ['ctx','history','plots','samples','conflicts','deck','reactions','resume','spent'])
    assert(!Object.hasOwn(view,key),key+' must stay on the server');
  for (const p of view.players) {
    for (const key of ['hand','peek','deck','intrigue','aside','secret','returnIds','ilesaIndex','futurePrivateField'])
      assert(!Object.hasOwn(p,key),'unexpected '+key+' on '+p.pid);
  }
  if (view.cue) {
    assert.deepEqual(Object.keys(view.cue).sort(),['kind','pid','rev']);
    assert.equal(view.cue.rev,view.rev);
  }
}

test('watching is opt-in and even the acting player receives only public replay',()=>{
  assert.equal(G.cleanSettings({watch:'true'}).watch,false);
  const {g} = table(3);
  const visitor = G.view(g,'visitor');
  assert.equal(visitor.phase,'private');
  assert.deepEqual(visitor.players,g.players.map(({pid})=>({pid})));
  for (const key of ['turn','market','log','spaces','opts','cue']) assert(!Object.hasOwn(visitor,key));
  assert.equal(G.replay(g,'visitor',0),null);
  const first = G.replay(g,g.turn,0);
  assert(first.replay);
  publicOnly(first);
  assert.equal(G.pick(g,'visitor',command(g)).ok,false);
  assert.equal(g.rev,0);
  assert.equal(g.history.size,1);
  const previous=command(g);
  const actor=choose(g,'leader');
  assert.equal(G.pick(g,actor,previous).ok,false);
  assert.deepEqual(G.replay(g,actor,1).cue,{kind:'leader',pid:actor,rev:1});
  first.players[0].leader='changed';
  assert.equal(G.replay(g,actor,0).players[0].leader,null);
  G.stop(g);
  assert.equal(G.replay(g,actor,1),null);
});

test('Masterstroke, Hundro, Ilesa and Paul stay private through consecutive decisions',()=>{
  const {g}=table(4,{watch:true,variant:'epic'});
  for(const leader of ['paul','ilesa','hundro','baron']) choose(g,'leader',m=>m.leader===leader);
  const baron=choose(g,'secret');
  assert.equal(g.phase,'intel');
  const inspection=G.view(g,g.turn).moves.find(m=>m.key==='inspectPlot');
  assert(inspection?.label.startsWith('Keep '));
  const hundro=choose(g,'effect',m=>m.key==='inspectPlot');
  const ilesa=choose(g,'aside');
  assert.equal(g.phase,'agent');
  const paul=g.players.find(p=>p.leader==='paul').pid;
  const owned=id=>G.view(g,id).players.find(p=>p.pid===id);
  assert.equal(owned(baron).secret.length,2);
  assert.equal(owned(hundro).intrigue.length,2);
  assert(owned(ilesa).aside);
  assert(owned(paul).peek);
  assert.equal(owned(ilesa).hand.length,4);
  g.players[0].futurePrivateField='sensitive';
  const spectator=G.view(g,'visitor');
  publicOnly(spectator);
  assert.equal(spectator.players.find(p=>p.pid===ilesa).handSize,4);
  for (let i=0;i<=g.rev;i++) {
    const frame=G.replay(g,'visitor',i);
    publicOnly(frame);
    assert.deepEqual(frame,G.replay(g,baron,i));
    if (i>=5) assert.equal(frame.cue.kind,'decision');
    assert(!frame.log.some(entry=>entry.text===inspection.label));
  }
  for (const id of people) {
    const visible=G.view(g,id);
    assert.equal(visible.players.filter(p=>p.hand).length,1);
    assert.equal(visible.players.filter(p=>p.intrigue).length,1);
    assert(!visible.log.some(entry=>entry.text===inspection.label));
  }
});

test('temporary disconnect keeps the seat but a removed identity cannot reclaim it',()=>{
  const {g,members,online}=table(3,{draft:'random',watch:true,variant:'epic'});
  const victim=g.turn;
  const host=people.find(id=>id!==victim);
  g.ctx.isHost=id=>id===host;
  const request={...command(g),cover:true};
  assert(!G.pick(g,host,request).ok);
  online.delete(victim);G.playersChanged(g);
  assert(G.view(g,host).cover);
  assert(!G.pick(g,'visitor',request).ok);
  online.add(victim);G.playerJoined(g,victim);
  assert(G.view(g,victim).players.some(p=>p.pid===victim && p.intrigue));
  assert(!G.view(g,host).cover);
  members.delete(victim);G.playersChanged(g);
  members.add(victim);G.playerJoined(g,victim);
  assert.equal(G.view(g,victim).phase,'private');
  assert.equal(G.replay(g,victim,0),null);
  assert(!G.pick(g,victim,command(g)).ok);
  assert(G.pick(g,host,request).ok);
  assert.equal(g.cue.pid,victim);
  assert.equal(g.rev,1);
  publicOnly(G.replay(g,host,1));
});

test('a spectator promoted to host can cover one disconnected turn without receiving private choices',()=>{
  const {g,online,members}=table(3,{draft:'random',watch:true});
  const actor=g.turn;
  members.add('lateHost');
  online.add('lateHost');
  g.ctx.isHost=id=>id==='lateHost';
  const move={...command(g),cover:true};
  assert(!G.pick(g,'lateHost',move).ok);
  online.delete(actor);
  G.playersChanged(g);
  const view=G.view(g,'lateHost');
  assert.equal(view.cover,true);
  publicOnly({...view,cover:false});
  publicOnly(G.publicView(g));
  assert(!G.pick(g,'lateHost',command(g)).ok);
  assert(G.pick(g,'lateHost',move).ok);
  assert(!G.pick(g,'lateHost',move).ok);
  const frame=G.replay(g,'lateHost',1);
  publicOnly(frame);
  assert.equal(frame.cue.pid,actor);
});

test('a full match retains public outcomes and rejects previous-match actions',()=>{
  const {g}=table(3,{watch:true,ix:false,imm:false});
  for (const leader of ['paul','ilban','beast']) choose(g,'leader',m=>m.leader===leader);
  while(g.turn && g.rev<250) {
    const actor=g.turn;
    // Simple no-purchase game, reaching the end through ten conflicts.
    const list=G.view(g,actor).moves;
    const option=list.find(m=>m.kind==='reveal') || list.find(m=>m.kind==='done') || list[0];
    assert(option,'Decision required: '+g.phase);
    assert(G.pick(g,actor,command(g,option.move)).ok);
    const frame=G.replay(g,'visitor',g.rev);
    assert.equal(frame.cue.pid,actor);
    publicOnly(frame);
  }
  assert.equal(g.phase,'final');
  assert.deepEqual(G.replay(g,'visitor',g.rev).winners,G.result(g));
  const next=table(3).g;
  assert.notEqual(g.match,next.match);
  assert(!G.pick(next,next.turn,{...command(next),match:g.match}).ok);
  assert.equal(G.replay(next,next.turn,1),null);
});

test('live Dune routes and private sockets survive reconnect, leave and match replacement',
  {timeout:15000},async t=>{
  const {server,io}=require('../../../server');
  const sockets=[];
  t.after(async()=>{
    for(const s of sockets)s.close();
    await new Promise(done=>io.close(done));
  });
  server.listen(0,'127.0.0.1');
  await once(server,'listening');
  const url='http://127.0.0.1:'+server.address().port;
  const endpoint=url+'/games/dune/';
  for(const name of ['room.glb','pieces.glb','boards/boards.json',
    ...['base','ix','immortality','both'].map(k=>'boards/'+k+'.webp')]) {
    const r=await fetch(endpoint+name,{method:'HEAD',redirect:'manual'});
    assert.equal(r.status,200,name);
    assert(Number(r.headers.get('content-length'))>64);
  }
  for(const name of ['engine.js','crew.cjs','cards.json','front/missing.webp','printed.js']) {
    const r=await fetch(endpoint+name,{method:'HEAD',redirect:'manual'});
    assert.equal(r.status,404,name);
  }
  const connect=()=>{
    const s=client(url,{transports:['websocket'],reconnection:false});
    sockets.push(s);s.frames=[];s.audio=[];
    s.on('state',st=>{s.st=st;});
    s.on('dune:frame',frame=>s.frames.push(frame));
    s.on('dune:voice',(...args)=>s.audio.push(args));
    return s;
  };
  const send=(s,event,payload={})=>s.timeout(2500).emitWithAck(event,payload);
  const sync=async s=>{assert((await send(s,'profile')).ok);};
  const host=connect(), guest=connect(), visitor=connect(), other=connect();
  const info=(n,code)=>({name:'Player '+n,code,pid:people[n],secret:'testonly0'+n,avatar:'owl'});
  const {code}=await send(host,'create',{...info(0),prefs:{selected:'dune'}});
  assert(code);
  assert((await send(guest,'join',info(1,code))).ok);
  assert((await send(host,'settings',{game:'dune',patch:{draft:'random',watch:true,variant:'epic'}})).ok);
  assert((await send(host,'start')).ok);
  assert((await send(visitor,'join',info(2,code))).ok);
  await sync(visitor);
  const {match}=visitor.st.game;
  publicOnly(visitor.st.game);
  assert(!(await send(visitor,'pick',{match,rev:0,move:0,pid:visitor.st.game.turn})).ok);
  assert(!(await send(other,'join',{...info(1,code),secret:'anothersecret'})).ok);
  visitor.emit('dune:history',match,0);
  await sync(visitor);
  assert.equal(visitor.frames.length,1);
  publicOnly(visitor.frames[0]);
  assert.equal(host.frames.length,0);
  assert.equal(guest.frames.length,0);
  // An ordinary disconnect retains the credential. A new socket must restore
  // the same private hand without giving it to another member of the room.
  await sync(guest);
  const mine=s=>s.st.game.players.find(p=>p.pid===people[1]);
  const plots=mine(guest).intrigue;
  assert.equal(plots.length,1);
  guest.close();
  const restored=connect();
  assert((await send(restored,'join',{...info(1,code),avatar:'fox'})).ok);
  await sync(restored);
  assert.equal(restored.st.players.find(p=>p.pid===people[1]).avatar,'owl');
  assert.deepEqual(mine(restored).intrigue,plots);
  assert((await send(restored,'leave')).ok);
  // An explicit leave ends the claim. A new room participant using that same
  // visible pid may enter the lobby but must receive no seat privileges.
  assert((await send(other,'join',{...info(1,code),secret:'anothersecret'})).ok);
  await sync(other);
  assert.equal(other.st.game.phase,'private');
  assert(!mine(other).intrigue);
  assert(!(await send(other,'pick',{match,rev:0,move:0})).ok);
  other.emit('dune:history',match,0);
  other.emit('dune:crew',match,true);
  await sync(other);
  host.emit('dune:crew',match,true);
  host.emit('dune:voice',match,Buffer.alloc(640));
  await sync(host);await sync(other);
  assert.deepEqual(other.frames,[]);
  assert.deepEqual(other.audio,[]);
  assert((await send(host,'toRoom')).ok);
  assert((await send(host,'start')).ok);
  await sync(host);
  assert.notEqual(host.st.game.match,match);
  host.emit('dune:history',match,0);
  await sync(host);
  assert.deepEqual(host.frames,[]);
  assert(!(await send(host,'pick',{match,rev:0,move:0})).ok);
});
