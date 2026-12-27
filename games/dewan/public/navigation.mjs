// World units are centimetres. Keep the same basis for the fit, gestures and Three's YXZ camera.
const {sin,cos,tan,PI,hypot,min,max}=Math;
const clamp=(x,lo,hi)=>max(lo,min(x,hi));
const rad=PI/180;
export const trayRadius=62.8;
export function rotate(x,z,yaw){
 return {x:x*cos(yaw)+z*sin(yaw),z:z*cos(yaw)-x*sin(yaw)};
}
export function rectangle(x,z,width,depth,yaw=0,height=0){
 return [-1,1].flatMap(i=>[-1,1].map(j=>{
  const v=rotate(i*width/2,j*depth/2,yaw);
  return {x:x+v.x,y:height,z:z+v.z};
 }));
}
export function trayBounds(yaw){
 const middle=rotate(0,trayRadius+3.9,yaw);
 return [0,3.1].flatMap(y=>rectangle(middle.x,middle.z,44,29,yaw,y));
}
export function mapLayout({cells,n}){
 const xs=cells.map(c=>Math.sqrt(3)*c.x),zs=cells.map(c=>c.y);
 const ox=(min(...xs)+max(...xs))/2,oz=(min(...zs)+max(...zs))/2;
 const unit=min(4.18,62/(max(...xs)-min(...xs)+2.5),67/(max(...zs)-min(...zs)+2.5));
 const place=xs.map((x,i)=>({x:(x-ox)*unit,z:(zs[i]-oz)*unit}));
 const islands=place.flatMap(({x,z})=>[0,unit*1.07].flatMap(y=>rectangle(x,z,unit*2.24,unit*2.16,0,y)));
 const stories=rectangle(-38,0,10,47,0,2.7);
 const cards=rectangle(38,0,10,42,0,1.8);
 const map=[...islands,...stories,...cards];
 const trays=Array.from({length:n},(_,i)=>trayBounds(-2*PI*i/n));
 return {unit,place,islands,stories,cards,map,trays,table:[...map,...trays.flat()]};
}

// Perspective fit. The near and far corners of an angled board need different
// amounts of room. Solve the projected left, right, top and bottom independently
// so a long table or off-centre seat doesn't waste screen space.
export function fit(points,aspect,yaw=0,angle=76,fov=46,occupancy=.94){
 const pitch=angle*rad,sy=sin(pitch),cy=cos(pitch);
 const ty=tan(fov*rad/2)*occupancy,tx=ty*aspect;
 let left=Infinity,right=-Infinity,top=-Infinity,bottom=Infinity;
 for(const p of points){
  const {x,z}=rotate(p.x,p.z,-yaw);
  const y=p.y*cy-z*sy,depth=p.y*sy+z*cy;
  left=min(left,x-depth*tx);right=max(right,x+depth*tx);
  bottom=min(bottom,y-depth*ty);top=max(top,y+depth*ty);
 }
 const z=-(bottom+top)/(2*sy);
 const range=max((right-left)/(2*tx),(top-bottom)/(2*ty))-z*cy;
 // Never put the camera behind the roof beams on a tall phone. Widen the
 // lens and solve again instead of moving the eye through the building.
 if(range>184&&fov<134)return fit(points,aspect,yaw,angle,min(134,2*Math.atan(ty*range/(occupancy*170))/rad),occupancy);
 return {...rotate((left+right)/2,z,yaw),yaw,pitch,range,fov,zoom:1};
}
export function preset(layout,aspect,name,index,trail=[]){
 const yaw=-index*2*PI/layout.trays.length;
 if(name==='survey'){
  // Opposite trays make a long, narrow rectangle in a two-seat game.
  // Rotate the shared overview so its long edge follows a wide display.
  const across=layout.trays.length===2&&aspect>1.15;
  return fit(layout.table,aspect,yaw+(across?PI/2:0),90,49,.947);
 }
 if(name==='board')return fit(layout.trays[index],aspect,yaw,77,44,.93);
 if(name==='market'||name==='cards'){
  const story=name==='market';
  return fit(story?layout.stories:layout.cards,aspect,story?PI/2:-PI/2,78,43,.89);
 }
 if(name==='trail'&&trail.length){
  const corners=trail.flatMap(i=>rectangle(layout.place[i].x,layout.place[i].z,23,22,0,3));
  return fit(corners,aspect,yaw,76,44,.91);
 }
 if(name==='look'){
  return {x:0,z:0,eye:{...rotate(0,99,yaw),y:42},pitch:6*rad,yaw,range:99,fov:65,zoom:1};
 }
 if(name==='seat'){
  // The social view keeps the lodge and friends visible above the landscape.
  return {x:0,z:0,yaw,pitch:28*rad,range:128,fov:aspect<1?67:54,zoom:1};
 }
 return fit(layout.map,aspect,yaw,76,45,.94);
}
export function eye(v){
 const h=v.range*cos(v.pitch);
 return {x:v.x+h*sin(v.yaw),y:v.range*sin(v.pitch),z:v.z+h*cos(v.yaw)};
}
// x and y are normalized screen coordinates (top-left is -1, +1).
export function hitPlane(v,aspect,x,y){
 const scale=tan(v.fov*rad/2)/v.zoom;
 const h=sin(v.pitch),den=h-y*scale*cos(v.pitch);
 if(den<.055)return;
 const offset=rotate(v.range*x*aspect*scale*h/den,-v.range*scale*y/den,v.yaw);
 return {x:v.x+offset.x,z:v.z+offset.z};
}
export function moveCamera(view,aspect,from,to,factor=1,look=false){
 const v={...view,zoom:clamp(view.zoom*factor,.64,5.4)};
 if(look)return v;
 const a=hitPlane(view,aspect,from.x,from.y),b=hitPlane(v,aspect,to.x,to.y);
 if(a&&b){
  v.x+=a.x-b.x;v.z+=a.z-b.z;
  const distance=hypot(v.x,v.z);
  if(distance>82){v.x*=82/distance;v.z*=82/distance}
 }
 return v;
}
export function turnCamera(view,dx,dy,look=false){
 const v={...view,yaw:view.yaw+dx,pitch:clamp(view.pitch-dy,look?-28*rad:32*rad,look?80*rad:PI/2)};
 if(look){
  const pivot=poseAt(view);
  // In look mode the eye stays at the seat, including through the horizon.
  v.eye=pivot;
 }
 return v;
}
export function poseAt(v){return v.eye??eye(v)}
export function interpolate(a,b,t){
 const arc=Math.atan2(sin(b.yaw-a.yaw),cos(b.yaw-a.yaw));
 const blend=k=>a[k]+(b[k]-a[k])*t;
 const v={yaw:a.yaw+arc*t,pitch:blend('pitch'),fov:blend('fov'),zoom:blend('zoom'),range:blend('range'),x:blend('x'),z:blend('z')};
 // Blend eye positions when entering/leaving the free-look view only.
 if(a.eye||b.eye){
  const ea=poseAt(a),eb=poseAt(b);
  v.eye={};
  for(const k of ['x','y','z'])v.eye[k]=ea[k]+(eb[k]-ea[k])*t;
 }else{
  // As the camera crosses between trays, pull back to keep the surrounding
  // board readable rather than sweeping past the pieces at close range.
  const lift=min(65,.55*hypot(a.x-b.x,a.z-b.z),max(0,185-v.range));
  v.range+=lift*sin(PI*t)**2;
 }
 return t===1?b:v;
}
