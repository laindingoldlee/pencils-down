'use strict';

const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { once } = require('node:events');
const fs = require('node:fs');
const path = require('node:path');
const { tmpdir } = require('node:os');
const { setTimeout: delay } = require('node:timers/promises');
const { io: connect } = require('socket.io-client');
const { loadGames } = require('../lib/game-registry');
const { server, io, registry } = require('../server');

let origin;
before(async () => {
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  origin = 'http://127.0.0.1:' + server.address().port;
});
after(() => new Promise(resolve => io.close(resolve)));

test('every enabled folder registers exactly once and only exposes browser files', async () => {
  const archived = require('../archive/games.json');
  const enabled = process.env.GAME_MODULES?.split(',');
  const folders = fs.readdirSync(path.join(__dirname, '../games'), { withFileTypes: true })
    .filter(d => d.isDirectory() && (enabled ? enabled.includes(d.name) : !archived.includes(d.name)));
  assert.deepEqual(registry.errors, []);
  assert.equal(registry.choices.size, folders.length);
  const res = await fetch(origin + '/catalog.json');
  const catalog = await res.json();
  assert.equal(catalog.games.length, folders.length);
  assert.equal(new Set(catalog.games.map(g => g.id)).size, folders.length);
  assert.ok(registry.choices.has(registry.first));
  const html = await (await fetch(origin)).text();
  assert.doesNotMatch(html, /(?:href|src)="\/games\//);
  for (const game of catalog.games) {
    const { base } = registry.choices.get(game.id);
    for (const file of [game.client || base + '/index.html', ...game.styles]) {
      const r = await fetch(origin + file, { redirect: 'manual' });
      assert.equal(r.status, 200, file);
      assert.match(r.headers.get('cache-control'), /no-cache/);
      await r.arrayBuffer();
    }
    for (const path of ['/game.js', '/engine.js']) {
      const r = await fetch(origin + base + path, { redirect: 'manual' });
      assert.notEqual(r.status, 200);
    }
  }
});

test('the six games share seven presentation routes and the archive is reversible', async t => {
  if(process.env.GAME_MODULES)return t.skip('The test runner selected a particular group of modules');
  const archived = require('../archive/games.json');
  const {shelfEntries} = await import('../public/foyer/library.mjs');
  const games = registry.catalog.games;
  const entries = shelfEntries(games);
  assert.deepEqual(entries.map(g=>g.id).sort(),['abraca','dewan','dune','fate','fifth','splendor']);
  assert.deepEqual(entries.slice(0,2).map(g=>g.id),['dune','dewan']);
  assert.deepEqual(entries.find(g=>g.id==='splendor').variations.map(g=>g.id),['splendor3d','splendor']);
  assert.equal(games.length,7);
  for(const g of games)assert.deepEqual(shelfEntries([g]),[g]);
  assert.equal(archived.length,new Set(archived).size);
  for(const folder of archived) {
    const g=require('../games/'+folder+'/game');
    assert(!registry.choices.has(g.id));
    assert(!Object.hasOwn(registry.catalog,g.id));
    const file=g.page?'index.html':g.entry||'client.js';
    const response=await fetch(origin+g.base+'/'+file,{redirect:'manual'});
    assert.equal(response.status,g.page?302:404,folder);
    if(g.page)assert.equal(response.headers.get('location'),'/');
  }
  const tempIO = new (require('socket.io').Server)();
  const archive=loadGames({only:archived,io:tempIO,codeTaken:()=>false,onFinal(){}});
  assert.deepEqual(archive.errors,[]);
  assert.deepEqual([...archive.choices.values()].map(c=>c.folder).sort(),[...archived].sort());
  assert.equal(archive.catalog.games.length,archived.length);
  for(const c of archive.choices.values())assert(!registry.choices.has(c.id));
});

test('a missing client, broken import, bad defaults and duplicate ID cannot block a valid game', t => {
  const root = fs.mkdtempSync(path.join(tmpdir(), 'game-registry-'));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  function add(slug, source, assets = true) {
    const dir = path.join(root, slug);
    fs.mkdirSync(path.join(dir, 'public'), { recursive: true });
    fs.writeFileSync(path.join(dir, 'game.js'), source);
    if (assets) fs.writeFileSync(path.join(dir, 'public/client.js'), '');
  }
  const valid = `module.exports = {
    id: 'tiny', name: 'Tiny', base: '/games/tiny', styles: [],
    engine: { defaults(){return {options:[]}}, cleanSettings(){}, start(){}, stop(){},
      view(){}, pick(){}, playersChanged(){}, playerJoined(){} }
  }`;
  add('a-bad-import', "throw new Error('failed init')");
  add('b-bad-defaults', valid.replace('return {options:[]}', "throw new Error('bad settings')"));
  add('c-missing', valid, false);
  add('d-healthy', valid);
  add('e-duplicate', valid);
  const r = loadGames({ root, onError() {} });
  assert.deepEqual(r.errors, ['a-bad-import', 'b-bad-defaults', 'c-missing', 'e-duplicate']);
  assert.deepEqual([...r.choices.keys()], ['tiny']);
  assert.equal(r.first, 'tiny');
  const one = r.defaults();
  one.tiny.options.push('extra');
  assert.deepEqual(r.defaults().tiny.options, []);
});

test('each presentation can run without the other games installed', () => {
  for (const [id, choice] of registry.choices) {
    if (registry.pages.has(id)) continue; // Dedicated namespace exercised in the room test.
    const solo = loadGames({ only: [choice.folder] });
    assert.deepEqual(solo.errors, []);
    assert.deepEqual([...solo.choices.keys()], [id]);
    assert.deepEqual(Object.keys(solo.engines), [choice.key]);
    assert.equal(solo.first, id);
  }
});

async function seat(t, pid) {
  const client = connect(origin, { transports: ['websocket'], reconnection: false });
  t.after(() => client.close());
  client.on('state', state => { client.state = state; });
  client.identity = { name: pid, pid, secret: pid + 'secret' };
  client.ask = (event, data = {}) => client.timeout(2500).emitWithAck(event, data);
  client.ok = async (event, data) => {
    const result = await client.ask(event, data);
    assert.equal(result.ok, true, event + ' ' + (result.error || ''));
    return result;
  };
  return client;
}
async function until(check) {
  for (let i = 0; i < 150; i++) {
    if (check()) return;
    await delay(15);
  }
  assert.fail('Timed out waiting for ' + check);
}

test('three people with extra bots where required can start and leave every choice without leaking state into another room', { timeout: 30000 }, async t => {
  const [host, other, third, away] = await Promise.all(
    ['host0001', 'seat0002', 'seat0003', 'other004'].map(pid => seat(t, pid)));
  const { code } = await host.ok('create', host.identity);
  await other.ok('join', { ...other.identity, code });
  await third.ok('join', { ...third.identity, code });
  await away.ok('create', away.identity);
  await until(() => away.state && host.state?.players.length === 3);
  const original = JSON.parse(JSON.stringify(away.state));
  const seats = [host, other, third];
  assert.equal((await host.ask('select', { game: '__proto__' })).ok, false);
  for (const g of registry.catalog.games) {
    const game = g.id;
    assert.equal((await other.ask('select', { game })).ok, false);
    await host.ok('select', { game });
    await until(() => seats.every(c => c.state?.selected === game));
    if (g.engine) await host.ok('settings', { game, patch: {} });
    const minimum = registry.engines[g.engine]?.minPlayers || 1;
    if (minimum > seats.length) {
      assert.equal((await host.ask('start')).ok, false);
      for(let n=seats.length;n<minimum;n++) await host.ok('addBot');
      await until(()=>host.state.players.length===minimum);
    }
    const goto = g.client ? null : once(other, 'goto');
    await host.ok('start');
    if (goto) {
      const [{ url }] = await goto;
      assert.equal(url, registry.choices.get(game).base + '/' + code);
      const page = await fetch(origin + url, { redirect: 'manual' });
      assert.equal(page.status, 200);
      assert.match(page.headers.get('content-type'), /text\/html/);
      await until(() => seats.every(c => c.state.external?.id === game));
    } else {
      await until(() => seats.every(c => c.state.game?.id === g.engine));
      assert.ok(seats.every(c => !c.state.external));
    }
    assert.equal((await other.ask('toRoom')).ok, false);
    await host.ok('toRoom');
    await until(() => seats.every(c => !c.state.game && !c.state.external));
    for (const bot of host.state.players.filter(p=>p.bot)) await host.ok('kick',{pid:bot.pid});
    await until(()=>host.state.players.length===seats.length);
    assert.deepEqual(away.state, original);
  }
});

test('an engine view fault returns only the affected room to its lobby', async t => {
  const selected = registry.catalog.games.find(g => g.engine);
  if (!selected) return t.skip('Only separate pages are enabled');
  const engine = registry.engines[selected.engine];
  const originalView = engine.view;
  let forceFailure = false;
  const expected = new Error('test view failure');
  const log = console.error;
  let handled = false;
  console.error = (...args) => {
    if (args.includes(expected)) handled = true;
    else log(...args);
  };
  engine.view = (...args) => {
    if (forceFailure) throw expected;
    return originalView(...args);
  };
  t.after(() => { engine.view = originalView; console.error = log; });
  const host = await seat(t, 'faulttest01');
  await host.ok('create', host.identity);
  await host.ok('select', { game: selected.id });
  for (let i = 1; i < engine.minPlayers; i++) await host.ok('addBot');
  await host.ok('start');
  await until(() => host.state?.game?.id === selected.engine);
  forceFailure = true;
  const notice = once(host, 'gameError', { signal: AbortSignal.timeout(2500) });
  await host.ok('profile', { color: 2 });
  await notice;
  await until(() => !host.state.game);
  assert.ok(handled);
  forceFailure = false;
  const next = registry.catalog.games.find(g => g.engine && g.engine !== selected.engine &&
    registry.engines[g.engine].minPlayers <= engine.minPlayers) || selected;
  await host.ok('select', { game: next.id });
  await host.ok('start');
  await until(() => host.state.game?.id === next.engine);
  await host.ok('toRoom');
});

test('room and desktop voice health routes remain available', async () => {
  assert.equal(await (await fetch(origin + '/healthz')).text(), 'ok');
  assert.deepEqual(await (await fetch(origin + '/lantern/health')).json(), { voice: 1, seats: 4 });
});

test('the shared lobby serves its own room, loader, portraits and licenses without a game dependency', async () => {
  const {ids}=require('../public/foyer/cast');
  const html = await (await fetch(origin)).text();
  assert.match(html,/foyer\/cast\.js/);
  assert.match(html, /foyer\/room\.css/);
  const root = path.join(__dirname, '../rooms/lantern-bay/web');
  const deps = JSON.parse(fs.readFileSync(path.join(root, 'dependencies.json')));
  const { createHash } = require('node:crypto');
  for (const {file, sha256} of deps.filter(d => !d.file.startsWith('builds/'))) {
    const response = await fetch(origin + '/bay/lib/' + file, { redirect: 'manual' });
    assert.equal(response.status, 200, file);
    assert.equal(createHash('sha256').update(Buffer.from(await response.arrayBuffer())).digest('hex'), sha256);
  }
  for (const name of ['watchroom','boat',...ids]) {
    const response = await fetch(origin + '/bay/' + name + '.glb', { redirect: 'manual' });
    const bytes = Buffer.from(await response.arrayBuffer());
    assert.equal(bytes.toString('ascii',0,4), 'glTF', name);
    assert.equal(bytes.readUInt32LE(8),bytes.length);
  }
  for (const id of [...ids,'lantern-bay']) {
    const pic = await fetch(origin + '/foyer/' + id + '.webp', { redirect: 'manual' });
    assert.equal(pic.headers.get('content-type'), 'image/webp');
    await pic.arrayBuffer();
  }
  if(registry.catalog.games.some(g=>g.id==='splendor3d')){
    for (const id of ids) {
      const bytes=Buffer.from(await (await fetch(origin+'/games/splendor/room/'+id+'.glb')).arrayBuffer());
      assert.equal(bytes.toString('ascii',0,4),'glTF',id);
      assert.equal(bytes.readUInt32LE(8),bytes.length);
    }
  }
  for (const name of ['licenses/three.js.txt','licenses/anime.txt','licenses/tween.js.txt','DM-OFL.txt','Lora-OFL.txt']) {
    const r = await fetch(origin + '/bay/' + name);
    assert.ok(r.ok && (await r.text()).length > 200);
  }
  for (const url of ['/bay/server.cjs','/bay/bay/project.godot','/bay/tabletop/table.json'])
    assert.equal((await fetch(origin+url, {redirect:'manual'})).status,404);
});

test('lobby characters belong to players through profile changes, games, reconnects and restore', async t => {
  const [host,friend,legacy] = await Promise.all(['captain01','sailor002','visitor03'].map(id=>seat(t,id)));
  const {code} = await host.ok('create',{...host.identity,avatar:'owl'});
  await friend.ok('join',{...friend.identity,avatar:'owl',code});
  await legacy.ok('join',{...legacy.identity,code});
  await until(()=>host.state?.players.length===3);
  const faces = c=>c.state.players.map(p=>p.avatar);
  assert.deepEqual(faces(host),['owl','owl','raccoon']);
  assert.equal((await friend.ask('profile',{avatar:'<img>',name:'Changed'})).ok,false);
  await friend.ok('profile',{avatar:'fox',pid:host.identity.pid,color:5});
  await until(()=>host.state.players[1].avatar==='fox');
  assert.deepEqual(faces(host),['owl','fox','raccoon']);
  assert.equal(host.state.players[1].name,friend.identity.name);
  assert.ok(!host.state.players.some(p=>'secret' in p));
  const choice=registry.catalog.games.find(g=>g.client);
  if (choice) {
    await host.ok('select',{game:choice.id});
    for(let n=3;n<registry.engines[choice.engine].minPlayers;n++) await host.ok('addBot');
    await until(()=>friend.state.players.length===host.state.players.length);
    await host.ok('start');
    await until(()=>friend.state?.game);
    assert.equal((await friend.ask('profile',{avatar:'raccoon'})).ok,false);
    assert.deepEqual(faces(friend).slice(0,3),['owl','fox','raccoon']);
    await host.ok('toRoom');
    for (const bot of host.state.players.filter(p=>p.bot)) await host.ok('kick',{pid:bot.pid});
    await until(()=>host.state.players.length===3);
  }
  friend.close();
  const again=await seat(t,friend.identity.pid);
  await again.ok('join',{...again.identity,code,avatar:'owl'});
  await until(()=>again.state?.players.length===3);
  assert.deepEqual(faces(again),['owl','fox','raccoon']);
  await host.ok('addBot');
  await until(()=>again.state.players.length===4);
  assert.equal(again.state.players[3].avatar,'sprig');
  const fresh=await seat(t,'returner4');
  await fresh.ok('restore',{...fresh.identity,code:'PTZZ',avatar:'miso'});
  await until(()=>fresh.state?.players.length===1);
  assert.deepEqual(faces(fresh),['miso']);
});
