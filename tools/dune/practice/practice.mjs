import game from 'practice/client.js';
import rules from 'practice/rules';

const {ids:cast,names,titles,companions}=globalThis.LanternCast;
const esc=value=>String(value??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;').replaceAll("'",'&#39;');
const main=document.getElementById('main'), notice=document.getElementById('notice');
const self='local-player';
const st={you:self,code:'PRACTICE',hostPid:self,game:null,settings:{dune:rules.defaults()},players:[]};
const player=id=>st.players.find(p=>p.pid===id);
let active,client,controller,clock,toastTimer,preview,credits;
let avatar='fox',count=3;
const actions=new Map(),subscribers=new Map();
function toast(text){
  clearTimeout(toastTimer);notice.textContent=text;notice.hidden=false;
  toastTimer=setTimeout(()=>notice.hidden=true,3600);
}
function render(){if(client && st.game)client.render(main,st);}
function subscribe(event,fn){
  if(!subscribers.has(event))subscribers.set(event,new Set());
  const set=subscribers.get(event);set.add(fn);return ()=>set.delete(fn);
}
function send(name,match,rev){
  if(name!=='dune:history'||!active||active.match!==match)return;
  const frame=rules.replay(active,self,rev);
  if(frame)for(const handler of subscribers.get('dune:frame')||[])handler(frame);
}
function stop(){
  clearTimeout(clock);
  preview?.abort();preview=null;
  client?.stop();client=null;
  controller?.abort();controller=null;
  if(active)rules.stop(active);
  st.game=active=null;
  actions.clear();subscribers.clear();notice.hidden=true;
}
async function emit(name,payload){
  if(name==='toRoom'){setup();return {ok:true};}
  if(name==='again'){play();return {ok:true};}
  if(name==='pick'&&active)return rules.pick(active,self,payload);
  return {ok:false};
}
function play(){
  stop();
  controller=new AbortController();
  const {signal}=controller;
  const other=companions(avatar,count-1);
  st.players=Array.from({length:count},(_,i)=>{
    const model=i?other[i-1]||avatar:avatar;
    return {pid:i?'pilot-'+i:self,avatar:model,bot:!!i,connected:true,
      name:names[model]+(i?' · AI':''),color:i};
  });
  const api={practice:true,esc,st,S:{connected:true,lowMotion:false},player,signal,emit,send,subscribe,toast,render,
    isHost:()=>true,nameOf:id=>player(id)?.name||'',
    avatar:(id,size)=>'<img alt="" width="'+size+'" src="'+practiceAsset(player(id).avatar+'.webp')+'">',
    on:(id,fn)=>actions.set(id,fn),
    listen:(target,event,fn,options={})=>target.addEventListener(event,fn,{...options,signal}),
    keepFocus:(root,fn)=>{const focus=root.contains(document.activeElement)&&document.activeElement.dataset;fn();
      if(focus?.act)Array.from(root.querySelectorAll('[data-act]')).find(el=>el.dataset.act===focus.act&&el.dataset.k===focus.k)?.focus({preventScroll:true});}
  };
  client=game(api);
  const ids=()=>st.players.map(p=>p.pid);
  function broadcast(){
    if(signal.aborted)return;
    // The presentation receives the same private seat projection as an online player.
    st.game=structuredClone(rules.view(active,self));render();
    clearTimeout(clock);
    if(!active.turn||active.turn===self)return;
    const {match,turn,rev}=active;
    clock=setTimeout(()=>{
      if(signal.aborted||active.match!==match||active.rev!==rev||active.turn!==turn)return;
      const action=rules.bot(active,turn);
      if(!action || !rules.pick(active,turn,action.move).ok)toast('No legal bot move. Return to setup to start a new match.');
    },rev===0?1700:active.phase==='draft'?970:660);
  }
  active=rules.start({onlineIds:ids,playerIds:ids,isHost:id=>id===self,broadcast},st.settings.dune);
  broadcast();
}

// Preview just the selected character on the actual set. No private game is
// started until the player presses Start. Abort also covers a fast double click.
async function portrait(element,signal){
  let renderer,crew,room,watch;
  const close=()=>{watch?.disconnect();crew?.dispose();room?.dispose();renderer?.dispose();};
  try{
    const [T,{GLTFLoader},{createChamber},{createCrew}]=await Promise.all([
      import('three'),import('gltf-loader'),import('practice/chamber.mjs'),import('practice/crew.mjs')
    ]);
    if(signal.aborted)return;
    const scene=new T.Scene(), camera=new T.PerspectiveCamera(43,1,.3,2400);
    renderer=new T.WebGPURenderer({forceWebGL:true,antialias:true});await renderer.init();
    if(signal.aborted)return close();
    const g={match:'setup',players:[{pid:self,seat:1}]};
    const api={signal,player:()=>({connected:true,avatar})};
    [room,crew]=await Promise.all([createChamber(T,GLTFLoader,scene,renderer,'low'),
      createCrew({THREE:T,GLTFLoader,scene,api,seats:[{x:0,z:-92,yaw:Math.PI}],g,pid:self,camera})]);
    if(signal.aborted)return close();
    signal.addEventListener('abort',close,{once:true});
    element.append(renderer.domElement);
    function draw(){
      if(signal.aborted)return;
      const w=element.clientWidth,h=element.clientHeight;
      if(!w||!h)return;
      camera.aspect=w/h;
      const narrow=innerWidth<=535;
      camera.position.set(4,36,Math.max(narrow?52:49,92/camera.aspect-108));
      camera.lookAt(0,narrow?22.5:27.4,-102);camera.updateProjectionMatrix();
      renderer.setPixelRatio(Math.min(devicePixelRatio,1.35));renderer.setSize(w,h,false);
      crew.sync(g);crew.update(1,0,true,true);renderer.render(scene,camera);
      element.classList.add('ready');
    }
    async function showGuest(){
      const requested=avatar;
      await crew.prepare(requested);
      if(requested===avatar&&!signal.aborted)draw();
    }
    watch=new ResizeObserver(draw);watch.observe(element);
    element.addEventListener('avatar',showGuest,{signal});
    await showGuest();
  }catch(error){close();console.warn('Using the portrait view.',error);}
}

function setup(){
  stop();preview=new AbortController();
  const {signal}=preview;
  const opts=st.settings.dune;
  main.innerHTML=`<section class="practice">
    <div class="cover">
      <div id="scene" aria-hidden="true"></div>
      <header><div class="wordmark">DUNE</div><div class="sub">IMPERIUM</div></header>
      <div class="hero-foot"><span>Choose your character</span>
      <div class="portraits">${cast.map(id=>'<button type="button" data-model="'+id+'" title="'+names[id]+' · '+titles[id]+'" aria-pressed="'+(id===avatar)+'"><img alt="" src="'+practiceAsset(id+'.webp')+'">'+names[id]+'</button>').join('')}</div></div>
    </div>
    <form class="choices">
      <div class="eyebrow">OFFLINE &nbsp; / &nbsp; PRACTICE</div>
      <h1>Set the table</h1>
      <label class="field">Opponents<select name="count"><option value="1">1 bot</option><option value="2">2 bots</option><option value="3">3 bots</option></select></label>
      <fieldset><legend>Expansions</legend><label><input type="checkbox" name="ix"> Rise of Ix</label><label><input type="checkbox" name="imm"> Immortality</label></fieldset>
      <label class="field">Scoring<select name="variant"></select></label>
      <label class="field">Leaders<select name="draft"><option value="dice">Dice draft</option><option value="reverse">Reverse draft</option><option value="random">Random</option></select></label>
      <label class="field">Bot strategy<select name="style"><option value="balanced">Balanced</option><option value="combat">Military</option><option value="economic">Economic</option></select></label>
      <label class="field">Difficulty<select name="difficulty"><option value="easy">Easy</option><option value="normal">Normal</option><option value="hard">Hard</option></select></label>
      <p id="tip"></p>
      <button type="submit" class="begin">Start practice <span>→</span></button>
      <small>Use Controls for rules and views. Closing this file ends the match.</small>
      <button type="button" id="about">Credits &amp; licenses</button>
    </form>
    <dialog id="credits"><form method="dialog"><button>Close</button></form><h2>Credits &amp; licenses</h2><pre></pre></dialog>
  </section>`;
  const form=main.querySelector('.choices'),fields=form.elements;
  const scene=main.querySelector('#scene');
  const about=main.querySelector('#credits');
  main.querySelector('#about').onclick=()=>{about.querySelector('pre').textContent=credits;about.showModal();};
  for(const button of main.querySelectorAll('[data-model]'))button.onclick=()=>{
    avatar=button.dataset.model;
    for(const b of main.querySelectorAll('[data-model]'))b.setAttribute('aria-pressed',String(b===button));
    scene.dispatchEvent(new Event('avatar'));
  };
  fields.count.value=count-1;
  for(const k of ['ix','imm'])fields[k].checked=opts[k];
  for(const k of ['draft','style','difficulty'])fields[k].value=opts[k];
  function refresh(){
    count=Number(fields.count.value)+1;
    const o=st.settings.dune=rules.cleanSettings({
      ix:fields.ix.checked,imm:fields.imm.checked,draft:fields.draft.value,style:fields.style.value,
      difficulty:fields.difficulty.value,variant:fields.variant.value||opts.variant},st.settings.dune);
    fields.variant.innerHTML='<option value="standard">Standard · 10 VP</option>'+
      (o.ix?'<option value="epic">Epic · 12 VP</option>':'')+(o.imm?'<option value="eleven">Go to 11</option>':'');
    fields.variant.value=o.variant;
    main.querySelector('#tip').textContent=(o.draft==='dice'?'Roll for priority. Pick a seat or leader, then take the other in reverse order.':
      o.draft==='reverse'?'Seats are random. The last seat chooses a leader first.':'Seats and leaders are assigned at random.')+
      (count===2?' House Hagal joins as a non-scoring rival.':'');
  }
  form.onchange=refresh;form.onsubmit=e=>{e.preventDefault();refresh();play();};
  refresh();portrait(scene,signal);
}
export function start(licenses){
  credits=licenses;
  main.addEventListener('click',event=>{
    const button=event.target.closest('[data-act]');
    if(button&&!button.disabled)actions.get(button.dataset.act)?.(button,button.dataset.k,event);
  });
  setup();
}
