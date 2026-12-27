import {Tween,Easing} from '@tweenjs/tween.js';
import {between,centroid,clamp,fit,frameFromEyes,playBounds,screenRect} from './framing.mjs';

// A camera pose is independent of the player who controls the seat. Keep
// screen-space pans under the fingers by intersecting the actual board plane
// before and after each change in zoom. Nothing in here can submit a turn.
export function createLens({T,camera,canvas,seats,localPoint,board,deal,pid,profile,preferences,
    draw,tweens,mode,getState,listen,hover,click,blocked}){
  const plane=new T.Plane(new T.Vector3(0,1,0),-.55),ray=new T.Raycaster(),ndc=new T.Vector2();
  const pointers=new Map();
  let w=1,h=1,pose,moving,frame='board',seatIndex=0,detail,adjusted=false,layout={},inspection=null;
  const here=(x,y,z)=>localPoint(seats[seatIndex]||seats[0],x,y,z);
  const footprint=key=>deal.bounds?.(key)||({
    market:{x:5.25,z:-44.4,width:107,depth:14.8},lab:{x:-62,z:-4.25,width:10.8,depth:58},
    draft:{x:0,z:0,width:84.2,depth:15.1*Math.ceil(getState().roster.length/4)}
  })[key];
  function target(){
    const g=getState(),dim=board.dimensions||{width:g.opts.imm?105:g.opts.ix?91:70,depth:70};
    const screens=screenRect(w,h,{...layout,draft:frame==='draft'});
    const above=(q,yaw)=>fit(q,{width:w,height:h},screens,yaw);
    const area=(id,width,depth)=>above({...board.positions.get(id),width,depth});
    const eye=(x,y,z,tx,ty,tz,angle)=>frameFromEyes({x,y,z},{x:tx,y:ty,z:tz},angle);
    switch(frame){
      case 'room':return eye(0,58,595,0,-15,0,w<h?65:42);
      case 'angle':return eye(90,116,114,0,0,-5,w<h?83:46);
      case 'seat':case 'guest':return frameFromEyes(here(0,55,27),here(0,0,-61),w<h?77:profile?.cameraFov||66);
      case 'hand':return above({...here(0,0,-19),width:60,depth:33},seats[seatIndex]?.yaw||0);
      case 'survey':return above({x:0,z:0,width:225,depth:193});
      case 'surface':return above({x:0,z:0,width:dim.width+1.7,depth:dim.depth+1.7});
      case 'draft':{
        const q=footprint('draft');
        return above({...q,width:q.width+3,depth:q.depth+3});
      }
      case 'market':return above({...footprint('market'),width:112,depth:31});
      case 'reserve':return above({x:36,z:-44.4,width:46,depth:26});
      case 'cities':return area('Arrakeen',43,29);
      case 'lab':return above({...footprint('lab'),width:31,depth:61});
      case 'battle':return area('battlefield',49,32);
      case 'tech':return board.positions.has('tech-stack-2')?area('tech-stack-2',41,39):area('Arrakeen',36,23);
      case 'research':return board.positions.has('research-4-2')?area('research-4-2',41,26):area('Arrakeen',36,23);
      case 'focus':if(detail)return above(detail,detail.yaw);break;
    }
    if(/^technology-[0-2]$/.test(frame)&&g.lesson==='ix')return area('tech-stack-'+(+frame.slice(-1)+1),25,18);
    return above(playBounds(dim,footprint('market'),g.opts.imm&&footprint('lab'),
      g.players.some(p=>p.rival)&&board.positions.get('rival')));
  }
  function apply(){
    const {x,y,z,tilt,yaw,distance,fov,zoom,dx,dy}=pose;
    const d=distance*Math.sin(tilt);
    camera.position.set(x+Math.sin(yaw)*d,y+Math.cos(tilt)*distance,z+Math.cos(yaw)*d);
    // Explicit yaw defines north even at exactly 90 degrees above the board.
    camera.rotation.set(tilt-Math.PI/2,yaw,0,'YXZ');
    camera.zoom=zoom;camera.fov=fov;
    camera.setViewOffset(w,h,dx,dy,w,h);
    camera.updateMatrixWorld();
    draw();
  }
  function halt(){
    if(moving){moving.stop();tweens.remove(moving);moving=null}
  }
  function to(dest,instant=false){
    halt();
    if(!pose||instant||preferences.reduced){pose=dest;apply();return}
    const start=pose;
    moving=new Tween({t:0},tweens).to({t:1},frame==='room'?710:(profile?.camera?.transition||.44)*1000)
      .easing(Easing.Cubic.InOut).onUpdate(({t})=>{pose=between(start,dest,t);apply()})
      .onComplete(()=>{pose=dest;moving=null;apply()}).start();
  }
  function view(which,instant=false){
    cancelGesture();
    if(which!=='focus')inspection=null;
    if(which.startsWith('seat-')){
      seatIndex=clamp(+which.slice(5)-1,0,seats.length-1);
      which='guest';
    }else if(which==='seat'||which==='hand'){
      seatIndex=Math.max(0,(getState().players.find(p=>p.pid===pid)?.seat||1)-1);
    }
    frame=which;adjusted=false;
    hover(null);
    mode(frame);to(target(),instant);
  }
  function resize(width,height){
    if(width===w&&height===h&&pose)return;
    cancelGesture();
    w=width;h=height;
    // Preserve a manual inspection across a browser toolbar or keyboard resize.
    if(adjusted&&pose){const dest=target();to({...pose,dx:dest.dx,dy:dest.dy,fov:dest.fov,distance:dest.distance},true)}
    else to(target(),true);
  }
  function setLayout(next,instant=false){
    if(['collapsed','guide','compact','orders'].every(k=>!!layout[k]===!!next[k]))return;
    cancelGesture();
    layout={...next};
    if(!adjusted&&pose)to(target(),instant);
  }
  function inspect(object){
    const pt=object.getWorldPosition(new T.Vector3());
    const axis=new T.Vector3(1,0,0).transformDirection(object.matrixWorld);
    const yaw=Math.atan2(-axis.z,axis.x);
    if(!object.geometry.boundingBox)object.geometry.computeBoundingBox();
    const size=object.geometry.boundingBox.getSize(new T.Vector3()).multiply(object.getWorldScale(new T.Vector3()));
    // Use the printed face's own reading direction, even opposite the
    // viewer. Nested inspections return to the initial pose in one step.
    if(!inspection)inspection=save();
    detail={x:pt.x,z:pt.z,yaw,width:Math.max(14,size.x*1.25),depth:Math.max(13,size.z*1.24)};
    view('focus');
  }
  function leaveInspection(){
    if(!inspection)return false;
    const back=inspection;inspection=null;hover(null);restore(back);
    return true;
  }
  function project(q){
    if(!q||!pose)return null;
    const v=new T.Vector3(q.x,q.y||.6,q.z).project(camera);
    return {x:(v.x+1)*w/2,y:(1-v.y)*h/2,visible:Math.abs(v.x)<1&&Math.abs(v.y)<1&&Math.abs(v.z)<1};
  }
  function surface({x,y}){
    const rect=canvas.getBoundingClientRect();
    ndc.set((x-rect.left)/rect.width*2-1,1-(y-rect.top)/rect.height*2);
    ray.setFromCamera(ndc,camera);
    const p=ray.ray.intersectPlane(plane,new T.Vector3());
    return p&&Math.abs(p.x)<350&&Math.abs(p.z)<350?p:null;
  }
  function pan(dx,dz){
    pose.x=clamp(pose.x+dx,-114,114);pose.z=clamp(pose.z+dz,-99,99);apply();
  }
  function begin(){halt();adjusted=true;hover(null)}
  function move(a,b,factor=1){
    if(!pose)return;
    begin();
    if(frame==='room'&&factor===1){
      pose.yaw-=(b.x-a.x)*.003;
      pose.tilt=clamp(pose.tilt+(b.y-a.y)*.002,1.05,1.53);
      apply();return;
    }
    const start=surface(a);
    if(factor!==1){
      pose.zoom=clamp(pose.zoom*factor,profile?.camera?.minZoom||.7,profile?.camera?.maxZoom||4.5);apply();
    }
    const end=surface(b);
    if(start&&end&&frame!=='room')pan(start.x-end.x,start.z-end.z);
  }
  function magnify(factor,point={x:w/2,y:h/2}){move(point,point,factor)}
  function step(dir){
    const centre={x:w/2,y:h/2};
    if(['left','right','up','down'].includes(dir)){
      const d=Math.min(w,h)*.22;
      move(centre,{x:centre.x+({left:d,right:-d}[dir]||0),y:centre.y+({up:d,down:-d}[dir]||0)});
    }else{
      begin();
      if(dir==='tilt')pose.tilt=pose.tilt>.025?0:Math.PI/8;
      else pose.yaw+=(dir==='cw'?1:-1)*Math.PI/12;
      apply();
    }
  }
  let start=null,dragged=false,secondary=false,startedAt=0;
  // An old pointerup must never act on a newly dealt card or a live board
  // underneath a tutorial. Release capture as well as forgetting the tap.
  function cancelGesture(){
    if(!pointers.size)return;
    const ids=[...pointers.keys()];
    pointers.clear();start=null;dragged=true;secondary=false;
    canvas.style.cursor='grab';
    for(const id of ids)if(canvas.hasPointerCapture(id))canvas.releasePointerCapture(id);
  }
  const coords=e=>({x:e.clientX,y:e.clientY});
  const centre=()=>centroid([...pointers.values()]);
  listen(canvas,'pointerdown',e=>{
    if(blocked()||!pose||![0,1,2].includes(e.button)||pointers.size>=2)return;
    hover(null);
    canvas.setPointerCapture(e.pointerId);
    pointers.set(e.pointerId,coords(e));start=centre();startedAt=performance.now();
    dragged=pointers.size>1;secondary=e.button===2||e.button===1||e.shiftKey;
  });
  listen(canvas,'pointermove',e=>{
    if(blocked())return;
    if(!pointers.has(e.pointerId)){
      if(!pointers.size&&e.pointerType!=='touch')hover(e);
      return;
    }
    const prev=centre();
    pointers.set(e.pointerId,coords(e));
    const now=centre();
    if(!dragged&&Math.hypot(now.x-start.x,now.y-start.y)<5)return;
    const from=dragged?prev:start;
    dragged=true;canvas.style.cursor='grabbing';
    if(secondary&&pointers.size===1){
      begin();
      pose.yaw-=(now.x-from.x)*.005;
      pose.tilt=clamp(pose.tilt+(now.y-from.y)*.0045,0,1.29);
      apply();
    }else move(from,now,from.span&&now.span?now.span/from.span:1);
  });
  function drop(e,cancel){
    if(!pointers.delete(e.pointerId))return;
    const tap=!cancel&&!dragged&&!pointers.size&&!blocked()&&Math.hypot(start.x-e.clientX,start.y-e.clientY)<7;
    dragged=true;canvas.style.cursor='grab';
    if(tap)click(e,secondary||performance.now()-startedAt>475);
  }
  listen(canvas,'pointerup',e=>drop(e,false));
  for(const kind of ['pointercancel','lostpointercapture'])listen(canvas,kind,e=>drop(e,true));
  listen(canvas,'contextmenu',e=>e.preventDefault());
  listen(canvas,'pointerleave',()=>hover(null));
  listen(canvas,'wheel',e=>{
    if(blocked())return;
    e.preventDefault();
    const delta=e.deltaY*(e.deltaMode===1?16:e.deltaMode===2?h:1);
    magnify(Math.exp(-clamp(delta,-300,300)*.0017),coords(e));
  },{passive:false});
  listen(window,'blur',()=>{cancelGesture();hover(null)});
  listen(window,'keydown',e=>{
    if(!pose||blocked()||e.isComposing||e.ctrlKey||e.metaKey||e.altKey||e.defaultPrevented||e.target.matches?.('input,textarea,select,[contenteditable]'))return;
    const key=e.key.length===1?e.key.toLowerCase():e.key;
    const home=getState().phase==='draft'?'draft':'board';
    const destination={b:home,h:'hand',m:'market',s:'seat',r:'room',f:'survey',c:'battle',Home:home,'0':home}[key];
    if(destination&&!e.repeat){e.preventDefault();view(destination)}
    if(['+','=','-'].includes(key)){e.preventDefault();magnify(key==='-'?.8:1.25)}
    const dir={ArrowUp:'up',ArrowDown:'down',ArrowLeft:'left',ArrowRight:'right','[':'ccw',']':'cw'}[key];
    if(dir&&e.target===canvas){e.preventDefault();step(dir)}
  });
  function save(){return {frame,seatIndex,detail,adjusted,pose:{...pose},w,h,inspection}}
  function restore(s,instant=false){
    cancelGesture();
    if(!s)return view('board',instant);
    frame=s.frame;seatIndex=s.seatIndex;detail=s.detail;adjusted=s.adjusted;inspection=s.inspection||null;
    mode(frame);to(s.w===w&&s.h===h?{...s.pose}:target(),instant);
  }
  return {view,resize,inspect,leaveInspection,project,magnify,step,setLayout,save,restore,cancelGesture,
    get frame(){return frame},get moving(){return !!moving}};
}
