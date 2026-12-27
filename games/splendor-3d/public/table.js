/* The regular game re-renders on each update. Keep one camera, audio graph and
   GPU context per match, independent of DOM updates and turn changes. */
import createVoice from './voice.js';
import createScene from './scene.js';
import { tableHighlights } from './highlights.mjs';
import { home, navigate, tableCamera, bindManipulation } from './controls.mjs';
let live;
const clamp=(x,min,max)=>Math.max(min,Math.min(max,x));
function session(st,api){
 const state={match:st.game.match, rev:st.game.rev};
 const canvas=document.createElement('canvas');
 canvas.className='lb-world';canvas.setAttribute('aria-hidden','true');
 const view=document.createElement('div');
 view.className='lb-window';
 view.append(canvas);
 const stop=new AbortController(), signal=stop.signal;
 const on=(target,key,fn)=>target.addEventListener(key,fn,{signal});
 const motion=matchMedia('(prefers-reduced-motion: reduce)');
 const voice=createVoice(api,st.game.match,signal);
 let table, lens, hint, stage, rotation, active=false, drag, focus=0, pitch=0, yaw=0, scene, dead=false;
 let prev=0,frame,slot=-1,moved=-900,w=0,h=0,speakers={},time=0;
 let faces=[],occupied=[],compact=innerWidth/innerHeight<1.22;
 const avatarOf=(s,pid)=>s.players.find(p=>p.pid===pid)?.avatar;
 let detail='Auto', scale=1, slow=0;
 let offset=home(), adjusting=0, wasFlat, rail;
 const reduced=()=>motion.matches||api.S?.lowMotion;
 const canMove=()=>!active&&table?.classList.contains('lb-solid')&&!table.querySelector('dialog[open]');
 function updateOffset(next){
   offset=next;adjusting=performance.now()+220;
   if(!rail)return;
   rail.querySelector('[data-zoom=out]').disabled=offset.zoom<=.69;
   rail.querySelector('[data-zoom=in]').disabled=offset.zoom>=3.75;
   rail.querySelector('output').textContent=Math.round(offset.zoom*100)+'%';
 }
 function shift(from,to,factor){
   if(canMove())updateOffset(navigate(w,h,focus,offset,from,to,factor));
 }
 function control(cmd){
   if(!canMove())return;
   if(cmd==='fit')return updateOffset(home());
   const middle={x:w*.5,y:h*.5};
   const [x,y]=({ArrowLeft:[-1,0],ArrowUp:[0,-1],ArrowRight:[1,0],ArrowDown:[0,1]})[cmd]||[0,0];
   shift({x:middle.x+x*w*.12,y:middle.y+y*h*.12},middle,cmd==='in'?1.23:cmd==='out'?1/1.23:1);
 }
 try{detail=localStorage.getItem('lantern.detail')||'Auto';}catch{}
 function fail(err){
  if(dead)return;
  table?.classList.remove('lb-solid');
  view.classList.add('lb-no-gpu');
  if(active)toggle();
  if(lens)showLook();
  console.warn('Lantern Bay reduced view',err.message);
 }
 try{
   const guests=st.game.players.filter(p=>p.pid!==st.you).slice(0,3);
   scene=createScene(canvas,guests.map(p=>avatarOf(st,p.pid)));
   scene.loaded.then(()=>{if(!dead)view.classList.add('lb-ready')}).catch(fail);
 }catch(e){fail(e)}
 function adjust(){
  w=window.innerWidth;h=window.innerHeight;
  canvas.style.height=h+'px';
  const seated=tableCamera(w,h,0,home());
  const drop=Math.max(0,.705+seated.pitch)*h;
  table?.style.setProperty('--lb-seat-drop',drop+'px');
 }
 function showLook(){
  table.classList.toggle('lb-looking',active);
  lens.textContent=active?'Back to table':'Look';
  lens.setAttribute('aria-pressed',String(active));
  hint.hidden=!active;
  if(view.classList.contains('lb-no-gpu')){lens.disabled=true;lens.textContent='2D view';table.querySelector('.lb-detail').hidden=true;}
  adjust();
 }
 function toggle(){
  if(!active&&view.classList.contains('lb-no-gpu'))return;
  active=!active;drag=null;pitch=0;yaw=0;
  showLook();
 }
 function move(dx,dy){
  yaw=(yaw+dx)%(2*Math.PI);
  pitch=clamp(pitch+dy,-1.046,2.015);
  adjust();
 }
 on(canvas,'webglcontextlost',()=>fail(new Error('Graphics context lost')));
 on(window,'resize',()=>{
   const mode=innerWidth/innerHeight<1.22;
   if(compact!==mode&&table){compact=mode;updateOffset(home());api.render();}
   if(table)adjust();
 });
 on(window,'keydown',e=>{
  if(e.defaultPrevented||e.ctrlKey||e.metaKey||e.altKey||e.isComposing||!table?.isConnected||
    document.querySelector('dialog[open]')||e.target.closest?.('input,textarea,select,[contenteditable],[role=textbox],.lb-call'))return;
  if(e.target!==document.body&&!table.contains(e.target))return;
  if(e.code==='KeyL'&&!e.repeat)toggle();
  else if(active&&e.code==='Escape')toggle();
  else if(active&&/^Arrow/.test(e.key))move(e.key==='ArrowLeft'?-.095:e.key==='ArrowRight'?.095:0,e.key==='ArrowUp'?.09:e.key==='ArrowDown'?-.09:0);
  else if(!active&&e.code==='Space'&&!e.repeat&&!e.target.closest('button,a,summary'))table.querySelector('.sj-view').click();
  else if(canMove()&&['+','=','-','0','Home'].includes(e.key))control(({'+':'in','=':'in','-':'out'})[e.key]||'fit');
  else if(canMove()&&/^Arrow/.test(e.key)&&!e.target.closest('button,summary,a'))control(e.key);
  else return;
  e.preventDefault();
 });
 function paint(now){
  if(dead)return;
  frame=requestAnimationFrame(paint);
  if(!table||document.hidden)return;
  const flat=table.classList.contains('sj-flat')&&!active;
  if(wasFlat==null)focus=Number(flat);
  else if(!active&&flat!==wasFlat)updateOffset(home());
  if(!active)wasFlat=flat;
  const still=reduced();
  const fps=active||now<adjusting||Math.abs(focus-Number(flat))>.002?60:still?8:30;
  if(now-prev<1000/fps-1)return;
  const dt=Math.min(.15,(now-prev)*.001);
  if(detail==='Auto'&&prev&&now-prev>78&&++slow>=8){scale=Math.max(.65,scale-.13);slow=0;}
  prev=now;
  if(!still)time+=dt;
  focus=still||Math.abs(focus-Number(flat))<.002?Number(flat):focus+(Number(flat)-focus)*(1-Math.exp(-dt*9.3));
  const direction=yaw;
  voice.orient(direction,speakers);
  const moves=[0,0,0],talk=[false,false,false];
  if(slot>=0&&now-moved<810&&!still)moves[slot]=Math.sin((now-moved)/810*Math.PI);
  for(const [pid,i] of Object.entries(speakers))talk[i]=voice.speaking(pid);
  for(const el of table.querySelectorAll('.sj-player'))el.classList.toggle('lb-speaking',voice.speaking(el.dataset.seat));
  const shadow=detail==='Ultra'?2048:detail==='High'||(detail==='Auto'&&scale>.85&&w>=900)?1024:0;
  const ratio=detail==='Ultra'?Math.min(Math.max(1.65,devicePixelRatio),2.25,Math.sqrt(8350000/Math.max(1,w*h))):detail==='High'?Math.min(2,devicePixelRatio):detail==='Low'?.65:Math.min(devicePixelRatio,1.3,Math.sqrt(2700000/Math.max(1,w*h)))*scale;
  if(view.classList.contains('lb-no-gpu'))return;
  // The seated camera and overhead view share one continuous optical axis.
  const lensState=active?{w,h,pitch:-.635+pitch,eye:[0,88,106],fov:1.86*clamp(w/(h*1.36),.66,1)}:
    tableCamera(w,h,focus,offset);
  const cam={...lensState,ratio,looking:active,yaw,move:moves,talk,occupied,faces,shadow,still};
  const drawn=scene?.paint(time,cam);
  if(detail==='Auto'&&drawn===false&&++slow>=8){
    scale=Math.max(.65,scale-.13);slow=0;
  }
 }
 frame=requestAnimationFrame(paint);
 function attach(el,s,visuals){
  table=el;
  const g=s.game,me=g.players.findIndex(x=>x.pid===s.you);
  const others=me<0?g.players.slice(0,3):g.players.slice(me+1).concat(g.players.slice(0,me));
  const places=[[1],[0,2],[0,1,2]][others.length-1]||[];
  occupied=[0,1,2].map(i=>places.includes(i));
  faces=Array(3).fill(null);
  others.forEach((q,i)=>{
    faces[places[i]]=avatarOf(s,q.pid);
  });
  speakers=Object.fromEntries(others.map((q,i)=>[q.pid,places[i]]));
  state.newMove=state.rev!==g.rev;
  if(state.newMove){slot=speakers[g.history[0]?.pid]??-1;moved=performance.now();state.rev=g.rev;}
  if(g.phase==='final'||table.querySelector('dialog[open]')||SplendorRules.marketReservation(g.history[0])&&state.newMove)active=false;
  if(!active){pitch=0;yaw=0;}
  table.prepend(view);
  stage=el.querySelector('.sj-stage');
  rotation=document.createElement('div');rotation.className='lb-projection';
  stage.before(rotation);
  const mount=document.createElement('div');mount.className='lb-surface';
  mount.append(stage);rotation.append(mount);
  if(!view.classList.contains('lb-no-gpu')){
    table.classList.toggle('lb-tall',compact);
    scene?.attach(table,s,{...visuals,compact,places:speakers,reduced:reduced(),fail});
  }
  if(me>=0&&g.turn===me&&g.phase==='play'&&!visuals.selection.length){
    const key=document.createElement('div');
    const full=g.players[me].hand.length>=3;
    key.className='lb-key';
    key.setAttribute('role','group');
    key.setAttribute('aria-label','Table highlights');
    key.innerHTML='<span title="A gold star marks a card you can buy"><i aria-hidden="true">✦</i>Buy</span>'+
      (full?'<span class="lb-full">Reserve full</span>':'<span class="lb-ribbon">Reserve</span>')+
      (g.mods.cities?'':'<span class="lb-noble-key" title="A check marks each noble requirement you meet"><i aria-hidden="true">✓</i>Noble<em> progress</em></span>');
    table.querySelector('.sj-dock .sj-actions').before(key);
  }
  for(const node of table.querySelectorAll('.sj-party .sj-player')){
    const id=node.dataset.seat;
    node.classList.add(id===s.you?'lb-me':'lb-pos'+(speakers[id]??3));
  }
  const menu=table.querySelector('.sj-menu');
  lens=document.createElement('button');lens.type='button';lens.className='sj-btn lb-look';
  lens.title='Look around from your seat (L)';lens.onclick=toggle;
  menu.prepend(lens);
  const quality=document.createElement('button');quality.className='sj-btn lb-detail';quality.type='button';
  quality.title='Graphics quality · Auto, High, Ultra, Low';quality.textContent=detail;
  quality.onclick=()=>{slow=0;detail=({Auto:'High',High:'Ultra',Ultra:'Low',Low:'Auto'})[detail]||'Auto';scale=1;quality.textContent=detail;try{localStorage.setItem('lantern.detail',detail)}catch{}};
  menu.querySelector('.sj-options').prepend(quality);
  const qualityTitle=()=>{quality.textContent='Graphics · '+detail;};
  qualityTitle();
  quality.addEventListener('click',qualityTitle);
  if(me>=0)voice.mount(menu,s,speakers);
  hint=document.createElement('div');hint.className='lb-hint';hint.textContent='Drag or use the arrow keys to look around  ·  L or Esc to return';
  table.append(hint);
  for(const q of others){
    const i=speakers[q.pid],name=document.createElement('span');
    name.className='lb-label lb-slot'+i+(g.players[g.turn]?.pid===q.pid?' lb-turn':'');
    name.textContent=api.nameOf(q.pid);
    name.dataset.pid=q.pid;table.append(name);
  }
  rotation.onpointerdown=e=>{if(!active)return;drag=[e.clientX,e.clientY];rotation.setPointerCapture(e.pointerId);};
  rotation.onpointermove=e=>{
   if(!active||!drag)return;
   move((drag[0]-e.clientX)*1.16/h,(e.clientY-drag[1])*1.16/h);
   drag=[e.clientX,e.clientY];
  };
  rotation.onlostpointercapture=()=>{drag=null;};
  bindManipulation(rotation,{available:canMove,shift,fit:()=>control('fit')});
  rail=document.createElement('div');
  rail.className='lb-zoom';
  rail.setAttribute('role','group');
  rail.setAttribute('aria-label','Table zoom');
  rail.innerHTML='<button type="button" data-zoom="out" aria-label="Zoom out" title="Zoom out (−)">−</button>'+
    '<button type="button" data-zoom="fit" aria-label="Fit table" title="Recenter the table (0)">Fit <output></output></button>'+
    '<button type="button" data-zoom="in" aria-label="Zoom in" title="Zoom in (+)">+</button>';
  rail.onclick=e=>{const b=e.target.closest('button');if(b)control(b.dataset.zoom);};
  table.append(rail);
  updateOffset(offset);
  showLook();
 }
 return {match:state.match,viewer:st.you,attach,stop(){dead=true;cancelAnimationFrame(frame);voice.stop();stop.abort();scene?.dispose();view.remove();}};
}
export default {
 highlights:tableHighlights,
 mount(el,st,api,visuals){
  if(live?.match!==st.game.match||live.viewer!==st.you){live?.stop();live=session(st,api);}
  live.attach(el,st,visuals);
 },
 stop(){live?.stop();live=null;}
};
