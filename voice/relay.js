'use strict';
// LAN and remote builds use the same relay. Legacy voice rooms keep four seats.
// No credentials in URLs, no microphone data on disk. TLS terminates at the host.
const { randomBytes } = require('node:crypto');
const { WebSocketServer, WebSocket } = require('ws');
const PATH = '/lantern/voice/v1';
const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
function invite() {
  return Array.from(randomBytes(16), n => alphabet[n & 31]).join('');
}
module.exports = function attach(server, { maxRooms = 12, table = null } = {}) {
  const pool = new Map();
  const wss = new WebSocketServer({ noServer: true, maxPayload: table ? 4096 : 512, perMessageDeflate: false });
  let admissions = 50, last = Date.now();
  function upgrade(req, socket, head) {
    if (req.url !== (table ? '/lantern/table/v1' : PATH)) return;
    // Native clients omit Origin. Only the hosted diagnostic and loopback
    // development pages can use this endpoint from a browser.
    const origin = req.headers.origin;
    const allowed = origin === undefined || origin === 'https://pencils-down.onrender.com' ||
      (req.socket.localAddress === '127.0.0.1' && origin === 'http://127.0.0.1:' + req.socket.localPort) ||
      (req.socket.localAddress === '::ffff:127.0.0.1' && origin === 'http://127.0.0.1:' + req.socket.localPort);
    const now = Date.now();
    admissions = Math.min(50, admissions + (now - last) / 500);
    last = now;
    if (!allowed || wss.clients.size >= maxRooms * (table ? table.maxSeats + table.maxSpectators : 4) + 8 || admissions < 1) {
      socket.end('HTTP/1.1 403 Forbidden\r\nConnection: close\r\n\r\n');
      return;
    }
    admissions--;
    wss.handleUpgrade(req, socket, head, ws => wss.emit('connection', ws));
  }
  server.on('upgrade', upgrade);
  const send = (peer, obj) => {
    if (peer.readyState !== WebSocket.OPEN) return;
    if (peer.bufferedAmount > 1024*1024) return peer.close(1013, 'Reconnect to catch up');
    peer.send(JSON.stringify(obj));
  };
  function roster(room) {
    if (table) return table.roster(room, send);
    const names = room.seats.map(p => p ? p.nick : '');
    room.seats.forEach((peer, seat) => {
      if (peer) send(peer, { op: 'room', seat, code: room.code, names });
    });

  }
  wss.on('connection', ws => {
    let room, seat = -1, budget = 16, tick = Date.now(), closing = false;
    const waiting = setTimeout(() => ws.terminate(), 8000);
    ws.alive = true;
    ws.on('pong', () => { ws.alive = true; });
    ws.on('error', () => ws.terminate());
    const reject = msg => {
      if (closing) return;
      closing = true;
      send(ws, { op: 'error', message: msg });
      ws.close(1008, msg);
    };
    function receive(data, binary) {
      if (closing || ws.readyState !== WebSocket.OPEN) return;
      if (!room) {
        if (binary || data.length > (table ? 4096 : 320)) return reject('Invalid request');
        let msg;
        try { msg = JSON.parse(data.toString()); } catch { return reject('Invalid request'); }
        if (!msg || typeof msg.name !== 'string' || !/^[\p{L}\p{N} _.-]{1,20}$/u.test(msg.name) || !msg.name.trim()) {
          return reject('Use 1-20 letters or numbers for your name');
        }
        if (table) {
          const result = table.admit(msg, ws, pool, maxRooms, invite);
          if (result.error) return reject(result.error);
          clearTimeout(waiting);
          room = result.room;
          seat = result.seat;
          table.roster(room, send, seat < 0 ? ws : null);
          return;
        }
        let dest;
        if (msg.op === 'create') {
          if (pool.size >= maxRooms) return reject('Voice service is full');
          const capacity = 4;
          let code;
          do { code = invite(); } while (pool.has(code));
          dest = { code, seats: Array(capacity).fill(null), created: Date.now() };
          pool.set(code, dest);
        } else if (msg.op === 'join' && typeof msg.code === 'string') {
          dest = pool.get(msg.code);
        }
        if (!dest) return reject('Check the invite or start a new room');
        seat = dest.seats.indexOf(null);
        if (seat < 0) return reject('All seats are taken');
        if (dest.seats.some(p => p && p.nick.toLowerCase() === msg.name.trim().toLowerCase())) return reject('Choose a different name');
        clearTimeout(waiting);
        room = dest;
        ws.nick = msg.name.trim();
        room.seats[seat] = ws;
        roster(room);
        return;
      }
      if (table && !binary) {
        let msg;
        try { msg = JSON.parse(data.toString()); } catch { return reject('Invalid command'); }
        table.command(room, seat, ws, msg, send);
        return;
      }
      // First byte belongs to the relay. A client cannot speak as another seat.
      if (seat < 0 || !binary || data.length !== 164 || data[3] > 88) return reject('Invalid frame');
      const now = Date.now();
      budget = Math.min(16, budget + (now - tick) * .055);
      tick = now;
      if (budget < 1) return;
      budget--;
      data[0] = seat;
      for (const p of room.seats) {
        if (p && p !== ws && (!table || table.hear(room, ws, p)) && p.readyState === WebSocket.OPEN && p.bufferedAmount < 164 * 6) {
          p.send(data, { binary: true, compress: false });
        }
      }
    }
    ws.on('message', (data, binary) => {
      try { receive(data, binary); }
      catch { reject('Table unavailable. Check the game and storage.'); }
    });
    ws.once('close', () => {
      clearTimeout(waiting);
      if (!room) return;
      if (seat < 0) {
        room.observers.delete(ws);
        return;
      }
      room.seats[seat] = null;
      if (!room.seats.some(Boolean)) {
        pool.delete(room.code);
        for (const viewer of room.observers || []) viewer.close(1000, 'The table is empty');
      }
      if (stopping) return;
      try {
        if (table) table.exit(room, seat);
        if (room.seats.some(Boolean)) roster(room);
      } catch { closeRoom(room); }
    });
  });
  let stopping = false;
  function closeRoom(room) {
    for (const peer of [...room.seats, ...(room.observers || [])]) {
      if (peer) peer.close(1011, 'Table unavailable. Check the game and storage.');
    }
  }
  const gameplay = table && setInterval(() => {
    for (const room of pool.values()) {
      try { table.tick(room, send); }
      catch { closeRoom(room); }
    }
  }, 150);
  if (gameplay) gameplay.unref();
  const timer = setInterval(() => {
    for (const ws of wss.clients) {
      if (!ws.alive) { ws.terminate(); continue; }
      ws.alive = false;
      if (ws.readyState === WebSocket.OPEN) ws.ping();
    }
    for (const r of pool.values()) {
      if (!table && Date.now() - r.created > 3 * 3600000) {
        for (const ws of r.seats) if (ws) ws.close(1000, 'Room expired');
      }
    }
  }, 20000);
  timer.unref();
  function stop() {
    if (stopping) return;
    stopping = true;
    clearInterval(timer);
    if (gameplay) clearInterval(gameplay);
    server.removeListener('upgrade', upgrade);
    for (const p of wss.clients) p.terminate();
    wss.close();
  }
  server.once('close', stop);
  return { stop, count: () => pool.size };
};
