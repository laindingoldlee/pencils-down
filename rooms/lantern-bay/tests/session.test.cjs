'use strict';
const {test} = require('node:test');
const assert = require('node:assert/strict');
const {once} = require('node:events');
const {setTimeout:delay} = require('node:timers/promises');
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const http = require('node:http');
const {WebSocket} = require('ws');
const attach = require('../tabletop/server.cjs');
const harbor = require('../tabletop/harbor.cjs');
const flow = require('../tabletop/flow.cjs');
const {project,filterBoard} = require('../tabletop/visibility.cjs');

async function start(t,config={},game=harbor) {
  const server=http.createServer();
  const relay=attach(server,game,config);
  server.listen(0,'127.0.0.1');
  await once(server,'listening');
  const url='ws://127.0.0.1:'+server.address().port+'/lantern/table/v1';
  const stop=()=>{relay.stop();server.close();};
  t.after(stop);
  async function connect(name,opts={}) {
    const ws=new WebSocket(url);
    const log=[];
    ws.on('message',(raw,binary)=>log.push(binary ? raw : JSON.parse(raw.toString())));
    await once(ws,'open');
    const send=msg=>ws.send(JSON.stringify(msg));
    send({op:opts.code?'join':'create',name,game:game.id,avatar:0,seats:2,...opts});
    async function next(op='table',check=()=>true) {
      for(let i=0;i<300;i++) {
        const j=log.findIndex(m=>(op==='binary'?Buffer.isBuffer(m):m.op===op) && check(m));
        if(j>=0) {
          const msg=log.splice(j,1)[0];
          if (op==='table') for(let k=j-1;k>=0;k--) if(log[k].op===op) log.splice(k,1);
          return msg;
        }
        await delay(5);
      }
      assert.fail('Missing '+op+' for '+name+' received '+log.map(m=>m.op+':'+(m.message||m.revision)).join(','));
    }
    async function close(){const done=once(ws,'close');ws.close();await done;}
    return {ws,next,send,close,log};
  }
  return {connect,stop};
}
function saveDir(t) {
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),'lantern-save-'));
  t.after(()=>fs.rmSync(dir,{recursive:true,force:true}));
  return dir;
}
const sail=(ship,to,revision)=>({op:'act',revision,move:{kind:'sail',ship,to}});

test('private, facedown, conditional, temporary, team and anonymous components use explicit fields',()=>{
  const item={kind:'card',seat:0,zone:'hand',title:'Secret',value:42,privateDeck:'hidden',cue:'draw'};
  const vis=['public','private','faceDown','team','conditional','temporary','hiddenIdentity','bad'];
  const items=vis.map((visibility,i)=>({...item,id:String(i),visibility,visibleTo:[2],visibleUntil:22}));
  const ctx={teams:[0,1,0],now:20};
  const check=(i,expected,c=ctx)=>{
    const filtered=project(items,i,c);
    assert.deepEqual(filtered.map(x=>x.id).join(''),expected);
    assert.ok(filtered.every(x=>!('privateDeck' in x)));
    assert.deepEqual(filtered.find(x=>x.id==='2'),{id:'2',zone:'hand',kind:'card',seat:0,back:true});
    assert.equal(filtered.find(x=>x.id==='6').seat,-1);
    assert.equal(filtered.find(x=>x.id==='6').zone,'center');
  };
  check(0,'01236'); check(1,'026'); check(-1,'026');
  check(2,'023456'); check(2,'02346',{...ctx,now:22});
  const actions=[{component:'1',move:{kind:'reveal'}}];
  assert.deepEqual(filterBoard({components:items,componentActions:actions},1,ctx).componentActions,[]);
  assert.equal(filterBoard({components:items,componentActions:actions},-1,ctx).componentActions,undefined);
});

test('private cargo, spectators, filtered replay and safe undo survive a seat reclaim',async t=>{
  const {connect}=await start(t);
  const h=await connect('Host',{options:{spectators:true,expansions:['cargo']}});
  const {code,token}=await h.next('room');
  assert.match(token,/^[\w-]{43}$/);
  const g=await connect('Guest',{code});
  const guest=await g.next('room');
  assert.notEqual(guest.token,token);
  const watch=await connect('Watch',{code,spectate:true});
  const viewer=await watch.next('room');
  assert.equal(viewer.seat,-1);
  assert.equal(viewer.spectate,true);
  assert.ok(!viewer.token);
  for(const p of [h,g,watch]) await p.next('table',x=>x.revision===2);
  const claim=await connect('Dup',{code,token});
  await claim.next('error');
  watch.send(sail(0,0,2));
  await watch.next('denied');
  g.send({op:'act',revision:2,move:{kind:'draw',seat:0}});
  const drawn=await g.next('table');
  const card=drawn.board.components.find(x=>x.id==='cargo-1');
  assert.equal(card.back,false);
  assert.ok(card.title && card.value);
  assert.equal(drawn.session.canUndo,false);
  function secret(message) {
    assert.equal(message.board.components.find(x=>x.id==='cargo-1').back,true);
    assert.ok(!JSON.stringify(message).includes(card.title));
  }
  secret(await h.next('table'));
  secret(await watch.next('table'));
  g.send({op:'undo',revision:3});
  await g.next('denied');
  watch.send({op:'replay',index:drawn.session.history});
  secret(await watch.next('replay'));
  await g.close();
  await h.next('table',x=>x.avatars[1]===-1);
  for(const patch of [{},{token:'fake'}]) await (await connect('Stranger',{code,...patch})).next('error');
  const again=await connect('Guest',{code,token:guest.token});
  assert.equal((await again.next('room')).seat,1);
  const current=await again.next('table');
  assert.equal(current.board.components.find(x=>x.id==='cargo-1').title,card.title);
  again.send({op:'act',revision:current.revision,move:{kind:'reveal'}});
  const reveal=await watch.next('table',x=>x.cue==='act');
  assert.equal(reveal.board.components.find(x=>x.id==='cargo-1').title,card.title);
  assert.ok(reveal.board.scores[1]>0);
  h.ws.send(Buffer.alloc(164));
  await delay(40);
  assert.equal(watch.log.some(Buffer.isBuffer),false);
});

test('durable host checkpoint, turn arbitration, restart, no credential leaks, fallback',async t=>{
  const save=saveDir(t);
  const options={mode:'sequential',first:0};
  const first=await start(t,{saveDir:save});
  const h=await first.connect('Host',{options});
  const {code,token}=await h.next('room');
  const g=await first.connect('Guest',{code});
  const {token:guestToken}=await g.next('room');
  const before=await h.next('table',m=>m.revision===2);
  assert.equal(before.session.turn,0);
  assert.equal(before.session.persistent,true);
  g.send(sail(1,0,2));
  await g.next('denied');
  g.send({op:'save'});
  await g.next('denied');
  h.send({op:'save'});
  await h.next('notice');
  const checkpoint=await h.next('table');
  h.send(sail(0,0,checkpoint.revision));
  const moved=await h.next('table');
  assert.equal(moved.session.turn,1);
  assert.equal(moved.session.canUndo,true);
  h.send({op:'undo',revision:moved.revision});
  const undo=await h.next('table');
  assert.deepEqual(undo.board.berths,before.board.berths);
  h.send(sail(0,0,undo.revision));
  const again=await h.next('table');
  const dir=path.join(save,'harbor',code);
  for(const file of fs.readdirSync(dir)) {
    const text=fs.readFileSync(path.join(dir,file),'utf8');
    assert.ok(!text.includes(token) && !text.includes(guestToken));
  }
  first.stop();
  const second=await start(t,{saveDir:save});
  for(const patch of [{},{token:'forged'},{spectate:true}]) {
    await (await second.connect('Intruder',{code,...patch})).next('error');
  }
  const restored=await second.connect('Host',{code,token});
  const current=await restored.next('table');
  assert.deepEqual(current.board.berths,again.board.berths);
  assert.ok(current.revision>again.revision);
  restored.send({op:'replay',index:again.session.history});
  const past=await restored.next('replay');
  assert.deepEqual(past.board.berths,again.board.berths);
  restored.send({op:'load'});
  assert.deepEqual((await restored.next('table')).board.berths,before.board.berths);
  await restored.close();
  second.stop();
  fs.writeFileSync(path.join(dir,'current.json'),'{');
  const third=await start(t,{saveDir:save});
  const backup=await third.connect('Host',{code,token});
  assert.match((await backup.next('notice')).message,/previous save/);
  assert.deepEqual((await backup.next('table')).board.berths,before.board.berths);
});

test('team-only speech, replacement by bot, reclaim and manual stand-in',async t=>{
  let now=10000;
  const {connect}=await start(t,{now:()=>now});
  const h=await connect('Host',{seats:3,options:{teams:2,disconnect:'bot'}});
  const {code}=await h.next('room');
  const opponent=await connect('Other',{code});
  const ally=await connect('Ally',{code});
  const {token}=await ally.next('room');
  const current=await h.next('table',m=>m.revision===3);
  assert.deepEqual(current.session.teams,[0,1,0]);
  h.send({op:'channel',team:true});
  assert.equal((await h.next('notice')).team,true);
  h.ws.send(Buffer.alloc(164));
  await ally.next('binary');
  assert.equal(opponent.log.some(Buffer.isBuffer),false);
  await ally.close();
  assert.deepEqual((await h.next('table')).session.bots,[2]);
  now+=3000;
  const bot=await h.next('table',m=>m.cue==='act');
  assert.equal(bot.actor,2);
  const again=await connect('Returned',{code,token});
  assert.equal((await again.next('room')).seat,2);
  assert.deepEqual((await h.next('table')).session.bots,[]);
  h.send({op:'bot',seat:2,enabled:true});
  await h.next('denied');
  await again.close();
  await h.next('table');
  h.send({op:'bot',seat:2,enabled:false});
  assert.equal((await h.next('table')).avatars[2],-1);
  assert.equal((await (await connect('New',{code})).next('room')).seat,2);
  await (await connect('Old',{code,token})).next('error');
});

test('simultaneous round accepts separate moves once, rejects stale actions and enforces host policy',async t=>{
  const {connect}=await start(t);
  for (const bad of [{clock:'broken'},{first:2},{teams:3},{bots:2},{expansions:['forged']},{unknown:true}]) {
    await (await connect('Bad',{options:bad})).next('error');
  }
  const h=await connect('Host',{options:{mode:'simultaneous',houseRules:['short'],late:'closed'}});
  const {code}=await h.next('room');
  const g=await connect('Guest',{code});
  await h.next('table',m=>m.revision===2);
  h.send(sail(0,8,2));
  await h.next('denied');
  h.send(sail(0,0,2));
  const moved=await h.next('table');
  assert.deepEqual(moved.session.active,[1]);
  h.send(sail(0,1,3));
  await h.next('denied');
  g.send(sail(1,10,2));
  assert.equal((await h.next('table')).session.round,2);
  h.send(sail(0,1,2));
  await h.next('denied');
  await g.close();
  await h.next('table');
  await (await connect('New',{code})).next('error');
});

test('all clocks, pause, counterclockwise turns, team victory and randomized order',()=>{
  function room(opts) {
    const options=flow.options(harbor,3,{first:0,mode:'sequential',seconds:5,order:'counterclockwise',...opts});
    return {table:flow.create(harbor,3,options),seats:[{}, {}, {}],stamp:1000};
  }
  const turn=room({clock:'turn'});
  turn.table.paused=true;
  assert.equal(flow.advance(turn,7000),false);
  turn.table.paused=false;
  assert.equal(flow.advance(turn,12000),true);
  assert.deepEqual(flow.active(turn),[2]);
  const round=room({clock:'round'});
  assert.equal(flow.advance(round,6000),true);
  assert.equal(round.table.play.round,2);
  const chess=room({clock:'chess'});
  flow.advance(chess,3000);
  assert.equal(flow.summary(chess,0,true).remaining,3);
  flow.advance(chess,6000);
  assert.deepEqual(chess.table.play.expired,[0]);
  assert.deepEqual(flow.active(chess),[2]);
  const group=room({teams:2,victory:'points',target:3,expansions:['tide']});
  assert.ok(flow.apply(group,harbor,0,sail(0,1).move));
  assert.ok(flow.apply(group,harbor,2,sail(2,0).move));
  assert.equal(group.table.play.winner,0);
  assert.deepEqual(flow.active(group),[]);
  for(let i=0;i<100;i++) assert.equal(new Set(room({first:-1,order:'random'}).table.order).size,3);
});

test('temporary faces expire while idle and are absent from spectator replay at every revision',async t=>{
  let now=10000;
  const temporary={id:'offer',kind:'card',seat:-1,zone:'center',value:7,title:'Moon cargo',
    visibility:'temporary',visibleUntil:10200,showBack:true};
  const project=(board,ctx)=>({...harbor.publicView(board,ctx),components:[temporary]});
  const game={...harbor,view:(board,seat,ctx)=>project(board,ctx),publicView:project};
  const {connect}=await start(t,{now:()=>now},game);
  const h=await connect('Host',{options:{spectators:true}});
  const {code}=await h.next('room');
  const w=await connect('Watch',{code,spectate:true});
  const live=await h.next('table');
  assert.equal(live.board.components[0].title,'Moon cargo');
  assert.equal((await w.next('table')).board.components[0].title,'Moon cargo');
  w.send({op:'replay',index:live.session.history});
  const history=await w.next('replay');
  assert.equal(history.board.components[0].back,true);
  assert.ok(!JSON.stringify(history).includes('Moon cargo'));
  now=10201;
  for(const client of [h,w]) {
    const expired=await client.next('table');
    assert.equal(expired.revision,live.revision+1);
    assert.equal(expired.cue,'expiry');
    assert.ok(!JSON.stringify(expired).includes('Moon cargo'));
    assert.equal(expired.board.components[0].back,true);
  }
  const newcomer=await connect('After',{code,spectate:true});
  assert.ok(!JSON.stringify(await newcomer.next('table')).includes('Moon cargo'));
  newcomer.send({op:'replay',index:live.session.history});
  assert.ok(!JSON.stringify(await newcomer.next('replay')).includes('Moon cargo'));
});

test('checkpoint cannot rewind a private draw after the last player leaves and restarts',async t=>{
  const dir=saveDir(t);
  const a=await start(t,{saveDir:dir});
  const h=await a.connect('Host',{options:{expansions:['cargo'],undo:'safe'}});
  const {code,token}=await h.next('room');
  await h.next('table');
  h.send({op:'save'});
  const saved=await h.next('table');
  h.send({op:'act',revision:saved.revision,move:{kind:'draw'}});
  const held=(await h.next('table')).board.components.find(x=>x.zone==='hand');
  await h.close();
  a.stop();
  const b=await start(t,{saveDir:dir});
  const again=await b.connect('Host',{code,token});
  const current=await again.next('table');
  assert.deepEqual(current.board.components.find(x=>x.zone==='hand'),held);
  again.send({op:'load'});
  assert.match((await again.next('denied')).message,/revealed/);
  again.send({op:'undo',revision:current.revision});
  await again.next('denied');
});
