'use strict';
// Against a local Game Night server only. See rooms/lantern-bay/browser.md.
const assert = require('node:assert/strict');
const { randomBytes } = require('node:crypto');
const { once } = require('node:events');
const { setTimeout: wait } = require('node:timers/promises');
const { io } = require('socket.io-client');
const url = 'http://127.0.0.1:' + (process.env.PORT || 3000);
const clients = [];
const id = () => randomBytes(10).toString('hex');

async function client(name) {
  const c = io(url, { transports: ['websocket'], forceNew: true, reconnection: false });
  clients.push(c);
  c.user = {name, pid:id(), secret:id()};
  c.frames = [];
  c.on('state', s => c.state = s);
  c.on('seatVoice', (...args) => c.frames.push(args));
  c.sendEvent = (event, data) => c.timeout(3000).emitWithAck(event, data || {});
  c.ok = async (event, data) => {
    const r = await c.sendEvent(event, data);
    assert.equal(r.ok, true, event + ' ' + (r.error || ''));
    return r;
  };
  await once(c, 'connect', {signal: AbortSignal.timeout(3000)});
  return c;
}

async function until(condition) {
  for (let n = 0; n < 150; n++) {
    if (condition()) return;
    await wait(20);
  }
  assert.fail('Timed out waiting for ' + condition.toString());
}

async function run() {
  const [host, guest, viewer] = await Promise.all(['Host','Guest','Viewer'].map(client));
  const {code} = await host.ok('create', host.user);
  await guest.ok('join', {...guest.user,code});
  assert.equal((await guest.sendEvent('select',{game:'splendor3d'})).ok,false);
  await host.ok('select',{game:'splendor3d'});
  await host.ok('start');
  await viewer.ok('join',{...viewer.user,code});
  await until(() => clients.every(c => c.state?.game?.players.length === 2));
  const {match,market} = host.state.game;
  for (const c of clients) {
    assert.equal(c.state.selected,'splendor3d');
    assert.equal(c.state.game.match,match);
    assert.deepEqual(c.state.game.market,market);
  }
  const take = {match, rev:0, action:'take', colors:[0,1,2]};
  assert.equal((await guest.sendEvent('pick',take)).ok,false);
  await host.ok('pick',take);
  await until(() => clients.every(c => c.state.game.rev===1));
  assert.equal((await guest.sendEvent('pick',take)).ok,false);
  assert.deepEqual(guest.state.game.players[0].chips,[1,1,1,0,0,0]);
  await host.ok('pick',{match,rev:1,action:'undo'});
  await until(() => clients.every(c => c.state.game.rev===2 && c.state.game.turn===0));
  assert.deepEqual(guest.state.game.players[0].chips,[0,0,0,0,0,0]);
  await host.ok('pick',{match,rev:2,action:'reserve',level:0});
  await until(() => clients.every(c => c.state.game.rev===3));
  const card = host.state.game.players[0].hand[0];
  assert.ok(card.id!==undefined);
  for (const c of [guest,viewer]) assert.deepEqual(c.state.game.players[0].hand,[{level:0}]);
  host.disconnect();
  await until(() => !guest.state.players.find(p => p.pid===host.user.pid).connected);
  host.state=null;
  host.connect();
  await once(host,'connect',{signal:AbortSignal.timeout(3000)});
  await host.ok('join',{...host.user,code});
  await until(() => host.state?.game?.match===match);
  assert.deepEqual(host.state.game.players[0].hand,[card]);
  await guest.ok('pick',{...take,rev:3});
  await until(() => clients.every(c => c.state.game.rev===4));
  console.log('PASS  shared turns, stale moves, undo, private reserves, reconnect, spectator');

  // Silent binary transport fixtures. No audio hardware involved.
  const frame = Buffer.alloc(640);
  host.emit('seatListen',match);
  viewer.emit('seatListen',match);
  await wait(60);
  host.emit('seatVoice',match,frame);
  guest.emit('seatVoice',match,frame);
  viewer.emit('seatVoice',match,frame);
  host.emit('seatVoice',match,Buffer.alloc(639));
  await wait(100);
  assert.deepEqual(clients.map(c=>c.frames.length),[0,0,0]);
  guest.emit('seatListen',match);
  await wait(60);
  host.emit('seatVoice',match,frame);
  await until(() => guest.frames.length===1);
  assert.deepEqual(guest.frames[0],[match,host.user.pid,frame]);
  guest.emit('seatListen',null);
  await wait(60);
  host.emit('seatVoice',match,frame);
  await wait(100);
  assert.deepEqual(clients.map(c=>c.frames.length),[0,1,0]);
  console.log('PASS  voice opt-in, seated sender, no echo, frame size, spectator exclusion, leave');

  await host.ok('toRoom');
  const mods={cities:true,posts:true,orient:true,forts:true};
  await host.ok('settings',{game:'splendor',patch:mods});
  await host.ok('addBot');
  await host.ok('start');
  await until(() => clients.every(c => c.state.game?.players.length===4));
  assert.deepEqual(guest.state.game.mods,mods);
  assert.notEqual(guest.state.game.match,match);
  guest.emit('seatListen',guest.state.game.match);
  await wait(50);
  host.emit('seatVoice',match,frame);
  host.emit('seatVoice',guest.state.game.match,frame);
  await wait(100);
  assert.equal(guest.frames.length,1);
  await host.ok('toRoom');
  await host.ok('select',{game:'splendor'});
  await host.ok('start');
  await until(()=>clients.every(c=>c.state.selected==='splendor' && c.state.game?.id==='splendor'));
  const normal = guest.state.game.match;
  for (const c of clients) c.emit('seatListen',normal);
  await wait(50);
  host.emit('seatVoice',normal,frame);
  await wait(100);
  assert.deepEqual(clients.map(c=>c.frames.length),[0,1,0]);
  await host.ok('toRoom');
  for(const c of clients.reverse()) await c.ok('leave');
  console.log('PASS  four seats with bot, all expansions, match isolation, regular room');
}
run().catch(err => {console.error(err); process.exitCode=1;})
  .finally(() => clients.forEach(c=>c.disconnect()));
