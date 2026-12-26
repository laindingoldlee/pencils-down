import * as T from 'three/webgpu';
import { GLTFLoader } from './vendor/examples/jsm/loaders/GLTFLoader.js';
import { walnut, wool, createCues, beadPhysics } from './effects.mjs';
const status=document.querySelector('[role=status]');
const move=document.querySelector('#move'), drop=document.querySelector('#drop'), motion=document.querySelector('#motion');
const cues=createCues(status);
const scene=new T.Scene();
const camera=new T.PerspectiveCamera(49,1,.008,60);
const renderer=new T.WebGPURenderer({antialias:true,forceWebGL:true});
await renderer.init();
document.body.prepend(renderer.domElement);
scene.background=new T.Color(0xd28c6e);
scene.fog=new T.FogExp2(0x485476,.06);
renderer.toneMapping=T.ACESFilmicToneMapping;
renderer.toneMappingExposure=1.08;
renderer.shadowMap.enabled=true;
renderer.shadowMap.type=T.PCFSoftShadowMap;
function resize(){
  camera.aspect=innerWidth/innerHeight;
  camera.position.set(0,.51,1.16);
  camera.lookAt(0,.107,0);
  camera.fov=2*Math.atan(Math.max(.49,.85/camera.aspect))*180/Math.PI;
  camera.updateProjectionMatrix();
  renderer.setPixelRatio(Math.min(1.75,devicePixelRatio));
  renderer.setSize(innerWidth,innerHeight);
}
resize();
window.addEventListener('resize',resize);
const lamp=new T.PointLight(0xffd691,1.76,3.6,2);
lamp.position.set(-.22,.76,.15);
lamp.castShadow=true;
lamp.shadow.mapSize.set(1024,1024);
lamp.shadow.camera.near=.05;
lamp.shadow.bias=-.00034;
lamp.shadow.normalBias=.0017;
const fill=new T.DirectionalLight(0xb2dcff,1.2);
fill.position.set(.6,2,-3);
scene.add(lamp,fill,new T.HemisphereLight(0xffefda,0x754532,1.16));
const loader=new GLTFLoader();
const load=async file=>(await loader.loadAsync('../bay/'+file+'.glb')).scene;
const [room,ship,...crew]=await Promise.all(['tabletop/watchroom','lamp/boat0','lamp/fox','lamp/owl','lamp/raccoon'].map(load));
scene.add(room,ship,...crew);
const wood=walnut();
room.traverse(o=>{
  if(!o.isMesh)return;
  o.receiveShadow=true;
  if(o.material.name==='Walnut') o.material=wood;
});
for(const actor of [ship,...crew]){
  actor.scale.setScalar(actor===ship ? .019 : .01);
  actor.traverse(o=>{
    if(!o.isMesh)return;
    o.castShadow=o.receiveShadow=true;
    const a=o.geometry.attributes.color;
    const rgb=new Float32Array(a.count*3);
    for(let j=0;j<a.count;j++){
      const c=new T.Color(a.getX(j),a.getY(j),a.getZ(j)).convertSRGBToLinear();
      c.toArray(rgb,j*3);
    }
    o.geometry.setAttribute('color',new T.BufferAttribute(rgb,3));
    o.material=new T.MeshStandardMaterial({vertexColors:true,roughness:.82});
  });
}
crew.forEach((o,i)=>{o.position.set([-.79,0,.79][i],0,i===1?-.79:0);o.rotation.y=[1.33,0,-1.33][i];});
function add(geometry,material,x,y,z){
  const o=new T.Mesh(geometry,material);
  scene.add(o);o.position.set(x,y,z);o.receiveShadow=true;
  return o;
}
add(new T.CylinderGeometry(.49,.497,.01,128),wool(),0,.005,0);
const brass=new T.MeshStandardMaterial({color:0xe6aa58,roughness:.33,metalness:.48});
function ring(x,z,r,w){
  const o=add(new T.TorusGeometry(r,w,8,96),brass,x,.0102,z);
  o.rotation.x=-Math.PI/2;
}
ring(0,0,.464,.003);ring(0,0,.449,.00095);
const spots=Array.from({length:6},(_,i)=>{
  const a=i*Math.PI/3, x=Math.sin(a)*.289,z=Math.cos(a)*.289;
  ring(x,z,.096,.0027);
  return new T.Vector3(x,.0103,z);
});
const bead=add(new T.SphereGeometry(.019,32,20),brass,0,.03,0);
bead.visible=false;bead.castShadow=true;
let physics, locationId=0, last=performance.now();
ship.position.copy(spots[0]);
ship.rotation.y=.41;
let audio;
function contact(){
  if (!audio || audio.state!=='running') return;
  const now=audio.currentTime;
  const osc=audio.createOscillator(), gain=audio.createGain();
  osc.type='triangle';
  osc.frequency.setValueAtTime(367+Math.random()*14,now);
  osc.frequency.exponentialRampToValueAtTime(115,now+.039);
  gain.gain.setValueAtTime(.0001,now);
  gain.gain.exponentialRampToValueAtTime(.12,now+.002);
  gain.gain.exponentialRampToValueAtTime(.0001,now+.108);
  osc.connect(gain).connect(audio.destination);
  osc.start(now); osc.stop(now+.11);
}
function sync(){
  motion.textContent=cues.reduced?'Low motion':'Full motion';
  drop.disabled=cues.reduced||!physics;
  if(cues.reduced)bead.visible=false;
}
motion.onclick=()=>{cues.reduced=!cues.reduced;sync();};
move.onclick=()=>{
  if (window.AudioContext) {
    audio??=new AudioContext();
    if(audio.state==='suspended') audio.resume().catch(()=>{});
  }
  move.disabled=true;
  locationId=(locationId+1)%6;
  cues.status('Under sail');
  cues.travel(ship,spots[locationId],()=>{
    contact();
    cues.status('At berth '+(locationId+1)+' of 6');
    move.disabled=false;
  });
};
drop.onclick=()=>{physics.drop();cues.status('Brass on felt');};
renderer.setAnimationLoop(()=>{
  const now=performance.now();
  cues.update(now);
  physics?.update((now-last)/1000);
  last=now;
  renderer.render(scene,camera);
});
cues.status('At berth 1 of 6');
move.disabled=false;
sync();
if(window.Ammo) window.Ammo().then(A=>{physics=beadPhysics(A,bead);sync();}).catch(()=>drop.textContent='Physics unavailable');
addEventListener('pagehide',()=>{
  renderer.setAnimationLoop(null); cues.dispose();physics?.dispose();
  scene.traverse(o=>{if(o.isMesh){o.geometry.dispose();o.material.dispose();}});
  renderer.dispose();
  audio?.close();
},{once:true});
