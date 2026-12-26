// Own the scene for one online match. Keep the canvas mounted between server views.
export function controls(A,{act,choice,names,open,player,phaseLabels,help,front,effect,result,onCard,onSpace,actions}){
  const preferences={quality:'high',reduced:A.S.lowMotion||matchMedia('(prefers-reduced-motion: reduce)').matches,sound:true,mute:false};
  try{Object.assign(preferences,JSON.parse(localStorage.getItem('dune.3d')||'{}'))}catch{}
  let current,match,stage,root,hud,controller,selection=[],replay=null,mode='seat',fallback=false,hidden=false;
  if(A.S.lowMotion)preferences.reduced=true;
  let wanted=null,loading=false;
  const muted=new Set();
  const save=()=>{try{localStorage.setItem('dune.3d',JSON.stringify(preferences))}catch{}};
  const view=k=>{stage?.view(k);if(k==='seat')hidden=false;update()};
  const live=()=>A.st.game;
  const check=key=>preferences[key]?'On':'Off';
  const panel=(k,name)=>act('panel',name,k);
  const eye=(k,name)=>act('look',name,k,mode===k?'du-on':'');
  const move=(m,name)=>choice(m,name||A.esc(m.label),'du-main');
  const disabled=()=>replay!=null||!stage;
  const cameraLabel=(v)=>{mode=v;update()};
  function choose(kind,key){
    if(replay&&kind!=='view')return;
    switch(kind){
      case 'card':onCard(key);break;
      case 'space':onSpace(key);break;
      case 'offer':open('offer:'+key);break;
      case 'draft':open('draft:'+key);break;
      case 'tile':open('tile:'+key);break;
      case 'panel':open(key);break;
      case 'view':view(key);break;
    }
  }
  function context(g,p){
    const me=g.turn===A.st.you;
    if(replay)return '<b>Public replay · '+g.rev+' / '+live().rev+'</b><p>'+A.esc(g.log?.[0]?.text||'Opening position')+'</p>'+
      act('step','‹',-1,'',g.rev<=live().earliest)+act('step','›',1,'',g.rev>=live().rev)+act('live','Return live','','du-main');
    if(g.phase==='final')return panel('result','Final scores');
    if(!me)return (g.cover?act('cover','AI covers one choice','','du-main'):'')+
      '<div class="dc-status">'+(p?'Waiting for '+names(g.turn):'Watching · '+names(g.turn)+' to play')+'</div>';
    if(g.phase==='draft'){
      const m=g.moves.filter(m=>m.kind==='seat');
      return '<strong>'+(m.length?'Choose a seat'+(!p.leader?' or leader':''):'Choose a leader')+'</strong><p>'+
       (g.opts.draft==='dice'?g.draftOrder.map(id=>names(id)+' '+g.players.find(q=>q.pid===id).roll.join('·')).join(' / '):'Last seat chooses first')+'</p>'+
       m.map(o=>move(o)).join('')+panel('leaders','Leader list');
    }
    const extra=g.moves.filter(m=>['plot','activate','atomics','release'].includes(m.kind));
    const more=extra.length?panel('other','Other actions · '+extra.length):'';
    if(g.phase==='agent'&&!g.queue.length){
      const list=g.moves.filter(m=>m.kind==='place'&&selection.length===m.indices.length&&selection.every(i=>m.indices.includes(i)));
      const prompt=!selection.length?'Choose a card or a space':list.length?'Choose a lit space':'Choose a Graft partner';
      return '<strong>'+prompt+'</strong>'+
        (selection.length?'<p>'+selection.map(i=>A.esc(g.cards[p.hand[i]].name)).join(' + ')+'</p>'+act('reset','Clear'):'')+
        (list.length?panel('places','Destinations'):'')+g.moves.filter(m=>m.kind==='reveal').map(o=>move(o,'Reveal hand')).join('')+more;
    }
    const direct=g.moves.filter(m=>!['effect','place','plot','activate','atomics','release','buy'].includes(m.kind));
    return '<strong>'+(g.phase==='buy'?p.persuasion+' persuasion'+(g.opts.imm?' · '+p.specimen+' specimens':''):help[g.phase]||phaseLabels[g.phase])+'</strong>'+
      g.queue.map((token,i)=>{
        const list=g.moves.filter(m=>m.kind==='effect'&&m.index===i);
        return list.length?'<div><p>'+effect(token)+'</p>'+list.map(m=>move(m,A.esc(m.label)+(m.reward?' · '+effect(m.reward):''))).join('')+'</div>':'';
      }).join('')+
      (g.moves.some(m=>m.kind==='buy')?panel('acquire','Available cards'):'')+
      direct.map(m=>move(m)).join('')+more;
  }
  function update(){
    if(!hud||!current||!root?.isConnected)return;
    const g=replay||current,p=g.players.find(q=>q.pid===A.st.you),draft=g.phase==='draft';
    if(hidden){
      hud.innerHTML='<div class="dc-show">'+act('clean','Show controls')+'</div>'+(stage?.crew.micOn?'<div class="dc-mic">'+act('microphone','Mic live · Stop')+'</div>':'');return;
    }
    const caption=draft?'Draft &nbsp; / &nbsp; '+(g.step<g.players.length?'First pass':'Second pass'):'Round '+g.round+' <i>/</i> 10';
    const now=g.phase==='final'?'Game over':(g.turn===A.st.you&&!replay?'Your turn':names(g.turn))+' &nbsp; · &nbsp; '+phaseLabels[g.phase];
    const stats=p&&!draft&&!replay?'<div class="dc-stats">'+panel('p-'+p.pid,p.points+' VP &nbsp; · &nbsp; '+p.agents+' agents')+
      panel('intrigue',p.intrigueSize+' intrigue')+'</div>':'';
    const controls=(draft?eye('draft','Leaders'):'')+eye('seat','Seat')+eye('board','Board')+
      (p&&!draft&&!replay?eye('hand','Hand'):'')+(!draft?eye('market','Market'):'')+eye('room','Chamber');
    hud.innerHTML='<div class="dc-round"><div class="dc-eye"></div><div><div class="dc-title">DUNE <i> / </i> IMPERIUM</div><span>'+caption+'</span></div></div>'+
      '<div class="dc-turn" aria-live="polite">'+now+'</div>'+
      '<div class="dc-menu">'+(!replay?panel('players','Seats')+panel('log','History'):'')+panel('settings3','Controls')+'</div>'+
      '<div class="dc-bottom">'+stats+'<nav>'+controls+'</nav></div>'+
      '<div class="dc-action">'+context(g,p)+'</div>'+
      (loading?'<div class="dc-loading" role="status">Preparing the chamber…</div>':'')+
      (stage?.crew.micOn?'<div class="dc-mic">'+act('microphone','Mic live · Stop')+'</div>':'');
  }
  function content(panel,g){
    const me=g.players.find(p=>p.pid===A.st.you);
    if(panel==='settings3')return '<h2>Table controls</h2><h3>Camera</h3><p>Drag to look around. Scroll to zoom. Hold or right-click a card to lean in. Press S to return to your seat.</p>'+
        eye('survey','Full table')+eye('angle','Side view')+eye('seat','Seat')+eye('board','Board')+(g.opts.imm?eye('lab','Tleilaxu'):'')+
        act('zoom','−',.8)+act('zoom','+',1.25)+act('clean','Hide controls')+
        '<h3>Sound & motion</h3>'+act('pref','Piece sounds · '+check('sound'),'sound')+
        act('pref','Reduce motion · '+check('reduced'),'reduced')+act('pref','Quality · '+preferences.quality,'quality')+
        (me&&!replay?'<h3>Seat voice</h3>'+act('microphone',stage?.crew.micOn?'Stop mic':'Enable mic','','',disabled())+
          act('pref',preferences.mute?'Unmute table':'Mute table','mute')+act('wave','Wave','','',disabled()||!me.seat):'')+
        '<h3>Game</h3>'+panelButtons(g);
    if(panel==='players')return '<h2>At the table</h2>'+g.players.map(p=>'<div class="dc-person">'+player(g,p)+
      (!p.rival&&p.seat?eye('seat-'+p.seat,'View seat '+p.seat):'')+
      (!p.rival&&me&&p!==me&&!A.player(p.pid)?.bot?act('silence',muted.has(p.pid)?'Unmute':'Mute',p.pid):'')+'</div>').join('');
    if(panel==='forces')return front(g.cards.forces)+'<p>Spend 3 specimens</p>'+g.moves.filter(m=>m.kind==='forces').map(m=>move(m)).join('');
    if(panel==='result')return result(g);
    if(panel==='places')return '<h2>Send an agent</h2>'+g.moves.filter(m=>m.kind==='place'&&selection.length===m.indices.length&&selection.every(i=>m.indices.includes(i))).map(m=>move(m,m.space+(m.detail?' · '+m.detail:''))).join('');
    if(panel==='acquire')return '<h2>Available cards</h2>'+g.moves.filter(m=>m.kind==='buy').map(m=>act('offer',A.esc(m.label),m.source+' '+m.i)).join('');
    if(panel==='other')return '<h2>Actions</h2>'+actions(g,me);
    if(panel==='leaders')return '<h2>Leaders</h2>'+g.roster.map(l=>act('panel',l.name,'draft:'+l.id,'',g.players.some(p=>p.leader===l.id))).join('');
    if(panel.startsWith('draft:')){
      const l=g.roster.find(q=>q.id===panel.slice(6)),m=g.moves.find(o=>o.leader===l.id);
      return '<h2>'+l.name+'</h2>'+front(l)+'<p>'+l.passive+'</p><p>Signet · '+effect(l.ring)+'</p>'+(m?move(m,'Choose '+l.name):'');
    }
    if(panel.startsWith('tile:')){
      const i=Number(panel.slice(5)),t=g.stacks[i].tile;
      return '<h2>'+t.name+'</h2>'+front(t)+'<p>'+t.cost+' spice · '+(t.passive||effect(t.active))+'</p>'+g.moves.filter(m=>m.tile===i).map(m=>move(m)).join('');
    }
    return null;
  }
  function panelButtons(g){
    return (!replay?panel('rules','Rules')+act('step','Public replay',-1,'',!g.rev)+act('flat','Accessible view'):'')+
      (A.isHost()?panel('exit','Return to room'):'');
  }
  function stop(){
    const old=controller;controller=null;match=null;root=null;hud=null;current=null;replay=null;wanted=null;
    old?.abort();stage?.dispose();stage=null;loading=false;
  }
  function render(main,g,items){
    if(fallback)return false;
    if(match!==g.match||!root?.isConnected){
      stop();hidden=false;loading=true;match=g.match;
      controller=new AbortController();
      const {signal}=controller;
      main.innerHTML='<section class="du dc"><div class="dc-stage"><span class="dc-tip" hidden></span></div><div class="dc-hud"></div><dialog id="du-dialog" aria-label="Table details"></dialog></section>';
      root=main.querySelector('.dc');hud=root.querySelector('.dc-hud');
      const host=root.querySelector('.dc-stage');
      function fail(err){
        if(signal.aborted)return;
        console.error('Dune 3D',err);fallback=true;stop();A.toast('3D unavailable. Opening accessible controls.');A.render();
      }
      import('./stage.mjs').then(({mount})=>signal.aborted?null:mount({host,api:A,g,pid:A.st.you,preferences,choose,mode:cameraLabel,
        onMicChange:()=>{if(!signal.aborted)update()},signal,fail})).then(s=>{
        if(signal.aborted){s?.dispose();return}
        stage=s;loading=false;if(preferences.mute)stage.crew.mute(true);for(const id of muted)stage.crew.mutePlayer(id,true);
        stage.sync(current,selection);update();
      }).catch(fail);
    }
    current=g;selection=items;
    if(!replay)stage?.sync(g,items);
    update();return true;
  }
  A.on('du-look',(_,k)=>{view(k);open('')});
  A.on('du-zoom',(_,k)=>{stage?.magnify(+k);open('')});
  A.on('du-clean',()=>{hidden=!hidden;open('')});
  A.on('du-wave',()=>{stage?.crew.wave();open('')});
  A.on('du-silence',(_,k)=>{if(muted.has(k))muted.delete(k);else muted.add(k);stage?.crew.mutePlayer(k,muted.has(k));A.render()});
  A.on('du-microphone',async()=>{
    if(disabled())return;
    const on=!stage.crew.micOn,ok=await stage.crew.mic(on);
    if(on&&!ok)A.toast('Microphone unavailable or permission declined.');
    A.render();
  });
  A.on('du-pref',(_,key)=>{
    if(key==='quality'){preferences.quality=preferences.quality==='low'?'high':'low';stop()}
    else preferences[key]=!preferences[key];
    if(key==='mute')stage?.crew.mute(preferences.mute);
    save();stage?.draw();A.render();
  });
  A.on('du-flat',()=>{fallback=true;stop();open('')});
  A.on('du-cinema',()=>{fallback=false;open('')});
  A.on('du-step',(_,k)=>{
    if(!stage)return;const g=live();wanted=Math.min(g.rev,Math.max(g.earliest,(replay||g).rev+Number(k)));
    A.send('dune:history',g.match,wanted);
  });
  A.subscribe('dune:frame',frame=>{
    if(frame.match!==match||frame.rev!==wanted||!stage)return;
    const {roster,cards,groups,spaces,research}=live();
    replay={...frame,roster,cards,groups,spaces,research};
    stage.crew.mic(false);stage.crew.mute(true);stage.sync(replay,[]);open('');
  });
  A.on('du-live',()=>{
    wanted=null;replay=null;stage.crew.mute(preferences.mute);stage.sync(live(),selection);update();
  });
  A.listen(window,'keydown',e=>{if(e.key==='Escape'&&hidden){hidden=false;update()}});
  return {render,content,stop,view,get ready(){return !!stage},get replay(){return replay}};
}
