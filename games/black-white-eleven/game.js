'use strict';

module.exports = {
  id: "bw11",
  name: "Black, White & Eleven",
  players: "2+ players",
  blurb: "Guess the hidden numbers in everyone’s tiles. Lie, call bluffs, and feed the Liar’s Pot.",
  icon: "<rect x=\"4\" y=\"3\" width=\"16\" height=\"18\" rx=\"2.5\"/><path d=\"M8.5 9.5 10 8v8.5M14 9.5 15.5 8v8.5\"/>",
  hue: 232,
  order: 110,
  base: '/games/bw11',
  engine: require('./engine'),
  fit: true,
  catalog: ({ engine, sounds }) => ({ colors: engine.COLORS, sounds }),
};
