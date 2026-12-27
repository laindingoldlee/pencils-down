// The shapes belong to the table, independent of theme text and resource
// counts. Icon controls carry accessible names and the main decision has text.
const glyphs={
  sun:'M2 16h20M5 19h14M8 22h8M5 13a7 7 0 0 1 14 0M8 13a4 4 0 0 1 8 0M12 1v2m-9 1 2 2m16-2-2 2',
  fit:'M3 9V3h6m6 0h6v6m0 6v6h-6m-6 0H3v-6M7 12l5-5 5 5-5 5z',
  surface:'M3 4h18v16H3zM3 9h18M8 9v11m8-11v11',
  table:'M2 9l10-6 10 6-10 6zM2 9v4l10 7 10-7V9M12 15v5',
  zoom:'M10 3a7 7 0 1 0 .01 0M15 15l6 6M10 7v6m-3-3h6',
  plus:'M5 12h14M12 5v14',minus:'M5 12h14',
  tilt:'M3 13l10-4 8 5-10 4zM3 13v3l8 5 10-4v-3M5 9V3l5 2M5 3l5 5',
  seat:'M6 14V5q0-2 2-2h8q2 0 2 2v9M4 13h16v4H4zM6 17v4m12-4v4',
  compass:'M12 2a10 10 0 1 0 .01 0M8 16l2-6 6-2-2 6zM10 10l4 4',
  log:'M4 3h14v16q0 2-2 2H6q-2 0-2-2zM8 8h6m-6 4h6m-6 4h4M18 7h3v11q0 3-3 3h-2',
  guide:'M12 6Q8 3 2 4v14q6-1 10 2 4-3 10-2V4q-6-1-10 2v14M5 8h4m-4 4h4m6-4h4m-4 4h3',
  tune:'M3 6h3m4 0h11M3 12h11m4 0h3M3 18h5m4 0h9M6 4h4v4H6zM14 10h4v4h-4zM8 16h4v4H8z',
  people:'M9 4a3 3 0 1 0 .01 0M3 20v-2a6 5 0 1 1 12 0v2zM16 5a3 3 0 0 1 0 6m1 3q4 1 4 5',
  gem:'M2 9l5-6h10l5 6-10 12zM2 9h20m-10 12L8 9l4-6 4 6z',
  spice:'M12 3 22 20H2zM12 10l3 6H9z',water:'M12 2C9 7 5 12 5 15a7 7 0 0 0 14 0c0-3-4-8-7-13zM8 15q0 3 3 3',
  solari:'M12 2a10 10 0 1 0 .01 0M15 8H9v4h6v4H9M12 6v2m0 8v2',
  agent:'M12 2l5 5-2 3 4 11H5l4-11-2-3zM9 10h6',
  sword:'M3 3l4 1 13 14-2 2L4 7zM14 20l6-6M21 3l-4 1-3 4m-6 6-5 5 2 2 5-5M4 14l6 6',
  first:'M5 21V3m0 1c6-4 9 5 15 0v9c-6 5-9-4-15 0',vp:'M12 2 21 7v10l-9 5-9-5V7zM8 10l4 6 4-6',
  cube:'M12 2 3 7v10l9 5 9-5V7zM3 7l9 5 9-5m-9 5v10',ship:'M2 14l3-6 4 2 3-7 3 7 4-2 3 6-7 5H9zM2 14h20m-13 0v5m6-5v5',
  deck:'M7 3h12v15H7zM4 6v15h12M13 7l2 3-2 3-2-3z',
  hand:'M8 18V4h9v14zM5 8l-3 1 4 12 4-1m9-12 3 1-4 12-4-1',
  intrigue:'M2 9l10-5 10 5v6l-6 4-4-4-4 4-6-4zM5 11l4 1m10-1-4 1',
  market:'M3 10l2-6h14l2 6q-3 4-6 0-3 4-6 0-3 4-6 0M5 12v8h14v-8m-9 8v-5h4v5',
  tech:'M4 4h16v16H4zM8 8h8v8H8zM8 2v2m4-2v2m4-2v2m0 16v2m-4-2v2m-4-2v2M2 8h2m-2 4h2m-2 4h2m16 0h2m-2-4h2m-2-4h2',
  lab:'M5 2c0 10 14 10 14 20M19 2C19 12 5 12 5 22M6 5h12M6 19h12M9 9h6m-6 6h6',
  undo:'M10 5 4 11l6 6M4 11h10q6 0 6 7',next:'M4 12h16m-6-6 6 6-6 6',
  eye:'M1 12q11-16 22 0-11 16-22 0zM12 8a4 4 0 1 0 .01 0',
  more:'M5 11a1 1 0 1 0 .01 0m7 0a1 1 0 1 0 .01 0m7 0a1 1 0 1 0 .01 0',
  close:'M5 5l14 14M19 5 5 19',check:'M4 12l5 5L20 6',left:'M15 5l-7 7 7 7',right:'M9 5l7 7-7 7',
  up:'M5 15l7-7 7 7',down:'M5 9l7 7 7-7',sound:'M3 9h4l5-4v14l-5-4H3zM16 8q4 4 0 8m3-11q6 7 0 14'
};
export const icon=(id,n=19)=>'<svg width="'+n+'" height="'+n+'" viewBox="0 0 24 24" stroke="currentColor" fill="none" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="'+glyphs[id]+'"/></svg>';
export const faceUrl=item=>{
  const url='/games/dune/front/'+item.printId+'.webp';
  return globalThis.practiceAsset?.(url)||url;
};
export function tableUI(A,{act,names,front,phaseLabels,effect,describe}){
  const {esc}=A;
  const button=(action,key,id,title,cls='',label='',disabled=false)=>act(action,icon(id)+label,key,cls,disabled,
    'aria-label="'+esc(title)+'" title="'+esc(title)+'"');
  const pane=(name,id,label,cls='')=>button('panel',name,id,label,cls);
  const toggle=(id,name,text,on,cls='')=>act('look',icon(id)+'<span>'+text+'</span>',name,cls+(on?' du-on':''),false,'aria-pressed="'+on+'"');
  const stats=p=>['spice','solari','water','agent','sword'].map(id=>{
    const amount=id==='agent'?p.agents:id==='sword'?p.strength:p[id];
    const name=id==='agent'?'available agents':id==='sword'?'strength':id;
    return '<span class="dc-'+id+'" title="'+amount+' '+name+'" aria-label="'+amount+' '+name+'">'+icon(id,14)+amount+'</span>';
  }).join('');
  function roster(g,me,readOnly){
    const list=g.players.filter(p=>!p.rival);
    const ordered=me?[...list.filter(p=>p!==me),...g.players.filter(p=>p.rival),me]:g.players;
    return '<aside class="dc-roster" aria-label="Seats">'+ordered.map(p=>{
      const leader=g.roster.find(l=>l.id===p.leader);
      const face=!p.rival&&A.player(p.pid)?.avatar?A.avatar(p.pid,36):icon(p.rival?'sword':'agent',24);
      const name=names(p.pid),score=p.rival?'':g.phase==='draft'?(p.seat?'S'+p.seat:''):p.points;
      const caption=g.phase==='draft'?(leader?leader.name:'Choosing a leader'):p.rival?'Rival':leader?.name;
      const body='<span class="dc-portrait">'+face+'</span><span class="dc-who"><b>'+name+(p===me?' · You':'')+'</b>'+
        '<small>'+esc(caption||'')+'</small></span>'+
        '<span class="dc-points">'+(g.first===p.pid&&g.phase!=='draft'?icon('first',13):'')+score+'</span>'+
        (g.phase==='draft'?'<span class="dc-roll">'+p.roll.map(x=>'⚀⚁⚂⚃⚄⚅'[x-1]).join(' ')+'</span>':'<span class="dc-resources">'+stats(p)+'</span>');
      return act('panel',body,'p-'+p.pid,'dc-player dc-p'+p.color+(p.pid===g.turn?' active':'')+(p===me?' own':''),readOnly,
        'aria-label="'+name+(p.rival?' · Rival':' · '+p.points+' victory points')+'" data-player="'+esc(p.pid)+'"');
    }).join('')+'</aside>';
  }
  function hand(g,p,selected,lesson){
    if(!p||!p.hand||g.phase==='draft')return '';
    const shown=p.reveal?.length,ids=shown?p.reveal:p.hand;
    if(!ids.length)return '';
    const card=(id,i)=>{
      const c=g.cards[id],marked=selected.includes(i),legal=g.moves.some(m=>m.kind==='place'&&m.indices.includes(i));
      const name=esc(c.name),hint=esc(describe(g,id)),angle=(i-(ids.length-1)/2)*1.37;
      const body='<img draggable="false" alt="" src="'+esc(faceUrl(c))+'"><span>'+name+'</span>';
      return act(lesson?'lesson-card':shown?'panel':'card',body,shown?'card:'+id:i,
        'dc-card'+(legal?' playable':'')+(marked?' chosen':''),false,
        'aria-label="'+name+'" aria-pressed="'+marked+'" data-tip="'+hint+'" data-front="'+esc(faceUrl(c))+'" style="--fan:'+angle+'deg"');
    };
    return '<div class="dc-hand" style="--n:'+ids.length+'" role="group" aria-label="'+(shown?'Revealed cards':'Your hand')+'">'+
      '<div class="dc-fan">'+ids.map(card).join('')+'</div></div>';
  }
  function header(g,instruction,lesson,replay,zh){
    const isDraft=g.phase==='draft',chapter=zh?'第 '+g.round+' 輪':isDraft?'Leader draft':g.round?'Round '+g.round+' <i>/</i> 10':'Preparation';
    const phase=lesson?zh?'教學':'Training':replay?'Public replay':g.turn===A.st.you?'Your turn':g.turn?names(g.turn):phaseLabels[g.phase];
    return '<header class="dc-top"><div class="dc-round">'+icon('sun',32)+'<div><small>Dune · Imperium</small><strong>'+chapter+'</strong></div></div>'+
      '<div class="dc-turn" aria-live="polite"><b>'+phase+'</b><span>'+instruction+'</span></div>'+
      '<nav class="dc-system" aria-label="Table menu">'+(lesson?
        button('lesson-exit','','close',zh?'結束教學':'End tutorial','dc-quit',zh?'退出':'Exit'):
        (replay?pane('players','people','Public seats'):(!isDraft&&g.players.some(p=>p.pid===A.st.you&&(p.hand?.length||p.reveal?.length))
          ?button('read','','hand','Read hand · I','dc-read-link','<span>Hand</span>'):'')+
          pane('players','people','Seats')+pane('log','log','History')+
          button('guide','','guide','Board tutorial','dc-guide-link','<span>Tutorial</span>'))+pane('settings3','tune','Controls'))+'</nav></header>';
  }
  function cameras(g,mode,lesson,replay){
    const look=(key,id,title)=>button('look',key,id,title,mode===key?'du-on':'');
    return '<nav class="dc-lens" aria-label="Board views">'+
      look(g.phase==='draft'?'draft':'board','fit',g.phase==='draft'?'Fit leaders':'Fit board · B')+
      look('survey','table','Whole table · F')+button('adjust','tilt','tilt','Tilt or straighten')+
      button('zoom','1.25','plus','Zoom in')+button('zoom','.8','minus','Zoom out')+
      (!lesson?pane('camera','compass','Camera views and movement'):'')+'</nav>';
  }
  function market(g,p){
    const inventory=(items,source)=>{
      return items.map((id,j)=>{
        const c=g.cards[id],i=source==='reserve'?id:j;
        const legal=g.moves.find(m=>m.kind==='buy'&&m.source===source&&m.i===i||m.kind==='forces'&&id==='forces');
        const cost=legal?.cost??Math.max(0,c.cost-(source==='held'?1:0)-(id==='flow'?p?.discount||0:0));
        const lab=source==='row'||id==='forces';
        const name=esc(c.name),price=cost+(lab?' specimens':' persuasion');
        const extra=source==='reserve'&&id!=='forces'?' · '+(g.reserve[id]||0)+' left':'';
        return act(id==='forces'?'panel':'offer',front(c)+'<strong>'+name+'</strong><small>'+price+extra+'</small>',
          id==='forces'?'forces':source+' '+i,'dc-lot'+(legal?' available':''),false,'data-tip="'+esc(describe(g,id))+'"');
      }).join('');
    };
    return '<h2>Imperium Row</h2><div class="dc-wallet">'+icon('gem')+(p?.persuasion||0)+' persuasion'+(g.opts.imm?' · '+(p?.specimen||0)+' specimens':'')+
      '</div><div class="dc-shelf">'+inventory(g.market||[],'market')+'</div>'+
      '<h3>Reserve'+(g.opts.imm?' &amp; Tleilaxu':'')+'</h3><div class="dc-shelf">'+inventory(['liaison','flow',...(g.opts.imm?['forces']:[])],'reserve')+
      inventory(g.row||[],'row')+'</div>'+(p?.held?.length?'<h3>Held for this reveal</h3><div class="dc-shelf">'+inventory(p.held,'held')+'</div>':'');
  }
  function inspectInfo(tip,d,g){
    const s=d.space&&g.spaces.find(q=>q.name===d.space);
    let extra='',art='';
    if(s)extra='<small>'+esc(g.groups[s.group])+(s.combat?' · Combat':'')+'</small>'+
      '<p>'+(s.cost?'Pay '+effect(s.cost):'Free')+' → '+effect(s.effect)+(g.bonus[s.name]?' + '+g.bonus[s.name]+' spice':'')+'</p>';
    else if(d.url&&d.url.startsWith('/games/dune/front/')){
      art='<img alt="" src="'+esc(globalThis.practiceAsset?.(d.url)||d.url)+'">';
      if(d.legal)extra='<small>Available</small>';
    }else if(d.pid)extra='<small>'+names(d.pid)+'</small>';
    tip.innerHTML=art+'<strong>'+esc(d.title||d.space)+'</strong>'+extra;
  }
  function guidePreview(tip,button,g){
    if(button.dataset.front){
      const img=document.createElement('img');img.src=button.dataset.front;img.alt='';
      const label=document.createElement('span');label.textContent=button.dataset.tip;
      tip.replaceChildren(img,label);
    }else if(button.dataset.player){
      const p=g.players.find(p=>p.pid===button.dataset.player);
      if(!p)return;
      const leader=g.roster.find(l=>l.id===p.leader);
      tip.innerHTML='<strong>'+names(p.pid)+'</strong><p>'+esc(leader?.name||'')+'</p>'+
        (leader?'<small>'+esc(leader.passive)+'</small>':'')+
        (g.phase==='draft'?'':'<p>'+p.garrison+' in garrison · '+p.troops+' deployed</p><small>'+p.deckSize+' in deck · '+p.handSize+' in hand · '+p.intrigueSize+' intrigue</small>');
    }else return;
    const box=button.getBoundingClientRect();
    tip.hidden=false;tip.classList.toggle('dc-peek-card',!!button.dataset.front);
    tip.style.left=Math.max(6,Math.min(innerWidth-tip.offsetWidth-6,button.dataset.player?box.right+10:box.left+box.width/2-tip.offsetWidth/2))+'px';
    tip.style.top=Math.max(6,Math.min(innerHeight-tip.offsetHeight-8,button.dataset.player?box.top:box.top-tip.offsetHeight-7))+'px';
  }
  return {button,pane,toggle,roster,hand,header,cameras,market,inspectInfo,guidePreview};
}
