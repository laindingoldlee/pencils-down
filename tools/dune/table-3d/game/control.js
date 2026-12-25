
const pointers=new Map()
let drag,pinch
function viewHome(top=false){Object.assign(cam,{x:0,z:top?0:3,tilt:top?0:.43,yaw:0,zoom:top?.96:1});invalidate(false)}
function zoom(s,x=world.w/2,y=world.h/2){
 let a=ground(x,y);cam.zoom=clamp(cam.zoom*s,.7,5.4);camera();let b=ground(x,y)
 cam.x=clamp(cam.x+a[0]-b[0],-BW/2-13,BW/2+13);cam.z=clamp(cam.z+a[2]-b[2],-56,56);invalidate(false)
}
function clearHot(){if(hot){hot=null;invalidate()}$('#tip').hidden=true}
function dist(){let [a,b]=[...pointers.values()];return Math.hypot(a[0]-b[0],a[1]-b[1])}
cv.oncontextmenu=e=>e.preventDefault()
cv.onpointerdown=e=>{
 let {clientX:x,clientY:y}=e
 cv.setPointerCapture(e.pointerId);pointers.set(e.pointerId,[x,y]);clearHot()
 if(pointers.size>1){pinch=dist();drag=null;return}
 drag={x,y,pan:e.button===2||e.shiftKey,moved:false};cv.style.cursor='grabbing'
}
cv.onpointermove=e=>{
 let {clientX:x,clientY:y}=e
 if(pointers.has(e.pointerId))pointers.set(e.pointerId,[x,y])
 if(pointers.size===2){let d=dist();zoom(d/Math.max(pinch,1),x,y);pinch=d;return}
 if(!drag){
  let a=pick(x,y)
  if(!a){clearHot();cv.style.cursor='grab';return}
  cv.style.cursor='pointer'
  if(!hot||a.kind!==hot.kind||a.id!==hot.id){hot=a;invalidate()}
  let tip=$('#tip');tip.hidden=false;tip.textContent=a.name;tip.style.left=clamp(x+12,3,innerWidth-tip.offsetWidth-10)+'px';tip.style.top=Math.min(innerHeight-52,y+18)+'px';return
 }
 let dx=x-drag.x,dy=y-drag.y
 if(!drag.moved&&Math.abs(dx)+Math.abs(dy)<4)return
 drag.moved=true
 if(drag.pan||cam.zoom>1.7&&!e.altKey){let a=ground(drag.x,drag.y),b=ground(x,y);cam.x=clamp(cam.x+a[0]-b[0],-BW/2-13,BW/2+13);cam.z=clamp(cam.z+a[2]-b[2],-55,55)}
 else{cam.yaw-=dx*.006;cam.tilt=clamp(cam.tilt+dy*.004,0,1.29)}
 drag.x=x;drag.y=y;invalidate(false)
}
cv.onpointerleave=clearHot
cv.onpointerup=e=>{pointers.delete(e.pointerId);cv.style.cursor='grab';if(drag&&!drag.moved&&!drag.pan)interact(pick(e.clientX,e.clientY));drag=null}
cv.onpointercancel=e=>{pointers.delete(e.pointerId);drag=null}
cv.addEventListener('wheel',e=>{e.preventDefault();clearHot();zoom(Math.exp(-e.deltaY*.001),e.clientX,e.clientY)},{passive:false})
window.onresize=()=>invalidate(false)
window.onkeydown=e=>{if(modal.open)return;if(e.key==='Home')viewHome();if(e.key==='Escape'){selected=-1;refresh()}if((e.metaKey||e.ctrlKey)&&e.key==='z'){e.preventDefault();undo()}if(e.key==='+'||e.key==='=')zoom(1.2);if(e.key==='-')zoom(.83)}
$('#brand').src=ICONS['victory-point']
try{const stored=JSON.parse(localStorage.getItem('arrakis-preview-2'));if(stored&&BOARD_KEYS.includes(stored.savedKey)){savedKey=stored.savedKey;matchCache=stored.matchCache}}catch{}
activate(savedKey)

