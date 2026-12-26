import * as T from 'three';
import {GLTFLoader} from '/bay/lib/examples/jsm/loaders/GLTFLoader.js';
import {createChamber} from './chamber.mjs';
import {createBoard} from './board.mjs';
import {createDeal,localPoint} from './deal.mjs';
import {createCrew} from './crew.mjs';
import {Group,Tween,Easing} from '@tweenjs/tween.js';
import {animate} from 'animejs';

export function seatsFor(n){
  const list=[{x:0,z:92,yaw:0},{x:-108,z:0,yaw:-Math.PI/2},
    {x:0,z:-92,yaw:Math.PI},{x:108,z:0,yaw:Math.PI/2}];
  return n===2?[list[0],list[2]]:n===3?[list[0],list[1],list[3]]:list;
}
// Short non-musical contact noises generated at the audio device's own sample rate.
function foley(camera,preferences){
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
    const paper=kind==='card',length=paper?.21:.125,now=ctx.currentTime;
    const src=ctx.createBufferSource(),buf=ctx.createBuffer(1,Math.ceil(ctx.sampleRate*length),ctx.sampleRate);
    const a=buf.getChannelData(0),freq=(kind==='agent'?295:kind==='troop'?565:870)*(.97+Math.random()*.06);
    let low=0;
    for(let i=0;i<a.length;i++){
      const t=i/ctx.sampleRate,n=Math.random()*2-1;
      low=.67*low+.33*n;
      a[i]=paper?(.26*low+.055*n)*Math.sin(Math.PI*t/length)**2:
       ((.58*Math.sin(6.283*t*freq)+.22*Math.sin(12.85*t*freq))*Math.exp(-51*t)+.66*low*Math.exp(-126*t))*Math.min(1,t*1100);
    }
    const delta=new T.Vector3(x||0,0,z||0).sub(camera.position).normalize();
    const pan=ctx.createStereoPanner();
    pan.pan.value=delta.dot(new T.Vector3(1,0,0).applyQuaternion(camera.quaternion));
    src.buffer=buf;src.connect(pan).connect(master);src.start(now);
  }
  return {enable,sound,dispose(){ctx?.close().catch(()=>{})}};
}

export async function mount({api,host,g,pid,preferences,choose,mode,onMicChange,signal,fail}){
  const profile=api.catalog?.dune;
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(52,1,2.3,2800);
  const renderer=new T.WebGPURenderer({forceWebGL:true,antialias:true,alpha:false,powerPreference:'high-performance'});
  const canvas=renderer.domElement;
  canvas.tabIndex=0;canvas.setAttribute('aria-label','Dune table. Drag to look, wheel to zoom, press B for board or H for hand.');
  const seats=seatsFor(g.players.filter(p=>!p.rival).length),tweens=new Group();
  const audio=foley(camera,preferences);
  let reduced=preferences.reduced,board,deal,room,crew,previous=null,dead=false,t0=0,frameID,observer,dirty=true,noCue=true;
  let modeName=g.phase==='draft'?'draft':'seat',slot=0,current=g,selected=[],moving,focus,zoom=1,lookX=0,lookY=0;
  let target=new T.Vector3(),touch=null,lastPaint=0;
  function dispose(){
    if(dead)return;
    dead=true;observer?.disconnect();cancelAnimationFrame(frameID);
    signal.removeEventListener('abort',dispose);
    tweens.removeAll();canvas.remove();audio.dispose();
    for(const part of [deal,board,crew,room,renderer])try{part?.dispose()}catch(e){console.warn(e)}
  }
  const controller=new AbortController();
  const listen=(el,type,fn,options={})=>el.addEventListener(type,fn,{...options,signal:controller.signal});
  signal.addEventListener('abort',()=>{controller.abort();dispose()},{once:true});
  const draw=()=>{dirty=true};
  try{
    await renderer.init();
    if(signal.aborted){dispose();return}
    renderer.toneMapping=T.NoToneMapping;
    const common={THREE:T,GLTFLoader,scene,renderer,g,pid,camera,seats,api,sound:audio.sound,draw,onMicChange};
    const parts=await Promise.allSettled([createChamber(T,GLTFLoader,scene,renderer,preferences.quality),
      createBoard(common),createCrew(common)]);
    [room,board,crew]=parts.map(x=>x.value);
    if(signal.aborted){for(const a of [room,board,crew])a?.dispose();return}
    for(const res of parts)if(res.status==='rejected')throw res.reason;
    deal=createDeal({...common,positions:board.positions});
    host.prepend(canvas);
    const tip=host.querySelector('.dc-tip');
    function targetPose(){
      const seat=seats[slot]||seats[0],here=(...args)=>localPoint(seat,...args);
      const portrait=camera.aspect<.98;
      const widthAdj=Math.min(3.9,Math.max(1,1.42/camera.aspect));
      const position=(x,y,z)=>new T.Vector3(x,y,z);
      if(modeName==='angle')return [position(170,122,184),position(0,0,0),portrait?84:47];
      if(modeName==='room')return [position(0,58,595),position(0,-15,0),portrait?65:42];
      if(modeName==='market')return [position(0,46*widthAdj*(portrait?1.48:1),-12),position(0,0,-44),58];
      if(modeName==='lab')return [position(-58,portrait?96:65,14),position(-51,0,-1),57];
      if(modeName==='hand')return [here(0,27*(portrait?2.15:1),2),here(0,0,-17.5),52];
      if(modeName==='draft')return [position(0,82*widthAdj,10),position(0,0,0),51];
      if(modeName==='board')return [position(0,101*widthAdj,17),position(0,0,-4),55];
      if(modeName==='survey')return [position(0,191*widthAdj,45),position(0,0,0),57];
      if(modeName==='focus'&&focus)return [focus.clone().add(here(0,22,16).sub(here(0,0,0))),focus.clone(),49];
      return [here(0,55,27),here(0,0,-61),portrait?77:(profile?.cameraFov||66)];
    }
    function setCamera(){
      camera.lookAt(target);
      camera.rotateY(lookX);camera.rotateX(lookY);
      camera.zoom=zoom;camera.updateProjectionMatrix();camera.updateMatrixWorld();
      draw();
    }
    function view(which,instant=false){
      if(which.startsWith('seat-')){
        slot=Number(which.slice(5))-1;which='guest';
      }
      if(which==='seat'||which==='hand')slot=Math.max(0,(current.players.find(p=>p.pid===pid)?.seat||1)-1);
      modeName=which;mode(which);zoom=1;lookX=lookY=0;
      const [pos,end,fov]=targetPose();
      const start=camera.position.clone(),a=target.clone(),old=camera.fov;
      if(moving){moving.stop();tweens.remove(moving);moving=null}
      function shift(t){
        camera.position.lerpVectors(start,pos,t);target.lerpVectors(a,end,t);
        camera.fov=old+(fov-old)*t;setCamera();
      }
      if(instant||preferences.reduced||!previous)return shift(1);
      moving=new Tween({t:0},tweens).to({t:1},which==='room'?920:1000*(profile?.camera.transition||.49))
        .easing(Easing.Cubic.InOut).onUpdate(v=>shift(v.t)).start();
    }
    function resize(){
      if(dead)return;
      const w=host.clientWidth||innerWidth,h=host.clientHeight||innerHeight;
      renderer.setPixelRatio(Math.min(devicePixelRatio,preferences.quality==='low'?.9:1.65,Math.sqrt(3300000/(w*h))));
      renderer.setSize(w,h,false);camera.aspect=w/h;view(modeName,true);
    }
    observer=new ResizeObserver(resize);observer.observe(host);
    const ray=new T.Raycaster();
    function pick(e){
      const rect=canvas.getBoundingClientRect();
      ray.setFromCamera(new T.Vector2(2*(e.clientX-rect.left)/rect.width-1,1-2*(e.clientY-rect.top)/rect.height),camera);
      return ray.intersectObjects([...deal.targets,...board.targets],false).find(i=>i.object.parent?.visible!==false);
    }
    function click(e,inspect=false){
      const hit=pick(e);if(!hit)return;
      const d=hit.object.userData;
      if(inspect){
        focus=hit.object.getWorldPosition(new T.Vector3());
        view('focus');return;
      }
      if(d.action)choose(...d.action);
      else if(d.space)choose('space',d.space);
      else if(d.title)api.toast(d.title);
    }
    listen(window,'pointerdown',audio.enable,{capture:true});
    listen(window,'keydown',audio.enable);
    listen(canvas,'pointerdown',e=>{
      if(e.button!==0)return;
      canvas.setPointerCapture(e.pointerId);touch={id:e.pointerId,x:e.clientX,y:e.clientY,a:lookX,b:lookY,at:performance.now()};
      tip.hidden=true;
    });
    listen(canvas,'pointermove',e=>{
      if(touch&&touch.id===e.pointerId){
        const dx=e.clientX-touch.x,dy=e.clientY-touch.y;
        if(Math.hypot(dx,dy)>5)touch.drag=true;
        if(touch.drag){
          if(moving){moving.stop();tweens.remove(moving);moving=null}lookX=touch.a+dx*.004/zoom;
          lookY=T.MathUtils.clamp(touch.b+dy*.0038/zoom,-1.05,1.45);setCamera();
        }return;
      }
      const hit=pick(e),d=hit?.object.userData;
      canvas.style.cursor=d?'pointer':'grab';
      tip.hidden=!d?.title&&!d?.space;
      if(!tip.hidden){
        tip.textContent=d.title||d.space;
        tip.style.left=Math.max(5,Math.min(innerWidth-tip.offsetWidth-8,e.clientX+14))+'px';
        tip.style.top=Math.max(4,e.clientY-42)+'px';
      }
    });
    listen(canvas,'pointerleave',()=>tip.hidden=true);
    listen(canvas,'pointercancel',()=>touch=null);
    listen(canvas,'pointerup',e=>{
      if(touch?.id!==e.pointerId)return;
      const t=touch;touch=null;
      if(!t.drag){tip.hidden=true;click(e,performance.now()-t.at>500)}
    });
    listen(canvas,'contextmenu',e=>{e.preventDefault();click(e,true)});
    function magnify(f){zoom=T.MathUtils.clamp(zoom*f,profile?.camera.minZoom||.7,profile?.camera.maxZoom||4.5);setCamera()}
    listen(canvas,'wheel',e=>{e.preventDefault();magnify(Math.exp(-e.deltaY*.0014))},{passive:false});
    listen(window,'keydown',e=>{
      if(e.ctrlKey||e.metaKey||e.altKey||e.repeat||document.querySelector('dialog[open]')||e.target.matches?.('input,textarea,select,[contenteditable]'))return;
      const destination={b:'board',h:'hand',m:'market',s:'seat',r:'room',f:'survey',Escape:'seat'}[e.key];
      if(destination){e.preventDefault();view(destination)}
      if(['+','=','-'].includes(e.key))magnify(e.key==='-'?.8:1.25);
    });
    const off=api.subscribe('disconnect',()=>{noCue=true;crew.mic(false)});controller.signal.addEventListener('abort',off,{once:true});
    listen(canvas,'webglcontextlost',e=>{e.preventDefault();if(!dead)fail(new Error('Graphics context lost'))});
    function sync(viewState,list){
      if(dead)return;
      const old=previous;current=viewState;selected=list;
      const snapped=!reduced&&preferences.reduced;
      reduced=preferences.reduced;
      if(snapped)view(modeName,true);
      const changed=snapped||!old||old.rev!==current.rev||!!old.replay!==!!current.replay;
      const fresh=old&&!noCue&&current.rev===old.rev+1&&!current.replay&&!old.replay&&current.cue?.rev===current.rev&&api.S.connected;
      if(changed){
        const motion=fresh&&!preferences.reduced;
        board.sync(current,!!motion);deal.sync(current,!!motion,old);
        if(fresh&&['place','buy','deploy','reveal','leader'].includes(current.cue.kind))crew.gesture(current.cue.pid);
        if(!old||old.phase==='draft'&&current.phase!=='draft')view(current.phase==='draft'?'draft':'seat',!old||!fresh);
        if(old&&current.phase==='draft'&&old.phase!=='draft')view('draft',true);
        if(fresh&&current.cue.pid===pid&&current.phase==='buy'&&old.phase!=='buy')view('market');
        if(fresh&&current.phase==='agent'&&old.phase==='buy'&&old.turn===pid)view('seat');
      }
      crew.sync(current);deal.select(list);
      const valid=current.moves.filter(m=>m.kind==='place'&&list.length===m.indices.length&&list.every(i=>m.indices.includes(i)));
      board.highlight([...new Set(valid.map(m=>m.space))]);
      if(current!==old&&api.S.connected)noCue=false;
      previous=current;draw();
    }
    function tick(ms){
      if(dead)return;
      try{
        const dt=Math.min(.09,(ms-t0)/1000);t0=ms;
        const active=tweens.getAll().length || !preferences.reduced || crew.micOn;
        if(!document.hidden&&(dirty||active||ms-lastPaint>250)){
          lastPaint=ms;
          tweens.update(ms,false);board.update(ms*.001,dt);deal.update();
          room.update(ms*.001);crew.show(modeName!=='room');crew.update(ms*.001,dt,['room','survey','guest','angle'].includes(modeName),preferences.reduced);
          renderer.render(scene,camera);dirty=false;
        }
        frameID=requestAnimationFrame(tick);
      }catch(e){fail(e)}
    }
    resize();sync(g,[]);tick(performance.now());
    if(!preferences.reduced)animate(canvas,{opacity:[.1,1],duration:340});
    return {sync,view,crew,magnify,draw,dispose:()=>{controller.abort();dispose()}};
  }catch(e){controller.abort();dispose();throw e}
}
