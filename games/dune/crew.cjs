'use strict';

// Ephemeral presence only. Never put a wave, a microphone flag or a packet in
// the rules engine, its public log, a room broadcast or a spectator snapshot.
module.exports = function attachCrew(socket, context, io) {
  let credit = 8, at = Date.now(), waved = 0;
  function seat(match) {
    const c = context(), game = c?.room.game;
    if (typeof match !== 'string' || game?.id !== 'dune' ||
        c.room.selected !== 'dune' || game.match !== match || c.me.bot ||
        game.revoked?.includes(c.me.pid)) return;
    if (game.players.some(p => p.pid === c.me.pid && p.seat && !p.rival)) return c;
  }
  socket.on('dune:crew', (match, active) => {
    if (active === false) {
      if (socket.data.duneCrew === match) delete socket.data.duneCrew;
    } else if (active === true && seat(match)) {
      socket.data.duneCrew = match;
    }
  });

  function relay(match, packet) {
    if (socket.data.duneCrew !== match) return;
    const c = seat(match);
    if (!c) return;
    for (const p of c.room.game.players) {
      if (!p.seat || p.rival || p.pid === c.me.pid || c.room.game.revoked?.includes(p.pid)) continue;
      const peer = c.room.players.get(p.pid);
      if (!peer || peer.bot) continue;
      for (const sid of peer.sockets) {
        const target = io.sockets.sockets.get(sid);
        if (!target || target.data.code !== c.room.code ||
            target.data.pid !== p.pid || target.data.duneCrew !== match) continue;
        if (packet) target.volatile.emit('dune:voice', match, c.me.pid, packet);
        else target.emit('dune:wave', match, c.me.pid);
      }
    }
  }
  socket.on('dune:voice', (match, packet) => {
    if (!Buffer.isBuffer(packet) || packet.length !== 640) return;
    const now = Date.now();
    credit = Math.min(8, credit + (now - at) * .055);
    at = now;
    if (credit < 1) return;
    credit--;
    relay(match, packet);
  });
  socket.on('dune:wave', match => {
    const now = Date.now();
    if (now - waved < 1050) return;
    waved = now;
    relay(match);
  });
};
