'use strict';

module.exports = {
  id: "tide",
  name: "The Turning Tide",
  players: "2–4 players",
  blurb: "Scout hidden waters, board rival ships and claim the most of the 4×4 chart. Tide beats Powder beats Gale beats Stone.",
  icon: "<path d=\"M2 9c2.5 0 2.5-2 5-2s2.5 2 5 2 2.5-2 5-2 2.5 2 5 2M2 15c2.5 0 2.5-2 5-2s2.5 2 5 2 2.5-2 5-2 2.5 2 5 2M2 20.5c2.5 0 2.5-2 5-2s2.5 2 5 2 2.5-2 5-2 2.5 2 5 2\"/>",
  hue: 205,
  order: 70,
  base: '/games/tide',
  engine: require('./engine'),
  fit: true,
  catalog: ({ art, sounds }) => ({ art, sounds }),
};
