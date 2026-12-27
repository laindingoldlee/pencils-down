const pointers=new Map()
let drag=null
function clearHot(){
 if(hot){hot=null;invalidate()}
 $('#tip').hidden=true
}
function updateViews(){
 document.querySelectorAll('[data-view]').forEach(btn=>{
  btn.setAttribute('aria-pressed',String(btn.dataset.view===cam.mode))
 })
}
function resetGesture(){
 pointers.clear()
 drag=null
 cv.style.cursor='grab'
 clearHot()
}
function viewHome(view='top'){
 resetGesture()
 const mode=order?'combat':view===true?'top':view
 const {x,z,tilt}=framing(mode)
 Object.assign(cam,{x,z,tilt,mode,yaw:0,zoom:1})
 updateViews();camera();invalidate(false)
}
function fitView(){viewHome(cam.mode)}
function centerView(){return [world.w/2+world.dx,world.h/2+world.dy]}
function moveView(from,to,scale=1){
 if(!world.eye)return
 const a=ground(...from)
 cam.zoom=clamp(cam.zoom*scale,.68,5.8)
 camera()
 const b=ground(...to)
 cam.x=clamp(cam.x+a[0]-b[0],-BW/2-25,BW/2+25)
 cam.z=clamp(cam.z+a[2]-b[2],-66,66)
 camera();invalidate(false)
}
function zoom(scale,point=centerView()){
 clearHot();moveView(point,point,scale)
}
function panView(x,y){
 const c=centerView()
 clearHot();moveView([c[0]+x*world.w*.09,c[1]+y*world.h*.09],c)
}
function hoverAt(x,y){
 const a=pick(x,y)
 if(!a||order&&!['combat','garrison'].includes(a.kind)||order&&a.kind==='garrison'&&a.id!==order.index){
  clearHot();cv.style.cursor='grab';return
 }
 cv.style.cursor='pointer'
 const tip=$('#tip')
 if(a.kind!==hot?.kind||a.id!==hot?.id){
  hot=a;invalidate()
  const title=order?(a.kind==='combat'?'Add one troop':'Return one troop'):a.name
  const face=a.card&&CARDS[a.card]
  let note=''
  if(a.kind==='action'){
   const [text,cost]=actions[a.id]
   const fail=issue(a.id,a.id==='sell-melange'?{spice:2}:cost)
   note='<span>'+safe(fail||a.id==='research-station'&&imOn()&&'2 water · Draw 2 cards and advance research.'||text)+'</span>'
  }
  tip.innerHTML=(face?'<img alt="" src="'+face.img+'">':'')+'<b>'+safe(title)+'</b>'+note
  tip.hidden=false
 }
 const width=tip.offsetWidth,height=tip.offsetHeight
 tip.style.left=clamp(x+width+25<innerWidth?x+16:x-width-16,5,innerWidth-width-6)+'px'
 tip.style.top=clamp(y+height+30<innerHeight?y+15:y-height-15,5,innerHeight-height-6)+'px'
}
const coords=e=>[e.clientX,e.clientY]
function sample(){
 const [a,b]=pointers.values()
 return b?{at:[(a[0]+b[0])/2,(a[1]+b[1])/2],gap:Math.max(12,Math.hypot(a[0]-b[0],a[1]-b[1]))}:{at:a,gap:0}
}
cv.oncontextmenu=e=>e.preventDefault()
cv.onpointerdown=e=>{
 if(pointers.size===2||e.button>2||modal.open)return
 cv.focus({preventScroll:true});clearHot();cv.setPointerCapture(e.pointerId)
 pointers.set(e.pointerId,coords(e))
 const orbit=pointers.size===1&&(e.shiftKey||e.button!==0)
 drag={...sample(),orbit,moved:orbit||pointers.size>1,slop:e.pointerType==='touch'?8:5}
 cv.style.cursor='grabbing'
}
cv.onpointermove=e=>{
 const [x,y]=coords(e)
 if(!pointers.has(e.pointerId)){
  if(!drag&&e.pointerType!=='touch')hoverAt(x,y)
  return
 }
 pointers.set(e.pointerId,[x,y])
 const next=sample(),dx=next.at[0]-drag.at[0],dy=next.at[1]-drag.at[1]
 if(!drag.moved&&Math.hypot(dx,dy)<drag.slop)return
 if(drag.orbit){
  cam.yaw-=dx*.006
  cam.tilt=clamp(cam.tilt+dy*.005,0,1.14)
  camera();invalidate(false)
 }else moveView(drag.at,next.at,drag.gap?next.gap/drag.gap:1)
 drag={...next,orbit:drag.orbit,moved:true}
}
function endPointer(e,cancel){
 if(!pointers.has(e.pointerId))return
 const tap=!cancel&&!drag.moved&&Math.hypot(e.clientX-drag.at[0],e.clientY-drag.at[1])<=drag.slop
 pointers.delete(e.pointerId)
 if(pointers.size)drag={...sample(),orbit:false,moved:true}
 else resetGesture()
 if(tap)interact(pick(e.clientX,e.clientY))
}
cv.onpointerleave=clearHot
cv.onpointerup=e=>endPointer(e,false)
cv.onpointercancel=cv.onlostpointercapture=e=>endPointer(e,true)
cv.addEventListener('wheel',e=>{
 e.preventDefault()
 const unit=e.deltaMode===1?16:e.deltaMode===2?cv.clientHeight:1
 zoom(Math.exp(-clamp(e.deltaY*unit,-240,240)*(e.ctrlKey ? .009 : .0017)),coords(e))
},{passive:false})
window.onblur=resetGesture
window.onresize=()=>{resetGesture();invalidate(false)}
window.onkeydown=e=>{
 if(modal.open||e.defaultPrevented||e.isComposing||e.target.closest?.('input,textarea,select,[contenteditable]'))return
 const k=e.key.toLowerCase()
 if(e.ctrlKey||e.metaKey||e.altKey){
  if((e.metaKey||e.ctrlKey)&&k==='z'&&!order){e.preventDefault();undo()}
  return
 }
 const pan={arrowleft:[-1,0],arrowright:[1,0],arrowup:[0,-1],arrowdown:[0,1]}[k]
 if(pan){
  if(!e.target.closest?.('button,aside')){e.preventDefault();panView(...pan)}
  return
 }
 if(k==='-'||k==='+'||k==='='){
  e.preventDefault()
  if(order)stepOrder(k==='-'?-1:1)
  else zoom(k==='-'?1/1.2:1.2)
  return
 }
 if(e.repeat)return
 if(k==='home'||k==='0')fitView()
 else if(k==='escape'){
  if(order)cancelOrder()
  else{selected=-1;refresh()}
 }else if(order)return
 else if(k==='b')viewHome('board')
 else if(k==='f')viewHome()
 else if(k==='s')viewHome('angle')
 else if(k==='h')viewHome('hand')
 else if(k==='m')viewHome('market')
 else if(k==='d')openOrder()
 else if(k==='?')help()
 else return
 e.preventDefault()
}
$('#brand').src=ICONS['victory-point']
try{
 const stored=JSON.parse(localStorage.getItem('arrakis-preview-2'))
 if(stored&&BOARD_KEYS.includes(stored.savedKey)){savedKey=stored.savedKey;matchCache=stored.matchCache}
}catch{}
activate(savedKey)

