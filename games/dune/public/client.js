import {controls} from './controls.mjs';
export default function createGame(A) {
const {esc}=A;
const names=pid=>pid==='hagal'?'House Hagal':esc(A.nameOf(pid));
const colors=['#4fddbe','#fa716d','#f3ca5e','#75abff','#c0a9d7'];
const tone=p=>'style="--seat:'+colors[p.color]+'"';
const play=()=>A.st?.game?.id==='dune'?A.st.game:null;
const mine=g=>g.players.find(p=>p.pid===A.st.you);
const turn=g=>g.turn===A.st.you;
const moves=(g,kind)=>g.moves.filter(m=>m.kind===kind);
const act=(name,label,k='',cls='',disabled=false,attrs='')=>
  `<button type="button" class="du-btn ${cls}" data-act="du-${name}" data-k="${esc(String(k))}" ${disabled?'disabled':''} ${attrs}>${label}</button>`;
const choice=(m,label=m?.label,cls='')=>act('move',label,m?.move??'',cls,!m);
const icon=(d,size=18)=>`<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true"><path d="${d}"/></svg>`;
const symbols={
  human:'M12 1 22 7v10l-10 6L2 17V7z',bot:'M2 3h20v14H2zM8 21h8m-4-4v4',
  edit:'M3 21l4-1L21 6l-3-3L4 17zM15 6l3 3',copy:'M8 7h12v14H8zM4 16V3h11',
  plus:'M4 12h16M12 4v16',close:'M5 5l14 14M5 19 19 5',left:'M15 5l-7 7 7 7',right:'M9 5l7 7-7 7',
  sword:'M3 3l4 1 13 14-2 2L4 7zM14 20l6-6M21 3l-4 1-3 4m-6 6-5 5 2 2 5-5M4 14l6 6',
  crown:'M3 6l4 5 5-8 5 8 4-5-2 12H5zM6 21h12',water:'M12 2C8 8 5 12 5 15a7 7 0 0 0 14 0c0-3-3-7-7-13z',
  spice:'M12 2 22 19H2zM12 10l3 5H9z',solari:'M12 2a10 10 0 1 0 .01 0M15 8H9v4h6v4H9',
  vp:'M12 2 21 7v10l-9 5-9-5V7zM8 10l4 6 4-6',agent:'M12 3a4 4 0 1 0 .01 0M5 21l2-7h10l2 7z'
};
const ico=(key,n)=>icon(symbols[key],n);
const pic=(i,cls='')=>`<span class="du-pic ${cls}" style="background-position:${i%4*100/3}% ${Math.floor(i/4)*50}%" aria-hidden="true"></span>`;
const settingLabels={standard:'Standard',epic:'Epic mode',eleven:'Go to 11',dice:'Dice draft',reverse:'Reverse draft',random:'Random',
  balanced:'Balanced',combat:'Military',economic:'Economic',easy:'Easy',normal:'Normal',hard:'Hard'};
const orderHelp={
  dice:'High roll chooses first. Claim a seat or a leader, then reverse the order for the other choice.',
  reverse:'Seats are random. The last seat chooses a leader first, followed by the others in reverse seat order.',
  random:'The server assigns everyone a random seat and a unique leader.'
};
let setupCode='',panel='',last='',selected=[],tab='board',busy=false,confirmMove=null;
let viewer=null;
function settings(st){
  return '<div class="setting stack">'+act('open','Open Dune setup','','du-main')+'<small>Online 3D table · 2–4 seats</small></div>';
}
function lobby(main,st) {
  if(setupCode!==st.code)return false;
  const o=st.settings.dune,host=A.isHost(),players=st.players.filter(p=>p.connected);
  const open=players.length<4,valid=players.length>=2 && players.length<=4;
  const options={variant:['standard',...o.ix?['epic']:[],...o.imm?['eleven']:[]],style:['balanced','combat','economic'],
    difficulty:['easy','normal','hard'],draft:['dice','reverse','random']};
  function cycle(key,title) {
    const list=options[key],i=list.indexOf(o[key]);
    const arrow=dir=>act('set',ico(dir<0?'left':'right'),key+' '+list[(i+dir+list.length)%list.length],'du-arrow',
      !host || list.length===1,'aria-label="'+(dir<0?'Previous ':'Next ')+title+'"');
    return `<div class="du-option"><span>${title}</span><div>${arrow(-1)}<b>${settingLabels[o[key]]}</b>${arrow(1)}</div></div>`;
  }
  const toggle=(key,label)=>act('set','<i>⁖</i>'+label+'<span>'+(o[key]?'⬢':'⬡')+'</span>',key+' '+!o[key],'du-switch',!host,
    'role="switch" aria-checked="'+o[key]+'" aria-label="'+label+'"');
  const seats=Array.from({length:Math.max(4,players.length)},(_,i)=>{
    const p=players[i],me=p?.pid===st.you;
    const action=p?(me?'edit-me':p.bot?'kick':''):host && open?'addBot':'';
    const content=p?esc(p.name)+(me?' · You':p.bot?' · AI':''):host?'Add AI':'Open seat';
    const remove=p?.bot && host;
    return `<div class="du-seat" style="--seat:${colors[i%4]}">
      <button type="button" ${action && (host || me)?'data-act="'+action+'"':'disabled'} data-k="${esc(p?.pid||'')}">
      ${p?.avatar ? A.avatar(p.pid,26) : ico(!p?'plus':p.bot?'bot':'human',23)}<span>${remove && A.armed('kick',p.pid)?'Remove AI?':content}</span>
      ${me?ico('edit',16):remove?ico('close',16):'<i></i>'}</button></div>`;
  }).join('');
  const tip=players.length>4?'Return to the room to reduce the group to four.':players.length===1?'Invite a friend or add an AI to start.':
    players.length===2?'House Hagal joins as a non-scoring rival.':'';
  A.keepFocus(main,()=>{
    main.innerHTML=`<section class="du du-lobby">
      <header class="du-title"><h1>Create game</h1><div><span>Room ${esc(st.code)}</span><button type="button" class="du-btn" data-act="copy">${ico('copy',15)} Invite</button></div></header>
      <code class="du-clip" id="inviteLink">${esc(location.origin+'/'+st.code)}</code>
      <div class="du-prep">
        <div class="du-label">Dune: Imperium <span>Online 3D table</span></div>
        <div class="du-seats">${seats}</div>
        <div class="du-label du-exp">Expansions</div>
        <div class="du-pair">${toggle('ix','Rise of Ix')}${toggle('imm','Immortality')}</div>
        ${toggle('watch','Allow spectators')}${cycle('variant','Variant')}${cycle('style','AI type')}${cycle('difficulty','AI difficulty')}${cycle('draft','Leader selection')}
        <p class="du-tip">${orderHelp[o.draft]} ${tip}</p>
        <p class="du-note">Uses printed deck counts. Some effect timing and rival rules remain under review.</p>
        <p class="du-tip"><a class="du-btn" href="/games/dune/table-3d.html" target="_blank" rel="noopener">Separate manual table · Local play ↗</a></p>
      </div>
      <footer>${act('back','Back','','du-back')}${host?'<button class="du-btn du-main" data-act="start" '+(!valid?'disabled':'')+'>Create game</button>':'<span>Waiting for '+names(st.hostPid)+'</span>'}</footer>
    </section>`;
  });
  return true;
}
A.on('du-back',()=>{setupCode='';A.render();});
A.on('du-open',()=>{setupCode=A.st.code;A.render();});
A.on('du-set',async(_,k)=>{
  const [key,value]=k.split(' ');
  const r=await A.emit('settings',{game:'dune',patch:{[key]:value==='true'?true:value==='false'?false:value}});
  if(!r.ok)A.toast(r.error||'Only the host can change setup.');
});
const terms={
  solari:'Solari',spice:'spice',water:'water',troop:'troop',draw:'card',intrigue:'intrigue',vp:'VP',
  persuasion:'persuasion',sword:'sword',ship:'commission a dreadnought',research:'research',specimen:'specimen',
  trash:'trash a card',beetle:'Tleilaxu',influence:'faction influence',steal:'steal from rivals with 4+ intrigues',
  fold:'take Foldspace',breed:'trash a card to draw 2',master:'permanent agent',council:'permanent +2 persuasion',
  speech:'+1 on reveal',mentat:'extra agent this round',sell:'sell 2–5 spice',negotiate:'tech −1 or negotiator',
  tech:'acquire tech',harvest:'spice',freight:'freighter move',ring:'signet power',consume:'trash this card',
  ifGrafted:'if grafted, +1 Tleilaxu',reflex:'DNA I → draw 2',returnMate:'return partner on reveal',
  double:'double faction influence',copy:'copy partner’s agent box',muster:'1 troop, or 2 with alliance',
  musterPaid:'3 Solari → 2 troops',negotiator:'negotiator',smuggle:'2 spice → Guild influence and 3 Solari',waterTrade:'1 water → troop and draw',
  scheme:'1 Solari → intrigue',politics:'1 spice → influence where behind',passage:'1 spice → freight',admin:'discard to trash a card',
  bargain:'tech or negotiator',exchange:'exchange an intrigue',invest:'7 Solari → 2 Tleilaxu',bribe:'2 Solari → influence',
  wealthVP:'10+ Solari → 1 VP',talents:'2 swords + 2 per DNA',dividend:'shipping income',
  emperor:'Emperor influence',guild:'Guild influence',bene:'Bene Gesserit influence',fremen:'Fremen influence',
  manipulate:'hold a market card for −1',conscript:'acquire a card costing up to 3',contacts:'1 Solari → Foldspace',
  delivery:'7 Solari → influence, troop and spice',duplicity:'move influence to a Snooper track',
  inspectPlot:'keep one intrigue and return the other',peekChoice:'draw or trash the top card',
  discardTwo:'discard two cards',humanityChoice:'discard or lose a deployed troop',trashPlay:'trash a card in play',
  spiceForTrashTroop:'1 spice → trash and troop',sisterChoice:'2 persuasion or 2 swords',
  doubleHarvest:'double base harvest',bondFremen:'bond → Fremen influence',emperorAlliance:'Emperor alliance → 4 persuasion',
  gripTrade:'2 Solari → non-Emperor influence',campTrade:'2 spice → 3 troops',bgSpice:'other BG → 2 spice',
  guildOrSpice:'Guild influence or 2 spice',allianceSpiceVP:'Guild alliance and 3 spice → VP',flowDiscount:'Spice Must Flow costs 3 less',
  raidGarrison:'opponents lose a garrisoned troop',spyTrade:'trash this → intrigue',anywhere:'move any agent to any space',
  countFremen:'2 persuasion per Fremen',bgInfluence:'other BG → influence',opulenceTrade:'6 Solari → VP',
  memoryDraw:'draw or recover a BG card',bgDiscard:'other BG → rivals discard two',shiftTrade:'lose influence and 2 spice → 2 influence',
  bondReverend:'bond → 3 persuasion and spice',guildDraw:'Guild 2 → draw 2',testHumanity:'opponents discard or lose a troop',
  silence:'block a space',wormSwords:'Fremen 2 → 4 swords, alliance +2',imperialTech:'Emperor 2 → tech with spice or Solari',
  bountyBonus:'occupied → 2 Solari',exchangePlot:'exchange an intrigue',desertAmbush:'force retreats on deployment',
  bgFreight:'other BG → ship twice',esmarTrade:'1 spice → Guild influence and draw',dreadSwords:'3 swords per deployed ship',
  heighlinerDiscount:'Heighliner costs 2 less',guildAlliance:'Guild alliance → 3 spice',troopOrTrash:'troop or trash',
  basharBonus:'extra sword per other sword card',imperialSwords:'agent at Emperor → 3 swords',shadowTrade:'BG 2 → discard for influence',
  discardShip:'discard two → commission',engineerTrade:'3 tech → trash this for VP',fenceTrade:'exchange Solari and spice',
  withdrawalTrade:'retreat three units → influence',discardWater:'discard → spice and water',waterVP:'3 water → VP',
  bondPersuasion:'bond → 3 persuasion',trashTroops:'trash → 2 troops',discardSpice:'Fremen 2 → discard for 2 spice',
  discardDraw:'discard → draw',webGains:'rewards for influence',extraTurn:'take another turn',dnaSpice:'DNA I → spice',
  dnaPersuasion:'+1 persuasion per DNA',graftAccess:'grafted → faction icons',graftSpice:'grafted → 2 spice',
  dissect:'trash partner → specimen',dnaBeetle:'DNA I → Tleilaxu',beneTrade:'BG alliance → lose influence for VP',
  priorityChoice:'Guild 2 → draw or deploy',graftInfluence:'Emperor or Guild partner → influence',emperorSpice:'Emperor 2 → 2 spice',
  bgFremen:'other BG → Fremen influence',chooseFactions:'two different faction advances',combatSpace:'may deploy this turn',
  sellSpecimen:'specimen → 4 Solari',trashDraw:'trash → draw',graftRecruit:'grafted → troop and draw',redeploy:'deploy or retreat one troop',
  fremenReturn:'Fremen alliance → return to hand',dnaAcquire:'DNA I → acquire up to 6',specimensTrade:'2 specimens → 2 Tleilaxu',
  troopSpecimens:'lose two troops → 2 specimens',graftFaction:'on faction visit trash one for influence',
  spiceGuild:'gain spice → Guild influence',graftLab:'grafted → research and specimen',dnaSelfVP:'DNA II → trash this for VP',
  countMate:'Solari per partner icon',farmerTrade:'5 Solari → Tleilaxu',chooseHorror:'choose two rewards',bypass:'ignore enemy agents',
  dnaPlot:'DNA II → intrigue',recallSent:'recall this agent',borrow:'may graft a market card',
  intrigueOrSpice:'intrigue or spice',intrigueOrWater:'intrigue or water',arrakeenChoice:'choose two of intrigue, 2 spice, 3 Solari',
  nextMentat:'Mentat next round',spiceVP:'4 spice → VP',solariVP:'6 Solari → VP',snoopDiscard:'discard → spice',
  harvestBuy:'acquire one Tleilaxu card',forceRetreat:'choose an enemy unit',shadowInfluence:'choose another faction',
  binduPass:'continue or pass',secondWave:'deploy up to two units',snoopers:'exchange intrigues',demand:'gain influence',
  loseTroop:'lose one troop',invasion:'discard to bypass enemy agents'
};
const countable='solari spice water troop draw intrigue vp persuasion sword specimen harvest'.split(' ');
function effect(str,short=false) {
  if(!str)return '—';
  return str.split(' ').map(t=>{
    const [k,n='1']=t.split(':');
    if(k==='tech')return 'tech'+(+n?' −'+n:'');
    if(k==='influence' && +n>1)return n+' influence on one track';
    if(k==='beetle' && +n>1)return n+' Tleilaxu';
    if(['retreat','deployTroop','deployFresh','bondSpice','bondSwords'].includes(k))
      return ({retreat:'retreat up to ',deployTroop:'deploy up to ',deployFresh:'recruit and deploy ',bondSpice:'bond → spice ×',bondSwords:'bond → swords ×'})[k]+n;
    if(!countable.includes(k))return terms[k]||esc(k.replace(/[A-Z]/g,x=>' '+x.toLowerCase()));
    const label=terms[k]+(+n>1 && ['troop','draw','sword','specimen'].includes(k)?'s':'');
    return short && symbols[k]?'<span class="du-cost du-'+k+'" title="'+label+'">'+ico(k,14)+n+'</span>':n+' '+label;
  }).join(' · ');
}
const phaseLabels={intel:'Intelligence',setAside:'One Step Ahead',response:'Opponent effect',reward:'Conflict reward',
  afterDeploy:'After deployment',win:'Victory',loss:'Troops lost',draft:'Leader selection',secret:'Secret factions',agent:'Agent turn',resolve:'Resolve turn',buy:'Reveal turn',
  combat:'Combat',occupy:'Control a location',defense:'Defend',end:'Endgame',final:'Final scores',rivalChoice:'House Hagal'};
const byPid=(g,id)=>g.players.find(p=>p.pid===id);
const person=(g,id)=>id?'<b class="du-person" '+tone(byPid(g,id))+'>'+names(id)+'</b>':'';
const titleBar=(g,st)=>`<header class="du-title"><h1>${g.phase==='draft'?'Leader selection':'Dune: Imperium'}</h1>
  <div><span class="du-tag">${g.round?'Round '+g.round+' / 10 &nbsp; · &nbsp; '+g.goal+' VP':'Room '+esc(st.code)}</span>
  ${act('cinema','3D table')}${act('panel','Log','log')}${act('panel','Rules','rules')}${A.isHost()?act('panel','Room','exit'):''}</div></header>`;
function draft(g) {
  const pass=g.step<g.players.length?1:2;
  const order=pass===1?g.draftOrder:[...g.draftOrder].reverse();
  const who=byPid(g,g.turn);
  const task=who.seat?'choose a leader':who.leader?'choose a seat':'choose a seat or a leader';
  return `<main class="du-draft">
    <div class="du-draft-head"><div class="du-label">${settingLabels[g.opts.draft]} &nbsp; / &nbsp; Pass 0${pass}</div>
      <h2>${turn(g)?'Your choice':person(g,g.turn)+' to '+task}</h2>
      <p>${turn(g)?task.charAt(0).toUpperCase()+task.slice(1)+'. ':''}${orderHelp[g.opts.draft]}</p>
    </div>
    <div class="du-order">${order.map(id=>{
      const p=byPid(g,id);
      return `<div ${tone(p)} data-avatar="${esc(id)}" class="${id===g.turn?'du-active':''}">
        <b>${names(id)}${p.roll.length?' &nbsp; '+p.roll.map(x=>'⚀⚁⚂⚃⚄⚅'[x-1]).join(' '):''}</b>
        <small>${p.seat?'Seat '+p.seat:'Seat open'} · ${g.roster.find(l=>l.id===p.leader)?.name||'Leader open'}</small></div>`;
    }).join('')}</div>
    <div class="du-draftseats">${g.players.map((_,i)=>{
      const owner=g.players.find(p=>p.seat===i+1);
      return choice(g.moves.find(m=>m.seat===i+1),'Seat '+(i+1)+(owner?' · '+names(owner.pid):!i?' · First player':''),'du-seatpick');
    }).join('')}</div>
    <div class="du-roster">${g.roster.map((l,i)=>{
      const owner=g.players.find(p=>p.leader===l.id);
      return choice(g.moves.find(m=>m.leader===l.id),pic([3,8,6,0,5,4,2,7,11,1,10,5,7,0][i])+
        '<strong>'+l.name+'</strong><small>'+l.passive+'</small><span>◇ '+effect(l.ring)+'</span>'+(owner?'<em>Chosen by '+names(owner.pid)+'</em>':''),'du-leader'+(owner?' du-taken':''));
    }).join('')}</div>
    <p class="du-note">◇ triggers when you play Signet Ring.</p>
    ${g.cover?act('cover','Cover this choice with AI','','du-main'):''}
  </main>`;
}
const arts={ring:9,dagger:8,argument:4,experiment:10,diplomacy:0,seek:7,recon:5,dune:6,fold:1,flow:6,esmar:7,vanguard:11,drone:11};
const describe=(g,id)=>{
  const c=g.cards[id];
  return [c.name,c.affiliations.map(i=>g.groups[i]).join(' + '),c.icons.map(i=>g.groups[i]).join(' / '),c.graft?'Graft required':'',c.infiltrate?'Infiltration':'',
    c.trash?'When trashed · '+effect(c.trash):'',c.acquire?'On purchase · '+effect(c.acquire):'','Agent · '+effect(c.agent),'Reveal · '+effect(c.reveal)+(c.unload?' · Unload':'')].filter(Boolean).join('\n');
};
function face(g,id) {
  const c=g.cards[id],art=arts[id]??(c.graft?10:c.icons[0]??6);
  return pic(art)+'<strong>'+c.name+'</strong><small class="du-icons">'+
    (c.graft?'Graft · ':'')+(c.infiltrate?'Infiltrate · ':'')+(c.icons.length===4 && c.icons[3]===3?'All factions':c.icons.map(i=>['Emp','Guild','BG','Fre','Land','City','Trade'][i]).join(' / ')||(c.agent?'Special access':'Reveal only'))+
    '</small><small>'+effect(c.agent,true)+'</small><small class="du-rev">'+(c.unload?'Unload · ':'')+effect(c.reveal,true)+'</small>';
}
function player(g,p) {
  const l=g.roster.find(l=>l.id===p.leader);
  const icons=['spice','solari','water','agent'];
  return act('panel',`<div class="du-phead">${g.first===p.pid?ico('crown',15):''}<b>${names(p.pid)}${p.pid===A.st.you?' · You':''}</b>
    <strong>${p.rival?'Rival':p.points+' VP'}</strong></div>
    <small>${l?.name||'Non-scoring rival'}${p.revealed?' · Revealed':''}</small>
    <div class="du-res">${icons.map(i=>'<span class="du-'+i+'" title="'+i+'">'+ico(i,15)+(i==='agent'?p.agents:p[i])+'</span>').join('')}
    <span title="Combat strength">${ico('sword',15)}${p.strength}</span></div>
    <div class="du-inf">${p.inf.map((v,i)=>'<span class="du-group'+i+'" title="'+g.groups[i]+'">'+['E','G','BG','F'][i]+' '+v+(g.alliances[i]===p.pid?' ◆':'')+'</span>').join('')}</div>
    <small>Garrison ${p.garrison}${g.opts.ix?' / '+p.hangar+' ships':''} · Intrigue ${p.intrigueSize}</small>`,
    'p-'+p.pid,'du-player'+(g.turn===p.pid?' du-active':''),false,tone(p)+' data-avatar="'+esc(p.pid)+'"');
}
function hand(g,p) {
  if(!p)return '<div class="du-label">Spectating · Your friends are playing</div>';
  const list=g.phase==='buy' && turn(g)?p.reveal:p.hand;
  return `<div class="du-hand"><div class="du-handtitle">
      <b>${p.reveal?.length?'Revealed':'Your hand'}</b>
      <small>Deck ${p.deckSize} · Discard ${p.discard.length}</small>
      ${p.peek?'<small>Top · '+g.cards[p.peek].name+'</small>':''}
      ${act('panel','Intrigue · '+p.intrigue.length,'intrigue','du-mini')}${act('panel','Cards & tech','p-'+p.pid,'du-mini')}
    </div><div class="du-strip">${list.map((id,i)=>{
      const can=g.moves.some(m=>m.kind==='place' && m.indices.includes(i));
      return act('card',face(g,id),i,'du-card'+(selected.includes(i)?' du-selected':'')+(can?' du-legal':''),false,
        'title="'+esc(describe(g,id))+'" aria-pressed="'+selected.includes(i)+'"');
    }).join('')||'<p class="du-wait">'+(p.revealed?'Revealed · waiting for the next round':'No cards in hand')+'</p>'}</div></div>`;
}
const matches=m=>m.indices.length===selected.length && selected.every(i=>m.indices.includes(i));
function board(g) {
  const placements=moves(g,'place');
  const section=(group)=>{
    const spaces=g.spaces.filter(s=>s.group===group);
    return `<section class="du-region du-group${group}">
      <h3>${g.groups[group]}</h3><div>${spaces.map(s=>{
        const m=placements.find(m=>m.space===s.name && matches(m));
        const occupants=g.occupied[s.name]||[];
        const flag=g.blockade[s.name]?.pid||g.control[s.name];
        const cost=s.name==='Interstellar Shipping'?'Guild 2':s.name==='Sietch Tabr'?'Fre 2':
          s.name==='Sell Melange'?'2–5 spice':s.cost?effect(s.cost,true):'';
        return act('space',`<strong>${s.combat?ico('sword',12):''}${s.name}${g.voices.some(v=>v.space===s.name)?' · Voice':''}</strong>
          <small>${cost?'<b>'+cost+'</b> → ':''}${effect(s.effect,true)}${g.bonus[s.name]?' + '+g.bonus[s.name]+' spice':''}</small>
          <span class="du-occupants">${flag?'<i '+tone(byPid(g,flag))+'>⚑</i>':''}${occupants.map(id=>'<i '+tone(byPid(g,id))+' title="'+names(id)+'">'+ico('agent',17)+'</i>').join('')}</span>`,
          s.name,'du-space'+(m?' du-destination':'')+(occupants.length?' du-occupied':''),false,
          'title="'+esc([s.name,s.combat?'Combat space':'',s.cost?'Pay '+effect(s.cost):'',effect(s.effect)].filter(Boolean).join(' · '))+'"');
      }).join('')}</div></section>`;
  };
  return '<div class="du-board">'+[0,1,2,3,4,5,6].map(section).join('')+'</div>';
}
function priceFor(p,id,source,c) {
  return Math.max(0,c.cost-(source==='held'?1:0)-(id==='flow'?(p?.discount||0):0));
}
function market(g) {
  const p=mine(g);
  const listing=(id,source,i)=>{
    const c=g.cards[id],legal=moves(g,'buy').some(m=>m.source===source && m.i===i);
    return act('offer',face(g,id)+'<span class="du-price">'+priceFor(p,id,source,c)+(source==='row'?' S':' P')+'</span>'+
      (c.acquire?'<small>Acquire · '+effect(c.acquire)+'</small>':'')+(source==='reserve'?'<small>'+g.reserve[id]+' left</small>':''),
      source+' '+i,'du-card du-offer'+(legal?' du-legal':''),false,'title="'+esc(describe(g,id))+'"');
  };
  return `<div class="du-market"><h3>Imperium Row · ${g.deckSize} left <span>${p?.persuasion||0} persuasion</span></h3>
    <div>${g.market.map((id,i)=>listing(id,'market',i)).join('')}</div>
    ${p?.held?.length?'<h3>Manipulate · held for this reveal</h3><div>'+p.held.map((id,i)=>listing(id,'held',i)).join('')+'</div>':''}
    <h3>Reserve ${g.opts.imm?'<span>Tleilaxu Row · '+(p?.specimen||0)+' specimens</span>':''}</h3>
    <div>${['liaison','flow'].map(id=>listing(id,'reserve',id)).join('')}
    ${g.opts.imm?'<section class="du-force"><b>Reclaimed Forces</b><small>3 specimens</small>'+(
      moves(g,'forces').length?moves(g,'forces').map(m=>choice(m,m.label,'du-mini')).join(''):'<small>Recruit 2 troops or advance Tleilaxu</small>')+'</section>':''}
    ${g.row.map((id,i)=>listing(id,'row',i)).join('')}</div>
    <p>P = persuasion · S = specimens. Select a card to inspect or acquire it.</p></div>`;
}
const markers=(g,test)=>g.players.filter(test).map(q=>'<b '+tone(q)+' title="'+names(q.pid)+'">●</b>').join('');
function ix(g) {
  return `<div class="du-tech"><h3>Shipping</h3><div class="du-line">${['Start','2 spice or dividends','2 troops + influence','Tech −2'].map((x,i)=>
    '<span>'+i+' · '+x+'<br>'+markers(g,q=>q.freighter===i)+'</span>').join('')}</div>
    <p>Recall to collect your current level and every level below it.</p>
    <h3>Ix · ${mine(g)?.negotiators||0} negotiators</h3><div class="du-tiles">${g.stacks.map(({tile:t,left},i)=>
      t?`<div>${front(t)}<strong>${t.name}</strong><small>${t.cost} spice · ${left} left</small>
        <p>${t.gain?'Acquire · '+effect(t.gain):''}</p><p>${t.passive||effect(t.active)}</p>
        ${g.moves.filter(m=>m.tile===i).map(m=>choice(m,m.label,'du-mini')).join('')}</div>`:'<div>Empty stack</div>').join('')}</div>
    <p>Each negotiator you return reduces the price by 1 spice. Commission at most two dreadnoughts.</p></div>`;
}
function lab(g) {
  const p=mine(g);
  return `<div class="du-lab"><h3>Tleilaxu · ${p?.specimen||0} specimens</h3>
    <div class="du-line">${['Start','—','Intrigue','—','1 VP'+(g.prize?' + 2 spice':''),'—','Intrigue','1 VP'].map((x,i)=>
      '<span>'+x+'<br>'+markers(g,q=>q.beetle===i&&!q.rival)+'</span>').join('')}</div>
    <h3>Research</h3>
    <div class="du-path">${g.research.map((col,x)=>Object.entries(col).map(([y,reward])=>{
      const m=g.moves.find(m=>m.key==='research' && m.y===+y);
      const target=p && x===p.x+1 && m;
      return '<div style="grid-column:'+(x+1)+';grid-row:'+(+y+3)+' / span 2">'+
        (target?choice(m,effect(reward),'du-mini du-main'):x?effect(reward,true):'Start')+
        '<span>'+markers(g,q=>q.x===x && q.y===+y && !q.rival)+'</span></div>';
    }).join('')).join('')}</div>
    <p>DNA I · Column 4 unlocks top-decking Tleilaxu cards. DNA II · At column 8, further research draws a card.</p></div>`;
}
function conflict(g) {
  const c=g.conflict;
  if(!c)return '<div class="du-conflict"><h3>Before round one</h3><strong>'+phaseLabels[g.phase]+'</strong></div>';
  return `<div class="du-conflict">${pic(11)}<h3>Conflict ${['','I','II','III'][c.tier]}</h3>${act('panel',esc(c.name),'conflict','du-mini')}
    ${c.rewards.slice(0,g.players.filter(p=>!p.rival).length===4?3:2).map((r,i)=>'<small>'+(i+1)+' · '+effect(r,true)+(!i && c.flag?' + control':'')+'</small>').join('')}
    <div class="du-line">${g.players.map(p=>'<b '+tone(p)+' title="'+names(p.pid)+'">'+names(p.pid)+' '+p.strength+'</b>').join('')}</div></div>`;
}
const help={intel:'Keep one intrigue. The other goes back on top.',setAside:'Choose a card for your second turn.',
  win:'Play a victory intrigue or continue.',loss:'Play Harvest Cells or continue.',afterDeploy:'Play a plot or end your turn.',
  response:'Choose your response.',reward:'Choose your reward.',agent:'Select a card, then a highlighted space.',resolve:'Choose units to deploy or end your turn.',buy:'Select a market card to buy it or finish your reveal.',
  combat:'Play combat intrigues or pass. A new play reopens combat.',defense:'Use your control bonus?',end:'Play any endgame intrigues before confirming.',
  secret:'Choose two secret factions for Masterstroke.',rivalChoice:'Choose a tied faction for House Hagal.',occupy:'Place a dreadnought until next combat ends.'};
function actions(g,p) {
  if(!turn(g))return '<h3>'+phaseLabels[g.phase]+'</h3><h2>'+person(g,g.turn)+'</h2><p>'+(p?'Waiting for their choice.':'You are watching this game.')+'</p>'+
    (g.cover?act('cover','AI covers one decision','','du-main'):'');
  const standard=['aside','deploy','pass','done','defense','finish','secret','rival','occupy'];
  const effects=g.queue.map((token,i)=>table3.orderPanel(g,p,i)||'<div class="du-effect"><b>'+effect(token)+'</b>'+
    g.moves.filter(m=>m.kind==='effect' && m.index===i).map(m=>choice(m,esc(m.label)+(m.reward?' · '+effect(m.reward):''),'du-mini')).join('')+'</div>').join('');
  const partners=selected.length && !moves(g,'place').some(matches);
  const message=partners?'Choose a second card for Graft.':selected.length?'Choose a highlighted space.':help[g.phase];
  return `<h3>Your turn · ${phaseLabels[g.phase]}</h3>
    ${g.phase==='buy'?'<h2>'+p.persuasion+' persuasion</h2>':''}
    <p>${effects?'Resolve the effects below in your preferred order.':message}</p>
    ${effects}
    ${table3.orderPanel(g,p,null)}<div class="du-choices">${g.moves.filter(m=>standard.includes(m.kind)&&!(m.kind==='deploy'&&table3.orderPanel(g,p,null))).map(m=>choice(m,m.label,'du-main')).join('')}
    ${moves(g,'reveal').map(m=>choice(m,'Reveal hand','du-main')).join('')}
    ${moves(g,'plot').map(m=>choice(m,'Play '+m.label,'du-minor')).join('')}
    ${moves(g,'activate').map(m=>choice(m,'Use '+m.label,'du-minor')).join('')}
    ${moves(g,'atomics').map(m=>act('confirm','Family Atomics',m.move,'du-minor')).join('')}
    ${moves(g,'release').map(m=>choice(m,m.label,'du-minor')).join('')}</div>`;
}
function table(g) {
  const p=mine(g),tabs={board:'Arrakis',market:'Market',...g.opts.ix?{ix:'Ix'}:{},...g.opts.imm?{lab:'Research'}:{}};
  return `<div class="du-game">
    <aside class="du-players">${g.players.map(q=>player(g,q)).join('')}
      <button class="du-log" data-act="du-panel" data-k="log">${g.log.slice(0,2).map(l=>'<small>'+person(g,l.pid)+' '+esc(l.text)+'</small>').join('')}</button>
    </aside>
    <section class="du-center"><nav>${Object.entries(tabs).map(([k,label])=>act('tab',label,k,k===tab?'du-on':'')).join('')}</nav>
      <div class="du-pane">${({board,market,ix,lab})[tab](g)}</div></section>
    <aside class="du-right">${conflict(g)}<div class="du-actions" aria-live="polite">${actions(g,p)}</div></aside>
    ${hand(g,p)}
  </div>`;
}
function result(g) {
  return '<div class="du-final"><h3>Final scores</h3><h2>'+g.winners.map(id=>person(g,id)).join(' & ')+' won</h2>'+
    g.players.filter(p=>!p.rival).sort((a,b)=>b.points-a.points).map(p=>player(g,p)).join('')+
    '<p>Ties use Chaumurky, spice, Solari, water, then troops in garrison.</p>'+
    (A.isHost()?act('again','Play again','','du-main')+act('room','Return to room'):'Waiting for the host.')+'</div>';
}
function front(item) {
  return '<img class="du-front" loading="lazy" alt="'+esc(item.name)+'" src="/games/dune/front/'+esc(item.printId)+'.webp">';
}
function cardDetails(g,id) {
  return '<div class="du-details">'+front(g.cards[id])+'<p>'+esc(describe(g,id))+'</p></div>';
}
function dialogContent(g) {
  const extra=table3.content(panel,g);
  if(extra!=null)return extra;
  const p=mine(g);
  if(panel==='conflict' && g.conflict)return '<h2>'+esc(g.conflict.name)+'</h2>'+front(g.conflict)+conflict(g);
  if(panel==='quick-zh'&&A.catalog?.dune)return '<h2>快速說明</h2>'+A.catalog.dune.rules.map(([,title,,text])=>'<h3>'+esc(title)+'</h3><p>'+esc(text)+'</p>').join('');
  if(panel==='rules')return `<h2>Practice table</h2>${A.catalog?.dune?act('panel','繁體中文快速說明','quick-zh'):''}
    <p>${settingLabels[g.opts.variant]} · ${[g.opts.ix?'Rise of Ix':'',g.opts.imm?'Immortality':''].filter(Boolean).join(' + ')||'Base game'} · ${g.goal} VP</p>
    <p>Cards use the printed inventory. Open Cards &amp; tech to inspect your hand. Some timing interactions and the two-player rival remain simplified.</p>
    <h3>Choose a leader</h3><p>${orderHelp[g.opts.draft]} Ties on the dice are rerolled within the tied group.</p>
    <h3>Send an agent</h3><p>Pick a card, then a glowing destination. Crossed blades mark combat spaces. Deploy any newly recruited units plus up to two from your garrison. Look for the cost before the arrow.</p>
    <p>Faction initials are E for Emperor, G for Guild, BG for Bene Gesserit and F for Fremen. Reach 2 for a point and 4 for the alliance. Pass its holder to claim it.</p>
    <h3>Reveal and buy</h3><p>Reveal ends your agent turns for this round. Buy cards with persuasion or specimens, then finish. Cards go to your discard unless you choose an available top-deck option.</p>
    ${g.opts.ix?'<h3>Rise of Ix</h3><p>Advance freight or recall it for accumulated rewards. Negotiate for cheaper tech. Dreadnoughts give 3 strength and can take temporary control. Infiltration bypasses enemy agents only.</p>':''}
    ${g.opts.imm?'<h3>Immortality</h3><p>Graft requires exactly two cards and uses either card’s icons. Research advances rightward. Specimens use your reserve troops. Family Atomics replaces the Imperium Row once per game.</p>':''}
    <h3>Combat and endgame</h3><p>Troops give 2 strength. Swords count only with a unit in combat. Play intrigue or pass until everyone passes in succession. Tied players drop one reward tier. Third rewards require four seats.</p>
    <p>Finish the round when anyone reaches ${g.goal} VP or after conflict ten. Confirm endgame intrigues and compare scores.</p>`;
  if(panel==='exit')return '<h2>Return to the room?</h2><p>This ends the match for everyone. Your room and settings stay.</p>'+act('room','Return to room','','du-back');
  if(panel==='log')return '<h2>Table log</h2>'+(table3.ready?act('step','Replay previous move',-1,'',!g.rev):'')+(g.battle?.length?'<h3>Last combat</h3><p>'+g.battle.map(v=>person(g,v.pid)+' · '+v.strength+' strength · '+effect(v.reward)).join('<br>')+'</p>':'')+
    g.log.map(l=>'<div class="du-event"><small>'+(l.round?'R'+l.round:'Draft')+'</small> '+person(g,l.pid)+' '+esc(l.text)+'</div>').join('');
  if(panel==='intrigue' && p)return '<h2>Your intrigue</h2>'+ (p.intrigue.map((c,i)=>{
    const m=moves(g,'plot').find(o=>o.i===i);
    return '<div class="du-details">'+front(c)+'<p>'+esc(c.name)+'<br>'+esc(c.when)+(m?choice(m,'Play'):'')+'</p></div>';
  }).join('')||'<p>You have no intrigue cards.</p>');
  if(panel==='confirm')return '<h2>Use Family Atomics?</h2><p>Remove the entire Imperium Row for the rest of the game. You can do this only once.</p>'+choice(g.moves[confirmMove],'Replace row','du-back');
  if(panel.startsWith('p-')) {
    const q=byPid(g,panel.slice(2)),l=g.roster.find(l=>l.id===q.leader);
    const list=arr=>arr.map(id=>g.cards[id].name).join(' · ')||'—';
    return '<h2>'+person(g,q.pid)+'</h2>'+(table3.ready&&q.seat&&!q.rival?act('look','View seat '+q.seat,'seat-'+q.seat):'')+(l?front(l)+'<h3>'+l.name+'</h3><p>'+l.passive+' ◇ '+effect(l.ring)+'</p>':'')+
      (q.aside?'<p>Set aside · '+g.cards[q.aside].name+'</p>':'')+
      (q.snoopers?'<p>Snoopers · '+q.snoopers.map(i=>g.groups[i]).join(' · ')+'</p>':'')+
      (q.secret?'<p>Secret · '+q.secret.map(i=>g.groups[i]).join(' + ')+'</p>':'')+
      '<p>'+q.points+' VP · '+q.agents+' agents · '+q.persuasion+' persuasion · '+q.sword+' swords<br>'+
      q.spice+' spice · '+q.solari+' Solari · '+q.water+' water<br>'+
      q.supply+' supply · '+q.garrison+' garrison · '+q.troops+' deployed<br>'+
      q.inf.map((v,i)=>g.groups[i]+' '+v).join(' · ')+'</p>'+
      (g.opts.ix?'<p>'+q.hangar+' ships ready · '+q.dreads+' deployed · Freight '+q.freighter+' · '+q.negotiators+' negotiators</p>':'')+
      (g.opts.imm?'<p>Research '+q.x+' · Tleilaxu '+q.beetle+' · '+q.specimen+' specimens · Atomics '+(q.atomics?'ready':'used')+'</p>':'')+
      '<p>'+[q.master?'Swordmaster':'',q.council?'High Council':''].filter(Boolean).join(' · ')+'</p>'+
      q.tech.map(t=>'<p>'+t.name+' · '+((t.passive||'Acquired')+(t.used?' (used)':''))+'</p>').join('')+
      '<h3>Cards</h3><p>'+q.handSize+' in hand · '+q.deckSize+' in deck · '+q.intrigueSize+' intrigue</p><p>Played · '+list(q.played)+'<br>Revealed · '+list(q.reveal||[])+'</p><p>Discard · '+list(q.discard)+'</p>'+
      (q===p&&q.hand&&!g.replay?q.hand.map(id=>cardDetails(g,id)).join(''):'');
  }
  if(panel.startsWith('space:')) {
    const s=g.spaces.find(x=>x.name===panel.slice(6));
    const dest=moves(g,'place').filter(o=>o.space===s.name && (!selected.length||matches(o)));
    return '<h2>'+s.name+'</h2><p>'+g.groups[s.group]+(s.group<4?' · +1 influence':'')+(s.combat?' · Combat':'')+'</p>'+
      '<p>Cost · '+(s.cost?effect(s.cost):'Free')+'<br>Gain · '+effect(s.effect)+'</p>'+
      (g.occupied[s.name]?'<p>Occupied by '+g.occupied[s.name].map(id=>person(g,id)).join(', ')+'</p>':'')+
      (g.control[s.name]||g.blockade[s.name]?'<p>Controlled by '+person(g,g.blockade[s.name]?.pid||g.control[s.name])+'</p>':'')+
      (dest.length?'<h3>Send an agent with</h3>'+dest.map(o=>choice(o,o.indices.map(i=>g.cards[p.hand[i]].name).join(' + ')+(o.detail?' · '+o.detail:''))).join(''):
      '<p>No legal placement here right now.</p>');
  }
  if(panel.startsWith('card:'))return cardDetails(g,panel.slice(5));
  if(panel.startsWith('offer:')) {
    const [source,i]=panel.slice(6).split(' '),id=source==='reserve'?i:source==='held'?p.held[+i]:g[source][+i];
    const opts=moves(g,'buy').filter(o=>o.source===source && String(o.i)===i);
    return cardDetails(g,id)+'<p>Cost · '+priceFor(p,id,source,g.cards[id])+(source==='row'?' specimens':' persuasion')+'</p>'+
      (opts.length?opts.map(o=>choice(o,'Acquire'+(o.top?' on top':' to discard'),'du-main')).join(''):'<p>Acquire during your reveal with enough resources.</p>');
  }
  return '';
}
function render(main,st) {
  const g=st.game,key=g.match+'-'+g.rev;
  // A reconnect, spectator transition or revocation may keep the game revision.
  // Discard every private control and cached mesh before rendering the new seat.
  const scope=JSON.stringify([g.match,st.you,g.phase==='private',
    g.players.some(p=>p.pid===st.you&&Array.isArray(p.hand))]);
  if(scope!==viewer){
    if(viewer!==null)table3.stop();
    viewer=scope;panel=last='';selected=[];tab='board';busy=false;confirmMove=null;
  }
  if(g.phase==='private'){
    table3.stop();
    main.innerHTML='<section class="du du-play"><div class="du-final"><h2>Private table</h2><p>The next game will be available when the group returns to the room.</p>'+(g.cover?act('cover','AI covers one decision','','du-main'):'')+(A.isHost()?act('room','Return to room'):'')+'</div></section>';return;
  }
  const wasOurs=main.querySelector('.du-actions') && last.startsWith(g.match);
  const oldTab=tab;
  setupCode='';
  if(last!==key) {
    selected=[];confirmMove=null;
    if(!['rules','log','exit'].includes(panel)||g.phase==='final'||!last.startsWith(g.match))panel='';
    tab=!turn(g) && wasOurs?oldTab:g.queue.includes('research')?'lab':
      g.queue.some(t=>/^(tech|negotiate|freight|bargain)/.test(t))?'ix':
      turn(g) && (g.phase==='buy'||g.queue.includes('harvestBuy'))?'market':'board';
    if(g.phase==='final'&&!table3.replay)panel='result';
    last=key;
  }
  const oldScroll=document.getElementById('du-dialog')?.scrollTop||0;
  const scroll=document.querySelector('.du-strip')?.scrollLeft||0;
  const pane=document.querySelector('.du-pane');
  const pos=oldTab===tab && pane?[pane.scrollLeft,pane.scrollTop]:null;
  const cinematic=table3.render(main,g,selected);
  if(!cinematic)A.keepFocus(main,()=>{
    main.innerHTML='<section class="du du-play">'+titleBar(g,st)+(g.phase==='draft'?draft(g):g.phase==='final'?result(g):table(g))+
      '<dialog id="du-dialog" aria-label="Table details"></dialog></section>';
  });
  const strip=main.querySelector('.du-strip');
  if(strip)strip.scrollLeft=scroll;
  const newPane=main.querySelector('.du-pane');
  if(newPane && pos)[newPane.scrollLeft,newPane.scrollTop]=pos;
  const dlg=document.getElementById('du-dialog');
  if(!panel){
    if(dlg.open)dlg.close();
    if(dlg.hasChildNodes())dlg.replaceChildren();
    delete dlg.dataset.panel;
  }
  if(panel) {
    const same=dlg.dataset.panel===panel;
    dlg.dataset.panel=panel;
    A.keepFocus(dlg,()=>{dlg.innerHTML=act('close',ico('close'),'','du-x',false,'aria-label="Close"')+dialogContent(table3.replay||g)});
    dlg.oncancel=e=>{e.preventDefault();close();};
    dlg.onclick=e=>{
      const r=dlg.getBoundingClientRect();
      if(e.target===dlg&&(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom))close();
    };
    if(!dlg.open)dlg.showModal();
    if(!same)dlg.querySelector('.du-x')?.focus({preventScroll:true});
    dlg.scrollTop=same?oldScroll:0;
  }
}
function close(){panel='';A.render();}
function open(key){panel=key;A.render();}
async function send(move,cover=false) {
  const g=play();
  if(!g || busy || table3.replay || table3.practicing)return;
  const request=busy={};
  try{
    const r=await A.emit('pick',{match:g.match,rev:g.rev,move,cover});
    if(busy===request&&!r.ok)A.toast(r.error||'That choice is no longer available.');
  }finally{if(busy===request)busy=false}
}
A.on('du-cover',()=>send(undefined,true));
A.on('du-move',(_,k)=>send(+k));
A.on('du-panel',(_,k)=>open(k));
A.on('du-close',close);
A.on('du-confirm',(_,k)=>{confirmMove=+k;open('confirm');});
A.on('du-room',()=>{panel='';A.emit('toRoom');});
A.on('du-again',async()=>{const r=await A.emit('again');if(!r.ok)A.toast(r.error||'Unable to start.');});
A.on('du-offer',(_,k)=>open('offer:'+k));
A.on('du-tab',(_,k)=>{tab=k;A.render();});
function onCard(k){
  const g=play(),p=mine(g),i=+k,places=moves(g,'place');
  if(!p||table3.practicing||table3.replay)return;
  const list=g.phase==='buy'&&turn(g)?p.reveal:p.hand;
  if(!list?.[i])return;
  if(!places.some(m=>m.indices.includes(i)))return open('card:'+list[i]);
  table3.cue(selected.includes(i)?'back':'select');
  if(selected.includes(i))selected=selected.filter(j=>j!==i);
  else if(selected.length===1 && places.some(m=>m.indices.includes(i) && m.indices.includes(selected[0])))selected.push(i);
  else selected=[i];
  tab='board';A.render();
  if(selected.length&&places.some(matches))table3.showMap();
}
A.on('du-card',(_,k)=>onCard(k));
function resetSelection(){selected=[];table3.cue('back');A.render()}
A.on('du-reset',resetSelection);
function onSpace(k){
  const g=play(),m=moves(g,'place').find(x=>x.space===k && matches(x));
  if(m && !m.detail && moves(g,'place').filter(x=>x.space===k && matches(x)).length===1)send(m.move);
  else open('space:'+k);
}
A.on('du-space',(_,k)=>onSpace(k));
const table3=controls(A,{act,choice,names,open,send,player,phaseLabels,help,front,effect,result,onCard,onSpace,actions,describe,lab,ix,resetSelection});
return {stop:table3.stop,title:'Dune: Imperium',settings,lobby,render,myMove:st=>turn(st.game)?'Your turn · Dune: Imperium':''};
}
