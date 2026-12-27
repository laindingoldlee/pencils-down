// These are short, original dry contact sounds. No networked audio or
// microphone permission is involved. Only the listener hears a local preview.
export function foley(T,camera,preferences,signal){
  const buffers=new Map(),pending=new Map(),last=new Map();
  let ctx,bus,dead=false;
  const levels={card:.62,tile:.66,agent:.7,troop:.59,token:.38,select:.26,adjust:.32,back:.23};
  const sample={card:'card',tile:'tile',agent:'troop',troop:'troop',token:'tile',select:'card',adjust:'troop',back:'tile'};
  async function load(name){
    const src='/games/dune/sounds/'+name+'.wav';
    const response=await fetch(globalThis.practiceAsset?.(src)||src,{signal});
    if(!response.ok||dead)return;
    const buffer=await ctx.decodeAudioData(await response.arrayBuffer());
    if(!dead)buffers.set(name,buffer);
  }
  function enable(){
    if(dead||!preferences.sound||!window.AudioContext)return;
    if(!ctx){
      ctx=new AudioContext();
      bus=ctx.createGain();bus.gain.value=.52;bus.connect(ctx.destination);
      for(const name of new Set(Object.values(sample))){
        pending.set(name,load(name).catch(()=>{}));
      }
    }
    if(ctx.state==='suspended')ctx.resume().catch(()=>{});
  }
  function sound(kind,x,z){
    if(dead||!ctx||!preferences.sound||ctx.state!=='running')return;
    const key=sample[kind]||'tile',now=ctx.currentTime;
    if(now-(last.get(kind)??-1)<.056)return;
    if(!buffers.has(key)){
      // A slow download must never produce a tap several turns later.
      const wait=pending.get(key);
      if(wait)wait.then(()=>{if(!dead&&buffers.has(key)&&ctx.currentTime-now<.1)sound(kind,x,z)});
      return;
    }
    last.set(kind,now);
    const source=ctx.createBufferSource(),level=ctx.createGain(),pan=ctx.createStereoPanner();
    source.buffer=buffers.get(key);
    source.playbackRate.value=({agent:.76,token:1.17,select:1.24,back:.8,adjust:1.16}[kind]||1)*(.97+Math.random()*.06);
    if(Number.isFinite(x)&&Number.isFinite(z)){
      const point=new T.Vector3(x,0,z).project(camera);
      pan.pan.value=Math.min(.82,Math.max(-.82,point.x));
    }
    level.gain.value=levels[kind]??.42;
    source.connect(level).connect(pan).connect(bus);
    source.start(now,0,kind==='adjust'||kind==='agent'?.203:source.buffer.duration);
    source.onended=()=>{source.disconnect();level.disconnect();pan.disconnect()};
  }
  return {enable,sound,apply(){
    if(bus)bus.gain.setTargetAtTime(preferences.sound?.52:0,ctx.currentTime,.008);
  },dispose(){dead=true;buffers.clear();pending.clear();ctx?.close().catch(()=>{})}};
}
