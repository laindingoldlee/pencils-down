import * as T from './three.module.js';

// The lobby cast and the cottage kit are static, vertex-baked Blender meshes.
// Read their packed attributes directly into the game's WebGL version of Three.
// No second renderer, network decoder or WebGPU dependency in the offline game.
function unpack(bytes,track,simple){
  const view=new DataView(bytes),length=view.getUint32(12,true);
  const model=JSON.parse(new TextDecoder().decode(new Uint8Array(bytes,20,length)));
  function attr(index){
    const a=model.accessors[index],v=model.bufferViews[a.bufferView];
    if(v.byteStride||a.sparse)throw Error('Expected packed Blender mesh');
    const size={SCALAR:1,VEC3:3,VEC4:4}[a.type];
    const Type={5123:Uint16Array,5125:Uint32Array,5126:Float32Array}[a.componentType];
    const offset=28+length+(v.byteOffset||0)+(a.byteOffset||0);
    return new T.BufferAttribute(new Type(bytes,offset,a.count*size),size,!!a.normalized);
  }
  const group=new T.Group();
  for(const node of model.nodes){
    if(node.mesh==null)continue;
    const {attributes:a,indices,material}=model.meshes[node.mesh].primitives[0];
    const geo=track(new T.BufferGeometry());
    geo.setAttribute('position',attr(a.POSITION));geo.setAttribute('normal',attr(a.NORMAL));
    geo.setIndex(attr(indices));
    const pbr=model.materials?.[material]?.pbrMetallicRoughness;
    const color=new T.Color().fromArray(pbr?.baseColorFactor||[1,1,1]);
    if(a.COLOR_0!=null){
      const input=attr(a.COLOR_0),rgb=new Float32Array(input.count*3);
      const x=new T.Color(),y=new T.Color();
      for(let j=0;j<input.count;j++){
        x.fromBufferAttribute(input,j).lerp(y.copy(x).convertSRGBToLinear(),.65).toArray(rgb,3*j);
      }
      geo.setAttribute('color',new T.BufferAttribute(rgb,3));
    }
    const cfg={color,vertexColors:a.COLOR_0!=null,side:T.DoubleSide};
    const mat=track(simple?new T.MeshLambertMaterial(cfg):new T.MeshStandardMaterial({...cfg,
      roughness:pbr?.roughnessFactor??.78,metalness:pbr?.metallicFactor??0}));
    if(node.name.startsWith('Set_Lunar'))mat.emissive.set(0xc2f6ff);
    if(/^Set_(Spruce|Needle|Bracken)/.test(node.name)){
      mat.color.multiply(new T.Color(.24,.52,.74));mat.emissive.set(0x071421);
    }
    const o=new T.Mesh(geo,mat);
    o.name=node.name.split('.')[0];
    o.castShadow=!o.name.startsWith('Set_');o.receiveShadow=o.castShadow;
    group.add(o);
  }
  return group;
}

export async function loadCompany({track,simple,signal,asset,guests}){
  const get=async url=>{
    const response=await fetch(url,{signal});
    if(!response.ok)throw Error('Cannot load '+url.slice(-36));
    return response.arrayBuffer();
  };
  const ids=globalThis.LanternCast.seated(guests);
  const [grove,...cast]=await Promise.all([get(asset('grove.glb')),...ids.map(id=>
    get(window.ABRACA_FILES?.[id+'.glb']||'/bay/'+id+'.glb').catch(()=>null))]);
  if(signal.aborted)return;
  const kit=unpack(grove,track,simple);
  function parts(prefix){
    const group=new T.Group();
    for(const o of [...kit.children])if(o.name.startsWith(prefix+'_'))group.add(o);
    group.scale.setScalar(4);return group;
  }
  const chair=parts('Chair'),hat=parts('Hat'),set=parts('Set');
  const models=new Map(ids.map((id,i)=>[id,cast[i]&&unpack(cast[i],track,simple)]));
  const point=(parent,x,y,z)=>{
    const p=new T.Group();parent.add(p);p.position.set(x,y,z);return p;
  };
  function make(id,index){
    const model=models.get(id);
    if(!model)return;
    const root=new T.Group(),body=model.clone(),seat=chair.clone();
    root.add(body,seat);
    body.scale.setScalar(.037);
    const head=point(body,0,21,0),paw=point(body,12,4,13);
    for(const name of ['Head','Eyes'])head.attach(body.getObjectByName(name));
    paw.attach(body.getObjectByName('PawR'));
    // Leave ears, antlers, goggles and each guest's own headwear visible.
    if(['fox','owl','raccoon'].includes(id)){
      const cap=hat.clone();
      head.add(cap);cap.scale.setScalar(103);cap.rotation.z=-.115;
      cap.position.set(0,id==='owl'?21.4:24,-.5);
    }
    const hand=point(paw,0,0,9),chest=point(body,0,13,9),crown=point(head,0,24,0);
    let wave=-1e4,spell=-1e4,flinch=-1e4,cheer=-1e4;
    return {root,head:crown,hand,chest,feet:point(body,0,1,5),radius:.75,model:id,
      cue(type,t=performance.now()){
        if(type==='wave')wave=t;
        if(type==='cast')spell=t;
        if(type==='miss')flinch=t;
        if(type==='win')cheer=t;
      },
      tick(dt,t){
        const still=this.still,phase=index*1.91+t*.001;
        const lift=(since,duration)=>still?0:Math.sin(Math.PI*T.MathUtils.clamp((t-since)/duration,0,1))**2;
        const w=lift(wave,1320),s=lift(spell,1090),m=lift(flinch,680),c=lift(cheer,1690);
        const speak=this.speaking&&!still?Math.sin(t*.023):0;
        const idle=still?0:Math.sin(phase*1.42);
        const active=still?0:this.state==='turn'?1:0;
        head.rotation.y=idle*.092;
        head.rotation.x=(this.state==='stunned'?.23:0)+.043*idle-.09*w+.078*s+.25*m+.052*active+.046*speak;
        head.rotation.z=.092*w+.025*idle+.124*c;
        body.position.y=.012*idle+.053*s+.115*c+.009*speak;
        paw.position.set(12+4*w*Math.sin((t-wave)*.016),4+19*w+9*s+14*c+active,13+3*s+3*w);
        paw.rotation.x=-.81*w-.54*s-.79*c;
        paw.rotation.z=.49*w*Math.sin((t-wave)*.016);
        this.moving=w+s+m+c>.00001;
      }
    };
  }
  return {set,make};
}
