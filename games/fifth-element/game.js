'use strict';

module.exports = {
  id: "fifth",
  name: "The Fifth Element",
  players: "2+ players",
  blurb: "Race to spot the one correct piece in 12 themed sets. Try a solo round or play with friends.",
  icon: "<path d=\"M6.5 3.5h11L21 9l-9 11.5L3 9z\"/><path d=\"M3 9h18M9.5 3.5 12 9l2.5-5.5M12 9v11.5\"/>",
  hue: 275,
  order: 10,
  base: '/games/fifth-element',
  engine: require('./engine'),
  fit: true,
  preferred: true,
  reaction: 'each player’s best correct click',
  catalog({ engine }) {
    if (!engine.THEMES.length) throw new Error('No usable themes');
    return { themes: engine.THEMES, deckSizes: engine.DECK_SIZES };
  },
};
