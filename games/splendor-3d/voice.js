'use strict';
// Binary frames use the existing authenticated socket. Seat identity is always
// derived from the current game. No invites or audio are stored in game state.
module.exports = function attachSeatVoice(socket, context, io) {
  let at = Date.now(), credit = 8;
  socket.on('seatVoice', (match, packet) => {
    if (!Buffer.isBuffer(packet) || packet.length !== 640 || typeof match !== 'string') return;
    const now = Date.now();
    credit = Math.min(8, credit + (now - at) * 0.055);
    at = now;
    if (credit < 1) return;
    credit--;
    const c = context();
    const game = c?.room.game;
    if (socket.data.listening !== match || !game || game.id !== 'splendor' || c.room.selected !== 'splendor3d' || game.match !== match) return;
    if (!game.players.some(p => p.pid === c.me.pid)) return;
    for (const {pid} of game.players) {
      if (pid === c.me.pid) continue;
      const player = c.room.players.get(pid);
      if (!player || player.bot) continue;
      for (const sid of player.sockets) {
        const target = io.sockets.sockets.get(sid);
        if (target?.data.code === c.room.code && target.data.pid === pid && target.data.listening === game.match)
          target.volatile.emit('seatVoice', game.match, c.me.pid, packet);
      }
    }
  });
  socket.on('seatListen', match => {
    const c = context(), game = c?.room.game;
    socket.data.listening = game && c.room.selected === 'splendor3d' && game.id === 'splendor' &&
      match === game.match && game.players.some(p => p.pid === c.me.pid) ? match : null;
  });
};
