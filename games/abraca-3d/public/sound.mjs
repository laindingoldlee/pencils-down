// All voice sources stay at their real seats. The board camera can move without
// moving the listener out of their chair. No audio is saved, including replays.
export function azimuth(ids,pid,heading=0){
  const i=ids.indexOf(pid);
  if(i<=0)return 0;
  const angle=-2*Math.PI*i/ids.length;
  return Math.sin(Math.atan2(Math.sin(angle),1-Math.cos(angle))+heading);
}

export function createSound(api,signal,notify){
  let ctx,order=[],match=null,heading=0,armed=false,held=false,joined=false,enabled=true;
  let input,stream,wire,worklet,epoch=0,online=false,live=false;
  const channels=new Map(),muted=new Set(),speaking=new Map();
  function wake(){
    if(signal.aborted)return;
    try{
      ctx??=new AudioContext();
      if(ctx.state==='suspended')ctx.resume().catch(()=>{});
      return ctx;
    }catch{return null;}
  }
  function release(){
    epoch++;held=false;live=false;
    if(input){input.port.onmessage=null;input.disconnect();input=null;}
    wire?.disconnect();wire=null;
    stream?.getTracks().forEach(t=>{t.onended=null;t.stop();});stream=null;
    notify();
  }
  function leave(){
    armed=false;joined=false;release();api.send?.('abListen',null);
    for(const c of channels.values())c.pan.disconnect();
    channels.clear();speaking.clear();
  }
  function subscribe(){
    if(!match||!online||!wake())return;
    joined=true;api.send('abListen',match);notify();
  }
  function spin(){
    for(const [pid,ch] of channels)ch.pan.pan.setTargetAtTime(azimuth(order,pid,heading),ctx.currentTime,.026);
  }
  function receive(id,pid,frame){
    if(!joined||!online||id!==match||muted.has(pid)||order.indexOf(pid)<=0||
       !(frame instanceof ArrayBuffer)||frame.byteLength!==640||ctx?.state!=='running')return;
    let ch=channels.get(pid);
    if(!ch){
      ch={pan:ctx.createStereoPanner(),at:0};ch.pan.connect(ctx.destination);channels.set(pid,ch);spin();
    }
    if(ch.at>ctx.currentTime+.16)return;
    const data=new Int16Array(frame),buffer=ctx.createBuffer(1,320,16000),out=buffer.getChannelData(0);
    let peak=0;
    for(let i=0;i<320;i++){out[i]=data[i]/40960;peak=Math.max(peak,Math.abs(out[i]));}
    if(peak>.012){
      if(!speaking.has(pid))notifySoon(pid);
      speaking.set(pid,performance.now()+260);notify();
    }
    const source=ctx.createBufferSource();source.buffer=buffer;
    source.connect(ch.pan);
    ch.at=ch.at<ctx.currentTime?ctx.currentTime+.05:ch.at;
    source.start(ch.at);ch.at+=.02;
  }
  function notifySoon(pid){
    api.later(()=>{
      if(!speaking.has(pid)||signal.aborted)return;
      if(speaking.get(pid)>performance.now())return notifySoon(pid);
      speaking.delete(pid);notify();
    },285);
  }
  async function press(){
    if(!armed||!joined||!online||held||document.hidden)return;
    const mine=++epoch;
    const valid=()=>mine===epoch&&held&&armed&&joined&&online&&!signal.aborted&&!document.hidden;
    held=true;notify();
    try{
      await ctx.resume();
      worklet??=ctx.audioWorklet.addModule('/games/abraca-3d/capture.js');
      await worklet;
      if(!valid())return;
      const tracks=await navigator.mediaDevices.getUserMedia({audio:{channelCount:1,echoCancellation:true,noiseSuppression:true},video:false});
      if(!valid()){tracks.getTracks().forEach(t=>t.stop());return;}
      stream=tracks;
      for(const t of tracks.getTracks())t.onended=()=>{armed=false;release();};
      wire=ctx.createMediaStreamSource(tracks);
      input=new AudioWorkletNode(ctx,'abraca-input');
      input.port.onmessage=e=>{if(valid())api.sendVolatile('abVoice',match,e.data);};
      wire.connect(input).connect(ctx.destination);live=true;notify();
    }catch{
      if(!valid())return;
      worklet=null;armed=false;release();
      api.toast('無法使用麥克風，請檢查瀏覽器權限。');
    }
  }
  // Short, non-musical contacts. Noise is filtered into a ceramic tap, a
  // wooden die, or the breath of a spell. Vary transients between casts.
  function cue(kind,pid,n=0){
    const master=window.Shared?.volume?.()??.55;
    if(!enabled||!master||ctx?.state!=='running'||signal.aborted||document.hidden)return;
    const burst=(at,seconds,hz,level,q)=>{
      const src=ctx.createBufferSource(),env=ctx.createGain(),pan=ctx.createStereoPanner(),filter=ctx.createBiquadFilter();
      const buffer=ctx.createBuffer(1,Math.floor(ctx.sampleRate*seconds),ctx.sampleRate);
      const x=buffer.getChannelData(0);
      for(let i=0;i<x.length;i++)x[i]=Math.random()*2-1;
      src.buffer=buffer;filter.type='bandpass';filter.frequency.value=hz*(.94+.12*Math.random());filter.Q.value=q;
      pan.pan.value=azimuth(order,pid,heading);
      const t=ctx.currentTime+at;
      env.gain.setValueAtTime(0,t);env.gain.linearRampToValueAtTime(level*master,t+seconds*.08);
      env.gain.exponentialRampToValueAtTime(.0001,t+seconds);
      src.connect(filter).connect(env).connect(pan).connect(ctx.destination);src.start(t);
    };
    if(kind==='miss')return burst(0,.21,310,1.1,1.3);
    if(kind==='roll')for(const at of [0,.11,.18,.23])burst(at,.085,970,.6-at,1.7);
    if(kind==='spell')burst(.045,.5,[0,350,730,3200,1350,5200,3900,510,2400][n],.4,1.2);
    burst(0,.09,1860,.57,2.1);burst(.023,.104,620,.63,1.8);
  }
  const off=api.subscribe?.('abVoice',receive);
  signal.addEventListener('abort',()=>{leave();off?.();ctx?.close().catch(()=>{});},{once:true});
  return {
    wake,press,release,cue,
    sync(g,ids,connected){
      const next=api.local||g.spectator?null:g.match;
      if(match!==next||!connected&&online){
        leave();muted.clear();match=next;
      }
      online=connected;order=ids;spin();
    },
    look(y){if(heading!==y){heading=y;spin();}},
    talking:pid=>pid===order[0]?live:!!speaking.get(pid),
    mute(pid){
      if(muted.has(pid))muted.delete(pid);
      else{muted.add(pid);channels.get(pid)?.pan.disconnect();channels.delete(pid);speaking.delete(pid);}
      notify();
    },
    join(){if(joined)leave();else subscribe();},
    arm(){armed=!armed&&joined;if(!armed)release();notify();},
    get joined(){return joined;},get armed(){return armed;},get held(){return held;},get live(){return live;},
    get muted(){return muted;},get enabled(){return enabled;},set enabled(v){enabled=v;}
  };
}
