// Project the actual rack, score and life-token envelopes onto a unit focal plane.
// Zoom is optical. The eye never travels through a character, the roof or a wall.
export function rackPos(i,count){
  const a=-i*Math.PI*2/count, r=count>3?2.5:2.38;
  return [r*Math.sin(a),r*Math.cos(a),a];
}

export function tableFrame(top,count,space){
  const y=top?5.52:4.2, z=top?0:6.08, pitch=Math.atan2(y,z);
  const sin=Math.sin(pitch), cos=Math.cos(pitch);
  const points=[];
  const add=(x,h,d)=>{
    const depth=(z-d)*cos+(y-h)*sin;
    points.push([x/depth,((y-h)*cos-(z-d)*sin)/depth]);
  };
  for(let i=0;i<count;i++){
    const [x,d,a]=rackPos(i,count);
    for(const side of [-1,1]){
      const point=(dx,dr,h)=>add(x+side*dx*Math.cos(a)+dr*Math.sin(a),h,d-side*dx*Math.sin(a)+dr*Math.cos(a));
      point(1.22,.24,.66);point(1.22,-.16,.04); // five stones
      point(.43,.83,.04);point(.98,.54,.48); // life and secret stones
      if(!top&&Math.cos(a)<.05)point(.58,1.7,2.07); // far chair
    }
  }
  for(const side of [-1,1]){
    add(2.06*side,.62,-.65);
    add(1.38*side,.14,1.77);
  }
  if(top){add(0,.04,3.34);add(0,.04,-3.34);}
  const xs=points.map(p=>p[0]),ys=points.map(p=>p[1]);
  const left=Math.min(...xs),right=Math.max(...xs),up=Math.min(...ys),down=Math.max(...ys);
  const scale=.967*Math.min(space.width/(right-left),space.height/(down-up));
  return {y,z,pitch,scale,cx:(left+right)/2,cy:(up+down)/2,
    width:scale*(right-left),height:scale*(down-up),space};
}

export function lens(frame,view,h){
  const k=frame.scale*view.zoom;
  return {fov:2*Math.atan(h/(2*k))*180/Math.PI,
    x:frame.space.x+view.x-frame.cx*k,y:frame.space.y+view.y-frame.cy*k};
}

const limit=(x,max)=>Math.max(-max,Math.min(max,x));
// Keep the point under the wheel cursor or between both fingers in place.
export function moveLens(frame,view,ratio,dx=0,dy=0,anchor=frame.space){
  const zoom=Math.max(.78,Math.min(4.3,view.zoom*ratio));
  const r=zoom/view.zoom;
  return {zoom,
    x:limit(view.x*r+(anchor.x-frame.space.x)*(1-r)+dx,frame.width*zoom*.5),
    y:limit(view.y*r+(anchor.y-frame.space.y)*(1-r)+dy,frame.height*zoom*.5)};
}

// One released finger must never become a click, including after a cancelled
// pinch, a lost capture, a server revision or a window switch.
export function gestures(canvas,signal,{move,hover,pick}){
  const active=new Map();
  const on=(type,fn)=>canvas.addEventListener(type,fn,{signal});
  const point=e=>{
    const rect=canvas.getBoundingClientRect();
    return {x:e.clientX-rect.left,y:e.clientY-rect.top};
  };
  function measure(){
    const [a,b]=active.values();
    return b?{x:(a.x+b.x)/2,y:(a.y+b.y)/2,d:Math.max(5,Math.hypot(a.x-b.x,a.y-b.y))}:a;
  }
  let last,moved=false;
  function clear(){active.clear();last=null;moved=false;hover(null);}
  on('pointerdown',e=>{
    if(e.button!==0||active.size>=2)return;
    canvas.setPointerCapture(e.pointerId);
    active.set(e.pointerId,point(e));
    last=measure();moved=active.size>1;hover(null);
  });
  on('pointermove',e=>{
    if(!active.has(e.pointerId)){
      if(!active.size&&e.pointerType!=='touch')hover(point(e));
      return;
    }
    active.set(e.pointerId,point(e));
    const next=measure(),dx=next.x-last.x,dy=next.y-last.y;
    if(!moved&&Math.hypot(dx,dy)<6)return;
    moved=true;
    move(next.d?next.d/last.d:1,dx,dy,last);
    last=next;
  });
  on('pointerleave',()=>hover(null));
  on('pointerup',e=>{
    if(!active.delete(e.pointerId))return;
    const release=point(e);
    const click=!moved&&Math.hypot(release.x-last.x,release.y-last.y)<6;
    last=measure();
    if(click)pick(release);
  });
  for(const key of ['lostpointercapture','pointercancel'])on(key,e=>{if(active.has(e.pointerId))clear();});
  on('wheel',e=>{
    e.preventDefault();hover(null);
    const pixels=e.deltaY*(e.deltaMode===1?16:e.deltaMode===2?canvas.clientHeight:1);
    move(Math.exp(-limit(pixels*(e.ctrlKey?.009:.0016),.45)),0,0,point(e));
  });
  const doc=canvas.ownerDocument;
  doc.defaultView.addEventListener('blur',clear,{signal});
  doc.addEventListener('visibilitychange',clear,{signal});
  return {clear,get dragging(){return active.size>0&&moved;}};
}
