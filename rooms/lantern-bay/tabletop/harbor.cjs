'use strict';
// One ship per player. Keep at least four open berths in a full room.
const settings = require('../bay/tabletop/table.json');
const portCount = n => Math.max(12, n + 4);
module.exports = {
  id: 'harbor',
  settings,
  start(n = settings.defaultSeats) {
    const ports = portCount(n);
    return { berths: Array.from({length:n}, (_, i) => Math.floor((i + 0.5) * ports / n)) };
  },
  view: state => ({ berths: [...state.berths] }),
  act(state, seat, move) {
    if (!move || move.kind !== 'sail' || move.ship !== seat ||
        !Number.isInteger(move.to) || move.to < 0 || move.to >= portCount(state.berths.length) ||
        state.berths.includes(move.to)) return false;
    state.berths[seat] = move.to;
    return true;
  }
};
