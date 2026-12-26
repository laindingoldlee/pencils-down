'use strict';

const profile=require('../../rooms/lantern-bay/bay/games/dune/table.json');
module.exports = {
  id: "dune",
  name: "Dune: Imperium",
  players: profile.minSeats+'–'+profile.maxSeats+' players',
  catalog:()=>({cameraFov:profile.cameraFov,camera:profile.camera,rules:profile.rules}),
  blurb: "3D table · Roll for seats and leaders, send agents and fight for Arrakis. Choose Rise of Ix and Immortality independently.",
  icon: "<circle cx=\"15\" cy=\"8\" r=\"4\"/><path d=\"M2 18Q9 7 22 18M2 21Q12 12 22 20M2 14l4-4 2 2\"/>",
  hue: 28,
  order: 20,
  base: '/games/dune',
  engine: require('./engine'),
  socket(socket,context,io) {
    require('./crew.cjs')(socket,context,io);
    let last=0;
    socket.on('dune:history',(match,rev)=>{
      const c=context(),g=c?.room.game;
      if (g?.id!=='dune' || g.match!==match || !Number.isSafeInteger(rev) || Date.now()-last<80) return;
      last=Date.now();
      const frame=module.exports.engine.replay(g,c.me.pid,rev);
      if(frame)socket.emit('dune:frame',frame);
    });
  },
  routes(router) {
    const root=require('node:path').join(__dirname,'../../tools/dune/table-3d');
    const files={'pieces.glb':'blender/Dune-Pieces.glb','boards/boards.json':'pack/boards/boards.json'};
    for(const key of ['base','ix','immortality','both'])files['boards/'+key+'.webp']='build/'+key+'.webp';
    for(const [url,file] of Object.entries(files))router.get('/'+url,(_req,res)=>res.sendFile(file,{root,maxAge:'1h'}));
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
