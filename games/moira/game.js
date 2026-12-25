'use strict';

module.exports = {
  id: 'moira',
  name: '逆命者：冥界',
  players: '3–6 人',
  blurb: '十二輪後，生死之門將永遠關閉。暗置行動、編織命運，與其他流亡者締約或背叛。',
  icon: '<circle cx="12" cy="12" r="10"/><path d="M6 20v-9a6 6 0 0 1 12 0v9M12 2v5m0 10v5M9 12l3-5 3 5-3 5z"/>',
  order: 108,
  hue: 32,
  base: '/games/moira',
  engine: require('./engine'),
  catalog: () => require('./cards'),
};
