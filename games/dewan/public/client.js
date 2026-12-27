import {mount} from './scene.mjs';
import {animate} from 'animejs';
import {stories,names} from './catalog.mjs';
const url=p=>window.practiceAsset?window.practiceAsset(p):p;
const art=k=>url('/games/dewan/art/'+k+'.webp');
const colors=['#48cfbf','#f57e72','#f8bf55','#c9a0fa'];
const variants={base:'Base game',teams:'Team play',volcano:'Volcano',downpour:'Downpour',lake:'Lake Villages'};
const roles={fox:'Fern',owl:'Otis',raccoon:'Pip'};
const mark='<svg width="34" height="34" viewBox="0 0 40 40" fill="none" stroke="currentColor"><circle cx="20" cy="20" r="17"/><circle cx="20" cy="20" r="14" stroke-dasharray="1 3"/><path d="M20 1 23 15 34 7 26 18 39 20 25 23 33 34 22 26 20 39 17 26 6 34 14 22 1 20 14 17 7 6 18 14Z" fill="currentColor"/><circle cx="20" cy="20" r="3.4" fill="#162924"/></svg>';
const B=(act,text,cls='',disabled=false)=>`<button type="button" data-dw="${act}" class="${cls}" ${disabled?'disabled':''}>${text}</button>`;
const image=(k,label='',cls='')=>`<img alt="${label}" class="${cls}" src="${art(k)}">`;
const tileName=id=>stories[id]?.name||'Blind draw';
const cardName=k=>k?names[k[0]]+(k[1]===k[0]?'':' / '+names[k[1]])+(k[2]?' · '+names[k[2]]:''):'';
const spec=k=>Object.entries([...k].reduce((x,key)=>{x[key]=(x[key]||0)+1;return x},{})).map(([a,n])=>n+' '+names[a]).join(' · ');
const label=(k,n)=>`<div class="dw-label">${k}<span>${n??''}</span></div>`;
const group=(items)=>'<div class="dw-group">'+items.join('')+'</div>';
const pic=k=>url('/foyer/'+k+'.webp');
function eventText(h,name){
 const p=name(h.i);
 const str={take:'took two terrain cards',story:'chose '+tileName(h.story),place:'placed a camp'+(h.berry?' and collected a berry':'')+(h.tolls?.length?' · paid '+h.tolls.length+' toll':''),store:'stored a terrain card',event:'placed a marker',pass:'passed',skip:'declined the bonus',fish:'caught '+h.fish+' fish'};
 return p+' '+str[h.kind]+'.'+(h.completed?.length?' Completed '+h.completed.map(tileName).join(', ')+'.':'');
}
export default function create(api){
 const set={sound:true,reduced:matchMedia('(prefers-reduced-motion: reduce)').matches,low:false,mute:false};
 let root,stage,g,live,setup,busy=false,focus=0,mode='seat',page='',pick=null,manual=false,origin=-1,inspect='',dialog='',stopped=false,offline=!!api.offline;
 let config={size:3,avatar:'fox',variant:'base',photo:true,difficulty:'normal'},waiting=false,mutes=new Set(),replay=null;
 const el=s=>root?.querySelector(s),me=()=>g.players[g.me],name=i=>i===g.me?'You':api.esc(api.nameOf(g.players[i]?.pid)||('Seat '+(i+1)));
 const own=()=>!setup&&!g.replay&&g.me>=0&&g.turn===g.me;
 const curr=k=>g.moves.filter(m=>m.kind===k);
 const routes=()=>curr('place').filter(a=>origin<0||a.path[0]===origin);
 const moves=()=>g.moves;
 const settings=st=>{
  const opts=st.settings.dewan;
  const f=(k,opts2)=>'<div class="setting stack"><b>'+({variant:'Scenario',difficulty:'Bots',watch:'Spectators',photo:'Map'})[k]+'</b><div class="dw-options">'+Object.entries(opts2).map(([v,t])=>`<button type="button" data-act="dw-config" data-k="${k} ${v}" aria-pressed="${v===String(opts[k])}" ${api.isHost()?'':'disabled'}>${t}</button>`).join('')+'</div></div>';
  return f('variant',variants)+f('photo',{false:'Shuffle',true:'Photo · 3 seats'})+f('difficulty',{easy:'Easy',normal:'Normal',hard:'Hard'})+f('watch',{false:'Private',true:'Allow watching'});
 };
 api.on('dw-config',(_,v)=>{let [k,x]=v.split(' ');api.emit('settings',{game:'dewan',patch:{[k]:x==='true'?true:x==='false'?false:x}})});
 function view(target,i=Math.max(0,g.me)){
  mode=target;focus=i;stage?.view(mode,i);
  for(const a of root.querySelectorAll('.dw-cameras button'))a.classList.toggle('is',a.dataset.dw==='cam '+mode);
 }
 function nav(){
  const nav=el('.dw-top');if(!nav)return;
  nav.innerHTML=`<div class="dw-title">${mark}<span>DEWAN</span></div>
  <div class="dw-cameras">${Object.entries({seat:'Seat',map:'Map',board:'My board',survey:'Table',look:'Look around'}).map(([a,x])=>B('cam '+a,x,mode===a?'is':'')).join('')}</div>
  <div class="dw-tools">${B('help','Rules')}${B('tools','Controls')}${!setup&&api.isHost()?B('exit',offline?'New game':'Room'):''}</div>`;
 }
 function setupPage(){
  const c=config,change=(field,map)=>group(Object.entries(map).map(([k,v])=>B('set '+field+' '+k,v,String(c[field])===k?'is':'')));
  return `<div class="dw-welcome"><small>RIVERWATCH LODGE</small><h1>Your expedition</h1><p>Chart a route, pitch eight camps and turn your journeys into stories.</p></div>`+
    label('Your character')+'<div class="dw-crew">'+Object.entries(roles).map(([k,v])=>B('set avatar '+k,'<img alt="" src="'+pic(k)+'">'+v,c.avatar===k?'is':'')).join('')+'</div>'+
    label('Players','You + '+(c.size-1)+' bots')+change('size',{2:'2',3:'3',4:'4'})+
    label('Scenario')+change('variant',variants)+
    label('Bot difficulty')+change('difficulty',{easy:'Easy',normal:'Normal',hard:'Hard'})+
    (c.size===3&&!['downpour','volcano'].includes(c.variant)?label('Starting map')+change('photo',{true:'Photo layout',false:'Shuffle'}):'')+
    '<div class="dw-space"></div>'+B('start','Begin expedition  →','primary')+(api.hasSave()?B('resume','Resume saved game','wide'):'')+
    '<p class="dw-fine">Offline practice · Auto-saves on this device.<br>Terrain card quantities are estimates.</p>';
 }
 function storyInfo(id,p){
  const t=stories[id],stats=p?.stats||{};
  const need=[...new Set(t.symbols)].map(a=>[a,t.symbols.split(a).length-1]);
  return `<h2>${t.name}</h2><p>${t.points} points · ${t.fire} fire</p>`+need.map(([a,n])=>`<div class="dw-rule"><span>${names[a]}</span><b class="${stats[a]>=n?'got':''}">${stats[a]??0} / ${n}</b></div>`).join('');
 }
 function playerList(){
  return '<div class="dw-players">'+g.players.map((p,i)=>{
   const s=g.scores.find(a=>a.seats.includes(i)),avatar=api.player(p.pid)?.avatar;
   return B('player '+i,`<i style="background:${colors[i]}"></i>${roles[avatar]?'<img alt="" src="'+pic(avatar)+'">':''}<span>${name(i)}${i===g.first?' ✦':''}</span><small>${p.camps.length-1}/8</small><b>${s.total} pt</b>`,i===g.turn?'acting':'');
  }).join('')+'</div>';
 }
 function market(){
  const active=own()&&['story','draft'].includes(g.phase);
  if(pick?.kind==='story'&&active){
   const id=pick.id;
   return '<div class="dw-inspect">'+image(id||'reverse',tileName(id))+'</div>'+(id?storyInfo(id,me()):'<h2>Draw from the stack</h2><p>The next story is revealed after you choose it.</p>')+
    B('commit',id?'Take this story':'Draw blind','primary')+B('cancel','Back to stories','wide');
  }
  return '<div class="dw-grid">'+[...g.market,...(g.pileCount?['reverse']:[])].map((id,k)=>B('market '+(id==='reverse'?-1:k),image(id,tileName(id))+'<span>'+tileName(id)+'</span>','print')).join('')+'</div>';
 }
 function location(k){const c=g.cells[k];return names[c.t]+' · '+c.id}
 function terrainRow(){
  let s='<div class="dw-rowcards">'+g.row.map((k,i)=>B('terrain '+i,image('TC-'+k,cardName(k)),pick?.kind==='take'&&[pick.k,pick.k+1].includes(i)?'print chosen':'print')).join('')+'</div>';
  if(g.row.length>1)s+='<div class="dw-pairs">'+g.row.slice(1).map((_,i)=>B('pair '+i,(i+1)+'–'+(i+2),pick?.kind==='take'&&pick.k===i?'is':'')).join('')+'</div>';
  if(pick?.kind==='take')s+='<p>'+g.row.slice(pick.k,pick.k+2).map(cardName).join('<br>')+'</p>'+B('commit','Take both cards','primary');
  return s;
 }
 function owner(k){
  const c=g.cells[k];
  return c.t==='W'?(g.cells.find(b=>b.zone===c.zone&&b.owner>=0)?.owner??-1):c.owner;
 }
 function endpoint(k){const t=g.cells[k].t;return owner(k)<0&&'MGBD'.includes(t)||owner(k)<0&&t==='W'&&g.opts.variant==='lake'}
 function traceNext(){
  if(!pick?.path?.length)return me().camps;
  if(pick.path.length>=me().hand.length)return [];
  const prev=g.cells[pick.path.at(-1)];
  const zone=c=>c.t==='W'?g.cells.filter(b=>b.zone===c.zone):[c];
  const near=new Set(zone(prev).flatMap(a=>a.near.flatMap(i=>zone(g.cells[i]).map(b=>b.i))));
  return [...near].filter(k=>{
   const c=g.cells[k];
   if('LV'.includes(c.t)||pick.path.some(i=>k===i||c.t==='W'&&c.zone===g.cells[i].zone))return false;
   return !!assign(null,[...pick.path,k]);
  });
 }
 function trace(path){
  if(!path.length){pick=null;return}
  const pay=assign(null,path);
  if(pay)pick={kind:'place',path,pay};
 }
 function steps(){
  const p=me();
  return pick.path.map((n,k)=>{
   const o=owner(n);
   return B('pay '+k,image('TC-'+p.hand[pick.pay[k]])+'<span>'+location(n)+'<small>'+cardName(p.hand[pick.pay[k]])+'</small></span>'+(o>=0&&o!==g.me?'Pay '+name(o):'›'),'dw-step');
  }).join('');
 }
 function tracePlan(){
  const path=pick?.path||[],list=traceNext();
  return group([B('auto','Suggested routes'),B('undo','Undo step','',!path.length)])+
   (path.length?label('Your route',path.length+' / '+me().hand.length+' cards')+steps():'')+
   (path.length>1&&endpoint(path.at(-1))?B('commit','Place camp · '+path.length+' cards','primary'):'')+
   (list.length?label(path.length?'Continue through':'Choose a camp')+
    '<div class="dw-paths">'+list.map(k=>B('cell '+k,location(k)+'<small>'+(owner(k)>=0?name(owner(k)):endpoint(k)?'Free':'Cross')+'</small>','dw-path')).join('')+'</div>':
    '<p>No further steps are affordable. You can undo the last step.</p>');
 }
 function plan(){
  if(manual)return tracePlan();
  const list=routes(),paths=[...new Set(list.map(m=>m.path.at(-1)))];
  if(pick?.kind==='place'){
   return '<h2>'+location(pick.path.at(-1))+'</h2><p>One card per step. Select a payment to change it.</p>'+steps()+B('commit','Place camp · '+pick.path.length+' cards','primary')+B('cancel','Choose another route','wide');
  }
  return B('trace','Trace your own route','wide')+label('Start at')+group([B('from -1','Any camp',origin<0?'is':''),...me().camps.map(k=>B('from '+k,g.cells[k].id,origin===k?'is':''))])+
    label('Destinations',paths.length)+
    (paths.length?'<div class="dw-paths">'+paths.map(k=>B('cell '+k,'<span>'+location(k)+'</span><small>'+list.find(m=>m.path.at(-1)===k).path.length+' cards</small>','dw-path')).join('')+'</div>':'<p>No affordable route from here. Try another camp or draw cards.</p>');
 }
 function hand(){
  if(!me())return '';
  return label('Your hand',me().count)+'<div class="dw-hand">'+me().hand.map((c,k)=>B('inspect '+k,image('TC-'+c,cardName(c)),'print'+(pick?.pay?.includes(k)?' chosen':''))).join('')+'</div>';
 }
 function board(i){
  const p=g.players[i];
  return label(name(i)+' · stories',p.stories.length+'/4')+'<div class="dw-hand stories">'+p.stories.map(s=>B('story '+s.id,image(s.id,tileName(s.id))+(s.done?'<small>✓</small>':''),'print')).join('')+'</div>'+
    '<p>'+p.berries+' berries · '+p.count+' cards · '+p.stored.length+' stored'+(g.opts.variant==='lake'?' · '+p.fish+' fish':'')+'</p>'+
    '<div class="dw-inventory">'+Object.keys(p.stats).filter(k=>'MDGBWACP'.includes(k)).map(k=>'<span>'+names[k]+' <b>'+p.stats[k]+'</b></span>').join('')+'</div>';
 }
 function action(){
  if(g.phase==='final')return scores()+(api.isHost()?B('again','Play again','primary'):'');
  if(g.replay)return B('live','Return to live table','primary')+replayNav();
  if(!own())return '<h2>'+name(g.turn)+' is playing</h2><p>'+({draft:'Choosing a starting story.',play:'Choosing terrain cards or a camp route.',store:'Deciding whether to store a card.',event:'Choosing a space for the event.',story:'Choosing a story.',fish:'Considering a fishing trade.'})[g.phase]+'</p>'+(g.cover?B('cover','Use bot for this decision','primary'):'')+(!me()?'<p>Watching · Public view</p>':'')+(g.last?'<p class="dw-news">'+eventText(g.last,name)+'</p>':'')+(me()?board(g.me):'');
  if(g.phase==='draft'||g.phase==='story')return '<h2>Choose a story</h2>'+(pick?'':'<p>Take one of the five stories or draw blind.</p>')+market();
  if(g.phase==='event')return '<h2>'+(g.opts.variant==='volcano'?'Spread lava':'Flood a space')+'</h2><p>Choose a highlighted space.</p>'+group(moves().map(m=>B('cell '+m.k,location(m.k),m.k===pick?.k?'is':'')))+(pick?B('commit','Place marker','primary'):'');
  if(['fish','store'].includes(g.phase)){
   const fish=g.phase==='fish';
   return '<h2>'+(fish?'Go fishing':'Store one card')+'</h2><p>'+(fish?'Discard one card to claim one fish per lake village.':'Choose which end will stay visible in your card slot.')+'</p>'+
   moves().map((m,i)=>m.kind==='skip'?'':B('use '+i,image('TC-'+me().hand[m.k])+(fish?cardName(me().hand[m.k]):names[me().hand[m.k][m.end]]+(m.end&&me().hand[m.k][2]?' + '+names[me().hand[m.k][2]]:'')),'dw-step'+(!m.end&&!fish?' flip':''))).join('')+B('skip','Skip this bonus','wide');
  }
  if(curr('pass').length)return B('use 0','Pass · No moves','primary');
  return group([B('cards','Draw two',page!=='place'?'is':'',!curr('take').length),B('place','Place camp',page==='place'?'is':'',!curr('place').length)])+
   (page==='place'?plan():'<h2>Choose a pair</h2><p>Take two adjacent cards. The two empty spaces refill in order.</p>'+terrainRow()+(!curr('place').length?'<p class="dw-news">You need more terrain cards to reach a free space.</p>':''));
 }
 function scores(){
  return '<h2>'+(g.phase==='final'?g.winners.map(id=>name(g.players.findIndex(p=>p.pid===id))).join(' & ')+' · Victory':'Current scores')+'</h2>'+
   g.scores.map(s=>'<div class="dw-score">'+label(s.seats.map(name).join(' + '),s.total+' pt')+
   [['Stories',s.print],['Fire',s.fire],['Fire majority',s.majority],[({base:'Camp groups',teams:'Mixed groups',lake:'Water control',downpour:'Forest and mountain',volcano:'Water and home'})[g.opts.variant],s.group],[g.opts.variant==='base'?'Berries':'Berry pairs',s.fruit],...(g.opts.variant==='lake'?[['Fish',s.fish]]:[]),['Cards in hand',s.hand]].map(([k,v])=>'<div class="dw-rule"><span>'+k+'</span><b>'+v+'</b></div>').join('')+'</div>').join('');
 }
 function replayNav(){const r=g.rev;return group([B('rev '+(r-1),'← Earlier','',r<=live.earliest),B('rev '+(r+1),'Later →','',r>=live.rev)])}
 function showPanel(){
  if(dialog==='help')return `<h2>Field guide</h2>${group([B('lang en','English',set.zh?'':'is'),B('lang zh','繁體中文',set.zh?'is':'')])}${(api.catalog.dewan?.rules||[]).map(x=>'<h3>'+x[+!!set.zh]+'</h3><p>'+x[2+Number(!!set.zh)]+'</p>').join('')}<h3>${variants[g.opts.variant]}</h3><p>${({base:'The gold disc marks the first seat. Everyone gets the same number of turns.',teams:'Partners sit opposite. Connect both colours in groups. Pair one berry per partner. Count fire together.',volcano:'Spread lava into free land beside the volcano or lava. Score two per adjacent water zone and per camp next to an enemy home. Pair a berry and fire for three.',downpour:'Flood a free space beside water. Score three per occupied forest or mountain zone and four per berry and artifact pair.',lake:'Place one village per lake. Fish at events. Most adjacent camps earn six per lake, or three each in a tie. Fish and berry-pigment pairs earn three each.'})[g.opts.variant]}</p><p>Click pieces to inspect them. Space toggles the map. Drag to look around, scroll to zoom and press Esc to go back.</p><p>Reconstructed playtest edition. Terrain card quantities, a few symbols and scenario layouts are approximate. House rule — if no free destination remains, finish this round and score.</p>`;
  if(dialog==='tools')return '<h2>Table controls</h2>'+label('Feedback')+group([B('sound','Sound '+(set.sound?'on':'off'),set.sound?'is':''),B('motion',set.reduced?'Reduced motion':'Full motion'),B('quality',set.low?'Light graphics':'High graphics')])+
   (offline||g.replay||g.me<0?'':label('Seat voice')+group([B('mic',stage?.micOn?'Mic on':'Mic off'),B('mute',set.mute?'Listen':'Mute all')])+group(g.players.filter((p,i)=>i!==g.me&&!api.player(p.pid)?.bot).map(p=>B('silence '+p.seat,(mutes.has(p.pid)?'Unmute ':'Mute ')+name(p.seat-1)))))+
   label('Camera')+group([B('in','Zoom in'),B('out','Zoom out'),B('cam seat','Reset')])+B('wave','Wave','wide')+'<p>Drag to look around. Scroll to zoom. Use 1–5 to change views, M for sound and R for reduced motion.</p>'+(offline?'<details><summary>Credits and licences</summary><pre>'+api.esc(api.licenses)+'</pre></details>':'');
  if(dialog==='inspect')return inspect.startsWith('S')?'<div class="dw-inspect">'+image(inspect)+'</div>'+storyInfo(inspect,g.players[focus]):'<div class="dw-inspect">'+image('TC-'+inspect)+'</div><p>'+cardName(inspect)+'</p>';
  if(dialog==='score')return scores();
  if(dialog==='exit')return '<h2>'+(offline?'Choose a new game?':'Return everyone to the room?')+'</h2><p>'+(offline?'You can resume this game until you begin another.':'The current match will end.')+'</p>'+B('room',offline?'Game setup':'Return to room','primary');
  if(dialog==='log')return '<h2>Journal</h2>'+replayNav()+B('rev '+live.earliest,live.earliest===0?'Opening position':'First saved position','wide',g.rev===live.earliest)+g.log.map(l=>B('rev '+l.rev,'<b>'+l.rev+'</b> '+eventText(l,name),'dw-journal')).join('');
  if(dialog==='participant')return board(focus);
  if(dialog==='pay')return '<h2>Pay for '+location(pick.path[waiting])+'</h2><p>Choose a matching card. Other payments will be reassigned if needed.</p>'+me().hand.map((c,j)=>B('change '+j,image('TC-'+c)+cardName(c),'dw-step',!assign(j))).join('');
  return '';
 }
 function assign(index,path=pick.path){
  const used=[],ret=[],hand=me().hand;
  function match(i,seen){
   const t=g.cells[path[i]].t;
   for(const [j,k] of hand.entries()){
    if(seen[j]||index!==null&&(i===waiting&&j!==index||i!==waiting&&j===index)||t!=='H'&&!k.slice(0,2).includes(t))continue;
    seen[j]=1;
    if(used[j]==null||match(used[j],seen)){ret[i]=j;used[j]=i;return true}
   }return false;
  }
  for(let i=0;i<path.length;i++)if(!match(i,[]))return null;
  return ret;
 }

 function showCell(i){
  const badge=el('.dw-cellinfo');
  if(!badge||badge.dataset.id===String(i))return;
  badge.dataset.id=String(i);
  badge.hidden=i==null;
  if(i==null||!g.cells)return;
  const c=g.cells[i],zone=g.cells.filter(a=>a.zone===c.zone);
  const bits=[location(i),zone.length+(zone.length===1?' space':' spaces')];
  if(c.owner>=0)bits.push(c.owner===g.me?'Your camp':api.nameOf(g.players[c.owner].pid));
  for(const e of g.resources)if(e.type!=='R'&&e.ends.includes(i))bits.push(names[e.type]);
  const berries=zone.reduce((n,k)=>n+k.berries,0);
  if(berries)bits.push(berries===1?'1 berry':berries+' berries');
  badge.textContent=bits.join('  ·  ');
 }
 function draw(){
  if(!root||!g?.players)return;
  nav();showCell(null);
  const dock=el('.dw-content'),opened=el('.dw-panel');
  const prior=opened.dataset.what,scroll=opened.scrollTop;
  if(setup)dock.innerHTML=setupPage();
  else{
   dock.innerHTML=label(variants[g.opts.variant],(g.replay?'Replay '+g.rev:g.finalRound?'Last round':'Round '+g.round))+playerList()+(g.exhausted?'<p class="dw-news">No land remains. This round ends the game.</p>':'')+
   '<div class="dw-turn">'+(g.phase==='final'?'Final scores':g.replay?'Public replay':own()?'Your turn':g.me<0?'Spectator':'At the table')+'</div>'+action()+
   (g.phase!=='final'?hand():'')+(g.limit?'<p class="dw-fine">'+g.drawCount+' cards to the next event</p>':'')+
   '<div class="dw-space"></div>'+group([B('score','Scores'),B('log','Journal'),B('wave','Wave')]);
  }
  opened.hidden=!dialog;opened.dataset.what=dialog;
  opened.innerHTML=dialog?B('close','×','dw-close')+showPanel():'';
  if(dialog&&prior!==dialog){opened.scrollTop=0;if(!set.reduced)animate(opened,{translateX:[18,0],opacity:[.3,1],duration:175,ease:'outQuad'})}
  else if(dialog)opened.scrollTop=scroll;
  const chosen=page==='place'?(manual?traceNext():routes().map(a=>a.path.at(-1))):curr('event').map(a=>a.k);
  stage?.mark(own()?chosen:[],pick);
  el('.dw-caption').hidden=mode==='board';
  el('.dw-caption').textContent=setup?'RIVERWATCH   /   EXPEDITION LODGE':g.replay?'PUBLIC REPLAY  ·  '+g.rev:g.last?eventText(g.last,i=>api.nameOf(g.players[i]?.pid)||'Player'):'Choose a story to begin.';
  el('.dw-return').hidden=!g.replay;
 }
 async function send(a,cover=false){
  if(busy||!a&&!cover||!own()&&!cover||g.replay)return;
  busy=true;const result=await api.emit('pick',{action:a,cover,rev:g.rev,match:g.match});busy=false;
  if(!result?.ok)api.toast(result?.error||'That move was declined.');
 }
 function clear(){manual=false;pick=null;origin=-1;page='';dialog=''}
 function run(command){
  const [kind,k,x]=command.split(' '),j=+k;
  stage?.unlock();
  if(kind==='set'){
   config[k]=k==='size'?+x:k==='photo'?x==='true':x;
   if(k==='variant'&&x==='teams')config.size=4;
   if(config.size!==4&&config.variant==='teams')config.variant='base';
   if(config.size!==3||['downpour','volcano'].includes(config.variant))config.photo=false;
  }else if(kind==='resume')return api.resume();
  else if(kind==='start')return api.begin(config.size,config.variant,config.avatar,config.photo,config.difficulty);
  else if(kind==='cam'){dialog='';view(k)}
  else if(kind==='player'){dialog='participant';view('board',j)}
  else if(['help','tools','log','score','exit'].includes(kind)){dialog=kind}
  else if(kind==='close')dialog='';
  else if(kind==='room')return api.emit('toRoom');
  else if(kind==='again')return api.emit('again');
  else if(kind==='lang')set.zh=k==='zh';
  else if(kind==='live'){replay=null;g=live;clear();stage?.mute(set.mute);stage?.sync(g,true);api.refresh?.();view('seat')}
  else if(kind==='rev'){if(j===live.rev)return run('live');api.send('dewan:history',g.match,j);return}
  else if(kind==='quality'){set.low=!set.low;stage?.quality()}
  else if(kind==='motion'){set.reduced=!set.reduced;stage?.sync(g,true)}
  else if(kind==='sound'){set.sound=!set.sound;stage?.unlock()}
  else if(kind==='mic'){stage?.mic(!stage.micOn);return}
  else if(kind==='mute'){set.mute=!set.mute;stage?.mute(set.mute)}
  else if(kind==='silence'){
   const id=g.players[j-1].pid;if(mutes.has(id))mutes.delete(id);else mutes.add(id);stage?.mutePlayer(id,mutes.has(id));
  }else if(kind==='wave')stage?.wave();
  else if(kind==='in'||kind==='out')stage?.zoom(kind==='in'?1.23:1/1.23);
  else if(kind==='market'){
   const offer=curr('story').find(a=>a.k===j);
   if(offer&&own()){pick=offer;dialog=''}
   else if(j>=0){inspect=g.market[j];dialog='inspect'}
  }else if(kind==='story'){inspect=k;dialog='inspect'}
  else if(kind==='inspect'){inspect=me().hand[j];dialog='inspect'}
  else if(kind==='pay'){waiting=j;dialog='pay'}
  else if(kind==='change'){const pay=assign(j);if(pay)pick={...pick,pay};dialog=''}
  else if(kind==='cancel'){pick=null;manual=false}
  else if(kind==='place'){clear();page='place';view('map')}
  else if(kind==='cards'){clear();view('seat')}
  else if(kind==='trace'){manual=true;trace(origin<0?[]:[origin]);view('map')}
  else if(kind==='undo')trace(pick.path.slice(0,-1));
  else if(kind==='auto'){manual=false;pick=null;origin=-1}
  else if(kind==='from'){origin=j;pick=null}
  else if(kind==='cell'&&own()){
   if(g.phase==='event')pick=curr('event').find(a=>a.k===j);
   else if(g.phase==='play'){
    page='place';dialog='';
    if(manual){
     if(traceNext().includes(j))trace([...(pick?.path||[]),j]);
     else api.toast('Choose one of the highlighted steps.');
    }else if(me().camps.includes(j)){origin=j;pick=null}
    else{
     pick=routes().find(a=>a.path.at(-1)===j);
     if(!pick)api.toast('No affordable route to this space from the selected camp.');
    }
   }
  }else if(kind==='pair'||kind==='terrain'){
   if(own()&&g.phase==='play'&&curr('take').length){
    clear();pick=curr('take').find(a=>a.k===Math.min(j,g.row.length-2));
   }else{dialog='inspect';inspect=g.row[j]}
  }else if(kind==='cover')return send(null,true);
  else if(kind==='commit')return send(pick);
  else if(kind==='use')return send(g.moves[j]);
  else if(kind==='skip')return send(curr('skip')[0]);
  draw();
  if(['cell','market','pair','terrain','place','trace','undo'].includes(kind)){
   const panel=el('.dw-content'),target=panel.querySelector('[data-dw="commit"]')||panel.querySelector('.dw-paths');
   if(target&&target.getBoundingClientRect().bottom>panel.getBoundingClientRect().bottom)
    panel.scrollTop+=target.getBoundingClientRect().bottom-panel.getBoundingClientRect().bottom+18;
  }
 }
 function reset(){
  stage?.dispose();stage=null;root?.remove();root=null;
 }
 function render(main,st){
  if(stopped)return;
  const before=live;
  live=st.game;
  if(live.phase==='private'){
   reset();main.innerHTML='<div class="dw-private"><h2>Private table</h2><p>The group will return to the lobby after the match.</p>'+(live.cover?'<button data-act="dw-cover">Ask a bot to move</button>':'')+(api.isHost()?'<button data-act="dw-room">Return to room</button>':'')+'</div>';return;
  }
  const fresh=!root?.isConnected||before?.match!==live.match;
  if(fresh){reset();replay=null;mode='seat';clear()}
  const start=setup;setup=!!api.setup;g=replay||live;
  if(fresh||start!==setup||(!replay&&g.rev!==before.rev)){
   const keep=dialog;clear();
   if(!fresh&&['tools','help','exit','score'].includes(keep))dialog=keep;
   if(g.phase==='play'&&!curr('take').length&&curr('place').length)page='place';
   if(el('.dw-content'))el('.dw-content').scrollTop=0;
   if(own()&&g.phase==='event')view('map');
   if(own()&&g.phase==='store')view('board');
  }
  if(!fresh){stage?.sync(g);draw();return}
  focus=Math.max(0,g.me);
  main.innerHTML=`<section class="dw"><header class="dw-top"></header><div class="dw-scene"><div class="dw-loading">Opening Riverwatch…</div><div class="dw-caption"></div><div class="dw-cellinfo" hidden></div><div class="dw-return" hidden>${B('live','Back to live table','primary')}</div></div><aside><div class="dw-content"></div><div class="dw-panel" hidden></div></aside></section>`;
  root=main.querySelector('.dw');
  root.onclick=e=>{const btn=e.target.closest('[data-dw]');if(btn&&!btn.disabled)run(btn.dataset.dw)};
  const host=el('.dw-scene');
  const loaded=err=>{const label=host.querySelector('.dw-loading');if(label){if(!err)label.remove();else label.textContent='3D preview unavailable. You can still play from the action panel.'}};
  try{stage=mount(host,api,g,set,(kind,id)=>run((kind==='board'?'player':kind)+' '+id),loaded,draw,showCell)}catch(err){console.error(err);loaded(err)}
  draw();
 }
 api.on('dw-room',()=>api.emit('toRoom'));
 api.on('dw-cover',()=>api.emit('pick',{match:live.match,rev:live.rev,cover:true}));
 api.subscribe('dewan:frame',frame=>{
  if(!frame||frame.match!==live?.match||!frame.replay||!root)return;
  clear();replay=frame;g=frame;stage?.mic(false);stage?.mute(true);stage?.sync(g,true);draw();
 });
 api.listen(window,'keydown',e=>{
  if(!root?.isConnected||e.ctrlKey||e.altKey||e.metaKey||e.repeat||e.target.closest?.('input,select,textarea,[contenteditable]'))return;
  if(e.key===' '&&e.target.closest?.('button'))return;
  const act={1:'cam seat',2:'cam map',3:'cam board',4:'cam survey',5:'cam look',' ':mode==='map'?'cam seat':'cam map',m:'sound',r:'motion',w:'wave','?':'help',Escape:dialog?'close':pick?'cancel':'cam seat'}[e.key.toLowerCase()];
  if(act){e.preventDefault();run(act)}
 });
 return {render,settings,paused:()=>!!replay,stop(){stopped=true;reset()},myMove:st=>st?.game?.turn>=0&&st?.game?.turn===st?.game?.me?'Your turn in Dewan':''};
}
