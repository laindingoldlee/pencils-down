/*
 * The Fifth Element: what each player sees and clicks.
 * Rules and scoring live on the server (games/fifth-element/engine.js). Card counts are
 * never shown as numbers during the game, only as the thickness of each pile.
 */
import { bindControls, createFoley } from './controls.mjs';

export default function createGame(H) {
const esc = H.esc;
const L = { cardKey: '', pickedSeq: -1, pending: null, wrong: null };
const foley = createFoley();
const motion = matchMedia('(prefers-reduced-motion: reduce)');
let surface;
function pref(name, fallback) {
  try { return localStorage.getItem('lt.fifth.' + name) ?? fallback; } catch { return fallback; }
}
function save(name, value) {
  try { localStorage.setItem('lt.fifth.' + name, value); } catch { /* optional */ }
}
let view = pref('view', 'angle'), labels = pref('labels', 'off') === 'on';
if (!['top', 'angle', 'flat'].includes(view)) view = 'angle';
const still = () => H.S.lowMotion || motion.matches;
const icon = paths => '<svg viewBox="0 0 24 24" width="21" height="21" stroke="currentColor" fill="none" stroke-width="1.6" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true">' + paths + '</svg>';
const icons = {
  angle: icon('<path d="M6 6h12l4 10H2L6 6Zm-4 10v3h20v-3M9 11h6"/>'),
  top: icon('<rect x="3" y="4" width="18" height="16" rx="3"/><circle cx="12" cy="12" r="3.5"/>'),
  flat: icon('<rect x="4" y="3" width="16" height="18" rx="2"/><path d="m8 11 4-4 4 4-4 5Z"/>'),
  colors: icon('<circle cx="12" cy="8" r="5.5"/><circle cx="7.5" cy="15" r="5.5"/><circle cx="16.5" cy="15" r="5.5"/>'),
  help: icon('<circle cx="12" cy="12" r="9"/><path d="M9 9a3 3 0 1 1 5 2.2c-1.5 1.3-2 1.5-2 3M12 17h.01"/>')
};

function theme(id) {
  const ts = H.catalog.fifth.themes || [];
  return ts.find(t => t.id === id) || ts[0] || { items: [] };
}
/* One item drawn in a given color. */
/* Very light colors (white) can't be shaded lighter, so their gray shading is drawn darker instead. */
function isLight(hex) {
  const m = /^#?([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(String(hex));
  if (!m) return false;
  const [r, g, b] = m.slice(1).map(x => parseInt(x, 16) / 255);
  return 0.2126 * r + 0.7152 * g + 0.0722 * b > 0.8;
}
function ico(item, color, style) {
  if (!item) return '';
  return `<span aria-hidden="true" class="ico${isLight(color) ? ' lightc' : ''}" style="--c:${esc(color)};--src:url('${esc(item.src)}');${style || ''}"></span>`;
}
const perCard = deck => Math.min(6, 200 / Math.max(1, deck)); // pile height in px for each card


function toolbar() {
  return `<div class="fe-tools" role="group" aria-label="Table view">
    ${[['angle','Angled'], ['top','Overhead'], ['flat','2D']].map(([key, name]) =>
      `<button type="button" data-act="fe-view" data-k="${key}" title="${name} view" aria-label="${name} view" aria-pressed="${key === view}">${icons[key]}<span>${name}</span></button>`).join('')}
    <button type="button" data-act="fe-labels" title="Show color names" aria-label="Show color names" aria-pressed="${labels}">${icons.colors}<span>Colors</span></button>
  </div>`;
}
const deckHTML = `<div class="fe-deck" id="feDeck" role="img" aria-label="Draw pile"><span class="top"></span><span class="edge"></span></div>`;
const colorOf = item => item.colorName || item.color;
function boardHTML(t, practice) {
  return `<div class="fe-board">
    <div class="fe-field">
      <div class="fe-stage">
        ${practice ? '' : deckHTML}
        <div class="fe-cardwrap" id="${practice ? 'prCard' : 'feCardWrap'}" aria-live="polite" aria-atomic="true"></div>
      </div>
      <div class="fe-msg">
        <div class="fe-call">
          <div class="fe-notice" id="${practice ? 'prMsg' : 'feMsg'}" role="status"></div>
          <span class="fe-clock" role="timer" aria-live="off" hidden>
            <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="13" r="8.5"/><path d="M9 1.5h6M12 4V2m0 6v5l3 2"/></svg>
            <b></b><span>${practice ? 'elapsed' : 'left'}</span>
          </span>
        </div>
        <div class="fe-timing" role="status" aria-atomic="true" hidden></div>
      </div>
      <div class="fe-items" id="feItems" role="group" aria-label="Pick an item with a tap or keys 1 to 5">
        ${t.items.map((it, i) => `<button type="button" class="fe-item idle" data-act="fe-pick" data-k="${i}" aria-keyshortcuts="${i + 1}" aria-label="${esc(it.name)}, ${esc(colorOf(it))}, key ${i + 1}" aria-disabled="true">
          <span class="fe-piece">${ico(it, it.color)}</span>
          <span class="fe-caption"><kbd>${i + 1}</kbd><span class="iname">${esc(it.name)}</span></span>
          <span class="fe-paint">${esc(colorOf(it))}</span>
        </button>`).join('')}
      </div>
    </div>
  </div>`;
}
function faceHTML(t, shows, result = false) {
  const label = shows.map(s => colorOf(t.items[s.color]) + ' ' + t.items[s.item].name).join(' and ');
  return `<div class="fe-card fe-face${result ? ' done' : ''}" id="feCard" role="img" aria-label="${esc(label)}">${shows.map(s => {
    const item = t.items[s.item], pigment = t.items[s.color];
    const rot = Number(s.rot) || 0, size = Number(s.size) || 100;
    return `<span class="slot"><span class="fe-clue" data-shape="${s.item}" data-paint="${s.color}" data-rot="${rot}" data-size="${size}">${ico(item, pigment.color, `transform:rotate(${rot}deg) scale(${size / 100})`)}</span>
      <span class="fe-paint">${esc(colorOf(pigment))}</span></span>`;
  }).join('')}</div>`;
}

function unmount() {
  surface?.controller?.abort();
  surface = null;
}
function mount(section, t) {
  unmount();
  surface = { section, root: section.querySelector('.fe-board'), t };
  surface.clock = section.querySelector('.fe-clock');
  surface.digits = surface.clock.querySelector('b');
  surface.timing = section.querySelector('.fe-timing');
  setDisplay();
}
function setDisplay() {
  const s = surface;
  if (!s) return;
  const { section, root } = s;
  const mode = s.failed ? 'flat' : view;
  section.dataset.view = mode;
  section.classList.toggle('fe-labels', labels);
  section.classList.toggle('fe-still', still());
  for (const btn of section.querySelectorAll('[data-act=fe-view]')) {
    btn.setAttribute('aria-pressed', String(btn.dataset.k === mode));
    btn.disabled = !!s.failed && btn.dataset.k !== 'flat';
    if (btn.disabled) btn.title = 'Using 2D illustrations on this device';
  }
  section.querySelector('[data-act=fe-labels]').setAttribute('aria-pressed', String(labels));
  if (mode === 'flat') {
    s.controller?.abort(); s.controller = s.table = null;
    return;
  }
  if (s.controller) {
    s.table?.setView(mode, still());
    s.table?.measure();
    return;
  }
  s.controller = new AbortController();
  const { signal } = s.controller;
  function fallback(error) {
    if (signal.aborted || s !== surface) return;
    console.warn('Fifth Element is using illustrations.', error.message);
    s.failed = true;
    setDisplay();
  }
  import('./table.mjs').then(async ({ createTable }) => {
    if (signal.aborted) return;
    const table = await createTable(root, s.t.items, { signal, view, reduced: still(), fallback });
    if (signal.aborted) return;
    s.table = table;
    table.setView(view, still());
  }).catch(fallback);
}
H.on('fe-view', (_, k) => { view = k; save('view', view); setDisplay(); });
H.on('fe-labels', () => { labels = !labels; save('labels', labels ? 'on' : 'off'); setDisplay(); });
H.listen(motion, 'change', setDisplay);
bindControls(H, {
  active: () => !!surface && !document.querySelector('dialog[open]:not(#fePractice)'),
  choose: index => P.on ? practicePick(index) : pick(index),
  changeView() {
    if (surface?.failed) return;
    view = view === 'angle' ? 'top' : 'angle';
    save('view', view); setDisplay();
  },
  unlock: foley.unlock
});

/* ---------- room settings (shown in the game picker) ---------- */
function settings(st) {
  const host = H.isHost();
  const s = st.settings.fifth || {};
  const sizes = H.catalog.fifth.deckSizes || [];
  const themes = H.catalog.fifth.themes || [];
  const t = theme(s.theme);
  const it = t.items;
  const ex = it.length === 5 ? {
    one: `<span class="ex">${ico(it[0], it[0].color)}${ico(it[1], it[3].color)}</span>`,
    two: `<span class="ex">${ico(it[0], it[3].color)}${ico(it[1], it[4].color)}</span>`
  } : null;
  return `
  <div class="setting"><span class="label" id="feDeckLbl">Cards in the deck</span>
    <div class="seg" role="group" aria-labelledby="feDeckLbl">${sizes.map(n => `<button type="button" data-act="fe-deck" data-k="${n}" aria-pressed="${s.deck === n}" ${host ? '' : 'disabled'}>${n}</button>`).join('')}</div></div>
  <div class="setting"><span class="label">Solo practice<br><small class="muted" style="font-weight:400">20 cards · ${esc(t.name)}</small></span>
    <button type="button" class="btn" data-act="fe-practice">Practice</button></div>
  <div class="setting stack"><span class="label" id="feSetLabel">Item set</span>
    <div class="themes fe-theme-list" role="group" aria-labelledby="feSetLabel">${themes.map(th => `<button type="button" class="theme" data-act="fe-theme" data-k="${esc(th.id)}" aria-pressed="${s.theme === th.id}" ${host ? '' : 'disabled'}>
      <strong>${esc(th.name)}</strong><span class="row">${th.items.map(x => ico(x, x.color)).join('')}</span></button>`).join('')}</div></div>
  <div class="setting stack"><span class="label">How to play</span>
    <ul class="rules">
      <li>Each card shows two items. Be the first to click the right one of the five pieces.</li>
      ${ex ? `<li>If an item on the card is in its own color, click that item. ${esc(it[0].colorName || '')} ${esc(it[0].name)} + ${esc(it[3].colorName || '')} ${esc(it[1].name)} → <b>${esc(it[0].name)}</b>.</li>
      <li>If both items are in the wrong color, cross out the two items and the two colors on the card. Click the one item that’s left. ${esc(it[3].colorName || '')} ${esc(it[0].name)} + ${esc(it[4].colorName || '')} ${esc(it[1].name)} → <b>${esc(it[2].name)}</b>.</li>` : ''}
      <li>The fastest correct click wins the card. A wrong click burns one of your cards and locks you out until the next card.</li>
      <li>If nobody gets it, the card carries over and the next winner takes both.</li>
      <li>Piles show how many cards you have, but nobody sees the numbers until the end. The biggest pile wins. Ties go to sudden death.</li>
    </ul></div>`;
}
H.on('fe-deck', (b, k) => { const st = H.st; st.settings.fifth.deck = Number(k); H.render(); H.emit('settings', { game: 'fifth', patch: { deck: Number(k) } }); });
H.on('fe-theme', (b, k) => { const st = H.st; st.settings.fifth.theme = k; H.render(); H.emit('settings', { game: 'fifth', patch: { theme: k } }); });

/* ---------- picking an item ---------- */
async function pick(item) {
  const st = H.st, g = st && st.game;
  // A click that lands just after someone else won this card still gets your own time back.
  const lateClick = g && g.phase === 'result' && g.result && g.result.winner && g.result.winner !== st.you;
  if (!g || g.id !== 'fifth' || (g.phase !== 'card' && !lateClick) || L.pending === g.seq || L.pickedSeq === g.seq) return;
  if (g.locked.includes(st.you) || (g.sudden && !g.sudden.includes(st.you))) return;
  L.pickedSeq = g.seq;
  L.pending = g.seq;
  const seq = g.seq;
  updateItems(st, g);
  const r = await H.emit('pick', { seq, item });
  if (H.signal.aborted || L.pending !== seq || H.st?.game?.seq !== seq) return;
  L.pending = null;
  if (r.ok && !r.correct) {
    L.wrong = { seq, item };
  } else if (!r.ok && r.late && r.ms != null) {
    // Someone beat you to it: remember your own time to show under the result.
    L.lateTime = { seq, ms: r.ms, correct: r.correct, near: r.near };
  } else if (!r.ok) {
    // Too late (someone else got it) or not allowed: let them try again if the card is still up.
    if (H.st && H.st.game && H.st.game.seq === seq && !r.late) L.pickedSeq = -1;
    if (r.error) H.toast(r.error);
  }
  if (H.st && H.st.game) update(H.st, H.st.game);
}
/* ---------- rendering ---------- */
function render(main, st) {
  if (P.on) closePractice();
  const g = st.game;
  if (g.phase === 'final') return renderFinal(main, st, g);
  const t = theme(g.theme);
  const key = 'fe:' + st.code + ':' + g.theme;
  if (H.S.built !== key || !document.getElementById('feSeats')) {
    H.S.built = key;
    Object.assign(L, { cardKey: '', pickedSeq: -1, pending: null, wrong: null, lateTime: null });
    main.innerHTML = `
    <section class="fe fe-play" aria-label="The Fifth Element">
      <div class="fe-top">
        <div class="fe-title">The Fifth Element<small>${esc(t.name)}</small></div>
        <span class="fe-left" id="feLeft"></span>
        ${toolbar()}
        ${H.dd('fe-how', icons.help + '<span>How to play</span>', `<ul>
          <li>One item matches its usual color? Grab it first to win the card.</li>
          <li>If both colors are wrong, rule out the two shapes and both colors. Grab the remaining item.</li>
          <li>Pick once per card. A wrong pick costs a card from your pile.</li>
          <li>The clock counts down until the card expires. A correct pick up to 100 ms behind the winner is a near miss. Your last time stays on the table for the next card.</li>
          <li>Use keys <b>1–5</b> to pick and <b>V</b> to change the camera. Use the three circles to show color names.</li>
        </ul>`, 'fe-how')}
        <span id="feHostCtl"></span>
      </div>
      <div class="fe-seats" id="feSeats" aria-label="Players and their piles"></div>
      ${boardHTML(t, false)}
    </section>`;
    const section = main.querySelector('.fe-play');
    section.querySelector('.fe-how summary').setAttribute('aria-label', 'How to play');
    mount(section, t);
  }
  update(st, g);
}

function update(st, g) {
  const t = theme(g.theme);
  const host = H.isHost();
  // cards left in the deck
  H.setText('feLeft', g.sudden ? 'Sudden death' : (g.left > 0 ? '' : 'Last card'));
  // The deck beside the card: its thickness shows roughly how many cards are left (no number).
  const deckEl = document.getElementById('feDeck');
  if (deckEl) {
    const frac = g.sudden ? 0 : g.left / Math.max(1, g.deckSize);
    deckEl.style.setProperty('--frac', frac.toFixed(3));
    deckEl.classList.toggle('empty', !g.sudden && g.left === 0);
    deckEl.classList.toggle('gone', !!g.sudden);
  }
  const ctl = document.getElementById('feHostCtl');
  if (ctl) ctl.innerHTML = host ? `<button type="button" class="linkbtn${H.armed('toRoom') ? ' armed' : ''}" data-act="toRoom">${H.armed('toRoom') ? 'Tap again to end' : 'End game'}</button>` : '';
  updateSeats(st, g);
  updateCard(st, g, t);
  updateItems(st, g);
  updateMsg(st, g, t);
}

/* Seats are updated in place, so piles grow and shrink smoothly. */
function updateSeats(st, g) {
  const box = document.getElementById('feSeats');
  if (!box) return;
  const ids = st.players.map(p => p.pid);
  // Keep the play field fixed while piles grow and players join.
  box.classList.toggle('crowded', ids.length > 6);
  const have = new Map([...box.children].map(el => [el.dataset.pid, el]));
  ids.forEach((pid, i) => {
    let el = have.get(pid);
    if (!el) {
      el = document.createElement('div');
      el.className = 'seat';
      el.dataset.pid = pid;
      el.innerHTML = '<div class="pilebox"><div class="pile"></div></div><span class="avslot"></span><span class="sname"></span>';
    }
    if (box.children[i] !== el) box.insertBefore(el, box.children[i] || null);
    have.delete(pid);
    const n = g.piles[pid] || 0;
    const pile = el.querySelector('.pile');
    pile.style.height = (n ? Math.min(36, 3 + 33 * Math.sqrt(n / g.deckSize)) : 0) + 'px';
    pile.classList.toggle('empty', n === 0);
    const av = H.avatar(pid, 34);
    el.classList.toggle('won', g.phase === 'result' && g.result?.winner === pid);
    const slot = el.querySelector('.avslot');
    if (slot.dataset.html !== av) { slot.innerHTML = av; slot.dataset.html = av; }
    const p = H.player(pid);
    const nm = (p ? p.name : '') + (pid === st.you ? ' (you)' : '');
    if (el.querySelector('.sname').textContent !== nm) el.querySelector('.sname').textContent = nm;
    el.classList.toggle('locked', g.phase === 'card' && g.locked.includes(pid));
    el.classList.toggle('duel', !!g.sudden && g.sudden.includes(pid));
    el.classList.toggle('benched', !!g.sudden && !g.sudden.includes(pid));
  });
  for (const el of have.values()) el.remove();
}

function updateCard(st, g, t) {
  const wrap = document.getElementById('feCardWrap');
  if (!wrap) return;
  const key = g.phase + ':' + g.seq + ':' + (g.card ? 'f' : 'b');
  if (L.cardKey === key) return;
  if (L.cardKey && g.phase === 'card') foley.play('deal');
  L.cardKey = key;
  if (g.card) {
    wrap.innerHTML = faceHTML(t, g.card.shows, g.phase === 'result');
  } else if (g.phase === 'ready' && g.seq > 0 && !still()) {
    // Between cards: a ring fills up, so everyone can see exactly when the next card lands.
    wrap.innerHTML = `<div class="fe-card back" id="feCard"><svg class="fe-ring" viewBox="0 0 100 100" aria-hidden="true">
      <circle class="bg" cx="50" cy="50" r="${RING_R}"/><circle class="fg" id="feRing" cx="50" cy="50" r="${RING_R}"/></svg><span class="sigil small">✦</span></div>`;
    const ring = document.getElementById('feRing');
    const total = Math.max(1, g.revealAt - g.readyAt);
    const left = Math.max(0, Math.min(total, g.revealAt - H.now()));
    ring.style.strokeDasharray = RING_C;
    ring.animate([{ strokeDashoffset: RING_C * left / total }, { strokeDashoffset: 0 }], { duration: left, easing: 'linear', fill: 'forwards' });
  } else {
    wrap.innerHTML = `<div class="fe-card back wait" id="feCard"><span class="sigil" id="feSigil">✦</span></div>`;
  }
  surface?.table?.measure();
}
const RING_R = 34, RING_C = 2 * Math.PI * RING_R;

function canPick(st, g) {
  return g.phase === 'card' && !g.locked.includes(st.you) && !(g.sudden && !g.sudden.includes(st.you)) && L.pickedSeq !== g.seq && L.pending !== g.seq;
}
function updateItems(st, g) {
  const live = canPick(st, g);
  const lockedOut = g.phase === 'card' && (g.locked.includes(st.you) || (g.sudden && !g.sudden.includes(st.you)));
  document.querySelectorAll('#main .fe-item').forEach(b => {
    const i = Number(b.dataset.k);
    b.classList.toggle('live', live);
    b.classList.toggle('idle', !live && !lockedOut);
    b.classList.toggle('off', lockedOut && !(L.wrong && L.wrong.seq === g.seq && L.wrong.item === i));
    b.classList.toggle('wrong', !!(L.wrong && L.wrong.seq === g.seq && L.wrong.item === i && g.phase === 'card'));
    b.classList.toggle('answer', g.phase === 'result' && g.result && g.result.answer === i);
    b.setAttribute('aria-disabled', String(!live));
  });
  surface?.table?.refresh();
}

const seconds = (ms, precision = 2) => (ms / 1000).toFixed(precision) + 's';

function showClock(ms, countdown) {
  const clock = surface?.clock;
  if (!clock) return;
  clock.hidden = !Number.isFinite(ms);
  if (clock.hidden) return;
  const tenths = Math.max(0, countdown ? Math.ceil(ms / 100) : Math.floor(ms / 100));
  const text = (tenths / 10).toFixed(1) + 's';
  if (surface.digits.textContent !== text) surface.digits.textContent = text;
  clock.classList.toggle('urgent', countdown && tenths <= 30);
}

function liveClock(g) {
  const now = H.now();
  showClock(g.phase === 'card' && g.cardEndsAt != null ? g.cardEndsAt - now : null, true);
  if (g.phase === 'ready' || g.phase === 'sudden') {
    const left = Math.ceil((g.revealAt - now) / 1000);
    H.setText('feSigil', left > 0 ? String(left) : '✦');
  }
}

function showTiming(html) {
  const timing = surface?.timing;
  if (!timing) return;
  timing.hidden = !html;
  if (timing.innerHTML !== html) timing.innerHTML = html;
}

// Results persist for the next clue. Only the winner's time is public.
// A late acknowledgement can arrive before the next server snapshot.
function roundTiming(st, g, previous) {
  const last = g.lastRound;
  if (!last) return '';
  const mine = last.mine || (L.lateTime?.seq === last.seq ? L.lateTime : null);
  const won = last.winner === st.you;
  // A close finish can otherwise round two distinct reactions to the same time.
  const precision = mine?.near ? 3 : 2;
  const rows = [];
  if (previous) rows.push('<span class="fe-last">Last</span>');
  if (last.winner) {
    const name = won ? 'You' : previous ? esc(H.nameOf(last.winner)) : 'Winner';
    rows.push(`<span class="fe-split winner"><span class="fe-who" title="${name}">${name}</span><b>${seconds(last.ms, precision)}</b></span>`);
  }
  if (!won && mine) {
    rows.push(`<span class="fe-split ${mine.correct ? 'good' : 'bad'}">${mine.correct ? 'You' : 'Wrong'} <b>${seconds(mine.ms, precision)}</b></span>`);
    if (mine.correct && last.winner) {
      const diff = mine.ms - last.ms;
      const gap = diff < 1000 ? diff + ' ms' : seconds(diff);
      rows.push(`<span class="fe-gap${mine.near ? ' nearmiss' : ''}">${mine.near ? 'Near miss ' : ''}+${gap}</span>`);
    }
  }
  return last.winner || mine ? rows.join('') : '';
}

function updateMsg(st, g, t) {
  const el = document.getElementById('feMsg');
  if (!el) return;
  const names = pids => pids.map(pid => esc(pid === st.you ? 'You' : H.nameOf(pid)));
  let html = '', timing = roundTiming(st, g, g.phase !== 'result');
  if (g.phase === 'sudden') {
    html = '<span class="gold">Sudden death!</span>';
    const tied = names(g.sudden).join(' vs ');
    timing = `<span class="fe-explain">${tied.length > 25 ? g.sudden.length + ' tied players' : tied} · First correct pick wins</span>`;
  } else if (g.phase === 'ready') {
    if (g.seq === 0) {
      html = 'Get ready';
      timing = 'Match the color, or find what’s missing.';
    } else {
      html = g.pot > 0 ? '<span class="gold">Next card · Carryover</span>' : 'Next card…';
    }
  } else if (g.phase === 'card') {
    if (g.sudden && !g.sudden.includes(st.you)) {
      html = 'Sudden death';
      timing = '<span class="fe-explain">Only tied players can pick</span>';
    } else if (g.locked.includes(st.you)) {
      html = '<span class="bad">Wrong pick</span>';
      timing = `${g.wrongMs == null ? '' : '<b>' + seconds(g.wrongMs) + '</b>'} Try again next card`;
    } else {
      html = g.pot > 1 ? `<span class="gold">Grab ${g.pot} cards!</span>` : 'Grab it!';
    }
  } else if (g.phase === 'result' && g.result) {
    const r = g.result;
    const ans = esc(t.items[r.answer]?.name || '');
    if (r.winner) {
      const who = r.winner === st.you ? 'You' : esc(H.nameOf(r.winner));
      const extra = r.cards > 1 ? `<span aria-label="${r.cards} cards">×${r.cards}</span>` : '';
      html = `<span class="fe-award${r.winner === st.you ? ' good' : ''}"><span class="fe-who">${who}</span><span class="fe-grabbed">grabbed the</span><span class="fe-answer">${ans}!</span>${extra}</span>`;
    } else {
      html = `${r.why === 'time' ? 'Time’s up' : 'No winner'} · ${ans}`;
      timing += r.lost ? '<span>Last card discarded</span>' : '<span>Card carries over</span>';
    }
  }
  if (el.innerHTML !== html) el.innerHTML = html;
  showTiming(timing);
  liveClock(g);
}

/* ---------- effects ---------- */
function seatOf(pid) { return document.querySelector(`.seat[data-pid="${CSS.escape(pid)}"]`); }
function fx(e, g) {
  if (e.type === 'win') {
    foley.play('seat');
    if (still()) return;
    const card = document.getElementById('feCard');
    const seat = seatOf(e.pid);
    if (!card || !seat) return;
    const from = card.getBoundingClientRect();
    const to = seat.querySelector('.pile').getBoundingClientRect();
    // Keep the winning clues readable. A small card back leaves their top
    // edge and lands at the receiving player's pile.
    if (to.left < 0 || to.right > window.innerWidth) return;
    const fly = document.createElement('div');
    fly.setAttribute('aria-hidden', 'true');
    fly.className = 'fe-fly fe-card back';
    const x = from.left + from.width / 2, y = from.top + 22;
    fly.style.left = x + 'px';
    fly.style.top = y + 'px';
    H.overlay(fly);
    const dx = to.left + to.width / 2 - x, dy = to.top + to.height / 2 - y;
    const anim = fly.animate([
      { transform: 'scale(.55)', opacity: 0 },
      { transform: `translate(${dx * .4}px,${dy * .5 - 19}px) rotate(7deg)`, opacity: 1, offset: .43 },
      { transform: `translate(${dx}px,${dy}px) scale(${to.width / 76},.12)`, opacity: .5 }
    ], { duration: 470, easing: 'cubic-bezier(.3,.1,.3,1)', fill: 'forwards' });
    anim.onfinish = () => { fly.remove(); seat.classList.remove('gain'); void seat.offsetWidth; seat.classList.add('gain'); };
    H.later(() => fly.remove(), 2000);
  } else if (e.type === 'burn') {
    const st = H.st;
    const seat = seatOf(e.pid);
    if (e.pid === st?.you) foley.play('miss');
    if (seat && !still()) {
      seat.classList.remove('shake'); void seat.offsetWidth; seat.classList.add('shake');
      const r = seat.querySelector('.pile').getBoundingClientRect();
      for (let i = 0; i < e.n; i++) {
        const b = document.createElement('div');
        b.className = 'fe-burn';
        b.style.left = (r.left + r.width / 2) + 'px';
        b.style.top = (r.top + i * 4) + 'px';
        b.style.setProperty('--dx', (i ? 16 : -14) + 'px');
        b.style.setProperty('--rot', (i ? 35 : -30) + 'deg');
        b.style.animationDelay = (i * 120) + 'ms';
        H.overlay(b);
        H.later(() => b.remove(), 1400);
      }
      const m = document.createElement('div');
      m.className = 'fe-ember';
      m.textContent = e.n ? '🔥' : '✕';
      m.style.left = (r.left + r.width / 2) + 'px';
      m.style.top = (r.top - 24) + 'px';
      H.overlay(m);
      H.later(() => m.remove(), 1200);
    }
    if (st && e.pid === st.you) { L.wrong = { seq: g.seq, item: e.item }; updateItems(st, g); }
  }
}

/* ---------- final scores ---------- */
/* Reaction-time leaderboard: every correct click counts, including ones just behind the winner. */
function reactionBoard(g, st) {
  const r = (g.reactions || []).filter(x => H.player(x.pid));
  if (!r.length) return '';
  const s = ms => (ms / 1000).toFixed(2) + 's';
  return `<div class="fe-react"><div class="eyebrow muted">Reaction times</div>
    <div class="fe-recap">Your near misses <strong>${g.nearMisses || 0}</strong></div>
    ${g.lastRound?.winner ? `<div class="fe-timing">${roundTiming(st,g,true)}</div>` : ''}
    <table><thead><tr><th></th><th>Player</th><th>Fastest</th><th>Average</th><th>Correct</th></tr></thead><tbody>
    ${r.map((x, i) => `<tr${x.pid === st.you ? ' class="me"' : ''}><td class="pl">${i === 0 ? '⚡' : i + 1}</td><td>${esc(H.nameOf(x.pid))}${x.pid === st.you ? ' <small>(you)</small>' : ''}</td><td class="t">${s(x.best)}</td><td>${s(x.avg)}</td><td>${x.n}</td></tr>`).join('')}
    </tbody></table></div>`;
}

function renderFinal(main, st, g) {
  unmount();
  H.S.built = 'fe-final:' + st.code;
  L.cardKey = '';
  const ids = Object.keys(g.piles).filter(pid => H.player(pid));
  ids.sort((a, b) => (b === g.winner) - (a === g.winner) || (g.piles[b] || 0) - (g.piles[a] || 0));
  const top = g.winner;
  const headline = top ? `${esc(top === st.you ? 'You win' : H.nameOf(top) + ' wins')}!` : 'Nobody won this time';
  let place = 0, prev = null;
  const rows = ids.map((pid, i) => {
    const n = g.piles[pid] || 0;
    if (pid === top) { place = 1; prev = null; }
    else if (n !== prev) { place = i + 1; prev = n; }
    const sub = g.sudden && g.sudden.includes(pid) ? (pid === top ? ' <small>won sudden death</small>' : ' <small>lost sudden death</small>') : '';
    return `<li><span class="place">${place}</span>${H.avatar(pid, 40)}<span class="rname">${esc(H.nameOf(pid))}${pid === st.you ? ' <small>(you)</small>' : ''}${sub}</span>
      <span class="rcount"><span class="mini" style="height:${Math.max(3, Math.min(60, n * perCard(g.deckSize) * 0.8))}px"></span>${n}</span></li>`;
  }).join('');
  H.keepFocus(main, () => {
    main.innerHTML = `<section class="fe fe-final" aria-label="Final scores">
      <div class="fe-top"><div class="fe-title">The Fifth Element</div></div>
      <div><div class="eyebrow muted">Final piles · ${g.deckSize} cards · ${g.burned} burned</div><div class="fe-winner">${headline}</div></div>
      <ol class="fe-rank">${rows}</ol>
      ${reactionBoard(g, st)}
      <div class="fe-actions">${H.isHost()
        ? '<button type="button" class="btn primary big" data-act="again">Play again</button><button type="button" class="btn" data-act="toRoomNow">Back to the room</button>'
        : `<span class="muted">Waiting for ${esc(H.nameOf(st.hostPid))} to pick what’s next.</span>`}</div>
    </section>`;
  });
}

/* ---------- solo practice ----------
   Runs entirely in this browser: same cards and rules, 20 cards, then your accuracy and speed. */
const PRACTICE_CARDS = 20;
function practiceDeck() {
  const cards = [];
  for (let i = 0; i < 5; i++) for (let j = 0; j < 5; j++) {
    if (j === i) continue;
    for (let c = 0; c < 5; c++) if (c !== i && c !== j) cards.push({ shows: [{ item: i, color: i }, { item: j, color: c }], answer: i });
  }
  for (let i = 0; i < 5; i++) for (let j = i + 1; j < 5; j++) {
    const others = [0, 1, 2, 3, 4].filter(k => k !== i && k !== j);
    for (const ci of others) for (const cj of others) if (ci !== cj) cards.push({ shows: [{ item: i, color: ci }, { item: j, color: cj }], answer: others.find(k => k !== ci && k !== cj) });
  }
  for (let i = cards.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [cards[i], cards[j]] = [cards[j], cards[i]]; }
  return cards.slice(0, PRACTICE_CARDS).map(c => ({ answer: c.answer, shows: (Math.random() < 0.5 ? c.shows : c.shows.slice().reverse()).map(s => Object.assign({ rot: Math.round(Math.random() * 56 - 28), size: 86 + Math.round(Math.random() * 26) }, s)) }));
}
const P = { on: false };
function openPractice() {
  const st = H.st;
  const t = theme((st && st.settings && st.settings.fifth && st.settings.fifth.theme) || undefined);
  if (!t.items || t.items.length !== 5) return;
  closePractice();
  Object.assign(P, { on: true, t, deck: practiceDeck(), i: -1, right: 0, times: [], shownAt: 0, locked: true, timer: null, clock: null, last: null });
  const d = document.createElement('dialog');
  d.id = 'fePractice';
  d.className = 'fe-practice';
  d.setAttribute('aria-label', 'The Fifth Element practice');
  d.innerHTML = `<section class="fe fe-play">
    <div class="fe-top"><div class="fe-title">Practice<small>${esc(t.name)}</small></div>
      <span class="fe-left" id="prCount"></span>${toolbar()}
      <button type="button" class="linkbtn" id="prClose" autofocus>Close</button>
    </div>
    ${boardHTML(t, true)}
  </section>`;
  H.overlay(d);
  d.addEventListener('cancel', e => { e.preventDefault(); closePractice(); });
  d.querySelector('#prClose').addEventListener('click', closePractice);
  d.showModal();
  mount(d.querySelector('.fe'), t);
  nextPractice();
}
function closePractice() {
  if (!P.on) return;
  H.cancel(P.timer);
  H.cancel(P.clock);
  P.on = false;
  unmount();
  const d = document.getElementById('fePractice');
  d?.close();
  d?.remove();
}
function practiceItems(live, picked = null, answer = null) {
  for (const b of document.querySelectorAll('#fePractice .fe-item')) {
    const i = Number(b.dataset.k);
    b.classList.toggle('idle', !live);
    b.classList.toggle('live', live);
    b.classList.toggle('wrong', picked === i && i !== answer);
    b.classList.toggle('answer', answer === i);
    b.setAttribute('aria-disabled', String(!live));
  }
  surface?.table?.measure();
  surface?.table?.refresh();
}
function practiceClock() {
  if (!P.on || P.locked) return;
  showClock(performance.now() - P.shownAt, false);
  P.clock = H.later(practiceClock, 100);
}
function nextPractice() {
  if (!P.on) return;
  P.i += 1;
  if (P.i >= P.deck.length) return practiceSummary();
  document.getElementById('prCount').textContent = `Card ${P.i + 1} of ${P.deck.length}`;
  document.getElementById('prCard').innerHTML = '<div class="fe-card back"><span class="sigil">✦</span></div>';
  document.getElementById('prMsg').textContent = P.i ? 'Next card…' : 'Get ready';
  showTiming(P.last || 'Match the color, or find what’s missing.');
  practiceItems(false);
  P.locked = true;
  P.timer = H.later(() => {
    if (!P.on) return;
    document.getElementById('prCard').innerHTML = faceHTML(P.t, P.deck[P.i].shows);
    document.getElementById('prMsg').innerHTML = 'Grab it!';
    showTiming(P.last || '');
    foley.play('deal');
    practiceItems(true);
    P.shownAt = performance.now();
    P.locked = false;
    practiceClock();
  }, P.i ? 900 + Math.random() * 700 : 1500);
}
function practicePick(i) {
  if (!P.on || P.locked) return;
  P.locked = true;
  const c = P.deck[P.i];
  const ms = performance.now() - P.shownAt;
  H.cancel(P.clock);
  showClock(null, false);
  P.last = `<span class="fe-last">Last</span><span class="${i === c.answer ? 'good' : 'bad'}">${i === c.answer ? 'Right' : 'Wrong'} · ${seconds(ms)}</span>`;
  practiceItems(false, i, c.answer);
  foley.play(i === c.answer ? 'seat' : 'miss');
  if (i === c.answer) {
    P.right += 1; P.times.push(ms);
    document.getElementById('prMsg').innerHTML = '<span class="good">Right!</span>';
    showTiming(`<b class="good">${seconds(ms)}</b>`);
  } else {
    document.getElementById('prMsg').innerHTML = `<span class="bad">${esc(P.t.items[c.answer].name)} · ${seconds(ms)}</span>`;
    showTiming(`<span class="fe-explain">${whyText(c)}</span>`);
  }
  P.timer = H.later(nextPractice, i === c.answer ? 700 : 2200);
}
/* Explain the answer after a mistake. */
function whyText(c) {
  const it = P.t.items;
  const own = c.shows.find(s => s.item === s.color);
  if (own) return esc(`The ${it[own.item].name.toLowerCase()} is in its own color.`);
  return esc(`Cross out the ${it[c.shows[0].item].name.toLowerCase()} and ${it[c.shows[1].item].name.toLowerCase()}, and the ${it[c.shows[0].color].colorName || 'colour'} and ${it[c.shows[1].color].colorName || 'colour'} items.`);
}
function practiceSummary() {
  const avg = P.times.length ? P.times.reduce((a, b) => a + b, 0) / P.times.length / 1000 : 0;
  const best = P.times.length ? Math.min(...P.times) / 1000 : 0;
  unmount();
  const d = document.getElementById('fePractice');
  d.querySelector('.fe-tools').remove();
  d.querySelector('#prCount').remove();
  d.querySelector('.fe-board').innerHTML = `<div class="fe-summary">
    <div id="prResult" role="status">
      <h2>${P.right === P.deck.length ? 'Perfect!' : 'Practice complete'}</h2>
      <strong>${P.right} of ${P.deck.length} right</strong>
      ${P.times.length ? `<div>Average ${avg.toFixed(2)}s · Best ${best.toFixed(2)}s</div>` : ''}
    </div>
    <button type="button" class="btn primary" id="prAgain" data-act="fe-practice" aria-describedby="prResult">Practice again</button>
  </div>`;
  d.querySelector('#prAgain').focus({ preventScroll: true });
}
H.on('fe-practice', () => { if (!H.st?.game) openPractice(); });

return {
  title: 'The Fifth Element',
  settings,
  render,
  fx,
  stop() {
    closePractice();
    unmount();
    foley.dispose();
  },
  tick(st) {
    const g = st.game;
    if (g && g.phase !== 'final' && !P.on && surface) liveClock(g);
  }
};
}
