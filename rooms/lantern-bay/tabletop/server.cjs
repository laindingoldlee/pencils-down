'use strict';
const http = require('node:http');
const path = require('node:path');
const os = require('node:os');
const relay = require('../../../voice/relay');
const harbor = require('./harbor.cjs');
const flow = require('./flow.cjs');
const {storage, token, hash, matches} = require('./storage.cjs');
const {filterBoard} = require('./visibility.cjs');

const avatarOK = i => flow.integer(i,0,2);
const seatOK = (i,n) => flow.integer(i,0,n-1);
const fill = (n,x) => Array(n).fill(x);
const unavailable = {error:'Check the invite and private recovery key.'};
const invalidOptions = {error:'Those options are unavailable for this game.'};
const maxSpectators = 12;

function createTable(game, {saveDir, now = Date.now}={}) {
  const {minSeats:min, maxSeats:max, defaultSeats:initial} = game.settings;
  if (!flow.integer(min,1,20) || !flow.integer(max,min,20) || !flow.integer(initial,min,max)) {
    throw RangeError('Expected 1 <= minSeats <= defaultSeats <= maxSeats <= 20');
  }
  const store = storage(game,saveDir);
  function valid(n,s) {
    const unique = a => Array.isArray(a) && new Set(a).size===a.length && a.every(i=>seatOK(i,n));
    const vector = a => Array.isArray(a) && a.length===n;
    const validPlay = p => p && unique(p.done) && unique(p.expired) && vector(p.banks) &&
      p.banks.every(Number.isFinite) && Number.isFinite(p.remaining) && Number.isSafeInteger(p.steps) &&
      Number.isSafeInteger(p.round) && typeof p.board==='object' && p.board &&
      (!game.validateSave || game.validateSave(p.board,n,s.options));
    return flow.integer(n,min,max) && s && flow.options(game,n,s.options) &&
      unique(s.order) && vector(s.order) && vector(s.teams) && unique(s.waiting) && unique(s.bots) && unique(s.formerBots) &&
      vector(s.avatars) && s.avatars.every(v=>avatarOK(v)||v===-1) &&
      vector(s.claims) && s.claims.every(x=>x===null || /^[a-f0-9]{64}$/.test(x)) &&
      Number.isSafeInteger(s.revision) && Number.isSafeInteger(s.history) &&
      validPlay(s.play) && (!s.undo || validPlay(s.undo.play)) && (!s.checkpoint || validPlay(s.checkpoint.play));
  }
  function build(code,n,state) {
    return {code, seats:fill(n,null), observers:new Set(), stamp:now(), nextBot:now()+1100,
      frames:[], botCursor:0, table:state};
  }
  function context(room) {
    const s=room.table;
    return {teams:s.teams,options:s.options,now:now(),turn:flow.summary(room,-1,store.persistent).turn,
      winner:s.play.winner,active:flow.active(room)};
  }
  function view(room,seat,replay=false) {
    const ctx=context(room);
    if (replay) ctx.now=Infinity;
    const state=room.table.play.board;
    const board=seat<0 ? game.publicView(state,ctx) : game.view(state,seat,ctx);
    if (board.components && !replay) {
      for (const item of board.components) {
        if (item?.visibility==='temporary' && Number.isFinite(item.visibleUntil) && item.visibleUntil>ctx.now) {
          room.expires=Math.min(room.expires ?? Infinity,item.visibleUntil);
        }
      }
    }
    const filtered=filterBoard(board,seat,ctx);
    if (Buffer.byteLength(JSON.stringify(filtered))>48*1024) throw Error('Board view too large');
    return filtered;
  }
  function event(room,actor,cue,viewer) {
    if (actor>=0 && game.hideActor?.(room.table.play.board,actor,viewer)) return {actor:-1,cue:''};
    return {actor,cue};
  }
  function snapshot(room,send,actor=-1,cue='',only=null) {
    const s=room.table;
    if (!only) room.expires=Infinity;
    const push=(peer,i)=>{
      if (!peer || (only && only!==peer)) return;
      send(peer,{op:'table',revision:s.revision,avatars:s.avatars,...event(room,actor,cue,i),
        board:view(room,i),session:flow.summary(room,i,store.persistent)});
    };
    room.seats.forEach(push);
    for (const viewer of room.observers) push(viewer,-1);
  }
  function roster(room,send,only=null) {
    const names = room.seats.map((p,i)=>p ? p.nick : room.table.bots.includes(i) ? 'Bot '+(i+1) : '');
    const push=(p,seat)=>{
      if (!p || (only && only!==p)) return;
      send(p,{op:'room',seat,code:room.code,names,spectate:seat<0,token:p.credential});
      if (p.recovered) {
        send(p,{op:'notice',message:'Recovered the previous save after a damaged write.'});
        p.recovered=false;
      }
    };
    room.seats.forEach(push);
    for (const viewer of room.observers) push(viewer,-1);
    snapshot(room,send,-1,'',only);
  }
  function commit(room,actor=-1,cue='') {
    const s=room.table;
    s.revision++;
    if (cue!=='act' && cue!=='avatar') s.play.phase=s.revision;
    if (game.publicView && (cue || s.history<0)) {
      s.history++;
      store.frame(room,{op:'replay',index:s.history,...event(room,actor,cue,-1),
        board:view(room,-1,true),avatars:[...s.avatars]});
    }
    store.save(room);
  }
  function bot(room,seat,enabled) {
    const s=room.table;
    s.bots=s.bots.filter(i=>i!==seat);
    if (enabled) {
      if (!s.formerBots.includes(seat)) s.formerBots.push(seat);
      s.bots.push(seat);
      s.waiting=s.waiting.filter(i=>i!==seat);
    }
    s.avatars[seat]=enabled ? seat%3 : -1;
    s.undo=null;
  }
  function autoBotOrPause(room,seat) {
    const s=room.table;
    if (s.options.disconnect==='bot') bot(room,seat,true);
    else {
      s.avatars[seat]=-1;
      if (s.options.disconnect==='pause' && !s.waiting.includes(seat)) s.waiting.push(seat);
    }
  }
  function authenticated(room,proof) {
    return room.table.claims.findIndex(digest=>matches(digest,proof));
  }
  function openSeat(room) {
    const s=room.table;
    const protect=game.privateSeats!==false || game.hasSecrets?.(s.options);
    const started=s.play.steps>0;
    if (started && s.options.late==='closed') return -1;
    return room.seats.findIndex((_,i)=>!room.seats[i] && !s.bots.includes(i) &&
      (!s.claims[i] || (!protect && i!==0)) &&
      (!started || s.options.late!=='replace' || s.claims[i] || s.formerBots.includes(i)));
  }
  function admit(hello,peer,pool,maxRooms,invite) {
    if (hello.game!==game.id || !avatarOK(hello.avatar)) return {error:'Check game and avatar'};
    let room,seat=-1;
    const creating=hello.op==='create';
    if (creating) {
      if (pool.size>=maxRooms) return {error:'Voice service is full'};
      const n=hello.seats===undefined ? initial : hello.seats;
      if (!flow.integer(n,min,max)) return {error:'Seat count unavailable for this game'};
      const opts=flow.options(game,n,hello.options);
      if (!opts || hello.spectate===true) return invalidOptions;
      let code;
      do { code=invite(); } while (pool.has(code) || store.exists(code));
      room=build(code,n,flow.create(game,n,opts));
      for (const i of room.table.bots) room.table.avatars[i]=i%3;
      seat=0;
    } else if (hello.op==='join' && typeof hello.code==='string' &&
               /^[ABCDEFGHJKLMNPQRSTUVWXYZ23456789]{16}$/.test(hello.code)) {
      room=pool.get(hello.code);
      if (!room) {
        if (!hello.token || hello.spectate || pool.size>=maxRooms) return unavailable;
        const save=store.load(hello.code,valid);
        if (!save) return unavailable;
        room=build(hello.code,save.n,save.state);
        room.recovered=save.recovered;
        peer.recovered=save.recovered;
        if (authenticated(room,hello.token)<0) return unavailable;
        for (let i=0;i<save.n;i++) {
          if (save.state.avatars[i]>=0 && !save.state.bots.includes(i)) autoBotOrPause(room,i);
        }
      }
      if (hello.spectate===true) {
        if (!room.table.options.spectators || room.observers.size>=maxSpectators) return {error:'Spectators unavailable'};
      } else if (hello.token) {
        seat=authenticated(room,hello.token);
        if (seat<0 || room.seats[seat]) return unavailable;
      } else {
        seat=openSeat(room);
        if (seat<0) return {error:'All seats are taken'};
      }
    } else return unavailable;
    peer.nick=hello.name.trim();
    peer.tokens=16;
    peer.updated=now();
    peer.seat=seat;
    if (seat<0) {
      room.observers.add(peer);
      return {room,seat};
    }
    if (room.seats.some(p=>p && p.nick.toLowerCase()===peer.nick.toLowerCase())) {
      return {error:'Choose a different name'};
    }
    const s=room.table;
    const resuming=!creating && Boolean(hello.token);
    peer.credential=resuming ? hello.token : token();
    if (s.bots.includes(seat)) bot(room,seat,false);
    if (!resuming) s.undo=null;
    s.claims[seat]=hash(peer.credential);
    s.avatars[seat]=hello.avatar;
    s.waiting=s.waiting.filter(i=>i!==seat);
    room.seats[seat]=peer;
    try {
      game.enter?.(s.play.board,seat,{avatar:hello.avatar,resuming});
      flow.normalize(room);
      commit(room);
      pool.set(room.code,room);
    } catch (e) {
      room.seats[seat]=null;
      throw e;
    }
    return {room,seat};
  }
  function exit(room,seat) {
    const s=room.table;
    game.exit?.(s.play.board,seat);
    autoBotOrPause(room,seat);
    flow.normalize(room);
    s.undo=null;
    commit(room);
  }
  function tick(room,send) {
    const time=now(), s=room.table;
    if (flow.advance(room,time)) {
      commit(room,-1,'timeout');
      snapshot(room,send,-1,'timeout');
    }
    const expired=game.nextExpiry?.(s.play.board)<=time && game.expire?.(s.play.board,time);
    if (expired || room.expires<=time) {
      s.undo=null;
      commit(room,-1,'expiry');
      snapshot(room,send,-1,'expiry');
    }
    if (time<room.nextBot || !s.bots.length) return;
    const candidates=flow.active(room).filter(i=>s.bots.includes(i));
    if (!candidates.length) return;
    const i=candidates[room.botCursor++%candidates.length];
    room.nextBot=time+({bold:700,balanced:1200,calm:1900}[s.options.personality]);
    // Bots receive the same filtered view as human players.
    const move=game.bot(view(room,i),i,s.options);
    if (flow.apply(room,game,i,move)) {
      commit(room,i,'act');
      snapshot(room,send,i,'act');
    }
  }
  function command(room,seat,peer,msg,send) {
    const s=room.table, time=now();
    peer.tokens=Math.min(16,peer.tokens+(time-peer.updated)/150);
    peer.updated=time;
    if (peer.tokens<1) return;
    peer.tokens--;
    const deny=message=>send(peer,{op:'denied',message});
    const notice=(message,extra)=>send(peer,{op:'notice',message,...extra});
    if (msg?.op==='replay') {
      const frame=store.replay(room,msg.index);
      return frame ? send(peer,frame) : deny('Replay frame unavailable.');
    }
    if (seat<0) return deny('Spectators can only watch.');
    if (msg?.op==='channel') {
      if (typeof msg.team!=='boolean' || (msg.team && s.teams[seat]<0)) return deny('No team channel.');
      peer.teamOnly=msg.team;
      return notice(msg.team ? 'Team voice' : 'Table voice',{team:msg.team});
    }
    if (msg?.op==='wave') {
      if (peer.lastWave!==undefined && time-peer.lastWave<950) return;
      peer.lastWave=time;
      for (const p of [...room.seats,...room.observers]) if (p) send(p,{op:'wave',actor:seat});
      return;
    }
    tick(room,send);
    if (msg?.op==='avatar' && avatarOK(msg.avatar)) s.avatars[seat]=msg.avatar;
    else if (msg?.op==='act') {
      const concurrent=s.options.mode==='simultaneous' && flow.integer(msg.revision,s.play.phase,s.revision);
      if (msg.revision!==s.revision && !concurrent) return deny('Board changed. Choose again.');
      if (!flow.apply(room,game,seat,msg.move)) return deny('That move is unavailable.');
    } else if (msg?.op==='undo') {
      if (msg.revision!==s.revision || s.undo?.actor!==seat || flow.paused(room)) return deny('Cannot undo that action.');
      s.play=s.undo.play;
      s.play.phase=s.revision+1;
      s.undo=null;
    } else if (seat!==0) return deny('Only the host can change this.');
    else if (msg?.op==='save') {
      s.checkpoint={play:structuredClone(s.play),knowledge:s.knowledge};
      commit(room,seat,'save');
      notice(store.persistent ? 'Checkpoint saved.' : 'Checkpoint saved in memory.');
      return snapshot(room,send,seat,'save');
    } else if (msg?.op==='load') {
      if (!s.checkpoint) return deny('No checkpoint yet.');
      if (s.options.undo!=='free' && s.checkpoint.knowledge!==s.knowledge) return deny('New information was revealed.');
      s.play=structuredClone(s.checkpoint.play);
      s.play.phase=s.revision+1;
      s.undo=null;
      flow.normalize(room);
      notice('Checkpoint restored.');
    } else if (msg?.op==='pause') {
      s.paused=!flow.paused(room);
      if (!s.paused) s.waiting=[];
    } else if (msg?.op==='bot') {
      if (!game.bot || !seatOK(msg.seat,room.seats.length) || room.seats[msg.seat] || typeof msg.enabled!=='boolean') {
        return deny('Choose an empty seat.');
      }
      bot(room,msg.seat,msg.enabled);
      flow.normalize(room);
      commit(room,seat,'bot');
      return roster(room,send);
    } else return deny('Unknown action.');
    commit(room,seat,msg.op);
    snapshot(room,send,seat,msg.op);
  }
  function hear(room,from,to) {
    const teams=room.table.teams;
    return !from.teamOnly || (teams[from.seat]>=0 && teams[from.seat]===teams[to.seat]);
  }
  return {maxSeats:max,maxSpectators,admit,exit,roster,command,tick,hear};
}
function attach(server,game=harbor,options={}) {
  return relay(server,{table:createTable(game,options)});
}
module.exports=attach;
if (require.main===module) {
  const game=process.argv[2] ? require(path.resolve(process.argv[2])) : harbor;
  const server=http.createServer((_,res)=>res.end('Lantern Table'));
  const saveDir=process.env.LANTERN_SAVE_DIR || path.join(os.homedir(),'.lantern-table','saves');
  attach(server,game,{saveDir});
  server.listen(Number(process.env.PORT || 3459),process.env.HOST || '127.0.0.1',()=>
    console.log('Lantern Table /',game.id,'on port',server.address().port));
}
