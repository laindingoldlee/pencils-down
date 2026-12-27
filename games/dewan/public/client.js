import {mount} from './scene.mjs';
import {animate} from 'animejs';
import {stories,names} from './catalog.mjs';
import {hotkeys,preferences} from './controls.mjs';
import {lessonMarkup,workshop} from './workshop.mjs';
const url=p=>window.practiceAsset?window.practiceAsset(p):p;
const art=k=>url('/games/dewan/art/'+k+'.webp');
const colors=['#48cfbf','#f57e72','#f8bf55','#c9a0fa'];
const variants={base:'Base game',teams:'Team play',volcano:'Volcano',downpour:'Downpour',lake:'Lake Villages'};
const roles={fox:'Fern',owl:'Otis',raccoon:'Pip'};
const mark='<svg width="34" height="34" viewBox="0 0 40 40" fill="none" stroke="currentColor"><circle cx="20" cy="20" r="17"/><circle cx="20" cy="20" r="14" stroke-dasharray="1 3"/><path d="M20 1 23 15 34 7 26 18 39 20 25 23 33 34 22 26 20 39 17 26 6 34 14 22 1 20 14 17 7 6 18 14Z" fill="currentColor"/><circle cx="20" cy="20" r="3.4" fill="#162924"/></svg>';
const B=(act,text,cls='',disabled=false)=>`<button type="button" data-dw="${act}" class="${cls}" ${disabled?'disabled':''}>${text}</button>`;
const paths={
 map:'M2 6l6-3 8 3 6-3v15l-6 3-8-3-6 3z M8 3v15 M16 6v15',
 survey:'M12 2l9 5v10l-9 5-9-5V7z M7 12l5-3 5 3-5 3z',
 board:'M3 4h18v16H3z M3 15h18 M9 4v11 M15 4v11',
 seat:'M4 10v7h16v-7 M7 17v4 M17 17v4 M7 13V5q5-3 10 0v8z',
 learn:'M2 8l10-5 10 5-10 5z M6 10v6q6 5 12 0v-6 M22 8v8',
 tools:'M3 6h5 M12 6h9 M3 12h10 M17 12h4 M3 18h4 M11 18h10 M8 4h4v4H8z M13 10h4v4h-4z M7 16h4v4H7z',
 reset:'M3 9V3h6 M15 3h6v6 M21 15v6h-6 M9 21H3v-6 M8 12h8 M12 8v8',
 in:'M5 12h14 M12 5v14',out:'M5 12h14',
 expand:'M3 9V3h6 M15 21h6v-6 M3 3l7 7 M14 14l7 7',
 contract:'M10 4v6H4 M20 14h-6v6 M3 3l7 7 M14 14l7 7',
 camp:'M2 20L12 4l10 16z M8 20l4-7 4 7 M10 2l4 6 M14 2l-4 6',
 cards:'M7 3h13v17H7z M4 6v16h13 M11 9l2-2 2 2-2 2z',
 right:'M9 5l7 7-7 7',left:'M15 5l-7 7 7 7',close:'M5 5l14 14 M19 5L5 19'
};
const icon=k=>`<svg aria-hidden="true" viewBox="0 0 24 24" class="dw-icon" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round" stroke-linecap="round"><path d="${paths[k]}"/></svg>`;
const tool=(cmd,sym,text,extra='')=>`<button type="button" data-dw="${cmd}" class="dw-tool ${extra}" aria-label="${text}" title="${text}">${icon(sym)}</button>`;
const image=(k,label='',cls='')=>`<img alt="${label}" class="${cls}" src="${art(k)}">`;
const tileName=id=>stories[id]?.name||'Blind draw';
const cardName=k=>k?names[k[0]]+(k[1]===k[0]?'':' / '+names[k[1]])+(k[2]?' · '+names[k[2]]:''):'';
const label=(k,n)=>`<div class="dw-label">${k}<span>${n??''}</span></div>`;
const group=(items)=>'<div class="dw-group">'+items.join('')+'</div>';
const pic=k=>url('/foyer/'+k+'.webp');
function eventText(h,name){
 const p=name(h.i);
 const str={take:'took two terrain cards',story:'chose '+tileName(h.story),place:'placed a camp'+(h.berry?' and collected a berry':'')+(h.tolls?.length?' · paid '+h.tolls.length+' toll':''),store:'stored a terrain card',event:'placed a marker',pass:'passed',skip:'declined the bonus',fish:'caught '+h.fish+' fish'};
 return p+' '+str[h.kind]+'.'+(h.completed?.length?' Completed '+h.completed.map(tileName).join(', ')+'.':'');
}
export default function create(api){
 const {settings:set,change}=preferences(!!api.S?.lowMotion||matchMedia('(prefers-reduced-motion: reduce)').matches);
 let root,stage,g,live,setup,busy=false,focus=0,mode='map',page='',pick=null,manual=false,origin=-1,inspect='',dialog='',stopped=false,offline=!!api.offline;
 let lesson=null,returnView=null,lessonView=null,expanded=false,seen=null,restoreFocus='',inspectSeat=0;
 let handIndex=0;
 let config={size:3,avatar:'fox',variant:'base',photo:true,difficulty:'normal'},waiting=false,mutes=new Set(),replay=null;
 const el=s=>root?.querySelector(s),me=()=>g.players[g.me],name=i=>i===g.me?'You':api.esc(api.nameOf(g.players[i]?.pid)||('Seat '+(i+1)));
 const own=()=>!setup&&!lesson&&!g.replay&&g.me>=0&&g.turn===g.me;
 const curr=k=>g.moves.filter(m=>m.kind===k);
 const routes=()=>curr('place').filter(a=>origin<0||a.path[0]===origin);
 const moves=()=>g.moves;
 const settings=st=>{
  const opts=st.settings.dewan;
  const f=(k,opts2)=>'<div class="setting stack"><b>'+({variant:'Scenario',difficulty:'Bots',watch:'Spectators',photo:'Map'})[k]+'</b><div class="dw-options">'+Object.entries(opts2).map(([v,t])=>`<button type="button" data-act="dw-config" data-k="${k} ${v}" aria-pressed="${v===String(opts[k])}" ${api.isHost()?'':'disabled'}>${t}</button>`).join('')+'</div></div>';
  return f('variant',variants)+f('photo',{false:'Shuffle',true:'Photo · 3 seats'})+f('difficulty',{easy:'Easy',normal:'Normal',hard:'Hard'})+f('watch',{false:'Private',true:'Allow watching'});
 };
 api.on('dw-config',(_,v)=>{let [k,x]=v.split(' ');api.emit('settings',{game:'dewan',patch:{[k]:x==='true'?true:x==='false'?false:x}})});
 function view(target,i=Math.max(0,g.me),path=[]){
  mode=target;focus=i;stage?.view(mode,i,false,path);
 }
 function jump(saved){
  if(!saved){view('map');return}
  mode=saved.mode;focus=saved.index;stage?.restore(saved);
 }
 function visit(i){
  if(!returnView&&mode!=='board')returnView=stage?.save();
  dialog='participant';view('board',i);
 }
 function closePanel(){
  if((dialog==='inspect'||dialog==='hand')&&returnView){dialog='participant';return}
  if(returnView){jump(returnView);returnView=null}
  else if(dialog==='participant')view('map');
  dialog='';
 }
 function nav(){
  const bar=el('.dw-top');if(!bar)return;
  const cameras={map:'Map',survey:'Table',board:g.me<0?'Boards':'My board',seat:'Seat'};
  const views=Object.entries(cameras).map(([a,x])=>{
   const selected=mode===a&&(a!=='board'||focus===Math.max(0,g.me));
   return '<button type="button" data-dw="cam '+a+'" aria-pressed="'+selected+'" class="'+(selected?'is':'')+'">'+icon(a)+x+'</button>';
  }).join('');
  const inLesson=!!lesson,zh=inLesson&&set.zh;
  const title='<div class="dw-title">'+mark+'<span>DEWAN</span></div>';
  const controls=inLesson?'<span class="dw-note">'+(zh?'練習模式':'Practice table')+'</span>':
   '<div class="dw-cameras" role="group" aria-label="Camera view">'+views+'</div>';
  const actions=inLesson?B('lesson end',zh?'結束教學':'Exit tutorial'):
   B('learn',icon('learn')+'Learn','dw-learn')+B('help','Rules')+tool('tools','tools','Controls')+
   (!setup&&api.isHost()?B('exit',offline?'New game':'Room'):'');
  const html=title+controls+'<div class="dw-tools">'+actions+'</div>';
  if(bar.viewMarkup!==html){bar.innerHTML=html;bar.viewMarkup=html}
  const rail=el('.dw-rail');
  const controlsMarkup=tool('out','out',zh?'縮小':'Zoom out (−)')+tool('in','in',zh?'放大':'Zoom in (+)')+
   B('reset',icon('reset')+(zh?'重設':'Fit'))+(inLesson?'':tool('expand',expanded?'contract':'expand',expanded?'Show game panel':'Expand table'));
  if(rail.viewMarkup!==controlsMarkup){rail.innerHTML=controlsMarkup;rail.viewMarkup=controlsMarkup}
 }
 function beginLesson(){
  lessonView=stage?.save();lesson=workshop(g);goToStep(0,true);
 }
 function goToStep(index,reset=false){
  const before=lesson.guide();
  const next=lesson.go(index);
  const {mode,index:i,path}=next.cam;
  stage?.sync(next.board,reset||next.step!==before.step+1);
  if(reset||before.cam.mode!==mode||i!==before.cam.index)view(mode,i,path);
  draw();
  el('.dw-content').scrollTop=0;
 }
 function endLesson(){
  lesson=null;stage?.sync(g,true);jump(lessonView);lessonView=null;
  draw();api.refresh?.();el('[data-dw="learn"]')?.focus({preventScroll:true});
 }
 function practice(command){
  const step=lesson.guide(),[fn,arg]=command.split(' ');
  if(fn==='lesson'){
   if(arg==='end'||arg==='next'&&step.step===step.total-1)return endLesson();
   return goToStep(arg==='restart'?0:step.step+(arg==='next'?1:-1),arg==='restart');
  }
  if(step.targets.some(t=>t.type===fn&&String(t.id)===arg))return practice('lesson next');
  if(fn==='lang'){change('zh',arg==='zh');draw();return}
  if(fn==='motion'||fn==='sound'){
   change(fn==='motion'?'reduced':'sound');
   if(fn==='motion')stage?.sync(step.board,true);
   draw();return;
  }
  if(!['cam','cycle','wave','help','learn'].includes(fn)){
   const hint=el('.dw-instruction');
   if(hint){hint.setAttribute('role','status');hint.textContent=set.zh?'請選擇金框的目標，或使用下方的金色按鈕。':'Choose the gold marker or use the gold button below.'}
  }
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
 function portrait(p){
  const avatar=api.player(p.pid)?.avatar;
  return api.avatar?.(p.pid,29)??(roles[avatar]?'<img alt="" src="'+pic(avatar)+'">':'');
 }
 function playerList(){
  return '<div class="dw-players" role="group" aria-label="Explore player boards">'+g.players.map((p,i)=>{
   const score=g.scores.find(a=>a.seats.includes(i));
   const status=i===g.turn?'<span class="dw-sr">Active player</span>':'';
   return B('player '+i,'<i style="background:'+colors[i]+'"></i>'+portrait(p)+
    '<span class="dw-player-name">'+status+name(i)+(i===g.first?' <em title="First player">✦</em>':'')+'</span>'+
    '<small>'+icon('camp')+(p.camps.length-1)+'/8</small><b>'+score.total+' pt</b>'+icon('right'),i===g.turn?'acting':'');
  }).join('')+'</div>';
 }
 function peek(i){
  const p=g.players[i];
  const hull=image('hull'+[2,1,0,3][i]);
  const slots=p.stories.map((s,n)=>'<span class="'+(s.done?'complete':'')+'" style="--slot:'+n+'">'+image(s.id)+'</span>').join('');
  const camps=Array.from({length:8},(_,j)=>'<i class="'+(j<p.camps.length-1?'used':'')+'">'+icon('camp')+'</i>').join('');
  return '<div class="dw-peek-head">'+portrait(p)+'<strong>'+name(i)+'</strong><small>'+p.count+' cards · '+p.berries+' berries</small></div>'+
   '<div class="dw-mini-tray">'+hull+slots+'<div>'+camps+'</div></div>'+
   '<span>'+p.stories.filter(s=>s.done).length+' / '+p.stories.length+' stories complete · '+p.stored.length+' stored</span><small>Open board '+icon('right')+'</small>';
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
  const first=pick?.kind==='anchor',pair=pick?.kind==='take';
  let s='<div class="dw-rowcards">'+g.row.map((k,i)=>{
   const chosen=pick&&(pick.k===i||pair&&pick.k+1===i);
   const adjacent=first&&Math.abs(i-pick.k)===1;
   return B('terrain '+i,image('TC-'+k,cardName(k))+(chosen?'<span>✓</span>':''),
    'print'+(chosen?' chosen':adjacent?' adjacent':first?' muted':''));
  }).join('')+'</div>';
  if(pair)s+='<div class="dw-ticket">'+g.row.slice(pick.k,pick.k+2).map(k=>'<div>'+cardName(k)+'</div>').join('')+'</div>'+B('commit','Take both cards','primary');
  else s+='<p>'+(first?'Now choose a highlighted neighbour.':'Choose a card and its neighbour on the table or here.')+'</p>';
  if(first||pair)s+=B('cancel','Clear selection','dw-link');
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
   return '<h2>'+location(pick.path.at(-1))+'</h2>'+routeSummary(pick)+'<p>Select a payment to change it.</p>'+steps()+B('commit','Place camp · '+pick.path.length+' cards','primary')+B('cancel','Choose another route','dw-link');
  }
  return '<p>Choose a ring on the map to review a route and its cost.</p>'+
    (me().camps.length>1?label('Start at')+group([B('from -1','Any camp',origin<0?'is':''),...me().camps.map(k=>B('from '+k,g.cells[k].id,origin===k?'is':''))]):'')+
    (paths.length?'<details class="dw-dest" '+(!stage?'open':'')+'><summary>Destinations <b>'+paths.length+'</b></summary><div class="dw-paths">'+paths.map(k=>B('cell '+k,'<span>'+location(k)+'</span><small>'+list.find(m=>m.path.at(-1)===k).path.length+' cards</small>','dw-path')).join('')+'</div></details>':'<p>No affordable route from here. Try another camp or draw cards.</p>')+B('trace','Trace your own route','wide');
 }
 function routeSummary(move){
  const to=g.cells[move.path.at(-1)];
  const tolls=move.path.filter(i=>owner(i)>=0&&owner(i)!==g.me).length;
  const berry=g.cells.some(c=>c.zone===to.zone&&c.berries);
  const camps=me().camps.length;
  const reward=[2,4,6].includes(camps)?'Draw a story':[3,5,7].includes(camps)&&move.path.length<me().count?'Open a card slot':camps===8?'Final round':'';
  const notes=[berry?'Collect a berry':'',tolls?tolls+' toll '+(tolls===1?'card':'cards'):'',reward].filter(Boolean);
  return notes.length?'<p class="dw-news">'+notes.join(' · ')+'</p>':'';
 }
 function hand(){
  if(!me()?.hand||g.replay)return '';
  return label('Your hand',me().count)+'<div class="dw-hand">'+me().hand.map((c,k)=>B('inspect '+k,image('TC-'+c,cardName(c)),'print'+(pick?.pay?.includes(k)?' chosen':''))).join('')+'</div>';
 }
 function handReader(){
  const cards=me()?.hand;
  if(g.replay||!cards?.length)return '';
  const face=cards[handIndex],step=pick?.pay?.indexOf(handIndex)??-1;
  return '<h2>Your hand</h2><div class="dw-cycle">'+tool('leaf -1','left','Previous card')+
   B('close','Back')+tool('leaf 1','right','Next card')+'</div>'+
   '<div class="dw-reading" aria-live="polite" aria-atomic="true">'+
   '<div class="dw-inspect">'+image('TC-'+face)+'</div><div>'+
   label('Card '+(handIndex+1)+' / '+cards.length)+'<h3>'+cardName(face)+'</h3>'+
   (step<0?'':'<p>Payment for '+location(pick.path[step])+'</p>')+
   '</div></div><div class="dw-hand" role="group" aria-label="Jump to card">'+cards.map((c,k)=>
    B('inspect '+k,image('TC-'+c,(k===handIndex?'Current card ':'Card ')+(k+1)+' · '+cardName(c)),'print'+(k===handIndex?' chosen':''))).join('')+'</div>';
 }
 function board(i){
  const p=g.players[i];
  return label(name(i)+' · stories',p.stories.length+'/4')+'<div class="dw-hand stories">'+p.stories.map(s=>B('story '+s.id+' '+i,image(s.id,tileName(s.id))+(s.done?'<small>✓</small>':''),'print')).join('')+'</div>'+
    '<p>'+p.berries+' berries · '+p.count+' cards · '+p.stored.length+' stored'+(g.opts.variant==='lake'?' · '+p.fish+' fish':'')+'</p>'+
    (p.stored.length?'<div class="dw-stored">'+p.stored.map(s=>'<span>'+names[s.card[s.end]]+(s.end===1&&s.card[2]?' + '+names[s.card[2]]:'')+'</span>').join('')+'</div>':'')+
    '<div class="dw-inventory">'+Object.keys(p.stats).filter(k=>'MDGBWACP'.includes(k)).map(k=>'<span>'+names[k]+' <b>'+p.stats[k]+'</b></span>').join('')+'</div>';
 }
 function action(){
  if(g.replay)return B('live','Return to live table','primary')+replayNav();
  if(g.phase==='final')return scores()+(api.isHost()?B('again','Play again','primary'):'');
  if(!own())return '<h2>'+name(g.turn)+' is playing</h2><p>'+({draft:'Choosing a starting story.',play:'Choosing terrain cards or a camp route.',store:'Deciding whether to store a card.',event:'Choosing a space for the event.',story:'Choosing a story.',fish:'Considering a fishing trade.'})[g.phase]+'</p>'+(g.cover?B('cover','Use bot for this decision','primary'):'')+(!me()?'<p>Watching · Public view</p>':'')+(g.last?'<p class="dw-news">'+eventText(g.last,name)+'</p>':'')+(me()?board(g.me):'');
  if(g.phase==='draft'||g.phase==='story')return '<h2>Choose a story</h2>'+(pick?'':'<p>Take one of the five stories or draw blind.</p>')+market();
  if(g.phase==='event')return '<h2>'+(g.opts.variant==='volcano'?'Spread lava':'Flood a space')+'</h2><p>Choose a highlighted space.</p>'+group(moves().map(m=>B('cell '+m.k,location(m.k),m.k===pick?.k?'is':'')))+(pick?B('commit','Place marker','primary'):'');
  if(['fish','store'].includes(g.phase)){
   const fish=g.phase==='fish';
   return '<h2>'+(fish?'Go fishing':'Store one card')+'</h2><p>'+(fish?'Discard one card to claim one fish per lake village.':'Choose which end will stay visible in your card slot.')+'</p>'+
   moves().map((m,i)=>m.kind==='skip'?'':B('use '+i,image('TC-'+me().hand[m.k])+(fish?cardName(me().hand[m.k]):names[me().hand[m.k][m.end]]+(m.end&&me().hand[m.k][2]?' + '+names[me().hand[m.k][2]]:'')),'dw-step'+(!m.end&&!fish?' flip':''))).join('')+B('skip','Skip this bonus','wide');
  }
  if(curr('pass').length)return B('use 0','Pass · No moves','primary');
  return '<div class="dw-actions">'+B('cards',icon('cards')+'Draw two',page!=='place'?'is':'',!curr('take').length)+B('place',icon('camp')+'Place camp',page==='place'?'is':'',!curr('place').length)+'</div>'+
   (page==='place'?plan():terrainRow()+(!curr('place').length?'<p class="dw-news">Draw cards to reach a free space.</p>':''));
 }
 function scores(){
  return '<h2>'+(g.phase==='final'?g.winners.map(id=>name(g.players.findIndex(p=>p.pid===id))).join(' & ')+' · Victory':'Current scores')+'</h2>'+
   g.scores.map(s=>'<div class="dw-score">'+label(s.seats.map(name).join(' + '),s.total+' pt')+
   [['Stories',s.print],['Fire',s.fire],['Fire majority',s.majority],[({base:'Camp groups',teams:'Mixed groups',lake:'Water control',downpour:'Forest and mountain',volcano:'Water and home'})[g.opts.variant],s.group],[g.opts.variant==='base'?'Berries':'Berry pairs',s.fruit],...(g.opts.variant==='lake'?[['Fish',s.fish]]:[]),['Cards in hand',s.hand]].map(([k,v])=>'<div class="dw-rule"><span>'+k+'</span><b>'+v+'</b></div>').join('')+'</div>').join('');
 }
 function replayNav(){const r=g.rev;return group([B('rev '+(r-1),'← Earlier','',r<=live.earliest),B('rev '+(r+1),'Later →','',r>=live.rev)])}
 function showPanel(){
  if(dialog==='help')return `<h2>Field guide</h2>${group([B('lang en','English',set.zh?'':'is'),B('lang zh','繁體中文',set.zh?'is':'')])}${B('learn',set.zh?'在桌面上練習':'Practise on the table','primary')}${(api.catalog.dewan?.rules||[]).map(x=>'<h3>'+x[+!!set.zh]+'</h3><p>'+x[2+Number(!!set.zh)]+'</p>').join('')}<h3>${variants[g.opts.variant]}</h3><p>${({base:'The gold disc marks the first seat. Everyone gets the same number of turns.',teams:'Partners sit opposite. Connect both colours in groups. Pair one berry per partner. Count fire together.',volcano:'Spread lava into free land beside the volcano or lava. Score two per adjacent water zone and per camp next to an enemy home. Pair a berry and fire for three.',downpour:'Flood a free space beside water. Score three per occupied forest or mountain zone and four per berry and artifact pair.',lake:'Place one village per lake. Fish at events. Most adjacent camps earn six per lake, or three each in a tie. Fish and berry-pigment pairs earn three each.'})[g.opts.variant]}</p><p>${set.zh?'拖曳平移地圖，滾動滑鼠或雙指縮放。選擇玩家以查看版圖。按 Esc 返回。':'Drag to pan, pinch or scroll to zoom. Select a player to explore their board. Press Esc to go back.'}</p><p>Reconstructed playtest edition. Terrain card quantities, a few symbols and scenario layouts are approximate. If no free destination remains, finish the round and score.</p>`;
  if(dialog==='tools')return '<h2>Table controls</h2>'+label('Feedback')+group([B('sound','Sound '+(set.sound?'on':'off'),set.sound?'is':''),B('motion',set.reduced?'Reduced motion':'Full motion'),B('quality',set.low?'Light graphics':'High graphics')])+
   (offline||g.replay||g.me<0?'':label('Seat voice')+group([B('mic',stage?.micOn?'Mic on':'Mic off'),B('mute',set.mute?'Listen':'Mute all')])+group(g.players.filter((p,i)=>i!==g.me&&!api.player(p.pid)?.bot).map(p=>B('silence '+p.seat,(mutes.has(p.pid)?'Unmute ':'Mute ')+name(p.seat-1)))))+
   label('Camera')+group([B('cam look','Look around'),B('cam market','Stories'),B('cam cards','Terrain')])+
   '<div class="dw-pad">'+B('pan up','↑')+B('pan left','←')+B('reset','Fit')+B('pan right','→')+B('pan down','↓')+'</div>'+
   '<p>Drag to pan. Shift-drag or right-drag to rotate. Pinch or scroll to zoom. Fit resets this view.</p>'+
   '<div class="dw-shortcuts"><kbd>1 – 5</kbd>Seat, map, board, table, look around<kbd>[ ]</kbd>Switch player boards<kbd>H</kbd>View hand, then use ← and →<kbd>+ − 0</kbd>Zoom and reset<kbd>↔ ↕</kbd>Pan with focus on the map<kbd>T</kbd>Practise on the table<kbd>M R W</kbd>Sound, motion, wave<kbd>Esc</kbd>Back</div>'+
   (offline?'<details><summary>Credits and licences</summary><pre>'+api.esc(api.licenses)+'</pre></details>':'');
  if(dialog==='hand')return handReader();
  if(dialog==='inspect'){
   if(!inspect.startsWith('S'))return '<div class="dw-inspect">'+image('TC-'+inspect,cardName(inspect))+'</div><p>'+cardName(inspect)+'</p>';
   const holder=g.players[inspectSeat];
   const owns=holder?.stories.some(s=>s.id===inspect);
   return '<div class="dw-inspect">'+image(inspect,tileName(inspect))+'</div>'+storyInfo(inspect,holder)+
    (owns?B('player '+inspectSeat,inspectSeat===g.me?'Open my board':'Open board · '+name(inspectSeat),'wide'):'');
  }
  if(dialog==='score')return scores();
  if(dialog==='exit')return '<h2>'+(offline?'Choose a new game?':'Return everyone to the room?')+'</h2><p>'+(offline?'You can resume this game until you begin another.':'The current match will end.')+'</p>'+B('room',offline?'Game setup':'Return to room','primary');
  if(dialog==='log')return '<h2>Journal</h2>'+replayNav()+B('rev '+live.earliest,live.earliest===0?'Opening position':'First saved position','wide',g.rev===live.earliest)+g.log.map(l=>B('rev '+l.rev,'<b>'+l.rev+'</b> '+eventText(l,name),'dw-journal')).join('');
  if(dialog==='participant'){
   const p=g.players[focus],s=g.scores.find(a=>a.seats.includes(focus));
   return '<div class="dw-profile">'+portrait(p)+'<h2>'+name(focus)+'</h2></div>'+
    '<div class="dw-cycle">'+tool('cycle -1','left','Previous player board')+B('close','Back to play')+tool('cycle 1','right','Next player board')+'</div>'+
    label('Camps '+(p.camps.length-1)+' / 8',s.total+' pt')+board(focus)+
    (focus===g.me?hand():'<p class="dw-fine">Public board · Cards in hand are private.</p>');
  }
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

 function targetFor(button){
  const [cmd,arg]=button?.dataset.dw?.split(' ')||[];
  if(!['cell','player','market','terrain','story','inspect','from'].includes(cmd)||arg==='-1'&&cmd==='from')return;
  return {type:cmd==='player'?'board':cmd==='from'?'cell':cmd,id:cmd==='story'?arg:+arg};
 }
 function showHover(item,e){
  const badge=el('.dw-cellinfo'),peekCard=el('.dw-peek');
  if(!badge||!peekCard)return;
  if(lesson||setup)item=null;
  const key=item&&item.type+' '+item.id;
  if(key===seen)return;
  seen=key;badge.hidden=true;peekCard.hidden=true;
  const candidate=item?.type==='cell'&&page==='place'&&own()&&!manual&&!pick?routes().find(a=>a.path.at(-1)===item.id):null;
  stage?.highlight(item,candidate);
  if(!item)return;
  const {type,id:i}=item;
  if(type==='cell'){
   const c=g.cells[i],zone=g.cells.filter(a=>a.zone===c.zone);
   const bits=[location(i),zone.length+(zone.length===1?' space':' spaces')];
   if(c.owner>=0)bits.push(c.owner===g.me?'Your camp':api.nameOf(g.players[c.owner].pid));
   for(const edge of g.resources)if(edge.type!=='R'&&edge.ends.includes(i))bits.push(names[edge.type]);
   const berries=zone.reduce((n,k)=>n+k.berries,0);
   if(berries)bits.push(berries===1?'1 berry':berries+' berries');
   if(candidate)bits.push(candidate.path.length+' cards');
   badge.textContent=bits.join('  ·  ');badge.hidden=false;
   return;
  }
  const bounds=el('.dw-scene').getBoundingClientRect();
  peekCard.classList.toggle('dw-flip',e?.target?.tagName==='CANVAS'&&e.clientX>bounds.left+bounds.width/2);
  if(type==='board')peekCard.innerHTML=peek(i);
  else{
   const id=type==='story'?i:type==='market'?g.market[i]:null;
   const face=type==='terrain'?g.row[i]:type==='inspect'?me()?.hand?.[i]:null;
   if(!face&&!id)return;
   const desc=id?stories[id].points+' pt · '+stories[id].fire+' fire':cardName(face);
   peekCard.innerHTML='<div class="dw-peek-print">'+image(id||'TC-'+face)+'<div>'+(id?'<strong>'+tileName(id)+'</strong>':'')+'<span>'+desc+'</span></div></div>';
  }
  peekCard.hidden=false;
 }
 function draw(){
  if(!root||!g?.players)return;
  const active=document.activeElement,wasInside=root.contains(active);
  const lastFocus=wasInside?active.dataset.dw:'';
  const keyboard=wasInside&&active.matches(':focus-visible')&&!!lastFocus;
  showHover(null);
  root.classList.toggle('dw-reduced',set.reduced);
  root.classList.toggle('dw-training',!!lesson);
  root.classList.toggle('dw-expanded',expanded);
  nav();
  const dock=el('.dw-content'),opened=el('.dw-panel');
  const prior=opened.dataset.what,scroll=opened.scrollTop;
  const detailOpen=!!el('.dw-dest[open]');
  const panel=lesson?'':dialog;
  if(lesson){
   const demo=lesson.guide(),zh=set.zh;
   const note=offline?(zh?'練習不會變更存檔。':'Practice leaves your save untouched.'):
    zh?'僅供練習。房內遊戲會繼續進行。':'Practice only. Your room stays live.';
   dock.innerHTML=lessonMarkup(demo,zh,{button:B,image})+'<p class="dw-fine">'+note+'</p>';
   stage?.mark([],demo.pick,demo.targets.map(t=>({...t,number:demo.step+1})));
  }else if(setup){dock.innerHTML=setupPage();stage?.mark([],null)}
  else{
   dock.innerHTML=label(variants[g.opts.variant],(g.replay?'Replay '+g.rev:g.finalRound?'Last round':'Round '+g.round))+playerList()+(g.exhausted?'<p class="dw-news">No land remains. This round ends the game.</p>':'')+
   '<div class="dw-turn">'+(g.phase==='final'?'Final scores':g.replay?'Public replay':own()?'Your turn':g.me<0?'Spectator':'At the table')+
   (!g.replay&&g.phase!=='final'&&me()?.hand?.length?B('hand',icon('cards')+'Hand · '+me().count,'dw-pocket'):'')+'</div>'+action()+
   (g.phase!=='final'&&me()?.hand?'<div class="dw-inline-hand">'+hand()+'</div>':'')+(g.limit?'<p class="dw-fine">'+g.drawCount+' cards to the next event</p>':'')+
   '<div class="dw-footer">'+B('score','Scores')+B('log','Journal')+B('wave','Wave')+'</div>';
   if(detailOpen&&el('.dw-dest'))el('.dw-dest').open=true;
   const chosen=page==='place'?(manual?traceNext():routes().map(a=>a.path.at(-1))):curr('event').map(a=>a.k);
   stage?.mark(own()?chosen:[],pick);
  }
  dock.inert=!!panel;
  opened.hidden=!panel;opened.dataset.what=panel;
  opened.innerHTML=panel?tool('close','close','Close panel','dw-close')+showPanel():'';
  if(panel&&prior!==panel){
   if(!prior)restoreFocus=lastFocus;
   opened.scrollTop=0;
   if(!set.reduced)animate(opened,{translateX:[12,0],opacity:[.7,1],duration:165,ease:'outQuad'});
  }else if(panel)opened.scrollTop=scroll;
  const caption=el('.dw-caption');
  caption.hidden=!!lesson||mode==='board'||expanded;
  caption.textContent=setup?'RIVERWATCH   /   EXPEDITION LODGE':g.replay?'PUBLIC REPLAY  ·  '+g.rev:g.last?eventText(g.last,i=>api.nameOf(g.players[i]?.pid)||'Player'):'Drag to pan · Scroll or pinch to zoom';
  el('.dw-return').hidden=!g.replay||!!lesson;
  el('.dw-live').hidden=!lesson||offline||live.me<0||live.me!==live.turn;
  el('.dw-live').textContent=set.zh?'輪到你了 · 返回遊戲':'Your turn · Back to game';
  if(keyboard){
   const target=panel?opened:root;
   const cmd=prior!==panel?(panel?'close':restoreFocus):lastFocus;
   const btn=Array.from(target.querySelectorAll('button:not(:disabled)')).find(x=>x.dataset.dw===cmd&&!x.closest('[hidden],[inert]'));
   (btn||el('.dw-lesson .primary')||el('[data-dw="commit"]')||el('.dw-scene canvas'))?.focus({preventScroll:true});
  }
 }
 async function send(a,cover=false){
  if(busy||lesson||!a&&!cover||!own()&&!cover||g.replay||a?.kind==='anchor')return;
  busy=true;const result=await api.emit('pick',{action:a,cover,rev:g.rev,match:g.match});busy=false;
  if(!result?.ok)api.toast(result?.error||'That move was declined.');
 }
 function clear(){manual=false;pick=null;origin=-1;page='';dialog=''}
 function run(command){
  const [kind,k,x]=command.split(' '),j=+k,priorPick=pick;
  stage?.unlock();
  if(kind==='in'||kind==='out')return stage?.zoom(kind==='in'?1.23:1/1.23);
  if(kind==='pan')return stage?.pan(k);
  if(kind==='reset')return stage?.reset();
  if(lesson)return practice(command);
  if(kind==='expand'){expanded=!expanded;draw();el('[data-dw="expand"]')?.focus({preventScroll:true});return}
  if(!['cam','sound','motion','wave'].includes(kind)||k==='board')expanded=false;
  if(kind==='learn')return beginLesson();
  if(kind==='set'){
   config[k]=k==='size'?+x:k==='photo'?x==='true':x;
   if(k==='variant'&&x==='teams')config.size=4;
   if(config.size!==4&&config.variant==='teams')config.variant='base';
   if(config.size!==3||['downpour','volcano'].includes(config.variant))config.photo=false;
  }else if(kind==='resume')return api.resume();
  else if(kind==='start')return api.begin(config.size,config.variant,config.avatar,config.photo,config.difficulty);
  else if(kind==='cam'){
   if(k==='board'&&!setup)visit(Math.max(0,g.me));
   else{dialog='';returnView=null;view(k)}
  }
  else if(kind==='player')visit(j);
  else if(kind==='cycle')visit((focus+j+g.n)%g.n);
  else if(['help','tools','log','score','exit'].includes(kind)){dialog=kind}
  else if(kind==='close')closePanel();
  else if(kind==='room')return api.emit('toRoom');
  else if(kind==='again')return api.emit('again');
  else if(kind==='lang')change('zh',k==='zh');
  else if(kind==='live'){replay=null;returnView=null;g=live;clear();stage?.mute(set.mute);stage?.sync(g,true);api.refresh?.();view('map')}
  else if(kind==='rev'){if(j===live.rev)return run('live');api.send('dewan:history',g.match,j);return}
  else if(kind==='quality'){change('low');stage?.quality()}
  else if(kind==='motion'){change('reduced');stage?.sync(g,true)}
  else if(kind==='sound'){change('sound');stage?.unlock()}
  else if(kind==='mic'){stage?.mic(!stage.micOn);return}
  else if(kind==='mute'){set.mute=!set.mute;stage?.mute(set.mute)}
  else if(kind==='silence'){
   const id=g.players[j-1].pid;if(mutes.has(id))mutes.delete(id);else mutes.add(id);stage?.mutePlayer(id,mutes.has(id));
  }else if(kind==='wave')stage?.wave();
  else if(kind==='market'){
   const offer=curr('story').find(a=>a.k===j);
   if(offer&&own()){pick=offer;dialog=''}
   else if(j>=0){inspect=g.market[j];inspectSeat=g.me;dialog='inspect'}
  }else if(kind==='story'){inspect=k;inspectSeat=x===undefined?focus:+x;dialog='inspect'}
  else if(['inspect','hand','leaf'].includes(kind)){
   if(g.replay||setup||!me()?.hand?.length)return;
   const n=me().hand.length;
   if(kind==='hand'&&dialog==='hand')closePanel();
   else{
    if(kind==='inspect'&&me().hand[j])handIndex=j;
    else handIndex=(handIndex+n+(kind==='leaf'?j:0))%n;
    dialog='hand';
   }
  }
  else if(kind==='pay'){waiting=j;dialog='pay'}
  else if(kind==='change'){const pay=assign(j);if(pay)pick={...pick,pay};dialog=''}
  else if(kind==='cancel'){pick=null;manual=false}
  else if(kind==='place'){clear();page='place';if(mode!=='map')view('map')}
  else if(kind==='cards'){clear();if(!['map','cards'].includes(mode))view('map')}
  else if(kind==='trace'){manual=true;trace(origin<0?[]:[origin]);if(mode!=='map')view('map')}
  else if(kind==='undo')trace(pick.path.slice(0,-1));
  else if(kind==='auto'){manual=false;pick=null;origin=-1}
  else if(kind==='from'){origin=j;pick=null}
  else if(kind==='cell'&&own()){
   if(g.phase==='event'){dialog='';pick=curr('event').find(a=>a.k===j)}
   else if(g.phase==='play'&&(manual||curr('place').length)){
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
  }else if(kind==='terrain'){
   if(own()&&g.phase==='play'&&curr('take').length){
    const prior=pick;clear();
    if(prior?.kind==='anchor'&&Math.abs(j-prior.k)===1)pick=curr('take').find(a=>a.k===Math.min(j,prior.k));
    else if(prior?.kind!=='anchor'||prior.k!==j)pick={kind:'anchor',k:j};
   }else{dialog='inspect';inspect=g.row[j]}
  }else if(kind==='cover')return send(null,true);
  else if(kind==='commit')return send(pick);
  else if(kind==='use')return send(g.moves[j]);
  else if(kind==='skip')return send(curr('skip')[0]);
  if(pick&&pick!==priorPick)stage?.feedback(['cell','from'].includes(kind)?'pick':'leaf');
  draw();
  if(['cell','market','terrain','place','trace','undo'].includes(kind)){
   const panel=el('.dw-content'),target=panel.querySelector('[data-dw="commit"]')||panel.querySelector('.dw-dest,.dw-paths');
   if(target&&target.getBoundingClientRect().bottom>panel.getBoundingClientRect().bottom)
    panel.scrollTop+=target.getBoundingClientRect().bottom-panel.getBoundingClientRect().bottom+18;
  }
 }
 function reset(){
  lesson=null;returnView=null;lessonView=null;seen=null;expanded=false;
  stage?.dispose();stage=null;root?.remove();root=null;
 }
 function render(main,st){
  if(stopped)return;
  const before=live;
  live=st.game;
  if(live.phase==='private'){
   reset();main.innerHTML='<div class="dw-private"><h2>Private table</h2><p>The group will return to the lobby after the match.</p>'+(live.cover?'<button data-act="dw-cover">Ask a bot to move</button>':'')+(api.isHost()?'<button data-act="dw-room">Return to room</button>':'')+'</div>';return;
  }
  // A departing seat can become a spectator without a new move revision.
  // Rebuild on that boundary to clear any private card meshes and HUD.
  const fresh=!root?.isConnected||before?.match!==live.match||before?.me!==live.me;
  if(fresh){reset();replay=null;mode=api.setup?'seat':'map';handIndex=0;clear()}
  const start=setup;setup=!!api.setup;g=replay||live;
  if(fresh||start!==setup||(!replay&&g.rev!==before.rev)){
   const keep=dialog;clear();
   if(!fresh&&['tools','help','exit','score','participant'].includes(keep))dialog=keep;
   if(g.phase==='play'&&!curr('take').length&&curr('place').length)page='place';
   if(!lesson&&el('.dw-content'))el('.dw-content').scrollTop=0;
   if(!fresh&&start!==setup&&!setup)view('map');
   if(own()&&!dialog&&g.phase==='event'&&mode!=='map')view('map');
   if(own()&&!dialog&&g.phase==='store'&&mode!=='board')view('board');
  }
  if(!fresh){if(!lesson)stage?.sync(g);draw();return}
  focus=Math.max(0,g.me);
  main.innerHTML=`<section class="dw"><header class="dw-top"></header>
   <div class="dw-scene"><div class="dw-loading">Opening Riverwatch…</div>
    <div class="dw-caption" role="status"></div><div class="dw-cellinfo" hidden></div>
    <div class="dw-peek" aria-hidden="true" hidden></div><div class="dw-pin" aria-hidden="true" hidden></div>
    <div class="dw-return" hidden>${B('live','Back to live table','primary')}</div>
    <button type="button" class="dw-live" data-dw="lesson end" hidden></button>
    <div class="dw-rail" role="group" aria-label="Table controls"></div>
   </div>
   <aside aria-label="Expedition"><div class="dw-content"></div><div class="dw-panel" hidden></div></aside></section>`;
  root=main.querySelector('.dw');
  root.onclick=e=>{const btn=e.target.closest('[data-dw]');if(btn&&!btn.disabled)run(btn.dataset.dw)};
  root.onpointerover=e=>{if(e.pointerType==='mouse'&&e.target.closest('aside'))showHover(targetFor(e.target.closest('[data-dw]')),e)};
  root.onpointerout=e=>{if(e.target.closest('aside')&&!e.relatedTarget?.closest?.('aside'))showHover(null)};
  root.onfocusin=e=>{if(e.target.matches(':focus-visible'))showHover(targetFor(e.target))};
  root.onfocusout=()=>showHover(null);
  const host=el('.dw-scene');
  const loaded=err=>{
   const label=host.querySelector('.dw-loading');
   if(!label)return;
   if(!err){label.remove();return}
   stage=null;root.classList.add('dw-fallback');
   label.textContent='3D preview unavailable. You can still play from the action panel.';
   draw();
  };
  function click(kind,id,seat){
   const cmd=kind==='board'&&!lesson?'player':kind;
   run(cmd+' '+id+(seat!=null?' '+seat:''));
   if(kind==='cell'&&!lesson)showHover({type:kind,id});
  }
  try{stage=mount(host,api,g,set,click,loaded,draw,showHover)}catch(err){console.error(err);loaded(err)}
  draw();
 }
 api.on('dw-room',()=>api.emit('toRoom'));
 api.on('dw-cover',()=>api.emit('pick',{match:live.match,rev:live.rev,cover:true}));
 api.subscribe('dewan:frame',frame=>{
  if(!frame||frame.match!==live?.match||!frame.replay||!root||lesson)return;
  clear();returnView=null;replay=frame;g=frame;stage?.mic(false);stage?.mute(true);stage?.sync(g,true);draw();
 });
 hotkeys(api,()=>root?.isConnected&&{
  table:root,map:mode==='map',hand:dialog==='hand'&&!lesson,back:lesson?'lesson end':expanded?'expand':dialog?'close':pick?'cancel':g.replay?'live':'cam map'
 },run);
 return {render,settings,paused:()=>!!replay||!!lesson,stop(){stopped=true;reset()},myMove:st=>st?.game?.turn>=0&&st?.game?.turn===st?.game?.me?'Your turn in Dewan':''};
}
