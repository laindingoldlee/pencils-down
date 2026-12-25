/*
 * The party room: join with a name, see who's here, send emotes, and let the host pick a game.
 * Games played inside the room register themselves with Hub.registerGame (see
 * public/games/fifth-element/client.js). Pencils Down runs on its own page.
 */
window.Hub = (() => {
'use strict';

/* Every game the host can pick. A game marked ready:false shows as "coming soon". */
const GAME_LIST = [
  { id: 'pencils', name: 'Pencils Down', players: '2–12 players', ready: true,
    blurb: 'One letter, a handful of categories, one minute. Fill every box and shout stop.' },
  { id: 'fifth', name: 'The Fifth Element', players: '2+ players', ready: true,
    blurb: 'Five magic items, one card. Grab the right one before anyone else does.' },
  { id: 'dune', name: 'Dune: Imperium', players: '2–4 players', ready: true,
    blurb: 'Practice table · Roll for seats and leaders, send agents and fight for Arrakis. Choose Rise of Ix and Immortality independently.' },
  { id: 'splendor', name: 'Splendor', players: '2–4 players', ready: true,
    blurb: 'Build a collection of gems. Play the base game or mix in Cities, Trading Posts, Orient and Strongholds.' },
  { id: 'splendor3d', name: '3D Splendor', players: '2–4 players', ready: true,
    blurb: 'Take a seat in Lantern Bay. Look around, lean over the cards and talk with friends.' },
  { id: 't7', name: 'The Triple Seven', players: '2+ players', ready: true,
    blurb: 'Keep your face-down cards low. Swap, peek, lock and steal. Three 7s is a perfect zero.' },
  { id: 'cc', name: 'Countercurrent: The Pelagos Protocol', players: '3–4 players', ready: true,
    blurb: 'Two compound samples are sealed away. Scan, trade and steal from rival teams, then claim the formula first.' },
  { id: 'tide', name: 'The Turning Tide', players: '2–4 players', ready: true,
    blurb: 'Scout hidden waters, board rival ships and claim the most of the 4×4 chart. Tide beats Powder beats Gale beats Stone.' },
  { id: 'ss', name: 'Signal Salvage', players: '2–8 players', ready: true,
    blurb: 'Scan a derelict station for salvage. Push your luck: the same signal twice and your run collapses.' },
  { id: 'sl', name: 'Starlight Signal', players: '2–6 players', ready: true,
    blurb: 'Flip star cards and race to the bell when one colour shows exactly five stars. A comet makes it four.' },
  { id: 'spell', name: 'Spellbound Mayhem 咒語大亂鬥', players: '2+ players', ready: true,
    blurb: '看得到別人的符石，卻看不到自己的。猜對就施放咒語，先到目標分數獲勝。' },
  { id: 'bw11', name: 'Black, White & Eleven', players: '2+ players', ready: true,
    blurb: 'Guess the hidden numbers in everyone’s tiles. Lie, call bluffs, and feed the Liar’s Pot.' },
  { id: 'ember', name: 'The Ember Crown', players: '3–4 players', ready: true,
    blurb: 'Every rival hides a hand of relics. Scout, spy and steal, then name their whole hand to knock them out.' }
];

/* A line icon and an accent hue for each game, so the cards are easy to tell apart. */
const svg = (d, extra) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"${extra || ''}>${d}</svg>`;
const ICON = {
  pencils: '<path d="M4 20l4.2-1L19.5 7.7a2.1 2.1 0 0 0-3-3L5.2 15.8z"/><path d="M14.5 6.5l3 3"/>',
  fifth: '<path d="M6.5 3.5h11L21 9l-9 11.5L3 9z"/><path d="M3 9h18M9.5 3.5 12 9l2.5-5.5M12 9v11.5"/>',
  splendor3d: '<path d="M12 2 22 7v10l-10 5-10-5V7zM2 7l10 5 10-5M12 12v10M7 4.5l10 5"/>',
  dune: '<circle cx="15" cy="8" r="4"/><path d="M2 18Q9 7 22 18M2 21Q12 12 22 20M2 14l4-4 2 2"/>',
  splendor: '<ellipse cx="12" cy="16" rx="9" ry="4"/><path d="M3 16v2c0 2 4 4 9 4s9-2 9-4v-2M5 7l4-5h6l4 5-7 7zM5 7h14M9 2l3 5 3-5M12 7v7"/>',
  t7: '<rect x="3.5" y="6" width="12" height="15" rx="2"/><path d="M8.5 3h10a2 2 0 0 1 2 2v12"/><path d="M7 10.5h5l-3 6.5"/>',
  cc: '<path d="M9 3h6M10 3v6.2L4.8 18a2 2 0 0 0 1.7 3h11a2 2 0 0 0 1.7-3L14 9.2V3"/><path d="M7.4 15h9.2"/>',
  tide: '<path d="M2 9c2.5 0 2.5-2 5-2s2.5 2 5 2 2.5-2 5-2 2.5 2 5 2M2 15c2.5 0 2.5-2 5-2s2.5 2 5 2 2.5-2 5-2 2.5 2 5 2M2 20.5c2.5 0 2.5-2 5-2s2.5 2 5 2 2.5-2 5-2 2.5 2 5 2"/>',
  ss: '<circle cx="12" cy="12" r="2"/><path d="M8.5 8.5a5 5 0 0 0 0 7M15.5 8.5a5 5 0 0 1 0 7M5.6 5.6a9 9 0 0 0 0 12.8M18.4 5.6a9 9 0 0 1 0 12.8"/>',
  sl: '<path d="M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1-4.4-4.3 6.1-.9z"/>',
  spell: '<path d="M4 20 15 9M13 7l4 4"/><path d="M18 2.5v3.5M16.25 4.25h3.5M20.5 10v2.5M19.25 11.25h2.5M8.5 3.5v2.5M7.25 4.75h2.5"/>',
  bw11: '<rect x="4" y="3" width="16" height="18" rx="2.5"/><path d="M8.5 9.5 10 8v8.5M14 9.5 15.5 8v8.5"/>',
  ember: '<path d="M3 8.5l4.5 4L12 5l4.5 7.5 4.5-4-2 11H5z"/><path d="M5.5 16.5h13"/>'
};
const HUE = { splendor3d: 181, dune: 28, splendor: 32, pencils: 42, fifth: 275, t7: 352, cc: 172, tide: 205, ss: 140, sl: 48, spell: 318, bw11: 232, ember: 18 };
const UI = {
  users: '<path d="M16 20v-1a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v1"/><circle cx="9" cy="7.5" r="3.5"/><path d="M22 20v-1a4 4 0 0 0-3-3.9M16 4.1a3.5 3.5 0 0 1 0 6.8"/>',
  bot: '<rect x="4.5" y="8" width="15" height="11" rx="3"/><path d="M12 4.5V8M9.5 13v1M14.5 13v1M2.5 13v2M21.5 13v2"/><circle cx="12" cy="3.5" r="1"/>',
  bolt: '<path d="M13 2 4 14h7l-1 8 9-12h-7z"/>',
  copy: '<rect x="9" y="9" width="11" height="11" rx="2"/><path d="M5 15V6a2 2 0 0 1 2-2h8"/>',
  pen: ICON.pencils,
  check: '<path d="m5 12.5 4.5 4.5L19 7.5"/>',
  arrow: '<path d="M5 12h14M13 6l6 6-6 6"/>'
};
const ui = (k, size) => svg(UI[k], ` class="ic" width="${size || 18}" height="${size || 18}"`);
/* Phones show the games as slim rows: on the home page tap a row to read about the game,
   in the room only the selected game shows its description. */
const compactGames = matchMedia('(max-width: 620px)');
function gameCard(g, room) {
  const style = `style="--gh:${HUE[g.id] == null ? 260 : HUE[g.id]}"`;
  const head = tag => `<span class="gico" aria-hidden="true">${svg(ICON[g.id] || ICON.sl)}</span>
      <span class="gtext"><${tag} class="gtitle">${esc(g.name)}</${tag}><span class="tag">${g.ready ? ui('users', 14) + esc(g.players) : 'Coming soon'}</span></span>`;
  const blurb = `<p>${esc(g.blurb)}</p>`;
  if (!room) {
    return `<details class="gcard${g.ready ? '' : ' soon'}" ${style}${compactGames.matches ? '' : ' open'}>
      <summary class="ghead">${head('h3')}<svg class="chev" viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg></summary>${blurb}</details>`;
  }
  return `<button type="button" class="gcard" ${style} data-act="select" data-k="${g.id}" aria-pressed="${room.selected === g.id}" ${g.ready && isHost() ? '' : 'disabled'}><span class="ghead">${head('span')}</span>${blurb}</button>`;
}
// On a wide screen every home-page card stays open; going narrow folds them up again.
document.addEventListener('toggle', e => {
  if (e.target.matches && e.target.matches('details.gcard') && !e.target.open && !compactGames.matches) e.target.open = true;
}, true);
compactGames.addEventListener('change', () => {
  document.querySelectorAll('details.gcard').forEach(d => { d.open = !compactGames.matches; });
});

/* ---------- helpers ---------- */
const $ = id => document.getElementById(id);
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const store = {
  get(k) { try { return localStorage.getItem(k); } catch (e) { return null; } },
  set(k, v) { try { localStorage.setItem(k, v); } catch (e) {} }
};
function rid(n) {
  const a = 'abcdefghijkmnpqrstuvwxyz23456789';
  const r = new Uint8Array(n);
  crypto.getRandomValues(r);
  let s = ''; for (const x of r) s += a[x % a.length]; return s;
}
// Same identity as the Pencils Down page, so moving between them keeps your place.
let PID = store.get('pd.pid'), SECRET = store.get('pd.secret');
if (!/^[a-z0-9]{8,32}$/.test(PID || '')) { PID = rid(14); store.set('pd.pid', PID); }
if (!/^[a-z0-9]{8,32}$/.test(SECRET || '')) { SECRET = rid(24); store.set('pd.secret', SECRET); }
function codeFromUrl() {
  const m = location.pathname.match(/^\/([A-Za-z]{4})\/?$/);
  return m ? m[1].toUpperCase() : '';
}

const games = {};
const S = {
  st: null, offset: 0, connected: false, everConnected: false,
  code: codeFromUrl(), name: store.get('pd.name') || '',
  joined: false, joining: false, homeError: '', built: '', arm: null,
  catalog: { emotes: [], fifth: { themes: [], deckSizes: [] } }, emoteAt: 0
};
const now = () => Date.now() + S.offset;
const isHost = () => !!(S.st && S.st.hostPid === S.st.you);
const player = pid => S.st && S.st.players.find(p => p.pid === pid);
const nameOf = pid => (player(pid) || {}).name || 'Someone';
const armed = (act, id) => S.arm && S.arm.act === act && S.arm.id === (id || '') && Date.now() - S.arm.at < 3500;
function arm(act, id) { S.arm = { act, id: id || '', at: Date.now() }; render(); }

/* A player's round avatar. data-avatar marks where their emotes float up from. */
const HUES = [262, 8, 175, 38, 318, 125, 210, 345, 62, 290, 150, 22];
function hueOf(pid) {
  // A colour the player picked comes first.
  const pl = S.st && S.st.players.find(p => p.pid === pid);
  if (pl && Number.isInteger(pl.color)) return HUES[pl.color % HUES.length];
  // Otherwise colors go round in the order people joined, so neighbours never look alike.
  const i = S.st ? S.st.players.findIndex(p => p.pid === pid) : -1;
  if (i >= 0) return HUES[i % HUES.length];
  let h = 0; for (const ch of String(pid)) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return HUES[h % HUES.length];
}
function avatar(pid, size) {
  const p = player(pid);
  const nm = p ? p.name : '?';
  const initial = (Array.from(nm.trim())[0] || '?').toUpperCase();
  const crown = S.st && S.st.hostPid === pid ? '<span class="crown" title="Host"><svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d="M3 8.5l4.5 4L12 5l4.5 7.5 4.5-4-2 11H5z" fill="#FFD84A" stroke="#8A6500" stroke-width="1.4" stroke-linejoin="round"/></svg></span>' : '';
  return `<span class="av${p && !p.connected ? ' off' : ''}" data-avatar="${esc(pid)}" style="--hue:${hueOf(pid)};${size ? `--s:${size}px` : ''}" aria-hidden="true">${esc(initial)}${crown}</span>`;
}

/* ---------- connection ---------- */
const socket = io();
socket.on('connect', () => {
  S.connected = true; S.everConnected = true;
  if (S.code && S.name && (S.joined || !S.st)) join(S.code, S.name, true);
  render();
});
socket.on('disconnect', () => { S.connected = false; render(); });
socket.on('state', st => {
  S.offset = st.serverNow - Date.now();
  S.st = st;
  S.joined = true;
  render();
});
socket.on('goto', p => { if (p && typeof p.url === 'string' && p.url.startsWith('/')) location.href = p.url; });
socket.on('emote', p => Shared.emotes.play(p.pid, p.id));
socket.on('fx', fx => {
  const st = S.st;
  if (st && st.game && games[st.game.id] && games[st.game.id].fx) games[st.game.id].fx(fx, st.game, api);
});
socket.on('kicked', () => {
  S.st = null; S.joined = false; S.code = ''; S.built = '';
  S.homeError = 'The host removed you from that room.';
  history.replaceState(null, '', '/');
  render();
});

function emit(event, payload) {
  return new Promise(resolve => {
    if (!S.connected) { toast('Not connected. Hang on, reconnecting…'); return resolve({ ok: false }); }
    socket.timeout(8000).emit(event, payload || {}, (err, res) => resolve(err ? { ok: false, error: 'The server didn’t answer. Try again.' } : (res || { ok: false })));
  });
}
function joined(code) {
  S.code = code; S.homeError = '';
  if (location.pathname !== '/' + code) history.replaceState(null, '', '/' + code);
}
async function join(code, name, quiet) {
  S.joining = true;
  let res = await emit('join', { code, name, pid: PID, secret: SECRET, color: myColor() });
  // The server restarted and forgot the room: bring it back with the same code.
  if (!res.ok && res.gone && S.st && S.st.code === code) {
    const st = S.st;
    res = await emit('restore', { code, name, pid: PID, secret: SECRET, hostPid: st.hostPid, hostName: nameOf(st.hostPid), selected: st.selected, settings: st.settings });
    if (res.ok && st.game) toast('The server restarted, so that game ended. You’re back in the room.');
  }
  S.joining = false;
  if (res.ok) joined(res.code);
  else {
    S.joined = false; S.st = null; S.built = '';
    if (res.gone) { S.code = ''; history.replaceState(null, '', '/'); }
    S.homeError = res.error || (quiet ? '' : 'Couldn’t join that room.');
  }
  render();
}
async function create(name) {
  S.joining = true; render();
  const res = await emit('create', { name, pid: PID, secret: SECRET, color: myColor(), prefs: savedPrefs() });
  S.joining = false;
  if (res.ok) joined(res.code);
  else S.homeError = res.error || 'Couldn’t start a room.';
  render();
}

/* ---------- emotes (shared.js draws the bar and the floating emotes) ---------- */
Shared.emotes.init(id => emit('emote', { id }));

/* ---------- rendering ---------- */
let toastTimer = null;
function toast(msg) {
  const el = $('toast');
  el.textContent = msg; el.hidden = false;
  clearTimeout(toastTimer); toastTimer = setTimeout(() => { el.hidden = true; }, 3800);
}
function setText(id, v) { const el = $(id); if (el && el.textContent !== v) el.textContent = v; }
function keepFocus(container, fn) {
  const a = document.activeElement;
  let sel = null;
  if (a && container.contains(a) && a.dataset && a.dataset.act) {
    sel = '[data-act="' + a.dataset.act + '"]' + (a.dataset.k ? '[data-k="' + CSS.escape(a.dataset.k) + '"]' : '');
  }
  fn();
  if (sel) { const b = container.querySelector(sel); if (b) b.focus({ preventScroll: true }); }
}

function render() {
  renderNotice();
  Shared.emotes.show(!!S.st);
  Shared.keepAwake(!!(S.st && S.st.game)); // keep the phone screen on during a game
  noticeMyMove();
  rememberSettings();
  const st = S.st;
  const main = $('main');
  if (st?.game?.id!=='splendor'||st.selected!=='splendor3d') window.LanternTable?.stop();
  $('roomchip').innerHTML = st ? `Room <b>${esc(st.code)}</b>` : '';
  if (!st) return renderHome(main);
  if (st.game && games[st.game.id]) {
    document.title = (st.selected==='splendor3d'?'3D Splendor':games[st.game.id].title) + ' · Game Night';
    games[st.game.id].render(main, st, api);
    return fitGame();
  }
  document.title = 'Game Night';
  renderRoom(main, st);
  fitGame();
}

/* On a computer, a game fills exactly the window: no scrolling and no zooming needed.
   The game's own layout stretches to the height it's given; if it still doesn't fit
   (a big group, a small window), the whole game is shrunk just enough to fit. */
const fitsScreen = () => window.innerWidth >= 900 && window.innerHeight >= 480 && matchMedia('(hover: hover) and (pointer: fine)').matches;
function fitGame() {
  const sec = $('main').querySelector(':scope > section.fe, :scope > section.bw, :scope > section.sp, :scope > section.t7, :scope > section.ec, :scope > section.cc, :scope > section.tt, :scope > section.ss, :scope > section.sl');
  const on = !!sec && fitsScreen();
  document.body.classList.toggle('fitmode', on);
  if (!sec) return;
  sec.style.zoom = '';
  if (!on) { sec.classList.remove('fitted'); sec.style.height = ''; sec.style.removeProperty('--fit-h'); return; }
  const bar = $('emotebar');
  const barH = bar.hidden ? 0 : bar.offsetHeight;
  const top = sec.getBoundingClientRect().top + window.scrollY;
  const avail = Math.max(400, window.innerHeight - top - barH - 10);
  const setH = h => { sec.style.height = h + 'px'; sec.style.setProperty('--fit-h', h + 'px'); };
  sec.classList.add('fitted');
  setH(avail);
  const need = sec.scrollHeight;
  if (need > avail + 2) {
    const z = Math.max(0.55, avail / need);
    sec.style.zoom = z;
    setH(Math.floor(avail / z));
  }
}
/* The room's sticky start bar sits just above the emote bar, whatever height that is. */
if (window.ResizeObserver) new ResizeObserver(() => {
  const bar = $('emotebar');
  document.documentElement.style.setProperty('--emote-h', (bar.hidden ? 0 : bar.offsetHeight) + 'px');
}).observe($('emotebar'));
let fitT = null;
window.addEventListener('resize', () => { clearTimeout(fitT); fitT = setTimeout(fitGame, 120); });
function renderNotice() {
  const el = $('notice');
  let html = '';
  if (!S.connected) html = S.everConnected
    ? '<strong>Reconnecting…</strong> This usually takes a few seconds.'
    : '<strong>Connecting to the server…</strong> If nobody has played for a while, the server takes about a minute to wake up.';
  el.innerHTML = html; el.hidden = !html;
}

/* home */
function renderHome(main) {
  const key = 'home:' + S.code;
  if (S.built !== key) {
    S.built = key;
    main.innerHTML = `
    <section class="hero">
      <div class="herocopy">
        <p class="kicker">Live party games in your browser</p>
        <h1>Gather the group. <span>Pick a game.</span> Play.</h1>
        <p class="lede">Start a room, send your friends the link, and play together on any phone or laptop. No accounts, just a name.</p>
        <ul class="perks">
          <li>${ui('check', 16)}No sign-ups</li>
          <li>${ui('check', 16)}${GAME_LIST.filter(g => g.ready).length} games</li>
          <li>${ui('check', 16)}Practice bots</li>
        </ul>
      </div>
      <div class="entry">
        <form id="nameForm" class="field">
          <label for="homeName">Your name</label>
          <input id="homeName" maxlength="20" autocomplete="nickname" enterkeyhint="go" placeholder="e.g. Mei" value="${esc(S.name)}" aria-describedby="homeError">
        </form>
        ${S.code ? `
          <button type="submit" form="nameForm" class="btn primary big block" id="goBtn">Join room <b class="codefont">${esc(S.code)}</b>${ui('arrow')}</button>
          <button type="button" class="linkbtn center" data-act="forget-code">Start a different room instead</button>` : `
          <button type="submit" form="nameForm" class="btn primary big block" id="goBtn">Start a new room${ui('arrow')}</button>
          <div class="divider"><span>or join a friend’s room</span></div>
          <form id="codeForm" class="coderow">
            <input id="homeCode" maxlength="4" placeholder="CODE" autocomplete="off" autocapitalize="characters" spellcheck="false" aria-label="Four-letter room code" enterkeyhint="go">
            <button type="submit" class="btn big">Join</button>
          </form>`}
        <p class="formerror" id="homeError" role="alert"></p>
      </div>
    </section>
    <section class="section">
      <header class="sechead"><h2>The games</h2><p class="muted">Start a room, then the host picks one.</p></header>
      <div class="games">${GAME_LIST.map(g => gameCard(g)).join('')}</div>
    </section>
    <section class="section">
      <header class="sechead"><h2>How it works</h2></header>
      <ol class="steps">
        <li><b>Start a room</b><span>One person starts it and shares the link or QR code. Everyone else types a name. No accounts.</span></li>
        <li><b>React</b><span>Tap the emotes at the bottom of the screen. They float up above your avatar for everyone.</span></li>
        <li><b>Pick and play</b><span>The host picks a game, sets the house rules and starts it for the whole room.</span></li>
        <li><b>Go again</b><span>When a game ends, play again or head back to the room and pick another one.</span></li>
      </ol>
    </section>`;
  }
  setText('homeError', S.homeError);
  const btn = $('goBtn');
  if (btn) btn.disabled = S.joining || !S.connected;
}

/* "Your turn" while you're in another tab or app: a chime and a flashing tab title. */
function noticeMyMove() {
  const st = S.st;
  let msg = '';
  if (st && st.game) {
    const g = games[st.game.id];
    msg = (g && g.myMove && g.myMove(st)) || '';
    if (!S.hadGame) msg = msg || 'Game starting';
  }
  S.hadGame = !!(st && st.game);
  if (msg && msg !== S.lastMove) Shared.attention(msg);
  S.lastMove = msg;
}

/* ---------- fastest reactions tonight, one list per speed game ---------- */
const REACTION_WHAT = { fifth: 'each player’s best correct click', sl: 'each player’s best correct bell ring' };
function reactionBoard(st) {
  const groups = (st.reactions || []).filter(x => x.list && x.list.length);
  if (!groups.length) return '';
  const list = r => `<ol class="tally">${r.map((x, i) => `<li><span class="place">${i + 1}</span>${player(x.pid) ? avatar(x.pid, 30) : '<span></span>'}<span class="nm">${esc((player(x.pid) || {}).name || x.name)}</span><span class="wins">${(x.best / 1000).toFixed(2)}s</span></li>`).join('')}</ol>`;
  if (groups.length === 1) {
    const g = groups[0];
    return `<section class="panel">
    <header class="panel-head"><h2 class="withic">${ui('bolt', 20)}Fastest reactions tonight</h2><span class="muted">${esc(g.name)} · ${esc(REACTION_WHAT[g.game] || 'each player’s best')}</span></header>
    ${list(g.list)}
  </section>`;
  }
  return `<section class="panel">
    <header class="panel-head"><h2 class="withic">${ui('bolt', 20)}Fastest reactions tonight</h2><span class="muted">Each player’s best, game by game</span></header>
    <div class="board">${groups.map(g => `<div><h3 class="boardh">${esc(g.name)} <small class="muted">· ${esc(REACTION_WHAT[g.game] || 'best')}</small></h3>${list(g.list)}</div>`).join('')}</div>
  </section>`;
}

/* ---------- tonight's results: wins per player, and the latest games ---------- */
function scoreboard(st) {
  const wins = st.wins || [];
  if (!wins.length) return '';
  const nameNow = x => (player(x.pid) || {}).name || x.name;
  const tally = new Map();
  for (const w of wins) for (const x of w.winners) {
    const t = tally.get(x.pid) || { pid: x.pid, n: 0 };
    t.n++; t.name = nameNow(x);
    tally.set(x.pid, t);
  }
  const rows = [...tally.values()].sort((a, b) => b.n - a.n);
  let place = 0, prev = null;
  const recent = wins.slice(-8).reverse();
  return `<section class="panel">
    <header class="panel-head"><h2>Tonight’s scoreboard</h2><span class="muted">${wins.length} game${wins.length === 1 ? '' : 's'} played</span></header>
    <div class="board">
      <ol class="tally">${rows.map((r, i) => {
        if (r.n !== prev) { place = i + 1; prev = r.n; }
        return `<li><span class="place">${place}</span>${player(r.pid) ? avatar(r.pid, 30) : '<span></span>'}<span class="nm">${esc(r.name)}</span><span class="wins">${r.n} win${r.n === 1 ? '' : 's'}</span></li>`;
      }).join('')}</ol>
      <ul class="recent">${recent.map(w => `<li><b>${esc(w.name)}</b><span>${w.winners.length ? esc(w.winners.map(nameNow).join(' & ')) : 'no winner'}</span></li>`).join('')}</ul>
    </div>
  </section>`;
}

/* ---------- the host's settings, remembered for the next room they start ---------- */
const savedPrefs = () => { try { return JSON.parse(store.get('gn.prefs') || 'null'); } catch (e) { return null; } };
function rememberSettings() {
  const st = S.st;
  if (!st || !isHost()) return;
  const json = JSON.stringify({ selected: st.selected, settings: st.settings });
  if (json !== S.savedPrefs) { S.savedPrefs = json; store.set('gn.prefs', json); }
}

/* ---------- changing your name or avatar colour ---------- */
// The colour you picked, remembered by this browser for the next room.
const myColor = () => { const v = store.get('gn.color'); const c = Number(v); return v !== null && Number.isInteger(c) && c >= 0 && c < HUES.length ? c : undefined; };
function openProfile() {
  const st = S.st, me = player(st && st.you);
  if (!me) return;
  const old = $('profileDlg'); if (old) old.remove();
  const cur = Number.isInteger(me.color) ? me.color : HUES.indexOf(hueOf(me.pid));
  const d = document.createElement('div');
  d.id = 'profileDlg';
  d.className = 'dlg';
  d.innerHTML = `<form class="dlgcard" id="profileForm">
    <h2>You</h2>
    <label class="field"><span class="label">Name</span><input id="pfName" maxlength="20" value="${esc(me.name)}" autocomplete="nickname"></label>
    <div class="field"><span class="label">Avatar colour</span><div class="swatches">${HUES.map((h, i) =>
      `<button type="button" class="sw" data-sw="${i}" style="--hue:${h}" aria-label="Colour ${i + 1}" aria-pressed="${i === cur}"></button>`).join('')}</div></div>
    <div class="dlgrow"><button type="submit" class="btn primary">Save</button><button type="button" class="btn" data-close>Cancel</button></div>
  </form>`;
  document.body.appendChild(d);
  let pick = cur;
  d.addEventListener('click', e => {
    const sw = e.target.closest('[data-sw]');
    if (sw) { pick = Number(sw.dataset.sw); d.querySelectorAll('.sw').forEach(x => x.setAttribute('aria-pressed', String(x === sw))); }
    if (e.target === d || e.target.closest('[data-close]')) d.remove();
  });
  d.addEventListener('keydown', e => { if (e.key === 'Escape') d.remove(); });
  d.querySelector('form').addEventListener('submit', async e => {
    e.preventDefault();
    e.stopPropagation();
    const name = String($('pfName').value || '').replace(/\s+/g, ' ').trim().slice(0, 20);
    if (!name) { $('pfName').focus(); return; }
    const r = await emit('profile', { name, color: pick });
    if (!r.ok) { toast(r.error || 'Couldn’t save that.'); return; }
    S.name = name; store.set('pd.name', name); store.set('gn.color', String(pick));
    d.remove();
  });
  $('pfName').focus();
  $('pfName').select();
}

/* room */
function renderRoom(main, st) {
  S.built = 'room:' + st.code;
  if (games[st.selected]?.lobby?.(main, st)) return;
  const host = isHost();
  const link = location.origin + '/' + st.code;
  const crowd = st.players.map(p => {
    const kick = host && p.pid !== st.you
      ? `<button type="button" class="linkbtn${armed('kick', p.pid) ? ' armed' : ''}" data-act="kick" data-k="${esc(p.pid)}">${armed('kick', p.pid) ? 'sure?' : 'remove'}</button>` : '';
    const promote = host && p.pid !== st.you && p.connected && !p.bot
      ? `<button type="button" class="linkbtn${armed('make-host', p.pid) ? ' armed' : ''}" data-act="make-host" data-k="${esc(p.pid)}">${armed('make-host', p.pid) ? 'make host?' : 'make host'}</button>` : '';
    const mine = p.pid === st.you;
    return `<li>${mine ? `<button type="button" class="avbtn" data-act="edit-me" title="Change your name or colour" aria-label="Change your name or colour">${avatar(p.pid)}<span class="pen" aria-hidden="true">${ui('pen', 12)}</span></button>` : avatar(p.pid)}<span class="nm">${esc(p.name)}</span><span class="sub">${mine ? '<button type="button" class="linkbtn" data-act="edit-me">you · edit</button>' : (p.bot ? `<span class="pill">${ui('bot', 13)}bot</span>` : (p.connected ? '' : '<span class="pill away">away</span>'))}${promote}${kick}</span></li>`;
  }).join('');
  const cards = GAME_LIST.map(g => gameCard(g, st)).join('');
  const sel = GAME_LIST.find(g => g.id === st.selected) || GAME_LIST[0];
  let settings = '';
  if (sel.id === 'pencils') {
    settings = `<div class="setting stack"><span class="label">How it works</span><p class="muted" style="margin:0">Starting it takes everyone in the room to Pencils Down. The host sets the rounds, time, categories and letters there, then starts the game. When you’re done, use “Back to the party room”.</p></div>`;
  } else if (games[sel.id] && games[sel.id].settings) {
    settings = games[sel.id].settings(st, api);
  }
  const online = st.players.filter(p => p.connected).length;
  const start = host
    ? `<span class="startsel"><span class="gico" style="--gh:${HUE[sel.id]}" aria-hidden="true">${svg(ICON[sel.id])}</span><span><span class="eyebrow">Up next · ${online} player${online === 1 ? '' : 's'} here</span><b>${esc(sel.name)}</b></span></span><button type="button" class="btn primary big" data-act="start">Start game${ui('arrow')}</button>`
    : `<span class="startsel"><span class="gico" style="--gh:${HUE[sel.id]}" aria-hidden="true">${svg(ICON[sel.id])}</span><span><span class="eyebrow">Up next</span><b>${esc(sel.name)}</b></span></span><span class="muted waiting"><span class="dotpulse" aria-hidden="true"></span>Waiting for ${esc(nameOf(st.hostPid))} to start</span>`;
  keepFocus(main, () => {
    main.innerHTML = `
    <section class="panel">
      ${st.pencils ? `<div class="banner"><strong>Pencils Down is open.</strong><a class="btn primary" href="/pencils-down/${esc(st.code)}">Go to Pencils Down</a>${host ? '<span class="muted">Or pick another game below to bring everyone back.</span>' : ''}</div>` : ''}
      <div class="invitebox">
        <div class="invitetext">
          <div class="eyebrow">Room code</div><div class="code">${esc(st.code)}</div>
          <code id="inviteLink">${esc(link)}</code>
          <div><button type="button" class="btn" data-act="copy">${ui('copy')}Copy invite link</button></div>
        </div>
        <figure class="qr"><img src="/qr/${esc(st.code)}.svg" alt="QR code for the invite link" width="132" height="132"><figcaption>Scan to join</figcaption></figure>
      </div>
    </section>
    ${scoreboard(st)}
    ${reactionBoard(st)}
    <section class="panel">
      <header class="panel-head"><h2>In the room <span class="count">${st.players.length}</span></h2>${host ? `<span class="row" style="display:flex;gap:10px;align-items:center;flex-wrap:wrap"><button type="button" class="btn" data-act="addBot">${ui('bot')}Add a bot</button><span class="muted">Bots play by the rules, not well. Good for practice.</span></span>` : '<span class="muted">Tap an emote below to react</span>'}</header>
      <ul class="crowd">${crowd}</ul>
    </section>
    <section class="panel">
      <header class="panel-head"><h2>Pick a game</h2><span class="muted">${host ? 'You’re the host, so you choose.' : 'The host chooses.'}</span></header>
      <div class="games">${cards}</div>
      <div class="settings">${settings}</div>
      <div class="leaverow"><button type="button" class="linkbtn" data-act="leave">Leave the room</button></div>
    </section>
    <div class="startrow" role="region" aria-label="Start the game">${start}</div>`;
  });
}

/* ---------- events ---------- */
const handlers = {}; // extra data-act handlers from games
document.addEventListener('click', async e => {
  const b = e.target.closest('[data-act]');
  if (!b || b.disabled) return;
  const act = b.dataset.act, k = b.dataset.k, st = S.st;
  if (handlers[act]) return handlers[act](b, k, e);
  switch (act) {
    case 'forget-code': S.code = ''; S.homeError = ''; history.replaceState(null, '', '/'); render(); break;
    case 'copy': {
      const link = location.origin + '/' + st.code;
      try { await navigator.clipboard.writeText(link); toast('Invite link copied.'); }
      catch (err) { const r = document.createRange(); r.selectNodeContents($('inviteLink')); const s = getSelection(); s.removeAllRanges(); s.addRange(r); toast('Link selected. Copy it to send to friends.'); }
      break;
    }
    case 'select': st.selected = k; render(); emit('select', { game: k }); break;
    case 'start': {
      b.disabled = true;
      const r = await emit('start');
      if (!r.ok) { b.disabled = false; if (r.error) toast(r.error); }
      break;
    }
    case 'edit-me': openProfile(); break;
    case 'make-host': if (armed('make-host', k)) { S.arm = null; emit('makeHost', { pid: k }); } else arm('make-host', k); break;
    case 'kick': if (armed('kick', k)) { S.arm = null; emit('kick', { pid: k }); } else arm('kick', k); break;
    case 'toRoom': if (armed('toRoom')) { S.arm = null; emit('toRoom'); } else arm('toRoom'); break;
    case 'addBot': b.disabled = true; emit('addBot').then(r => { if (r && !r.ok && r.error) toast(r.error); }); break;
    case 'toRoomNow': b.disabled = true; emit('toRoom'); break;
    case 'again': b.disabled = true; emit('again'); break;
    case 'leave':
      await emit('leave');
      S.st = null; S.joined = false; S.code = ''; S.built = ''; S.homeError = '';
      history.replaceState(null, '', '/');
      render();
      break;
  }
});
document.addEventListener('submit', e => {
  e.preventDefault();
  const id = e.target.id;
  if (id !== 'nameForm' && id !== 'codeForm') return;
  const name = String($('homeName').value || '').replace(/\s+/g, ' ').trim().slice(0, 20);
  if (!name) { S.homeError = 'Type your name first.'; render(); $('homeName').focus(); return; }
  S.name = name; store.set('pd.name', name);
  if (id === 'codeForm') {
    const code = String($('homeCode').value || '').trim().toUpperCase();
    if (!/^[A-Z]{4}$/.test(code)) { S.homeError = 'Room codes are four letters.'; render(); return; }
    join(code, name);
  } else if (S.code) join(S.code, name);
  else create(name);
});
document.addEventListener('input', e => {
  if (e.target.id === 'homeCode') e.target.value = e.target.value.toUpperCase().replace(/[^A-Z]/g, '');
});
window.addEventListener('popstate', () => { S.code = codeFromUrl(); if (!S.st) { S.built = ''; render(); } });

setInterval(() => {
  const st = S.st;
  if (st && st.game && games[st.game.id] && games[st.game.id].tick) games[st.game.id].tick(st, api);
  if (S.arm && Date.now() - S.arm.at >= 3500) { S.arm = null; render(); }
}, 100);

/* Game drop-downs ("What happened", "How to play") stay open across redraws. */
const ddOpen = {};
document.addEventListener('toggle', e => {
  const d = e.target;
  if (d.matches && d.matches('details[data-dd]')) ddOpen[d.dataset.dd] = d.open;
}, true);
function dd(key, label, body, cls) {
  return `<details class="dd ${cls || ''}" data-dd="${key}"${ddOpen[key] ? ' open' : ''}><summary>${label}</summary><div class="ddbody">${body}</div></details>`;
}

/* What games get to use. */
const api = {
  setTableListening(match) { if(socket.connected) socket.emit('seatListen',match); },
  listenToTable(fn) {
    socket.on('seatVoice', fn);
    return () => socket.off('seatVoice',fn);
  },
  talkAtTable(match, data) {
    if(socket.connected) socket.volatile.emit('seatVoice',match,data);
  },
  S, esc, emit, now, toast, setText, keepFocus, avatar, hueOf, nameOf, player, isHost, armed, arm, render, dd,
  get catalog() { return S.catalog; },
  get st() { return S.st; },
  on(act, fn) { handlers[act] = fn; }
};

return {
  api,
  registerGame(id, g) { games[id] = g; },
  boot() {
    render();
    $('soundSlot').innerHTML = Shared.soundButtonHTML();
    fetch('/catalog.json').then(r => r.json()).then(c => { S.catalog = c; Shared.emotes.set(c.emotes); S.built = ''; render(); }).catch(() => {});
  }
};
})();
