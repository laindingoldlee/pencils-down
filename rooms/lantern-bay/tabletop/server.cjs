'use strict';
const http = require('node:http');
const relay = require('../../../voice/relay');
const harbor = require('./harbor.cjs');

const avatarOK = i => Number.isInteger(i) && i >= 0 && i < 3;
function createTable(game) {
  const { minSeats: min, maxSeats: max, defaultSeats: initial } = game.settings;
  if (![min,max,initial].every(Number.isInteger) || min<1 || max>20 || initial<min || initial>max) {
    throw RangeError('Expected 1 <= minSeats <= defaultSeats <= maxSeats <= 20');
  }
  function snapshot(room, send, actor = -1, cue = '') {
    const { revision, avatars, board } = room.table;
    room.seats.forEach((peer, seat) => {
      if (peer) send(peer, { op: 'table', revision, avatars, actor, cue,
        board: game.view(board, seat) });
    });
  }
  return {
    maxSeats: max,
    capacity(hello) {
      const n = hello.seats === undefined ? initial : hello.seats;
      return Number.isInteger(n) && n >= min && n <= max ? n : 0;
    },
    accept: hello => hello.game === game.id && avatarOK(hello.avatar),
    enter(room, seat, hello) {
      room.table ??= { revision: 0, avatars: Array(room.seats.length).fill(-1), board: game.start(room.seats.length) };
      room.table.avatars[seat] = hello.avatar;
      const peer = room.seats[seat];
      peer.tokens = 8;
      peer.updated = Date.now();
      game.enter?.(room.table.board, seat);
      room.table.revision++;
    },
    exit(room, seat) {
      room.table.avatars[seat] = -1;
      game.exit?.(room.table.board, seat);
      room.table.revision++;
    },
    snapshot,
    command(room, seat, msg, send) {
      const peer = room.seats[seat], state = room.table;
      const now = Date.now();
      peer.tokens = Math.min(8, peer.tokens + (now - peer.updated) / 180);
      peer.updated = now;
      if (peer.tokens < 1) return;
      peer.tokens--;
      const deny = message => send(peer, { op: 'denied', message });
      if (msg?.op === 'wave') {
        if (now - (peer.lastWave || 0) < 950) return;
        peer.lastWave = now;
        for (const p of room.seats) if (p) send(p, { op: 'wave', actor: seat });
        return;
      }
      if (msg?.op === 'avatar' && avatarOK(msg.avatar)) {
        state.avatars[seat] = msg.avatar;
      } else if (msg?.op === 'act') {
        if (msg.revision !== state.revision) return deny('Board changed. Choose again.');
        if (!game.act(state.board, seat, msg.move)) return deny('That move is unavailable.');
      } else return deny('Unknown action.');
      state.revision++;
      snapshot(room, send, seat, msg.op);
    }
  };
}
function attach(server, game = harbor) {
  return relay(server, { table: createTable(game) });
}
module.exports = attach;
if (require.main === module) {
  const game = process.argv[2] ? require(require('node:path').resolve(process.argv[2])) : harbor;
  const server = http.createServer((_, res) => res.end('Lantern Table'));
  attach(server, game);
  server.listen(Number(process.env.PORT || 3459), process.env.HOST || '127.0.0.1', () =>
    console.log('Lantern Table /', game.id, 'on port', server.address().port));
}
