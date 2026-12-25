/* Optional table audio. Only the occupied seats of this match can subscribe.
   Capture exists only during an explicitly armed push-to-talk gesture. */
export default (api,match,signal)=>{
 let ctx,worklet,stream,source,input,listening=false,armed=false,down=false,dead=false;
 let turn=0,slots={},generation=0,menuBtn,panel,live,dialog,lastConnection=false;
 const blocked=new Set(),channels=new Map(),busy=new Map();
 const on=(t,e,f)=>t.addEventListener(e,f,{signal});
 const active=()=>api.st?.game?.match===match&&api.S.connected&&!dead;
 function rotate(ch,offset){
   const angle=(offset-1)*.88-turn;
   ch.pan.pan.setTargetAtTime(Math.sin(angle)*.94,ctx.currentTime,.026);
   ch.filter.frequency.setTargetAtTime(11500-7100*Math.max(0,-Math.cos(angle)),ctx.currentTime,.04);
 }
 function channel(pid){
   let ch=channels.get(pid);
   if(!ch){
     ch={pan:ctx.createStereoPanner(),filter:ctx.createBiquadFilter(),volume:ctx.createGain(),next:0};
     ch.volume.gain.value=.8;
     ch.pan.connect(ch.filter).connect(ch.volume).connect(ctx.destination);
     rotate(ch,slots[pid]);channels.set(pid,ch);
   }
   return ch;
 }
 function receive(id,pid,buf){
   if(!listening||!active()||id!==match||blocked.has(pid)||!Object.hasOwn(slots,pid)||!(buf instanceof ArrayBuffer)||buf.byteLength!==640||ctx.state!=='running')return;
   const ch=channel(pid),t=ctx.currentTime;
   if(ch.next>t+.16)return;
   const frame=ctx.createBuffer(1,320,16000),out=frame.getChannelData(0),pcm=new Int16Array(buf);
   let peak=0;
   for(let i=0;i<320;i++){out[i]=pcm[i]/32768;peak=Math.max(peak,Math.abs(out[i]));}
   if(peak>.01)busy.set(pid,performance.now()+280);
   const track=ctx.createBufferSource();track.buffer=frame;
   track.connect(ch.pan);track.start(ch.next<t?t+.055:ch.next);
   ch.next=(ch.next<t?t+.055:ch.next)+.02;
 }
 const unlisten=api.subscribe('seatVoice', receive);
 function refresh(){
   if(!menuBtn)return;
   menuBtn.textContent=down&&stream?'Live · V':armed?'Mic · V':listening?'Listening':'Voice';
   menuBtn.classList.toggle('lb-hot',!!(down&&stream));
   if(live)live.hidden=!armed;
   if(live)live.textContent=down?(stream?'Live · release to stop':'Starting microphone…'):'Hold to talk · V';
   if(!panel)return;
   panel.querySelector('.lb-join').textContent=listening?'Leave voice':'Join voice';
   panel.querySelector('.lb-arm').disabled=!listening;
   panel.querySelector('.lb-arm').textContent=armed?'Disable mic':'Enable mic';
   panel.querySelector('output').textContent=armed?'Hold V or the talk button to speak.':listening?'Listening only. Your mic is off.':'Voice and microphone are off.';
 }
 function release(){
   generation++;down=false;
   if(input){input.port.onmessage=null;input.disconnect();input=null;}
   if(source){source.disconnect();source=null;}
   if(stream){for(const t of stream.getTracks())t.stop();stream=null;}
   refresh();
 }
 function disarm(){armed=false;release()}
 function leave(){
   disarm();listening=false;
   api.send('seatListen', null);
   for(const ch of channels.values())ch.volume.disconnect();
   channels.clear();busy.clear();refresh();
 }
 async function start(){
   if(!armed||!active()||down||document.hidden)return;
   const g=++generation;
   down=true;refresh();
   try{
    await ctx.resume();
    if(!ctx.audioWorklet||!navigator.mediaDevices)throw Error('Use HTTPS and a browser with microphone support.');
    worklet??=ctx.audioWorklet.addModule('/games/splendor/room/capture.js?v=room-1');
    await worklet;
    if(g!==generation||!armed||!active())return;
    const result=await navigator.mediaDevices.getUserMedia({audio:{channelCount:1,echoCancellation:true,noiseSuppression:true},video:false});
    if(g!==generation||!armed||!active()||document.hidden){result.getTracks().forEach(t=>t.stop());return;}
    stream=result;
    for(const t of stream.getTracks())t.onended=disarm;
    source=ctx.createMediaStreamSource(stream);
    input=new AudioWorkletNode(ctx,'seat-input');
    input.port.onmessage=e=>{
     if(g===generation&&active()&&down&&armed&&listening&&!document.hidden)api.sendVolatile('seatVoice', match,e.data);
    };
    source.connect(input).connect(ctx.destination);
    refresh();
   }catch(err){
    if(g!==generation)return;
    disarm();worklet=null;
    api.toast('Microphone unavailable. Check your browser permissions.');
   }
 }
 on(window,'keydown',e=>{
  if(e.code==='KeyV'&&!e.ctrlKey&&!e.metaKey&&!e.altKey&&!e.repeat&&!e.target.closest('input,textarea,[contenteditable]')&&armed){e.preventDefault();start()}
 });
 on(window,'keyup',e=>{if(e.code==='KeyV')release()});
 on(window,'blur',disarm);
 on(document,'visibilitychange',()=>{if(document.hidden)disarm()});
 on(window,'pagehide',leave);
 function mount(menu,st,places){
   slots=places;
   if(lastConnection&&!api.S.connected)leave();
   lastConnection=api.S.connected;
   menuBtn=document.createElement('button');menuBtn.className='lb-voice sj-btn';menu.prepend(menuBtn);
   if(!panel){
    panel=document.createElement('aside');panel.className='lb-call';panel.hidden=true;
    panel.innerHTML='<header>Table voice<button class="lb-close" aria-label="Close voice panel">×</button></header><p>Join to hear this game’s seated players. Hold V to talk after enabling the mic.</p><button class="lb-join"></button> <button class="lb-arm"></button><output></output><div class="lb-people"></div><small>Audio passes through the room server. Headphones recommended. Switching tabs disarms your mic.</small>';
    panel.querySelector('.lb-close').onclick=()=>panel.hidden=true;
    panel.querySelector('.lb-join').onclick=async()=>{
     if(listening)return leave();
     try{
      ctx??=new AudioContext({latencyHint:'interactive'});
      await ctx.resume();
      if(!active())return;
      api.send('seatListen', match);listening=true;refresh();
     }catch{api.toast('Audio unavailable on this device.')}
    };
    panel.querySelector('.lb-arm').onclick=()=>{
     if(armed)return disarm();
     if(listening){armed=true;refresh();}
    };
    live=document.createElement('button');live.className='lb-ptt';
    live.onpointerdown=e=>{live.setPointerCapture(e.pointerId);start()};
    live.onlostpointercapture=live.onpointerup=live.onpointercancel=release;
   }
   const root=menu.closest('.lb-room');
   root.append(panel,live);
   menuBtn.onclick=()=>{panel.hidden=!panel.hidden;refresh()};
   const rows=panel.querySelector('.lb-people');
   rows.replaceChildren();
   for(const [pid,i] of Object.entries(places)){
     const p=st.players.find(x=>x.pid===pid);
     if(!p||p.bot)continue;
     const row=document.createElement('p'), button=document.createElement('button');
     row.textContent=['Left','Across','Right'][i]+' · '+p.name+' ';
     button.textContent=blocked.has(pid)?'Unmute':'Mute';
     button.onclick=()=>{
      if(blocked.has(pid))blocked.delete(pid);else blocked.add(pid);
      const ch=channels.get(pid);if(ch)ch.volume.gain.value=blocked.has(pid)?0:.8;
      button.textContent=blocked.has(pid)?'Unmute':'Mute';
     };
     row.append(button);rows.append(row);
   }
   if(!rows.childElementCount)rows.textContent='No other human players at this table.';
   refresh();
 }
 return {mount,speaking:pid=>pid===api.st?.you?!!stream:!blocked.has(pid)&&busy.get(pid)>performance.now(),
   orient(yaw,places){slots=places;if(turn===yaw)return;turn=yaw;for(const [pid,ch] of channels)rotate(ch,slots[pid]);},
   stop(){dead=true;leave();unlisten();if(ctx)ctx.close().catch(()=>{});panel?.remove();live?.remove();}
 };
};
