'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { once } = require('node:events');
const { WebSocket } = require('ws');
const { Server } = require('socket.io');
const attach = require('./relay');
test('four seats, isolated rooms, valid frames, release on disconnect', { timeout: 9000 }, async t => {
  const server = require('node:http').createServer();
  const io = new Server(server);
  const relay = attach(server);
  const sockets = [];
  t.after(() => {
    for (const p of sockets) p.terminate();
    io.close();
  });
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  const url = 'ws://127.0.0.1:' + server.address().port + '/lantern/voice/v1';
  const blocked = new WebSocket(url, {origin:'https://unrelated.invalid'});
  const [err] = await once(blocked, 'error');
  assert.match(err.message, /403/);
  async function join(name, code, options = {}) {
    const ws = new WebSocket(url, options);
    sockets.push(ws);
    await once(ws, 'open');
    const res = once(ws, 'message');
    ws.send(JSON.stringify({ op: code ? 'join' : 'create', name, code }));
    const msg = JSON.parse((await res)[0].toString());
    return { ws, ...msg };
  }
  const owner = await join('Room host');
  assert.equal(owner.seat, 0);
  const other = await join('Other room', undefined, {origin:'https://pencils-down.onrender.com'});
  const guest = await join('小海', owner.code);
  assert.equal((await join('小海', owner.code)).op, 'error');
  assert.equal((await join('Ghost', 'NO SUCH ROOM')).op, 'error');
  const b = await join('B', owner.code);
  const c = await join('C', owner.code);
  assert.equal((await join('Too many', owner.code)).op, 'error');
  assert.deepEqual(c.names, ['Room host', '小海', 'B', 'C']);
  let wrong = 0;
  for (const p of [guest, other]) p.ws.on('message', (_, bin) => { if (bin) wrong++; });
  function binary(p) {
    return new Promise(resolve => p.ws.on('message', (data, bin) => { if (bin) resolve(data); }));
  }
  const got = Promise.all([owner,b,c].map(binary));
  const silence = Buffer.alloc(164);
  silence[0] = 99;
  guest.ws.send(silence);
  for (const f of await got) {
    assert.equal(f[0], 1);
    assert.deepEqual(f.subarray(1), silence.subarray(1));
  }
  const close = once(guest.ws,'close');
  guest.ws.send(Buffer.alloc(100));
  await close;
  const next = await join('New', owner.code);
  assert.equal(next.seat, 1);
  assert.equal(wrong, 0);
  assert.equal(relay.count(), 2);
  for (const p of sockets) p.close();
  for (let i = 0; i < 50 && relay.count(); i++) await new Promise(r => setTimeout(r, 20));
  assert.equal(relay.count(), 0);
});
