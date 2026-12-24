/* global Hub, SplendorRules */
(() => {
'use strict';
const api = Hub.api;
const { esc, nameOf } = api;
const { sum, zero, owed, payment, canBuy, qualifies, takes } = SplendorRules;
const gems = ['Diamond','Sapphire','Emerald','Ruby','Onyx','Gold'];
const tiers = ['I','II','III'];
const path = key => '/games/splendor/art/' + key + '.webp';
const img = (key, cls='') => `<img class="${cls}" alt="" draggable="false" src="${path(key)}">`;
const chip = (i, cls='') => `<span class="sj-coin sj-c${i} ${cls}">${img(gems[i].toLowerCase())}</span>`;
const playerName = pid => esc(nameOf(pid));
const fmt = amounts => amounts.map((n,i) => n ? n+' '+gems[i] : '').filter(Boolean).join(', ') || 'free';
const label = c => `Level ${tiers[c.level]} · ${gems[c.color]} bonus · ${c.points} prestige · costs ${fmt(c.cost)}`;
const btn = (act, title, extra='', disabled=false) =>
  `<button type="button" data-act="sj-${act}" class="sj-btn ${extra}" ${disabled?'disabled':''}>${title}</button>`;
const current = () => api.st?.game?.id === 'splendor' ? api.st.game : null;
const seat = g => g.players.find(p => p.pid === api.st.you);
const myTurn = g => g.phase !== 'final' && g.players[g.turn].pid === api.st.you;
const active = g => myTurn(g) && g.phase === 'play';
const available = (g,p) => g.market.flat().filter(Boolean).concat(p?.hand || []);
const choices = g => takes(g.bank);
const canAdd = (opts, i) => {
  const added=selection.concat(i);
  return opts.some(row=>added.every(color =>
    added.filter(x=>x===color).length <= row.filter(x=>x===color).length));
};
const reduce = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
let last, panel, selection = [], returned = zero(), pay, busy = false, overhead = false;
let restoreFocus = null;
const total = p => sum(p.chips);
const clear = () => { selection = []; returned = zero(); panel = null; pay = null; };
const draw = () => api.render();
function settings(st) {
  const ids = st.players.filter(p => p.connected);
  const id = st.settings.splendor?.first;
  const first = ids.find(p => p.pid === id) || ids[0];
  return `<div class="setting stack">
    <strong>First player · choose the youngest</strong>
    <div class="sj-first">${ids.map(p => `<button class="btn ${first === p?'primary':''}" data-act="sj-first"
      data-k="${esc(p.pid)}" aria-pressed="${first === p}" ${api.isHost()?'':'disabled'}>${esc(p.name)}</button>`).join('')}</div>
    <span class="muted">2–4 players including bots. Play follows the room order from the first player. Finish the round at 15 prestige.</span>
  </div>`;
}
function costs(cost, bonus) {
  return cost.map((n,i) => n ? `<b title="${gems[i]} × ${n}" class="sj-pip sj-c${i} ${bonus && bonus[i]>=n?'sj-met':''}">${n}</b>` : '').join('');
}
function face(c) {
  return `<span class="sj-face">${img('card-'+(c.level*5+c.color),'sj-print')}
    ${c.points ? `<span class="sj-points">${c.points}</span>` : ''}
    ${chip(c.color,'sj-bonus')}<span class="sj-price">${costs(c.cost)}</span></span>`;
}
function card(c,p,extra='') {
  if (!c) return '<span class="sj-empty"></span>';
  const afford = p && canBuy(p,c);
  return `<button class="sj-card sj-piece ${afford?'sj-afford':''} ${extra}" data-act="sj-card" data-k="${c.id}"
    aria-label="${label(c)}${afford?' · affordable':''}" title="${label(c)}">${face(c)}</button>`;
}
function tile(n,p) {
  return `<span class="sj-tile">${img('noble-'+n.id,'sj-print')}<span class="sj-points">3</span>
    <span class="sj-price">${costs(n.cost,p?.bonus)}</span></span>`;
}
function deck(level, count) {
  return `<button data-act="sj-deck" data-k="${level}" class="sj-card sj-piece sj-deck" aria-label="Reserve from level ${tiers[level]} · ${count} left" ${count?'':'disabled'}>
    ${count ? `${img('back-'+level,'sj-print')}<span class="sj-numeral">${tiers[level]}</span><span class="sj-stack-count">${count}</span>`:'—'}</button>`;
}
function player(p,i,g) {
  const self = p.pid === api.st.you, turn = i === g.turn && g.phase !== 'final';
  return `<button class="sj-player ${turn?'sj-lit':''}" data-act="sj-player" data-k="${i}" data-seat="${p.pid}">
    <span class="sj-head"><span data-avatar="${p.pid}">${img('seat-'+p.portrait)}</span>
    <span class="sj-who"><strong>${playerName(p.pid)}${self?' · you':''}</strong>
    <small>${!api.player(p.pid)?.connected?'Away':i===0?'First player':turn?'Playing':'Seat '+(i+1)} · ${p.hand.length} held</small></span>
    <strong class="sj-score" aria-label="${p.score} prestige">${p.score}</strong></span>
    <span class="sj-ledger">${p.chips.map((n,j) => `<span title="${gems[j]} · ${n} chips${j===5?'':' · '+p.bonus[j]+' bonuses'}">
      ${chip(j)}<b>${n}</b><small class="${p.bonus[j]?'sj-plus':''}">${j===5?'◆':'+'+p.bonus[j]}</small></span>`).join('')}</span>
  </button>`;
}
function treasury(g, p) {
  const opts = choices(g);
  return `<aside class="sj-bank"><h3>Treasury</h3>
    <div class="sj-supply">${g.bank.map((n,i) => {
      const held = selection.filter(v => v===i).length;
      const ok = active(g) && i!==5 && n && (held || canAdd(opts,i));
      return `<button data-act="sj-chip" data-k="${i}" class="sj-pile ${held?'sj-selected':''} ${!n?'sj-dry':''}"
        aria-label="${gems[i]} · ${n} available${held?', '+held+' selected':''}" title="${i===5?'Gold comes with a reservation':gems[i]+' · '+n+' in the bank'}"
        ${ok?'':'disabled'}>
        <span class="sj-stack">${Array.from({length: Math.max(1,n)},(_,j) =>
          `<span style="--j:${j}">${chip(i)}</span>`).join('')}
          <b>${n}</b>${held?`<em>+${held}</em>`:''}</span><small>${gems[i]}</small></button>`;
    }).join('')}</div>
    ${p?`<div class="sj-reserves"><h3>Reserved · ${p.hand.length}/3</h3><div>${[0,1,2].map(i =>
      p.hand[i]?card(p.hand[i],p):'<span class="sj-empty">◇</span>').join('')}</div></div>`:''}
    </aside>`;
}
function market(g,p) {
  return `<section class="sj-market" aria-label="Market">
    <div class="sj-court">${g.nobles.map(n =>
      `<button class="sj-noble sj-piece ${p && qualifies(p,n)?'sj-afford':''}" data-act="sj-noble" data-k="${n.id}"
        aria-label="Noble · 3 prestige · requires ${fmt(n.cost)} bonuses">${tile(n,p)}</button>`).join('')}</div>
    <div class="sj-grid">${[2,1,0].map(level => deck(level,g.remaining[level]) +
      g.market[level].map(c=>card(c,p)).join('')).join('')}</div>
  </section>`;
}
function record(e) {
  const who = playerName(e.pid);
  let text = '';
  if (e.action === 'take') text = 'took '+fmt(e.amounts);
  if (e.action === 'reserve') text = 'reserved '+(e.card ? 'a '+gems[e.card.color]+' card' : 'from deck '+tiers[e.level])+(e.gold?' and took gold':'');
  if (e.action === 'buy') text = `bought ${gems[e.card.color]} (+${e.card.points} prestige) · ${fmt(e.amounts)}`;
  if (e.action === 'return') text = 'returned '+fmt(e.amounts);
  if (e.action === 'pass') text = 'had no available move';
  if (e.visit != null) text += (text?' · ':'')+'attracted a noble (+3)';
  return `<b>${who}</b> ${text}`;
}
function dock(g,p) {
  const turn = g.players[g.turn], own = myTurn(g);
  let line = own?'Your turn':playerName(turn.pid)+'’s turn';
  let hint = g.history.length ? record(g.history[0]) : 'First to 15 triggers the final round.';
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
  } else if (own && g.phase==='noble') {
    line = 'Choose a noble'; hint = 'Pick one highlighted portrait for 3 prestige.';
    actions = btn('choose','Choose','sj-main');
  } else if (own && g.phase==='return') {
    line = 'Return '+(total(p)-10)+' chips'; hint = 'Choose which chips to put back.';
    actions = btn('excess','Return chips','sj-main');
  } else if (own && g.canPass) {
    hint = 'No legal action remains.'; actions = btn('pass','Pass','sj-main');
  } else if (own) {
    hint = 'Choose 3 different gems, a pair from 4+, or a card.';
    if (selection.length) {
      const count = zero();
      selection.forEach(i=>count[i]++);
      const legal = choices(g).some(row=>row.join()===selection.join());
      hint = fmt(count)+(selection.length===1 && g.bank[selection[0]]>=4?' · tap again for a pair':'');
      actions = btn('reset','Clear')+btn('take','Take '+selection.length,'sj-main',!legal);
    }
  }
  return `<footer class="sj-dock"><div aria-live="polite"><strong>${line}</strong><span>${hint}</span></div>
    <div class="sj-actions">${actions}</div></footer>`;
}

function actionsForCard(g, p, c) {
  const held = p?.hand.includes(c);
  const canReserve = active(g) && p.hand.length < 3 && !held;
  const reserve = btn('reserve',g.bank[5]?'Reserve & take gold':'Reserve','',!canReserve);
  let message = 'You can hold a maximum of three cards.';
  if (!p) message = 'You are watching this game.';
  else if (held) message = 'This card is in your hand.';
  else if (p.hand.length < 3) message = g.bank[5]?'Reserving also gives you one gold.':'The gold supply is empty. You can still reserve.';
  if (!c) return `<h2>Reserve from deck ${tiers[panel.key]}</h2>
    <div class="sj-mystery">${img('back-'+panel.key)}</div><p>Only you will see the card. ${message}</p>${reserve}`;
  let details = '';
  if (p) {
    const price = owed(p,c), affordable = canBuy(p,c);
    const missing = payment(p,c)[5]-p.chips[5];
    const values = pay || payment(p,c);
    const adjust = affordable && p.chips[5] && sum(price) && price.some((n,i)=>n && p.chips[i]);
    details = `<p>After discounts · <b>${fmt(price)}</b></p>${affordable?
      `<p>You pay · <b>${fmt(values)}</b></p>
      ${adjust?`<div class="sj-pay"><small>Use gold in place of a coloured chip</small>
        ${price.map((n,i) => n && p.chips[i] ? `<div>${chip(i)} ${gems[i]}
          <button data-act="sj-gold" data-k="${i}" ${!values[i] || values[5]>=p.chips[5]?'disabled':''}>Use gold</button>
          <button data-act="sj-gem" data-k="${i}" ${values[i]>=Math.min(n,p.chips[i])?'disabled':''}>Undo</button></div>`:'').join('')}</div>`:''}`
      : `<p>Short by ${missing} chip${missing===1?'':'s'} after gold.</p>`}
      <p>${message}</p>`;
  }
  return `<h2>${gems[c.color]} · Level ${tiers[c.level]}</h2><div class="sj-inspect">
    ${face(c)}<div><b>+1 ${gems[c.color]} bonus · ${c.points} prestige</b>${details}</div></div>
    <div class="sj-actions">${held?'':reserve}${btn('buy','Buy card','sj-main',!active(g)||!canBuy(p,c))}</div>`;
}
function modalContent(g,p) {
  const key=panel.key;
  switch (panel.kind) {
    case 'rules': return `<h2>How to play</h2>
    <p><b>Choose one action each turn.</b> Play in seat order, starting with the youngest. A card’s corner shows its prestige and permanent bonus. Its coloured numbers are the price. The gold outline marks a card you can afford.</p>
    <ol><li>Take three different colours. If fewer remain, take one of each available colour.</li>
    <li>Or tap the same stack twice to take a pair when at least four remain.</li>
    <li>Or reserve one market card or the unseen top of a deck. Take a gold if available. Keep up to three cards, which only leave your hand when bought.</li>
    <li>Or buy one visible card or one of your reservations. Bonuses reduce each matching cost by one. Pay the rest with chips, substituting gold as you choose.</li></ol>
    <p>Return any excess above ten chips, counting gold. Qualifying bonuses automatically attract one noble worth three points. If several qualify, choose one. The remaining nobles can visit on later turns.</p>
    <p>At 15 prestige, finish the round. Highest score wins, then fewest cards bought, then shared victory. Tap a portrait to inspect a player. On each ledger the top number shows chips and the lower number shows bonuses.</p>`;
    case 'history': return '<h2>Table history</h2>'+ (g.history.map(e=>`<p>Round ${e.round} · ${record(e)}</p>`).join('')||'<p>The first turn has just begun.</p>');
    case 'card': return actionsForCard(g,p,available(g,p).find(c=>c.id===key));
    case 'deck': return actionsForCard(g,p,null);
    case 'noble': {
      const n = g.nobles.find(n=>n.id===key);
      return `<h2>Noble · 3 prestige</h2><div class="sj-inspect">${tile(n,p)}
        <div><b>Required bonuses</b><p>${fmt(n.cost)}</p>${p?`<p>Still needed · ${sum(owed(p,n))?fmt(owed(p,n)):'All requirements met'}</p>`:''}
        <p>Chips do not count. A visit happens at the end of your turn.</p></div></div>
        ${myTurn(g) && g.phase==='noble' && qualifies(p,n)?btn('visit','Welcome noble','sj-main'):''}`;
    }
    case 'choose': return `<h2>Choose one visitor</h2><div class="sj-choices">${g.nobles.filter(n=>qualifies(p,n)).map(n=>
      `<button class="sj-noble sj-piece" aria-label="Take noble requiring ${fmt(n.cost)}" data-act="sj-claim" data-k="${n.id}">${tile(n,p)}</button>`).join('')}</div>`;
    case 'excess': {
      const left = total(p)-10-sum(returned);
      return `<h2>Return ${left} more</h2><p>Keep ten chips, including gold. You may return chips you just took.</p>
        <div class="sj-pay">${p.chips.map((n,i)=>n?`<div>${chip(i)} ${gems[i]} × ${n}
        <button data-act="sj-minus" data-k="${i}" aria-label="Keep one more ${gems[i]}" ${returned[i]?'':'disabled'}>−</button>
        <b>${returned[i]}</b><button data-act="sj-plus" data-k="${i}" aria-label="Return one more ${gems[i]}" ${left && n>returned[i]?'':'disabled'}>+</button></div>`:'').join('')}</div>
        ${btn('return','Return chips','sj-main',!!left)}`;
    }
    case 'player': {
      const q=g.players[key];
      return `<h2>${playerName(q.pid)} · ${q.score} prestige</h2><p>Chips · ${fmt(q.chips)}</p>
        <p>Bonuses · ${sum(q.bonus)?fmt(q.bonus):'None yet'}</p>
        <p>Reserved · ${q.hand.length} of 3</p>
        <div class="sj-collection">${q.hand.map(c=>q===p?card(c,p):img('back-'+c.level)).join('')}</div>
        <p>Developments · ${q.bought.length} &nbsp; Nobles · ${q.visits.length}</p>
        <div class="sj-collection">${q.visits.map(n=>tile(n)).join('')}${q.bought.map(face).join('')}</div>`;
    }
    case 'result': return `<h2>${g.winners.map(playerName).join(' & ')} ${g.winners.length===1?'wins':'share victory'}</h2>
      <p>Highest prestige, then fewest developments.</p>
      ${[...g.players].sort((a,b)=>b.score-a.score||a.bought.length-b.bought.length).map(q=>
        `<div class="sj-standing">${img('seat-'+q.portrait)}<strong>${playerName(q.pid)}</strong><span>${q.bought.length} cards · ${q.visits.length} nobles</span><b>${q.score}</b></div>`).join('')}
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
  const scroll = dialog.scrollTop;
  api.keepFocus(dialog, () => {
    dialog.innerHTML = `<button class="sj-x" data-act="sj-close" aria-label="Close">×</button>${modalContent(g,p)}`;
  });
  if (!dialog.open) dialog.showModal();
  dialog.scrollTop=repeat?scroll:0;
}
function open(kind,key,el) {
  if (el && !panel) restoreFocus = '[data-act="'+el.dataset.act+'"]'+(el.dataset.k?'[data-k="'+el.dataset.k+'"]':'');
  panel={kind,key};
  const g=current();
  showPanel(g,seat(g));
}
function close() {
  panel=null;
  showPanel(current());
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
    document.body.appendChild(piece);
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
      const taking=e.action==='take'||e.action==='reserve';
      const src=taking?bank:slot;
      if (!src || !bank) continue;
      const start=taking?src:{left:src.left-bank.width*.3,top:src.top-bank.width*.3,width:bank.width,height:bank.height};
      fly(start,taking?slot:bank,chip(i),stagger++*45);
    }
  });
  if (e.level!=null) {
    const from=old.rects[e.fromHand?'hand'+e.card.id:e.slot!=null?'market'+e.card.id:'deck'+e.level] || chair;
    const to=e.action==='reserve' && q===seat(g)?rect(find('card:'+q.hand.at(-1).id)):chair;
    fly(from,to,e.card?face(e.card):img('back-'+e.level,'sj-print'),e.action==='buy'?180:0,true);
    const next=g.market[e.level][e.slot];
    if (next) {
      const el=find('card:'+next.id), fromDeck=old.rects['deck'+e.level];
      const target=rect(el);
      if (fromDeck && target) el.animate([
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
  const g=st.game, p=seat(g), old=capture(g);
  const changed=g.match!==last?.match || g.rev!==last?.rev;
  if (changed) {
    const stable=panel && g.match===last?.match && ['history','rules','player'].includes(panel.kind);
    if (!stable) { clear(); restoreFocus=null; }
    if (g.phase==='final') panel={kind:'result'};
    if (myTurn(g) && g.phase==='noble') panel={kind:'choose'};
    if (myTurn(g) && g.phase==='return') panel={kind:'excess'};
  }
  const final=g.phase==='final';
  api.keepFocus(main,()=> {
    main.innerHTML=`<section class="sj-table ${overhead?'sj-flat':''}">
      <header class="sj-header"><h1>Splendor</h1>
        <div class="sj-round">${final?'Game over':g.finalRound?'Final round':'Round '+g.round} <span>· ${esc(st.code)}</span></div>
        <div class="sj-menu">${btn('view',overhead?'Seated':'Overhead','sj-view')+btn('history','Log')+btn('rules','Rules')+
        (api.isHost()?btn(final?'room':'exit','Room'):'')}</div>
      </header>
      <div class="sj-stage">
        <section class="sj-party" aria-label="Players">${g.players.map((q,i)=>player(q,i,g)).join('')}</section>
        ${market(g,p)}${treasury(g,p)}
      </div>
      ${dock(g,p)}
      <dialog id="sj-dialog" class="sj-panel" aria-label="Splendor details"></dialog>
    </section>`;
  });
  const dialog=document.getElementById('sj-dialog');
  dialog.addEventListener('cancel',event=>{event.preventDefault();close();});
  dialog.addEventListener('click',event=>{
    if (event.target!==dialog) return;
    const r=dialog.getBoundingClientRect();
    if (event.clientX<r.left||event.clientX>r.right||event.clientY<r.top||event.clientY>r.bottom) close();
  });
  last={match:g.match,rev:g.rev};
  if (changed) animate(g,old);
  if (changed && final && !reduce()) {
    setTimeout(()=>{ if (dialog.isConnected && panel?.kind==='result') showPanel(g,p); },1000);
  } else showPanel(g,p);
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
api.on('sj-first',(_,k)=>api.emit('settings',{game:'splendor',patch:{first:k}}));
for (const kind of ['rules','history','deck','player','choose','excess','exit','result','cover']) {
  on(kind,(_,k,b)=>open(kind,k,b));
}
on('card',(g,k,b)=>{
  const p=seat(g), c=available(g,p).find(card=>card.id===k);
  if (c) {pay=p?payment(p,c):null;open('card',k,b);}
});
on('noble',(g,k,b)=>open('noble',k,b));
on('visit',()=>move('noble',{id:panel.key}));
on('claim',(_,id)=>move('noble',{id}));
on('close',close);
on('chip',(g,k)=>{
  if (canAdd(choices(g),k)) selection=selection.concat(k).sort();
  else selection=selection.filter(x=>x!==k);
  draw();
});
on('reset',()=>{clear();draw();});
on('take',()=>move('take',{colors:selection}));
on('reserve',()=>move('reserve',panel.kind==='deck'?{level:panel.key}:{id:panel.key}));
on('buy',()=>move('buy',{id:panel.key,pay}));
on('pass',()=>move('pass'));
on('substitute',()=>move('cover'));
on('return',()=>move('return',{amounts:returned}));
for (const [name,delta] of [['gold',1],['gem',-1],['plus',1],['minus',-1]]) {
  on(name,(g,i)=>{
    if (name==='gold' || name==='gem') {pay[i]-=delta;pay[5]+=delta;}
    else returned[i]+=delta;
    showPanel(g,seat(g),true);
  });
}
on('room',()=>api.emit('toRoom'));
on('again',async()=>{const r=await api.emit('again');if(!r.ok){close();api.toast(r.error || 'Could not restart.');}});
on('view',()=>{
  overhead=!overhead;
  document.querySelector('.sj-table').classList.toggle('sj-flat',overhead);
  document.querySelector('.sj-view').textContent=overhead?'Seated':'Overhead';
});
Hub.registerGame('splendor',{title:'Splendor',settings,render,myMove:st=>myTurn(st.game)?'Your turn · Splendor':''});
})();
