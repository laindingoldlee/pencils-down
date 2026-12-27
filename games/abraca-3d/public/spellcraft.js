// World-space effects for the cottage. All trajectories use stable player IDs.
// The rig stays separate from the board and never reads a hidden hand or secret.
import * as T from './three.module.js';
import {characterSockets,targets,owlPoint} from './spell-rig.mjs';
const PI=Math.PI, TAU=PI*2, {sin,cos}=Math;
const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z);
const clamp=t=>Math.min(1,Math.max(0,t));
const smooth=t=>clamp(t)**2*(3-2*clamp(t));
const step=(a,b,t)=>smooth((t-a)/(b-a));
const span=(a,b,c,d,t)=>step(a,b,t)*(1-step(c,d,t));
const rnd=i=>{const z=sin(i*85.75+7.434)*7529.051;return z-Math.floor(z);};
const mix=(a,b,t)=>V().lerpVectors(a,b,t);
const radial=(pos,r,a,h=0)=>V(pos.x+r*cos(a),pos.y+h,pos.z+r*sin(a));
const color=h=>new T.Color('#'+h);
export const DURATION=2640;

// A single GPU batch per particle type. The fragment profile supplies the halo,
// star diffraction spikes, ice crystals, bubble rims and feather filaments.
function emitters(scene,track){
  const projection={value:1};
  const common={transparent:true,depthWrite:false,blending:T.AdditiveBlending};
  function batch(type,limit,extra,vertexShader,fragmentShader){
    const geo=track(new T.BufferGeometry());
    const attrs={};
    for(const [name,k] of Object.entries({position:3,tint:3,...extra})){
      const data=new Float32Array(k*limit);
      attrs[name]=data;
      geo.setAttribute(name,new T.BufferAttribute(data,k).setUsage(T.DynamicDrawUsage));
    }
    const material=track(new T.ShaderMaterial({...common,side:T.DoubleSide,forceSinglePass:true,
      uniforms:{projection},vertexShader,fragmentShader}));
    const obj=new type(geo,material);
    obj.frustumCulled=false;obj.renderOrder=10;scene.add(obj);
    return {attrs,finish(count){
      for(const a of Object.values(geo.attributes)){
        a.clearUpdateRanges();a.addUpdateRange(0,count*a.itemSize);a.needsUpdate=true;
      }
      geo.setDrawRange(0,count);
    }};
  }
  const fire=batch(T.Points,6000,{params:4},
    `uniform float projection;attribute vec4 params;attribute vec3 tint;varying vec3 c;varying vec3 p;
     void main(){vec4 v=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*v;
       gl_PointSize=clamp(params.x*projection/max(0.1,-v.z),1.,480.);p=params.yzw;c=tint;}`,
    `varying vec3 c;varying vec3 p;
     void main(){
       vec2 q=gl_PointCoord*2.-1.;float r=length(q); if(r>=1.)discard;
       float k=p.y;float a=p.z;
       vec2 v=mat2(cos(a),-sin(a),sin(a),cos(a))*q;
       float f=0.;
       if(k<.5){ f=pow(1.-r,2.65); }
       else if(k<1.5){ f=pow(1.-r,3.)+1.5*exp(-23.*r*r)+.65*exp(-28.*min(abs(v.x),abs(v.y)))*(1.-r); }
       else if(k<2.5){ f=1.34*exp(-6.*r*r); }
       else if(k<3.5){ f=.12*(1.-r)+.81*exp(-80.*abs(r-.73))+.85*exp(-68.*dot(v+vec2(.35,.39),v+vec2(.35,.39))); }
       else if(k<4.5){ float snow=abs(sin(3.*atan(v.y,v.x)));f=1.6*exp(-13.*snow*r)*(1.-r)+.4*exp(-35.*abs(r-.37)); }
       else if(k<5.5){float d=abs(v.x+.31*v.y*v.y);f=(.93*exp(-63.*d)+.86*exp(-32.*d*d)*(.78+.2*cos(32.*v.y+22.*d)))*(1.-r*r);}
       else {f=1.23*exp(-28.*length(vec2(v.x,v.y*.096)))*(1.-r);}
       gl_FragColor=vec4(c,clamp(f*p.x,0.,1.));
       #include <colorspace_fragment>
     }`);
  const bands=batch(T.Mesh,120000,{profile:2},
    `attribute vec2 profile;attribute vec3 tint;varying vec3 c;varying vec2 p;
      void main(){gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);p=profile;c=tint;}`,
    `varying vec3 c;varying vec2 p;
      void main(){float d=abs(p.x);float hot=exp(-150.*d*d);float a=.55*pow(1.-d,2.)+hot;
        gl_FragColor=vec4(mix(c,vec3(1.),hot*.48),min(1.,p.y*a));
        #include <colorspace_fragment>
     }`);
  let count=0,verts=0,eye;
  function begin(cam,height){count=verts=0;eye=cam.position;projection.value=height*cam.projectionMatrix.elements[5]*.5;}
  function spark(pos,hue,size,power=1,type=1,rot=0){
    if(size<=0||power<.005||count>=6000)return;
    const {position,tint,params}=fire.attrs;
    pos.toArray(position,count*3);hue.toArray(tint,count*3);
    const i=count++*4;params[i]=size;params[i+1]=power;params[i+2]=type;params[i+3]=rot;
  }
  function vertex(q,hue,k,power){
    const {position,tint,profile}=bands.attrs;
    q.toArray(position,verts*3);hue.toArray(tint,verts*3);
    profile[2*verts]=k;profile[2*verts+1]=power;verts++;
  }
  function ribbon(line,hue,width,power=1,soft=true){
    if(width<.0001||power<.003||line.length<2||verts+line.length*6>=120000)return;
    let a,b,old;const tip=V(),dir=V();
    for(let i=0;i<line.length;i++){
      const p=line[i],s=i/(line.length-1),f=soft?.07+.93*Math.pow(Math.max(0,sin(PI*s)),.53):1;
      const normal=dir.subVectors(line[Math.min(i+1,line.length-1)],line[Math.max(i-1,0)])
        .cross(tip.subVectors(eye,p)).normalize().multiplyScalar(width*f);
      const c=p.clone().add(normal),d=p.clone().sub(normal),gain=power*(soft?Math.sqrt(f):1);
      if(i){
        vertex(a,hue,-1,old);vertex(b,hue,1,old);vertex(c,hue,-1,gain);
        vertex(c,hue,-1,gain);vertex(b,hue,1,old);vertex(d,hue,1,gain);
      }
      a=c;b=d;old=gain;
    }
  }
  function end(){fire.finish(count);bands.finish(verts);}
  return {begin,spark,ribbon,end};
}

// Every mesh in the raised stone uses the same surface-space erosion front.
// Printed face, obsidian bevel and embossed reverse fall away together.
function castingStone(template,faces,track){
  const rig=new T.Group(),o=template.clone();
  rig.add(o);o.position.y=-.298;
  const front=new T.Mesh(track(new T.PlaneGeometry(.356,.45)),null);
  front.position.set(0,.298,.095);o.add(front);
  const burn={value:0},glow={value:new T.Color()};
  for(const obj of o.children){
    const print=obj===front;
    const mat=track(new T.MeshBasicMaterial(print?{map:faces[0].map}:{color:obj.material.color.clone().multiplyScalar(1.65)}));
    obj.material=mat;mat.transparent=true;obj.castShadow=false;obj.receiveShadow=false;
    mat.customProgramCacheKey=()=>'ember.'+print;
    mat.onBeforeCompile=shader=>{
      Object.assign(shader.uniforms,{burn,glow});
      shader.vertexShader='varying vec3 localPos;\n'+shader.vertexShader.replace('#include <begin_vertex>',
        '#include <begin_vertex>\nlocalPos=position'+(print?'+vec3(0.,.298,.095)':'')+';');
      shader.fragmentShader=`varying vec3 localPos;uniform float burn;uniform vec3 glow;
        float grain(vec2 v){return fract(sin(dot(v,vec2(12.75,78.23)))*4369.76);}
        float turbulence(vec2 v){
          vec2 f=fract(v);f=f*f*(3.-2.*f);vec2 g=floor(v);
          return mix(mix(grain(g),grain(g+vec2(1.,0.)),f.x),mix(grain(g+vec2(0.,1.)),grain(g+1.),f.x),f.y);
        }
        `+shader.fragmentShader.replace('#include <opaque_fragment>',`
        vec2 p=localPos.xy+localPos.z*.014;
        float edge=localPos.y+.113*turbulence(16.*p)+.074*turbulence(58.*p)+.028*grain(floor(280.*p))-.82*burn+.008;
        if(edge<0.)discard;
        outgoingLight+=glow*(.1+4.*exp(-42.*edge))*smoothstep(0.,.045,burn)+vec3(1.)*exp(-127.*edge);
        #include <opaque_fragment>`);
    };
  }
  return {rig,set(n,c){front.material.map=faces[n-1].map;glow.value.copy(c);},burn};
}

function relief(data,track){
  const group=new T.Group();
  const enamel=track(new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide,transparent:true,forceSinglePass:true}));
  const parts=data.parts.map(part=>{
    const geo=track(new T.BufferGeometry()),xyz=[],rgb=[];
    for(let i=0;i<part.v.length;i+=4){
      xyz.push(part.v[i],part.v[i+1],part.v[i+2]);rgb.push(...data.palette[part.v[i+3]]);
    }
    geo.setAttribute('position',new T.Float32BufferAttribute(xyz,3));
    geo.setAttribute('color',new T.Float32BufferAttribute(rgb,3));
    geo.setIndex(part.i);
    const obj=new T.Mesh(geo,enamel);group.add(obj);obj.matrixAutoUpdate=false;
    return {obj,keys:part.keys};
  });
  function sample(t){
    group.visible=t>.219&&t<.815;
    if(!group.visible)return;
    for(const {obj,keys} of parts){
      const u=clamp(t)*(keys.length-1),i=Math.floor(u),a=keys[i],b=keys[Math.min(i+1,keys.length-1)],f=u-i;
      const m=obj.matrix.elements;
      for(let j=0;j<12;j++)m[(j%4)*4+(j>>2)]=a[j]+f*(b[j]-a[j]);
      obj.matrixWorldNeedsUpdate=true;
    }
  }
  return {group,sample,colors:data.colors.map(color)};
}

// The director uses normalized time. Its only inputs are the public cast event,
// seating order and transforms, so spectators and rotated clients agree.
export function createSpellcraft({cam,track,rackPos,pack,template,faces}){
  const scene=new T.Scene(),sockets=characterSockets(rackPos,V);
  const fx=emitters(scene,track),{spark,ribbon}=fx;
  const glyphs=pack.map(e=>relief(e,track));
  const lifted=castingStone(template,faces,track);
  scene.add(lifted.rig);
  const veil=track(new T.ShaderMaterial({
    transparent:true,depthWrite:false,depthTest:false,uniforms:{amount:{value:0}},
    vertexShader:'varying vec2 v;void main(){v=position.xy;gl_Position=vec4(v,0.,1.);}',
    fragmentShader:`varying vec2 v; uniform float amount;
      void main(){gl_FragColor=vec4(.021,.008,.056,amount*(.44+.25*min(1.,dot(v,v))));}`
  }));
  const shade=new T.Mesh(track(new T.PlaneGeometry(2,2)),veil);
  shade.frustumCulled=false;shade.renderOrder=-1000;scene.add(shade);
  // A twilight field behind the luminous relief keeps it readable over a busy board.
  const field=track(new T.ShaderMaterial({
    transparent:true,depthWrite:false,uniforms:{tint:{value:new T.Color()},alpha:{value:0}},
    vertexShader:'varying vec2 v;void main(){v=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader:`varying vec2 v;uniform vec3 tint;uniform float alpha;
      void main(){float r=length(v);float core=1.-smoothstep(.47,.84,r);
        float ring=exp(-13.*abs(.636-r));
        gl_FragColor=vec4(.009*tint+vec3(.005,.001,.016)+ring*tint*.24,alpha*(.9*core+.18*ring));
        #include <colorspace_fragment>
      }`
  }));
  const disc=new T.Mesh(track(new T.PlaneGeometry(1,1)),field);disc.renderOrder=-800;scene.add(disc);
  const lamp=new T.PointLight(0xffffff,0,5);
  let cast=null;
  function stop(){
    if(!cast)return;
    if(cast.slot){cast.slot.visible=true;cast.slot.scale.setScalar(.51);}
    scene.remove(cast.glyph.group);cast=null;
    lamp.intensity=0;
  }
  function start({n,pid,order,origin,slot,rotation,preview=false},now=performance.now()){
    stop();
    const glyph=glyphs[n-1];
    const to=targets(n,pid,order);
    if(!glyph||!to.length)return;
    cast={n,pid,order:order.slice(),origin:origin.clone(),rotation:rotation.clone(),slot,glyph,to,now,preview};
    if(slot)slot.visible=false;
    lifted.set(n,glyph.colors[0]);field.uniforms.tint.value.copy(glyph.colors[0]);lamp.color.copy(glyph.colors[0]);
    scene.add(glyph.group);
  }
  function animate(t,height){
    const {n,pid,order,glyph,origin,rotation,to,slot}=cast;
    const [base,accent,pearl]=glyph.colors;
    const caster=sockets.read(pid,order);
    const forward=V(0,0,1).applyQuaternion(cam.quaternion);
    const right=V(1,0,0).applyQuaternion(cam.quaternion);
    const up=V(0,1,0).applyQuaternion(cam.quaternion);
    const release=step(.458,.699,t);
    const center=V(0,1.14+.25*release,0);
    // Respect a zoomed lens or narrow portrait screen without moving a target.
    const room=cam.position.distanceTo(center)*Math.tan(cam.fov*PI/360);
    const size=Math.min(1.02,room*.36,room*cam.aspect*.39)*(1-.50*release);
    const lift=step(0,.197,t),burn=step(.191,.345,t),active=span(.22,.378,.637,.809,t);
    const tile=lifted.rig;
    fx.begin(cam,height);
    veil.uniforms.amount.value=span(.015,.215,.788,.978,t);
    const point=(x,y,z=0)=>center.clone().addScaledVector(right,x*size).addScaledVector(up,y*size).addScaledVector(forward,z*size);
    tile.visible=t<.35;
    if(tile.visible){
      tile.position.copy(mix(origin,center,lift)).addScaledVector(forward,.22*lift);
      tile.position.y+=.55*sin(PI*lift);
      tile.quaternion.copy(rotation).slerp(cam.quaternion,lift);
      tile.scale.setScalar(1+lift*(2.28*size-1));lifted.burn.value=burn;
      spark(tile.position,base,2.6*size,span(.025,.14,.24,.36,t)*.87,0);
      if(lift<1){
        for(let i=0;i<54;i++){
          const u=Math.max(0,lift-.42*rnd(i*3));
          const p=mix(origin,center,u);p.y+=.55*sin(PI*u);
          spark(radial(p,rnd(i)*.23,33*i,rnd(i+6)*.18),i%2?base:accent,.14,(1-lift)*sin(PI*lift),1,t*7);
        }
      }
    }
    if(t>.16&&t<.598){
      for(let i=0;i<258;i++){
        const a=rnd(i+102)*TAU,h=rnd(i+28),v=(t-.176-.139*h)/(.159+.127*rnd(i+61));
        if(v<0||v>1)continue;
        const d=v*(.62+1.29*rnd(i));
        const pos=point((rnd(i+92)-.5)*.852+d*cos(a+v*.94),1.29*(h-.5)+d*sin(a+v*.94)+.38*v,.23+.27*v);
        spark(pos,i%4===0?pearl:i%2?accent:base,.043+.143*rnd(i+22),1.26*sin(PI*v)**.55,i%6?2:1,a);
      }
      spark(point(0,(burn-.5)*1.26,.28),accent,1.23,sin(PI*burn),0);
    }
    if(caster.bound&&t<.47){
      const power=span(.014,.12,.297,.47,t);
      const trail=Array.from({length:34},(_,i)=>{
        const u=i/33;
        return radial(mix(caster.hand,tile.position,u),.17*sin(PI*u),u*TAU*2+17*t,.218*sin(PI*u));
      });
      ribbon(trail,base,.052,power);
      spark(caster.hand,accent,.83,power,1,t*5);
    }
    // The animated relief and both counter-rotating brass rings come from Blender.
    glyph.group.position.copy(center);glyph.group.quaternion.copy(cam.quaternion);
    glyph.group.scale.setScalar(size);glyph.sample(t);
    disc.position.copy(point(0,0,-.392));disc.quaternion.copy(cam.quaternion);
    disc.scale.setScalar(3.49*size*Math.max(.005,active));
    field.uniforms.alpha.value=active;
    lamp.position.copy(tile.visible?tile.position:center);lamp.intensity=span(.011,.15,.431,.925,t)*6.6;
    if(active>.001){
      for(let i=0;i<156;i++){
        const a=TAU*rnd(i+84)+t*(i%2===0?1.33:-2.3);
        const u=(rnd(i+19)+t*1.9)%1,r=1.06+.65*u;
        spark(point(r*cos(a),r*sin(a),.2*sin(33*i)),i%3===1?pearl:base,(i%9?.102:.29)*size,active*sin(PI*u),i%5===0?1:2,a);
      }
      for(let i=0;i<10;i++){
        const a=TAU*i/10+t*1.49;
        spark(point(1.13*cos(a),1.13*sin(a),.02),base,.91*size,.53*active,0);
      }
      spark(point(0,0,-.095),base,3.62*size,.35*active,0);
      spark(point(0,0,.375),pearl,1.82*size,span(.258,.319,.323,.413,t)*.94,0);
    }
    // Project a horizontal circle onto the felt as the tile becomes energy.
    if(t<.62){
      const f=span(.093,.254,.365,.62,t);
      for(let j=0;j<2;j++){
        const r=(.71+t*2.24+j*.096);
        ribbon(Array.from({length:76},(_,i)=>radial(V(0,.212,0),r,i*TAU/75)),j?accent:base,.037,.74*f,false);
      }
    }
    // Ember drain, curving comets, ice trails and forked lightning are built
    // in world space. The next phase wraps vertically around the receiving rig.
    const courses=to.map(p=>{const rig=sockets.read(p,order);return {from:center,to:rig.chest,rig};});
    if(n===2){
      for(const c of courses){c.from=c.rig.chest;c.to=caster.chest;}
    }
    if(n===4){
      const p=courses[0];p.from=V(.15,.235,.55);p.to=caster.hand;
      for(let i=0;i<4;i++){
        const [x,z]=owlPoint(i);
        const q=V(x,.255,z);
        spark(q,accent,.68,span(.298,.518,.61,.747,t),0);
      }
    }
    for(let j=0;j<courses.length;j++){
      const c=courses[j],A=c.from,B=c.to;
      const q=t-.016*(j%2),progress=step(.463,.738,q);
      const side=V(B.z-A.z,0,A.x-B.x).normalize();
      const sweep=(s,k=0)=>{
        const u=mix(A,B,s),arc=sin(PI*s);
        u.y+=arc*(n===6?.35:n===7?.4:n===2?.78:n===3||n===8?.36:.724);
        u.addScaledVector(side,arc*(n===2?.52:n===7?-.41:.23)*(j%2?1:-1));
        const angle=TAU*s*(n===6?2.7:1.68)+t*10+k*TAU/3;
        const radius=(n===7?.079:n===1?.125:.18)*arc;
        u.y+=sin(angle)*radius;
        return u.addScaledVector(side,cos(angle)*radius);
      };
      const intensity=span(.455,.567,.682,.823,q);
      if(n===5&&intensity>.005){
        const frame=Math.floor(q*17);
        const source=A.clone().addScaledVector(side,.27*(j?-1:1));
        const head=step(.44,.576,q);
        const bolt=[source];
        for(let i=1;i<=23;i++){
          const p=i/23*head;
          const knot=mix(source,B,p);
          const strength=.28*sin(PI*p)**.45;
          const r=i+frame*41+j*132;
          knot.y+=.29*sin(p*PI)+strength*(rnd(r)-.5)*1.8;
          knot.addScaledVector(side,strength*2*(rnd(r+58)-.5));
          bolt.push(knot);
          if(i%5===1){
            const twig=[knot];
            for(let h=1;h<6;h++)twig.push(twig.at(-1).clone().addScaledVector(side,(i%2?1:-1)*.1).add(V(.1*rnd(h+r),-.126+.135*rnd(h+r+63),.03)));
            ribbon(twig,accent,.038,intensity);
          }
        }
        ribbon(bolt,base,.135,1.16*intensity);ribbon(bolt,pearl,.048,intensity);
        spark(bolt.at(-1),accent,1.82,.91*intensity,1);
      }else if(intensity>.005){
        const count=n===7?2:3;
        for(let k=0;k<count;k++){
          const line=[];
          const tail=step(n===7?.573:.595,.817,q);
          for(let i=0;i<=36;i++)line.push(sweep(tail+(progress-tail)*i/36,k));
          ribbon(line,k?base:accent,k?.054:n===7?.189:.117,intensity);
        }
        const head=sweep(progress);
        spark(head,base,n===7?1.78:1.22,.98*intensity,0);
        spark(head,pearl,n===7?.673:.42,intensity,2);
        if(n===7)lamp.position.copy(head);
        for(let i=0;i<(n===7?112:60);i++){
          const age=(rnd(i+81)+q*3.5)%1;
          const p=progress-age*(n===7?.392:.62);
          if(p<=0)continue;
          const u=sweep(p,i%3),r=.36*rnd(i)*age;
          u.addScaledVector(side,r*cos(i*9));u.y+=r*sin(i*9)+(n===7?age*.35:0);
          const kind=n===6?4:n===4?5:n===8?3:i%5?2:1;
          spark(u,i%4?base:pearl,(n===7?.31:.19)*(.41+rnd(i+1)),intensity*(1-age),kind,i+q*5);
        }
      }
      aura(c.rig,n===2?span(.297,.442,.555,.742,q):span(n===5?.48:.622,.759,.823,.998,q),q,j);
    }
    if(n===2)aura(caster,span(.595,.715,.822,1,t),t,5);
    function aura(rig,power,q,j){
      if(power<.003)return;
      const {feet,head,chest,radius}=rig;
      const epoch=(q-.59)*2.56;
      const rise=step(.52,.818,q);
      const r=radius*(.68+.32*rise);
      const ice=n===6,flame=n===1||n===7;
      const basePoint=mix(feet,chest,.091);
      const top=head.clone().add(V(0,.14,0));
      const bottom=basePoint.clone().add(V(0,.065,0));
      spark(chest,base,r*3.89,power*.75,0);
      spark(chest,pearl,r*1.89,power*(1-step(.726,.85,q)),1,q*1.22);
      const ring=(s,offset)=>{
        const v=mix(bottom,top,s);
        const a=offset+q*11+s*TAU*(n===2?1.2:.88);
        return radial(v,r*(1-.137*s+.08*sin(a*2)),a);
      };
      const floor=Array.from({length:64},(_,i)=>radial(basePoint,r*(1.03+.16*epoch),TAU*i/63));
      ribbon(floor,base,.072,power,false);
      for(let k=0;k<(n===5?1:2);k++){
        const points=[];
        for(let i=0;i<56;i++){
          const f=i/55,u=clamp(f*(rise*.83+.15)+.41*step(.836,1,q));
          const p=ring(u,k*PI+j*.82);
          if(n===5)p.y+=.225*(rnd(i+Math.floor(17*t))-.5);
          points.push(p);
        }
        ribbon(points,k===1?base:accent,.077,power);
      }
      // The character's body can occlude particles on the far side of the ring.
      for(let i=0;i<122;i++){
        const a=TAU*rnd(i+337*j)+epoch*(ice?-3.25:n===4?1.22:2.12);
        const u=(rnd(i+782)+epoch*(.42+.69*rnd(i+21))+2)%1;
        const f=sin(PI*u)**.58;
        const radius=r*(.57+.61*rnd(i)+u*(flame?.47:.12));
        const p=radial(mix(bottom,top,ice?1-u:u),radius,a);
        const kind=ice?4:n===8?3:n===4?5:flame&&i%3===0?6:i%3?2:1;
        const size=kind===6?.41:kind===5?.286:kind===1?.247:.082;
        spark(p,i%7===0?pearl:i%3?base:accent,size*(.54+rnd(i+3)),power*f,kind,flame?sin(i)*.47:q*3+i);
      }
      if(n===3||n===8||ice||flame){
        for(let i=0;i<10;i++){
          const a=TAU*i/10+q*(ice?-1.8:1.91);
          const h=(.35+.55*rnd(i+53))*power;
          const p=radial(basePoint,r*.94,a);
          if(ice||flame){
            const peak=radial(p,r*.32,a,h);
            const profile=[radial(p,.092,a-PI/2),peak,radial(p,.092,a+PI/2)];
            ribbon(profile,ice?accent:base,.08,power);
            spark(mix(p,peak,.55),base,h*.83,power*.64,0);
          }else{
            const p2=radial(chest,r,a,.55*sin(i*9+q*9));
            spark(p2,accent,.24+.19*rnd(i),power,n===3?1:3,a);
          }
        }
      }
    }
    if(slot){
      slot.visible=t>=.794;
      const finish=step(.794,.935,t);
      slot.scale.setScalar(.51*(.03+.97*finish));
      const at=slot.position.clone();at.z-=.15;at.y=.205;
      spark(at,accent,.83,span(.759,.83,.868,.973,t),1,t*4);
      for(let i=0;i<36;i++){
        const k=clamp((t-.664-.09*rnd(i))/.169);
        if(k===0||k===1)continue;
        spark(mix(radial(center,.674,i*72),at,k),i%2?base:pearl,.111,sin(PI*k),2);
      }
    }
    fx.end();
  }
  return {scene,lamp,start,bindCharacter:sockets.bind,
    get active(){return cast;},
    stop,
    tick(now,height){
      if(!cast)return;
      const t=Math.max(0,(now-cast.now)/DURATION);
      if(t>=1){this.stop();return;}
      animate(t,height);
    }
  };
}
