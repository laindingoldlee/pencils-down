// All solid geometry is exported from Blender. Printed paper is fitted to it at run time.
import * as T from './three.module.js';
import {createSpellcraft} from './spellcraft.js';
import {successfulCast,owlPoint} from './spell-rig.mjs';
import {loadCompany} from './company.mjs';
import {frozenView} from './frozen-view.js';
import {rackPos,tableFrame,lens,moveLens,gestures} from './framing.mjs';
const pi = Math.PI, vec = (x=0,y=0,z=0) => new T.Vector3(x,y,z);
const colors = [0xff287e,0x426aff,0xe1eb29,0x19c888,0xaeb4c9];
const asset = name => window.ABRACA_FILES?.[name] || '/games/abraca-3d/'+name;

function procedural(side,paint) {
  const c=document.createElement('canvas');
  c.width=c.height=side;
  paint(c.getContext('2d'),side);
  const tex=new T.CanvasTexture(c);
  tex.colorSpace=T.SRGBColorSpace;
  return tex;
}

function surface(wood) {
  // Seeded fibre texture, with a brass compass and hour marks in the cloth.
  return procedural(1024,(c,w) => {
    let seed=371733;
    const rand=()=> ((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296);
    const data=c.createImageData(w,w);
    for(let y=0;y<w;y++) for(let x=0;x<w;x++) {
      const i=(x+w*y)*4;
      const radial=Math.hypot(x-w/2,y-w/2)/(w/2);
      const grain=y+.00014*(x-420)**2+4*Math.sin(x*.009+y*.019)+2*Math.cos(x*.014+y*.053);
      const light=wood ? .82+.16*Math.sin(grain*.78)+.087*Math.sin(grain*2.7)+.09*Math.cos(grain*.085)+.22*(rand()-.5)
        : 1.24-.46*radial+.4*(rand()-.5)+.046*((x+y)%2);
      data.data[i]=(wood?118:32)*light;data.data[i+1]=(wood?63:67)*light;
      data.data[i+2]=(wood?35:65)*light;data.data[i+3]=255;
    }
    c.putImageData(data,0,0);
    if(wood)return;
    c.translate(512,512);c.strokeStyle='rgba(234,184,105,.43)';c.fillStyle='rgba(244,201,131,.55)';
    for(const r of [345,351,365,377,394,473,486]){
      c.lineWidth=r===394?2:1;c.beginPath();c.arc(0,0,r,0,2*pi);c.stroke();
    }
    for(let i=0;i<120;i++){
      c.rotate(pi/60);c.fillRect(-1,377,2,i%5?7:15);
      if(i%10===0){
        c.beginPath();c.moveTo(0,477);c.lineTo(-26,436);c.lineTo(0,397);c.lineTo(26,436);c.closePath();c.stroke();
        c.beginPath();c.arc(0,436,12,0,pi*2);c.stroke();
        c.beginPath();c.arc(0,436,4,0,pi*2);c.fill();
        c.beginPath();c.moveTo(0,345);c.lineTo(174,304);c.lineTo(244,244);c.stroke();
      }
      if(i%10===5){
        for(let j=0;j<4;j++){c.save();c.translate(0,434);c.rotate(j*pi/2);c.beginPath();c.moveTo(-5,0);c.lineTo(0,28);c.lineTo(5,0);c.fill();c.restore();}
      }
    }
    for(let i=0;i<380;i++){
      const x=rand()*1024-512,y=rand()*1024-512;
      c.globalAlpha=.27+.68*rand();c.fillRect(x,y,2,2);
    }
  });
}

export async function room(host,callbacks,signal) {
  const canvas = host.querySelector('canvas');
  if(!canvas.getContext('webgl2',{antialias:true,alpha:false})) throw new Error('WebGL2');
  const loader=new T.TextureLoader();
  const kit=async path=>{
    const res=await fetch(asset(path),{signal});
    if(!res.ok) throw Error('Missing Blender geometry');
    return new Response(res.body.pipeThrough(new DecompressionStream('gzip'))).json();
  };
  const [[palette,models],[finish,cottage],pack,woods,shop,board,spells,faces,guide]=await Promise.all([
    kit('kit.bin'),kit('cottage.bin'),kit('seals.bin'),...['woods','apothecary','tower','spellstones','wizards','guide'].map(n=>loader.loadAsync(asset(n+'.webp')))
  ]);
  if(signal.aborted)return;
  const renderer=new T.WebGLRenderer({canvas,antialias:true,alpha:false});
  const gl=renderer.getContext(),debug=gl.getExtension('WEBGL_debug_renderer_info');
  const simple=debug&&/SwiftShader|llvmpipe/i.test(gl.getParameter(debug.UNMASKED_RENDERER_WEBGL));
  const resources=new Set([woods,shop,board,spells,faces,guide]);
  const track=obj=>{resources.add(obj);return obj;};
  const company=await loadCompany({track,simple,signal,asset,guests:callbacks.guests}).catch(e=>{
    if(!signal.aborted)console.warn('Cottage cast',e);
  });
  if(signal.aborted){renderer.dispose();return;}
  const world=new T.Scene(),cam=new T.PerspectiveCamera(46,1,.035,65);
  if(company){
    world.add(company.set);
    world.background=new T.Color(0x669abe);
    world.fog=new T.Fog(0x76b6ce,14,33);
  }
  let raf=0,game,seats,top=false,exploring=false,pitch=0,yaw=0;
  let frame,view={x:0,y:0,zoom:1},layoutDirty=true;
  const reduceMotion=matchMedia('(prefers-reduced-motion: reduce)');
  let still=callbacks.still??reduceMotion.matches,reduced=simple||still;
  let animation= !still&&callbacks.effects!==false, layerID=0;
  const stop=()=>{
    cancelAnimationFrame(raf);
    for(const obj of resources)obj.dispose();
    renderer.dispose();
    renderer.forceContextLoss();
  };
  signal.addEventListener('abort',stop,{once:true});
  for(const t of resources){t.colorSpace=T.SRGBColorSpace;t.anisotropy=4;}
  if(!company)world.background=new T.Color(0x100e14);
  // Only specular highlights use an environment map. The cottage itself has world-space geometry.
  const env=track(procedural(256,c=>{}));
  env.image.height=128;
  const ctx=env.image.getContext('2d');
  ctx.fillStyle='#271913';ctx.fillRect(0,0,256,128);
  ctx.drawImage(shop.image,0,33,256,56);ctx.drawImage(woods.image,102,33,52,39);
  env.mapping=T.EquirectangularReflectionMapping;
  if(!simple)world.environment=env;
  world.environmentIntensity=.54;
  const hemi=new T.HemisphereLight(0xfcefdc,0xac8575,.89);world.add(hemi);
  const key=new T.DirectionalLight(0xffdba3,1.76);
  key.position.set(-3,6,2.3);world.add(key);
  key.castShadow=true;key.shadow.mapSize.set(1536,1536);
  Object.assign(key.shadow.camera,{left:-4.6,right:4.6,top:4.6,bottom:-4.6,near:.25,far:15});
  key.shadow.normalBias=.004;key.shadow.bias=-.00026;key.shadow.radius=3;
  renderer.shadowMap.enabled=!simple;renderer.shadowMap.type=T.PCFSoftShadowMap;
  renderer.shadowMap.autoUpdate=false;
  const blue=new T.DirectionalLight(0x8ee0ff,1.57);
  blue.position.set(2,2.3,-3.8);world.add(blue);
  // cottage.bin stores Blender positions, normals and UVs in a right-handed Y-up basis.
  const grain=track(surface(true));
  grain.wrapS=grain.wrapT=T.RepeatWrapping;

  const observables={woods,apothecary:shop};
  for(const [key,[vertices,indices]] of Object.entries(cottage)){
    if(company&&key==='woods')continue;
    const geo=track(new T.BufferGeometry());
    const buf=new T.InterleavedBuffer(new Float32Array(vertices),8);
    geo.setAttribute('position',new T.InterleavedBufferAttribute(buf,3,0));
    geo.setAttribute('normal',new T.InterleavedBufferAttribute(buf,3,3));
    geo.setAttribute('uv',new T.InterleavedBufferAttribute(buf,2,6));
    geo.setIndex(indices);
    const [r,g,b,metal,rough]=finish[key];
    const image=observables[key];
    let material;
    if(image){
      material=new T.MeshBasicMaterial({map:image,color:new T.Color().setScalar(key==='woods'?1.03:.69),side:T.DoubleSide});
    }else{
      const oak=key.startsWith('Oak');
      const config={side:T.DoubleSide,color:oak?new T.Color(r,g,b).multiplyScalar(3.95):new T.Color(r,g,b)};
      if(oak)config.map=grain;
      material=simple?new T.MeshLambertMaterial(config):new T.MeshStandardMaterial({...config,metalness:metal,roughness:rough});
      if(key==='Taper flame'||key==='Glow panes'){material.emissive.set(0xffaf49);material.emissiveIntensity=1.55;}
      if(key==='Green tonic')material.emissive.set(0x0e4944);
    }
    const object=new T.Mesh(geo,track(material));
    world.add(object);
  }
  const mats={};
  for(const [name,[r,g,b,metalness,roughness]] of Object.entries(palette)){
    const color=new T.Color(r,g,b);
    const m=mats[name]=track(simple?new T.MeshLambertMaterial({color}):new T.MeshStandardMaterial({color,metalness,roughness}));
    if(name==='Taper flame'){m.emissive.set(0xffcc6e);m.emissiveIntensity=2;}
    if(name==='Amethyst'){m.emissive.set(0x6527d8);m.emissiveIntensity=.19;m.flatShading=true;}
    if(['Midnight baize','Walnut veneer'].includes(name)){
      m.color.set(0xffffff);m.map=name==='Walnut veneer'?grain:track(surface(false));m.bumpMap=simple?null:m.map;m.bumpScale=.001;
    }
  }
  const templates={};
  for(const [k,parts] of Object.entries(models)){
    const group=templates[k]=new T.Group();
    for(const [m,[v,ix]] of Object.entries(parts)){
      const geo=track(new T.BufferGeometry());
      const buf=new T.InterleavedBuffer(new Float32Array(v),6);
      geo.setAttribute('position',new T.InterleavedBufferAttribute(buf,3,0));
      geo.setAttribute('normal',new T.InterleavedBufferAttribute(buf,3,3));
      // Place the grain and felt in the table's horizontal plane, centred on the inlay.
      if(m==='Walnut veneer'||m==='Midnight baize'){
        const uv=new Float32Array(v.length/3);
        const span=m==='Walnut veneer'?7.45:5.96;
        for(let i=0;i<v.length;i+=6){
          uv[i/3]=.5+v[i]/span;
          uv[i/3+1]=.5-v[i+2]/span;
        }
        geo.setAttribute('uv',new T.BufferAttribute(uv,2));
      }
      geo.setIndex(ix);
      const obj=new T.Mesh(geo,mats[m]);obj.castShadow=k!=='table';obj.receiveShadow=true;
      group.add(obj);
    }
  }
  const place=(parent,obj,x,y,z,ry=0,size=1)=>{
    obj.position.set(x,y,z);obj.rotation.y=ry;obj.scale.setScalar(size);parent.add(obj);return obj;
  };
  const model=(p,k,...args)=>place(p,templates[k].clone(),...args);
  const plane=track(new T.PlaneGeometry()),circle=track(new T.CircleGeometry(.5,40));
  const paper=(tx,x=0,y=0,w=1,h=1,lit=.25)=>{
    const map=track(tx.clone());map.repeat.set(1/w,1/h);map.offset.set(x/w,1-(y+1)/h);map.needsUpdate=true;
    return track(new T.MeshStandardMaterial({map,emissive:0xffffff,emissiveMap:map,emissiveIntensity:lit,roughness:.68}));
  };
  const flat=(p,m,x,y,z,w,h,round=false)=>{
    const obj=place(p,new T.Mesh(round?circle:plane,m),x,y,z);
    obj.rotation.x=-pi/2;obj.scale.set(w,h,1);obj.receiveShadow=true;return obj;
  };
  const backs=Array.from({length:8},(_,i)=>paper(spells,i%4,i>>2,4,2,.48));
  const portraits=colors.map((_,i)=>paper(faces,i,0,5,1,.27));
  const enamel=colors.map(color=>track(new T.MeshStandardMaterial({color,roughness:.4})));
  const gradient=track(procedural(128,c=>{
    const g=c.createRadialGradient(64,64,0,64,64,64);
    for(const [t,a] of [[0,1],[.33,.58],[.68,.15],[1,0]])g.addColorStop(t,'rgba(255,255,255,'+a+')');
    c.fillStyle=g;c.fillRect(0,0,128,128);
  }));
  const shade=track(new T.MeshBasicMaterial({color:0x0a0314,map:gradient,transparent:true,depthWrite:false,opacity:.88}));
  const lightMat=track(new T.SpriteMaterial({map:gradient,color:0xff9d36,transparent:true,opacity:.68,depthWrite:false,blending:T.AdditiveBlending}));
  const sparkle=track(new T.SpriteMaterial({map:gradient,color:0xffdb65,transparent:true,depthWrite:false,blending:T.AdditiveBlending}));
  const shadows=(p,x,z,w,d,y=.006)=>flat(p,shade,x,y,z,w,d);
  model(world,'table',0,0,0);
  model(world,'board',0,.006,0);
  const print=flat(world,paper(board,0,0,1,1,.11),0,.061,0,2.525,2.936);
  print.userData.cmd='board';
  const lights=[];
  const props=[];
  // Local pools of firelight on the apron, floorboards and windowsill.
  place(world,new T.PointLight(0xff711d,11,6),-5.12,-1.26,-5.12);
  for(const x of [-3.1,3.03]){
    const y=x<0?1.42:1.78;
    place(world,new T.Sprite(lightMat),x,y,-6.99,0,1.86);
    place(world,new T.PointLight(0xffa244,3.1,3.8),x,y,-6.79);
  }
  for(const [x,y,z] of [[-5.34,-1.38,-5.34],[5.6,.12,-5.58],[5.86,1.84,-5.31]]){
    place(world,new T.Sprite(lightMat),x,y,z,0,x<0?3.5:1.12);
  }
  for(const [x,z,s] of [[-2.53,-2.22,1.12],[2.54,-2.17,.96],[-3.33,.82,.69],[3.33,.92,.82]]){
    const set=model(world,'tapers',x,0,z,0,s);props.push([set,shadows(world,x,z,.9,.7)]);
    for(const [a,y,b,r] of [[0,.88,0,.78],[.19,.52,.17,.52],[-.15,.35,.13,.39]]){
      place(set,new T.Sprite(lightMat),a,y,b,0,r);
    }
    lights.push(place(world,new T.PointLight(0xff9c36,2.4,3),x,.73*s,z));
  }
  for(const [x,z,r] of [[2.03,-2.82,-.28],[-1.94,-2.94,.35]]){
    props.push([model(world,'books',x,0,z,r,.9),model(world,'elixir',x,.41,z,0,.95),shadows(world,x,z,1.3,1.4)]);
  }
  for(const [x,z,s] of [[-3.43,-.48,1.08],[3.44,-.5,.82],[-2.75,2.05,.89],[2.49,2.38,1.1]])props.push([model(world,'crystals',x,0,z,0,s)]);
  const aide=flat(world,paper(guide),-1.91,.009,2.58,1.04,.76);
  aide.rotation.z=-.35;aide.userData.cmd='help';
  const motes=Array.from({length:62},()=>place(world,new T.Sprite(sparkle),(Math.random()-.5)*8,Math.random()*2.4,(Math.random()-.88)*6,0,.011+Math.random()*.036));
  const dice=model(world,'die',.74,.166,.53);
  for(let j=0;j<6;j++){
    const number=[1,1,2,2,3,3][j];
    const digit=track(procedural(128,c=>{
      c.fillStyle='#211629';c.font='bold 97px Georgia,serif';c.textAlign='center';c.fillText(String(number),64,95);
    }));
    const digitMesh=new T.Mesh(plane,track(new T.MeshBasicMaterial({map:digit,transparent:true,depthWrite:false})));
    const dir=[vec(0,1),vec(0,-1),vec(1),vec(-1),vec(0,0,1),vec(0,0,-1)][j];
    digitMesh.position.copy(dir).multiplyScalar(.1045);
    digitMesh.quaternion.setFromUnitVectors(vec(0,0,1),dir);digitMesh.scale.setScalar(.158);dice.add(digitMesh);
  }
  const dynamic=new T.Group();world.add(dynamic);
  const tweens=[];
  const stone=(n,x,y,z,a,tilt,size=1)=>{
    const o=model(dynamic,'stone',x,y,z,0,size);
    o.rotation.set(tilt,a,0,'YXZ');
    if(n){
      const face=place(o,new T.Mesh(plane,backs[n-1]),0,.298,.095);
      face.scale.set(.356,.45,1);
    }
    return o;
  };
  function fly(o,from,rot,scale=1,delay=0,diceRoll=false){
    if(!reduced)tweens.push({o,from,rot,scale,start:performance.now()+delay,end:o.position.clone(),dest:o.rotation.clone(),sz:o.scale.x,diceRoll});
  }
  // In the overhead view, line up the faces along the player's edge. Slide
  // them slightly inward so the raised ends don't cover the first life row.
  // The face mesh is absent for all concealed stones, at every camera angle.
  const rackStones=[];
  const rackPose=(x,z,yaw,tilt,face,k)=>{
    const angle=tilt+(-1.04-tilt)*k,direction=yaw+(face-yaw)*k;
    const offset=.298*(Math.sin(tilt)*(1-k)-Math.sin(angle))+.24*k;
    return {p:vec(x+offset*Math.sin(direction),.033+.055*k,z+offset*Math.cos(direction)),
      r:new T.Euler(angle,direction,0,'YXZ')};
  };
  let lean=0;
  function leanRacks(value){
    if(lean===value)return;
    lean=value;
    for(const {o,x,z,yaw,tilt,face} of rackStones){
      const {p,r}=rackPose(x,z,yaw,tilt,face,lean);
      const arrival=tweens.find(t=>t.o===o);
      if(arrival){arrival.end.copy(p);arrival.dest.copy(r);}
      else{o.position.copy(p);o.rotation.copy(r);}
    }
    renderer.shadowMap.needsUpdate=true;
  }
  const marks=new Map();
  const ribbon=track(procedural(512,c=>{
    c.strokeStyle=c.fillStyle='#fff';
    c.lineWidth=5;c.shadowBlur=14;c.shadowColor='#fff';
    for(const y of [104,386]){
      c.beginPath();c.moveTo(12,y);c.lineTo(500,y);c.stroke();
      for(const x of [12,500]){
        c.beginPath();c.moveTo(x-9,y);c.lineTo(x,y-31);c.lineTo(x+9,y);c.lineTo(x,y+31);c.fill();
      }
    }
  }));
  const marking=color=>track(new T.MeshBasicMaterial({map:ribbon,transparent:true,color,depthWrite:false}));
  const focus=marking(0x8effdf),aim=marking(0xffc459);
  function highlight(pid,targets=[]){
    for(const [id,o] of marks){
      const material=id===pid?focus:aim;
      const visible=id===pid||targets.includes(id);
      if(o.visible===visible&&o.material===material)continue;
      o.visible=visible;o.material=material;dirty=true;layerID++;
    }
  }
  const owlNumbers=Array.from({length:4},(_,i)=>{
    const map=track(procedural(128,c=>{
      c.fillStyle='#ffda8a';c.strokeStyle='#ffe5ab';c.lineWidth=4;
      c.beginPath();c.arc(64,64,58,0,pi*2);c.stroke();
      c.font='bold 88px Georgia,serif';c.textAlign='center';c.fillText(String(i+1),64,94);
    }));
    return track(new T.MeshBasicMaterial({map,transparent:true,depthWrite:false}));
  });
  const magic=createSpellcraft({cam,track,rackPos,pack,template:templates.stone,faces:backs});
  const freeze=simple?frozenView(renderer,track):null;
  if(!simple)world.add(magic.lamp);
  const actors=new Map();
  const alignActor=(pid,actor)=>{
    const i=seats?.findIndex(s=>s.pid===pid)??-1;
    actor.mount.visible=i>=0;
    if(i<0)return;
    const [x,z,a]=rackPos(i,seats.length),d=actor.rig.model?4.16-Math.hypot(x,z):actor.rig.offset??.88;
    actor.rig.local=i===0&&!game.spectator;
    actor.rig.state=game.avatarEffects?.[game.seats.findIndex(s=>s.pid===pid)];
    actor.rig.still=still;
    actor.mount.userData.cmd='seat:'+game.seats.findIndex(s=>s.pid===pid);
    actor.mount.position.set(x+Math.sin(a)*d,actor.rig.baseY??0,z+Math.cos(a)*d);
    actor.mount.rotation.y=a+pi;
  };
  function bindCharacter(pid,rig){
    actors.get(pid)?.detach();
    if(!rig)return;
    const mount=new T.Group();mount.name='Actor '+pid;
    const unbind=magic.bindCharacter(pid,rig);
    if(rig.root&&rig.mount!==false){world.add(mount);mount.add(rig.root);}
    const actor={rig,mount,detach(){
      if(actors.get(pid)!==actor)return;
      mount.removeFromParent();mount.clear();unbind();actors.delete(pid);
      dirty=true;renderer.shadowMap.needsUpdate=true;
    }};
    actors.set(pid,actor);alignActor(pid,actor);dirty=true;renderer.shadowMap.needsUpdate=true;
    return actor.detach;
  }
  signal.addEventListener('abort',()=>{for(const actor of actors.values())actor.detach();},{once:true});
  let fxNeedsStart=false;
  function cancel(){
    if(!magic.active)return;
    magic.stop();fxNeedsStart=false;dirty=true;renderer.shadowMap.needsUpdate=true;callbacks.finish();
  }
  function launch(n,pid,origin,rotation,slot){
    const preview=!slot;
    input.clear();transition=null;
    magic.start({n,pid,origin,rotation,slot,preview,order:seats.map(s=>s.pid)});
    layerID++;
    if(magic.active){
      fxNeedsStart=true;dirty=true;
      callbacks.start(n,preview);
    }
  }
  function demonstrate(n,pid=seats?.[0].pid){
    if(!seats?.length)return;
    const [x,z]=rackPos(seats.findIndex(s=>s.pid===pid),seats.length);
    actors.get(pid)?.rig.cue?.('cast');
    launch(n,pid,vec(x,.63,z),new T.Quaternion().setFromEuler(new T.Euler(-.15,pi,0,'YXZ')));
  }
  const pileX=1.54,pileZ=-.33;
  function syncCompany(){
    if(!company)return;
    for(const [pid,actor] of actors)if(actor.rig.model&&!seats.some(s=>s.pid===pid))actor.detach();
    const chairs=[];
    for(const [i,s] of seats.entries()){
      const model=callbacks.avatar(s.pid);
      const actor=actors.get(s.pid);
      if(!actor||actor.rig.model&&actor.rig.model!==model){
        const rig=company.make(model,i);
        if(rig)bindCharacter(s.pid,rig);
      }
      const a=rackPos(i,seats.length)[2];
      chairs.push([Math.sin(a)*3.55,Math.cos(a)*3.55]);
    }
    for(const group of props){
      const {x,z}=group[0].position;
      const safe=chairs.every(([cx,cz])=>Math.hypot(x-cx,z-cz)>1.03);
      for(const o of group)o.visible=safe;
    }
  }
  function wave(pid){
    if(still)return;
    actors.get(pid)?.rig.cue?.('wave');
    dirty=true;
  }
  function update(g,ordered,resuming=false) {
    if(game===g)return;
    const prev=!resuming&&game?.match===g.match&&game?.round===g.round&&game.rev+1===g.rev?game:null;
    const last=prev?g.history.at(-1):null;
    const oldOrder=seats;
    const hit=animation&&prev&&successfulCast(game,g);
    const same=game?.match===g.match&&game?.round===g.round&&game.rev===g.rev
      &&seats?.length===ordered.length&&seats.every((s,i)=>s.pid===ordered[i].pid);
    if(same&&magic.active){game=g;seats=ordered;return;}
    if(magic.active)cancel();
    if(!same)input.clear();
    if(seats?.length!==ordered.length)layoutDirty=true;
    game=g;seats=ordered;layerID++;
    syncCompany();
    for(const [pid,actor] of actors)alignActor(pid,actor);
    if(last){
      const caster=actors.get(last.pid)?.rig;
      if(last.n)caster?.cue?.(last.hit?'cast':'miss');
      if(g.phase==='over')for(const pid of g.winners)actors.get(pid)?.rig.cue?.('win');
    }
    dynamic.clear();tweens.length=0;rackStones.length=0;marks.clear();
    const slots=Array(9).fill(0);
    g.board.forEach((n,i)=>{
      const x=(.154+slots[n]++*.1-.5)*2.525,z=((8.5-n)*.125-.5)*2.936;
      const o=stone(n,x,.115,z+.15,0,-pi/2,.51);
      o.userData.cmd='cast:'+n;
      shadows(dynamic,x,z,.37,.49,.063);
      if(hit&&i===g.board.length-1){
        const seat=oldOrder.findIndex(s=>s.pid===last.pid);
        if(seat>=0){
          const [px,pz,a]=rackPos(seat,oldOrder.length);
          const side=(last.index-(oldOrder[seat].hand.length-1)/2)*.473;
          const angle=Math.atan2(-px,5-pz);
          const yaw=seat?a+pi+T.MathUtils.clamp(Math.atan2(Math.sin(angle-a-pi),Math.cos(angle-a-pi)),-.67,.67):pi;
          const {p,r}=rackPose(px+side*Math.cos(a),pz-side*Math.sin(a),yaw,seat?-.32:-.15,a+pi,lean);
          const rotation=new T.Quaternion().setFromEuler(r);
          const origin=p.add(vec(0,.298,0).applyQuaternion(rotation));
          launch(n,last.pid,origin,rotation,o);
        }
      }
    });
    g.owl.forEach((has,i)=>{
      if(!has)return;
      const [x,z]=owlPoint(i);
      const o=stone(0,x,.115,z-.155,0,pi/2,.52);
      o.userData.cmd='owl:'+i;shadows(dynamic,x,z,.4,.5,.063);
      if(!g.spectator&&g.phase==='owl'&&ordered[0].pid===g.turn){
        flat(dynamic,owlNumbers[i],x,.168,z,.162,.162).userData.cmd=o.userData.cmd;
      }
    });
    for(let i=0;i<g.deck;i++){
      const x=pileX+(i%2)*.279,z=pileZ+((i>>1)%2)*.38;
      stone(0,x,.067+Math.floor(i/4)*.117,z-.178,0,pi/2,.6).userData.cmd='board';
      if(i<4)shadows(dynamic,x,z,.48,.62);
    }
    dice.rotation.set(g.roll===3?-pi/2:0,.22,g.roll===2?pi/2:0,'YXZ');
    if(last?.roll) fly(dice,vec(.72,.17,.55),new T.Euler(0,0,0,'YXZ'),1,0,true);
    const stacked={};
    for(const [i,s] of ordered.entries()){
      const [x,z,a]=rackPos(i,ordered.length);
      const colorIndex=g.seats.findIndex(t=>t.pid===s.pid);
      const before=prev?.seats[colorIndex];
      const near=i===0;
      const dx=Math.cos(a),dz=-Math.sin(a);
      const angle=near?pi:Math.atan2(-x,5-z);
      const mark=flat(dynamic,aim,x,.012,z,Math.max(1.2,.473*s.hand.length+.22),1.24);
      mark.rotation.z=a;mark.visible=false;marks.set(s.pid,mark);
      s.hand.forEach((n,j)=>{
        const offset=(j-(s.hand.length-1)/2)*.473;
        const xx=x+offset*dx,zz=z+offset*dz;
        // Keep the front of every other rack readable from this player's chair.
        const yaw=near?pi:a+pi+T.MathUtils.clamp(Math.atan2(Math.sin(angle-a-pi),Math.cos(angle-a-pi)),-.67,.67);
        const tilt=near?-.15:-.32;
        const o=stone(g.spectator||near?0:n,xx,.033,zz,yaw,tilt);
        const {p,r}=rackPose(xx,zz,yaw,tilt,a+pi,lean);
        o.position.copy(p);o.rotation.copy(r);rackStones.push({o,x:xx,z:zz,yaw,tilt,face:a+pi});
        o.userData.cmd='seat:'+colorIndex;
        shadows(dynamic,xx,zz,.74,.48).rotation.z=yaw;
        if(before && j>=before.hand.length)fly(o,vec(pileX,.2,pileZ),new T.Euler(pi/2,0,0,'YXZ'),.6,85*j);
      });
      for(let j=0;j<s.hp;j++){
        const u=(j%3-1)*.269, r=.405+Math.floor(j/3)*.262;
        const xx=x+u*dx+r*Math.sin(a),zz=z+u*dz+r*Math.cos(a);
        const coin=model(dynamic,'life',xx,.009,zz);
        coin.children[0].material=enamel[colorIndex];
        coin.userData.cmd='seat:'+colorIndex;
        flat(dynamic,portraits[colorIndex],xx,.034,zz,.244,.244,true).userData.cmd=coin.userData.cmd;
        shadows(dynamic,xx,zz,.37,.38);
      }
      for(let j=0;j<s.secrets.length;j++){
        const p=stone(0,x+dx*.79+Math.sin(a)*.5,.056+.102*j,z+dz*.79+Math.cos(a)*.5,a,pi/2,.5);
        p.userData.cmd='seat:'+colorIndex;
        if(last?.owl!=null && s.pid===last.pid && j===s.secrets.length-1){
          const [ox,oz]=owlPoint(last.owl);
          fly(p,vec(ox,.115,oz-.155),new T.Euler(pi/2,0,0,'YXZ'),.52);
        }
      }
      const sc=Math.min(s.score,8);
      const px=sc?([0,.337,.408,.49,.566,.644,.72,.796,.875][sc]-.5)*2.525:((colorIndex-(ordered.length-1)/2)*.19);
      const pz=sc?((sc%2?.922:.907)-.5)*2.936:1.63;
      const token=model(dynamic,'score',px,sc?.064+(stacked[sc]||0)*.043:.006,pz);
      token.userData.cmd='seat:'+colorIndex;
      stacked[sc]=(stacked[sc]||0)+1;token.children[0].material=enamel[colorIndex];
    }
    dirty=true;renderer.shadowMap.needsUpdate=true;
  }
  let transition=null,dirty=true,lastDraw=-1,w=0,h=0;
  let hint=null,probe=null;
  const ray=new T.Raycaster(),ndc=new T.Vector2();
  function target({x,y}){
    if(!w||!h||exploring||magic.active)return '';
    ray.setFromCamera(ndc.set(x/w*2-1,1-y/h*2),cam);
    const objects=[dynamic,print,aide];
    for(const {mount} of actors.values())if(mount.visible)objects.push(mount);
    for(const hit of ray.intersectObjects(objects)){
      let ob=hit.object;
      while(ob&&!ob.userData.cmd)ob=ob.parent;
      if(ob)return ob.userData.cmd;
    }
    return '';
  }
  function pointAt(cmd){
    if(hint===cmd)return;
    hint=cmd;
    canvas.style.cursor=cmd?'pointer':'';
    callbacks.hover?.(cmd);
  }
  function move(ratio,dx=0,dy=0,anchor){
    if(!frame||magic.active)return;
    transition=null;dirty=true;layerID++;
    if(exploring){
      yaw-=dx*.008;
      pitch=T.MathUtils.clamp(pitch+dy*.004,-.28,.49);
      view.zoom=T.MathUtils.clamp(view.zoom*ratio,.78,2);
    }else{
      view=moveLens(frame,view,ratio,dx,dy,anchor);
    }
  }
  const input=gestures(canvas,signal,{
    move,hover(pos){probe=pos;if(!pos)pointAt('');},
    pick(pos){if(!exploring&&!magic.active)callbacks.tap(target(pos)||'clear');}
  });
  function reset(mode='seat'){
    transition=(!reduced&&w&&h&&!exploring&&mode!=='cottage')
      ?{p:cam.position.clone(),q:cam.quaternion.clone(),f:cam.fov,start:performance.now(),lean,
        ox:cam.view?.offsetX||0,oy:cam.view?.offsetY||0}:null;
    input.clear();dirty=layoutDirty=true;layerID++;top=mode==='top';exploring=mode==='cottage';
    pitch=yaw=0;view={x:0,y:0,zoom:1};
  }
  function fit(resize){
    const safe=host.querySelector('.ab-safe')?.getBoundingClientRect();
    const b=host.getBoundingClientRect();
    const bottom=host.querySelector('.ab-studio')?.offsetHeight||0;
    const area=safe?.width>0&&safe.height>0?{
      x:safe.left-b.left+safe.width/2,y:safe.top-b.top+safe.height/2,width:safe.width,height:safe.height
    }:{x:w/2,y:(h-bottom)/2,width:w*.96,height:Math.max(1,h-bottom)*.96};
    const next=tableFrame(top,seats?.length||2,area);
    if(frame&&resize){
      view.x*=next.scale/frame.scale;view.y*=next.scale/frame.scale;
    }
    frame=next;
    view=moveLens(frame,view,1);
  }
  function draw(t){
    raf=requestAnimationFrame(draw);
    // At most one hit-test per displayed frame, even with a high rate mouse.
    const active=tweens.length||input.dragging||magic.active||transition;
    if(document.hidden||t-lastDraw<(simple?(active?55:95):active?15:31))return;
    if(probe){pointAt(target(probe));probe=null;}
    const dt=Math.max(.001,Math.min(.1,(t-lastDraw)/1000));lastDraw=t;
    const resize=w!==host.clientWidth||h!==host.clientHeight;
    if(reduced&&![...actors.values()].some(a=>a.rig.moving||!a.rig.model)&&!magic.active&&!dirty&&!resize&&!layoutDirty)return;
    dirty=false;
    if(resize){
      w=host.clientWidth;h=host.clientHeight;if(!h||!w)return;
      renderer.setPixelRatio(Math.min(1.7,devicePixelRatio,Math.sqrt((simple?675000:2500000)/(w*h))));
      renderer.setSize(w,h,false);cam.aspect=w/h;
    }
    if(!w||!h)return;
    if(layoutDirty||resize){fit(resize);layoutDirty=false;}
    let ox=0,oy=0,angle=top?1:0;
    if(exploring){
      const elevation=.512+pitch;
      const radial=7.34*Math.cos(elevation);
      cam.position.set(radial*Math.sin(yaw),7.34*Math.sin(elevation),radial*Math.cos(yaw));
      cam.lookAt(0,.37,0);
      const half=Math.max(.485,.672/cam.aspect);
      cam.fov=2*Math.atan(half/view.zoom)*180/pi;
    }else{
      cam.position.set(0,frame.y,frame.z);
      cam.rotation.set(-frame.pitch,0,0,'YXZ');
      // Momentarily show the complete effect, preserving the player's framing.
      const projection=lens(frame,magic.active?{zoom:1,x:0,y:0}:view,h);
      cam.fov=projection.fov;ox=w*.5-projection.x;oy=h*.5-projection.y;
    }
    if(transition){
      const x=T.MathUtils.clamp((t-transition.start)/380,0,1),k=1-x*x*(3-2*x);
      cam.position.lerp(transition.p,k);cam.quaternion.slerp(transition.q,k);
      cam.fov=T.MathUtils.lerp(cam.fov,transition.f,k);
      ox=T.MathUtils.lerp(ox,transition.ox,k);oy=T.MathUtils.lerp(oy,transition.oy,k);
      angle=T.MathUtils.lerp(angle,transition.lean,k);
      if(x===1)transition=null;
    }
    leanRacks(angle);
    cam.setViewOffset(w,h,ox,oy,w,h);
    cam.updateMatrixWorld();
    for(let i=tweens.length-1;i>=0;i--){
      const {o,from,rot,end,dest,start,scale,sz,diceRoll}=tweens[i];
      const v=T.MathUtils.clamp((t-start)/(diceRoll?840:590),0,1);
      const f=v*v*(3-2*v);
      o.position.lerpVectors(from,end,f);o.position.y+=Math.sin(pi*v)*(diceRoll?.48:.92);
      o.scale.setScalar(scale+(sz-scale)*f);
      for(const k of ['x','y','z'])o.rotation[k]=rot[k]+(dest[k]-rot[k])*f+(diceRoll&&k!=='y'?pi*4*f:0);
      if(v===1)tweens.splice(i,1);
      dirty=true;renderer.shadowMap.needsUpdate=true;
    }
    if(!reduced){
      lights.forEach((l,i)=>l.intensity=2.25+.13*Math.sin(t*.013+i)+.07*Math.sin(t*.031+i));
      motes.forEach((m,i)=>{m.position.y=(m.position.y+dt*(.03+i*.001))%2.5;m.scale.setScalar(.026+.017*Math.sin(t*.002+i));});
    }
    callbacks.look?.(yaw);
    for(const [pid,{mount,rig}] of actors){
      if(rig.model){
        const nearView=exploring&&cam.position.distanceToSquared(mount.position)<19;
        mount.visible=exploring?!nearView:!rig.local||top;
      }
      if(!rig.tick)continue;
      rig.speaking=callbacks.speaking?.(pid);
      rig.tick(dt,t);
      if(rig.moving)dirty=true;
      if(!rig.model||rig.moving)renderer.shadowMap.needsUpdate=true;
    }
    if(magic.active){
      if(fxNeedsStart){
        magic.active.now=t;fxNeedsStart=false;
      }
      magic.tick(t,canvas.height);
      if(!magic.active){renderer.shadowMap.needsUpdate=true;callbacks.finish();dirty=true;}
    }
    if(magic.active&&freeze&&![...actors.values()].some(a=>!a.rig.model||a.rig.moving)&&(!magic.active.slot||!magic.active.slot.visible)){
      freeze(world,cam,layerID);
    }else renderer.render(world,cam);
    if(magic.active){
      renderer.autoClear=false;
      renderer.render(magic.scene,cam);
      renderer.autoClear=true;
    }
  }
  raf=requestAnimationFrame(draw);
  return {update,reset,demonstrate,cancel,wave,highlight,
    layout(){layoutDirty=true;},
    pan(dx,dy){move(1,dx,dy);},
    motion(value){
      still=value;reduced=simple||still;dirty=true;
      for(const {rig} of actors.values())rig.still=still;
      if(still){transition=null;cancel();animation=false;const saved=game;game=null;update(saved,seats);}
    },
    get enabled(){return animation;},
    set enabled(v){animation=!!v;if(!v)cancel();},
    bindCharacter,
    zoom:ratio=>move(ratio)};
}
