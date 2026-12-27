import * as T from 'three/webgpu';
import { GLTFLoader } from '/bay/lib/examples/jsm/loaders/GLTFLoader.js';
import { walnut, wool } from '/bay/effects.mjs';
import { Group, Tween, Easing } from '@tweenjs/tween.js';
import { animate } from 'animejs';

const cast = globalThis.LanternCast;
const up = new T.Vector3(0,1,0);
const recenter = document.getElementById('recenter');
const brass = 0xf3b55d;
const clamp = T.MathUtils.clamp;
function finishActor(model) {
  model.traverse(o => {
    if (!o.isMesh) return;
    o.castShadow = o.receiveShadow = true;
    const a = o.geometry.attributes.color;
    const rgb = new Float32Array(a.count * 3);
    for (let j = 0; j < a.count; j++)
      new T.Color().fromBufferAttribute(a,j).lerp(new T.Color().fromBufferAttribute(a,j).convertSRGBToLinear(),.65).toArray(rgb,3*j);
    o.geometry.setAttribute('color',new T.BufferAttribute(rgb,3));
    o.material = new T.MeshStandardMaterial({vertexColors:true,roughness:.78});
  });
}
function environment(scene, room) {
  const chair = new T.Group(), parts = [];
  const wood = walnut();
  room.traverse(o=>{
    if (!o.isMesh) return;
    o.receiveShadow = true;
    if (o.name.startsWith('Chair')) parts.push(o);
    if (o.material.name === 'Walnut') o.material = wood;
    if (/_(Flame|Beacon)/.test(o.name)) o.material = new T.MeshBasicMaterial({color:0xffda8f});
  });
  for (const part of parts) {
    if (part.name.startsWith('Chair0_')) chair.attach(part);
    else part.removeFromParent();
  }
  const sky = new T.SphereGeometry(45,48,32);
  const colors = [], positions = sky.attributes.position;
  for (let i=0;i<positions.count;i++) {
    const y = positions.getY(i)/45;
    const c = new T.Color(0xffa66a).lerp(new T.Color(0x8874ad),clamp(y*5+.18,0,1));
    c.lerp(new T.Color(0x193655),clamp(y*3,0,1));
    colors.push(c.r,c.g,c.b);
  }
  sky.setAttribute('color',new T.Float32BufferAttribute(colors,3));
  scene.add(new T.Mesh(sky,new T.MeshBasicMaterial({vertexColors:true,side:T.BackSide,fog:false})));
  const lamp = new T.PointLight(0xffcf87,1.42,4);
  lamp.position.set(-.25,.72,-.06);
  lamp.castShadow=true;
  lamp.shadow.mapSize.set(512,512);
  lamp.shadow.camera.near=.05;
  lamp.shadow.bias=-.00035;
  lamp.shadow.normalBias=.002;
  const rim = new T.DirectionalLight(0xbadfff,1.8);
  rim.position.set(.5,2,-3);
  scene.add(room,lamp,rim,new T.DirectionalLight(0xc8dcff,.39),new T.HemisphereLight(0xffead6,0xab7055,1.44));
  const gilt = new T.MeshStandardMaterial({color:brass,metalness:.47,roughness:.34});
  const felt = new T.Mesh(new T.CylinderGeometry(.516,.52,.01,128),wool());
  felt.receiveShadow=true;
  felt.position.y=.005;
  scene.add(felt);
  for (const [radius,width] of [[.492,.003],[.476,.0012],[.18,.002],[.163,.0009]]) {
    const ring=new T.Mesh(new T.TorusGeometry(radius,width,6,100),gilt);
    ring.position.y=.0101;
    ring.rotation.x=-Math.PI/2;
    scene.add(ring);
  }
  for(let i=0;i<16;i++){
    const l=i%2 ? .04 : i%4 ? .07 : .115;
    const star=new T.Mesh(new T.ConeGeometry(.005,l,4),gilt);
    const a=i*Math.PI/8;
    star.rotation.set(Math.PI/2,a,0,'YXZ');
    star.position.set(0,.011,.19+l/2).applyAxisAngle(up,a);
    scene.add(star);
  }
  return chair;
}

export async function createGallery(fail) {
  const canvas = document.createElement('canvas');
  if (!canvas.getContext('webgl2',{antialias:true,alpha:true})) throw Error('WebGL 2 unavailable');
  const renderer = new T.WebGPURenderer({canvas,antialias:true,forceWebGL:true,alpha:true});
  const scene = new T.Scene();
  const camera = new T.PerspectiveCamera(44,1,.015,65);
  const loader = new GLTFLoader();
  let models;
  try {
    await renderer.init();
    models=await Promise.all(['watchroom','boat'].map(async name=>(await loader.loadAsync('/bay/'+name+'.glb')).scene));
  } catch(error) { renderer.dispose(); throw error; }
  const [room,boat]=models, actors=new Map(), pending=new Map();
  finishActor(boat);
  const chair = environment(scene,room);
  scene.add(boat);
  boat.scale.setScalar(.023);
  boat.position.set(0,.011,0);
  boat.rotation.y=-.72;
  renderer.toneMapping=T.ACESFilmicToneMapping;
  renderer.toneMappingExposure=1.07;
  renderer.shadowMap.enabled=true;
  renderer.shadowMap.type=T.PCFSoftShadowMap;
  scene.fog=new T.FogExp2(0x975e71,.051);
  const timing=new Group(), seats=new T.Group(), signaler=new AbortController();
  scene.add(seats);
  const view={heading:0,tilt:0,distance:1.28};
  let root, state, key='', people=[], drag, paused=false, dirty=true, closed=false, last=0, cue, fly;
  // A portrait click can overtake an earlier download. Populate only actors
  // still at the table and share the GPU buffers between identical guests.
  function seatActor(id,actor,head) {
    function mount(model) {
      if(closed || actor.parent!==seats) return;
      const clone=model.clone(), parts=[];
      clone.traverse(part=>{if(part.isMesh&&/^(Head|Eyes)/.test(part.name))parts.push(part);});
      const joint = new T.Group();
      joint.position.y=21;
      for(const part of parts)joint.attach(part);
      joint.position.y=0;
      head.add(joint);
      actor.add(clone);
      dirty=true;
    }
    if (actors.has(id)) return mount(actors.get(id));
    if (!pending.has(id)) {
      const job=loader.loadAsync('/bay/'+id+'.glb').then(({scene:model})=>{
        finishActor(model);
        if (closed) {
          model.traverse(o=>{if(o.isMesh){o.geometry.dispose();o.material.dispose();}});
          return;
        }
        actors.set(id,model);
        return model;
      }).catch(error=>{if(!closed)console.warn('Missing character',id,error);})
        .finally(()=>pending.delete(id));
      pending.set(id,job);
    }
    pending.get(id).then(model=>{if(model)mount(model);});
  }
  function center() {
    view.heading=view.tilt=0;
    recenter.hidden=true;
    dirty=true;
  }
  function players(update) {
    state=update;
    const home=!state.players.length;
    const row=home ? [state.avatar,...cast.companions(state.avatar)].map(avatar=>({avatar,connected:true}))
      : [...state.players].sort((a,b)=>Number(b.pid===state.you)-Number(a.pid===state.you));
    const next=JSON.stringify([home,row.map(p=>[p.pid,p.avatar,p.connected,p.name])]);
    if (next===key) return;
    key=next;
    seats.clear();
    for (const p of people) p.label.remove();
    const count=row.length, scale=Math.min(1, 5.65/count);
    const radius=.69+.1*scale;
    const spacing=count<=3?.84:count===4?.65:count===5?.6:Math.PI*2/(count+1);
    people = row.map((p,i)=>{
      const side=(i%2?1:-1)*Math.ceil(i/2);
      const angle=(side-(count%2===0?.5:0))*spacing;
      const seat=chair.clone();
      seat.scale.setScalar(scale);
      seat.rotation.y=angle;
      seat.position.set(0,0,.79*scale-radius).applyAxisAngle(up,angle);
      seats.add(seat);
      const actor = new T.Group();
      const head = new T.Group();
      actor.add(head);
      head.position.y=21;
      actor.scale.setScalar(scale*.01);
      actor.position.set(0,0,-radius).applyAxisAngle(up,angle);
      actor.rotation.y=angle*(count>5?1:.74);
      actor.visible=p.connected;
      seats.add(actor);
      if(p.connected) seatActor(cast.valid(p.avatar)?p.avatar:'fox',actor,head);
      const label=document.createElement('span');
      label.textContent=p.pid===state.you?'You':p.name || '';
      label.className='atSeat';
      if (!home && p.connected && count<=5) root?.append(label);
      return {actor,head,label,id:p.avatar,anchor:actor.position.clone().add(new T.Vector3(0,.61*scale,0))};
    });
    const distance=count>=5 ? 1.66 : count===4 ? 1.5 : home ? 1.22 : count===3 ? 1.26 : 1.13;
    fly?.stop();
    timing.removeAll();
    if (paused) view.distance=distance;
    else fly=new Tween(view,timing).to({distance},670).easing(Easing.Cubic.Out).start();
    center();
  }
  let viewWidth=0;
  const observer=new ResizeObserver(resize);
  function resize() {
    const w=root.clientWidth, h=root.clientHeight;
    if(!w || !h)return;
    viewWidth=w;
    renderer.setPixelRatio(Math.min(1.5,devicePixelRatio,Math.sqrt(1620000/(w*h))));
    renderer.setSize(w,h,false);
    camera.aspect=w/h;
    camera.fov=2*Math.atan(Math.max(.417,.594/camera.aspect))*180/Math.PI;
    camera.updateProjectionMatrix();
    dirty=true;
  }
  function frame() {
    const time=performance.now();
    if(closed||document.hidden||(!dirty&&(paused || time-last<32)))return;
    try {
      last=time;
      timing.update(time);
      camera.position.set(0,people.length>5?.97:.49,view.distance);
      camera.lookAt(0,people.length>5?0:innerWidth<=800?.28:.186,0);
      camera.rotateY(view.heading);
      camera.rotateX(view.tilt);
      people.forEach(({head},i)=>{
        head.rotation.y=paused ? 0 : .085*Math.sin(time*.00086+1.8*i);
        head.rotation.x=paused ? 0 : .028*Math.cos(time*.0015+i);
      });
      boat.rotation.y=-.72+(paused ? 0 : .14*Math.sin(.00058*time));
      renderer.render(scene,camera);
      const labels=[];
      people.forEach(({label,anchor})=>{
        if(!label.isConnected)return;
        const v=anchor.clone();
        if (innerWidth<=800) v.y=.042;
        v.project(camera);
        const behindSidebar=innerWidth>800&&v.x<-.75;
        label.hidden=behindSidebar||v.z>1||v.z<0||Math.abs(v.x)>.94||Math.abs(v.y)>.94;
        if(label.hidden)return;
        const x=(v.x+1)*viewWidth/2;
        labels.push({x,label});
        label.style.left=x+'px';
        label.style.top=((1-v.y)*50)+'%';
      });
      // Bound each tag by the seats on either side, including when the
      // camera is turned. Full names remain in the accessible player list.
      labels.sort((a,b)=>a.x-b.x);
      labels.forEach(({x,label},i)=>{
        const left=i?x-labels[i-1].x:2*(x-(innerWidth>800?viewWidth*.09:0));
        const right=i+1<labels.length?labels[i+1].x-x:2*(viewWidth-x);
        const width=Math.floor(Math.min(left,right))-4;
        if(width<33)label.hidden=true;
        else label.style.setProperty('--tag-space',width+'px');
      });
      if (!root.dataset.live) {
        root.dataset.live='true';
        if (!paused) cue=animate(canvas,{opacity:[.1,1],duration:480,ease:'outQuad'});
      }
      dirty=false;
    } catch(error) {console.warn('Switching to lightweight room',error); fail();}
  }
  const on=(event,fn)=>canvas.addEventListener(event,fn,{signal:signaler.signal});
  on('webglcontextlost',fail);
  on('pointerdown',e=>{
    if(!e.isPrimary)return;
    canvas.setPointerCapture(e.pointerId);
    drag={x:e.clientX,y:e.clientY,yaw:view.heading,pitch:view.tilt,dist:0};
  });
  on('pointermove',e=>{
    if(!drag||!e.isPrimary)return;
    const dx=e.clientX-drag.x,dy=e.clientY-drag.y;
    drag.dist=Math.max(drag.dist,Math.hypot(dx,dy));
    if (drag.dist>6) {
      view.heading=drag.yaw+dx*.005;
      view.tilt=clamp(drag.pitch+dy*.003,-.37,.42);
      dirty=true;recenter.hidden=false;
    }
  });
  on('pointercancel',()=>drag=null);
  on('pointerup',e=>{
    if(!drag || !e.isPrimary)return;
    const click=drag.dist<6;
    drag=null;
    if(!click||state.players.length)return;
    const r=canvas.getBoundingClientRect();
    const ray=new T.Raycaster();
    ray.setFromCamera({x:(e.clientX-r.left)/r.width*2-1,y:1-(e.clientY-r.top)/r.height*2},camera);
    const hit=people.find(p=>ray.intersectObject(p.actor,true).length);
    if (hit) state.choose(hit.id);
  });
  return {
    players,center,
    motion(reduced){if (paused===reduced)return;paused=reduced;dirty=true;if (paused) {fly?.end();cue?.complete();}},
    open(el){
      root=el;root.append(canvas);recenter.hidden=true;
      if (state.players.length && people.length<=5)
        for (const p of people) if(p.actor.visible)root.append(p.label);
      observer.observe(root); resize(); renderer.setAnimationLoop(frame);
    },
    close(){
      if (closed)return;
      closed=true;signaler.abort();observer.disconnect();timing.removeAll();cue?.cancel();
      renderer.setAnimationLoop(null);
      const resources=new Set();
      for(const group of [scene,chair,...actors.values()])group.traverse(o=>{
        if (o.isMesh) {resources.add(o.geometry);resources.add(o.material);}
        if(o.shadow)resources.add(o.shadow);
      });
      for(const resource of resources)resource.dispose();
      renderer.dispose();
      canvas.getContext('webgl2')?.getExtension('WEBGL_lose_context')?.loseContext();
    }
  };
}
