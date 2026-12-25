'use strict';
// Prove that the server sends different rack projections over real sockets.
const {test} = require('node:test');
const {once} = require('node:events');
const {setTimeout:pause} = require('node:timers/promises');
const assert = require('node:assert/strict');
const {io:connect} = require('socket.io-client');
const {server,io} = require('../../../server');

test('three network players finish, replay and leave a private room', {timeout:30000}, async t=>{
  server.listen(0,'127.0.0.1');
  await once(server,'listening');
  const origin='http://127.0.0.1:'+server.address().port;
  const players=[];
  t.after(async()=>{
    for(const p of players)p.close();
    await new Promise(resolve=>io.close(resolve));
  });
  for(let i=0;i<3;i++){
    const p=connect(origin,{transports:['websocket'],reconnection:false});
    players.push(p);
    p.pid='wizard000'+i;
    p.on('state',st=>p.st=st);
    p.move=async(event,data={})=>{
      const result=await p.timeout(2500).emitWithAck(event,data);
      assert.ok(result.ok,result.error||event);
      return result;
    };
    await once(p,'connect');
  }
  const host=players[0];
  const identity=p=>({pid:p.pid,name:p.pid,secret:p.pid+'secret'});
  const {code}=await host.move('create',identity(host));
  for(const p of players.slice(1))await p.move('join',{...identity(p),code});
  await host.move('select',{game:'abraca'});
  await host.move('start');
  const sync=async check=>{
    for(let i=0;i<300;i++){
      if(players.every(p=>check(p.st?.game)))return;
      await pause(5);
    }
    assert.fail('room failed to synchronize');
  };
  let rev=0;
  for(;rev<600;rev++){
    await sync(g=>g?.rev===rev);
    const g=host.st.game;
    for(const p of players){
      const v=p.st.game;
      assert.equal(v.seats.find(s=>s.pid===p.pid).hand.some(Boolean),false);
      assert.ok(v.seats.filter(s=>s.pid!==p.pid).every(s=>s.hand.every(Boolean)&&s.secrets.every(n=>!n)));
    }
    if(g.phase==='over')break;
    if(g.phase==='round'){await host.move('pick',{kind:'next',rev});continue;}
    const actor=players.find(p=>p.pid===g.turn);
    // Only the test harness combines seats' views to trigger a predictable chain.
    const hand=players.find(p=>p!==actor).st.game.seats.find(s=>s.pid===actor.pid).hand;
    const n=Math.min(...hand);
    await actor.move('pick',g.phase==='owl'?{kind:'owl',rev,n:g.owl.indexOf(true)}:{kind:'cast',rev,n});
  }
  assert.ok(rev<600&&host.st.game.winners.length>0);
  await host.move('again');await sync(g=>g?.rev===0&&g.round===1);
  await host.move('toRoom');await sync(g=>!g);
});
