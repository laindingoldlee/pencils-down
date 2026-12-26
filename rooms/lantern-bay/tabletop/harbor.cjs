'use strict';
// Minimal shared sandbox. A move owns one ship and an unoccupied berth.
module.exports = {
  id: 'harbor',
  start: () => ({ berths: [1, 4, 7, 10] }),
  view: state => ({ berths: [...state.berths] }),
  act(state, seat, move) {
    if (!move || move.kind !== 'sail' || move.ship !== seat ||
        !Number.isInteger(move.to) || move.to < 0 || move.to >= 12 ||
        state.berths.includes(move.to)) return false;
    state.berths[seat] = move.to;
    return true;
  }
};
