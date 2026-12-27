'use strict';
const profile=require('../../rooms/lantern-bay/bay/games/dewan/table.json');
const engine=require('./engine');
module.exports={
 id:'dewan',name:'Dewan',players:profile.minSeats+'–'+profile.maxSeats+' players',engine,
 blurb:'Explore a changing landscape. Trade terrain cards for routes, pitch camps and complete illustrated stories in a cliffside lodge.',
 order:21,hue:167,icon:'<path d="M2 20 12 3l10 17H2Zm6 0 4-7 4 7M6 13h12"/>',base:'/games/dewan',
 catalog:()=>({rules:profile.rules,camera:profile.camera,motion:profile.motion}),
 socket(socket,context,io){
  require('./crew.cjs')(socket,context,io);
  let last=0;
  socket.on('dewan:history',(id,rev)=>{
   const c=context(),g=c?.room.game;
   if(g?.id!=='dewan'||id!==g.match||!Number.isSafeInteger(rev)||Date.now()-last<40)return;
   last=Date.now();const frame=engine.replay(g,c.me.pid,rev);
   if(frame)socket.emit('dewan:frame',frame);
  });
 }
};
