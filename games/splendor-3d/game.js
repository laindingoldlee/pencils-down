'use strict';

module.exports = {
  id: "splendor3d",
  name: "3D Splendor",
  players: "2–4 players",
  blurb: "Take a seat in Lantern Bay. Look around, lean over the cards and talk with friends.",
  icon: "<path d=\"M12 2 22 7v10l-10 5-10-5V7zM2 7l10 5 10-5M12 12v10M7 4.5l10 5\"/>",
  hue: 181,
  order: 40,
  base: '/games/splendor/room',
  shared: require('../../shared/splendor'),
  styles: ['table.css'],
  socket: require('./voice'),
  routes(router) {
    const path = require('node:path');
    // Keep source scenes private. The salon uses the denser baked-light rigs.
    const {ids} = require('../../public/foyer/cast');
    for (const file of ['inn.png', ...ids.map(id => id+'.glb')]) {
      const dir = file === 'inn.png' ? 'art' : 'lamp';
      const asset = path.join(__dirname, '../../rooms/lantern-bay/bay', dir, file);
      router.get('/' + file, (_req, res) => res.sendFile(asset, { maxAge: '1h' }));
    }
  },
};
