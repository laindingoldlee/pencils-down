import { openSession } from './game-session.mjs';

// The catalog is built by the server from the installed game folders.
let GAME_LIST = [];
const choices = new Map();
let active = null;
let wasPlaying = false;
let roomCode = null;

const svg = (d, extra) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"${extra || ''}>${d}</svg>`;
const UI = {
  users: '<path d="M16 20v-1a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v1"/><circle cx="9" cy="7.5" r="3.5"/><path d="M22 20v-1a4 4 0 0 0-3-3.9M16 4.1a3.5 3.5 0 0 1 0 6.8"/>',
  bot: '<rect x="4.5" y="8" width="15" height="11" rx="3"/><path d="M12 4.5V8M9.5 13v1M14.5 13v1M2.5 13v2M21.5 13v2"/><circle cx="12" cy="3.5" r="1"/>',
  bolt: '<path d="M13 2 4 14h7l-1 8 9-12h-7z"/>',
  copy: '<rect x="9" y="9" width="11" height="11" rx="2"/><path d="M5 15V6a2 2 0 0 1 2-2h8"/>',
  pen: '<path d="M4 20l4.2-1L19.5 7.7a2.1 2.1 0 0 0-3-3L5.2 15.8z"/><path d="M14.5 6.5l3 3"/>',
  check: '<path d="m5 12.5 4.5 4.5L19 7.5"/>',
  arrow: '<path d="M5 12h14M13 6l6 6-6 6"/>'
};
const ui = (k, size) => svg(UI[k], ` class="ic" width="${size || 18}" height="${size || 18}"`);
/* Phones show the games as slim rows: on the home page tap a row to read about the game,
   in the room only the selected game shows its description. */
const compactGames = matchMedia('(max-width: 620px)');
function gameCard(g, room) {
  const style = `style="--gh:${g.hue ?? 260}"`;
  const head = tag => `<span class="gico" aria-hidden="true">${svg(g.icon || UI.pen)}</span>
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

const S = {
  st: null, offset: 0, connected: false, everConnected: false,
  code: codeFromUrl(), name: store.get('pd.name') || '',
  joined: false, joining: false, homeError: '', built: '', arm: null,
  catalog: { emotes: [] }, emoteAt: 0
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
const socket = io({ autoConnect: false });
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
socket.on('gameError', () => toast('This game stopped unexpectedly. You can start another game in this room.'));
socket.on('fx', fx => {
  const st = S.st;
  try { if (st?.game) active?.client?.fx?.(fx, st.game); }
  catch (err) { active.fail(err); }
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
  rememberSettings();
  const st = S.st;
  const main = $('main');
  const choice = choices.get(st?.selected);
  if (active?.choice !== choice || roomCode !== st?.code || (wasPlaying && !st?.game)) {
    active?.close();
    active = choice ? openSession(choice, api, socket, render) : null;
    roomCode = st?.code;
    S.arm = null;
    S.built = '';
  }
  wasPlaying = !!st?.game;
  document.title = 'Game Night';
  $('roomchip').innerHTML = st ? `Room <b>${esc(st.code)}</b>` : '';
  if (!st) {
    renderHome(main);
    fitGame();
    return;
  }
  try {
    noticeMyMove();
    if (!st.game) {
      renderRoom(main, st);
    } else if (active?.client?.render) {
      document.title = (active.client.title || choice.name) + ' · Game Night';
      active.client.render(main, st);
    } else {
      const message = active && !active.error ? 'Loading game…' : 'This game could not load. Refresh to try again.';
      main.innerHTML = `<section class="panel pad" role="status">${message}
        ${isHost() ? '<button type="button" class="btn" data-act="toRoomNow">Back to room</button>' : ''}</section>`;
    }
    fitGame();
  } catch (error) {
    if (!active || active.error) throw error;
    active.fail(error);
  }
}

/* On a computer, a game fills exactly the window: no scrolling and no zooming needed.
   The game's own layout stretches to the height it's given; if it still doesn't fit
   (a big group, a small window), the whole game is shrunk just enough to fit. */
const fitsScreen = () => window.innerWidth >= 900 && window.innerHeight >= 480 && matchMedia('(hover: hover) and (pointer: fine)').matches;
function fitGame() {
  const sec = S.st?.game && active?.choice.fit && active.client
    ? $('main').querySelector(':scope > section') : null;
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
    const g = active?.client;
    msg = (g && g.myMove && g.myMove(st)) || '';
    if (!S.hadGame) msg = msg || 'Game starting';
  }
  S.hadGame = !!(st && st.game);
  if (msg && msg !== S.lastMove) Shared.attention(msg);
  S.lastMove = msg;
}

/* ---------- fastest reactions tonight, one list per speed game ---------- */
function reactionBoard(st) {
  const groups = (st.reactions || []).filter(x => x.list && x.list.length);
  if (!groups.length) return '';
  const list = r => `<ol class="tally">${r.map((x, i) => `<li><span class="place">${i + 1}</span>${player(x.pid) ? avatar(x.pid, 30) : '<span></span>'}<span class="nm">${esc((player(x.pid) || {}).name || x.name)}</span><span class="wins">${(x.best / 1000).toFixed(2)}s</span></li>`).join('')}</ol>`;
  if (groups.length === 1) {
    const g = groups[0];
    return `<section class="panel">
    <header class="panel-head"><h2 class="withic">${ui('bolt', 20)}Fastest reactions tonight</h2><span class="muted">${esc(g.name)} · ${esc(choices.get(g.game)?.reaction || 'each player’s best')}</span></header>
    ${list(g.list)}
  </section>`;
  }
  return `<section class="panel">
    <header class="panel-head"><h2 class="withic">${ui('bolt', 20)}Fastest reactions tonight</h2><span class="muted">Each player’s best, game by game</span></header>
    <div class="board">${groups.map(g => `<div><h3 class="boardh">${esc(g.name)} <small class="muted">· ${esc(choices.get(g.game)?.reaction || 'best')}</small></h3>${list(g.list)}</div>`).join('')}</div>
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
  if (active?.client?.lobby?.(main, st)) return;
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
  const sel = choices.get(st.selected);
  const external = choices.get(st.external?.id);
  let settings = '';
  if (!sel || active?.error) {
    settings = '<p role="alert">This game is unavailable. Choose another game or refresh to try again.</p>';
  } else if (!active?.client) {
    settings = '<p role="status">Loading game…</p>';
  } else if (sel.instructions) {
    settings = `<div class="setting stack"><span class="label">How it works</span><p class="muted" style="margin:0">${esc(sel.instructions)}</p></div>`;
  } else {
    settings = active.client.settings?.(st) || '';
  }
  const online = st.players.filter(p => p.connected).length;
  const start = !sel ? '<span>No games are installed.</span>' : host
    ? `<span class="startsel"><span class="gico" style="--gh:${sel.hue ?? 260}" aria-hidden="true">${svg(sel.icon || UI.pen)}</span><span><span class="eyebrow">Up next · ${online} player${online === 1 ? '' : 's'} here</span><b>${esc(sel.name)}</b></span></span><button type="button" class="btn primary big" data-act="start" ${active?.client ? '' : 'disabled'}>Start game${ui('arrow')}</button>`
    : `<span class="startsel"><span class="gico" style="--gh:${sel.hue ?? 260}" aria-hidden="true">${svg(sel.icon || UI.pen)}</span><span><span class="eyebrow">Up next</span><b>${esc(sel.name)}</b></span></span><span class="muted waiting"><span class="dotpulse" aria-hidden="true"></span>Waiting for ${esc(nameOf(st.hostPid))} to start</span>`;
  keepFocus(main, () => {
    main.innerHTML = `
    <section class="panel">
      ${external ? `<div class="banner"><strong>${esc(external.name)} is open.</strong><a class="btn primary" href="${esc(st.external.url)}">Go to ${esc(external.name)}</a>${host ? '<span class="muted">Or pick another game below to bring everyone back.</span>' : ''}</div>` : ''}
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
document.addEventListener('click', async e => {
  const b = e.target.closest('[data-act]');
  if (!b || b.disabled) return;
  const act = b.dataset.act, k = b.dataset.k, st = S.st;
  const session = active;
  const handler = session?.handlers.get(act);
  if (handler) {
    try { return await handler(b, k, e); }
    catch (err) { session.fail(err); return; }
  }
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
  if (st?.game) {
    try { active?.client?.tick?.(st); } catch (err) { active.fail(err); }
  }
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
  S, esc, emit, now, toast, setText, keepFocus, avatar, hueOf, nameOf, player, isHost, armed, arm, render, dd,
  get catalog() { return S.catalog; },
  get st() { return S.st; },
};
window.Hub = { api };

async function boot() {
  $('soundSlot').innerHTML = Shared.soundButtonHTML();
  try {
    const response = await fetch('/catalog.json', { cache: 'no-cache' });
    if (!response.ok) throw new Error('Unable to fetch games');
    S.catalog = await response.json();
    GAME_LIST = S.catalog.games;
    for (const game of GAME_LIST) choices.set(game.id, game);
    Shared.emotes.set(S.catalog.emotes);
  } catch (err) {
    console.error(err);
    $('main').innerHTML = '<p role="alert">Could not load the game list. <button class="btn" id="retry">Try again</button></p>';
    $('retry').onclick = () => location.reload();
    return;
  }
  render();
  socket.connect();
}
boot();
