'use strict';
// Unrecorded, match-scoped gestures and PCM. Never trust sender-supplied seats.
module.exports = function attach(socket,context,io){
  let listening=null, lastWave=-Infinity, at=Date.now(), credit=8;
  function seat(match){
    const c=context(), g=c?.room.game;
    if(!g || g.stopped || g.id!=='abraca' || g.match!==match || c.me.bot ||
        !g.order.includes(c.me.pid) || !c.me.sockets.has(socket.id))return;
    return {room:c.room,g,pid:c.me.pid};
  }
  socket.on('abListen',match=>{
    listening=seat(match)?match:null;
    socket.data.abListening=listening;
  });
  function deliver(match,type,frame){
    const c=seat(match);
    if(!c)return;
    const {room,g,pid}=c;
    for(const id of g.order){
      const p=room.players.get(id);
      if(!p||p.bot||(frame&&id===pid))continue;
      for(const sid of p.sockets){
        const s=io.sockets.sockets.get(sid);
        if(s?.data.code!==room.code||s.data.pid!==id)continue;
        if(frame){
          if(s.data.abListening===match)s.volatile.emit(type,match,pid,frame);
        }else s.emit(type,match,pid);
      }
    }
  }
  socket.on('abWave',match=>{
    const now=Date.now();
    if(now-lastWave<1400)return;
    lastWave=now;
    deliver(match,'abWave');
  });
  socket.on('abVoice',(match,packet)=>{
    if(!listening||match!==listening||!Buffer.isBuffer(packet)||packet.length!==640)return;
    const now=Date.now();
    credit=Math.min(8,credit+Math.max(0,now-at)*.055);at=now;
    if(credit<1)return;
    credit--;deliver(match,'abVoice',packet);
  });
};
