import {connectCrew} from './crew-voice.mjs';

const {eyeHeight,valid,seated} = globalThis.LanternCast;

// The lobby exports the characters directly in centimetres, unlike Watchroom.
// Its actors are static meshes. Each clone gets independent pivot groups, while
// sharing geometry and material buffers even when friends choose the same face.
function rig(T, model, name) {
  const actor = model.clone();
  function pivot(parent,label,x,y,z,pattern) {
    const joint = new T.Group(), parts = [];
    joint.name = label;
    joint.position.set(x,y,z);
    actor.traverse(node=>{if (node.isMesh && pattern.test(node.name)) parts.push(node);});
    parent.add(joint);
    for (const part of parts) joint.attach(part);
    return joint;
  }
  const head = pivot(actor,'Gaze',0,21,0,/^(Head|Eyes)/);
  const eyes = pivot(head,'Blink',0,eyeHeight[name]-21,0,/^Eyes/);
  const paw = pivot(actor,'Wrist',13,4,15,/^PawR/);
  return {actor,head,eyes,paw};
}

function pose(person, time, dt, reduced, speaking) {
  const {head, eyes, paw, phase, wave} = person;
  const t = time + phase;
  person.age = reduced ? Infinity : person.age + dt;
  const u = Math.min(1, person.age / (wave ? 1.02 : .68));
  const lift = Math.sin(Math.PI*u)**2;
  const breath = reduced ? 0 : .31 * Math.sin(1.8*t);
  const speech = !reduced && speaking ? .28 * Math.sin(15*t) : 0;
  head.position.y = 21 + breath + speech;
  head.rotation.set(.095 + breath*.065 + lift*.08,
    reduced ? 0 : .085*Math.sin(.72*t),
    reduced ? 0 : .024*Math.cos(1.24*t) + lift*.04);
  eyes.scale.y = reduced ? 1 : Math.max(.07,Math.min(1, Math.abs(t%4.63 - 2.52)*11));
  // Rest on the rim. The small motion has no dependency on a piece resolving
  // its flight. Only a separate, deliberate social wave reaches above the cuff.
  paw.position.set(13,4 + lift*(wave ? 4 : 1.6),15 + lift*(wave ? 1 : 2.4));
  paw.rotation.set(-lift*(wave ? 1.26 : .42),-.13*lift,
    lift*(wave ? Math.sin(6*Math.PI*u)*.54 : .15));
}

export async function createCrew({THREE:T, GLTFLoader, scene, api, seats, g, pid, camera, onMicChange}) {
  const {match} = g;
  const root = new T.Group(), chair = new T.Group();
  root.name = 'Council seats';
  const resources = new Set();
  const own = value => {resources.add(value);return value;};
  const loader = new GLTFLoader(), models = new Map();
  const cloth = own(new T.MeshStandardMaterial({vertexColors:true,roughness:.8}));
  const cushion = own(new T.MeshStandardMaterial({color:0x224459,roughness:.84}));
  const iron = own(new T.MeshStandardMaterial({color:0x243341,roughness:.46,metalness:.48}));
  const edge = own(new T.MeshStandardMaterial({color:0xc6a46d,roughness:.38,metalness:.62}));
  const badge = own(new T.OctahedronGeometry(1.48));
  const signal = own(new T.MeshBasicMaterial({color:0x74edff,toneMapped:false}));
  const color = new T.Color(), linear = new T.Color();
  let disposed = false;
  const clean = () => {for (const item of resources) item.dispose();resources.clear();};

  const loading=new Map();
  async function load(name){
    let model;
    try { model = (await loader.loadAsync('/bay/'+name+'.glb')).scene; }
    catch { console.warn('Unavailable council model:',name); return; }
    if(disposed){
      model.traverse(o=>{if(o.isMesh){o.geometry.dispose();o.material.dispose();}});
      return;
    }
    if (name==='watchroom') {
      // Extract the reusable seat only. The room has its own Dune set.
      const parts = [];
      model.traverse(o=>{if (o.isMesh && o.name.startsWith('Chair0_')) parts.push(o);});
      for (const part of parts) {
        chair.attach(part);
        own(part.geometry);
        part.material = part.name.includes('Gilt') ? edge : part.name.includes('Leather') ? cushion : iron;
        part.castShadow = part.receiveShadow = true;
      }
      chair.scale.set(100,76/.745,100);
      chair.position.z = 79;
      return;
    }
    model.traverse(o=>{
      if (!o.isMesh) return;
      const a = o.geometry.attributes.color;
      if (a) {
        const rgb = new Float32Array(3*a.count);
        for (let i=0;i<a.count;i++) {
          color.fromBufferAttribute(a,i);
          color.lerp(linear.copy(color).convertSRGBToLinear(),.65).toArray(rgb,3*i);
        }
        o.geometry.setAttribute('color',new T.BufferAttribute(rgb,3));
      }
      own(o.geometry);
      o.material = cloth;
      o.castShadow = o.receiveShadow = true;
    });
    models.set(name,model);
  }
  function prepare(name){
    if(disposed||!valid(name)||models.has(name))return;
    if(!loading.has(name))loading.set(name,load(name).finally(()=>loading.delete(name)));
    return loading.get(name);
  }
  const names=seated(g.players.map(p=>api.player(p.pid)?.avatar));
  await Promise.all([load('watchroom'),...names.map(prepare)]);
  if (api.signal.aborted) { clean(); return; }

  const places = new Map(), people = new Map();
  const frames = seats.map(({x,z,yaw},index)=>{
    const frame = new T.Group();
    frame.name = 'Chair '+(index+1);
    // Source faces +Z. Rotate to face the board and set the wrists on its edge.
    frame.rotation.y = yaw + Math.PI;
    frame.position.set(x + 16*Math.sin(yaw), .23, z + 16*Math.cos(yaw));
    frame.add(chair.clone());
    root.add(frame);
    return frame;
  });
  scene.add(root);
  function gesture(id,wave=false) {
    const person = people.get(id);
    if (person) { person.age = 0; person.wave = wave; }
  }
  const voice = connectCrew({api,pid,match,THREE:T,camera,places,
    onWave:id=>gesture(id,true),onMicChange});
  function sync(view) {
    if (disposed) return;
    if (view.match !== match) { dispose(); return; }
    places.clear();
    for (const p of view.players) {
      const id = p.pid, slot = p.seat - 1;
      if (p.rival || !p.seat || !frames[slot] || view.revoked?.includes(id)) continue;
      const profile = api.player(id);
      if (!profile?.connected && !profile?.bot) continue;
      places.set(id, frames[slot].position);
      const name = profile.avatar;
      if (!people.has(id) || people.get(id).name !== name) {
        people.get(id)?.actor.removeFromParent();
        people.delete(id);
        if (!models.has(name)) continue;
        const figure = rig(T,models.get(name),name);
        const indicator = new T.Mesh(badge,signal);
        indicator.name = 'Speaking';
        indicator.visible = false;
        indicator.position.set(0,10,18);
        figure.actor.add(indicator);
        figure.actor.visible = id !== pid;
        people.set(id,{...figure,name,indicator,age:Infinity,phase:slot*1.72});
      }
      const {actor} = people.get(id);
      if (actor.parent !== frames[slot]) frames[slot].add(actor);
    }
    for (const [id,person] of people) if (!places.has(id)) {
      person.actor.removeFromParent();
      people.delete(id);
    }
    voice.sync();
  }
  function update(time,dt,overview,reduced) {
    if (disposed) return;
    voice.orient();
    for (const [id,person] of people) {
      const seat = places.get(id), eye = camera.position;
      // A guest view temporarily borrows that chair. Hide the nearby head
      // through the camera transition, leaving all distant chairs intact.
      const near = eye.y < 62 && Math.hypot(seat.x-eye.x,seat.z-eye.z)<32;
      person.actor.visible = !near && (id !== pid || !!overview);
      const speaking = voice.speaking(id);
      person.indicator.visible = speaking;
      pose(person,time,dt,reduced,speaking);
    }
  }
  function dispose() {
    if (disposed) return;
    disposed = true;
    api.signal.removeEventListener('abort',dispose);
    voice.dispose();
    root.removeFromParent();
    clean();
    places.clear();
    people.clear();
    models.clear();
  }
  api.signal.addEventListener('abort',dispose,{once:true});
  sync(g);
  return {show(enabled){root.visible=enabled},prepare,sync,update,gesture,dispose,wave:voice.wave,mic:voice.mic,
    mute:voice.mute,mutePlayer:voice.mutePlayer,get micOn(){return voice.micOn;}};
}
