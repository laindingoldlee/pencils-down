'use strict';

const table=require('../../rooms/lantern-bay/bay/games/abraca-3d/table.json');
module.exports = {
  socket: require('./seat-channel'),
  id: 'abraca', name: '出包魔法師 3D', players: table.minSeats+'–'+table.maxSeats+' 人',
  blurb: '在林間女巫小屋裡猜出背向自己的咒語，連鎖施法，搶先登上第八層。',
  icon: '<path d="M3 21 16 8m-9 9-2-2m10-1 1.6 3.4L20 19l-3.4 1.6L15 24l-1.6-3.4L10 19l3.4-1.6zM6 2l1.4 3.6L11 7 7.4 8.4 6 12 4.6 8.4 1 7l3.6-1.4zM19 1v6m-3-3h6"/>',
  order: 105, hue: 264, base: '/games/abraca-3d', engine: require('./engine')
};
