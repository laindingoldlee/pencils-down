import makeClient from 'practice/client.js';
export function start(licenses){
 let g,client,state,ctl,timer,actions,loading=true,timeout,storage='dewan.riverwatch.save1';
 const main=document.getElementById('main');
 const {companions}=globalThis.LanternCast;
 const roster=['You','Mira','Sol','Fenn'].map((name,i)=>({pid:'p'+i,name,avatar:globalThis.LanternCast.ids[i],bot:i>0,connected:true}));
 let size=3,opts={variant:'base',photo:true,difficulty:'normal'},historyHandler=()=>{};
 const ctx={onlineIds:()=>roster.slice(0,size).map(p=>p.pid),isHost:id=>id==='p0',broadcast:refresh};
 function toast(text){const el=document.getElementById('notice');el.hidden=false;el.textContent=text;clearTimeout(timeout);timeout=setTimeout(()=>el.hidden=true,2800)}
 function save(){
  if(loading)return;
  const {history,ctx,...data}=g;
  try{localStorage.setItem(storage,JSON.stringify({data,roster,frames:[...history].slice(-100)}))}catch{}
 }
 function refresh(){
  clearTimeout(timer);save();
  state={you:'p0',players:roster.slice(0,size),game:structuredClone(E.view(g,'p0'))};
  client.render(main,state);
  if(!loading&&g.turn>0&&!client.paused?.()){
    const planned=E.bot(g,g.players[g.turn].pid);
    if(planned)timer=setTimeout(()=>{if(!client.paused?.())E.pick(g,g.players[g.turn].pid,planned.move)},planned.delay+480);
  }
 }
 function read(){try{const r=JSON.parse(localStorage.getItem(storage));return r?.data?.version===1&&r.data.phase!=='final'?r:null}catch{return null}}
 function boot(setup,restore){
  clearTimeout(timer);client?.stop();ctl?.abort();ctl=new AbortController();loading=setup;
  if(restore){g={...restore.data,ctx,history:new Map(restore.frames)};roster.splice(0,4,...restore.roster);size=g.n;opts=g.opts}
  else g=E.start(ctx,opts);
  actions={};
  const api={offline:true,catalog:{dewan:profile},get st(){return state},signal:ctl.signal,
   player:id=>roster.find(p=>p.pid===id),nameOf:id=>roster.find(p=>p.pid===id)?.name||'Guest',
   toast,isHost:()=>true,esc:s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;'),
   on:(k,f)=>actions[k]=f,listen:(el,e,f)=>el.addEventListener(e,f,{signal:ctl.signal}),
   subscribe(name,fn){if(name==='dewan:frame')historyHandler=fn;return ()=>{}},
   send(name,id,rev){if(name==='dewan:history')historyHandler(E.replay(g,'p0',rev))},
   async emit(k,m){
    if(k==='pick')return E.pick(g,'p0',m);
    if(k==='toRoom'||k==='again'){boot(true);return {ok:true}}
   },
   get setup(){return loading},hasSave:()=>!!read(),resume:()=>boot(false,read()),
   begin(n,variant,avatar,photo,difficulty){
    if(loading&&size===n&&opts.variant===variant&&opts.photo===photo&&roster[0].avatar===avatar&&opts.difficulty===difficulty){
     loading=false;refresh();return
    }
    size=n;opts={variant,photo,difficulty};roster[0].avatar=avatar;
    companions(avatar,3).forEach((id,i)=>{roster[i+1].avatar=id;});
    boot(false);
   },refresh,licenses
  };
  client=makeClient(api);refresh();
 }
 boot(true);
}
