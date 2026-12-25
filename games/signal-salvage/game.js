'use strict';

module.exports = {
  id: "ss",
  name: "Signal Salvage",
  players: "2–8 players",
  blurb: "Scan a derelict station for salvage. Push your luck: the same signal twice and your run collapses.",
  icon: "<circle cx=\"12\" cy=\"12\" r=\"2\"/><path d=\"M8.5 8.5a5 5 0 0 0 0 7M15.5 8.5a5 5 0 0 1 0 7M5.6 5.6a9 9 0 0 0 0 12.8M18.4 5.6a9 9 0 0 1 0 12.8\"/>",
  hue: 140,
  order: 80,
  base: '/games/ss',
  engine: require('./engine'),
  fit: true,
  catalog: ({ engine, art }) => ({
    emblems: engine.EMBLEMS, names: engine.NAMES, specialists: engine.SPECIALISTS,
    protocols: engine.PROTOCOLS, art
  }),
};
