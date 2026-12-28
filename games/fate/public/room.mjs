import * as T from './three.module.mjs';
const tau=2*Math.PI, gold='#f5cf88',suits='ABCDXabcd',colors=['#46c6b9','#e4a55e','#af91e3','#8fb4ec','#f26858','#46c6b9','#e4a55e','#af91e3','#8fb4ec'];
export const roman=['0','I','II','III','IV','V','VI','VII','VIII','IX','X','XI','XII','XIII','XIV','XV','XVI','XVII','XVIII','XIX','XX','XXI'];
const printURLs=new Map();
export const emblem=i=>new URL('./emblems/'+i+'.webp',import.meta.url).href;
// The world always shows the same court-facing board to every seat. The
// expanded panel is the only place that may substitute the owner's secrets.
export function boardFaces(p,book){
 const identity=p.id?'identity-'+Number(p.id==='背誓者'):'back-secret';
 const vows=p.v?p.v.split('、').map(name=>'vow-'+book.vows.indexOf(name)):[];
 return [identity,...vows,...Array(p.backs??Number(!p.v)).fill('back-secret')]
}
export function printURL(id){
 if(typeof deckImages==='undefined')return new URL('./twilight/'+id+'.webp?v=4',import.meta.url).href;
 if(!printURLs.has(id)){
  const bytes=Uint8Array.from(atob(deckImages[id]),c=>c.charCodeAt(0));
  printURLs.set(id,URL.createObjectURL(new Blob([bytes],{type:'image/webp'})));
 }
 return printURLs.get(id)
}
export const fatePrint=(j,k)=>k<0?'fate-'+(j+1):'event-'+(j+1)+'-'+k;
export const tarotPrint=k=>k<0?'back-arcana':'arc-'+k;
export const resourcePrint=t=>'resource-'+('abcd'.includes(t)?t.toUpperCase()+'X':t);
export function useState(v,k,used){
 const once=k===3||k===13;
 const cap=once?1:v.cap;
 if(k<0||k===14||k===21)return {dim:0,text:k===14?'不限次數':k===21?'自動判定':''};
 const n=once&&v.spent.includes(k)?1:used;
 return {dim:n>=cap?2:n?1:0,text:(once?'本局 ':'本輪 ')+n+' / '+cap+(n>=cap?' · 已用完':'')}
}
// One clock per deal. Seat updates can replace the view during a flight.
export function landing(i,time){
 const u=Math.max(0,Math.min(1,(time-152*i)/720)),f=u*u*(3-2*u);
 return {u,f,lift:Math.sin(Math.PI*u)}
}
const canvas=(w,h)=>Object.assign(document.createElement('canvas'),{width:w,height:h});
function texture(c){let t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;t.anisotropy=8;return t}
function face(label,mark,kind,k,cost=''){
 const c=canvas(700,1000),g=c.getContext('2d');g.scale(700/448,1000/640);const tone=kind==='arc'?['#126165','#82404b','#4f497c','#925433','#335576'][k%5]:kind==='fate'?'#4c2751':kind==='item'?colors[k]:'#000000';
 const gradient=g.createLinearGradient(0,0,320,650);
 gradient.addColorStop(0,tone);gradient.addColorStop(.78,kind==='back'?'#000000':'#0c192b');gradient.addColorStop(1,tone);
 g.fillStyle=gradient;g.fillRect(0,0,448,640);
 g.strokeStyle=g.fillStyle=gold;g.translate(224,320);
 const line=(...points)=>{g.beginPath();for(const [x,y]of points)g.lineTo(x,y);g.stroke()};
 const ring=(r,x=0,y=0)=>{g.beginPath();g.arc(x,y,r,0,tau);g.stroke()};
 const text=(str,y,size)=>{g.font='600 '+size+'px Georgia,"Noto Serif CJK TC","Microsoft JhengHei",serif';g.textAlign='center';g.fillText(str,0,y,373)};
 g.lineWidth=4;for(let x of [207,194])g.strokeRect(-x,-x-96,x*2,2*x+192);
 for(let j=0;j<4;j++){g.save();g.scale(j&1?-1:1,j&2?-1:1);line([124,290],[194,220]);ring(10,172,268);g.restore()}
 for(let j=0;j<72;j++){g.save();g.rotate(j*tau/72);g.globalAlpha=.43;g.lineWidth=2;line([0,119],[0,j%6?151:182]);g.restore()}
 ring(154);ring(143);ring(119);g.lineWidth=2;
 if(kind==='arc'||kind==='item'){
  const form=kind==='item'?[0,3,1,4,5][k]:[4,1,2,3,3,4,6,1,4,0,1,5,6,5,6,3,4,1,2,1,5,0][k];
  g.lineWidth=6;g.save();
  if(form===0){g.beginPath();g.moveTo(-101,0);g.quadraticCurveTo(0,-102,101,0);g.quadraticCurveTo(0,102,-101,0);g.stroke();ring(42);ring(20);g.fill()}
  if(form===1){ring(47);for(let m=0;m<12;m++){g.rotate(tau/12);line([-8,58],[0,99],[8,58])}}
  if(form===2){g.beginPath();g.arc(0,0,85,.18*Math.PI,1.45*Math.PI);g.bezierCurveTo(-20,13,4,35,72,45);g.fill();ring(14,48,-40)}
  if(form===3){line([-82,44],[-95,-47],[-45,0],[0,-85],[45,0],[95,-47],[82,44],[-82,44]);line([-82,58],[82,58]);ring(12,0,18)}
  if(form===4){line([0,-103],[74,0],[0,103],[-74,0],[0,-103]);line([0,-103],[0,103]);ring(36)}
  if(form===5){g.rotate(.45);line([0,-105],[15,-45],[15,38],[-15,38],[-15,-45],[0,-105]);line([-53,38],[53,38]);line([0,38],[0,91]);ring(7,0,91)}
  if(form===6){ring(53,-36);ring(53,36);line([0,-94],[0,94])}
  g.restore()
 }else{
  for(let m=0;m<8;m++){g.save();g.rotate(tau*m/8);line([-22,67],[0,m%2?102:135],[22,67]);g.restore()}
  text(mark,30,89)
 }
 text(kind==='arc'?mark:kind==='item'?suits[k]:'✦',-210,60);
 text(label,242,kind==='item'?54:55);
 if(cost)text(cost,282,26);
 return c
}
// The project's Blender files use indexed, non-compressed meshes, no embedded textures or skeletons.
function glb(buffer,material){
 const len=new DataView(buffer).getUint32(12,true),doc=JSON.parse(new TextDecoder().decode(new Uint8Array(buffer,20,len))),start=28+len;
 function att(i){const a=doc.accessors[i],v=doc.bufferViews[a.bufferView],n={SCALAR:1,VEC3:3,VEC4:4}[a.type],C={5123:Uint16Array,5126:Float32Array,5125:Uint32Array,5121:Uint8Array}[a.componentType];
  return new T.BufferAttribute(new C(buffer,start+(v.byteOffset||0)+(a.byteOffset||0),a.count*n),n,!!a.normalized)}
 let group=new T.Group();
 for(const node of doc.nodes){if(node.mesh==null)continue;
 for(const p of doc.meshes[node.mesh].primitives){
 const a=p.attributes,g=new T.BufferGeometry();g.setAttribute('position',att(a.POSITION));g.setAttribute('normal',att(a.NORMAL));g.setIndex(att(p.indices));
 if(a.COLOR_0!=null){const col=att(a.COLOR_0),arr=new Float32Array(col.count*3);for(let j=0;j<col.count;j++)arr.set([col.getX(j),col.getY(j),col.getZ(j)],3*j);g.setAttribute('color',new T.BufferAttribute(arr,3))}
 let m=new T.Mesh(g,material(doc.materials?.[p.material],node.name));m.name=node.name;if(node.translation)m.position.fromArray(node.translation);if(node.rotation)m.quaternion.fromArray(node.rotation);if(node.scale)m.scale.fromArray(node.scale);group.add(m)
 }}
 return group
}
function grain(type){
 let c=canvas(512,512),g=c.getContext('2d'),d=g.createImageData(512,512);
 for(let y=0;y<512;y++)for(let x=0;x<512;x++){let i=(y*512+x)*4,u=x/512*tau,v=y/512*tau,n=Math.random();
 let f=type==='wood'?202+18*Math.sin(24*v+3*Math.sin(u)+3*Math.sin(3*v))+8*Math.sin(74*v+9*Math.sin(2*u))+23*n:type==='felt'?185+68*n:183+30*n+11*Math.sin(5*u+2*Math.cos(4*v))+8*Math.cos(9*v+3*Math.sin(2*u));
 d.data.set([f,f,f,255],i)}
 g.putImageData(d,0,0);let t=texture(c);t.wrapS=t.wrapT=T.RepeatWrapping;return t
}
export function makeRoom(el,load,book,inspect){
 let renderer=new T.WebGLRenderer({antialias:true,alpha:false,preserveDrawingBuffer:true,powerPreference:'high-performance'});
 renderer.outputColorSpace=T.SRGBColorSpace;renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=1.16;renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFSoftShadowMap;
 el.appendChild(renderer.domElement);const scene=new T.Scene(),camera=new T.PerspectiveCamera(46,1,.8,4600),V=T.Vector3;
 const geom=(g,m,x,y,z,parent=scene)=>{let o=new T.Mesh(g,m);o.position.set(x,y,z);parent.add(o);return o};
 const light=(o,x,y,z)=>{o.position.set(x,y,z);scene.add(o);return o};
 light(new T.HemisphereLight(0xc5d6ff,0x865e51,1.02),0,170,0);
 let key=light(new T.SpotLight(0xffe5bf,30400,270,1.14,.74,1.84),-26,108,16);
 key.castShadow=true;key.shadow.mapSize.set(2048,2048);key.shadow.bias=-.00018;key.shadow.normalBias=.095;key.shadow.camera.near=14;
 let moon=light(new T.DirectionalLight(0x91baff,1.3),66,76,-114);
 const sky=canvas(1024,512),skyctx=sky.getContext('2d'),grad=skyctx.createLinearGradient(0,0,0,512);
 for(const [i,c] of [[0,'#081226'],[.31,'#12203e'],[.429,'#315592'],[.476,'#869dcd'],[.50,'#f1b78c'],[.54,'#51698a'],[1,'#0a1224']])grad.addColorStop(i,c);
 skyctx.fillStyle=grad;skyctx.fillRect(0,0,1024,512);let env=texture(sky);env.mapping=T.EquirectangularReflectionMapping;scene.background=env;
 const lit=canvas(512,256),lc=lit.getContext('2d');lc.drawImage(sky,0,0,512,256);lc.fillStyle='#ffe1a1';for(let i=0;i<6;i++)lc.fillRect(33+i*87,64,12,66);lc.fillStyle='#fff2d2';lc.fillRect(0,0,512,41);
 let envMap=texture(lit);envMap.mapping=T.EquirectangularReflectionMapping;scene.environment=envMap;scene.environmentIntensity=.65;scene.fog=new T.FogExp2(0x536d9d,.00084);
 const grains={wood:grain('wood'),felt:grain('felt'),stone:grain('stone')},cache={};
 function surf(m,name){
 let id=m.name;if(cache[id])return cache[id];const src=m.pbrMetallicRoughness,metal=src.metallicFactor??1;
 const type=/Walnut|Ebony/.test(id)?'wood':id==='Felt'?'felt':/Stone|Slate|Basalt|Edge/.test(id)?'stone':'';
 const o=new T.MeshStandardMaterial({color:new T.Color().fromArray(src.baseColorFactor||[1,1,1]),metalness:metal,roughness:src.roughnessFactor??.6,side:T.DoubleSide});
 if(type){o.map=grains[type];o.bumpMap=grains[type];o.bumpScale={wood:.18,felt:.08,stone:.5}[type];o.color.multiplyScalar(1.3)}
 if(metal>.5){o.color.multiplyScalar(1.16);o.roughness=.32;o.envMapIntensity=1.4}
 if(id==='Flame'||id==='Beacon'){o.emissive.set(id==='Flame'?0xffae42:0xffe4af);o.emissiveIntensity=2.55}
 if(id==='Mist'){o.emissive.set(0x7185a6);o.emissiveIntensity=.42}
 return cache[id]=o
 }
 const glow=canvas(128,128),gl=glow.getContext('2d'),lg=gl.createRadialGradient(64,64,0,64,64,64);
 for(let [p,a] of [[0,.9],[.09,.45],[.24,.22],[.5,.068],[1,0]])lg.addColorStop(p,'rgba(255,164,62,'+a+')');
 gl.fillStyle=lg;gl.fillRect(0,0,128,128);let gt=texture(glow);
 function bloom(x,y,z,w){let b=new T.Sprite(new T.SpriteMaterial({map:gt,depthWrite:false,blending:T.AdditiveBlending}));b.scale.set(w,w,1);b.position.set(x,y,z);scene.add(b)}
 const set=new T.Group(),seats=new T.Group(),board=new T.Group();scene.add(set,seats,board);
 let coveredAfter=Infinity,chair,clouds,humans=[],v,last='',cameraMode=0,yaw=0,pitch=0,zoom=1,reduced=false,alive=true,dirty=1,lastTick=0,frame,lastEvent=-1,actor=-1,when=-1,travel=[],low=false;
 const bodies=new Map(),maps=new Map(),cards=new Map(),slots=[],shadowMat=new T.ShadowMaterial({opacity:.36});
 const init=load('observatory').then(buf=>{
  if(!alive)return;
  let world=glb(buf,surf);chair=new T.Group();
  for(const m of [...world.children]){
   if(m.name.startsWith('Chair')){if(m.name.startsWith('Chair0'))chair.add(m);continue}
   let g=m.geometry,attr=g.attributes.position,N=g.attributes.normal;
   if(m.material.map){let uv=[];for(let i=0;i<attr.count;i++){
     let sc=m.name.includes('Felt')?4:m.name.includes('Walnut')?1.9:1.25;
     uv.push((attr.getX(i)+attr.getZ(i)*.31)*sc,(attr.getZ(i)*.84+attr.getY(i))*sc)}
    g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))}
   m.receiveShadow=m.name.startsWith('Table')||m.name.startsWith('Floor');if(m.name.startsWith('Cloud'))clouds=m;
   if(m.name.startsWith('Orrery_'))m.position.y+=.51;
   set.add(m)
  }set.scale.setScalar(100);chair.scale.setScalar(100);
  for(let j=0;j<8;j++)for(let x of [-74,74]){if(![0,3,4,7].includes(j)&&x>0)continue;
   let pos=new V(x,54,-197).applyAxisAngle(new V(0,1,0),j*tau/8);bloom(...pos.toArray(),84);
   if(j===0||j===1||j===7||j===4)light(new T.PointLight(0xff9e45,2200,117,1.67),pos.x*.94,pos.y,pos.z*.94)
  }
  for(let j=0;j<6;j++)bloom(36*Math.sin(j*tau/6),145,36*Math.cos(j*tau/6),30);
  if(v)seatPeople();dirty=1
 });
 const humanMat=new T.MeshStandardMaterial({vertexColors:true,roughness:.79,metalness:.025});
 function seatPeople(){
  if(!chair)return;
  let sig=JSON.stringify([v.names,v.avatars,v.me,v.P.length]);if(sig===last)return;last=sig;
  seats.clear();humans=[];
  const n=v.P.length,me=v.me??0;
  v.P.forEach((p,i)=>{
   const theta=-(i-me)*tau/n;
   let s=new T.Group();s.rotation.y=theta;seats.add(s);
   const c=chair.clone();c.rotation.y=Math.PI;s.add(c);

   const id=['fox','owl','raccoon','sprig','ember','sable','luma','skiff','miso'].includes(v.avatars[i])?v.avatars[i]:['fox','owl','raccoon'][i%3];
   if(!bodies.has(id))bodies.set(id,load(id).then(buf=>glb(buf,()=>humanMat)));
   bodies.get(id).then(model=>{
    if(!alive||sig!==last)return;
    const h=model.clone(),pivot=(re,x,y,z)=>{let g=new T.Group(),a=h.children.filter(m=>re.test(m.name));h.add(g);g.position.set(x,y,z);for(const m of a){m.position.sub(g.position);g.add(m)}return g};
    const eye=pivot(/^Eyes/,0,31,0),head=pivot(/^Head/,0,21,0),paw=pivot(/^PawR/,13,4,15);
    const left=pivot(/^PawL/,-13,4,15);paw.rotation.y=.51;left.rotation.y=-.51;paw.position.z=left.position.z=12.9;
    head.add(eye);eye.position.y-=21;h.position.z=83;h.rotation.y=Math.PI;
    if(i===me){head.visible=false;h.children.forEach(c=>{if(/^Body/.test(c.name))c.visible=false})}
    h.traverse(m=>{if(m.isMesh){m.castShadow=true;m.receiveShadow=true}});
    s.add(h);humans[i]={h,head,eye,paw,base:h.position.y};dirty=1
   }).catch(()=>{dirty=1})
  })
 }
 const edge=new T.MeshStandardMaterial({color:0xc89a5b,metalness:.33,roughness:.58}),gBox=new T.BoxGeometry(1,1,1);
 const shadowCanvas=canvas(128,128),ctx=shadowCanvas.getContext('2d');ctx.fillStyle='#000';ctx.filter='blur(7px)';ctx.fillRect(12,12,104,104);let matte=new T.MeshBasicMaterial({map:texture(shadowCanvas),transparent:true,depthWrite:false,opacity:.7});
 function material(label,mark,kind,k,cost='',event=-1){
  const key=kind==='wild'?'wild':kind==='arc'?tarotPrint(k):kind==='item'?resourcePrint(suits[k]):kind==='fate'?fatePrint(k,event):k===1?'back-arcana':'back-resource';
  if(!maps.has(key)){
   const map=texture(face(label,mark,kind,k,cost));
   const cardMat=new T.MeshStandardMaterial({map,roughness:.87,metalness:.02,emissiveMap:map,emissive:0x6f6962});
   cardMat.name=key;
   maps.set(key,cardMat);
   if(kind!=='wild'&&typeof Image!=='undefined'){
    const im=new Image();
    im.onload=()=>{if(alive){const c=map.image,g=c.getContext('2d');g.setTransform(1,0,0,1,0,0);g.drawImage(im,0,0,c.width,c.height);map.needsUpdate=true;dirty=1}};
    im.src=printURL(key)
   }
  }
  return maps.get(key)
 }
 function toned(mat,dim){
  if(!dim)return mat;
  const id=mat.name+':'+dim;
  if(!maps.has(id)){
   const shade=mat.clone(),factor=dim===2?.089:.43;
   shade.color.multiplyScalar(factor);shade.emissive.multiplyScalar(factor);
   shade.envMapIntensity*=factor;shade.roughness=1;
   maps.set(id,shade)
  }
  return maps.get(id)
 }
 let dealtAt=null;
 function card(id,x,z,w,y,rot,mat,h=.22){
  let m=cards.get(id);if(!m){
   m=geom(gBox,[edge,edge,mat,id[0]==='t'?cover:id[0]==='f'?seals[+id.slice(1)]:pile,edge,edge],x,y,z,board);
   m.userData.id=id;m.castShadow=true;m.receiveShadow=true;
   let sh=geom(new T.PlaneGeometry(1,1),matte,x,.31,z,board);sh.rotation.x=-Math.PI/2;m.userData.sh=sh;cards.set(id,m);
  }else if(m.material[2]!==mat&&!reduced&&m.visible)m.userData.flip=performance.now();
  m.userData.sh.visible=m.visible=true;m.userData.sh.scale.set(w*1.39,w*1.91,1);m.userData.sh.position.set(x,.303,z);m.userData.sh.rotation.z=rot;
  m.material[2]=mat;m.scale.set(w,h,w*10/7);m.position.set(x,y,z);m.userData.home=y;m.rotation.set(0,rot,0);
  slots.push(m);return m
 }
 const wild=material('萬用牌','✦','wild',0);
 function poolFace(q){
   if(q==='*')return wild;
   const k=suits.indexOf(q);
   return k<0?pile:material(book.resource[k],q,'item',k)
 }
 const cover=material('啟 示','✧','back',1),pile=material('資 源','✧','back',2),seals=book.chapters.map((c,i)=>material(c,roman[i+1],'fate',i));
 // Painted nameplates are separate meshes, so the whole plate is a hit
 // target without intercepting hand picks. Never derive faces from v.hand.
 const plates=new Map(),art=new Map();
 function loadArt(url){
  if(!art.has(url))art.set(url,new Promise(resolve=>{
   const im=new Image();im.onload=()=>resolve(im);im.onerror=()=>resolve(null);im.src=url
  }));
  return art.get(url)
 }
 function placard(p,seat,sin,cos){
  const faces=boardFaces(p,book),active=p.i===v.active;
  const sig=[p.r,p.dead,active,...faces].join('/');
  let plate=plates.get(p.i);
  if(!plate){
   const map=texture(canvas(768,212));
   const mat=new T.MeshStandardMaterial({map,roughness:.84,metalness:.04,emissiveMap:map,emissive:0x80776c});
   mat.name='role-'+p.i;
   plate={mat,sig:null};plates.set(p.i,plate);maps.set(mat.name,mat)
  }
  if(plate.sig!==sig){
   plate.sig=sig;
   const paint=images=>{
    if(!alive||plate.sig!==sig)return;
    const g=plate.mat.map.image.getContext('2d'),ink=active?'#94e5cc':p.dead?'#cd9189':'#ebc788';
    g.fillStyle=active?'#0b3033':'#081525';g.fillRect(0,0,768,212);
    g.strokeStyle=ink;g.lineWidth=5;g.strokeRect(5,5,758,202);g.lineWidth=1.8;g.strokeRect(14,14,740,184);
    g.beginPath();g.arc(111,106,81,0,tau);g.stroke();
    if(images[0]){g.save();g.clip();g.drawImage(images[0],30,25,162,162);g.restore()}
    g.fillStyle=ink;g.font='bold 39px Georgia,serif';g.fillText('0'+(p.i+1)+'    ✧',217,82);
    g.fillStyle='#ffefd5';g.font='bold 55px "Noto Serif CJK TC",serif';g.fillText(book.role[p.r],214,156,226);
    const step=Math.min(115,181/Math.max(1,faces.length-1));
    faces.forEach((_,j)=>{
     const x=628-(faces.length-1-j)*step;
     g.fillStyle='#070d1d';g.fillRect(x,29,106,152);
     if(images[j+1])g.drawImage(images[j+1],x,29,106,152);
     g.strokeStyle=faces[j]==='back-secret'?'#af8e60':'#87f7d8';g.lineWidth=3;g.strokeRect(x,29,106,152)
    });
    plate.mat.map.needsUpdate=true;dirty=1
   };
   paint([]);Promise.all([emblem(p.r),...faces.map(printURL)].map(loadArt)).then(paint)
  }
  const m=card('board'+p.i,44.65*sin,44.65*cos,26,.63,seat,plate.mat,.43);
  m.scale.z=7.18;m.userData.sh.scale.set(32.7,9.3,1)
 }
 function update(data,initial=false){
  v=data;seatPeople();slots.length=0;const before=new Set();
  for(const [id,m] of cards){if(m.visible)before.add(id);m.visible=m.userData.sh.visible=false}
  for(const p of v.P){
    let seat=-(p.i-(v.me??0))*tau/v.P.length,local=p.i===v.me&&v.hand!=null;
    let n=local?v.hand.length:p.size<0?4:Math.min(7,p.size),sin=Math.sin(seat),cos=Math.cos(seat);
    placard(p,seat,sin,cos);
    for(let j=0;j<n;j++){
      let x=(j-(n-1)/2)*Math.min(5.05,21/Math.max(1,n-1)),z=53.6+.006*x*x;
      let q=local?v.hand[j]:null,k=suits.indexOf(q);
      card('seat'+p.i+'-'+j,x*cos+z*sin,z*cos-x*sin,4.74,.48+j*.23,seat-x*.012,local?material(book.resource[k],q,'item',k):pile,.17)
    }
  }
  v.fate.forEach((k,j)=>card('f'+j,(j-1)*11.6,0,9,.62,0,material(k<0?book.chapters[j]:book.fates[j][k],roman[j+1],'fate',j,'',k)));
  v.tarot.forEach((k,j)=>{
   const l=j%3-1,b=j<3?-1:1,x=l*14,z=b*(l===0?18.25:15.85),rot=b*l*.216;
   const mat=k<0?cover:toned(material(book.arc[k],roman[k],'arc',k,book.cost[k]||'✧'),useState(v,k,v.used[j]).dim);
   const m=card('t'+j,x,z,8.55,.56,rot,mat);
   m.userData.place={x,z,rot,j,up:k>=0}
  });
  card('deck',-33,0,8,1.94,0,pile,3.1);if(v.bin)card('bin',33,0,8,1.12,-.05,material('棄 牌',v.bin<0?'？':String(v.bin),'back',2),1.4);
  let now=performance.now();
  if(v.event&&v.rev!==lastEvent&&!initial&&v.event.type==='pool'&&!reduced){
    const t=-(v.event.actor-(v.me||0))*tau/v.P.length;
    v.event.cards.forEach((q,j)=>{const m=geom(gBox,[edge,edge,poolFace(q),pile,edge,edge],0,.9,0,board);m.scale.set(7,.19,10);m.castShadow=true;travel.push({m,t,start:now+j*72,x:((Math.max(0,v.pool.length-v.event.cards.length)+j)%9-4)*6.2})})
  }
  v.pool.forEach((q,j)=>{const x=j%9;let c=card('p'+j,(x-4)*6.2,31.5+Math.floor(j/9)*1.38,5.52,.55+Math.floor(j/9)*.26,0,poolFace(q));
   if(!before.has('p'+j)&&travel.length)c.userData.wait=now+410
  });
  for(let [id,m]of cards){if(!before.has(id)||initial)delete m.userData.flip;if(initial)delete m.userData.wait;if(m.visible&&m.material[2].name!==m.userData.old?.name&&before.has(id)&&!initial&&!reduced)m.userData.flip=now;m.userData.old=m.material[2]}
  if(initial){dealtAt=null;travel.forEach(({m})=>board.remove(m));travel=[];actor=-1;when=-1}
  if(!initial&&v.rev!==lastEvent){when=now;actor=v.event?.actor??-1}lastEvent=v.rev;dirty=1
 }
 let pointer,ray=new T.Raycaster(),ang=.386;
 const dom=renderer.domElement,clamp=(x,a,b)=>Math.min(b,Math.max(a,x));
 function resize(){
   let w=el.clientWidth,h=el.clientHeight;
   renderer.setPixelRatio(low?.74:Math.min(devicePixelRatio,1.55));renderer.setSize(w,h,false);camera.aspect=w/h;
   camera.updateProjectionMatrix();dirty=1
 }
 const obs=new ResizeObserver(resize);obs.observe(el);resize();
 function pose(){
  if(cameraMode===3){
    const a=clamp(pitch-.22,-1.5,1.5);
    camera.position.set(0,40,83);camera.lookAt(Math.sin(-yaw)*Math.cos(a)*90,40+Math.sin(a)*90,83-90*Math.cos(yaw)*Math.cos(a));camera.updateMatrixWorld();return
  }
  const portrait=camera.aspect<1;
  const r=(cameraMode===1?111:cameraMode===2?78:125)*Math.max(1,(portrait?.86:1.12)/camera.aspect)/zoom;
  const alt=clamp(ang+pitch,.035,1.571);
  let focus=cameraMode===0?(portrait?8:10):2;camera.position.set(Math.sin(yaw)*r*Math.cos(alt),r*Math.sin(alt)+focus,Math.cos(yaw)*r*Math.cos(alt));
  camera.lookAt(0,focus,0);camera.updateMatrixWorld()
 }
 function tick(now){
  if(!alive)return;frame=requestAnimationFrame(tick);if(now>=coveredAfter)return;if(!dirty&&((reduced&&!travel.length)||(now-lastTick<(low?50:27))))return;
  let dt=Math.min(.16,(now-lastTick)*.001);lastTick=now;
  const target=[.386,1.555,1.15,.386][cameraMode];ang+=(target-ang)*(reduced?1:1-Math.exp(-dt*8));pose();
  if(clouds&&!reduced)clouds.rotation.y=now*.000008;
  for(const [i,b]of humans.entries())if(b){
   let t=now*.001+i*1.7,a=clamp((now-when)/630,0,1),lift=reduced||i!==actor?0:Math.sin(Math.PI*a)**2,d=v.P[i].dead;
   b.head.rotation.z=reduced?0:Math.sin(t*.8)*.035;b.head.rotation.x=d?.42:.09+lift*.13;
   b.eye.scale.y=d?.11:reduced?1:clamp(Math.abs((t%4.86)-1)*16,.06,1);
   b.paw.rotation.x=-lift*.86;b.paw.position.y=4+lift*8;b.h.position.y=d?-9:reduced?0:Math.sin(t*1.22)*.37
  }
  for(const m of slots){
   if(m.userData.wait){m.visible=reduced||now>m.userData.wait;if(m.visible)delete m.userData.wait}
   if(m.userData.flip){let f=reduced?1:clamp((now-m.userData.flip)/450,0,1);m.rotation.z=Math.PI*(1-f);m.position.y=m.userData.home+Math.sin(f*Math.PI)*6.1;if(f>=1)delete m.userData.flip}
  }
  if(dealtAt!==null){
   const elapsed=reduced?1600:now-dealtAt;
   for(let i=0;i<6;i++){
    const m=cards.get('t'+i),{x,z,rot,up}=m.userData.place,sh=m.userData.sh;
    const {u,f,lift}=landing(i,elapsed);
    const px=-33+(x+33)*f,pz=z*f+(i<3?-4:4)*lift;
    m.position.set(px,.56+(1-f)*(4.2-.24*i)+lift*(7+i*.37),pz);
    m.rotation.set(.18*lift,rot*f-.3*(1-f),up?Math.PI*(1-f):-.11*lift);
    sh.position.set(px,.303,pz);sh.rotation.z=m.rotation.y;sh.visible=u>.75;
   }
   if(elapsed>=1480)dealtAt=null
  }
  travel=travel.filter(({m,t,start,x})=>{let u=clamp((now-start)/440,0,1),f=u*u*(3-2*u);m.visible=now>=start;
   m.position.set(Math.sin(t)*54*(1-f)+x*f,.65+Math.sin(Math.PI*u)*8,Math.cos(t)*54*(1-f)+32.2*f);m.rotation.set(.23*Math.sin(Math.PI*u),t*(1-f),m.material[2]===pile?0:Math.PI*(1-f));
   if(u>=1)board.remove(m);return u<1});
  set.children.forEach(m=>{if(m.name.startsWith('Orrery_'))m.visible=camera.position.y<106});renderer.render(scene,camera);dirty=0
 }
 dom.onpointerdown=e=>{pointer={x:e.clientX,y:e.clientY,dx:yaw,dy:pitch};dom.setPointerCapture(e.pointerId)};
 dom.onpointermove=e=>{if(!pointer)return;let dx=e.clientX-pointer.x,dy=e.clientY-pointer.y;
  if(Math.hypot(dx,dy)>5||pointer.drag){pointer.drag=true;yaw=pointer.dx-dx*.006;pitch=clamp(pointer.dy+dy*.005,-1.3,1.72);dirty=1}};
 dom.onpointercancel=()=>pointer=null;
 dom.onpointerup=e=>{if(pointer&&!pointer.drag){
   let b=dom.getBoundingClientRect();ray.setFromCamera({x:(e.clientX-b.left)/b.width*2-1,y:1-(e.clientY-b.top)/b.height*2},camera);
   let hit=ray.intersectObjects(slots,false)[0];if(hit){const id=hit.object.userData.id;if(id.startsWith('board'))inspect('board'+id.slice(5));else if(id.startsWith('seat')){if(id.startsWith('seat'+v.me+'-'))inspect('hand'+id.split('-')[1])}else inspect(id)}
 }pointer=null};
 dom.onwheel=e=>{e.preventDefault();if(cameraMode===3){pitch=clamp(pitch+e.deltaY*.001,-1.3,1.72);dirty=1;return}zoom=clamp(zoom*Math.exp(-e.deltaY*.001),.64,2.4);dirty=1};
 frame=requestAnimationFrame(tick);
 return {update,init,deal(delay=0){if(!reduced){dealtAt=performance.now()+delay;dirty=1}},cover(on){coveredAfter=on?performance.now()+480:Infinity;dirty=1},mode(n){cameraMode=n;pitch=yaw=0;zoom=1;dirty=1},quiet(b){reduced=b;dirty=1},quality(b){low=b;renderer.shadowMap.enabled=!b;resize()},wave(i){actor=i;when=performance.now();dirty=1},dispose(){alive=false;cancelAnimationFrame(frame);obs.disconnect();maps.forEach(m=>{m.map.dispose();m.dispose()});scene.traverse(o=>{o.geometry?.dispose();if(o.material)for(let m of [].concat(o.material)){m.map?.dispose();m.dispose()}});env.dispose();envMap.dispose();renderer.dispose();dom.remove()}}
}
