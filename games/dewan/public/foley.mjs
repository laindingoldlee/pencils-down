import * as T from "three";
// Short non-musical contact noises generated at the audio device's own sample rate.
export function foley(camera,preferences){
  let ctx,master;
  function enable(){
    if(!preferences.sound||!window.AudioContext)return;
    if(!ctx){
      ctx=new AudioContext();master=ctx.createGain();master.gain.value=.36;master.connect(ctx.destination);
    }
    if(ctx.state==='suspended')ctx.resume().catch(()=>{});
  }
  function sound(kind,x,z){
    if(!preferences.sound||!ctx||ctx.state!=='running')return;
    const paper=kind==='card'||kind==='leaf',quiet=kind==='leaf'||kind==='pick';
    const length=quiet ? .085 : paper ? .21 : .125,now=ctx.currentTime;
    const src=ctx.createBufferSource(),buf=ctx.createBuffer(1,Math.ceil(ctx.sampleRate*length),ctx.sampleRate);
    const a=buf.getChannelData(0),freq=(kind==='agent'?295:kind==='troop'?565:870)*(.97+Math.random()*.06);
    let low=0;
    for(let i=0;i<a.length;i++){
      const t=i/ctx.sampleRate,n=Math.random()*2-1;
      low=.67*low+.33*n;
      a[i]=paper?(.26*low+.055*n)*Math.sin(Math.PI*t/length)**2:
       ((.58*Math.sin(6.283*t*freq)+.22*Math.sin(12.85*t*freq))*Math.exp(-51*t)+.66*low*Math.exp(-126*t))*Math.min(1,t*1100);
      if(quiet)a[i]*=.3;
    }
    const delta=new T.Vector3(x||0,0,z||0).sub(camera.position).normalize();
    const pan=ctx.createStereoPanner();
    pan.pan.value=delta.dot(new T.Vector3(1,0,0).applyQuaternion(camera.quaternion));
    src.buffer=buf;src.connect(pan).connect(master);src.start(now);
  }
  return {enable,sound,dispose(){ctx?.close().catch(()=>{})}};
}
