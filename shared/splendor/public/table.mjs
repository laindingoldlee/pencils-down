// Shared view logic for the flat and 3D presentations. Each mount owns its own state.
import { basket, bindKeys, attachPreview } from './controls.mjs';

export function createTable(api, R, salon = null, browser = window) {
const { document } = browser;
const { esc, nameOf } = api;
const { sum,zero,owed,payment,canBuy,qualifies,takes }=R;
const gems=['Diamond','Sapphire','Emerald','Ruby','Onyx','Gold'];
const tiers=['I','II','III'];
const tier=i=>(i>2?'Orient ':'')+tiers[i%3];
// Art is a local display preference. All players share the same cards and actions.
const artKey='gn.splendor.art.v1';
const editions={
  A:{name:'Illuminated Manuscript',subtitle:'Painted vellum, lapis blue and gold leaf'},
  C:{name:'Medieval Tapestry',subtitle:'Woven flowers, forest green and silk'},
  original:{name:'Original Metalwork',subtitle:'Gilt frames, painted scenes and inset gems'}
};
let edition='A';
try {
  const saved=browser.localStorage.getItem(artKey);
  if (Object.hasOwn(editions,saved)) edition=saved;
} catch {}
document.documentElement.dataset.splendorArt=edition;
function chooseArt(id) {
  if (!Object.hasOwn(editions,id) || edition===id) return;
  const layoutChanged=edition==='original'||id==='original';
  edition=id;
  document.documentElement.dataset.splendorArt=id;
  try { browser.localStorage.setItem(artKey,id); } catch {}
  // Only the original edition uses separate prints, numerals and metal chip badges.
  // Redraw from the current seat's existing view without submitting an action.
  if ((layoutChanged || salon) && current()) {
    draw();
    document.querySelector('#sj-dialog [data-act="sj-edition"][aria-pressed="true"]')?.focus({preventScroll:true});
    return;
  }
  for (const el of document.querySelectorAll('[data-act="sj-edition"]')) {
    el.setAttribute('aria-pressed',String(el.dataset.k===id));
  }
}
// The WebP sheets are exported in row-major order. CSS selects the active edition.
const artGrids={faces:[5,3],court:[4,3],backs:[3,1],places:[3,4],seats:[3,4],marks:[7,7]};
function artCell(kind,n,cls=''){
 const [nx,ny]=artGrids[kind], pos=(k,num)=>num===1?'0%':(100*k/(num-1)).toFixed(6)+'%';
 const left=pos(n%nx,nx), top=pos(Math.floor(n/nx),ny);
 return '<i aria-hidden="true" class="mt-cell mt-'+kind+' '+cls+'" data-index="'+n+'" style="background-position:'+left+' '+top+';background-size:'+nx+'00% '+ny+'00%"></i>';
}
const gemArt=(col)=>artCell('marks',42+col,'mt-jewel');
const scoreArt=n=>n?artCell('marks',34+n,'mt-points'):'';
const costArt=(color,n)=>artCell('marks',7*color+n-1,'mt-roundel');

function artPicker(){
  return '<div class="mt-styles" role="group" aria-label="Artwork style">'+Object.entries(editions).map(([id,e])=>
    `<button type="button" data-act="sj-edition" data-k="${id}" class="mt-choice" aria-pressed="${id===edition}">
      <span class="mt-preview"><img class="mt-fan" width="608" height="396" draggable="false" alt="" src="/games/splendor/art/medieval/${id}-preview.webp"></span>
      <span class="mt-choice-label"><span class="mt-radio"></span>${e.name}</span>
      <span class="mt-caption">${e.subtitle}</span>
    </button>`).join('')+'</div>';
}
const path = key => '/games/splendor/art/' + key + '.webp' + (key.startsWith('card-')?'?v=linen-1':'');
const img=(key,cls='')=>{
  if(edition!=='original'){
    const i=Number(key.split('-')[1]);
    if(key.startsWith('seat-'))return artCell('seats',i,cls);
    if(key.startsWith('place-'))return artCell('places',i,cls);
    if(key.startsWith('back-'))return artCell('backs',i,cls);
  }
  return '<img class="'+cls+'" alt="" draggable="false" src="'+path(key)+'">';
};
const chip=(i,cls='')=>`<span class="sj-coin sj-c${i} ${cls}">${img(gems[i].toLowerCase())}</span>`;
const playerName=pid=>esc(nameOf(pid));
const fmt=amounts=>amounts.map((n,i)=>n?n+' '+gems[i]:'').filter(Boolean).join(', ')||'free';
const type=c=>c.effect==='gold'?'Two virtual gold':c.color==null?'Copy a bonus':gems[c.color]+(c.mult===2?' ×2':'')+' bonus';
const priceText=c=>c.effect==='trade'?'discard 2 '+gems[c.discard]+' cards':fmt(c.cost);
const label=c=>`Level ${tier(c.level)} · ${type(c)} · ${c.points} prestige · costs ${priceText(c)}${c.effect==='gift'?' · free level II':c.effect==='pair'?' · free level I':''}`;
const effects={
  gold:'Discard this card on a later purchase to spend up to two wild gold. Unused value is lost.',
  copy:'Copy one bonus you already own. The copy keeps that colour.',
  pair:'Copy an owned bonus, then take a free face-up level I card, including its effect.',
  double:'Gives two discounts of its colour. Counts as one card for objectives.',
  gift:'Take a free face-up level II card and apply its effect.',
  trade:'Discard two cards of the marked colour. Discard copied cards first. Their bonuses and prestige are lost.'
};
const btn=(act,title,extra='',disabled=false)=>
  `<button type="button" data-act="sj-${act}" class="sj-btn ${extra}" ${disabled?'disabled':''}>${title}</button>`;
const option=(act,k,title,pressed=false,disabled=false,cls='')=>
  `<button type="button" data-act="sj-${act}" data-k="${k}" class="sj-btn ${pressed?'sj-main':''} ${cls}" aria-pressed="${pressed}" ${disabled?'disabled':''}>${title}</button>`;
const current=()=>api.st?.game?.id==='splendor'?api.st.game:null;
const seat=g=>g.players.find(p=>p.pid===api.st.you);
const myTurn=g=>g.phase!=='final' && g.players[g.turn].pid===api.st.you;
const active=g=>myTurn(g) && g.phase==='play';
const available=(g,p)=>g.market.flat().filter(Boolean).concat(p?.hand||[]);
const choices=g=>takes(g.bank);
const selectedColors=()=>selection.slice().sort();
const reduce=()=>api.S?.lowMotion||browser.matchMedia('(prefers-reduced-motion: reduce)').matches;
let last,panel,selection=[],returned=zero(),pay,busy=false,overhead=false,hints;
const cameraKey=salon?'lt.splendor3d.overhead':'lt.splendor.overhead';
try { overhead=browser.localStorage.getItem(cameraKey)==='1'; } catch {}
bindKeys(api,document);
let restoreFocus=null,copy,discards=[],virtual=0,expanded=false,east=false;
const total=p=>sum(p.chips);
const clear=()=>{selection=[];returned=zero();panel=null;pay=null;copy=null;discards=[];virtual=0;};
const draw=()=>api.render();
function settings(st) {
  const ids=st.players.filter(p=>p.connected);
  const opts=st.settings.splendor||{};
  const first=ids.find(p=>p.pid===opts.first)||ids[0];
  const any=Object.keys(R.modules).some(k=>opts[k]);
  const group=(title,keys)=>`<div class="sj-box"><h3>${title}</h3>${keys.map(k=>{
    const [name,help]=R.modules[k];
    return `<button type="button" role="switch" aria-checked="${!!opts[k]}" aria-label="${name}" data-act="sj-mod" data-k="${k}" ${api.isHost()?'':'disabled'}>
      <span><strong>${name}</strong><small>${help}</small></span><i>${opts[k]?'On':'Off'}</i></button>`;
  }).join('')}</div>`;
  return `<section class="setting stack sj-settings mt-lobby">
    <div class="sj-switch-head"><strong>Choose your artwork</strong><span>Only on this device</span></div>
    ${artPicker()}
  </section><div class="setting stack">
    <strong>First player · choose the youngest</strong>
    <div class="sj-first">${ids.map(p=>`<button class="btn ${first===p?'primary':''}" data-act="sj-first"
      data-k="${esc(p.pid)}" aria-pressed="${first===p}" ${api.isHost()?'':'disabled'}>${esc(p.name)}</button>`).join('')}</div>
    <span class="muted">2–4 players including bots. ${opts.cities?'Complete a city to start the final round.':'Finish the round at 15 prestige.'}</span>
  </div><section class="setting stack sj-settings">
    <div class="sj-switch-head"><strong>Expansions</strong>
      ${any?`<button class="linkbtn" data-act="sj-base" ${api.isHost()?'':'disabled'}>Base game only</button>`:'<span>Base game only</span>'}</div>
    <div class="sj-switches">${group('The Silk Road',['cities','posts'])}${group('The Sun Never Sets',['orient','forts'])}</div>
  </section>`;
}
function costs(cost,bonus) {
  return cost.map((n,i)=>n?`<b title="${gems[i]} × ${n}" class="sj-pip sj-c${i} ${bonus && bonus[i]>=n?'sj-met':''}">${n}</b>`:'').join('');
}
function face(c){
  const original=edition==='original', gem=original?chip:gemArt;
  const art=c.level%3*5+(c.color??(c.effect==='gold'?3:1));
  const badge=c.effect==='gold'?gem(5)+gem(5):c.color==null?'<span class="sj-prism"></span>':gem(c.color).repeat(c.mult||1);
  const mark=c.effect==='pair'?'＋ I':c.effect==='gift'?'＋ II':c.effect==='copy'?'✧':'';
  const price=c.effect==='trade'?`<b class="sj-pip sj-trade sj-c${c.discard}">×2</b>`:
    original?costs(c.cost):c.cost.map((n,i)=>n?costArt(i,n):'').join('');
  const print=original?img('card-'+art,'sj-print'):artCell('faces',art,'mt-under');
  const score=original && c.points?`<span class="sj-points">${c.points}</span>`:scoreArt(c.points);
  return `<span class="sj-face ${original?'sj-original':'mt-card'} ${c.effect?'sj-eastern':''}" role="img" aria-label="${esc(label(c))}">
    ${print}${score}<span class="${original?'sj-bonus':'mt-bonus'}">${badge}</span>
    ${mark?`<span class="sj-power">${mark}</span>`:''}
    <span class="${original?'sj-price':'mt-prices'}">${price}</span></span>`;
}
const tower=(g,pid,n=1)=>`<span class="sj-tower">${img('fort-'+g.players.findIndex(q=>q.pid===pid))}<b>${n}</b></span>`;
function cardOptions(id) {
  const cue=hints?.cards.get(id);
  if(!cue)return '';
  return cue.free?'Take free':cue.buy?(cue.reserve?'Buy or reserve':'Buy'):'Reserve';
}
function nobleProgress(progress) {
  const rows=progress.requirements.map(({color,have,need,met})=>
    `<li class="${met?'lb-met':''}">${chip(color)} ${gems[color]} <b>${have} / ${need}</b>
      <span>${met?'✓ Met':(need-have)+' more'}</span></li>`).join('');
  return `<ul class="lb-conditions" aria-label="Your cards and noble requirements">${rows}</ul>`;
}
function nobleLabel(id) {
  const progress=hints?.nobles.get(id);
  if(!progress)return '';
  return ' · '+progress.requirements.map(({color,have,need,met})=>
    gems[color]+' '+have+' of '+need+(met?' met':'')).join(', ')+(progress.met?' · All requirements met':'');
}
function card(c,p,extra='') {
  if(!c) return '<span class="sj-empty"></span>';
  const g=current(),f=g.forts[c.id];
  const afford=p && R.accessible(g,p,c) && canBuy(p,c);
  const action=cardOptions(c.id);
  const tag=label(c)+(action?' · '+action:afford?' · affordable':'')+(f?' · '+f.n+' towers of '+playerName(f.pid):'');
  return `<button class="sj-card sj-piece ${afford?'sj-afford':''} ${extra}" data-act="sj-card" data-k="${c.id}"
    aria-label="${tag}" aria-haspopup="dialog">${face(c)}${f?tower(g,f.pid,f.n):''}</button>`;
}
function tile(n,p){
 if(edition==='original'){
   // The two expansion nobles reuse portraits, but always show their own requirements.
   return `<span class="sj-tile" role="img" aria-label="Noble · 3 prestige · ${esc(fmt(n.cost))}">
     ${img('noble-'+(n.id%10),'sj-print')}<span class="sj-points">${n.points||3}</span>
     <span class="sj-price">${costs(n.cost,p?R.counts(p):null)}</span></span>`;
 }
 const owned=p?R.counts(p):[],req=n.cost.map((q,c)=>({q,c})).filter(v=>v.q>0);
 const met=req.map(({q,c},i)=>owned[c]>=q?'<i aria-hidden="true" class="mt-met" style="left:'+(50+(i-(req.length-1)/2)*24.44)+'%">✓</i>':'').join('');
 return '<span class="sj-tile mt-tile" role="img" aria-label="Noble · 3 prestige · '+esc(fmt(n.cost))+'">'+artCell('court',n.id,'mt-under')+met+'</span>';
}
function back(level) {
  return `${img('back-'+(level%3),'sj-print')}<span class="sj-numeral">${tiers[level%3]}</span>${level>=3?'<span class="sj-east">Orient</span>':''}`;
}
function deck(level,count) {
  const label=hints&&!hints.decks.has(level)?'Level ':'Reserve from level ';
  return `<button data-act="sj-deck" data-k="${level}" class="sj-card sj-piece sj-deck ${level>=3?'sj-orient':''}" aria-label="${label}${tier(level)} · ${count} left" ${count?'':'disabled'}>
    ${count?back(level)+`<span class="sj-stack-count">${count}</span>`:'—'}</button>`;
}
function player(p,i,g) {
  const self = p.pid === api.st.you, turn = i === g.turn && g.phase !== 'final';
  const count=total(p);
  return `<button class="sj-player ${turn?'sj-lit':''} ${self?'sj-self':''}" data-act="sj-player" data-k="${i}" data-seat="${p.pid}" aria-haspopup="dialog"
    aria-label="Open ${playerName(p.pid)}’s collection${self?' (you)':''} · ${p.score} prestige · ${count} chips · ${p.hand.length} reserved">
    <span class="sj-head"><span data-avatar="${p.pid}">${img('seat-'+p.portrait)}</span>
    <span class="sj-who"><strong>${playerName(p.pid)}${self?' · you':''}</strong>
    <small>${!api.player(p.pid)?.connected?'Away':i===0?'First player':turn?'Playing':'Seat '+(i+1)} · ${p.hand.length} held</small></span>
    ${g.mods.forts?tower(g,p.pid,R.towersLeft(g,p)):''}<strong class="sj-score" aria-label="${p.score} prestige">${p.score}</strong></span>
    <span class="sj-ledger">${p.chips.map((n,j) => `<span title="${gems[j]} · ${n} chips${j===5?'':' · '+p.bonus[j]+' bonuses'}">
      ${chip(j)}<b>${n}</b><small class="${p.bonus[j]?'sj-plus':''}">${j===5?'◆':'+'+p.bonus[j]}</small></span>`).join('')}
      <span class="sj-tally ${count>10?'sj-over':''}" title="Total chips including gold · limit 10">
        <b>${count}</b><small>${count===1?'chip':'chips'}</small></span></span>
  </button>`;
}
// Never read an opponent's hidden faces. The summary uses only public totals
// and the card preview searches the market and the viewer's own hand.
function preview(g,p,action,key) {
  if(action==='sj-noble'){
    const progress=hints?.nobles.get(key);
    if(!progress)return '';
    return `<strong>Noble · 3 prestige</strong>${nobleProgress(progress)}
      <small>${progress.met?'All requirements met · Eligible at turn end':'Each development counts once. Chips do not count.'}</small>`;
  }
  if(action==='sj-deck'){
    if(!hints?.decks.has(key))return '';
    const peek=R.has(p,1)&&g.remaining[key]>=2;
    return `<strong>Reserve · Level ${tier(key)}</strong>
      <span>${peek?'Look at two cards privately and keep one.':'Take the unseen top card privately.'}</span>
      <small>${3-p.hand.length} of 3 slots open · ${g.bank[5]?'Take 1 gold':'No gold left'}</small>`;
  }
  if(action==='sj-player') {
    const q=g.players[key];
    if(!q)return '';
    return `<strong>${playerName(q.pid)} · ${q.score} prestige</strong>
      <span>${q.bought.length} developments · ${q.hand.length} reserved</span>
      <div class="sj-peek-ledger">${q.chips.map((n,i)=>`<div>${chip(i)}<b>${n}</b><small>${i===5?'Gold':'+'+q.bonus[i]}</small></div>`).join('')}</div>
      <small>Open collection · [ ] to switch seats</small>`;
  }
  const c=available(g,p).find(c=>c.id===key);
  if(!c)return '';
  let tip=priceText(c);
  if(p){
    if(!R.accessible(g,p,c))tip='Guarded by '+playerName(g.forts[c.id].pid);
    else if(canBuy(p,c)){
      const price=payment(p,c);
      tip=c.effect==='trade'?priceText(c):sum(price)?'Pay '+fmt(price):'No chips needed';
    }
    else if(c.effect!=='trade'&&!(R.isCopy(c)&&!p.bonus.some(Boolean))){
      const lack=payment(p,c)[5]-R.wealth(p);
      tip=lack+' more chip'+(lack===1?'':'s')+' needed after gold';
    }
  }
  const option=cardOptions(key);
  if(hints?.cards.get(key)?.free)tip='No payment required';
  return `<div class="sj-peek-card">${face(c)}<div><strong>${type(c)}</strong>${option?`<b class="lb-action-text">${option}</b>`:''}<span>${tip}</span>
    <small>${effects[c.effect]||(salon?'Open to act · I to inspect':'Open for details')}</small></div></div>`;
}
function treasury(g, p) {
  const options=basket(choices(g),selection);
  return `<aside class="sj-bank"><h3>Treasury</h3>
    <div class="sj-supply">${g.bank.map((n,i) => {
      const held = options.held[i];
      const ok = active(g) && i!==5 && n && (held || options.add[i]);
      return `<button data-act="sj-chip" data-k="${i}" class="sj-pile ${held?'sj-selected':''} ${!n?'sj-dry':''}"
        aria-label="${gems[i]} · ${n} available${held?', '+held+' selected':''}" title="${i===5?'Gold comes with a reservation':gems[i]+' · '+n+' in the bank'}"
        aria-pressed="${!!held}" ${i<5?'aria-keyshortcuts="'+(i+1)+'"':''} ${ok?'':'disabled'}>
        <span class="sj-stack">${Array.from({length: Math.max(1,n)},(_,j) =>
          `<span style="--j:${j}">${chip(i)}</span>`).join('')}
          <b>${n}</b>${held?`<em>+${held}</em>`:''}</span><small>${gems[i]}</small></button>`;
    }).join('')}</div>
    ${p?`<div class="sj-reserves"><h3>Reserved · ${p.hand.length}/3</h3><div>${[0,1,2].map(i =>
      p.hand[i]?card(p.hand[i],p):'<span class="sj-empty">◇</span>').join('')}</div></div>`:''}
    </aside>`;
}
function requirements(t) {
  return [sum(t.cost)?fmt(t.cost):'',t.other?t.other+' of one '+(sum(t.cost)?'other ':'')+'colour':''].filter(Boolean).join(', ') || 'No card requirement';
}
function locationTile(t,p,isCity) {
  const earned=p && (isCity?R.meets(p,t):R.has(p,t.id));
  const desc=(isCity?t.name+' · '+t.points+' prestige':t.name+' · '+t.power)+' · '+requirements(t);
  const idx=isCity?Math.floor(t.id/2):7+t.id;
  return `<button class="sj-place ${earned?'sj-earned':''}" title="${desc}" aria-label="${desc}" data-act="sj-${isCity?'city':'postinfo'}" data-k="${t.id}">
    ${img('place-'+idx,'sj-print')}<span>${t.name} ${earned?'✓':''}</span>
    <span class="sj-condition">${isCity?`<strong>${t.points}</strong>`:''}${costs(t.cost,p?R.counts(p):null)}
    ${t.other?`<b class="sj-pip sj-other">${t.other}</b>`:''}</span></button>`;
}
function market(g,p) {
  const row=i=>g.market[i].map(c=>card(c,p)).join('');
  return `<section class="sj-market" aria-label="Market">
    <div class="sj-court">${g.mods.cities?g.cities.map(t=>locationTile(t,p,true)).join(''):g.nobles.map(n=>
      `<button class="sj-noble sj-piece ${p && qualifies(p,n)?'sj-afford':''}" data-act="sj-noble" data-k="${n.id}"
        aria-label="Noble · 3 prestige · requires ${fmt(n.cost)} cards${nobleLabel(n.id)}">${tile(n,p)}</button>`).join('')}</div>
    ${g.mods.posts?`<div class="sj-posts">${R.posts.map(t=>locationTile(t,p,false)).join('')}</div>`:''}
    ${g.mods.orient?`<div class="sj-tabs">${option('page',0,'Base market',!east)}${option('page',1,'Orient',east)}</div>`:''}
    <div class="sj-grid ${east && g.mods.orient?'sj-eastern-view':''}">${[0,1,2].map(i=>deck(i,g.remaining[i])+row(i)+
      (g.mods.orient?row(i+3)+deck(i+3,g.remaining[i+3]):'')).join('')}</div>
  </section>`;
}
const prompts={
  gem:['Choose a gem','Take your extra chip from the treasury.'],
  gift:['Choose a free card','Take a face-up development and apply its effect.'],
  post:['Trading post','Claim one of the powers you earned.'],
  peek:['Private draw','Reserve one and put the other under its deck.'],
  fort:['Stronghold','Place or move a tower, or remove a lone rival tower.'],
  conquest:['Conquest','Make another purchase or finish your turn.']
};
const undoNames={take:'take',gem:'extra chip',return:'return',fort:'tower move',noble:'noble choice',
  post:'post choice',decline:'decline',pass:'pass',buy:'purchase',gift:'free card'};
function undoButton(g) {
  return g.undoAction?btn('undo','Undo '+undoNames[g.undoAction],'sj-undo'):'';
}
function record(e) {
  const who=playerName(e.pid);
  let text='';
  if(e.action==='take') text='took '+fmt(e.amounts);
  if(e.action==='undo') text='undid the '+undoNames[e.undone]+(e.amounts && sum(e.amounts)?' · '+fmt(e.amounts):'');
  if(e.action==='reserve') text='reserved '+(e.card?type(e.card):'from deck '+tier(e.level))+(e.gold?' and took gold':'');
  if(e.action==='look') text='is choosing from deck '+tier(e.deck);
  if(e.action==='buy') text=(e.conquest?'used Conquest for ':'bought ')+type(e.card)+' · '+(e.card.effect==='trade'?priceText(e.card):fmt(e.amounts)+(e.removed?.length?' + virtual gold':''));
  if(e.action==='return') text='returned '+fmt(e.amounts);
  if(e.action==='pass') text='had no available move';
  if(e.action==='decline') text='passed on Conquest';
  if(e.action==='gem') text='took '+fmt(e.amounts)+' from a trading post';
  if(e.action==='fort') text=e.fort.remove?'removed a tower belonging to '+playerName(e.owner):'placed a stronghold · '+e.towers+' on the card';
  if(e.action==='gift') text='took '+type(e.card)+' for free';
  if(e.visit!=null) text+=(text?' · ':'')+'welcomed a noble (+3)';
  if(e.post!=null) text+=(text?' · ':'')+'claimed '+R.posts[e.post].name+(e.tribute?' (+'+e.tribute+')':'');
  if(e.city) text+=' · reached '+e.city;
  return `<b>${who}</b> ${text}`;
}
function dock(g,p) {
  const turn = g.players[g.turn], own = myTurn(g);
  let line = own?'Your turn':playerName(turn.pid)+'’s turn';
  let hint = g.history.length ? record(g.history[0]) : g.mods.cities?'Meet a city goal to trigger the final round.':'First to 15 triggers the final round.';
  let actions = '';
  if (g.phase==='final') {
    line = 'Game over';
    actions = btn('result','Results','sj-main');
  } else if (!api.player(turn.pid)?.connected) {
    line = 'Waiting for '+playerName(turn.pid);
    hint = 'Their seat is saved. The host can ask a bot to make this move.';
    if (api.isHost()) actions = btn('cover','Cover move');
  } else if (!p) {
    hint = 'Spectating · join the next game from the room.';
  } else if (own && prompts[g.phase]) {
    [line,hint]=prompts[g.phase];actions=btn('step','Choose','sj-main');
  } else if (own && g.phase==='noble') {
    line = 'Choose a noble'; hint = 'Pick one highlighted portrait for 3 prestige.';
    actions = btn('choose','Choose','sj-main');
  } else if (own && g.phase==='return') {
    line = 'Return '+(total(p)-10)+' chips'; hint = 'Choose which chips to put back.';
    actions = btn('excess','Return chips','sj-main');
  } else if (own && g.canPass) {
    hint = 'No legal action remains.'; actions = btn('pass','Pass','sj-main');
  } else if (own) {
    const choice=basket(choices(g),selection);
    const pairs=choice.add.some((can,i)=>can&&g.bank[i]>=4);
    hint = choice.remaining ? 'Take '+choice.remaining+(choice.remaining===1?' gem':' different gems')+(pairs?', a pair from 4+, or a card.':' or a card.') : 'Buy or reserve a card.';
    if (selection.length) {
      const excess=Math.max(0,total(p)+selection.length-10);
      line=choice.legal?'Ready to take':'Choose '+choice.remaining+' more';
      hint=choice.legal?(excess?'You’ll return '+excess+' after taking.':fmt(choice.held)):
        selection.length===1&&choice.add[selection[0]]?'Tap the same stack for a pair.':'Choose a different colour.';
      const tray=selection.map((i,k)=>`<button class="sj-pickup" data-act="sj-drop" data-k="${k}"
        aria-label="Remove ${gems[i]}" title="Remove ${gems[i]}">${chip(i)}</button>`).join('');
      actions=`<div class="sj-pocket" role="group" aria-label="Selected gems">${tray}</div>`+
        btn('reset','Clear','sj-clear')+btn('take','Take '+selection.length,'sj-main',!choice.legal);
    }
  }
  return `<footer class="sj-dock${selection.length?' sj-picking':''}"><div aria-live="polite"><strong>${line}</strong><span>${hint}</span></div>
    <div class="sj-actions">${undoButton(g)}${actions}</div></footer>`;
}

function prepareCard(p,c) {
  pay=p?payment(p,c):zero();
  virtual=p?Math.ceil(Math.max(0,pay[5]-p.chips[5])/2):0;
  const options=p && R.isCopy(c)?R.playableCopies(p):[];
  copy=options.length===1?options[0].id:null;
  discards=[];
  if(p && c.effect==='trade') {
    const pool=R.tradeCards(p,c);
    if(pool.length===2) discards=pool.map(b=>b.id);
    else if(pool.filter(R.isCopy).length===1) discards=[pool.find(R.isCopy).id];
  }
}
const caption=c=>`${type(c)} · ${c.points} prestige`;
function copyPicker(p,c) {
  if(!R.isCopy(c)) return '';
  const choices=R.playableCopies(p).filter((b,j,all)=>all.findIndex(a=>a.color===b.color && (a.mult||1)===(b.mult||1))===j);
  if(!choices.length) return '<p>Own a coloured card before taking this card.</p>';
  if(choices.length===1) copy=choices[0].id;
  return `<p>Choose a bonus to copy</p><div class="sj-small-row">${choices.map(b=>option('copy',b.id,chip(b.color)+' ×'+(b.mult||1),b.id===copy)).join('')}</div>`;
}
function tradePicker(p,c) {
  const pool=R.tradeCards(p,c), required=Math.min(2,pool.filter(R.isCopy).length);
  if(pool.length<2) return `<p>You need ${2-pool.length} more ${gems[c.discard]} card(s).</p>`;
  const picked=pool.filter(b=>discards.includes(b.id));
  return `<p>Discard ${discards.length} / 2 · lose ${sum(picked.map(b=>b.points))} prestige</p>
    <div class="sj-small-row">${pool.map(b=>option('discard',b.id,
      `${R.isCopy(b)?'Copy':'Level '+tier(b.level)} · ${b.points} pts · +${b.mult||1}`,discards.includes(b.id),
      !discards.includes(b.id) && (discards.length===2 || (!R.isCopy(b) && picked.filter(R.isCopy).length<required)))).join('')}</div>`;
}
function actualPayment() {
  const chips=pay.slice();
  chips[5]=Math.max(0,pay[5]-2*virtual);
  return chips;
}
function checkout(p,c) {
  if(c.effect==='trade') return tradePicker(p,c);
  const price=owed(p,c),wild=R.vouchers(p).length;
  let text=`<p>After discounts · <b>${fmt(price)}</b></p>`;
  if(!canBuy(p,c)) {
    const missing=payment(p,c)[5]-R.wealth(p);
    const need=price.map((n,i)=>Math.max(0,n-p.chips[i]));
    return text+(missing>0?`<div class="sj-short"><span>Missing before gold</span>${paymentChips(need)}
      <small>${R.wealth(p)?'After gold, ':''}short by ${missing} chip${missing===1?'':'s'}.</small></div>`:'');
  }
  const chips=actualPayment();
  text+=`<div class="sj-tender" role="status"><span>You pay</span>${sum(chips)?paymentChips(chips):virtual?'':'<b>Free</b>'}
    ${virtual?'<b>'+virtual+' gold card'+(virtual===1?'':'s')+'</b>':''}</div>`;
  if(R.wealth(p) && sum(price)) {
    // Keep a stable set of rows as the last available gold is spent and
    // restored. A double-value post can still cover one more gem.
    const initial=payment(p,c);
    const lines=price.map((n,i)=>{
      if(!n||!p.chips[i])return '';
      if(R.goldDue(p,c,initial.map((v,j)=>i===j?v-1:v))>R.wealth(p))return '';
      const spend=pay[i]&&R.goldDue(p,c,pay.map((v,j)=>i===j?v-1:v))<=R.wealth(p);
      const restore=pay[i]<Math.min(n,p.chips[i]);
      return `<div class="sj-swap">
        <span>${gems[i]} <b>${pay[i]} / ${n}</b></span>
        <button data-act="sj-gold" data-k="${i}" aria-label="Replace one ${gems[i]} with gold" title="Pay with gold" ${spend?'':'disabled'}>${chip(5)} Gold</button>
        <button data-act="sj-gem" data-k="${i}" aria-label="Use one more ${gems[i]} instead of gold" title="Restore ${gems[i]}" ${restore?'':'disabled'}>${chip(i)} Undo</button>
      </div>`;
    }).join('');
    if(lines) text+=`<div class="sj-exchange"><small>Substitute gold${R.has(p,3)?' · up to two of one colour':''}</small>${lines}</div>`;
    if(wild && pay[5]) {
      text+=`<p>Gold cards to spend</p><div class="sj-small-row">${Array.from({length:Math.min(wild,Math.ceil(pay[5]/2))+1},(_,i)=>
        option('use-wild',i,String(i),i===virtual,pay[5]-2*i>p.chips[5])).join('')}</div>`+
        (2*virtual>pay[5]?'<small>One unused gold will be lost.</small>':'');
    }
  }
  return text;
}
function paymentChips(chips){
  return chips.map((n,i)=>n?`<span class="sj-spend" title="${n} ${gems[i]}" role="img" aria-label="${n} ${gems[i]}">${chip(i)}<b>×${n}</b></span>`:'').join('');
}
function actionsForCard(g,p,c) {
  const held=p?.hand.includes(c);
  const locked=c && !R.accessible(g,p,c);
  const canReserve=active(g) && p.hand.length<3 && !held && !locked;
  const reserve=btn('reserve',g.bank[5]?'Reserve & take gold':'Reserve','',!canReserve);
  let message='You can hold a maximum of three cards.';
  if(!p) message='You are watching this game.';
  else if(held) message='This card is in your hand.';
  else if(locked) message='Guarded by '+playerName(g.forts[c.id].pid)+'.';
  else if(p.hand.length<3) message=g.bank[5]?'Reserving also gives you one gold.':'No gold is left. You can still reserve.';
  if(!c) return `<h2>Reserve from deck ${tier(panel.key)}</h2>
    <div class="sj-mystery sj-piece ${panel.key>=3?'sj-orient':''}">${back(panel.key)}</div>
    <p>${p && R.has(p,1) && g.remaining[panel.key]>=2?'Choose one of two cards privately.':'Only you will see the card.'} ${message}</p>${reserve}`;
  const isFree=panel.kind==='free', isConquest=panel.kind==='conquer';
  const desc=c.effect?`<p>${effects[c.effect]}</p>`:'';
  const details=p && !locked?copyPicker(p,c)+(isFree?'':checkout(p,c)):'';
  const allowed=p && !locked && (isFree || canBuy(p,c)) && (!R.isCopy(c)||copy!=null) &&
    (c.effect!=='trade'||discards.length===2) && (active(g)||isConquest||isFree);
  return `<h2>${isFree?'Free card · ':isConquest?'Conquest · ':''}Level ${tier(c.level)}</h2>
    <div class="sj-inspect">${face(c)}<div><b>${caption(c)}</b>${desc}${details}${isFree||isConquest?'':'<p>'+message+'</p>'}</div></div>
    <div class="sj-actions">${isFree?btn('step','Back'):isConquest?btn('decline','Decline'):held?'':reserve}
    ${btn(isFree?'free':'buy',isFree?'Take free card':isConquest?'Buy by conquest':'Buy card','sj-main',!allowed)}</div>`;
}
function collection(g,q,p) {
  const group=(i,contents)=>`<section class="sj-suit sj-suit-${i}">
    <div class="sj-suit-head">${chip(i)}<div><h3>${gems[i]}</h3><strong>${q.chips[i]}</strong>
    ${i===5?`<small> ${q.chips[i]===1?'chip':'chips'}</small>`:`<small title="Permanent discount"> +${q.bonus[i]}</small>`}</div></div>${contents}</section>`;
  const stack=i=>{
    const set=q.bought.filter(c=>(c.color??5)===i);
    return `<div class="sj-fan">${set.map(c=>`<button class="sj-owned" data-act="sj-owned" data-k="${c.id}" aria-label="${label(c)}" title="${label(c)}">${face(c)}</button>`).join('')||
      '<span class="sj-empty"></span>'}</div>`;
  };
  const owner=q.pid===p?.pid;
  return `<div class="sj-owner">${img('seat-'+q.portrait)}
    <div><h2>${playerName(q.pid)} · ${q.score} prestige</h2>
    <span>${total(q)} ${total(q)===1?'chip':'chips'} · ${q.bought.length} ${q.bought.length===1?'development':'developments'} · ${sum(q.bonus)} ${sum(q.bonus)===1?'discount':'discounts'} · ${q.visits.length} ${q.visits.length===1?'noble':'nobles'}</span></div>
    ${btn('spread',expanded?'Stack cards':'Spread cards')}</div>
    <div class="sj-browse" role="group" aria-label="Browse collections">
      <button class="sj-btn" data-act="sj-cycle" data-k="-1" aria-keyshortcuts="ArrowLeft [" aria-label="Previous player">‹</button>
      ${g.players.map((player,i)=>`<button data-act="sj-seat" data-k="${i}" aria-pressed="${player===q}">${playerName(player.pid)}</button>`).join('')}
      <button class="sj-btn" data-act="sj-cycle" data-k="1" aria-keyshortcuts="ArrowRight ]" aria-label="Next player">›</button>
    </div>
    <div class="sj-portfolio ${expanded?'sj-spread':''}">
      <section class="sj-held"><div class="sj-suit-head"><h3>Reserved <small>${q.hand.length}/3</small></h3></div>
        <div>${q.hand.map(c=>owner?card(c,p):`<span class="sj-piece sj-hidden ${c.level>=3?'sj-orient':''}" aria-label="Private reservation, level ${tier(c.level)}">${back(c.level)}</span>`).join('')||'<span class="sj-empty"></span>'}</div>
      </section>
      ${[0,1,2,3,4,5].map(i=>group(i,stack(i))).join('')}
    </div>
    ${g.mods.forts?`<h3>Strongholds · ${R.towersLeft(g,q)} of 3 in supply</h3><div class="sj-sentry">${g.market.flat().filter(c=>c && g.forts[c.id]?.pid===q.pid).map(c=>card(c,p)).join('')}</div>`:''}
    ${g.mods.posts?`<h3>Trading posts · ${q.posts.length}/5</h3><div class="sj-posts">${q.posts.map(i=>locationTile(R.posts[i],q,false)).join('')}</div>`:''}
    ${g.mods.cities?`<h3>City progress</h3><div class="sj-court">${g.cities.map(t=>locationTile(t,q,true)).join('')}</div>`:
      `<h3>Nobles · ${q.visits.length}</h3><div class="sj-sentry">${q.visits.map(n=>`<button class="sj-own-tile" data-act="sj-guest" data-k="${n.id}" aria-label="Noble · ${fmt(n.cost)}">${tile(n,q)}</button>`).join('')}</div>`}
    <small>${owner?'Tap a reserved card to buy it.':'Only the holder can see reserved faces.'} Select any purchased card to inspect it.</small>`;
}
function objective(g,p) {
  const city=panel.kind==='city';
  const t=(city?g.cities:R.posts).find(b=>b.id===panel.key);
  const owned=p?R.counts(p):null;
  const missing=p?t.cost.map((n,i)=>Math.max(0,n-owned[i])):[];
  let status='';
  if(p) {
    if(city && R.meets(p,t)) status='City requirements met.';
    else if(!city && R.has(p,t.id)) status='Trading post acquired.';
    else {
      const other=t.other?Math.max(0,t.other-Math.max(...owned.filter((_,i)=>!t.cost[i]))):0;
      status=[city && p.score<t.points?(t.points-p.score)+' prestige':'',sum(missing)?fmt(missing):'',other?other+' more in a different colour':''].filter(Boolean).join(', ');
      status=status?'Still needed · '+status:'Eligible at the end of the turn.';
    }
  }
  return `<h2>${t.name} · ${city?'City':'Trading post'}</h2><div class="sj-demo">${locationTile(t,p,city)}</div>
    <p>${city?t.points+' prestige · ':''}${requirements(t)}</p><p>${city?'Reach the target with purchased cards to trigger the final round.':t.power}</p>
    ${p?`<p>${playerName(p.pid)} · ${status}</p>`:''}${panel.owner!=null?btn('back','Back to collection'):''}`;
}
function stepPanel(g,p) {
  const [title,hint]=prompts[g.phase];
  let body='';
  if(g.phase==='gem') body=`<div class="sj-small-row">${R.extraGems(g,g.step.except).map(i=>option('take-extra',i,chip(i)+gems[i])).join('')}</div>`;
  if(g.phase==='peek' || g.phase==='gift') {
    const peek=g.phase==='peek', cards=peek?g.peek:R.freeCards(g,p,g.step.row);
    body=`<div class="sj-pick">${cards.map((c,i)=>`<button class="sj-piece" data-act="sj-${peek?'peek':'gift'}" data-k="${peek?i:c.id}" aria-label="${label(c)}" title="${label(c)}">${face(c)}</button>`).join('')}</div>`;
  }
  if(g.phase==='post') body=R.eligiblePosts(p).map(t=>option('post',t.id,t.name+' · '+t.power)).join('');
  if(g.phase==='fort') {
    const moves=R.fortMoves(g,p),visible=g.market.flat().filter(Boolean);
    const sources=[...new Set(moves.filter(o=>!o.remove).map(o=>o.from))];
    if(!sources.includes(panel.from)) panel.from=sources[0];
    const eligible=moves.filter(o=>o.remove || o.from===panel.from);
    const towerCard=(c,action,caption,selected)=>`<button class="sj-target ${selected?'sj-chosen':''}" data-act="sj-${action}" data-k="${c.id}" title="${label(c)}">
        ${face(c)}${g.forts[c.id]?tower(g,g.forts[c.id].pid,g.forts[c.id].n):''}<span>${caption}</span></button>`;
    body=`<div class="sj-tower-choices">
      ${sources.length?`<h3>From</h3><div class="sj-line">${sources.map(id=>id==null?
        option('source',0,tower(g,p.pid,R.towersLeft(g,p))+'Supply',panel.from==null):
        towerCard(visible.find(c=>c.id===id),'source','Move',panel.from===id)).join('')}</div>`:''}
      <h3>Choose a card</h3><div class="sj-targets">${eligible.map(o=>towerCard(visible.find(c=>c.id===o.id),'target',o.remove?'Remove':'Place',false)).join('')}</div></div>`;
  }
  return `<h2>${title}</h2><p>${hint}</p>${body}`;
}
function modalContent(g,p) {
  const key=panel.key;
  switch (panel.kind) {
    case 'art': return `<h2>Choose your artwork</h2><p>This changes only your view. The deal stays the same.</p>
      ${artPicker()}<div class="sj-actions">${btn('close','Back to table','sj-main')}</div>`;
    case 'step': return stepPanel(g,p);
    case 'city':case 'postinfo': return objective(g,panel.owner!=null?g.players[panel.owner]:p);
    case 'purchase': return actionsForCard(g,p,available(g,p).find(c=>c.id===key))+btn('back','Back to collection');
    case 'rules': return `<h2>How to play</h2>
    <p><b>Choose one action each turn.</b> Play in seat order, starting with the youngest. A card’s corner shows its prestige and permanent bonus. Its coloured numbers are the price. ${salon?'A gold star and rim mark a card you can buy or take for free. A blue ribbon marks a card or deck you can reserve. Both can appear together.':'The gold outline marks a card you can afford.'}</p>
    ${salon?(g.mods.cities?'<p>A mint rim shows a city goal you have met.</p>':'<p>A mint check marks each noble requirement you have met. A mint rim means you have met them all. Hover over a noble or tap it to see the exact counts.</p>'):''}
    <ol><li>Take three different colours. If fewer remain, take one of each available colour.</li>
    <li>Or tap the same stack twice to take a pair when at least four remain.</li>
    <li>Or reserve one market card or the unseen top of a deck. Everyone sees a market reservation for three seconds. A deck draw stays private. Take a gold if available. Keep up to three cards, which only leave your hand when bought.</li>
    <li>Or buy one visible card or one of your reservations. Bonuses reduce each matching cost by one. Pay the rest with chips, substituting gold as you choose.</li></ol>
    <p>Return any excess above ten chips, counting gold. ${g.mods.cities?'Three cities replace the nobles. Fulfil a city’s prestige and colour requirements to start the final round. Only qualifying players can win. Grey numbers require cards of a single additional colour.':'One eligible noble visits you for three prestige. Choose one if several qualify. At 15 prestige, finish the round.'}</p>
    ${g.mods.posts?'<h3>Trading Posts</h3><p>After a noble and before the city check, claim one newly eligible power. Tap a post to see the requirements. Earned posts remain yours after discards.</p>'+R.posts.map(t=>`<p><b>${t.name} · ${requirements(t)}</b> · ${t.power}</p>`).join(''):''}
    ${g.mods.orient?'<h3>Orient</h3><p>The three extra decks share your three reservation slots. The rainbow copies a bonus. Two gold gems can be spent once. Pairs of gems double discounts. A violet + I or + II grants a free card of that level. A crossed price means discard two cards of the marked colour. Only payments, never card requirements, use doubled discounts.</p>':''}
    ${g.mods.forts?'<h3>Strongholds</h3><p>Each purchase requires one placement, move or removal of a lone enemy tower. Only the owner can take a guarded card. Three towers together allow one additional paid purchase after your main action and before returning chips. Free cards do not grant tower moves.</p>':''}
    <p><b>Adjust a selection.</b> Tap a selected gem in the tray to remove it. Clear starts over. After a move, use Undo while it is available to step back through your choices. A reservation, private peek, newly revealed card, another player's move or the end of the game locks earlier choices. Bots wait five seconds after a reversible turn.</p>
    <p><b>Shortcuts.</b> Select gem stacks with 1–5. Backspace removes the last gem and Escape clears the tray. Use [ and ] to browse collections and O for the overhead view.</p>
    ${salon?'<p>Drag to pan. Pinch, scroll or press + and − to zoom. Fit or 0 restores the view. Right-click a piece or press I on a focused piece to inspect it. L lets you look around.</p>':''}
    <p>Highest eligible score wins, then fewest cards in play, then shared victory. Tap a portrait to inspect a player. The chip total includes gold. Permanent bonuses and virtual gold do not count.</p>`;
    case 'history': return '<h2>Table history</h2>'+ (g.history.map(e=>`<p>Round ${e.round} · ${record(e)}</p>`).join('')||'<p>The first turn has just begun.</p>');
    case 'free': case 'conquer': case 'card': return actionsForCard(g,p,available(g,p).find(c=>c.id===key));
    case 'deck': return actionsForCard(g,p,null);
    case 'noble': {
      const n = g.nobles.find(n=>n.id===key);
      const progress=hints?.nobles.get(n.id);
      const missing=p&&owed({bonus:R.counts(p)},n);
      const detail=progress?nobleProgress(progress):
        `<p>${fmt(n.cost)}</p>${p?`<p>Still needed · ${sum(missing)?fmt(missing):'All requirements met'}</p>`:''}`;
      return `<h2>Noble · 3 prestige</h2><div class="sj-inspect">${tile(n,p)}
        <div><b>${progress?.met?'All requirements met':'Required cards'}</b>${detail}
        <p>Chips do not count. A visit happens at the end of your turn.</p></div></div>
        ${myTurn(g) && g.phase==='noble' && qualifies(p,n)?btn('visit','Welcome noble','sj-main'):''}`;
    }
    case 'choose': return `<h2>Choose one visitor</h2><div class="sj-choices">${g.nobles.filter(n=>qualifies(p,n)).map(n=>
      `<button class="sj-noble sj-piece" aria-label="Take noble requiring ${fmt(n.cost)}" data-act="sj-claim" data-k="${n.id}">${tile(n,p)}</button>`).join('')}</div>`;
    case 'excess': {
      const left = total(p)-10-sum(returned);
      return `<h2>${left?'Return '+left+' more':'Ready to return'}</h2><p>Keep ten chips, including gold. You may return chips you just took.</p>
        <div class="sj-tender" role="status">Returning ${sum(returned)?paymentChips(returned):'none'}</div>
        <div class="sj-pay">${p.chips.map((n,i)=>n?`<div>${chip(i)} ${gems[i]} × ${n}
        <button data-act="sj-minus" data-k="${i}" aria-label="Keep one more ${gems[i]}" ${returned[i]?'':'disabled'}>−</button>
        <b>${returned[i]}</b><button data-act="sj-plus" data-k="${i}" aria-label="Return one more ${gems[i]}" ${left && n>returned[i]?'':'disabled'}>+</button></div>`:'').join('')}</div>
        ${btn('return','Return chips','sj-main',!!left)}`;
    }
    case 'player': return collection(g,g.players[key],p);
    case 'owned': case 'guest': {
      const q=g.players[panel.owner],isCard=panel.kind==='owned';
      const piece=(isCard?q.bought:q.visits).find(x=>x.id===key);
      if(!piece) return btn('back','Back to collection');
      return `<h2>${playerName(q.pid)} · ${isCard?'Development':'Noble'}</h2>
        <div class="sj-inspect">${isCard?face(piece):tile(piece,q)}
        <div>${isCard?`<b>${caption(piece)}</b><p>Level ${tier(piece.level)} · ${priceText(piece)}</p>${effects[piece.effect]||''}`:`3 prestige · ${fmt(piece.cost)}`}</div>
        </div>${btn('back','Back to collection')}`;
    }
    case 'result': return `<h2>${g.winners.map(playerName).join(' & ')} ${g.winners.length===1?'wins':'share victory'}</h2>
      <p>${g.mods.cities?'Only merchants who reached a city qualify. ':''}Highest prestige, then fewest developments.</p>
      ${[...g.players].sort((a,b)=>Number(g.winners.includes(b.pid))-Number(g.winners.includes(a.pid)) || b.score-a.score||a.bought.length-b.bought.length).map(q=>
        `<div class="sj-standing">${img('seat-'+q.portrait)}<strong>${playerName(q.pid)}</strong><span>${q.bought.length} cards · ${g.mods.cities?g.cities.filter(c=>R.meets(q,c)).map(c=>c.name).join(' · ')||'No city':q.visits.length+' nobles'}</span><b>${q.score}</b></div>`).join('')}
      ${api.isHost()?`<div class="sj-actions">${btn('room','Party room')}${btn('again','Play again','sj-main')}</div>`:'<p>Waiting for the host.</p>'}`;
    case 'exit': return `<h2>Return to the room?</h2><p>The current game will end for everyone without recording a win.</p>${btn('room','End game','sj-main')}`;
    case 'cover': return `<h2>Cover this action?</h2><p>A bot will make one decision for the disconnected player. Their seat stays saved.</p>${btn('substitute','Play this move','sj-main')}`;
  }
}
function showPanel(g,p,repeat) {
  const dialog=document.getElementById('sj-dialog');
  if (!dialog) return;
  if (!panel) {
    if (dialog.open) dialog.close();
    if (restoreFocus) document.querySelector(restoreFocus)?.focus({preventScroll:true});
    restoreFocus=null;
    return;
  }
  const scroll=dialog.scrollTop;
  dialog.classList.toggle('sj-wide',panel.kind==='art'||panel.kind==='player'||(panel.kind==='step'&&g.phase==='fort'));
  api.keepFocus(dialog, () => {
    const decision=['step','choose','excess','conquer','free','noble'].includes(panel.kind);
    dialog.innerHTML = `<button class="sj-x" data-act="sj-close" aria-label="Close">×</button>${modalContent(g,p)}
      ${decision && myTurn(g) ? undoButton(g) : ''}`;
  });
  if (!dialog.open) dialog.showModal();
  dialog.scrollTop=repeat?scroll:0;
}
function open(kind,key,el) {
  if (el && !panel) restoreFocus = el.closest?.('.sj-more') ? '.sj-more summary' :
    '[data-act="'+el.dataset.act+'"]'+(el.dataset.k?'[data-k="'+el.dataset.k+'"]':'');
  panel={kind,key};
  const g=current();
  showPanel(g,seat(g));
}
function close() {
  panel=null;
  showPanel(current());
}

// Keep one clock across room updates. Never replay reservations from the log
// when joining a match or catching up after a disconnect.
let reveal;
function showReservation(g,old) {
  const e=g.history[0];
  if (old?.match!==g.match || old.rev!==g.rev) {
    reveal=null;
    if (old?.match===g.match && old.rev+1===g.rev && R.marketReservation(e)) {
      reveal={start:performance.now(),source:old.rects['market'+e.card.id]};
    }
  }
  if (!reveal) return;
  const motion=!reduce() && !!Element.prototype.animate;
  const {enter,hold,exit}=R.revealTime;
  const elapsed=performance.now()-reveal.start;
  const total=motion?enter+hold+exit:hold;
  if (elapsed>=total) return;
  const c=e.card, q=g.players.find(p=>p.pid===e.pid);
  const dialog=document.createElement('dialog');
  dialog.className='sj-reveal';
  dialog.setAttribute('aria-label',nameOf(q.pid)+' reserved '+label(c));
  dialog.addEventListener('cancel',ev=>ev.preventDefault());
  dialog.innerHTML=`<div class="sj-veil"></div>
    <div class="sj-reveal-title">${img('seat-'+q.portrait)}
      <div><strong>${playerName(q.pid)} reserved</strong>
      <span>Level ${tier(c.level)} · ${type(c)}</span></div>
    </div>
    <div class="sj-turn-card">${face(c)}
      <span class="sj-reverse ${c.level>=3?'sj-orient':''}">${back(c.level)}</span>
    </div>
    <div class="sj-reveal-time"><i></i></div>`;
  document.querySelector('.sj-table').append(dialog);
  dialog.showModal();
  api.later(()=>{dialog.close();dialog.remove();},total-elapsed);
  if (!motion) return;

  if (document.querySelector('.lb-solid.lb-showcase')) {
    // The shared dialog still handles the timer, caption and input lock.
    // The matching physical card is rendered at the lens by Lantern Bay.
    dialog.dataset.begin=String(reveal.start);
    dialog.querySelector('.sj-reveal-time > i').animate([{transform:'scaleX(1)'},{transform:'scaleX(0)'}],
      {duration:hold,delay:enter-elapsed,fill:'both'});
    return;
  }
  const piece=dialog.querySelector('.sj-turn-card');
  const here=piece.getBoundingClientRect();
  const target=(api.st.you===q.pid
    ?document.querySelector('.sj-reserves [data-k="'+c.id+'"]')
    :document.querySelector('[data-seat="'+q.pid+'"] [data-avatar]'))?.getBoundingClientRect();
  // On a phone the reserved card may be on the other market tab.
  const at=r=>r?.width
    ?`translate(${r.left-here.left+(r.width-here.width)/2}px,${r.top-here.top+(r.height-here.height)/2}px) scale(${r.width/here.width})`
    :'translateY(12%) scale(.78)';
  const start=enter/total,end=(enter+hold)/total;
  const clock={duration:total,delay:-elapsed,fill:'both'};
  piece.animate([
    {transform:at(reveal.source)+' rotateZ(-5deg)',easing:'ease-out'},
    {transform:'none',offset:start},
    {transform:'none',offset:end,easing:'ease-in-out'},
    {transform:'rotateY(180deg)',opacity:1,offset:end+.55*exit/total,easing:'ease-in'},
    {transform:at(target)+' rotateY(180deg)',opacity:0}
  ],clock);
  for (const el of dialog.querySelectorAll('.sj-veil,.sj-reveal-title,.sj-reveal-time')) {
    el.animate([{opacity:0},{opacity:1,offset:start},{opacity:1,offset:end},{opacity:0}],clock);
  }
  dialog.querySelector('.sj-reveal-time > i').animate([{transform:'scaleX(1)'},{transform:'scaleX(0)'}],
    {duration:hold,delay:enter-elapsed,fill:'both'});
}

// Capture the old geometry before updating the board. Travel is based on the
// actual endpoints on each device, including when the phone layout reflows.
function animate(g, old) {
  if (reduce() || !Element.prototype.animate) return;
  const find = key => document.querySelector('.sj-table [data-act="sj-'+key.split(':')[0]+'"][data-k="'+key.split(':')[1]+'"]');
  const rect = el => el?.getBoundingClientRect();
  const fly = (source, target, html, delay=0, flip=false) => {
    if (!source || !target || !source.width || !target.width) return;
    const piece = document.createElement('div');
    piece.className='sj-flight';
    piece.innerHTML=html;
    const dx=target.left-source.left+(target.width-source.width)/2;
    const dy=target.top-source.top+(target.height-source.height)/2;
    const scale=Math.min(1,target.width/source.width);
    Object.assign(piece.style,{ left:source.left+'px',top:source.top+'px',width:source.width+'px',height:source.height+'px' });
    api.overlay(piece);
    const travel=piece.animate([
      {transform:'perspective(720px) translate3d(0,0,0)'},
      {transform:`perspective(720px) translate3d(${dx*.48}px,${dy*.48-32}px,60px) rotateZ(-9deg) rotateY(${flip?83:25}deg)`,offset:.48},
      {transform:`perspective(720px) translate3d(${dx}px,${dy}px,0) scale(${scale})`}
    ],{delay,duration:480,fill:'both',easing:'cubic-bezier(.32,.05,.23,1)'});
    travel.onfinish=travel.oncancel=()=>piece.remove();
  };
  if (!old || old.match!==g.match) {
    document.querySelectorAll('.sj-market .sj-piece,.sj-pile').forEach((el,i)=>{
      el.animate([{transform:'translateY(-40px) rotateX(52deg)',opacity:0},{transform:'none',opacity:1}],
        {duration:420, delay:23*i, fill:'backwards',easing:'ease-out'});
    });
    return;
  }
  if (old.rev===g.rev) return;
  const e=g.history[0];
  const q=g.players.find(p=>p.pid===e.pid);
  const who=document.querySelector('[data-seat="'+q.pid+'"]');
  const chair=rect(who.querySelector('[data-avatar]'));
  const amounts=e.gold?[0,0,0,0,0,1]:e.amounts;
  let stagger=0;
  amounts?.forEach((n,i)=>{
    const bank=rect(find('chip:'+i)?.querySelector('.sj-stack'));
    const slot=rect(who.querySelectorAll('.sj-ledger .sj-coin')[i]);
    for (let j=0;j<n;j++) {
      const taking=e.action==='take'||e.action==='reserve'||e.action==='gem'||
        (e.action==='undo' && (e.undone==='return'||e.undone==='buy'));
      const src=taking?bank:slot;
      if (!src || !bank) continue;
      const start=taking?src:{left:src.left-bank.width*.3,top:src.top-bank.width*.3,width:bank.width,height:bank.height};
      fly(start,taking?slot:bank,chip(i),stagger++*45);
    }
  });
  if (e.fort) {
    const source=e.fort.remove?e.fort.id:e.fort.from;
    const end=e.fort.remove?rect(document.querySelector('[data-seat="'+e.owner+'"] [data-avatar]')):rect(find('card:'+e.fort.id));
    fly(source?old.rects['market'+source]:chair,end,img('fort-'+g.players.findIndex(b=>b.pid===(e.owner||e.pid))));
  }
  if (e.post!=null) fly(rect(find('postinfo:'+e.post)),chair,img('place-'+(7+e.post)),240);
  if (e.city) document.querySelectorAll('.sj-court .sj-place').forEach(el=>el.animate([{filter:'brightness(2)'},{filter:'none'}],{duration:850}));
  if (e.action==='undo') who.animate([{filter:'brightness(1.65)'},{filter:'none'}],{duration:600});
  if (e.level!=null && !R.marketReservation(e)) {
    const origin=old.rects[e.fromHand?'hand'+e.card.id:e.slot!=null?'market'+e.card.id:'deck'+e.level];
    const from=origin?.width?origin:rect(document.querySelector('.sj-tabs'))||chair;
    const to=e.action==='reserve' && q===seat(g)?rect(find('card:'+q.hand.at(-1).id)):chair;
    fly(from,to,e.card?face(e.card):img('back-'+(e.level%3),'sj-print'),e.action==='buy'?180:0,true);
  }
  for(const [level,slot] of e.refill||[]) {
    const next=g.market[level][slot];
    if (next) {
      const el=find('card:'+next.id), fromDeck=old.rects['deck'+level];
      const target=rect(el);
      if (fromDeck?.width && target?.width) el.animate([
        {transform:`translateX(${fromDeck.left-target.left}px) rotateY(85deg)`,opacity:0},
        {transform:'none',opacity:1}
      ],{delay:300,duration:450,easing:'ease-out',fill:'backwards'});
    }
  }
  if (e.visit!=null) fly(old.rects['noble'+e.visit],chair,tile({id:e.visit,cost:[]}),420);
  const nextPlayer=document.querySelector('.sj-lit [data-avatar]');
  if (nextPlayer) nextPlayer.animate([{transform:'scale(1)'},{transform:'scale(1.12)'},{transform:'scale(1)'}],
    {duration:460,delay:220});
  if (e.visit!=null || (e.action==='buy' && e.card.points)) who.querySelector('.sj-score').animate([{transform:'scale(1)'},{transform:'scale(1.3)',color:'white'},{transform:'scale(1)'}],
    {duration:500,delay:420});
}
function capture(g) {
  const rects={};
  if (g?.match===last?.match && last?.rev!==g.rev) {
    document.querySelectorAll('.sj-market .sj-piece,.sj-reserves .sj-card').forEach(el=>{
      const key=el.dataset.act==='sj-card'?(el.closest('.sj-reserves')?'hand':'market'):el.dataset.act.slice(3);
      rects[key+el.dataset.k]=el.getBoundingClientRect();
    });
  }
  return last && {...last,rects};
}
function render(main,st) {
  const g=st.game, p=seat(g), old=last?.viewer===st.you?capture(g):null;
  hints=salon?.highlights?.(g,st.you,R);
  const changed=g.match!==old?.match || g.rev!==old?.rev;
  const panelScroll=document.getElementById('sj-dialog')?.scrollTop||0;
  if (changed) {
    if(!old||g.match!==old.match) east=false;
    const stable=panel && g.match===old?.match && ['history','rules','player','art'].includes(panel.kind);
    if (!stable) { clear(); restoreFocus=null; }
    if (g.phase==='final') panel={kind:'result'};
    if (myTurn(g) && g.phase==='noble') panel={kind:'choose'};
    if (myTurn(g) && g.phase==='return') panel={kind:'excess'};
    if (myTurn(g) && prompts[g.phase]) pendingDecision(g,p);
    if(g.rev) selection=[];
  }
  const final=g.phase==='final';
  api.keepFocus(main,()=> {
    main.innerHTML=`<section class="sj-table ${salon?'lb-room':''} ${g.mods.orient?'sj-east-table':''} ${g.mods.posts?'sj-has-posts':''} ${overhead?'sj-flat':''} ${reduce()?'sj-quiet':''}">
      <header class="sj-header"><h1>${salon?'3D Splendor':'Splendor'}</h1>
        <div class="sj-round">${final?'Game over':g.finalRound?'Final round':'Round '+g.round} <span>· ${esc(st.code)}</span></div>
        <div class="sj-menu">${btn('view',overhead?'Seated':'Overhead','sj-view')}
          <details class="sj-more"><summary aria-label="More table options" title="More table options">•••</summary>
            <div class="sj-options">${btn('art','Artwork','mt-style-btn')+btn('history','Log')+btn('rules','Rules')+
              (api.isHost()?btn(final?'room':'exit','Room'):'')}</div></details></div>
      </header>
      <div class="sj-stage">
        <section class="sj-party" aria-label="Players">${g.players.map((q,i)=>player(q,i,g)).join('')}</section>
        ${market(g,p)}${treasury(g,p)}
      </div>
      ${dock(g,p)}
      <aside class="sj-preview" hidden aria-hidden="true"></aside>
      <dialog id="sj-dialog" class="sj-panel" aria-label="Splendor details"></dialog>
    </section>`;
  });
  if(salon) salon.mount(main.firstElementChild,st,api,{style:edition,selection,label,hints,name:i=>nameOf(g.players[i].pid)});
  attachPreview(main.firstElementChild,(act,k)=>preview(g,p,act,k));
  const more=main.firstElementChild.querySelector?.('.sj-more');
  if(more)more.addEventListener('click',e=>{if(e.target.closest('button'))more.open=false;});
  const dialog=document.getElementById('sj-dialog');
  dialog.addEventListener('cancel',event=>{event.preventDefault();close();});
  dialog.addEventListener('click',event=>{
    if (event.target!==dialog) return;
    const r=dialog.getBoundingClientRect();
    if (event.clientX<r.left||event.clientX>r.right||event.clientY<r.top||event.clientY>r.bottom) close();
  });
  // Enter at the top even when the start button was far down the room page.
  if (!old || g.match!==old.match) main.scrollIntoView?.({block:'start',behavior:'instant'});
  last={match:g.match,rev:g.rev,viewer:st.you};
  if (changed && !main.firstElementChild.classList.contains('lb-solid')) animate(g,old);
  if (changed && final && !reduce() && !R.marketReservation(g.history[0])) {
    api.later(()=>{ if (dialog.isConnected && panel?.kind==='result') showPanel(g,p); },1000);
  } else {
    showPanel(g,p);
    if(panel?.kind==='player') dialog.scrollTop=panelScroll;
  }
  showReservation(g,old);
}

async function move(action, fields={}) {
  const g=current();
  if (!g || busy) return;
  busy=true;
  try {
    const r=await api.emit('pick',{action,match:g.match,rev:g.rev,...fields});
    if (!r.ok) { close(); api.toast(r.error || 'Try that move again.'); }
  } finally { busy=false; }
}
function on(action,fn) {
  api.on('sj-'+action,(el,k)=>{const g=current();if(g)fn(g,Number(k),el);});
}
const configure=patch=>api.emit('settings',{game:'splendor',patch});
api.on('sj-first',(_,k)=>configure({first:k}));
api.on('sj-mod',(el,k)=>configure({[k]:el.getAttribute('aria-checked')!=='true'}));
api.on('sj-base',()=>configure(Object.fromEntries(Object.keys(R.modules).map(k=>[k,false]))));
api.on('sj-edition',(_,id)=>chooseArt(id));
for(const kind of ['art','rules','history','deck','choose','excess','exit','result','cover']) {
  on(kind,(_,k,b)=>open(kind,k,b));
}
function pendingDecision(g,p) {
  if(g.phase==='conquest') {
    const c=R.conquest(g,p);
    prepareCard(p,c);panel={kind:'conquer',key:c.id};
  } else panel={kind:'step'};
}
on('page',(_,k)=>{east=!!k;draw();});
on('step',g=>{pendingDecision(g,seat(g));showPanel(g,seat(g));});
on('take-extra',(_,color)=>move('gem',{color}));
on('peek',(_,index)=>move('peek',{index}));
on('post',(_,id)=>move('post',{id}));
on('source',(g,k)=>{panel.from=k||null;showPanel(g,seat(g),true);});
on('target',(g,id)=>{
  const f=g.forts[id];
  move('fort',f && f.pid!==api.st.you?{id,remove:true}:{id,from:panel.from});
});
on('gift',(g,id)=>{
  const p=seat(g),c=R.freeCards(g,p,g.step.row).find(x=>x.id===id);
  if(c) {prepareCard(p,c);open('free',id);}
});
on('free',()=>move('gift',{id:panel.key,copy}));
on('decline',()=>move('decline'));
on('copy',(g,id)=>{copy=id;showPanel(g,seat(g),true);});
on('use-wild',(g,k)=>{virtual=k;showPanel(g,seat(g),true);});
on('discard',(g,k)=>{
  const p=seat(g),c=available(g,p).find(b=>b.id===panel.key);
  discards=discards.includes(k)?discards.filter(id=>id!==k):discards.concat(k);
  const pool=R.tradeCards(p,c);
  const copies=pool.filter(R.isCopy).map(b=>b.id);
  if(discards.filter(id=>copies.includes(id)).length<Math.min(2,copies.length)) discards=discards.filter(id=>copies.includes(id));
  showPanel(g,p,true);
});
on('player',(_,k,b)=>{expanded=false;open('player',k,b);});
on('cycle',(g,k)=>{
  if(panel?.kind==='player')open('player',(panel.key+k+g.players.length)%g.players.length);
});
on('seat',(g,k)=>{if(panel?.kind==='player'&&g.players[k])open('player',k);});
for(const kind of ['owned','guest']) on('table-'+kind,(g,k,b)=>{
  const owner=Number(b.dataset.owner);
  if(!g.players[owner])return;
  restoreFocus='[data-act="sj-table-'+kind+'"][data-k="'+k+'"]';
  panel={kind,key:k,owner,scroll:0};
  showPanel(g,seat(g));
});
on('spread',g=>{expanded=!expanded;showPanel(g,seat(g),true);});
function fromBook(g,kind,key,b) {
  if(panel?.kind!=='player') return open(kind,key,b);
  const scroll=document.getElementById('sj-dialog').scrollTop;
  panel={kind,key,owner:panel.key,scroll};
  showPanel(g,seat(g));
}
for(const kind of ['city','postinfo','guest','owned']) on(kind,(g,k,b)=>fromBook(g,kind,k,b));
on('back',g=>{
  const {owner,scroll}=panel;
  open('player',owner);
  document.getElementById('sj-dialog').scrollTop=scroll;
});
on('card',(g,k,b)=>{
  const p=seat(g),c=available(g,p).find(card=>card.id===k);
  if(!c) return;
  prepareCard(p,c);
  if(myTurn(g) && g.phase==='conquest' && R.conquest(g,p)?.id===k) return open('conquer',k,b);
  if(myTurn(g) && g.phase==='gift' && R.freeCards(g,p,g.step.row).includes(c)) return open('free',k,b);
  if(panel?.kind==='player') return fromBook(g,'purchase',k,b);
  open('card',k,b);
});
on('noble',(g,k,b)=>open('noble',k,b));
on('visit',()=>move('noble',{id:panel.key}));
on('claim',(_,id)=>move('noble',{id}));
on('close',close);
on('chip',(g,k)=>{
  if (!active(g)) return;
  if (basket(choices(g),selection).add[k]) selection=selection.concat(k);
  else selection=selection.filter(x=>x!==k);
  draw();
});
on('reset',()=>{clear();draw();});
on('drop',(_,index)=>{selection.splice(index,1);draw();});
on('undo',()=>move('undo'));
on('take',g=>{if(active(g)&&basket(choices(g),selection).legal)move('take',{colors:selectedColors()});});
on('reserve',()=>move('reserve',panel.kind==='deck'?{level:panel.key}:{id:panel.key}));
on('buy',()=>move('buy',{id:panel.key,pay:actualPayment(),copy,discard:discards,virtual}));
on('pass',()=>move('pass'));
on('substitute',()=>move('cover'));
on('return',()=>move('return',{amounts:returned}));
for (const [name,delta] of [['gold',1],['gem',-1],['plus',1],['minus',-1]]) {
  on(name,(g,i)=>{
    const keyboard=document.activeElement?.matches?.(':focus-visible');
    if (name==='gold' || name==='gem') {
      pay[i]-=delta;
      const p=seat(g),c=available(g,p).find(b=>b.id===panel.key);
      pay[5]=R.goldDue(p,c,pay);
      virtual=Math.max(Math.min(virtual,Math.ceil(pay[5]/2)),Math.ceil(Math.max(0,pay[5]-p.chips[5])/2));
    }
    else returned[i]+=delta;
    showPanel(g,seat(g),true);
    if(keyboard && (name==='gold' || name==='gem')) {
      const other=name==='gold'?'gem':'gold';
      const exchange=(act,state)=>document.querySelector('#sj-dialog [data-act=sj-'+act+'][data-k="'+i+'"]:'+state);
      if(exchange(name,'disabled'))exchange(other,'enabled')?.focus({preventScroll:true});
    }
  });
}
on('room',()=>api.emit('toRoom'));
on('again',async()=>{const r=await api.emit('again');if(!r.ok){close();api.toast(r.error || 'Could not restart.');}});
on('view',()=>{
  overhead=!overhead;
  try { browser.localStorage.setItem(cameraKey,overhead?'1':'0'); } catch {}
  document.querySelector('.sj-table').classList.toggle('sj-flat',overhead);
  document.querySelector('.sj-view').textContent=overhead?'Seated':'Overhead';
});
return {
  settings, render,
  myMove: st => myTurn(st.game) ? 'Your turn · Splendor' : '',
  stop() {
    salon?.stop();
    delete document.documentElement.dataset.splendorArt;
  }
};
}
