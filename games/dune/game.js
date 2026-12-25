'use strict';

module.exports = {
  id: "dune",
  name: "Dune: Imperium",
  players: "2–4 players",
  blurb: "Practice table · Roll for seats and leaders, send agents and fight for Arrakis. Choose Rise of Ix and Immortality independently.",
  icon: "<circle cx=\"15\" cy=\"8\" r=\"4\"/><path d=\"M2 18Q9 7 22 18M2 21Q12 12 22 20M2 14l4-4 2 2\"/>",
  hue: 28,
  order: 20,
  base: '/games/dune',
  engine: require('./engine'),
  routes(router) {
    let preview;
    router.get('/table-3d.html', async (_req, res, next) => {
      try {
        preview ||= require('../../tools/dune/table-3d/standalone.cjs')();
        res.set('Cache-Control', 'no-cache').type('html').send(await preview);
      } catch (error) {
        preview = undefined;
        next(error);
      }
    });
  },
};
