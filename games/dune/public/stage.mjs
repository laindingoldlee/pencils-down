import * as T from 'three';
import {GLTFLoader} from '/bay/lib/examples/jsm/loaders/GLTFLoader.js';
import {createChamber} from './chamber.mjs';
import {createBoard} from './board.mjs';
import {createDeal,localPoint} from './deal.mjs';
import {createCrew} from './crew.mjs';
import {createLens} from './lens.mjs';
import {foley} from './foley.mjs';
import {Group} from '@tweenjs/tween.js';
import {animate} from 'animejs';

export function seatsFor(n){
  const list=[{x:0,z:92,yaw:0},{x:-108,z:0,yaw:-Math.PI/2},
    {x:0,z:-92,yaw:Math.PI},{x:108,z:0,yaw:Math.PI/2}];
  return n===2?[list[0],list[2]]:n===3?[list[0],list[1],list[3]]:list;
}
export async function mount({api,host,g,pid,preferences,choose,mode,inspectInfo,onMicChange,signal,fail}){
  const profile=api.catalog?.dune;
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(52,1,2.3,2800);
  const renderer=new T.WebGPURenderer({forceWebGL:true,antialias:true,alpha:false,powerPreference:'high-performance'});
  const canvas=renderer.domElement;
  canvas.tabIndex=0;canvas.setAttribute('aria-label','Dune table. Drag to pan, wheel or pinch to zoom, right-drag to orbit. B for board, F for the table, H for your hand.');
  const seats=seatsFor(g.players.filter(p=>!p.rival).length),tweens=new Group();
  const audio=foley(T,camera,preferences,signal);
  let reduced=preferences.reduced,board,deal,room,crew,previous=null,dead=false,t0=0,frameID,observer,dirty=true,noCue=true;
  let current=g,lens,lastPaint=0,animateUntil=0;
  let modeName=g.phase==='draft'?'draft':'board';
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
    deal=createDeal({...common,positions:board.positions,atelier:board.atelier});
    host.prepend(canvas);
    const tip=host.querySelector('.dc-tip'),ray=new T.Raycaster(),mouse=new T.Vector2();
    const aim=host.querySelector('.dc-aim');
    const marker=host.querySelector('.dc-marker'),markAt=new T.Vector3();
    // Project the real object, including its current stack height. This
    // marker has no hit target, so every tap still goes through raycasting.
    function pointOut(){
      if(!marker)return;
      const step=current.lesson;
      let point,label,pad=0;
      if(step==='city'){
        point=board.positions.get('Arrakeen');label='Arrakeen';pad=point?.d/2;
      }else if(step==='buy'){
        const card=deal.targets.find(m=>m.userData.action?.[1]==='reserve liaison');
        if(card){point=card.getWorldPosition(markAt);pad=7.2;label='Arrakis Liaison'}
      }else if(step==='deploy'){
        const cube=board.targets.find(m=>m.userData.pid===pid&&m.userData.zone==='garrison');
        if(cube){point=cube.position;pad=cube.scale.z/2;label=preferences.zh?'點選部隊':'Tap a troop'}
      }
      if(!point||blocked()){marker.hidden=true;return}
      const at=lens.project(point),top=lens.project({x:point.x,y:point.y,z:point.z-pad});
      const x=at.x,y=at.y-Math.abs(at.y-top.y)-12;
      marker.hidden=!at.visible||y<58||x<44||x>canvas.clientWidth-44;
      if(!marker.hidden){
        if(marker.textContent!==label)marker.textContent=label;
        marker.style.transform='translate('+x.toFixed(1)+'px,'+y.toFixed(1)+'px) translate(-50%,-100%)';
      }
    }
    const blocked=()=>!!host.parentElement.querySelector('dialog[open]');
    function pick(e){
      const rect=canvas.getBoundingClientRect();
      mouse.set(2*(e.clientX-rect.left)/rect.width-1,1-2*(e.clientY-rect.top)/rect.height);
      ray.setFromCamera(mouse,camera);
      // Board proxies are separate from the draw graph. In the draft only
      // the actual leader plates are interactive, never the spaces below.
      const list=current.phase==='draft'?deal.targets:deal.targets.concat(board.targets);
      return ray.intersectObjects(list,false).find(i=>i.object.parent?.visible!==false)?.object;
    }
    let over=null;
    function hover(e){
      const hit=e&&!blocked()?pick(e):null,d=hit?.userData;
      if(hit!==over){
        board.hover?.(hit);deal.hover?.(hit);over=hit;
        tip.hidden=!d?.title&&!d?.space;
        if(!tip.hidden)inspectInfo?inspectInfo(tip,d,current):tip.textContent=d.title||d.space;
      }
      if(!hit){tip.hidden=true;tip.replaceChildren()}
      canvas.style.cursor=hit?'pointer':'grab';
      if(e&&!tip.hidden){
        const r=canvas.getBoundingClientRect(),x=e.clientX-r.left,y=e.clientY-r.top;
        tip.style.left=Math.max(6,x+tip.offsetWidth+20>r.width?x-tip.offsetWidth-14:x+16)+'px';
        tip.style.top=Math.max(6,Math.min(r.height-tip.offsetHeight-8,y-tip.offsetHeight*.56))+'px';
      }
      if(!aim)return;
      const start=host.parentElement.querySelector('.dc-hand [aria-pressed=true]');
      const active=start&&d?.space&&current.moves.some(m=>m.kind==='place'&&m.space===d.space&&
        m.indices.length===selected.length&&selected.every(i=>m.indices.includes(i)));
      aim.toggleAttribute('hidden',!active);
      if(active){
        const a=start.getBoundingClientRect(),sx=a.left+a.width/2,sy=a.top+6;
        const end=lens.project(board.positions.get(d.space));
        if(!end?.visible){aim.setAttribute('hidden','');return}
        const mid=(end.y+sy)/2;
        const curve='M'+sx+' '+sy+' Q'+(sx*.35+end.x*.65)+' '+(mid-52)+' '+end.x+' '+end.y;
        for(const path of aim.querySelectorAll('path'))path.setAttribute('d',curve);
        aim.querySelector('circle').setAttribute('cx',end.x);
        aim.querySelector('circle').setAttribute('cy',end.y);
      }
    }
    function click(e,inspect=false){
      const hit=pick(e);hover(null);
      if(!hit)return;
      const d=hit.userData;
      if(inspect){lens.inspect(hit);return}
      if(['garrison','hangar','preview'].includes(d.zone)&&d.pid===pid&&choose('unit',d))return;
      if(d.action)choose(...d.action);
      else if(d.space)choose('space',d.space);
      else if(d.pid)choose('panel','p-'+d.pid);
      else if(d.title)api.toast(d.title);
    }
    listen(window,'pointerdown',audio.enable,{capture:true});
    listen(window,'keydown',audio.enable,{capture:true});
    lens=createLens({T,camera,canvas,seats,localPoint,board,deal,pid,profile,preferences,draw,tweens,
      mode:k=>{modeName=k;mode(k)},getState:()=>current,listen,hover,click,blocked});
    let selected=[];
    function resize(){
      if(dead)return;
      const w=host.clientWidth||innerWidth,h=host.clientHeight||innerHeight;
      renderer.setPixelRatio(Math.min(devicePixelRatio,preferences.quality==='low'?1:1.75,Math.sqrt(3150000/(w*h))));
      renderer.setSize(w,h,false);lens.resize(w,h);
    }
    observer=new ResizeObserver(resize);observer.observe(host);
    const off=api.subscribe('disconnect',()=>{noCue=true;lens.cancelGesture();hover(null);crew.mic(false)});controller.signal.addEventListener('abort',off,{once:true});
    listen(canvas,'webglcontextlost',e=>{e.preventDefault();if(!dead)fail(new Error('Graphics context lost'))});
    function sync(viewState,list,layout={}){
      if(dead)return;
      const old=previous;current=viewState;
      const snapped=!reduced&&preferences.reduced;
      reduced=preferences.reduced;audio.apply();
      const privateHand=q=>!!q?.players.find(p=>p.pid===pid)?.hand;
      const changed=snapped||!old||old.rev!==current.rev||!!old.replay!==!!current.replay||
        old.lesson!==current.lesson||privateHand(old)!==privateHand(current);
      const fresh=old&&!noCue&&current.rev===old.rev+1&&!current.replay&&!old.replay&&!current.lesson&&!old.lesson&&
        current.cue?.rev===current.rev&&api.S.connected;
      const demonstration=!!old?.lesson&&!!current.lesson&&current.rev===old.rev+1;
      if(changed||blocked()||!list.every((i,j)=>i===selected[j])||list.length!==selected.length){
        lens.cancelGesture();hover(null);
      }
      selected=[...list];
      lens.setLayout(layout,snapped||!old);
      if(changed){
        const motion=(fresh||demonstration)&&!reduced;
        board.sync(current,!!motion);deal.sync(current,!!motion,old);
        if(motion)animateUntil=performance.now()+2030;
        if(fresh&&['place','buy','deploy','reveal','leader'].includes(current.cue.kind))crew.gesture(current.cue.pid);
        if(!old||old.phase==='draft'&&current.phase!=='draft')lens.view(current.phase==='draft'?'draft':'board',!old||!fresh);
        if(old&&current.phase==='draft'&&old.phase!=='draft')lens.view('draft',true);
        if(snapped&&lens.moving)lens.view(modeName,true);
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
        // The board is still when nobody moves. Repaint sculpted pieces and
        // visible avatars, never burn a full GPU loop under a static top view.
        const overview=['room','survey','guest','angle'].includes(modeName);
        const actors=overview||modeName==='seat'||modeName==='hand';
        const busy=lens.moving||ms<animateUntil;
        const idle=(!reduced&&actors)||crew.micOn;
        if(!document.hidden&&(dirty||busy||idle&&ms-lastPaint>32)){
          lastPaint=ms;dirty=false;
          tweens.update(ms,false);board.update(ms*.001,dt);deal.update();
          room.update(ms*.001);crew.show(modeName!=='room');crew.update(ms*.001,dt,overview,reduced);
          renderer.render(scene,camera);
          pointOut();
        }else if(!busy){
          // Update the timeline only. The next placement must start at the
          // current time even after minutes of reading cards in overhead.
          board.update(ms*.001,0);
        }
        frameID=requestAnimationFrame(tick);
      }catch(e){fail(e)}
    }
    resize();sync(g,[]);tick(performance.now());
    if(!preferences.reduced)animate(canvas,{opacity:[.1,1],duration:310});
    return {sync,view:lens.view,crew,magnify:lens.magnify,step:lens.step,layout:lens.setLayout,
      preview:order=>{board.previewDeployment?.(order);draw()},
      save:lens.save,restore:lens.restore,leaveInspection:lens.leaveInspection,draw,
      cue:id=>{audio.enable();audio.sound(id)},
      dispose:()=>{controller.abort();dispose()}};
  }catch(e){controller.abort();dispose();throw e}
}
