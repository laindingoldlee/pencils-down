'use strict';

module.exports = {
  id: "sl",
  name: "Starlight Signal",
  players: "2–6 players",
  blurb: "Flip star cards and race to the bell when one colour shows exactly five stars. A comet makes it four.",
  icon: "<path d=\"M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1-4.4-4.3 6.1-.9z\"/>",
  hue: 48,
  order: 90,
  base: '/games/starlight',
  engine: require('./engine'),
  fit: true,
  reaction: 'each player’s best correct bell ring',
  catalog: ({ engine, art, sounds }) => ({ flipTimes: engine.FLIP_TIMES, art, sounds }),
};
