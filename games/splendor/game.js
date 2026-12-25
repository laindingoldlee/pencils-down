'use strict';

module.exports = {
  id: "splendor",
  name: "Splendor",
  players: "2–4 players",
  blurb: "Build a collection of gems. Play the base game or mix in Cities, Trading Posts, Orient and Strongholds.",
  icon: "<ellipse cx=\"12\" cy=\"16\" rx=\"9\" ry=\"4\"/><path d=\"M3 16v2c0 2 4 4 9 4s9-2 9-4v-2M5 7l4-5h6l4 5-7 7zM5 7h14M9 2l3 5 3-5M12 7v7\"/>",
  hue: 32,
  order: 30,
  base: '/games/splendor',
  shared: require('../../shared/splendor'),
  styles: [],
};
