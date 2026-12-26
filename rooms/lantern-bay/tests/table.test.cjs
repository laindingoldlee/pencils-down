'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { once } = require('node:events');
const { WebSocket } = require('ws');
const attach = require('../tabletop/server.cjs');
const harbor = require('../tabletop/harbor.cjs');

test('four seats share positions, avatar choice, gestures and voice with filtered views', {timeout: 12000}, async t => {
  const server = require('node:http').createServer();
  const relay = attach(server,{...harbor,view(s,i){return {...harbor.view(s), onlyFor:i};}});
  const sockets = [];
  t.after(() => {
    for (const socket of sockets) socket.terminate();
    relay.stop();
    server.close();
  });
  server.listen(0,'127.0.0.1');
  await once(server,'listening');
  const url = 'ws://127.0.0.1:'+server.address().port+'/lantern/table/v1';
  async function open(name, code, avatar=0) {
    const ws = new WebSocket(url);
    sockets.push(ws);
    const log = [];
    ws.on('message',(raw,binary) => log.push(binary ? raw : JSON.parse(raw.toString())));
    await once(ws,'open');
    const send = msg => ws.send(JSON.stringify(msg));
    async function next(op) {
      for (let i=0; i<200; i++) {
        const n = log.findIndex(m => m.op === op);
        if (n>=0) return log.splice(n,1)[0];
        await new Promise(resolve => setTimeout(resolve,5));
      }
      assert.fail('Missing '+op+' for '+name);
    }
    send({op:code?'join':'create',game:harbor.id,avatar,name,code});
    return {ws,log,send,next};
  }
  const host = await open('A');
  const code = (await host.next('room')).code;
  const other = await open('Alone');
  await other.next('room');
  await other.next('table');
  assert.equal((await (await open('Bad',code,42)).next('error')).op,'error');
  const peers = [host,await open('B',code,1),await open('C',code,2),await open('D',code)];
  for (const [seat,p] of peers.entries()) {
    let msg;
    do { msg=await p.next('table'); } while (msg.revision<4);
    assert.equal(msg.board.onlyFor,seat);
    assert.deepEqual(msg.avatars,[0,1,2,0]);
  }
  assert.equal((await (await open('E',code)).next('error')).op,'error');
  const sail = (ship,to,revision=4) => ({op:'act',revision,move:{kind:'sail',ship,to}});
  for (const msg of [sail(1,0),sail(0,7),sail(0,-2),sail(0,1.2),sail(0,2,1),null]) {
    host.send(msg);
    await host.next('denied');
  }
  peers[1].send(sail(1,5));
  peers[2].send(sail(2,5));
  const updates = await Promise.all(peers.map(p=>p.next('table')));
  const winner = updates[0].actor;
  assert.ok(winner===1 || winner===2);
  for (const u of updates) {
    assert.equal(u.revision,5);
    assert.equal(u.board.berths[winner],5);
    assert.equal(new Set(u.board.berths).size,4);
  }
  await peers[3-winner].next('denied');
  peers[3].send({op:'avatar',seat:0,avatar:2});
  assert.deepEqual((await host.next('table')).avatars,[0,1,2,2]);
  peers[3].send({op:'wave',actor:0});
  assert.equal((await host.next('wave')).actor,3);
  const frame = Buffer.alloc(164);
  frame[0]=33;
  peers[2].ws.send(frame);
  assert.equal((await host.next(undefined))[0],2);
  assert.deepEqual(other.log,[]);
  peers[1].ws.close();
  await once(peers[1].ws,'close');
  assert.equal((await host.next('table')).avatars[1],-1);
  const rejoin = await open('New',code);
  assert.equal((await rejoin.next('room')).seat,1);
  const snapshot = await rejoin.next('table');
  assert.equal(snapshot.cue,'');
  assert.deepEqual(snapshot.board.berths,updates[0].board.berths);
});

test('per-game limits, default and host size, plus immutable capacity', {timeout:10000}, async t=>{
  const server = require('node:http').createServer();
  for(const [minSeats,maxSeats,defaultSeats] of [[0,5,2],[1,21,2],[4,3,4],[3,8,9],[3,8,3.5]]) {
    assert.throws(()=>attach(server,{...harbor,settings:{minSeats,maxSeats,defaultSeats}}), RangeError);
  }
  let relay;
  const sockets = [];
  t.after(()=>{for(const ws of sockets) ws.terminate(); relay?.stop(); server.close();});
  server.listen(0,'127.0.0.1');
  await once(server,'listening');
  async function hello(name,seats,code) {
    const ws = new WebSocket('ws://127.0.0.1:'+server.address().port+'/lantern/table/v1');
    sockets.push(ws);
    await once(ws,'open');
    const next=once(ws,'message');
    ws.send(JSON.stringify({op:code?'join':'create',code,game:'harbor',avatar:0,name,seats}));
    return JSON.parse((await next)[0]);
  }
  relay = attach(server,{...harbor,settings:{minSeats:3,maxSeats:8,defaultSeats:5}});
  assert.equal((await hello('Default')).names.length,5);
  for (const invalid of [2,9,3.5,'4',null]) assert.equal((await hello('Invalid',invalid)).op,'error');
  const host=await hello('Host',6);
  assert.equal(host.names.length,6);
  for (let i=1;i<6;i++) {
    const guest=await hello('Guest'+i,8,host.code);
    assert.equal(guest.seat,i);
    assert.equal(guest.names.length,6);
  }
  assert.equal((await hello('Extra',8,host.code)).message,'All seats are taken');
  relay.stop();
  relay = attach(server,{...harbor,settings:{minSeats:7,maxSeats:7,defaultSeats:7}});
  assert.equal((await hello('Fixed')).names.length,7);
  assert.equal((await hello('Resize',8)).op,'error');
});
