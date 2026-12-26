// Browser presentation utilities. All positions are in metres.
import * as THREE from 'three/webgpu';
import { vec3, color, positionLocal, mx_noise_float, mix } from 'three/tsl';
import { animate } from 'animejs';
import { Tween, Group, Easing } from '@tweenjs/tween.js';

export function wool() {
  const fabric = new THREE.MeshStandardNodeMaterial();
  const fiber = mx_noise_float(positionLocal.mul(630)).mul(.22).add(.5);
  fabric.colorNode = mix(color(0x103339),color(0x257876),fiber);
  fabric.roughnessNode = fiber.mul(.11).add(.78);
  return fabric;
}
export function walnut() {
  const varnish=new THREE.MeshStandardNodeMaterial();
  const grain=mx_noise_float(positionLocal.mul(vec3(3,7,131))).mul(.37).add(.48);
  varnish.colorNode=mix(color(0x462018),color(0x99522f),grain);
  varnish.roughnessNode=grain.mul(.18).add(.28);
  return varnish;
}

export function createCues(element, {liftCm=11,pieceSeconds=.46}={}) {
  const group = new Group(), active = new Map();
  let label;
  const cues = {
    reduced: matchMedia('(prefers-reduced-motion: reduce)').matches,
    status(text) {
      label?.cancel();
      element.textContent=text;
      element.style.opacity='1';
      element.style.transform='none';
      if (!cues.reduced) label=animate(element,{opacity:[.65,1],y:[4,0],duration:230,ease:'outQuad'});
    },
    travel(piece,destination,land) {
      const prior=active.get(piece);
      if (prior) { prior.stop(); group.remove(prior); active.delete(piece); }
      const start=piece.position.clone(), end=destination.clone();
      if (cues.reduced) {piece.position.copy(end); land(); return;}
      const arc=Math.min(Math.max(0,Math.min(liftCm,30))*.01,start.distanceTo(end)*.22);
      const tween=new Tween({t:0},group).to({t:1},Math.max(.1,Math.min(pieceSeconds,1.5))*1000).easing(Easing.Quadratic.InOut)
        .onUpdate(({t})=>{
          piece.position.lerpVectors(start,end,t);
          piece.position.y+=arc*Math.sin(Math.PI*t);
        }).onComplete(()=>{
          active.delete(piece);
          group.remove(tween);
          piece.position.copy(end);
          land();
        });
      active.set(piece,tween);
      tween.start();
    },
    update(now) { group.update(now); },
    dispose() { label?.cancel(); for(const t of active.values()) t.stop(); group.removeAll(); active.clear(); }
  };
  return cues;
}

// Cosmetic brass bead only. The server never reads this simulation.
export function beadPhysics(A,mesh) {
  const owned=[];
  const own=obj=>{owned.push(obj);return obj;};
  const config=own(new A.btDefaultCollisionConfiguration());
  const dispatcher=own(new A.btCollisionDispatcher(config));
  const broadphase=own(new A.btDbvtBroadphase());
  const solver=own(new A.btSequentialImpulseConstraintSolver());
  const world=own(new A.btDiscreteDynamicsWorld(dispatcher,broadphase,solver,config));
  const vec=(x,y,z)=>own(new A.btVector3(x,y,z));
  world.setGravity(vec(0,-9.81,0));
  const pose=own(new A.btTransform());
  function body(shape,mass,x,y,z) {
    const start=own(new A.btTransform());
    start.setIdentity();
    start.setOrigin(vec(x,y,z));
    const motion=own(new A.btDefaultMotionState(start));
    const inertia=vec(0,0,0);
    if(mass) shape.calculateLocalInertia(mass,inertia);
    const info=own(new A.btRigidBodyConstructionInfo(mass,motion,shape,inertia));
    const result=own(new A.btRigidBody(info));
    result.setRestitution(.76);
    world.addRigidBody(result);
    return result;
  }
  const floor=body(own(new A.btBoxShape(vec(.65,.05,.65))),0,0,-.039,0);
  const ball=body(own(new A.btSphereShape(.019)),.04,0,.2,0);
  const zero=vec(0,0,0), point=vec(.08,.37,.13);
  mesh.visible=false;
  return {
    drop() {
      pose.setIdentity(); pose.setOrigin(point);
      ball.setWorldTransform(pose);ball.getMotionState().setWorldTransform(pose);
      ball.setLinearVelocity(zero);ball.setAngularVelocity(zero);ball.activate(true);
      mesh.visible=true;
    },
    update(dt) {
      if(!mesh.visible) return;
      world.stepSimulation(Math.min(.1,dt),12,1/120);
      ball.getMotionState().getWorldTransform(pose);
      const v=pose.getOrigin();
      mesh.position.set(v.x(),v.y(),v.z());
    },
    dispose() {
      world.removeRigidBody(ball);world.removeRigidBody(floor);
      for(const o of owned.reverse()) A.destroy(o);
    }
  };
}
