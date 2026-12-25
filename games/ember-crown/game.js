'use strict';

module.exports = {
  id: "ember",
  name: "The Ember Crown",
  players: "3–4 players",
  blurb: "Every rival hides a hand of relics. Scout, spy and steal, then name their whole hand to knock them out.",
  icon: "<path d=\"M3 8.5l4.5 4L12 5l4.5 7.5 4.5-4-2 11H5z\"/><path d=\"M5.5 16.5h13\"/>",
  hue: 18,
  order: 120,
  base: '/games/ember-crown',
  engine: require('./engine'),
  fit: true,
  catalog: ({ art, sounds }) => ({ art, sounds }),
};
