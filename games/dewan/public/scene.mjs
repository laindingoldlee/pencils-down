import * as T from 'three';
import {texture,uv} from 'three/tsl';
import {GLTFLoader} from '/bay/lib/examples/jsm/loaders/GLTFLoader.js';
import {Tween,Group,Easing} from '@tweenjs/tween.js';
import {createCrew} from './crew.mjs';
import {foley} from './foley.mjs';

const PI=Math.PI,tau=2*PI,d=Math.sqrt(3),V=(...x)=>new T.Vector3(...x);
const art=name=>'/games/dewan/art/'+name;
const pos=[-5.32,-3.816,-2.32,-.686,.976,2.625,4.277,5.82],ang=[0,48,90,48,90,48,90,0],colours=[2,1,0,3];
const zOf={H:.302,W:.209,M:.322,B:.302,G:.29,D:.256,V:.299,L:.365};
const silk=['#39dbc6','#f37065','#ffc560','#bc8de6'];
export function mount(host,api,first,settings,click,ready,onMicChange,inspect){
 const canvas=document.createElement('canvas');
 const context=canvas.getContext('webgl2',{antialias:true,alpha:true,powerPreference:'high-performance'});
 if(!context){ready(new Error('WebGL 2 unavailable'));return null}
 const renderer=new T.WebGPURenderer({canvas,context,forceWebGL:true,antialias:true,powerPreference:'high-performance'});
 const scene=new T.Scene(),camera=new T.PerspectiveCamera(49,1,.9,3500);
 const geometry=new Set(),materials=new Set(),textures=new Set(),tweens=new Group();
 const hold=x=>{(x.isTexture?textures:x.isMaterial?materials:geometry).add(x);return x};
 const loader=new GLTFLoader(),tl=new T.TextureLoader(),meshes={},trays=[],ink={},printed={};
 const map=new T.Group(),props=new T.Group(),hints=new T.Group(),root=new T.Group();
 const ray=new T.Raycaster(),mouse=new T.Vector2(),audio=foley(camera,settings);
 const seats=Array.from({length:first.n},(_,i)=>{const yaw=-i*tau/first.n;return {x:85*Math.sin(yaw),z:85*Math.cos(yaw),yaw}});
 let game=first,spot=Math.max(0,first.me),crew,mode='seat',hover=[],plan,roll=0,pitch=0,zoom=1;
 let dead=false,loaded=false,need=true,paused=false,key,camMove,observer,frame,prior=0,last=0,focus=V(),pin,selection=[];
 const now=()=>performance.now(),render=()=>need=true;
 const here=(i,x,y,z)=>V(x,y,z).applyAxisAngle(V(0,1,0),seats[i].yaw);
 const place=(obj,parent,point,yaw=0,size=1)=>{obj.position.copy(point);obj.rotation.y=yaw;obj.scale.setScalar(size);parent.add(obj);return obj};
 function print(name){
  if(!ink[name]){
   const t=hold(tl.load(art(name+'.webp'),render));t.flipY=false;t.colorSpace=T.SRGBColorSpace;t.anisotropy=5;
   ink[name]=t;
  }
  if(!printed[name])printed[name]=hold(new T.MeshStandardMaterial({map:ink[name],roughness:.79,side:T.DoubleSide}));
  return printed[name];
 }
 function watch(o){
  o.traverse(m=>{if(m.isMesh){hold(m.geometry);hold(m.material)}});
 }
 async function model(name){
  const a=art(name+'.bin'),r=await fetch(window.practiceAsset?window.practiceAsset(a):a,{signal:api.signal});
  if(!r.ok)throw Error('Missing '+name);
  const buf=await new Response(r.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
  const obj=(await loader.parseAsync(buf,'')).scene;
  const mats=new Map();
  for(const node of [...obj.children]){
   const tag=node.userData;
   node.traverse(m=>{
    if(!m.isMesh)return;
    hold(m.geometry);const src=hold(m.material),key=src.name;
    if(!mats.has(key)){
     const mark=key==='well'||/^hull\d$/.test(key)||/^[ACPR]$/.test(key);
     const shiny=/Silver|brass|brushed/i.test(key);
     const mat=mark?print(key):hold(new T.MeshStandardMaterial({vertexColors:!!m.geometry.attributes.color,
      color:key==='story0'?0xdcc6a0:key==='card0'?0xe8d9b9:0xffffff,side:T.DoubleSide,metalness:shiny?.38:0,
      roughness:shiny?.33:/glaze/i.test(key)?.48:.78}));
     if(/Sunstone/.test(key))mat.emissive.setHex(0xb83c08);
     mats.set(key,mat);
    }
    m.material=mats.get(key);m.userData.surfaceKey=key;m.receiveShadow=true;m.castShadow=true;
   });
   if(name==='boards'){
    const k=+tag.asset.slice(-1);
    (trays[k]??=new T.Group()).add(node);
    node.position.set(34-17*k,0,-25);
   }else if(name==='world'){
    if(tag.asset.length===2)(meshes[tag.asset]??=[]).push(node);
    else meshes[tag.asset]=node;
   }else meshes[name]=node;
  }
 }
 function paper(name,id){
  const o=meshes[name].clone();
  o.traverse(m=>{
   if(!m.isMesh)return;
   const k=m.userData.surfaceKey;
   if(k===name+'2')m.material=print(id);if(k===name+'1')m.material=print(name==='story'?'reverse':'compass');
  });return o;
 }
 function noise(wood){
  const size=512,bytes=new Uint8Array(size*size*4);
  let r=6573;const next=()=>((r=Math.imul(1664525,r)+1013904223>>>0)/4294967296);
  for(let i=0;i<bytes.length;i+=4){
   const u=(i/4)%size,v=Math.floor(i/4/size);
   const w=u*.78+4*sin(v*.026+u*.026)+7*sin(u*.035+1.6*sin(v*.012));
   const n=wood?197+18*sin(w)+13*sin(.27*w)+9*sin(2*w)+17*next():206+42*next()+5*sin(u*3+v*2);
   bytes[i]=bytes[i+1]=bytes[i+2]=Math.min(255,n);bytes[i+3]=255;
  }
  const t=hold(new T.DataTexture(bytes,size,size));t.wrapS=t.wrapT=T.RepeatWrapping;t.magFilter=T.LinearFilter;t.minFilter=T.LinearMipmapLinearFilter;t.generateMipmaps=true;t.needsUpdate=true;return t;
 }
 async function lodge(){
  const hall=(await loader.loadAsync(art('riverwatch.glb'))).scene;watch(hall);
  const grain=noise(true),felt=noise(false);
  hall.scale.setScalar(100);
  hall.traverse(m=>{
   if(!m.isMesh)return;
   const key=m.name,green=key==='Felt',wood=['Veneer','Walnut','Lodge'].includes(key),flash=key==='Hardware';
   const mat=m.material;mat.side=T.DoubleSide;
   if(green||wood){
    const geo=m.geometry,attr=geo.attributes.position,xy=[];
    for(let i=0;i<attr.count;i++){
     const x=attr.getX(i),y=attr.getY(i),z=attr.getZ(i);
     xy.push((x+y*.31)*(green?3:2),(z+y*.56)*(green?3:1.3));
    }
    geo.setAttribute('uv',new T.Float32BufferAttribute(xy,2));
    if(green){
     const mm=hold(new T.MeshStandardNodeMaterial({roughness:.94,vertexColors:true,side:T.DoubleSide}));
     mm.colorNode=texture(felt,uv()).rgb.mul(.88);m.material=mm;
    }else{mat.map=grain;mat.roughness=.52;mat.bumpMap=grain;mat.bumpScale=.026}
   }
   if(flash){mat.metalness=.32;mat.roughness=.33}
   if(key==='Light'){mat.emissive.setHex(0xffbf62);mat.emissiveIntensity=1.5}
   m.receiveShadow=green||wood||flash;
  });
  scene.add(hall);
  scene.background=new T.Color('#ffdcaa');scene.fog=new T.Fog(0xffd9af,446,3260);
  const sky=hold(new T.SphereGeometry(2670,44,48)),c=[],a=sky.attributes.position;
  for(let i=0;i<a.count;i++){
   const h=Math.max(0,Math.min(1,(a.getY(i)/2670+.022)*3.92));
   c.push(...new T.Color('#ffe2b4').lerp(new T.Color('#63bcd9'),Math.sqrt(h)).toArray());
  }
  sky.setAttribute('color',new T.Float32BufferAttribute(c,3));
  scene.add(new T.Mesh(sky,hold(new T.MeshBasicMaterial({side:T.BackSide,vertexColors:true,fog:false}))));
  const hemi=new T.HemisphereLight(0xfff7ee,0x939fb0,1.30);
  key=new T.DirectionalLight(0xffe4bd,2.04);key.position.set(-105,191,-82);
  key.castShadow=true;key.shadow.mapSize.set(2048,2048);
  Object.assign(key.shadow.camera,{near:25,far:470,left:-133,right:133,bottom:-120,top:120});key.shadow.camera.updateProjectionMatrix();
  key.shadow.bias=-.00017;key.shadow.normalBias=.034;
  const fill=new T.DirectionalLight(0xcbe8ff,.69);fill.position.set(52,114,120);
  scene.add(hemi,key,fill);
  renderer.shadowMap.enabled=!settings.low;renderer.shadowMap.type=T.PCFShadowMap;
 }
 const ringGeo=hold(new T.RingGeometry(.875,1,50)),spots=new Map();
 function circle(point,r,colour){
  if(!spots.has(colour))spots.set(colour,hold(new T.MeshBasicMaterial({color:colour,side:T.DoubleSide,depthTest:false,transparent:true,opacity:.91})));
  const obj=place(new T.Mesh(ringGeo,spots.get(colour)),hints,point,0,r);obj.rotation.x=-PI/2;obj.renderOrder=23;return obj;
 }
 const low=(a)=>Math.min(...a),high=(a)=>Math.max(...a);
 const xs=first.cells.map(c=>d*c.x),zs=first.cells.map(c=>c.y);
 const ox=(low(xs)+high(xs))/2,oz=(low(zs)+high(zs))/2;
 const f=Math.min(4.18,62/(high(xs)-low(xs)+2.5),67/(high(zs)-low(zs)+2.5));
 const cell=(i,extra=0)=>V((xs[i]-ox)*f,zOf[game.cells[i].t]*f+extra+.05,(zs[i]-oz)*f);
 function terrain(){
  map.clear();
  game.tiles.forEach((tile,k)=>{
   const center=cell(k*7);center.y=.03;
   const angle=-tile.rotation*PI/3;
   for(const obj of meshes[tile.id]){
    const a=obj.userData,index=a.index;
    if(a.seam&&a.seam.split('').some(i=>{const c=game.cells[k*7+Number(i)];return c.t!==c.base}))continue;
    if(index!==undefined){
     const i=k*7+index,c=game.cells[i];
     if(c.t!==c.base){
      const point=cell(i);point.y=.04;
      place(meshes[c.t==='W'?'Flood':'Lava'].clone(),map,point,angle,.966*f);continue;
     }
    }
    place(obj.clone(),map,center,angle,f);
   }
  });
 }
 const b=2.69,boardR=62.8;
 const seatpt=(i,x,y,z)=>here(i,b*x,b*y,boardR+b*z);
 const storypt=k=>V(-38,.08,(k-2.5)*7.61),cardpt=k=>V(38,.08,(k-3)*5.92);
 const coin=hold(new T.CylinderGeometry(1.44,1.46,.23,32)),gold=hold(new T.MeshStandardMaterial({color:0xffca60,metalness:.37}));
 const active=hold(new T.MeshBasicMaterial({color:0xffdc78})),turnGeo=hold(new T.BoxGeometry(13,.072,.25));
 let pathTube;
 function mark(choices,choice){
  hover=choices;plan=choice;
  if(!loaded)return;
  hints.clear();if(pathTube){pathTube.dispose();pathTube=null}
  const marked=new Set(choices);
  for(const i of marked)circle(cell(i,.22),.65*f,choice?.path?.at(-1)===i?'#ffce54':'#fffde4');
  if(choice?.path?.length>1){
   const points=choice.path.map(i=>cell(i,1.1));
   pathTube=new T.TubeGeometry(new T.CatmullRomCurve3(points),points.length*10,.14,6,false);
   const obj=new T.Mesh(pathTube,active);hints.add(obj);
   for(const v of points)circle(v,.78,'#ffd062');
  }
  render();
 }
 // A diffuse footprint remains on lower graphics settings and beneath stacked objects.
 const softPlane=hold(new T.PlaneGeometry(1,1)),softMats={};
 function shade(x,y,z,width,length,yaw=0,kind='spot'){
  if(!softMats[kind]){
   const dim=96,a=new Uint8Array(dim*dim*4);
   for(let i=0;i<dim*dim;i++){
    const u=(i%dim-47.5)/48,v=(Math.floor(i/dim)-47.5)/48;
    const dist=kind==='spot'?Math.sqrt(u*u+v*v):Math.max(Math.abs(u),Math.abs(v));
    a[i*4]=1;a[i*4+1]=7;a[i*4+2]=5;
    a[i*4+3]=Math.round((kind==='spot'?140:138)*Math.pow(Math.max(0,1-Math.pow(dist,kind==='spot'?2:8)),2));
   }
   const tex=hold(new T.DataTexture(a,dim,dim));tex.magFilter=T.LinearFilter;tex.needsUpdate=true;
   softMats[kind]=hold(new T.MeshBasicMaterial({transparent:true,depthWrite:false,map:tex}));
  }
  const obj=new T.Mesh(softPlane,softMats[kind]);obj.rotation.order='YXZ';obj.rotation.set(-PI/2,yaw,0);
  obj.position.set(x,y,z);obj.scale.set(width,length,1);props.add(obj);
 }
 const ride=[];
 function animate(o,points,delay,len,height,kind,scale){
  const dest=o.position.clone(),size=o.scale.x;
  const curve=new T.CatmullRomCurve3([...points,dest],false,'catmullrom',.28);
  const step={t:0},angle=o.rotation.y;
  const tick=()=>{
   const t=step.t,arc=Math.sin(PI*t);
   o.position.copy(curve.getPoint(t));o.position.y+=arc*height;
   o.rotation.x=arc*.09;o.rotation.y=angle+arc*.105;
   if(scale)o.scale.setScalar(size*t+scale*(1-t));render();
  };
  tick();
  const move=new Tween(step,tweens).to({t:1},len).delay(delay).easing(Easing.Cubic.InOut).onUpdate(tick).onComplete(()=>{
   audio.sound(kind,dest.x,dest.z);o.rotation.x=0;o.position.copy(dest);render();
  }).start(now());
  ride.push(move);
 }
 function refresh(g,reset=false){
  if(!loaded){game=g;return}
  const previous=game,old=game.rev;game=g;crew?.sync(g);
  if(old===game.rev&&previous.replay===g.replay&&!reset)return;
  props.clear();selection=[];for(const k of ride){k.stop();tweens.remove(k)}ride.length=0;
  const cue=!reset&&!settings.reduced&&!g.replay&&!previous.replay&&old+1===g.rev?g.last:null;
  if(reset||g.cells.some((c,i)=>previous.cells[i].t!==c.t))terrain();
  if(cue)crew?.gesture(g.players[cue.i].pid);
  const hit=(p,r,type,id)=>selection.push({p,r,type,id});
  for(const c of g.cells){
   const q=cell(c.i);shade(q.x+.29,.024,q.z+.34,f*3.24,f*3.14);
   hit(cell(c.i),1.02*f,'cell',c.i);
   for(let j=0;j<c.berries;j++){
    const q=g.resources.find(e=>e.type==='R'&&e.ends.includes(c.i));
    const v=cell(c.i,.26*f);
    if(q){const other=cell(q.ends.find(x=>x!==c.i),.26*f);if(g.cells[q.ends.find(x=>x!==c.i)].t===c.t)v.lerp(other,.403)}
    v.x+=j*.72;place(meshes.Fruit.clone(),props,v,0,.65*f);
   }
  }
  for(const [i,p] of g.players.entries()){
   const yaw=seats[i].yaw,k=colours[i];
   const middle=here(i,0,0,boardR+.64);
   shade(middle.x+.19,.026,middle.z+.24,42.8,22,yaw,'box');
   place(trays[k].clone(),props,here(i,0,0,boardR),yaw,b);
   hit(here(i,0,1,boardR),10,'board',i);
   if(g.first===i)place(new T.Mesh(coin,gold),props,seatpt(i,7.74,.073,-1.84),yaw);
   if(g.turn===i)place(new T.Mesh(turnGeo,active),props,here(i,0,.08,boardR-10.3),yaw);
   for(let j=0;j<p.berries;j++)place(meshes.Fruit.clone(),props,seatpt(i,-7.5-.7*(j%2),.17,-1.9+Math.floor(j/2)*.7),yaw,1.89);
   for(let j=0;j<p.fish;j++)place(new T.Mesh(coin,gold),props,seatpt(i,7.62,.09+j*.083,.1),yaw,.75);
   const start=j=>seatpt(i,pos[j],.256,2.239-(j===7?.111:0));
   for(let j=p.camps.length-1;j<8;j++)place(meshes['Camp'+k].clone(),props,start(j),yaw+ang[j]*PI/180,b*.965);
   p.camps.forEach((idx,j)=>{
    const foot=cell(idx,.052);
    shade(foot.x+.12,foot.y,foot.z+.14,1.25*f,.86*f,yaw);
    const o=place(meshes['Camp'+k].clone(),props,cell(idx,.008),yaw+(j%2?-.18:.12),.698*f);
    if(cue?.i===i&&cue.kind==='place'&&j===p.camps.length-1){
     const way=[start(j-1),...cue.path.slice(0,-1).map(k=>cell(k,4.4))];
     animate(o,way,76,Math.min(1380,710+cue.path.length*95),5.8,'agent',b*.965)
    }
   });
   for(const [j,s] of p.stories.entries()){
    const loc=y=>seatpt(i,-4.965+j*3.31,.259,-y);
    const o=place(paper('story',s.id),props,loc(s.done?1.079:.517),yaw,b);
    if(cue?.story===s.id){
     if(s.done){
      const target=o.position.clone();o.position.copy(loc(.517));
      const slide=new Tween({t:0},tweens).to({t:1},350).delay(760).easing(Easing.Sinusoidal.InOut)
        .onUpdate(({t})=>{o.position.lerpVectors(loc(.517),target,t);render()})
        .onComplete(()=>audio.sound('slide',target.x,target.z)).start(now());
      ride.push(slide);
     }
     animate(o,[storypt(cue.slot<0?5:cue.slot)],30,710,8,'card');
    }
    else if(cue?.completed.includes(s.id))animate(o,[loc(.517)],cue.kind==='place'?1020:540,390,.025,'slide');
    hit(o.position,4.5,'story',s.id);
   }
   for(const s of p.stored){
    const j=2+2*s.slot;
    const o=place(paper('card','TC-'+s.card),props,seatpt(i,pos[j],.059,3.232),yaw+(s.end?0:PI),b);
    if(cue?.i===i&&cue?.kind==="store"&&s.slot===cue.store.slot)animate(o,[seatpt(i,pos[j],.059,5.31)],100,530,0,'card');
   }
   const count=Math.min(11,p.count);
   for(let j=0;j<count;j++){
    const own=game.me===i&&p.hand;
    const o=place(paper('card',own?'TC-'+p.hand[j]:'compass'),props,seatpt(i,(j-(count-1)/2)*Math.min(1.76,13/count),.08+.022*j,5.45),yaw,2.15);
    if(!own)o.rotation.z=PI;
    if(cue?.kind==='take'&&cue.i===i&&j>=p.count-2)animate(o,[cardpt(cue.slot+j-p.count+2)],70*(j+3-p.count),590,7.8,'card');
   }
  }
  for(let j=0;j<g.market.length;j++){
   shade(-37.7,.03,storypt(j).z+.21,10.1,8.65,0,'box');const id=g.market[j],o=place(paper('story',id),props,storypt(j),PI/2,2.4);
   if(cue?.kind==='story'&&cue.slot===j)animate(o,[storypt(5)],350,480,3,'card');
   hit(o.position,4.1,'market',j);
  }
  for(let j=0;j<g.row.length;j++){
   shade(38.19,.03,cardpt(j).z+.21,9.8,6.52,0,'box');const o=place(paper('card','TC-'+g.row[j]),props,cardpt(j),-PI/2,3.32);
   if(cue?.kind==='take'&&j>=cue.slot&&j<=cue.slot+1)animate(o,[cardpt(6)],320+(j-cue.slot)*86,480,3.5,'card');
   hit(o.position,3.25,'terrain',j);
  }
  for(const story of [false,true]){
   const pt=story?storypt(5):cardpt(6),cnt=story?g.pileCount:g.drawCount;
   for(let j=0;j<Math.min(cnt,10);j++){
    const obj=paper(story?'story':'card',story?'reverse':'compass');
    place(obj,props,pt.clone().add(V(0,(j+1)*(story?.252:.145),0)),PI/2+.027*sin(j*453),story?2.4:3.32);
    obj.rotation.z=PI;
   }
   if(story&&cnt)hit(pt,4.4,'market',-1);
  }
  mark(hover,plan);render();
 }
 const sin=Math.sin;
 function aim(){
  camera.lookAt(focus);camera.rotateY(roll);camera.rotateX(pitch);camera.zoom=zoom;camera.updateProjectionMatrix();camera.updateMatrixWorld();render();
 }
 function view(name=mode,index=spot,instant=false){
  inspect(null);mode=name;spot=index;roll=0;pitch=0;zoom=1;
  const h=(x,y,z)=>here(spot,x,y,z),aspect=camera.aspect,adjust=Math.max(1,1.08/aspect);
  let a=h(0,59,117),c=h(0,6.5,6),fov=Math.max(52,Math.min(69,79/aspect));
  if(mode==='seat'&&aspect<1){a=h(0,79,124);fov=66}
  if(mode==='map'){a=h(0,83*adjust,13*adjust);c=V(0,0,0);fov=53}
  if(mode==='survey'){a=h(0,159*adjust,34*adjust);c=V(0,0,0);fov=58}
  if(mode==='board'){a=h(0,32*adjust,boardR+14*adjust);c=h(0,0,boardR+2);fov=49}
  if(mode==='look'){a=h(0,42,99);c=h(0,28,-54);fov=65}
  if(mode==='market'){a=V(-37,56*adjust,16*adjust);c=V(-37,0,0);fov=56}
  if(camMove){camMove.stop();tweens.remove(camMove)}
  const start=camera.position.clone(),target=focus.clone(),z=camera.fov;
  function apply(t){camera.position.lerpVectors(start,a,t);focus.lerpVectors(target,c,t);camera.fov=z+(fov-z)*t;aim()}
  if(instant||settings.reduced||!loaded)apply(1);
  else camMove=new Tween({t:0},tweens).to({t:1},535).easing(Easing.Cubic.InOut).onUpdate(s=>apply(s.t)).start(now());
 }
 function resize(){
  const w=host.clientWidth||1,h=host.clientHeight||1;
  renderer.setPixelRatio(Math.min(devicePixelRatio,settings.low?1:1.35,Math.sqrt(2500000/w/h)));
  renderer.setSize(w,h,false);camera.aspect=w/h;view(mode,spot,true);
 }
 function pick(e){
  const rect=canvas.getBoundingClientRect();mouse.set((e.clientX-rect.left)*2/rect.width-1,1-(e.clientY-rect.top)*2/rect.height);
  ray.setFromCamera(mouse,camera);
  const pt=V(),hits=[];
  for(const item of selection){
   if(ray.ray.intersectPlane(new T.Plane(V(0,1,0),-item.p.y),pt)){
    const delta=pt.distanceTo(item.p);
    if(delta<=item.r)hits.push([delta/item.r+(item.type==='board'?.8:0),item]);
   }
  }
  return hits.sort((a,b)=>a[0]-b[0])[0]?.[1]
 }
 canvas.onpointerdown=e=>{audio.enable();inspect(null);pin={x:e.clientX,y:e.clientY,roll,pitch};canvas.setPointerCapture(e.pointerId)};
 canvas.onpointermove=e=>{
  if(!pin){
   if(e.pointerType==='mouse'){
    const item=pick(e);inspect(item?.type==='cell'?item.id:null);
    canvas.style.cursor=item?'pointer':'grab';
   }
   return;
  }
  const dx=e.clientX-pin.x,dy=e.clientY-pin.y;
  if(Math.abs(dx)+Math.abs(dy)>5){pin.drag=true;roll=pin.roll+dx*.005;pitch=T.MathUtils.clamp(pin.pitch+dy*.005,-1.1,1.24);aim()}
 };
 canvas.onpointerleave=()=>inspect(null);
 canvas.onpointerup=e=>{
  if(pin&&!pin.drag){const item=pick(e);if(item)click(item.type,item.id)}
  pin=null;
 };
 canvas.onpointercancel=()=>pin=null;
 canvas.onwheel=e=>{e.preventDefault();zoom=T.MathUtils.clamp(zoom*Math.exp(-e.deltaY*.001),.6,3.9);aim()};
 function loop(t){
  if(dead)return;
  frame=requestAnimationFrame(loop);
  if(document.hidden)return;
  tweens.update(t);
  if(settings.software&&t-last<150)return;
  if(need||(!settings.reduced&&!settings.software&&t-last>(settings.low?82:35))){
   crew?.update(t/1000,Math.min(.09,(t-prior)/1000),mode==='survey',settings.reduced);
   prior=last=t;need=false;
   renderer.render(scene,camera);
  }
 }
 function dispose(){
  if(dead)return;
  dead=true;observer?.disconnect();cancelAnimationFrame(frame);tweens.removeAll();crew?.dispose();audio.dispose();
  canvas.remove();pathTube?.dispose();key?.shadow.dispose();
  for(const a of [geometry,materials,textures])for(const x of a)x.dispose();
  renderer.dispose();
 }
 async function init(){
  await renderer.init();if(dead)return;const gl=renderer.backend?.gl,ext=gl?.getExtension("WEBGL_debug_renderer_info");if(ext&&/swiftshader|llvmpipe/i.test(gl.getParameter(ext.UNMASKED_RENDERER_WEBGL))){settings.low=true;settings.software=true}
  scene.add(root);root.add(map,props,hints);
  await Promise.all([lodge(),...['story','card','boards','world'].map(model),createCrew({THREE:T,GLTFLoader,scene,api,seats,g:first,pid:api.st.you,camera,onMicChange}).then(c=>crew=c)]);
  if(dead){crew?.dispose();return}
  host.prepend(canvas);resize();observer=new ResizeObserver(resize);observer.observe(host);
  loaded=true;refresh(game,true);loop(now());ready();
 }
 init().catch(e=>{if(!dead){console.error(e);ready(e)}});
 return {dispose,mark,view,sync:refresh,unlock:audio.enable,mode:()=>mode,zoom(n){zoom=T.MathUtils.clamp(n*zoom,.6,4);aim()},
  wave(){crew?.wave()},mic:v=>crew?.mic(v),mute:v=>crew?.mute(v),mutePlayer:(id,v)=>crew?.mutePlayer(id,v),
  quality(){renderer.shadowMap.enabled=!settings.low;resize()},get micOn(){return !!crew?.micOn}};
}
