import {Group as TweenGroup, Tween, Easing} from '@tweenjs/tween.js';
import {top,depth,wells,boardKey,boardPositions,planPieces,deploymentPlan} from './board-layout.mjs';
import {prepareAtelier,dealBounds} from './atelier.mjs';

const paints = ['Jade','Crimson','Ochre','Cobalt'];
const isPawn = q => q.variant==='agent' || q.variant==='mentat';
const family = q => isPawn(q) ? 'agent' : q.variant==='cube' || q.variant==='dreadnought' ? 'troop' : 'token';
const clamp = t=>Math.max(0,Math.min(1,t));
const ease = t=>Easing.Sinusoidal.InOut(clamp(t));

function softContact(T) {
  const n=48, pixels=new Uint8Array(n*n*4);
  for(let i=0;i<n*n;i++) {
    const r=Math.hypot(i%n+.5-n/2,Math.floor(i/n)+.5-n/2)/(n/2);
    pixels.set([255,255,255,Math.round(157*(1-ease((r-.17)/.83)))],4*i);
  }
  const map=new T.DataTexture(pixels,n,n);
  map.magFilter=T.LinearFilter;
  map.needsUpdate=true;
  return new T.MeshBasicMaterial({map,color:0x0d0706,transparent:true,depthWrite:false});
}

// A very fine grain beneath the paint. Project in local coordinates so the
// fibres turn with each pawn and continue over the bevels of the troop cubes.
function woodFinish(T) {
  const n=256, pixels=new Uint8Array(n*n*4), tau=Math.PI*2;
  let seed=2021;
  const noise=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296);
  for(let j=0;j<n;j++)for(let i=0;i<n;i++) {
    const a=i*tau/n, b=j*tau/n;
    const rings=b+.032*Math.sin(a+.35*Math.sin(2*b))+.013*Math.cos(3*a+2*b);
    const line=Math.sin(63*rings+.73*Math.cos(17*b)+noise()*.46);
    const v=Math.round(226+9*line+7*Math.cos(21*rings)+20*(noise()-.5));
    pixels.set([v,v,v,255],(j*n+i)*4);
  }
  const map=new T.DataTexture(pixels,n,n);
  map.wrapS=map.wrapT=T.RepeatWrapping;
  map.magFilter=T.LinearFilter;
  map.minFilter=T.LinearMipmapLinearFilter;
  map.generateMipmaps=map.needsUpdate=true;
  return ({geometry,material})=>{
    if(!geometry.attributes.uv) {
      const p=geometry.attributes.position, uv=new T.BufferAttribute(new Float32Array(p.count*2),2);
      for(let i=0;i<p.count;i++)uv.setXY(i,.37*p.getX(i)-.16*p.getZ(i),.48*p.getY(i)+.35*p.getZ(i)+.063*p.getX(i));
      geometry.setAttribute('uv',uv);
    }
    if(!material.map) {
      material.map=map;
      material.roughnessMap=map;
      material.roughness=.49;
      material.color.multiplyScalar(1.084);
    }
  };
}

// Use the GLB as a parts bin. Each piece variant has its original geometry,
// painted finish and printed face. Repeated tokens share one instance buffer.
function inventory(T,source) {
  const models=new Map(), finish=woodFinish(T);
  for(const object of source.children) {
    const variant=object.userData.variant;
    if(!variant)continue;
    const color=paints.indexOf(object.material?.name);
    const key=variant+'/'+color;
    if(models.has(key))continue;
    object.position.set(0,0,0);
    object.quaternion.identity();
    object.updateMatrixWorld(true);
    const size=new T.Box3().setFromObject(object).getSize(new T.Vector3());
    const parts=[];
    object.traverse(mesh=>{
      if(mesh.isMesh)parts.push({geometry:mesh.geometry,material:mesh.material,matrix:mesh.matrixWorld.clone()});
    });
    if(color!==-1 || variant==='mentat' || variant==='water' || variant.startsWith('spice-'))parts.forEach(finish);
    models.set(key,{size,parts});
    if(color===0) {
      // Hagal uses the unused third set of pieces in the two-player game.
      const rival=parts.map(part=>{
        const material=part.material.clone();
        material.color.setHex(0xac81dc);
        return {...part,material};
      });
      models.set(variant+'/4',{size,parts:rival});
    }
  }
  return models;
}

function motion(tweens,clock,piece,goal,delay,contact) {
  const from={...piece.pose}, pose=piece.pose;
  const distance=Math.hypot(goal.x-from.x,goal.z-from.z);
  const arc=Math.min(isPawn(goal)?11:6.2,1.3+distance*.13);
  const duration=isPawn(goal)?620:Math.min(470,285+distance*3.4);
  const twist=Math.atan2(Math.sin(goal.yaw-from.yaw),Math.cos(goal.yaw-from.yaw));
  const progress={value:0};
  return new Tween(progress,tweens).to({value:1},duration).delay(delay)
    .onUpdate(({value:t})=>{
      const glide=ease((t-.075)/.82);
      const lift=t<.34 ? ease(t/.34) : 1-ease((t-.34)/.66);
      pose.x=from.x+(goal.x-from.x)*glide;
      pose.z=from.z+(goal.z-from.z)*glide;
      pose.y=from.y+(goal.y-from.y)*glide+arc*lift;
      pose.yaw=from.yaw+twist*glide+.094*lift;
      pose.tilt=.088*lift*Math.cos(t*Math.PI);
      pose.scale=from.scale+(goal.scale-from.scale)*glide;
      pose.lift=lift;
    }).onComplete(()=>{
      piece.tween=null;
      contact();
    }).start(clock);
}

export async function createBoard({THREE:T,GLTFLoader,scene,seats,g,pid,sound,draw:invalidate}) {
  const key=boardKey(g.opts),base='/games/dune/';
  const [metadata,print,library,fittings]=await Promise.all([
    fetch(base+'boards/boards.json').then(r=>{
      if(!r.ok)throw Error('Unable to load the Dune board layout');
      return r.json();
    }),
    new T.TextureLoader().loadAsync(base+'boards/'+key+'.webp'),
    new GLTFLoader().loadAsync(base+'pieces.glb'),
    new GLTFLoader().loadAsync(base+'atelier.glb')
  ]);
  const board=metadata.boards[key], width=depth*board.units[0]/board.units[1];
  const positions=boardPositions(board), models=inventory(T,library.scene);
  const atelier=prepareAtelier(T,fittings.scene,print);
  const root=new T.Group(), targets=[], tweens=new TweenGroup();
  root.name='Dune · '+key;
  function add(geometry,material,x,y,z,parent=root) {
    const mesh=new T.Mesh(geometry,material);
    mesh.position.set(x,y,z);
    parent.add(mesh);
    return mesh;
  }
  atelier.solid('BoardBase',root,0,0,0,width,depth);
  const face=add(atelier.geometry.BoardFace,atelier.boardInk,0,top,0);
  // Turn the map over to its dark cloth back while the leader panels
  // occupy the board. The cards cast shadows on the same physical surface.
  const cloth=new T.MeshStandardMaterial({color:0x24323a,roughness:.98});
  atelier.assets.add(cloth);
  face.scale.set(width,1,depth);
  face.receiveShadow=true;
  const trays=new T.Group();
  root.add(trays);
  let rivalTray;
  if(seats.length===2) {
    const {x,z,w,d}=positions.get('rival');
    rivalTray=atelier.solid('RivalTray',trays,x,0,z,w,d);
  }
  const market=dealBounds('market'),lab=dealBounds('lab');
  atelier.solid('MarketTray',trays,market.x,0,market.z);
  if(g.opts.imm)atelier.solid('LabTray',trays,lab.x,0,lab.z);
  const bowls=new T.InstancedMesh(atelier.geometry.Well,atelier.finish,seats.length*wells.length);
  bowls.name='Resource wells';
  bowls.castShadow=bowls.receiveShadow=true;
  const [w,d,h]=atelier.sizes.Well;
  const bowl=new T.Object3D();
  bowl.scale.set(w,h,d);
  let index=0;
  for(const seat of seats)for(const x of wells) {
    bowl.position.set(x,0,-20).applyAxisAngle(T.Object3D.DEFAULT_UP,seat.yaw);
    bowl.position.x+=seat.x;
    bowl.position.z+=seat.z;
    bowl.rotation.y=seat.yaw;
    bowl.updateMatrix();
    bowls.setMatrixAt(index++,bowl.matrix);
  }
  trays.add(bowls);

  const proxyGeo=new T.BoxGeometry(1,1,1), proxyMat=new T.MeshBasicMaterial();
  // Raycast proxies live outside the render graph, including in shadow passes.
  function proxy(title,space,q,w,d,height,extra) {
    const mesh=new T.Mesh(proxyGeo,proxyMat);
    mesh.userData={title,key:q.id,kind:q.variant||'space',zone:q.zone||'space',
      pid:q.pid,index:q.index,...(space?{space}:{}),...extra};
    mesh.position.set(q.x,q.y+height/2,q.z);
    mesh.rotation.y=q.yaw||0;
    mesh.scale.set(w,height,d);
    mesh.updateMatrixWorld();
    targets.push(mesh);
    return mesh;
  }
  const lights=new Map(), blocks=new Map();
  const gold=new T.MeshBasicMaterial({color:0xffe986,toneMapped:false,side:T.DoubleSide});
  const dark=new T.MeshBasicMaterial({color:0x28190c,toneMapped:false,side:T.DoubleSide});
  const cyan=new T.MeshBasicMaterial({color:0x97edff,toneMapped:false,side:T.DoubleSide});
  const red=new T.MeshBasicMaterial({color:0xe55742,toneMapped:false});
  const glow=new T.MeshBasicMaterial({color:0xffca61,transparent:true,opacity:.23,depthWrite:false});
  const square=new T.PlaneGeometry(1,1);
  const cursor=add(atelier.frame,cyan,0,0,0);
  cursor.visible=false;
  let hovered;
  function hover(object) {
    const next=object && targets.includes(object)?object:null;
    if(next===hovered)return;
    hovered=next;
    cursor.visible=!!next;
    if(next){
      cursor.position.copy(next.position);
      cursor.position.y+=next.scale.y*.5+.05;
      cursor.rotation.y=next.rotation.y;
      cursor.scale.set(next.scale.x+.38,1,next.scale.z+.38);
    }
    invalidate?.();
  }
  for(const space of g.spaces) {
    const name=space.name,q=positions.get(name);
    if(!q)throw Error('Unmapped play space '+name);
    proxy(name,name,q,q.w+.42,q.d+.42,.075);
    const group=new T.Group();
    group.position.set(q.x,top+.068,q.z);
    group.visible=false;
    root.add(group);
    lights.set(name,group);
    const fill=add(square,glow,0,0,0,group);
    fill.rotation.x=-Math.PI/2;fill.scale.set(q.w,q.d,1);
    add(atelier.frame,dark,0,.006,0,group).scale.set(q.w+.91,1,q.d+.91);
    add(atelier.frame,gold,0,.019,0,group).scale.set(q.w+.65,1,q.d+.65);
    const barred=add(square,red,q.x,top+.047,q.z);
    barred.rotation.set(-Math.PI/2,0,Math.atan2(q.d,q.w));
    barred.scale.set(Math.hypot(q.d,q.w),.28,1);
    barred.visible=false;
    blocks.set(name,barred);
  }
  function highlight(names=[]) {
    const active=new Set(names);
    for(const [name,light] of lights)light.visible=active.has(name);
  }
  const fixed=targets.length, batches=new Map();
  const transform=new T.Object3D(), matrix=new T.Matrix4();
  const shadowMaterial=softContact(T);
  function batch(geometry,material,capacity,cast=true) {
    const mesh=new T.InstancedMesh(geometry,material,capacity);
    mesh.count=0;
    mesh.frustumCulled=false;
    mesh.castShadow=mesh.receiveShadow=cast;
    mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
    root.add(mesh);
    return mesh;
  }
  const shadows=batch(square,shadowMaterial,320,false);
  function getBatch(pool,required) {
    const model=models.get(pool);
    if(!model)throw Error('Missing inventory piece '+pool);
    let set=batches.get(pool);
    if(set && set[0].instanceMatrix.count>=required)return set;
    if(set)for(const mesh of set){mesh.removeFromParent();mesh.dispose();}
    set=model.parts.map(({geometry,material})=>batch(geometry,material,Math.max(required,8)));
    batches.set(pool,set);
    return set;
  }
  let clock=0, pieces=new Map(), lastRound=0, dead=false, current=g;
  let restingTargets=fixed,previewKey='';
  const staged=new Set(),projections=new Map();
  const departing=new T.MeshBasicMaterial({
    color:0xb2dff1,transparent:true,opacity:.26,depthWrite:false
  });
  const arriving=new T.MeshStandardMaterial({
    color:0xb8edff,emissive:0x285365,roughness:.36,transparent:true,opacity:.82,depthWrite:false
  });
  // At most twelve troops and two dreadnoughts can belong to one seat.
  // Reuse these few instance buffers as the owner changes the staged count.
  function project(geometry,material,world) {
    const key=geometry.id+'/'+material.id;
    if(!projections.has(key))projections.set(key,batch(geometry,material,14,false));
    const mesh=projections.get(key);
    mesh.setMatrixAt(mesh.count++,world);
    mesh.instanceMatrix.needsUpdate=true;
    mesh.visible=true;
  }
  function clearProjection() {
    previewKey='';
    targets.length=restingTargets;
    for(const mesh of projections.values()){mesh.count=0;mesh.visible=false;}
    staged.clear();
  }
  function previewDeployment(request) {
    if(dead)return;
    const key=request?[request.pid,request.troops||0,request.dreads??request.ships??0].join('/'):'';
    if(key===previewKey)return;
    const plan=deploymentPlan(current,seats,positions,pid,request);
    if(!plan && !previewKey)return;
    hover(null);
    clearProjection();
    if(plan){
      previewKey=key;
      for(const [goals,material] of [[plan.starts,departing],[plan.ends,arriving]]) {
        for(const goal of goals) {
          const model=models.get(goal.pool),size=model.size;
          transform.position.set(goal.x,goal.y,goal.z);
          transform.rotation.set(0,goal.yaw,0);
          transform.scale.setScalar(goal.scale);
          transform.updateMatrix();
          for(const part of model.parts)project(part.geometry,material,
            matrix.multiplyMatrices(transform.matrix,part.matrix));
          if(material===departing){staged.add(goal.id);continue;}
          const w=size.x*goal.scale,d=size.z*goal.scale,h=size.y*goal.scale;
          transform.scale.set(w+.25,1,d+.25);
          transform.position.y+=h+.024;
          transform.updateMatrix();
          project(atelier.frame,gold,transform.matrix);
          proxy('Preview · '+(goal.variant==='cube'?'Troop':'Dreadnought'),
            null,goal,w,d,h,{zone:'preview'});
        }
      }
    }
    draw();
    invalidate?.();
  }
  function draw() {
    shadows.count=0;
    for(const set of batches.values())for(const mesh of set)mesh.count=0;
    for(const piece of pieces.values()) {
      const {pose,goal,model}=piece;
      if(staged.has(goal.id))continue;
      const {x,y,z,scale,yaw,tilt,lift}=pose;
      transform.position.set(x,y,z);
      transform.rotation.set(tilt,yaw,0);
      transform.scale.setScalar(scale);
      transform.updateMatrix();
      const set=batches.get(goal.pool);
      model.parts.forEach((part,index)=>{
        const mesh=set[index];
        mesh.setMatrixAt(mesh.count++,matrix.multiplyMatrices(transform.matrix,part.matrix));
      });
      if(lift<.1 && shadows.count<shadows.instanceMatrix.count) {
        const footprint=(1-lift*10)*scale*1.9;
        transform.scale.set(model.size.x*footprint,model.size.z*footprint,1);
        transform.rotation.set(-Math.PI/2,0,yaw);
        transform.position.set(x+.06,y+.026,z-.06);
        transform.updateMatrix();
        shadows.setMatrixAt(shadows.count++,transform.matrix);
      }
    }
    shadows.instanceMatrix.needsUpdate=true;
    for(const set of batches.values())for(const mesh of set) {
      mesh.visible=!!mesh.count;
      if(mesh.count)mesh.instanceMatrix.needsUpdate=true;
    }
  }
  function cancel(piece) {
    if(piece.tween){piece.tween.stop();tweens.remove(piece.tween);piece.tween=null;}
  }
  function sync(next,animate=true) {
    if(dead)return;
    current=next;
    hover(null);
    clearProjection();
    face.material=next.phase==='draft'?cloth:atelier.boardInk;
    trays.visible=next.phase!=='draft';
    if(rivalTray)rivalTray.visible=next.players.some(p=>p.rival);
    for(const [name,block] of blocks)block.visible=next.voices.some(v=>v.space===name);
    const plan=planPieces(next,seats,positions,pid);
    const wanted=new Set(plan.map(q=>q.id)), free=new Map(), active=new Map(), totals=new Map();
    for(const [id,piece] of pieces)if(!wanted.has(id)) {
      const pool=piece.goal.pool;
      if(!free.has(pool))free.set(pool,[]);
      free.get(pool).push(piece);
    }
    for(const q of plan)totals.set(q.pool,(totals.get(q.pool)||0)+1);
    for(const [pool,count] of totals)getBatch(pool,count);
    const place=plan.some(q=>q.space && !pieces.has(q.id));
    animate=animate && !!lastRound;
    lastRound=next.round;
    targets.length=fixed;
    let stagger=0;
    const sounded=new Set();
    for(const goal of plan) {
      let piece=pieces.get(goal.id) || free.get(goal.pool)?.shift();
      const model=models.get(goal.pool), s=model.size;
      const moved=!piece || ['x','y','z','yaw','scale'].some(k=>piece.goal[k]!==goal[k]);
      if(!piece) {
        const pose={...goal,tilt:0,lift:0};
        if(animate) {pose.y+=1.6;pose.scale*=.7;}
        piece={pose,model};
      }
      piece.goal=goal;
      if(!animate || moved) {
        cancel(piece);
        if(!animate)Object.assign(piece.pose,goal,{tilt:0,lift:0});
        else {
          const kind=family(goal);
          const delay=place ? goal.space ? 125 : 677+Math.min(stagger++*34,170) : Math.min(stagger++*32,175);
          piece.tween=motion(tweens,clock,piece,goal,delay,()=>{
            if(!sounded.has(kind)) {
              sounded.add(kind);
              sound?.(kind,goal.x,goal.z);
            }
          });
        }
      }
      active.set(goal.id,piece);
      proxy(goal.title,goal.space,goal,s.x*goal.scale,s.z*goal.scale,s.y*goal.scale);
    }
    for(const list of free.values())for(const piece of list)cancel(piece);
    pieces=active;
    restingTargets=targets.length;
    draw();
  }
  function update(timeSeconds,deltaSeconds) {
    if(dead)return;
    clock=timeSeconds*1000;
    if(tweens.getAll().length) {
      tweens.update(clock,false);
      draw();
    }
  }
  function dispose() {
    if(dead)return;
    dead=true;
    root.removeFromParent();
    tweens.removeAll();
    pieces.clear();targets.length=0;
    const assets=new Set([proxyGeo,proxyMat,departing,arriving,...atelier.assets]);
    function collect(mesh) {
      if(!mesh.isMesh)return;
      if(mesh.isInstancedMesh)assets.add(mesh);
      assets.add(mesh.geometry);assets.add(mesh.material);
      if(mesh.material.map)assets.add(mesh.material.map);
      if(mesh.material.emissiveMap)assets.add(mesh.material.emissiveMap);
    }
    root.traverse(collect);
    library.scene.traverse(collect);
    for(const model of models.values())for(const part of model.parts)assets.add(part.material);
    for(const asset of assets) {
      asset.dispose();
      if(asset.isTexture)asset.image?.close?.();
    }
    projections.clear();staged.clear();batches.clear();models.clear();root.clear();
  }
  sync(g,false);
  scene.add(root);
  return {sync,update,highlight,hover,previewDeployment,dispose,targets,positions,
    dimensions:{width,depth},atelier};
}
