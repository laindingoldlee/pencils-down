'use strict';

module.exports = {
  id: "spell",
  name: "Spellbound Mayhem 咒語大亂鬥",
  players: "2+ players",
  blurb: "看得到別人的符石，卻看不到自己的。猜對就施放咒語，先到目標分數獲勝。",
  icon: "<path d=\"M4 20 15 9M13 7l4 4\"/><path d=\"M18 2.5v3.5M16.25 4.25h3.5M20.5 10v2.5M19.25 11.25h2.5M8.5 3.5v2.5M7.25 4.75h2.5\"/>",
  hue: 318,
  order: 100,
  base: '/games/spellbound',
  engine: require('./engine'),
  fit: true,
};
