'use strict';

module.exports = {
  id: "cc",
  name: "Countercurrent: The Pelagos Protocol",
  players: "3–4 players",
  blurb: "Two compound samples are sealed away. Scan, trade and steal from rival teams, then claim the formula first.",
  icon: "<path d=\"M9 3h6M10 3v6.2L4.8 18a2 2 0 0 0 1.7 3h11a2 2 0 0 0 1.7-3L14 9.2V3\"/><path d=\"M7.4 15h9.2\"/>",
  hue: 172,
  order: 60,
  base: '/games/countercurrent',
  engine: require('./engine'),
  fit: true,
  catalog: ({ art }) => ({ art }),
};
