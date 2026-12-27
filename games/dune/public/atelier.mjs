// The GLB contains no printed card identities. One set of reusable Blender
// forms serves the live table, a public replay and the offline practice room.
const racks = {
  market:{x:5.25,z:-44.4,width:107,depth:14.8},
  lab:{x:-62,z:-4.25,width:10.8,depth:58}
};
export function dealBounds(view,leaders=0) {
  if(view==='draft')return {x:0,z:0,width:84.2,depth:15.1*Math.max(1,Math.ceil(leaders/4))-1.1};
  if(racks[view])return {...racks[view]};
}

// Keep the largest collection (all 18 designs) in front of the owner. A
// sixth tile must not drift into the opposite market row on a four-seat table.
export function techSlot(i,count) {
  const columns=count>8?Math.ceil(count/2):Math.max(count,5);
  const pitch=Math.min(9.4,47/columns,count>8?5.54:Infinity);
  const w=pitch-.45,row=Math.floor(i/columns);
  const items=Math.min(columns,count-row*columns);
  return {w,x:(i%columns-(items-1)/2)*pitch,z:count>8?-31.05+(row-.5)*3.57:-31.5};
}

// A four-corner reticle instead of an opaque fill. The middle of each side
// stays open, so a player can read a price or a space even on a small board.
function corners(T) {
  const points=[];
  const edge=[[-.5,-.22],[-.5,-.416],[-.416,-.5],[-.22,-.5]];
  const inset=[[-.475,-.22],[-.475,-.405],[-.405,-.475],[-.22,-.475]];
  for(let side=0;side<4;side++){
    for(let i=1;i<4;i++){
      for(const [x,z] of [edge[i-1],inset[i-1],edge[i],inset[i-1],inset[i],edge[i]])points.push(x,0,z);
    }
    for(const p of [...edge,...inset])[p[0],p[1]]=[-p[1],p[0]];
  }
  const shape=new T.BufferGeometry();
  shape.setAttribute('position',new T.Float32BufferAttribute(points,3));
  shape.computeVertexNormals();
  return shape;
}

// One mipmapped, deterministic noise map. Evaluating the finish in object
// space keeps the grain attached to a tile as it travels, turns or stacks.
function finishMaterials(T,print) {
  const n=128,bytes=new Uint8Array(n*n*4);
  let seed=56981;
  for(let j=0;j<n*n;j++) {
    seed=Math.imul(1664525,seed)+1013904223>>>0;
    const v=seed>>>24;
    bytes.set([v,v,v,255],4*j);
  }
  const grain=new T.DataTexture(bytes,n,n);
  grain.wrapS=grain.wrapT=T.RepeatWrapping;
  grain.magFilter=T.LinearFilter;
  grain.minFilter=T.LinearMipmapLinearFilter;
  grain.generateMipmaps=grain.needsUpdate=true;
  const {uv,texture,vec2,vec3,positionLocal}=T.TSL;
  const surface=positionLocal.xz.mul(vec2(3.4,6.8)).add(positionLocal.y.mul(vec2(.8,.37)));
  const tooth=texture(grain,surface).r.sub(.5);
  const finish=new T.MeshStandardNodeMaterial({vertexColors:true});
  finish.name='Brushed brass · dyed wood · felt';
  // The second UV stores the two finish controls from the Blender master.
  // Vertex pigment and micro-roughness share a draw call across every band.
  finish.colorNode=vec3(tooth.mul(.105).add(1));
  finish.roughnessNode=uv(1).x.add(tooth.mul(.15)).clamp(.17,.99);
  finish.metalnessNode=uv(1).y;
  print.colorSpace=T.SRGBColorSpace;
  print.anisotropy=8;
  const boardInk=new T.MeshStandardNodeMaterial({
    map:print,emissiveMap:print,emissive:0xffffff,emissiveIntensity:.09
  });
  boardInk.name='Printed linen · matte';
  boardInk.roughnessNode=texture(grain,uv().mul(vec2(28,18))).r.mul(.12).add(.82);
  return {grain,finish,boardInk};
}

export function prepareAtelier(T,source,print) {
  const geometry={},sizes={};
  const {grain,finish,boardInk}=finishMaterials(T,print);
  const assets=new Set([grain,finish,boardInk,print]);
  source.traverse(o=>{
    if(!o.isMesh)return;
    const name=o.name,form=o.geometry;
    sizes[name]=o.userData.span;
    geometry[name]=form;
    assets.add(form);
    assets.add(o.material);
  });
  for(const [name,form] of Object.entries(geometry)) {
    // Normalize to the matching blank, not the printed area. This preserves
    // the gilded border around the print at every camera scale.
    const [w,d,h]=sizes[name.replace('Face','Core')] || sizes[name];
    form.scale(1/w,1/(h||1),1/d);
    if(name.endsWith('Face')) {
      // UVs from glTF point down. Card maps use TextureLoader's Y-up convention.
      const u=form.getAttribute('uv');
      for(let i=0;i<u.count;i++)u.setY(i,1-u.getY(i));
    }
  }
  const frame=corners(T);
  assets.add(frame);
  function solid(name,parent,x,y,z,w=sizes[name][0],d=sizes[name][1]) {
    const mesh=new T.Mesh(geometry[name],finish);
    mesh.name=name;
    mesh.position.set(x,y,z);
    mesh.scale.set(w,sizes[name][2],d);
    mesh.castShadow=mesh.receiveShadow=true;
    parent.add(mesh);
    return mesh;
  }
  return {geometry,sizes,finish,boardInk,frame,solid,assets};
}
