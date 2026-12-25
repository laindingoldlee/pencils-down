'use strict';

module.exports = {
  id: "t7",
  name: "The Triple Seven",
  players: "2+ players",
  blurb: "Keep your face-down cards low. Swap, peek, lock and steal. Three 7s is a perfect zero.",
  icon: "<rect x=\"3.5\" y=\"6\" width=\"12\" height=\"15\" rx=\"2\"/><path d=\"M8.5 3h10a2 2 0 0 1 2 2v12\"/><path d=\"M7 10.5h5l-3 6.5\"/>",
  hue: 352,
  order: 50,
  base: '/games/t7',
  engine: require('./engine'),
  fit: true,
};
