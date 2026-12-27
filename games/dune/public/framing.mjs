// One player-facing camera. The safe rectangle comes from the actual HUD, in
// CSS pixels. A straight-down preset has zero inclination, even at the poles.
export const clamp=(x,lo,hi)=>Math.max(lo,Math.min(hi,x));
export function playBounds({width,depth},market,lab,rival) {
  const left=Math.min(-width/2,market.x-market.width/2,lab?lab.x-lab.width/2:Infinity);
  const right=Math.max(width/2,market.x+market.width/2,rival?rival.x+rival.w/2:0);
  const far=Math.min(-depth/2,market.z-market.depth/2);
  return {x:(left+right)/2,z:(far+depth/2)/2,width:right-left+2.6,depth:depth/2-far+2.6};
}
export function fit(bounds,screen,rect,yaw=0) {
  // In head-on views the board is parallel to the film plane. Use a longer
  // lens for close-ups so the gold rim and tall agents stay in the frame.
  const world=Math.max(bounds.width/rect.width,bounds.depth/rect.height)*screen.height;
  const distance=clamp(world*.99,45,224);
  return {x:bounds.x,z:bounds.z,y:0,yaw,tilt:0,distance:distance+3.6,
    fov:360/Math.PI*Math.atan(world/(2*distance)),zoom:1,
    dx:screen.width/2-rect.left-rect.width/2,dy:screen.height/2-rect.top-rect.height/2};
}
export function frameFromEyes(eye,end,fov) {
  const dx=eye.x-end.x,dy=eye.y-end.y,dz=eye.z-end.z;
  return {x:end.x,y:end.y,z:end.z,yaw:Math.atan2(dx,dz),
    tilt:Math.atan2(Math.hypot(dx,dz),dy),distance:Math.hypot(dx,dy,dz),fov,zoom:1,dx:0,dy:0};
}
export function between(a,b,t) {
  const p={};
  for(const k of Object.keys(b)){
    const d=b[k]-a[k];
    p[k]=a[k]+t*(k==='yaw'?Math.atan2(Math.sin(d),Math.cos(d)):d);
  }
  return p;
}
export function screenRect(w,h,{collapsed=false,guide=false,compact=false,orders=false,draft=false}={}) {
  if(collapsed)return {left:6,top:6,width:w-12,height:h-12};
  const portrait=w<760&&h>w,short=h<510;
  let left=portrait?6:w<930||h<=615?64:clamp(w*.124,153,207)+18;
  let right=portrait?6:w<930?49:65;
  let top=portrait?(guide?122:orders?183:139):short?43:57;
  let bottom=portrait?186:short?61:clamp(h*.115,79,135);
  if(compact){left=right=8;bottom=short?40:55;top=short?42:52}
  if(draft&&!guide&&!compact){
    if(portrait){
      top=183;bottom=Math.min(h*.32+14,230);
    }else{
      right=Math.max(232,Math.min(w*.37+18,365));
      bottom=16;
    }
  }
  if(guide){
    if(portrait)bottom=Math.min(h*.49,310);
    else {left=66;right=Math.min(w*.35+8,330)}
  } else if(orders) {
    if(portrait)bottom=Math.min(h*.52,302);
    else if(!short)right=Math.min(w*.31,308);
    else right=Math.min(w*.4,270);
  }
  return {left,top,width:Math.max(120,w-left-right),height:Math.max(102,h-top-bottom)};
}
export function centroid(points) {
  const [a,b]=points;
  return b?{x:(a.x+b.x)/2,y:(a.y+b.y)/2,span:Math.max(8,Math.hypot(a.x-b.x,a.y-b.y))}:{...a,span:0};
}
