// Keep only individual display preferences. Never persist voice permissions,
// another player's choices or a live table position.
export function preferences(quiet){
 const keys=['reduced','sound','low','zh'];
 const settings={reduced:false,sound:true,low:false,zh:false,mute:false};
 const prefix='dewan.riverwatch.view.';
 for(const key of keys){
  try{
   const value=localStorage.getItem(prefix+key);
   if(value==='1'||value==='0')settings[key]=value==='1';
  }catch{/* Private browsing can deny storage. */}
 }
 settings.reduced||=quiet;
 function change(key,value=!settings[key]){
  if(!keys.includes(key))return;
  settings[key]=value;
  try{localStorage.setItem(prefix+key,value?'1':'0')}catch{}
 }
 return {settings,change};
}

// A gesture may end with a tap OR a camera change. Losing one of two contacts
// never arms a tap on the remaining finger, even after capture is cancelled.
export function gestureInput(canvas,{start,tap,hover,drag,turn,zoom,looking}){
 const points=new Map();
 let pin,turned=false;
 const point=e=>({x:e.clientX,y:e.clientY});
 const center=(a,b)=>({x:(a.x+b.x)/2,y:(a.y+b.y)/2});
 const dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
 function coordinate({x,y}){
  const r=canvas.getBoundingClientRect();
  return {x:2*(x-r.left)/r.width-1,y:1-2*(y-r.top)/r.height};
 }
 function sample(){
  const [a,b]=points.values();
  return b?{p:center(a,b),gap:Math.max(12,dist(a,b))}:{p:a,gap:0};
 }
 function reset(){
  points.clear();pin=null;
  canvas.style.cursor=looking()?'move':'grab';
 }
 canvas.onpointerdown=e=>{
  if(points.size>=2||e.button<0||e.button>2)return;
  start();hover(null);
  points.set(e.pointerId,point(e));
  const multi=points.size>1;
  turned=!multi&&(e.shiftKey||e.button===2||e.button===1||looking());
  pin={...sample(),moved:multi||e.button!==0||e.shiftKey,slop:e.pointerType==='touch'?8:5};
  canvas.setPointerCapture(e.pointerId);
  canvas.style.cursor='grabbing';
 };
 canvas.onpointermove=e=>{
  if(!points.has(e.pointerId)){
   if(!points.size&&e.pointerType!=='touch')canvas.style.cursor=hover(e)?'pointer':looking()?'move':'grab';
   return;
  }
  points.set(e.pointerId,point(e));
  const next=sample();
  if(!pin.moved&&dist(pin.p,next.p)<pin.slop)return;
  if(turned||looking()&&!pin.gap)turn((next.p.x-pin.p.x)*.005,(next.p.y-pin.p.y)*.005);
  else drag(coordinate(pin.p),coordinate(next.p),pin.gap?next.gap/pin.gap:1);
  pin={...next,moved:true,slop:0};
 };
 function end(e,cancel){
  if(!points.has(e.pointerId))return;
  const click=!cancel&&!pin.moved&&dist(pin.p,point(e))<=pin.slop;
  points.delete(e.pointerId);
  if(points.size){
   pin={...sample(),moved:true,slop:0};turned=looking();
  }else reset();
  if(click)tap(e);
 }
 canvas.onpointerup=e=>end(e,false);
 canvas.onpointercancel=canvas.onlostpointercapture=e=>end(e,true);
 canvas.onpointerleave=()=>hover(null);
 canvas.oncontextmenu=e=>e.preventDefault();
 canvas.onwheel=e=>{
  e.preventDefault();
  const unit=e.deltaMode===1?16:e.deltaMode===2?canvas.clientHeight:1;
  const dy=Math.max(-240,Math.min(240,e.deltaY*unit));
  hover(null);zoom(Math.exp(-dy*(e.ctrlKey ? .009 : .0016)),coordinate(point(e)));
 };
 return {reset,dispose(){
  reset();
  for(const name of ['pointerdown','pointermove','pointerup','pointercancel','lostpointercapture','pointerleave','wheel','contextmenu'])canvas['on'+name]=null;
 }};
}

export function hotkeys(api,active,command){
 api.listen(window,'keydown',e=>{
  const context=active();
  if(!context||e.defaultPrevented||e.isComposing||e.ctrlKey||e.altKey||e.metaKey)return;
  if(e.target.closest?.('input,select,textarea,[contenteditable],[role=textbox],dialog[open],[role=dialog]'))return;
  if(context.table&&e.target?.nodeType===1&&e.target!==document.body&&!context.table.contains(e.target))return;
  const key=e.key.toLowerCase(),pan={arrowup:'up',arrowdown:'down',arrowleft:'left',arrowright:'right'}[key];
  if(context.hand&&(pan==='left'||pan==='right')){
   e.preventDefault();command('leaf '+(pan==='left'?-1:1));return;
  }
  if(key===' '&&e.target.closest?.('button,summary,a'))return;
  if(pan&&e.target.closest?.('aside,header,button,a,summary'))return;
  if(e.repeat&&!pan&&!['+','=','-'].includes(key))return;
  const act=pan?'pan '+pan:{
   1:'cam seat',2:'cam map',3:'cam board',4:'cam survey',5:'cam look',
   ' ':context.map?'cam seat':'cam map','+':'in','=':'in','-':'out',0:'reset',home:'reset',
   '[':'cycle -1',']':'cycle 1',m:'sound',r:'motion',w:'wave',t:'learn',h:'hand','?':'help',
   escape:context.back
  }[key];
  if(act){e.preventDefault();command(act)}
 });
}
