'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {once}=require('node:events');
const {io:connect}=require('socket.io-client');
const engine=require('../engine');
const {server,io}=require('../../../server');
const table=require('../../../rooms/lantern-bay/bay/games/abraca-3d/table.json');

test('the table profile, online seats and spoken directions follow the same rotation',async()=>{
  const {azimuth}=await import('../public/sound.mjs');
  assert.equal(table.minSeats,engine.minPlayers);
  assert.equal(table.defaultSeats,3);
  for(let n=1;n<=6;n++){
    assert.equal(!engine.canStart({},n),n>=2&&n<=5);
    if(n<2||n>5)continue;
    const order=Array.from({length:n},(_,i)=>'mage'+i);
    for(let i=0;i<n;i++){
      const ids=order.slice(i).concat(order.slice(0,i));
      assert.equal(azimuth(ids,ids[0]),0);
      assert.ok(azimuth(ids,ids[1])<=0);
      assert.ok(Math.abs(azimuth(ids,ids[1])+azimuth(ids,ids.at(-1)))<.0001);
      assert.ok(Math.abs(azimuth(ids,ids[1],Math.PI)+azimuth(ids,ids[1]))<.0001);
    }
  }
});

test('only a host-enabled observer can read public play and no observer sees a private stone',()=>{
  const ctx={onlineIds:()=>['a','b'],isHost:k=>k==='a',broadcast(){}};
  const game=engine.start(ctx);
  assert.deepEqual(engine.view(game,'observer'),{id:'abraca',waiting:true,seats:[]});
  game.spectators=true;
  game.seats[0].hand=[4,3,6];game.owl=[8,3,6,2];
  assert.ok(engine.pick(game,'a',{kind:'cast',n:4,rev:0}).ok);
  assert.ok(engine.pick(game,'a',{kind:'owl',n:0,rev:1}).ok);
  const v=engine.view(game,'observer');
  assert.deepEqual(v,engine.publicView(game));
  assert.equal(v.spectator,true);
  assert.ok(v.seats.every(s=>![...s.hand,...s.secrets].some(Boolean)));
  assert.deepEqual(v.history.at(-1),{pid:'a',owl:0});
  assert.deepEqual(engine.view(game,'a').seats[0].secrets,[8]);
  assert.equal(engine.pick(game,'observer',{kind:'cast',n:8,rev:2}).ok,false);
  assert.equal(engine.pick(game,'a',{kind:'cast',n:8,rev:2,match:'stale'}).ok,false);
  engine.stop(game);
});

test('duplicate lobby avatars, rejoin, simultaneous casts, wave and private synthetic audio', {timeout:15000},async t=>{
  server.listen(0,'127.0.0.1');await once(server,'listening');
  const sockets=[];
  t.after(async()=>{for(const p of sockets)p.close();await new Promise(done=>io.close(done));});
  // Observe the real relay on loopback. The server listener is registered
  // before this test listener, so its synchronous checks run first.
  const peer=p=>io.sockets.sockets.get(p.id);
  async function send(p,event,...args){
    const received=once(peer(p),event);
    p.emit(event,...args);
    await received;
  }
  // A reliable marker follows any forwarded frames on this same connection.
  // It lets negative assertions wait for delivery without changing the relay.
  async function flushed(p){
    const delivered=once(p,'test:flushed');
    peer(p).emit('test:flushed');
    await delivered;
  }
  async function open(n,code,secret='spelltokenu'+n){
    const p=connect('http://127.0.0.1:'+server.address().port,{reconnection:false,transports:['websocket']});
    sockets.push(p);
    p.on('state',s=>p.st=s);
    p.frames=[];p.waves=[];
    p.on('abVoice',(...data)=>p.frames.push(data));
    p.on('abWave',(...data)=>p.waves.push(data));
    await once(p,'connect');
    p.request=(event,v={})=>p.timeout(2400).emitWithAck(event,v);
    p.act=async(event,v)=>{const r=await p.request(event,v);assert.ok(r.ok,r.error||event);return r;};
    const reply=await p.request(code?'join':'create',{code,secret,pid:'sorcerer'+n,name:'Wizard '+n,avatar:'owl'});
    if(secret==='nottherightkey'){assert.ok(!reply.ok);p.close();return;}
    assert.ok(reply.ok,reply.error);
    if(!p.st)await once(p,'state');
    return p;
  }
  const host=await open(0),code=host.st.code,guest=await open(1,code);
  await host.act('select',{game:'abraca'});
  assert.equal((await guest.request('settings',{game:'abraca',patch:{spectators:true}})).ok,false);
  await host.act('settings',{game:'abraca',patch:{spectators:true}});
  await host.act('start');
  const observer=await open(2,code);
  const match=host.st.game.match;
  assert.equal(observer.st.game.spectator,true);
  assert.equal(host.st.game.seats.length,2);
  assert.ok(guest.st.players.every(p=>p.avatar==='owl'));
  assert.deepEqual(host.st.game.seats[0].hand,[0,0,0,0,0]);
  const n=guest.st.game.seats[0].hand[0];
  const move={kind:'cast',match,n,rev:0};
  const replies=await Promise.all([host.request('pick',move),host.request('pick',move),guest.request('pick',move)]);
  assert.equal(replies.filter(r=>r.ok).length,1);
  assert.equal(host.st.game.rev,1);
  await Promise.all([host,guest,observer].map(p=>send(p,'abListen',match)));
  const frame=Buffer.alloc(640,8);
  const wave=once(guest,'abWave');
  host.emit('abWave',match,'sorcerer2');
  await wave; // Volatile voice frames intentionally drop under backpressure.
  await send(observer,'abVoice',match,frame);
  host.emit('abVoice',match,Buffer.alloc(16));
  host.emit('abVoice','old',frame);
  await send(host,'abVoice',match,frame);
  await Promise.all([host,guest,observer].map(flushed));
  assert.deepEqual(guest.waves,[[match,'sorcerer0']]);
  assert.deepEqual(guest.frames,[[match,'sorcerer0',frame]]);
  assert.equal(observer.frames.length+observer.waves.length+host.frames.length,0);
  await send(guest,'abListen',null);
  await send(host,'abVoice',match,frame);
  await flushed(guest);
  assert.equal(guest.frames.length,1);
  const disconnected=once(peer(guest),'disconnect');
  guest.close();await disconnected;
  await open(1,code,'nottherightkey');
  const back=await open(1,code);
  assert.equal(back.st.game.rev,1);
  assert.equal(back.st.game.seats[1].hand.some(Boolean),false);
  assert.equal(back.st.players.find(p=>p.pid==='sorcerer1').avatar,'owl');
  await send(back,'abListen',match);
  await host.act('toRoom');
  await send(host,'abVoice',match,frame);
  await flushed(back);
  assert.equal(back.frames.length,0);
});
