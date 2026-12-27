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
const attach = require('../../../rooms/lantern-bay/tabletop/server.cjs');
const dewan = require('../../../rooms/lantern-bay/tabletop/games/dewan/rules.cjs');
const flow = require('../../../rooms/lantern-bay/tabletop/flow.cjs');

async function start(t,config={},game=dewan) {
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
test('Recover a four-seat native table from disk with the original private hands',async t=>{
 const save=saveDir(t),startTable=()=>start(t,{saveDir:save});
 const a=await startTable();
 const host=await a.connect('Host',{seats:4,options:{spectators:true,expansions:['teams']}});
 const {code,token}=await host.next('room');
 const peers=[host],tokens=[token];
 for(let i=1;i<4;i++){
  const p=await a.connect('Guest '+i,{code,avatar:i%3});
  const seat=await p.next('room');assert.equal(seat.seat,i);
  peers.push(p);tokens.push(seat.token);
 }
 const w=await a.connect('Watch',{code,spectate:true});await w.next('room');
 const before=await Promise.all(peers.map(p=>p.next('table',x=>x.revision===4)));
 const seat=before[0].board.turn;
 for(let i=0;i<4;i++){
  const b=before[i].board;
  assert.equal(b.players.filter(p=>p.hand).length,1);
  assert.equal(!!b.moves.length,i===seat);
 }
 const active=before[seat].board;
 peers[seat].send({op:'act',revision:4,move:active.moves[0]});
 const after=await w.next('table',x=>x.cue==='act');
 assert.ok(after.board.players.every(p=>!p.hand));assert.equal(after.board.players[seat].stories.length,1);
 await Promise.all([...peers,w].map(p=>p.close()));
 a.stop();
 const b=await startTable();
 for(let i=0;i<4;i++){
  const p=await b.connect('Returned '+i,{code,token:tokens[i],avatar:i%3});
  const seatInfo=await p.next('room');assert.equal(seatInfo.seat,i);
  const frame=await p.next('table');assert.equal(frame.board.rev,1);
  assert.deepEqual(frame.board.players[i].hand,before[i].board.players[i].hand);
  assert.equal(frame.board.players.filter(p=>p.hand).length,1);
 }
});
