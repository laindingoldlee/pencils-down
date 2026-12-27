'use strict';
// Shared party rooms and transport. Discover games from their own folders.
// The live process holds rooms in memory. Restarting it ends active matches.
const fs = require('fs');
const path = require('path');
const http = require('http');
const crypto = require('crypto');
const express = require('express');
const QRCode = require('qrcode');
const { Server } = require('socket.io');
const { loadGames, staticOptions } = require('./lib/game-registry');

const PORT = Number(process.env.PORT) || 3000;
const PUBLIC = path.join(__dirname, 'public');

const CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ'; // no I or O, they look like 1 and 0
const MAX_PLAYERS = 20;
const CAST = require('./public/foyer/cast').ids;
const character = (id, index) => CAST.includes(id) ? id : CAST[index % CAST.length];
const MAX_ROOMS = 500;
const DROP_MS = 2 * 60 * 1000;            // forget players who left the room more than 2 minutes ago
const ROOM_IDLE_MS = 3 * 60 * 60 * 1000;  // forget rooms nobody has been in for 3 hours
const HOST_GRACE_MS = 15 * 1000;          // give a disconnected host 15s to come back
const EMOTE_GAP_MS = 600;                 // one emote per player this often
const MAX_BOTS = 8;
const BOT_NAMES = ['Ada', 'Bolt', 'Cog', 'Dot', 'Echo', 'Fizz', 'Gizmo', 'Hex', 'Iris', 'Jinx', 'Kilo', 'Luma'];

/* ---------- emotes ---------- */
function loadEmotes() {
  try {
    const raw = JSON.parse(fs.readFileSync(path.join(PUBLIC, 'art', 'emotes', 'emotes.json'), 'utf8'));
    return (raw.emotes || []).filter(e => e && /^[a-z0-9-]{1,30}$/.test(e.id)).map(e => ({
      id: e.id,
      label: String(e.label || e.id).slice(0, 30),
      emoji: String(e.emoji || '').slice(0, 8),
      src: /^[A-Za-z0-9_.-]+\.(png|gif|svg|webp)$/.test(e.file || '') ? '/art/emotes/' + e.file : ''
    })).slice(0, 24);
  } catch (e) { console.error('Could not read the emote list:', e.message); return []; }
}
const EMOTES = loadEmotes();
const app = express();
app.disable('x-powered-by');
const server = http.createServer(app);
const io = new Server(server, {
  maxHttpBufferSize: 100 * 1024,
  pingInterval: 20000,
  pingTimeout: 25000
});
require('./voice/relay')(server);
app.get('/lantern/health', (_req, res) => res.json({ voice: 1, seats: 4 }));

const rooms = new Map();
const registry = loadGames({
  io, emotes: EMOTES,
  only: process.env.GAME_MODULES?.split(',').map(s => s.trim()).filter(Boolean),
  codeTaken: c => rooms.has(c),
  onFinal(code, id, winners, names) {
    const room = rooms.get(code);
    if (room) { recordWin(room, id, winners, names); broadcast(room); }
  }
});
const { engines: GAMES, choices, catalog: CATALOG, names: GAME_NAMES, pages } = registry;
app.use(registry.router);
app.get('/healthz', (req, res) => res.type('text').send('ok'));
app.get('/catalog.json', (req, res) => { res.set('Cache-Control', 'no-cache'); res.json(CATALOG); });
/* A QR code for a room's invite link, so friends in the same room can scan it. */
app.get(/^\/qr\/([A-Za-z]{4})\.svg$/, (req, res) => {
  const proto = String(req.headers['x-forwarded-proto'] || req.protocol || 'http').split(',')[0].trim();
  const host = String(req.headers['x-forwarded-host'] || req.headers.host || '').split(',')[0].trim();
  if (!/^[A-Za-z0-9.:-]{1,200}$/.test(host) || !/^https?$/.test(proto)) return res.status(400).end();
  QRCode.toString(`${proto}://${host}/${req.params[0].toUpperCase()}`, { type: 'svg', margin: 1, errorCorrectionLevel: 'M', color: { dark: '#221A4D', light: '#FFFFFF' } })
    .then(svg => { res.set('Cache-Control', 'public, max-age=3600'); res.type('image/svg+xml').send(svg); })
    .catch(() => res.status(500).end());
});
// Only assets used by the lobby are public. The desktop project and rules remain private.
const bay = path.join(__dirname, 'rooms/lantern-bay');
const foyer = {
  'watchroom.glb': 'bay/tabletop/watchroom.glb',
  'boat.glb': 'bay/art/boat0.glb',
  'Lora.ttf': 'bay/fonts/Lora_400Regular.ttf',
  'DM.ttf': 'bay/fonts/DMSans_400Regular.ttf',
  'DM-Bold.ttf': 'bay/fonts/DMSans_700Bold.ttf',
  'DM-OFL.txt': 'bay/fonts/DM-OFL.txt', 'Lora-OFL.txt': 'bay/fonts/Lora-OFL.txt',
  'effects.mjs': 'web/effects.mjs'
};
for (const id of CAST) foyer[id + '.glb'] = 'bay/art/' + id + '.glb';
for (const [file, source] of Object.entries(foyer)) {
  app.get('/bay/' + file, (_req,res) => res.sendFile(path.join(bay,source),{maxAge:'1h'}));
}
app.use('/bay/lib', express.static(path.join(bay,'web/vendor'), staticOptions));
app.use('/bay/licenses', express.static(path.join(bay,'web/licenses'), staticOptions));
app.use('/bay', (_req,res) => res.sendStatus(404));
app.use(express.static(PUBLIC, staticOptions));
// Missing game assets must fail a module load, never redirect to lobby HTML.
app.use('/games', (_req, res) => res.sendStatus(404));
app.get(/^\/[A-Za-z]{4}\/?$/, (req, res) => {
  res.set('Cache-Control', 'no-cache');
  res.sendFile(path.join(PUBLIC, 'index.html'));
});
app.use((req, res) => res.redirect('/'));

/* ---------- helpers ---------- */
const str = (v, max) => (typeof v === 'string' ? v : '').replace(/[\u0000-\u001f\u007f]/g, '').replace(/\s+/g, ' ').trim().slice(0, max);
const isId = v => typeof v === 'string' && /^[a-z0-9]{8,32}$/.test(v);
const safe = fn => (...args) => { try { return fn(...args); } catch (e) { console.error('Error:', e); } };
// Bots count as connected players; they have no page of their own.
const isOn = p => p.bot || p.sockets.size > 0;
const isHuman = p => !p.bot && p.sockets.size > 0;
const orderedPlayers = room => [...room.players.values()].sort((a, b) => a.joinedAt - b.joinedAt);

function newCode() {
  for (let tries = 0; tries < 200; tries++) {
    let c = '';
    for (let i = 0; i < 4; i++) c += CODE_CHARS[crypto.randomInt(CODE_CHARS.length)];
    if (!rooms.has(c) && !registry.hasCode(c)) return c;
  }
  return null;
}
function makeRoom(code) {
  const room = {
    code, hostPid: null, players: new Map(),
    selected: registry.first,
    settings: registry.defaults(),
    game: null,          // a game being played inside the room
    external: null,     // separate page opened with this room's code
    wins: [],            // tonight's results, for the room scoreboard
    reactions: {},
    hostTimer: null, lastActive: Date.now()
  };
  rooms.set(code, room);
  return room;
}

function restoreSettings(room, saved) {
  if (!saved || typeof saved !== 'object') return;
  for (const [id, G] of Object.entries(GAMES)) {
    if (!saved[id] || typeof saved[id] !== 'object') continue;
    try { room.settings[id] = G.cleanSettings(saved[id], room.settings[id]); }
    catch (err) { console.error('Ignoring saved settings for ' + id, err); }
  }
}

function publicState(room, forPid) {
  return {
    code: room.code,
    you: forPid,
    hostPid: room.hostPid,
    players: orderedPlayers(room).map((p,i) => ({ pid: p.pid, name: p.name, avatar: character(p.avatar, i), connected: isOn(p), color: p.color, bot: !!p.bot })),
    selected: room.selected,
    settings: room.settings,
    external: room.external,
    wins: room.wins,
    reactions: Object.entries(room.reactions).map(([game, byPid]) => ({
      game, name: GAME_NAMES[game] || game, list: Object.values(byPid).sort((a, b) => a.best - b.best)
    })),
    game: room.game ? GAMES[room.game.id].view(room.game, forPid) : null,
    serverNow: Date.now()
  };
}
function recordWin(room, game, winners, names) {
  room.wins.push({ game, name: GAME_NAMES[game] || game, at: Date.now(),
    winners: winners.map(pid => ({ pid, name: (names && names[pid]) || (room.players.get(pid) || {}).name || 'Someone' })) });
  if (room.wins.length > 60) room.wins.shift();
}
function broadcast(room) {
  try { publish(room); }
  catch (error) {
    // Never send the raw game (which may include hidden cards) as a fallback.
    if (!room.game) throw error;
    console.error('Failed to display ' + room.game.id, error);
    endGame(room);
    io.to(room.code).emit('gameError');
    publish(room);
  }
}
function publish(room) {
  room.lastActive = Date.now();
  // A game that just finished goes on the room scoreboard, once.
  const g = room.game;
  if (g && !g.recorded && GAMES[g.id].result) {
    const w = GAMES[g.id].result(g);
    if (w) {
      g.recorded = true;
      recordWin(room, g.id, w);
      // Speed games can contribute a reaction leaderboard.
      if (GAMES[g.id].reactionStats) {
        const byPid = room.reactions[g.id] || (room.reactions[g.id] = {});
        for (const r of GAMES[g.id].reactionStats(g)) {
          if (r.best == null) continue;
          const cur = byPid[r.pid];
          const name = (room.players.get(r.pid) || {}).name || 'Someone';
          if (!cur || r.best < cur.best) byPid[r.pid] = { pid: r.pid, name, best: r.best };
        }
      }
    }
  }
  for (const p of room.players.values()) {
    if (!p.sockets.size) continue;
    const st = publicState(room, p.pid);
    for (const sid of p.sockets) io.to(sid).emit('state', st);
  }
}
/* ---------- bots ----------
   A game that supports bots exports bot(game, pid). It looks at the game from that
   player's seat and returns the move to make ({ move, delay }) or null when the bot has
   nothing to do. The server waits a moment, asks again (the game may have moved on) and
   plays the move through the game's normal pick(), so bots follow exactly the same rules. */
const BOT_MS = [1100, 2400];
function driveBots(room) {
  const g = room.game;
  if (!g) return;
  const G = GAMES[g.id];
  if (!G.bot) return;
  room.botTimers = room.botTimers || {};
  for (const p of room.players.values()) {
    if (!p.bot || room.botTimers[p.pid]) continue;
    let plan = null;
    try { plan = G.bot(g, p.pid); } catch (e) { console.error(`${G.name} bot error:`, e); }
    if (!plan) continue;
    const delay = plan.delay != null ? plan.delay : BOT_MS[0] + crypto.randomInt(BOT_MS[1] - BOT_MS[0]);
    room.botTimers[p.pid] = setTimeout(safe(() => botAct(room, g, p.pid, 0)), delay);
  }
}
function botAct(room, g, pid, tries) {
  delete room.botTimers[pid];
  if (room.game !== g || !room.players.has(pid)) return;
  const G = GAMES[g.id];
  let plan = null;
  try { plan = G.bot(g, pid); } catch (e) { console.error(`${G.name} bot error:`, e); }
  if (plan) {
    const r = G.pick(g, pid, plan.move);
    if (r && r.ok === false) {
      // Shouldn't happen; try a couple more times, then leave it to the next change in the game.
      if (tries < 3) room.botTimers[pid] = setTimeout(safe(() => botAct(room, g, pid, tries + 1)), 800);
      if (tries === 0) console.error(`${G.name} bot move refused:`, JSON.stringify(plan.move), r.error || '');
      return;
    }
  }
  driveBots(room);
}
function stopBots(room) {
  for (const t of Object.values(room.botTimers || {})) clearTimeout(t);
  room.botTimers = {};
}
function addBot(room) {
  const used = new Set([...room.players.values()].map(p => p.name));
  const name = BOT_NAMES.map(n => 'Bot ' + n).find(n => !used.has(n)) || 'Bot ' + (room.players.size + 1);
  let pid;
  do { pid = 'bot' + crypto.randomBytes(6).toString('hex'); } while (room.players.has(pid));
  const usedFaces = new Set([...room.players.values()].map(p => p.avatar));
  const avatar = CAST.find(id => !usedFaces.has(id)) || character(null, room.players.size);
  room.players.set(pid, { pid, secret: null, name, avatar, bot: true, sockets: new Set(), joinedAt: Date.now(), leftAt: 0 });
}

function gameCtx(room) {
  // A late callback from a previous match must not affect its replacement.
  const context = {
    broadcast: () => {
      if (room.context !== context) return;
      broadcast(room);
      driveBots(room);
    },
    isBot: pid => !!room.players.get(pid)?.bot,
    cancelBotMoves: () => { if (room.context === context) stopBots(room); },
    fx: data => { if (room.context === context) io.to(room.code).emit('fx', data); },
    isHost: pid => pid === room.hostPid,
    playerIds: () => [...room.players.keys()],
    onlineIds: () => [...room.players.values()].filter(isOn).map(p => p.pid)
  };
  return context;
}
function closePage(room) {
  if (!room.external) return;
  const page = pages.get(room.external.id);
  room.external = null;
  page?.returnToParty(room.code);
}
function beginGame(room, id) {
  const context = gameCtx(room);
  const next = GAMES[id].start(context, room.settings[id]);
  if (next?.id !== id) {
    if (next) GAMES[id].stop(next);
    throw new Error('Wrong game identity from ' + id);
  }
  room.context = context;
  room.game = next;
}
function endGame(room) {
  stopBots(room);
  const active = room.game;
  room.game = null;
  room.context = null;
  if (active) {
    try { GAMES[active.id].stop(active); }
    catch (err) { console.error('Error stopping ' + active.id, err); }
  }
}

function ensureHost(room) {
  const host = room.players.get(room.hostPid);
  if (host && isHuman(host)) return;
  const next = orderedPlayers(room).find(isHuman);
  if (next) room.hostPid = next.pid;
  else if (!host) room.hostPid = null;
}
function removePlayer(room, pid) {
  const p = room.players.get(pid);
  if (!p) return;
  for (const sid of p.sockets) {
    const s = io.sockets.sockets.get(sid);
    if (s) { s.leave(room.code); s.data.code = null; s.data.pid = null; s.data.listening = null; }
  }
  room.players.delete(pid);
  if (room.hostPid === pid) { room.hostPid = null; ensureHost(room); }
  if (room.game) GAMES[room.game.id].playersChanged(room.game);
}
function detachSocket(socket) {
  const { code, pid } = socket.data;
  if (!code) return;
  socket.data.code = null;
  socket.data.pid = null;
  socket.data.listening = null;
  socket.leave(code);
  const room = rooms.get(code);
  if (!room) return;
  const p = room.players.get(pid);
  if (!p) return;
  p.sockets.delete(socket.id);
  if (!p.sockets.size) {
    p.leftAt = Date.now();
    if (room.hostPid === pid) {
      clearTimeout(room.hostTimer);
      room.hostTimer = setTimeout(safe(() => { ensureHost(room); broadcast(room); }), HOST_GRACE_MS).unref();
    }
    if (room.game) GAMES[room.game.id].playersChanged(room.game);
  }
  broadcast(room);
}

/* ---------- socket events ---------- */
io.on('connection', socket => {
  socket.data = { code: null, pid: null, tokens: 60, at: Date.now(), emoteAt: 0 };

  // A small flood guard: about 20 events a second, bursts of 60.
  const allow = () => {
    const d = socket.data, t = Date.now();
    d.tokens = Math.min(60, d.tokens + (t - d.at) * 0.02);
    d.at = t;
    if (d.tokens < 1) return false;
    d.tokens -= 1;
    return true;
  };
  const resync = () => {
    const room = rooms.get(socket.data.code);
    if (room && room.players.has(socket.data.pid)) socket.emit('state', publicState(room, socket.data.pid));
  };
  const on = (event, fn, opts) => socket.on(event, (payload, ack) => {
    const send = typeof ack === 'function' ? ack : () => {};
    const reply = r => { send(r); if (r && r.ok === false && !(opts && opts.noResync)) resync(); };
    if (!allow()) return reply({ ok: false, error: 'Slow down a little.' });
    try { fn(payload && typeof payload === 'object' ? payload : {}, reply); }
    catch (e) { console.error(event, e); reply({ ok: false, error: 'Something went wrong on the server.' }); }
  });
  const ctx = () => {
    const room = rooms.get(socket.data.code);
    const me = room && room.players.get(socket.data.pid);
    return room && me ? { room, me, isHost: room.hostPid === me.pid } : null;
  };

  function attach(room, p, reply) {
    const pid = p.pid, secret = p.secret, name = str(p.name, 20);
    if (!isId(pid) || !isId(secret)) return reply({ ok: false, error: 'Reload the page and try again.' });
    if (!name) return reply({ ok: false, error: 'Type a name first.' });
    let pl = room.players.get(pid);
    if (pl && pl.bot) return reply({ ok: false, error: 'Reload the page and try again.' });
    if (pl && pl.secret && pl.secret !== secret) return reply({ ok: false, error: 'Reload the page and try again.' });
    if (!pl) {
      if (room.players.size >= MAX_PLAYERS) return reply({ ok: false, error: `This room is full. ${MAX_PLAYERS} players is the limit.` });
      pl = { pid, secret, name, sockets: new Set(), joinedAt: Date.now(), leftAt: 0 };
      room.players.set(pid, pl);
    }
    if (!pl.secret) pl.secret = secret;
    if (socket.data.code && (socket.data.code !== room.code || socket.data.pid !== pid)) detachSocket(socket);
    pl.name = name;
    // A stale reconnect must not overwrite a choice made in a second tab.
    if (!CAST.includes(pl.avatar)) pl.avatar = character(p.avatar, room.players.size - 1);
    if (Number.isInteger(p.color) && p.color >= 0 && p.color < 12) pl.color = p.color;
    pl.leftAt = 0;
    pl.sockets.add(socket.id);
    socket.data.code = room.code;
    socket.data.pid = pid;
    socket.join(room.code);
    if (room.hostPid === pid) clearTimeout(room.hostTimer);
    if (!room.hostPid || !room.players.has(room.hostPid)) room.hostPid = pid;
    if (room.game) GAMES[room.game.id].playerJoined(room.game, pid);
    reply({ ok: true, code: room.code });
    broadcast(room);
  }

  registry.connect(socket, ctx);

  on('create', (p, reply) => {
    if (rooms.size >= MAX_ROOMS) return reply({ ok: false, error: 'The server is busy. Try again in a few minutes.' });
    if (!str(p.name, 20)) return reply({ ok: false, error: 'Type a name first.' });
    const code = newCode();
    if (!code) return reply({ ok: false, error: 'Couldn’t make a new room. Try again.' });
    const room = makeRoom(code);
    // The host's settings from last time, remembered by their browser.
    if (p.prefs && typeof p.prefs === 'object') {
      if (choices.has(p.prefs.selected)) room.selected = p.prefs.selected;
      restoreSettings(room, p.prefs.settings);
    }
    attach(room, p, reply);
    if (!room.players.size) rooms.delete(room.code);
  }, { noResync: true });

  on('join', (p, reply) => {
    const code = str(p.code, 4).toUpperCase();
    const room = rooms.get(code);
    if (!room) return reply({ ok: false, gone: true, error: 'There’s no room with that code. Check it, or start a new room.' });
    attach(room, p, reply);
  }, { noResync: true });

  // The server restarted and forgot the room: the first page back brings it back with the same code.
  on('restore', (p, reply) => {
    const code = str(p.code, 4).toUpperCase();
    if (rooms.has(code)) return attach(rooms.get(code), p, reply);
    if (!/^[A-Z]{4}$/.test(code) || registry.hasCode(code)) return reply({ ok: false, gone: true, error: 'That room has closed. Start a new one.' });
    if (rooms.size >= MAX_ROOMS) return reply({ ok: false, gone: true, error: 'The server is busy. Try again in a few minutes.' });
    const room = makeRoom(code);
    if (p.selected && choices.has(p.selected)) room.selected = p.selected;
    restoreSettings(room, p.settings);
    if (isId(p.hostPid) && p.hostPid !== p.pid) {
      // Hold the host's place for a moment so they get it back when their page reconnects.
      room.hostPid = p.hostPid;
      room.players.set(p.hostPid, { pid: p.hostPid, secret: null, name: str(p.hostName, 20) || 'Host', sockets: new Set(), joinedAt: 0, leftAt: Date.now() });
      room.hostTimer = setTimeout(safe(() => { ensureHost(room); broadcast(room); }), HOST_GRACE_MS).unref();
    }
    console.log(`Brought back room ${code} after a restart`);
    attach(room, p, reply);
    if (!room.players.size) rooms.delete(code);
  }, { noResync: true });

  on('select', (p, reply) => {
    const c = ctx();
    if (!c || !c.isHost || c.room.game || !choices.has(p.game)) return reply({ ok: false });
    c.room.selected = p.game;
    reply({ ok: true });
    broadcast(c.room);
  });

  on('settings', (p, reply) => {
    const c = ctx();
    const key = choices.get(c?.room.selected)?.key;
    if (!c || !c.isHost || c.room.game || (p.game !== key && p.game !== c.room.selected) ||
        !GAMES[key] || !p.patch || typeof p.patch !== 'object') return reply({ ok: false });
    c.room.settings[key] = GAMES[key].cleanSettings(p.patch, c.room.settings[key]);
    reply({ ok: true });
    broadcast(c.room);
  });

  on('start', (p, reply) => {
    const c = ctx();
    if (!c || !c.isHost || c.room.game) return reply({ ok: false });
    const room = c.room;
    const choice = choices.get(room.selected);
    if (!choice) return reply({ ok: false, error: 'Choose an available game.' });
    const page = pages.get(choice.id);
    if (page) {
      if (room.external && room.external.id !== choice.id) closePage(room);
      const bots = [...room.players.values()].filter(x => x.bot).map(({ pid, name }) => ({ pid, name }));
      const avatars = [...room.players.values()].map(({pid,avatar})=>[pid, avatar]);
      page.prepareRoom(room.code, c.me.pid, bots, avatars);
      room.external = { id: choice.id, url: choice.base + '/' + room.code };
      io.to(room.code).emit('goto', { url: room.external.url });
      reply({ ok: true });
      broadcast(room);
      return;
    }
    const gameId = choice.key;
    const G = GAMES[gameId];
    if (!G) return reply({ ok: false });
    const online = [...room.players.values()].filter(isOn).length;
    if (online < G.minPlayers) return reply({ ok: false, error: `${G.name} needs at least ${G.minPlayers} players.` });
    const why = G.canStart && G.canStart(room.settings[gameId], online);
    if (why) return reply({ ok: false, error: why });
    closePage(room);
    beginGame(room, gameId);
    reply({ ok: true });
    broadcast(room);
    driveBots(room);
  });

  // A move in the game being played.
  on('pick', (p, reply) => {
    const c = ctx();
    if (!c || !c.room.game) return reply({ ok: false }, true);
    const r = GAMES[c.room.game.id].pick(c.room.game, c.me.pid, p);
    reply(r);
  }, { noResync: true });

  on('again', (p, reply) => {
    const c = ctx();
    if (!c || !c.isHost || !c.room.game || !['final', 'over'].includes(c.room.game.phase)) return reply({ ok: false });
    const id = c.room.game.id;
    const online = [...c.room.players.values()].filter(isOn).length;
    const engine = GAMES[id];
    if (online < engine.minPlayers) return reply({ ok: false, error: 'More players are needed.' });
    const why = engine.canStart?.(c.room.settings[id], online);
    if (why) return reply({ ok: false, error: why });
    endGame(c.room);
    beginGame(c.room, id);
    reply({ ok: true });
    broadcast(c.room);
    driveBots(c.room);
  });

  // The host ends the game being played now and shows its final result (games that support it).
  on('endNow', (p, reply) => {
    const c = ctx();
    if (!c || !c.isHost || !c.room.game || !GAMES[c.room.game.id].endNow) return reply({ ok: false });
    GAMES[c.room.game.id].endNow(c.room.game);
    reply({ ok: true });
  });

  on('toRoom', (p, reply) => {
    const c = ctx();
    if (!c || !c.isHost) return reply({ ok: false });
    endGame(c.room);
    closePage(c.room);
    reply({ ok: true });
    broadcast(c.room);
  });

  on('emote', (p, reply) => {
    const c = ctx();
    const t = Date.now();
    if (!c || !EMOTES.some(e => e.id === p.id) || t - socket.data.emoteAt < EMOTE_GAP_MS) return reply({ ok: false });
    socket.data.emoteAt = t;
    io.to(c.room.code).emit('emote', { pid: c.me.pid, id: p.id });
    reply({ ok: true });
  }, { noResync: true });

  on('addBot', (p, reply) => {
    const c = ctx();
    if (!c || !c.isHost || c.room.game) return reply({ ok: false });
    const bots = [...c.room.players.values()].filter(x => x.bot).length;
    if (bots >= MAX_BOTS) return reply({ ok: false, error: `${MAX_BOTS} bots is the limit.` });
    if (c.room.players.size >= MAX_PLAYERS) return reply({ ok: false, error: 'The room is full.' });
    addBot(c.room);
    reply({ ok: true });
    broadcast(c.room);
  });

  // The host hands the host role to someone else in the room.
  on('makeHost', (p, reply) => {
    const c = ctx();
    const target = c && c.room.players.get(p.pid);
    if (!c || !c.isHost || !target || target.pid === c.me.pid || !isHuman(target)) return reply({ ok: false });
    c.room.hostPid = target.pid;
    clearTimeout(c.room.hostTimer);
    reply({ ok: true });
    broadcast(c.room);
  });

  // Avatar changes are personal, validated and made between games.
  on('profile', (p, reply) => {
    const c = ctx();
    if (!c) return reply({ ok: false });
    if (p.avatar !== undefined && (!CAST.includes(p.avatar) || c.room.game)) {
      return reply({ ok: false, error: 'Choose a character in the lobby.' });
    }
    if (p.name !== undefined) {
      const name = str(p.name, 20);
      if (!name) return reply({ ok: false, error: 'Type a name first.' });
      c.me.name = name;
    }
    if (p.avatar !== undefined) c.me.avatar = p.avatar;
    if (p.color !== undefined) c.me.color = Number.isInteger(p.color) && p.color >= 0 && p.color < 12 ? p.color : undefined;
    reply({ ok: true });
    broadcast(c.room);
  });

  on('kick', (p, reply) => {
    const c = ctx();
    if (!c || !c.isHost || p.pid === c.me.pid || !c.room.players.has(p.pid)) return reply({ ok: false });
    const victim = c.room.players.get(p.pid);
    for (const sid of victim.sockets) io.to(sid).emit('kicked');
    removePlayer(c.room, p.pid);
    broadcast(c.room);
    reply({ ok: true });
  });

  on('leave', (p, reply) => {
    const c = ctx();
    if (!c) return reply({ ok: true });
    removePlayer(c.room, c.me.pid);
    broadcast(c.room);
    reply({ ok: true });
  }, { noResync: true });

  socket.on('disconnect', safe(() => detachSocket(socket)));
});

/* ---------- housekeeping ---------- */
setInterval(safe(() => {
  const t = Date.now();
  for (const room of rooms.values()) {
    const anyone = [...room.players.values()].some(isHuman);
    if (!anyone && t - room.lastActive > ROOM_IDLE_MS) {
      endGame(room); clearTimeout(room.hostTimer);
      rooms.delete(room.code);
      continue;
    }
    // A separate page temporarily owns the players' connections.
    if (room.game || room.external) continue;
    let changed = false;
    for (const p of [...room.players.values()]) {
      if (!isOn(p) && p.leftAt && t - p.leftAt > DROP_MS) { room.players.delete(p.pid); changed = true; }
    }
    if (changed) { ensureHost(room); broadcast(room); }
  }
}), 30 * 1000).unref();

// Log anything unexpected and keep running, so one error never wipes every game.
process.on('uncaughtException', e => console.error('Unexpected error (server kept running):', e));
process.on('unhandledRejection', e => console.error('Unexpected promise error:', e));

// If the server can't start at all (for example the port is taken), stop so the host can restart it.
server.on('error', e => { console.error('Could not start the server:', e); process.exit(1); });
if (require.main === module) {
  server.listen(PORT, () => console.log('Party games are running on port ' + server.address().port));
}
module.exports = { server, io, registry };
