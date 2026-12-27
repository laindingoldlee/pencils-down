import {tableUI,icon} from './interface.mjs';
import {unitOrders,nextOrder,orderMarkup} from './orders.mjs';
import {lessonSteps,lessonView} from './lesson.mjs';

// One match owns the canvas and its camera. Replacing a server snapshot can
// update the hand and action strip without discarding someone's viewpoint.
export function controls(A,bindings){
  const {act,choice,names,open,send,player,phaseLabels,help,front,effect,result,onCard,onSpace,lab,ix,describe}=bindings;
  const ui=tableUI(A,bindings),{button,pane}=ui,{esc}=A;
  const reduced=!!A.S.lowMotion||matchMedia('(prefers-reduced-motion: reduce)').matches;
  const preferences={quality:'high',reduced,sound:true,mute:false,zh:false};
  try{Object.assign(preferences,JSON.parse(localStorage.getItem('dune.3d')||'{}'))}catch{}
  if(reduced)preferences.reduced=true;
  const save=()=>{try{localStorage.setItem('dune.3d',JSON.stringify(preferences))}catch{}};
  const muted=new Set();
  let current,match,stage,root,hud,controller,selection=[],replay=null,mode='board',fallback=false,hidden=false;
  let wanted=null,loading=false,lastView=null,lesson=null,demo=null,returnPose=null,suspended=null;
  let pending=null,activeEffect=null,groupKey='',factions=[],noticeTimer=0,peek=null,lastLayout={},reader=0;
  const live=()=>A.st.game;
  const displayed=()=>demo||replay||current;
  const seat=g=>g.players.find(p=>p.pid===A.st.you);
  const own=g=>g.turn===A.st.you;
  const check=key=>preferences[key]?'On':'Off';
  const panel=(k,name,cls='')=>act('panel',name,k,cls);
  const eye=(k,name)=>act('look',name,k,mode===k?'du-on':'');
  const move=(m,name,cls='du-main')=>choice(m,name||esc(m.label),cls);
  const disabled=()=>!!replay||!!lesson||!stage;
  const view=k=>{if(!stage)return;if(k==='seat'||k==='board')hidden=false;stage.view(k)};
  const cameraLabel=v=>{mode=v;update()};
  const conceal=()=>{if(peek){peek.hidden=true;peek.replaceChildren()}};
  function choose(kind,key){
    if(kind==='view')return view(key);
    if(kind==='unit'&&pending&&pending.now.kind==='deploy'){
      const keyName=key.kind==='dreadnought'?'ships':'troops';
      adjustOrder(keyName,key.zone==='preview'?-1:1);return true;
    }
    if(replay)return;
    if(lesson){
      if(kind==='card')return lessonCard(+key);
      if(kind==='space'&&key==='Arrakeen'&&demo.lesson==='city')return nextLesson();
      if(kind==='offer'&&key==='reserve liaison'&&demo.lesson==='buy')return nextLesson();
      if(kind==='tile'&&demo.lesson==='ix'){showTechnology(+key);return}
      return;
    }
    switch(kind){
      case 'card':onCard(key);break;
      case 'space':onSpace(key);break;
      case 'offer':open('offer:'+key);break;
      case 'draft':open('draft:'+key);break;
      case 'tile':open('tile:'+key);break;
      case 'panel':open(key);break;
    }
  }
  function resetOrder(){
    pending=null;stage?.preview(null);
  }
  function ordersFor(g){
    const key=[g.match,A.st.you,g.rev,g.lesson||'',g.replay?'r':'l'].join(':');
    if(key!==groupKey){
      resetOrder();groupKey=key;factions=[];activeEffect=null;
    }
    const indices=g.queue.map((_,i)=>i).filter(i=>g.moves.some(m=>m.kind==='effect'&&m.index===i));
    if(!indices.includes(activeEffect))activeEffect=indices[0]??null;
    if(!pending&&own(g)&&seat(g)&&!g.replay){
      const group=unitOrders(g.moves,activeEffect);
      const lone=group?.options[0].choices;
      if(group&&!(group.options.length===1&&lone.length===1&&!lone[0].troops&&!lone[0].ships&&lone[0].kind==='deploy')){
        pending={group,option:group.options[0],now:group.initial};
      }
    }
    return indices;
  }
  function showOrder(p,menu=''){
    return orderMarkup({option:pending.option,current:pending.now,options:pending.group.options,p,act,icon,menu,lesson:!!lesson,zh:!!lesson&&preferences.zh});
  }
  function adjustOrder(key,by){
    if(!pending)return;
    const next=nextOrder(pending.option,pending.now,key,by);
    if(!next)return;
    pending.now=next;stage?.cue(by>0?'adjust':'back');
    if(fallback)A.render();else update();
  }
  function preview(){
    if(!stage)return;
    const row=pending?.now;
    stage.preview(row?.kind==='deploy'&&row.troops+row.ships?{pid:A.st.you,troops:row.troops,ships:row.ships}:null);
  }
  function phrase(g,p){
    if(lesson)return preferences.zh?'練習桌面 · 不影響對局':'Practice · No moves sent';
    if(replay)return 'Move '+g.rev+' / '+live().rev;
    if(g.phase==='final')return 'Final scores';
    if(!own(g))return (p?'':'Watching · ')+(phaseLabels[g.phase]||'Choosing');
    if(g.phase==='draft'){
      const hasSeat=g.moves.some(m=>m.kind==='seat'),hasLeader=g.moves.some(m=>m.kind==='leader');
      return hasSeat&&hasLeader?'Choose a seat or a leader':hasSeat?'Choose your seat':'Choose a leader';
    }
    if(pending)return pending.now.kind==='deploy'?'Choose your forces':'Choose your units';
    if(g.queue.length)return 'Resolve an effect';
    if(g.phase==='agent'){
      if(!selection.length)return g.moves.some(m=>m.kind==='place')?'Play a card or reveal your hand':'Reveal your hand';
      return matches(g).length?'Choose a highlighted space':'Choose a Graft partner';
    }
    if(g.phase==='buy')return 'Acquire cards or finish your reveal';
    if(g.phase==='resolve')return 'Resolve your turn';
    if(g.phase==='secret')return 'Choose two secret factions';
    return phaseLabels[g.phase]||'Your choice';
  }
  function matches(g){
    return g.moves.filter(m=>m.kind==='place'&&selection.length===m.indices.length&&selection.every(i=>m.indices.includes(i)));
  }
  function effectStrip(g,indices,more){
    if(!indices.length)return '';
    const tabs=indices.length>1?'<div class="dc-tabs">'+indices.map(i=>act('effect',effect(g.queue[i],true),i,
      i===activeEffect?'du-on':'',false,'aria-pressed="'+(i===activeEffect)+'"')).join('')+'</div>':'';
    if(pending)return tabs+showOrder(seat(g),more);
    const choices=g.moves.filter(m=>m.kind==='effect'&&m.index===activeEffect);
    const title=effect(g.queue[activeEffect]);
    const tile=choices.some(m=>m.tile!=null),research=choices.some(m=>m.key==='research');
    const items=choices.filter(m=>m.tile==null&&!m.skip);
    const skip=choices.find(m=>m.skip);
    const extra=tile?panel('ix',icon('tech')+' Choose technology','du-main'):
      research?panel('lab',icon('lab')+' Research path','du-main'):'';
    const decisions=research?'':items.length>4?panel('effect',items.length+' choices '+icon('next',16),'du-main'):
      items.map((m,i)=>move(m,esc(m.label)+(m.reward?' · '+effect(m.reward):''),!extra&&!i?'du-main':'')).join('');
    return tabs+'<strong>'+title+'</strong><div class="dc-decisions">'+extra+decisions+
      (skip?move(skip,'Skip','dc-subtle'):'')+'</div>';
  }
  function context(g,p,indices){
    if(replay)return '<small>'+esc(g.log?.[0]?.text||'Opening position')+'</small>'+
      button('step',-1,'left','Earlier move','', '',g.rev<=live().earliest)+button('step',1,'right','Next move','','',g.rev>=live().rev)+
      act('live','Return live','','du-main');
    if(g.phase==='final')return panel('result','Final scores','du-main');
    if(!own(g))return (g.cover?act('cover','AI covers one choice','','du-main'):'')+
      '<span class="dc-status">'+(p?'Waiting for ':'Watching · ')+names(g.turn)+'</span>';
    if(g.phase==='draft'){
      const seats=g.moves.filter(m=>m.kind==='seat'),leaders=g.moves.some(m=>m.kind==='leader');
      const dice=g.opts.draft==='dice';
      return '<strong>'+(dice?'Roll order':'Reverse draft')+'</strong>'+
        '<p>'+(dice?g.draftOrder.map(id=>names(id)+' '+g.players.find(q=>q.pid===id).roll.join('·')).join(' / '):'Last seat chooses first')+'</p>'+
        '<div class="dc-draft-picks">'+seats.map(m=>move(m,'Seat '+m.seat,'dc-seat-pick')).join('')+
        (leaders?panel('leaders','Browse leaders '+icon('next',15),'du-main'):'')+'</div>';
    }
    const more=g.moves.some(m=>['plot','activate','atomics','release'].includes(m.kind))?
      pane('other','more','Other actions','dc-subtle'):'';
    if(g.phase==='secret'){
      const picked=g.moves.find(m=>m.factions&&m.factions.every(f=>factions.includes(f)));
      return '<strong>Masterstroke</strong><div class="dc-factions">'+g.groups.slice(0,4).map((name,i)=>
        act('faction',esc(name),i,'dc-faction dc-f'+i+(factions.includes(i)?' du-on':''),false,'aria-pressed="'+factions.includes(i)+'"')).join('')+
        '</div>'+choice(picked,'Confirm','du-main');
    }
    if(g.phase==='agent'&&!g.queue.length){
      if(selection.length)return button('reset','','undo','Deselect cards','dc-subtle')+
        (matches(g).length?panel('places','Destinations '+icon('next',16),'dc-subtle'):'<span>Graft</span>');
      return more+g.moves.filter(m=>m.kind==='reveal').map(o=>act('reveal','Reveal hand '+icon('next',16),o.move,'du-main')).join('');
    }
    const effects=effectStrip(g,indices,more);
    if(pending)return effects||showOrder(p,more);
    const direct=g.moves.filter(m=>!['effect','place','plot','activate','atomics','release','buy','forces'].includes(m.kind));
    const buy=g.moves.some(m=>['buy','forces'].includes(m.kind));
    const extras=buy?panel('acquire',icon('market')+' Market','dc-secondary'):'';
    return effects+(g.phase==='buy'&&!effects?'<small>'+p.persuasion+' persuasion'+(g.opts.imm?' · '+p.specimen+' specimens':'')+'</small>':'')+
      '<div class="dc-decisions">'+more+extras+(direct.length>4?panel('decide',direct.length+' choices '+icon('next',16),'du-main'):
      direct.map((m,i)=>m.kind==='done'&&buy?act('end-buy','Finish reveal',m.move,'du-main'):move(m,esc(m.label),i?'':'du-main')).join(''))+'</div>';
  }
  function compass(g,p){
    if(g.phase==='draft'||lesson||replay)return '';
    const command=(key,id,name)=>button('panel',key,id,name,'dc-map-link','<span>'+name+'</span>');
    return '<nav class="dc-links" aria-label="Table areas">'+
      command('acquire','market','Market')+
      (g.opts.ix?command('ix','tech','Ix'):'')+
      (g.opts.imm?command('lab','lab','Research'):'')+
      (p?command('intrigue','intrigue','Intrigue '+p.intrigueSize):'')+'</nav>';
  }
  function conflict(g){
    if(!g.conflict||lesson||replay)return '';
    const c=g.conflict;
    return act('panel',icon('sword',22)+'<span><small>Conflict '+['','I','II','III'][c.tier]+'</small><strong>'+esc(c.name)+'</strong></span>',
      'conflict','dc-conflict');
  }
  function update(){
    if(!hud||!current||!root?.isConnected)return;
    const g=displayed(),p=seat(g),draft=g.phase==='draft';
    const indices=ordersFor(g);
    const states={collapsed:hidden,guide:!!lesson,compact:hidden||!!replay,orders:!!pending};
    lastLayout=states;
    root.classList.toggle('dc-reduced',!!preferences.reduced);
    root.classList.toggle('dc-reading',!!replay);
    root.classList.toggle('dc-learning',!!lesson);
    root.classList.toggle('dc-drafting',draft);
    root.classList.toggle('dc-planning',!!pending);
    root.dataset.view=mode;
    stage?.layout(states);
    preview();conceal();
    const mic=stage?.crew.micOn?'<div class="dc-mic">'+act('microphone','Mic live · Stop')+'</div>':'';
    const back=mode==='focus'?button('unfocus','','left','Back to previous view','dc-back-view',
      lesson&&preferences.zh?'返回':'Back'):'';
    const content=hidden?'<div class="dc-show">'+button('clean','','eye','Show controls')+'</div>'+mic+back:
      ui.header(g,phrase(g,p),lesson,replay,!!lesson&&preferences.zh)+
      (!lesson&&!replay?ui.roster(g,p,false):'')+
      ui.cameras(g,mode,lesson,replay)+back+conflict(g)+compass(g,p)+
      (!replay&&(!lesson||['card','city','reveal'].includes(g.lesson))?ui.hand(g,p,lesson?(g.lesson==='city'?[0]:[]):selection,!!lesson):'')+
      (lesson?lessonMarkup():('<section class="dc-action'+(indices.length?' dc-resolve':'')+'" aria-label="Current decision">'+context(g,p,indices)+'</section>'))+
      (loading?'<div class="dc-loading" role="status">'+icon('sun',42)+'<span>Preparing the table</span></div>':'')+mic;
    const left=hud.querySelector('.dc-fan')?.scrollLeft||0;
    if(hud._last!==content){
      A.keepFocus(hud,()=>{hud.innerHTML=content});
      hud._last=content;
      const fan=hud.querySelector('.dc-fan');if(fan&&left)fan.scrollLeft=left;
    }
  }
  function ownCards(g){
    const p=seat(g);
    if(!p?.hand||lesson||replay)return [];
    return p.reveal?.length?p.reveal:p.hand;
  }
  function readAt(i){
    const cards=ownCards(live());
    if(!cards.length||!stage)return;
    reader=((i%cards.length)+cards.length)%cards.length;
    open('reader');
  }
  function content(key,g){
    const me=seat(g);
    if(key==='reader'){
      const ids=ownCards(g),id=ids[reader];
      if(!id||!g.cards[id])return '<h2>No cards to read</h2>';
      const shown=me.reveal?.length,selected=selection.includes(reader);
      const legal=!shown&&g.moves.some(m=>m.kind==='place'&&m.indices.includes(reader));
      return '<div class="dc-reader"><div>'+front(g.cards[id])+'</div><div class="dc-card-text">'+
        '<small>'+(shown?'Revealed cards':'Your hand')+' · '+(reader+1)+' / '+ids.length+'</small>'+
        '<h2 aria-live="polite">'+esc(g.cards[id].name)+'</h2><p>'+esc(describe(g,id).split('\n').slice(1).join('\n'))+'</p>'+
        (selected?'<small>Selected</small>':'')+
        '<footer>'+button('leaf','-1','left','Previous card','','',ids.length<2)+
        button('leaf','1','right','Next card','','',ids.length<2)+act('close','Back')+'</footer>'+
        (legal?act('read-select',selected?'Deselect card':'Select card',reader,'du-main'):'')+'</div></div>';
    }
    if(key==='camera')return '<h2>Camera</h2><p>Drag to pan. Pinch or scroll over a spot to magnify it. Right-drag to orbit, or hold on an object to inspect. B fits the board.</p>'+
      '<div class="dc-camera-grid">'+[['board','fit','Fit board · B'],['surface','surface','Map only'],['survey','table','Whole table · F'],
        ['seat','seat','My seat · S'],['hand','hand','My hand · H'],['market','market','Market · M'],['battle','sword','Conflict · C'],
        ...(g.opts.ix?[['tech','tech','Technology']]:[]),...(g.opts.imm?[['research','lab','Research'],['lab','deck','Tleilaxu Row']]:[]),
        ['angle','tilt','Side view'],['room','compass','Chamber · R']].map(([k,id,label])=>ui.toggle(id,k,label,k===mode)).join('')+'</div>'+
      '<h3>Move the view</h3><div class="dc-pad">'+['left','up','down','right'].map(dir=>button('nudge',dir,dir,'Pan '+dir)).join('')+
      button('nudge','ccw','undo','Rotate left')+button('nudge','cw','undo','Rotate right','dc-flip')+
      button('nudge','tilt','tilt','Tilt or straighten')+button('zoomer','.8','minus','Zoom out')+button('zoomer','1.25','plus','Zoom in')+'</div>'+
      '<p>Close this panel to see the new framing. When the table has focus, use the arrow keys to pan and [ or ] to orbit.</p>';
    if(key==='settings3')return '<h2>Table controls</h2><h3>View</h3>'+panel('camera','Camera views')+
        eye('board','Fit board')+eye('seat','My seat')+act('clean','Hide controls')+
        '<h3>Sound &amp; motion</h3>'+act('pref','Piece sounds · '+check('sound'),'sound')+
        act('pref','Reduce motion · '+check('reduced'),'reduced')+act('pref','Quality · '+preferences.quality,'quality')+
        (me&&!replay&&!A.practice?'<h3>Seat voice</h3>'+act('microphone',stage?.crew.micOn?'Stop mic':'Enable mic','','',disabled())+
          act('pref',preferences.mute?'Unmute table':'Mute table','mute')+act('wave','Wave','','',disabled()||!me.seat):'')+
        '<h3>Game</h3>'+panelButtons(g);
    if(key==='players')return '<h2>At the table</h2>'+g.players.map(p=>'<div class="dc-person">'+player(g,p)+
      (!p.rival&&p.seat?eye('seat-'+p.seat,'View seat '+p.seat):'')+
      (!replay&&!A.practice&&!p.rival&&me&&p!==me&&!A.player(p.pid)?.bot?act('silence',muted.has(p.pid)?'Unmute':'Mute',p.pid):'')+'</div>').join('');
    if(key==='forces')return '<h2>Reclaimed Forces</h2>'+front(g.cards.forces)+'<p>Spend 3 specimens</p>'+g.moves.filter(m=>m.kind==='forces').map(m=>move(m)).join('');
    if(key==='result')return result(g);
    if(key==='places')return '<h2>Send an agent</h2>'+matches(g).map(m=>move(m,esc(m.space)+(m.detail?' · '+esc(m.detail):''))).join('');
    if(key==='acquire')return ui.market(g,me);
    if(key==='ix')return '<h2>Rise of Ix</h2>'+ix(g);
    if(key==='lab')return '<h2>Immortality</h2>'+lab(g);
    if(key==='effect')return '<h2>'+effect(g.queue[activeEffect])+'</h2>'+g.moves.filter(m=>m.kind==='effect'&&m.index===activeEffect)
      .map(m=>move(m,esc(m.label)+(m.reward?' · '+effect(m.reward):''),'')).join('');
    if(key==='decide')return '<h2>'+esc(help[g.phase]||phaseLabels[g.phase])+'</h2>'+g.moves.filter(m=>!['effect','place','plot','activate','atomics','release','buy','forces'].includes(m.kind)).map(m=>move(m,esc(m.label),'')).join('');
    if(key==='other')return '<h2>Other actions</h2>'+g.moves.filter(m=>['plot','activate','atomics','release'].includes(m.kind)).map(m=>
      m.kind==='atomics'?act('confirm','Family Atomics',m.move,'du-back'):move(m,(m.kind==='plot'?'Play ':m.kind==='activate'?'Use ':'')+esc(m.label),'')).join('');
    if(key==='end-buy')return '<h2>Finish your reveal?</h2><p>You can still acquire a card. Leftover persuasion expires when you finish.</p>'+
      panel('acquire','View market')+move(g.moves.find(m=>m.kind==='done'),'Finish reveal');
    if(key==='reveal')return '<h2>Reveal your hand?</h2><p>You have '+me.agents+' available agent'+(me.agents>1?'s':'')+'. Revealing now ends your agent turns for this round.</p>'+
      act('close','Go back')+move(g.moves.find(m=>m.kind==='reveal'),'Reveal now');
    if(key==='leaders')return '<h2>Choose a leader</h2><div class="dc-leaders">'+g.roster.map(l=>{
      const owner=g.players.find(p=>p.leader===l.id);
      return act('panel',front(l)+'<b>'+esc(l.name)+'</b><small>'+(owner?'Chosen by '+names(owner.pid):esc(l.passive))+'</small>','draft:'+l.id,'dc-lot',!!owner);
    }).join('')+'</div>';
    if(key.startsWith('draft:')){
      const l=g.roster.find(q=>q.id===key.slice(6)),m=g.moves.find(o=>o.leader===l.id);
      return '<h2>'+esc(l.name)+'</h2>'+front(l)+'<p>'+esc(l.passive)+'</p><p>Signet · '+effect(l.ring)+'</p>'+(m?move(m,'Choose '+esc(l.name)):'');
    }
    if(key.startsWith('tile:')){
      const i=Number(key.slice(5)),t=g.stacks[i]?.tile;
      if(!t)return '<h2>Empty stack</h2>';
      return '<h2>'+esc(t.name)+'</h2>'+front(t)+'<p>'+t.cost+' spice · '+(t.passive?esc(t.passive):effect(t.active))+'</p>'+
        (t.gain?'<p>On acquisition · '+effect(t.gain)+'</p>':'')+g.moves.filter(m=>m.tile===i).map(m=>move(m)).join('');
    }
    if(key==='guide')return '<h2>Learn at the table</h2><p>Practice a turn with a sample hand. Send an agent, commit troops, reveal and buy. Your live game continues in the background.</p>'+
      act('lesson-start','Begin tutorial','en','du-main',!me||disabled())+act('lesson-start','開始教學','zh','',!me||disabled())+
      (!me?'<p>Take a seat to try the interactive lesson.</p>':'')+'<h3>Reference</h3>'+panel('rules','Game rules')+panel('camera','Camera &amp; shortcuts');
    return null;
  }
  function panelButtons(g){
    return (!replay?panel('guide','Tutorial')+panel('rules','Rules')+act('step','Public replay',-1,'',!g.rev)+act('flat','Accessible view'):'')+
      (A.isHost()?panel('exit','Return to room'):'');
  }
  // The lesson uses this same canvas with a disposable view. Its only
  // outbound operation is to restore the user's local camera at the end.
  function lessonMarkup(){
    const zh=preferences.zh,chapters=lessonSteps(demo.opts),step=chapters[lesson.at],id=step[0];
    const action=(en,cn,cls='du-main')=>act('lesson-next',zh?cn:en,'',cls);
    const footer={
      start:()=>action('Try a turn','開始練習'),
      card:()=>act('lesson-card',zh?'選擇偵察牌':'Select Reconnaissance',0,'du-main'),
      city:()=>action('Send to Arrakeen','派往 Arrakeen'),
      deploy:()=>showOrder(seat(demo)),
      reveal:()=>action('Reveal hand','展示手牌'),
      buy:()=>action('Acquire Arrakis Liaison','獲得 Arrakis Liaison'),
      fight:()=>action('Continue','繼續'),
      ix:()=>{
        const t=demo.stacks[lesson.tile??0].tile;
        return act('lesson-tile',front(t)+'<small aria-live="polite">'+t.name+' · '+t.cost+' '+(zh?'香料':'spice')+'</small>','','dc-sample')+action('Continue','繼續');
      },
      imm:()=>action('Continue','繼續'),
      finish:()=>act('lesson-start',zh?'重新練習':'Restart',zh?'zh':'en')+act('lesson-exit',zh?'回到對局':'Return to game','','du-main')
    };
    return '<aside class="dc-lesson" aria-label="Practice tutorial"><div class="dc-progress"><span>'+(zh?'教學':'Tutorial')+
      ' · '+(lesson.at+1)+' / '+chapters.length+'</span>'+act('lesson-language',zh?'EN':'繁中')+'</div>'+
      '<h2 aria-live="polite">'+step[zh?4:2]+'</h2><p>'+step[zh?5:3]+'</p><div class="dc-try">'+footer[id]()+'</div>'+
      '<div class="dc-lesson-nav">'+button('lesson-back','','left',zh?'上一步':'Previous step','',zh?'上一步':'Back',!lesson.at)+
      (id==='finish'?'':action('Skip step','略過','dc-skip'))+'</div></aside>';
  }
  function showLesson(at){
    if(!lesson||!stage)return;
    const chapters=lessonSteps(lesson.base.opts);
    if(at>=chapters.length)return endLesson();
    lesson.at=Math.max(0,at);lesson.tile=0;resetOrder();groupKey='';
    demo=lessonView(lesson.base,A.st.you,lesson.at,lesson.troops);
    stage.sync(demo,demo.lesson==='city'?[0]:[],{guide:true,orders:demo.lesson==='deploy'});
    stage.view(chapters[lesson.at][1]);update();
  }
  function nextLesson(){if(lesson)showLesson(lesson.at+1)}
  function showTechnology(i){
    if(demo?.lesson!=='ix'||!demo.stacks[i]?.tile)return;
    lesson.tile=i;stage.cue('select');stage.view('technology-'+i);update();
  }
  function lessonCard(i){
    if(demo?.lesson==='card'&&i===0){stage.cue('select');nextLesson()}
    else if(demo?.lesson==='card')A.toast(preferences.zh?'請選發亮的偵察牌。':'Choose the highlighted Reconnaissance card.');
  }
  // The lesson and public replay each have their own choices. Restore a
  // private draft only when the very same live decision is still pending.
  function pauseChoice(){
    suspended={pose:stage.save(),rev:current.rev,pending,activeEffect,groupKey,factions,returnPose};
    resetOrder();returnPose=null;groupKey='';factions=[];activeEffect=null;
  }
  function resumeChoice(){
    const saved=suspended;suspended=null;
    resetOrder();groupKey='';
    if(saved?.rev===current.rev){
      ({pending,activeEffect,groupKey,factions,returnPose}=saved);
    }
    stage.sync(current,selection,{orders:!!pending,compact:hidden,collapsed:hidden});
    if(saved)stage.restore(saved.pose);
    open('');
  }
  function endLesson(){
    if(!lesson||!stage)return;
    lesson=demo=null;resumeChoice();
  }
  A.on('du-guide',()=>{if(!lesson&&!replay)open('guide')});
  A.on('du-read',()=>readAt(selection.at(-1)??0));
  A.on('du-leaf',(_,k)=>readAt(reader+Number(k)));
  A.on('du-read-select',(_,k)=>{
    const g=live();
    if(+k!==reader||!ownCards(g)[reader]||seat(g).reveal?.length||
       !g.moves.some(m=>m.kind==='place'&&m.indices.includes(reader)))return;
    open('');onCard(reader);
  });
  A.on('du-unfocus',()=>stage?.leaveInspection());
  A.on('du-lesson-start',(_,lang)=>{
    if(!stage||replay||!seat(current)?.hand)return;
    if(stage.crew.micOn)stage.crew.mic(false);
    if(!lesson){
      wanted=null;pauseChoice();
      lesson={base:current,troops:1,at:0};
    }
    lesson.troops=1;preferences.zh=lang==='zh';save();showLesson(0);open('');
  });
  A.on('du-lesson-language',()=>{preferences.zh=!preferences.zh;save();update()});
  A.on('du-lesson-next',nextLesson);
  A.on('du-lesson-card',(_,k)=>lessonCard(+k));
  A.on('du-lesson-back',()=>lesson&&showLesson(lesson.at-1));
  A.on('du-lesson-exit',endLesson);
  A.on('du-lesson-tile',()=>{if(lesson)showTechnology((lesson.tile+1)%3)});
  function stop(){
    clearTimeout(noticeTimer);
    const old=controller;
    controller=null;match=null;root=null;hud=null;current=null;replay=null;wanted=null;
    lastView=lesson=demo=returnPose=peek=pending=null;groupKey='';lastLayout={};
    selection=[];factions=[];reader=0;activeEffect=null;mode='board';hidden=false;suspended=null;
    old?.abort();stage?.dispose();stage=null;loading=false;
  }
  function announce(g,old){
    if(!old||g.rev!==old.rev+1||g.replay||lesson||hidden||!stage||g.phase==='final')return;
    const conflict=g.round&&g.round!==old.round&&g.conflict;
    const message=conflict?esc(g.conflict.name):g.turn!==old.turn&&own(g)?'Your turn':'';
    if(!message)return;
    const el=root.querySelector('.dc-event');
    clearTimeout(noticeTimer);
    el.innerHTML='<span>'+icon(conflict?'sword':'sun',24)+(conflict?'Conflict · '+g.round:'Round '+g.round)+'</span><strong>'+message+'</strong>';
    el.classList.remove('show');
    if(!preferences.reduced){void el.offsetWidth;el.classList.add('show')}
    noticeTimer=setTimeout(()=>{el.classList.remove('show');el.textContent=''},1650);
  }
  function sync(g,old){
    if(!stage||lesson||replay)return;
    const previousOrder=!!pending;ordersFor(g);
    const enter=pending?.now.kind==='deploy'&&!previousOrder&&own(g);
    if(enter&&!returnPose)returnPose=stage.save();
    const layout={...lastLayout,orders:!!pending,collapsed:hidden,guide:false,compact:hidden};
    stage.sync(g,selection,layout);
    if(enter){
      stage.view('battle');
    }else if(!pending&&returnPose){
      const pose=returnPose;returnPose=null;stage.restore(pose);
    }
    announce(g,old);
  }
  function render(main,g,items){
    if(fallback){current=g;ordersFor(g);return false}
    if(match!==g.match||!root?.isConnected){
      stop();hidden=false;loading=true;match=g.match;
      controller=new AbortController();
      const {signal}=controller;
      main.innerHTML='<section class="du dc"><div class="dc-stage">'+
        '<svg class="dc-aim" hidden aria-hidden="true"><path/><path/><circle r="8"/></svg><span class="dc-tip" hidden></span>'+
        '<span class="dc-marker" aria-hidden="true" hidden></span></div>'+
        '<div class="dc-hud"></div><aside class="dc-event" role="status"></aside><div class="dc-peek" hidden></div>'+
        '<dialog id="du-dialog" aria-label="Table details"></dialog></section>';
      root=main.querySelector('.dc');hud=root.querySelector('.dc-hud');peek=root.querySelector('.dc-peek');
      const host=root.querySelector('.dc-stage');
      function fail(err){
        if(signal.aborted)return;
        console.error('Dune 3D',err);fallback=true;stop();A.toast('3D unavailable. Opening accessible controls.');A.render();
      }
      function peekAt(e){
        if(e.pointerType==='touch'||!peek||root.querySelector('dialog[open]'))return;
        if(e.type==='focusin'&&!e.target.matches(':focus-visible'))return;
        if(e.type==='pointerover'&&e.target.closest('.dc-card.chosen'))return;
        const target=e.target.closest('.dc-card,.dc-player');
        if(!target||target.disabled||!target.isConnected)return;
        ui.guidePreview(peek,target,displayed());
      }
      for(const type of ['pointerover','focusin'])hud.addEventListener(type,peekAt,{signal});
      for(const type of ['pointerout','focusout','pointerdown','scroll'])hud.addEventListener(type,conceal,{signal,capture:true});
      import('./stage.mjs').then(({mount})=>signal.aborted?null:mount({host,api:A,g,pid:A.st.you,preferences,choose,mode:cameraLabel,
        inspectInfo:ui.inspectInfo,onMicChange:()=>{if(!signal.aborted)update()},signal,fail})).then(s=>{
        if(signal.aborted){s?.dispose();return}
        stage=s;loading=false;if(preferences.mute)stage.crew.mute(true);for(const id of muted)stage.crew.mutePlayer(id,true);
        sync(current,null);update();
        if(pending?.now.kind==='deploy'&&!returnPose){returnPose=stage.save();stage.view('battle')}
      }).catch(fail);
    }
    current=g;selection=items;
    if(lesson&&g.phase==='final')lesson=demo=suspended=null;
    sync(g,lastView);lastView=g;update();return true;
  }
  A.on('du-effect',(_,k)=>{activeEffect=+k;resetOrder();A.render()});
  A.on('du-faction',(_,k)=>{
    const id=+k;
    if(factions.includes(id))factions=factions.filter(f=>f!==id);
    else factions=[...factions.slice(-1),id];
    stage?.cue('select');update();
  });
  A.on('du-reveal',(_,k)=>{
    const g=live(),m=g.moves[+k];
    if(lesson||replay||m?.kind!=='reveal')return;
    if(g.moves.some(o=>o.kind==='place'))open('reveal');else send(m.move);
  });
  A.on('du-end-buy',()=>open('end-buy'));
  A.on('du-order',(_,k)=>{const [key,by]=k.split(' ');adjustOrder(key,+by)});
  A.on('du-unit-kind',(_,k)=>{
    const opt=pending?.group.options.find(t=>t.kind===k);if(!opt)return;
    pending.option=opt;pending.now=opt.initial;stage?.cue('back');A.render();
  });
  A.on('du-orders-reset',()=>{if(pending){pending.now=pending.option.initial;stage?.cue('back');A.render()}});
  A.on('du-orders-commit',(_,key)=>{
    if(!pending||replay||pending.now.move!==+key)return;
    if(lesson){
      if(demo.lesson==='deploy'&&pending.now.troops){lesson.troops=pending.now.troops;nextLesson()}
      return;
    }
    const g=live();
    if(!own(g)||current.match!==g.match||current.rev!==g.rev)return;
    const order=g.moves.find(m=>m.move===+key);
    if(order&&(order.kind==='deploy'||order.kind==='effect'&&order.index===activeEffect))send(order.move);
  });
  A.on('du-look',(_,k)=>{view(k);if(!lesson&&document.querySelector('#du-dialog[open]'))open('')});
  A.on('du-zoom',(_,k)=>stage?.magnify(+k));
  A.on('du-zoomer',(_,k)=>stage?.magnify(+k));
  A.on('du-adjust',(_,k)=>stage?.step(k));
  A.on('du-nudge',(_,k)=>stage?.step(k));
  A.on('du-clean',()=>{hidden=!hidden;open('')});
  A.on('du-wave',()=>{stage?.crew.wave();open('')});
  A.on('du-silence',(_,k)=>{if(muted.has(k))muted.delete(k);else muted.add(k);stage?.crew.mutePlayer(k,muted.has(k));A.render()});
  A.on('du-microphone',async()=>{
    if(!stage||(disabled()&&!stage.crew.micOn))return;
    const on=!stage.crew.micOn,ok=await stage.crew.mic(on);
    if(on&&!ok)A.toast('Microphone unavailable or permission declined.');
    A.render();
  });
  A.on('du-pref',(_,key)=>{
    if(key==='quality'){preferences.quality=preferences.quality==='low'?'high':'low';stop()}
    else if(['mute','sound','reduced'].includes(key))preferences[key]=!preferences[key];
    if(key==='mute')stage?.crew.mute(preferences.mute);
    save();stage?.draw();A.render();
  });
  A.on('du-flat',()=>{fallback=true;stop();open('')});
  A.on('du-cinema',()=>{fallback=false;open('')});
  A.on('du-step',(_,k)=>{
    if(!stage||lesson)return;
    const g=live();wanted=Math.min(g.rev,Math.max(g.earliest,(replay||g).rev+Number(k)));
    A.send('dune:history',g.match,wanted);
  });
  A.subscribe('dune:frame',frame=>{
    if(frame.match!==match||frame.rev!==wanted||!stage||lesson)return;
    const {roster,cards,groups,spaces,research}=live();
    if(!replay)pauseChoice();
    replay={...frame,roster,cards,groups,spaces,research};
    stage.crew.mic(false);stage.crew.mute(true);resetOrder();stage.sync(replay,[],{compact:true});open('');
  });
  A.on('du-live',()=>{
    if(!replay||!stage)return;
    wanted=null;replay=null;stage.crew.mute(preferences.mute);resumeChoice();
  });
  A.listen(window,'keydown',e=>{
    if(!stage||e.isComposing||e.ctrlKey||e.altKey||e.metaKey||e.repeat||e.defaultPrevented||
       e.target.matches?.('input,textarea,select,[contenteditable]'))return;
    const dialog=document.querySelector('dialog[open]');
    if(dialog){
      if(dialog.dataset.panel==='reader'&&['ArrowLeft','ArrowRight'].includes(e.key)){
        e.preventDefault();readAt(reader+(e.key==='ArrowLeft'?-1:1));
      }
      return;
    }
    if(e.key==='Escape'){
      if(stage.leaveInspection())return;
      if(hidden){hidden=false;update()}
      else if(lesson)endLesson();
      else if(pending&&pending.now!==pending.option.initial){pending.now=pending.option.initial;update()}
      else if(selection.length&&!replay)bindings.resetSelection();
      else view(displayed().phase==='draft'?'draft':'board');
    }else if(e.key.toLowerCase()==='i'&&!lesson&&!replay)readAt(selection.at(-1)??0);
    else if(e.key==='?'&&!lesson&&!replay)open('guide');
  });
  return {render,content,stop,view,showMap(){if(!['surface','board'].includes(mode))view('board')},
    get ready(){return !!stage},get replay(){return replay},get practicing(){return !!lesson},
    cue:id=>stage?.cue(id),orderPanel(g,p,index){
      if(!pending||!own(g)||activeEffect!==index)return '';
      return showOrder(p);
    }};
}
