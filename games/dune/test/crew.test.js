'use strict';

const {test} = require('node:test');
const assert = require('node:assert/strict');
const {EventEmitter} = require('node:events');
const {readFileSync} = require('node:fs');
const {runInNewContext} = require('node:vm');
const attach = require('../crew.cjs');

function fixture() {
  const game = {id:'dune',match:'table',revoked:[],players:[
    {pid:'fern',seat:1},{pid:'pip',seat:2},{pid:'bot',seat:3},{pid:'waiting',seat:null}
  ]};
  const room = {code:'FOLD',selected:'dune',game,players:new Map()};
  const io = {sockets:{sockets:new Map()}};
  const all = {};
  for (const pid of ['fern','pip','bot','waiting','watching']) {
    const me = {pid,bot:pid==='bot',sockets:[pid]};
    const events = new EventEmitter(), received = [];
    const socket = {on:events.on.bind(events), data:{code:room.code,pid},
      emit:(...args)=>received.push(args)};
    socket.volatile = socket;
    room.players.set(pid,me);
    io.sockets.sockets.set(pid,socket);
    attach(socket,()=>({room,me}),io);
    all[pid] = {send:events.emit.bind(events),received,socket};
    events.emit('dune:crew','table',true);
  }
  return {room,game,...all};
}

test('voice is match-bound, private to occupied human seats, and has no sender echo',()=>{
  const {room,game,fern,pip,waiting,bot,watching} = fixture(), frame = Buffer.alloc(640);
  for (const guest of [waiting,bot,watching]) guest.send('dune:voice','table',frame);
  fern.send('dune:voice','table',frame,'a different player');
  assert.deepEqual(pip.received,[['dune:voice','table','fern',frame]]);
  for (const other of [waiting,bot,watching,fern]) assert.equal(other.received.length,0);
  fern.send('dune:voice','table',Buffer.alloc(641));
  fern.send('dune:voice','wrong',frame);
  room.selected = 'another';
  fern.send('dune:voice','table',frame);
  room.selected = 'dune';
  game.revoked.push('pip');
  fern.send('dune:voice','table',frame);
  pip.send('dune:voice','table',frame);
  assert.equal(pip.received.length,1);
  assert.equal(fern.received.length,0);
});

test('waves are rate limited and leaving or switching rooms stops delivery',()=>{
  const {fern,pip,watching} = fixture(), frame = Buffer.alloc(640);
  fern.send('dune:wave','table');
  fern.send('dune:wave','table');
  assert.deepEqual(pip.received,[['dune:wave','table','fern']]);
  assert.deepEqual(watching.received,[]);
  pip.send('dune:crew','table',false);
  fern.send('dune:voice','table',frame);
  pip.send('dune:crew','table',true);
  pip.socket.data.code='ELSE';
  fern.send('dune:voice','table',frame);
  assert.equal(pip.received.length,1);
});

test('capture converts ordinary device rates into fifty 20 ms blocks per second',()=>{
  const source = readFileSync(require.resolve('../public/crew-input.js'),'utf8');
  for (const sampleRate of [44100,48000]) {
    let Input;
    runInNewContext(source,{sampleRate,AudioWorkletProcessor:class {},
      registerProcessor:(name,ctor)=>{Input=ctor;}});
    const input = new Input(), frames=[];
    input.port={postMessage:b=>frames.push(b)};
    const tone = Float32Array.from({length:sampleRate},(_,i)=>.25*Math.sin(i*.11));
    for (let i=0;i<sampleRate;i+=128) input.process([[tone.subarray(i,i+128)]]);
    assert.equal(frames.length,50);
    assert(frames.every(b=>b.byteLength===640 && new Int16Array(b).some(x=>x>100)));
  }
});
