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
    // Reuse the existing offline table's public WebP restorations. These
    // endpoints have no access to the match, hidden piles or player state.
    let preview,fronts;
    router.get('/front/:id.webp',(req,res)=>{
      const id=req.params.id;
      if(!require('./dune-content').definitions.has(id))return res.sendStatus(404);
      fronts ||= require('../../tools/dune/table-3d/build/cards.json');
      const source=fronts[id]?.img;
      if(!source?.startsWith('data:image/webp;base64,'))return res.sendStatus(404);
      res.type('image/webp').set('Cache-Control','public, max-age=300')
        .send(Buffer.from(source.split(',')[1],'base64'));
    });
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
