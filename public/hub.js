import { setRoom, lookHome, setMotion } from './foyer/stage.mjs';
import { shelfEntries, panorama } from './foyer/library.mjs';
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
  crown: '<path d="M4 17 2 6l6 5 4-8 4 8 6-5-2 11H4zm1 4h14"/>',
  remove: '<path d="M6 6l12 12M6 18 18 6"/>',
  arrow: '<path d="M5 12h14M13 6l6 6-6 6"/>'
};
const ui = (k, size) => svg(UI[k], ` class="ic" width="${size || 18}" height="${size || 18}"`);
/* Phones show the games as slim rows: on the home page tap a row to read about the game,
   in the room only the selected game shows its description. */
const compactGames = matchMedia('(max-width: 620px)');
function gameCard(g, room) {
  const style = `style="--gh:${g.hue ?? 260}" data-title="${esc(g.id)}"`;
  const print = panorama(g.id);
  const head = tag => `<span class="gico" aria-hidden="true">${svg(g.icon || UI.pen)}</span>
      <span class="gtext"><${tag} class="gtitle">${esc(g.name)}</${tag}><span class="tag">${g.ready ? ui('users', 14) + esc(g.players) : 'Coming soon'}</span></span>`;
  const blurb = `<p>${esc(g.blurb)}</p>`;
  if (!room) {
    return `<details class="gcard${g.ready ? '' : ' soon'}" ${style}${compactGames.matches ? '' : ' open'}>
      <summary class="ghead">${head('h3')}<svg class="chev" viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg></summary>${print}${blurb}</details>`;
  }
  if (g.variations) {
    const chosen = g.variations.some(v => v.id === room.selected);
    const switches = g.variations.map(v => {
      const title = v.id === 'splendor3d' ? '3D table' : 'Classic';
      return `<button type="button" data-act="select" data-k="${v.id}" aria-label="Splendor · ${title}" aria-pressed="${v.id === room.selected}" ${isHost() && v.ready ? '' : 'disabled'}>${title}</button>`;
    }).join('');
    return `<section class="gcard bayVersions${chosen?' bayChosen':''}" ${style} aria-label="Splendor">${print}<span class="ghead">${head('span')}</span>${blurb}<div role="group" aria-label="Choose presentation">${switches}</div></section>`;
  }
  return `<button type="button" class="gcard" ${style} data-act="select" data-k="${g.id}" aria-pressed="${room.selected === g.id}" ${g.ready && isHost() ? '' : 'disabled'}>${print}<span class="ghead">${head('span')}</span>${blurb}</button>`;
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

const {names:crew, titles, valid} = globalThis.LanternCast;
const castID = id => valid(id) ? id : 'fox';
const characterLabel = id => crew[castID(id)]+' · '+titles[castID(id)];
// A remembered name alone never auto-joins an invitation from another tab.
function sessionStorageRoom(code) {
  try {
    if (code !== undefined) sessionStorage.setItem('lt.room', code);
    return sessionStorage.getItem('lt.room');
  } catch { return null; }
}
const S = {
  avatar: castID(store.get('lt.avatar')),
  lowMotion: store.get('lt.still') === 'yes' || matchMedia('(prefers-reduced-motion: reduce)').matches,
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
  return `<span class="av${p && !p.connected ? ' off' : ''}" data-avatar="${esc(pid)}" style="--hue:${hueOf(pid)};${size ? `--s:${size}px` : ''}" aria-hidden="true">${p?.avatar ? portrait(p.avatar) : esc(initial)}${crown}</span>`;
}

/* ---------- connection ---------- */
const socket = io({ autoConnect: false });
socket.on('connect', () => {
  S.connected = true; S.everConnected = true;
  // A new invitation always gets a character choice. A returning seat resumes directly.
  if (S.code && S.name && (S.joined || sessionStorageRoom() === S.code)) join(S.code, S.name, true);
  render();
});
socket.on('disconnect', () => { S.connected = false; render(); });
socket.on('state', st => {
  S.offset = st.serverNow - Date.now();
  S.st = st;
  const me = player(st.you);
  if (me?.avatar) {
    S.avatar = castID(me.avatar);
    store.set('lt.avatar', S.avatar);
  }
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
  sessionStorageRoom('');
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
  S.code = code; S.homeError = ''; sessionStorageRoom(code);
  if (location.pathname !== '/' + code) history.replaceState(null, '', '/' + code);
}
async function join(code, name, quiet) {
  if (S.joining) return;
  S.joining = true;
  let res = await emit('join', { code, name, pid: PID, secret: SECRET, avatar: S.avatar, color: myColor() });
  // The server restarted and forgot the room: bring it back with the same code.
  if (!res.ok && res.gone && S.st && S.st.code === code) {
    const st = S.st;
    res = await emit('restore', { code, name, pid: PID, secret: SECRET, avatar: S.avatar, color: myColor(), hostPid: st.hostPid, hostName: nameOf(st.hostPid), selected: st.selected, settings: st.settings });
    if (res.ok && st.game) toast('The server restarted, so that game ended. You’re back in the room.');
  }
  S.joining = false;
  if (res.ok) joined(res.code);
  else {
    S.joined = false; S.st = null; S.built = '';
    if (res.gone) { sessionStorageRoom(''); S.code = ''; history.replaceState(null, '', '/'); }
    S.homeError = res.error || (quiet ? '' : 'Couldn’t join that room.');
  }
  render();
}
async function create(name) {
  if (S.joining) return;
  S.joining = true; render();
  const res = await emit('create', { name, pid: PID, secret: SECRET, avatar: S.avatar, color: myColor(), prefs: savedPrefs() });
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
  document.title = 'Lantern Table';
  if (!st || st.game) showFoyer(!st, st);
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
      document.title = (active.client.title || choice.name) + ' · Lantern Table';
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
  requestAnimationFrame(() => {
    document.documentElement.style.setProperty('--emote-h', (bar.hidden ? 0 : bar.offsetHeight) + 'px');
  });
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

/* The room is independent of the match DOM. Keep the scene and inputs alive on
   socket updates. A game or its own full-screen setup takes over the display. */
function portrait(id) {
  return `<img class="face" src="/foyer/${castID(id)}.webp" width="72" height="72" alt="">`;
}
function picker(selected) {
  return `<fieldset class="cast"><legend>Choose your character</legend><div>${Object.entries(crew).map(([id, name]) =>
    `<label title="${characterLabel(id)}"><input type="radio" name="avatar" value="${id}" ${id === castID(selected) ? 'checked' : ''} aria-label="${characterLabel(id)}">
      <span>${portrait(id)}<strong>${name}</strong></span></label>`).join('')}</div>
    <output aria-live="polite">${characterLabel(selected)}</output></fieldset>`;
}
function syncMotion() {
  document.body.classList.toggle('still', S.lowMotion);
  $('motion').setAttribute('aria-pressed',String(S.lowMotion));
  setText('motion', S.lowMotion ? 'Resume motion' : 'Pause motion');
  setMotion(S.lowMotion);
}
function setCharacter(id) {
  if (S.st || S.joining) return;
  S.avatar = castID(id);
  store.set('lt.avatar', S.avatar);
  const el = document.querySelector('#nameForm input[value="'+S.avatar+'"]');
  if (el) {
    el.checked = true;
    el.closest('.cast').querySelector('output').textContent = characterLabel(S.avatar);
  }
  showFoyer(true, null);
}
document.addEventListener('change', e => {
  if (e.target.matches('#profileDlg .cast [name=avatar]'))
    e.target.closest('.cast').querySelector('output').textContent = characterLabel(e.target.value);
  if (e.target.matches('#nameForm [name=avatar]')) setCharacter(e.target.value);
});
let shelfKey, lastRoom;
function showFoyer(visible, st) {
  const room = st?.code || '';
  const library = $('library'), invite = $('invite');
  document.body.classList.toggle('bay', visible);
  document.body.classList.toggle('waitingRoom', !!(visible && st));
  document.querySelector('.shelfButton').hidden = !visible;
  if (!visible || lastRoom !== room) {
    library.close(); invite.close();
    if (lastRoom !== room || st?.game) $('profileDlg')?.close();
    invite.replaceChildren();
  }
  lastRoom = room;
  if (!visible) { setRoom(null); return; }
  syncMotion();
  setRoom({players:st?.players || [], you:st?.you, avatar:S.avatar, choose:setCharacter});
  const key = [room, st?.selected, isHost()].join('/');
  if (key !== shelfKey) {
    shelfKey = key;
    const filter = $('shelfSearch')?.value || '';
    library.innerHTML = `
      <div class="shelfTop"><div class="rowTitle"><h2 id="shelfTitle">Game library</h2>${closeButton}</div>
      <input type="search" placeholder="Find a game" id="shelfSearch" aria-label="Find a game" value="${esc(filter)}">
      <p class="muted">${!st ? 'Create a room to choose a game.' : isHost() ? 'Choose what to play together.' : 'Your host chooses the game.'}</p></div>
      <div class="games">${GAME_LIST.map(g => gameCard(g,st)).join('')}</div>
      <p id="noGames" hidden>No matching games.</p>`;
    const search = () => {
      let count = 0;
      const query = $('shelfSearch').value.trim().toLowerCase();
      library.querySelectorAll('.gcard').forEach(card => {
        const title = choices.get(card.dataset.title);
        const aliases = title && GAME_LIST.find(g => g.id === title.id)?.variations?.map(v => v.name).join(' ');
        const words = [card.textContent, aliases, card.dataset.title].join(' ').toLowerCase();
        card.hidden = !words.includes(query);
        if (!card.hidden) count++;
      });
      $('noGames').hidden = count > 0;
    };
    $('shelfSearch').oninput = search;
    search();
  }
  if (st && !invite.firstElementChild) {
    invite.innerHTML = `<div class="rowTitle"><h2 id="inviteTitle">Invite friends</h2>${closeButton}</div>
      <img src="/qr/${esc(room)}.svg" alt="Scan to join the room" width="188" height="188">
      <strong class="bayCode">${esc(room)}</strong><code id="inviteLink">${esc(location.origin+'/'+room)}</code>
      <button type="button" class="btn primary" data-act="copy">${ui('copy')}Copy invite link</button>
      <p id="copyResult" role="status"></p>`;
  }
}
const closeButton = '<button type="button" class="closeBay" data-act="close-panel" aria-label="Close">×</button>';
function renderHome(main) {
  const key = 'home:' + S.code;
  if (S.built !== key) {
    S.built = key;
    main.innerHTML = `
    <section class="entryBay">
      <div class="bayKicker">Lantern Bay</div>
      <h1>${S.code ? 'Join '+esc(S.code) : 'Take a seat'}</h1>
      <form id="nameForm">
        ${picker(S.avatar)}
        <label class="bayLabel" for="homeName">Your name</label>
        <input id="homeName" maxlength="20" autocomplete="nickname" enterkeyhint="go" placeholder="Enter a name" value="${esc(S.name)}" aria-describedby="homeError">
        <button type="submit" class="btn primary big block" id="goBtn">${S.code ? 'Join room' : 'Create a room'}${ui('arrow',20)}</button>
      </form>
      ${S.code ? '<button type="button" class="linkbtn center" data-act="forget-code">Start a different room</button>' : `
      <div class="bayDivider">or join a friend</div>
      <form id="codeForm">
        <input id="homeCode" maxlength="4" placeholder="Room code" autocomplete="off" autocapitalize="characters" spellcheck="false" aria-label="Four-letter room code" enterkeyhint="go">
        <button type="submit" class="btn big">Join</button>
      </form>`}
      <p class="formerror" id="homeError" role="alert"></p>
    </section>`;
  }
  setText('homeError', S.homeError);
  main.querySelectorAll('button[type=submit],input[name=avatar]').forEach(b => b.disabled = S.joining || !S.connected);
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
  const d = document.createElement('dialog');
  d.id = 'profileDlg';
  d.setAttribute('aria-label','Your profile');
  d.innerHTML = `<form class="dlgcard" id="profileForm">
    <h2>Your seat</h2>
    ${st.game ? '' : picker(me.avatar)}
    <label class="field"><span class="label">Name</span><input id="pfName" maxlength="20" value="${esc(me.name)}" autocomplete="nickname"></label>
    <div class="field"><span class="label">Avatar colour</span><div class="swatches">${HUES.map((h, i) =>
      `<button type="button" class="sw" data-sw="${i}" style="--hue:${h}" aria-label="Colour ${i + 1}" aria-pressed="${i === cur}"></button>`).join('')}</div></div>
    <div class="dlgrow"><button type="submit" class="btn primary">Save</button><button type="button" class="btn" data-close>Cancel</button></div>
  </form>`;
  document.body.appendChild(d);
  d.addEventListener('close', () => d.remove(), {once:true});
  d.showModal();
  let pick = cur;
  d.addEventListener('click', e => {
    const sw = e.target.closest('[data-sw]');
    if (sw) { pick = Number(sw.dataset.sw); d.querySelectorAll('.sw').forEach(x => x.setAttribute('aria-pressed', String(x === sw))); }
    if (e.target === d || e.target.closest('[data-close]')) d.close();
  });
  d.querySelector('form').addEventListener('submit', async e => {
    e.preventDefault();
    e.stopPropagation();
    const name = String($('pfName').value || '').replace(/\s+/g, ' ').trim().slice(0, 20);
    if (!name) { $('pfName').focus(); return; }
    const avatar = d.querySelector('input[name=avatar]:checked')?.value;
    const r = await emit('profile', { name, color: pick, avatar });
    if (!r.ok) { toast(r.error || 'Couldn’t save that.'); return; }
    S.name = name; store.set('pd.name', name); store.set('gn.color', String(pick));
    d.close();
  });
  $('pfName').focus();
  $('pfName').select();
}

/* room */
function renderRoom(main, st) {
  S.built = 'room:' + st.code;
  if (active?.client?.lobby?.(main, st)) { showFoyer(false, st); return; }
  showFoyer(true, st);
  const host = isHost();
  const crowd = st.players.map(p => {
    function control(action, icon, label, question) {
      const confirm=armed(action,p.pid);
      const text=esc((confirm?'Confirm · ':'')+label);
      return `<button type="button" class="linkbtn seatOption${confirm?' armed':''}" title="${text}" aria-label="${text}"
        data-act="${action}" data-k="${esc(p.pid)}">${confirm?question:ui(icon,17)}</button>`;
    }
    const kick = host && p.pid !== st.you ? control('kick','remove','Remove '+p.name,'Remove?') : '';
    const promote = host && p.pid !== st.you && p.connected && !p.bot
      ? control('make-host','crown','Make '+p.name+' host','Make host?') : '';
    const mine = p.pid === st.you;
    return `<li>${mine ? `<button type="button" class="avbtn" data-act="edit-me" title="Change character, name or colour" aria-label="Change character, name or colour">${avatar(p.pid)}<span class="pen" aria-hidden="true">${ui('pen', 12)}</span></button>` : avatar(p.pid)}<span class="nm">${esc(p.name)}</span><span class="sub">${mine ? '<button type="button" class="linkbtn" data-act="edit-me">you · edit</button>' : (p.bot ? `<span class="pill">${ui('bot', 13)}bot</span>` : (p.connected ? '' : '<span class="pill away">away</span>'))}${promote}${kick}</span></li>`;
  }).join('');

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
    ? `<button type="button" class="btn primary big block" data-act="start" ${active?.client ? '' : 'disabled'}>Start game${ui('arrow')}</button>`
    : `<p role="status">Waiting for ${esc(nameOf(st.hostPid))} to start</p>`;
  const previousSettings = main.querySelector('details.bayOptions');
  const settingsOpen = previousSettings?.dataset.id === st.selected ? previousSettings.open : !!active?.client?.lobby;
  const rosterScroll = main.querySelector('.crowd')?.scrollTop || 0;
  keepFocus(main, () => {
    main.innerHTML = `
    <section class="waitingBay">
      <div class="rowTitle"><h1>Room <span class="bayCode">${esc(st.code)}</span></h1>
      <button type="button" class="btn" data-act="invite">${ui('copy',16)} Invite</button></div>
      ${external ? `<div class="banner"><a class="btn primary" href="${esc(st.external.url)}">Return to ${esc(external.name)}</a></div>` : ''}
      <div class="rowTitle"><h2>At the table · ${online}</h2>${host ? `<button type="button" class="linkbtn" data-act="addBot">+ Add a bot</button>` : ''}</div>
      <ul class="crowd">${crowd}</ul>
      <div class="rowTitle"><h2>Up next</h2><button class="linkbtn" data-act="library">${host ? 'Change game' : 'See games'}</button></div>
      ${sel ? `<div class="baySelected"><span class="gico" style="--gh:${sel.hue ?? 260}" aria-hidden="true">${svg(sel.icon || UI.pen)}</span><span><strong>${esc(sel.name)}</strong><small>${esc(sel.players)}</small></span></div>` : ''}
      ${settings ? `<details class="bayOptions" data-id="${active?.client ? esc(st.selected) : ''}" ${settingsOpen || active?.error ? 'open' : ''}><summary>${sel?.instructions ? 'How to play' : 'Game settings'}</summary><div class="settings">${settings}</div></details>` : ''}
      ${start}
      <button type="button" class="linkbtn center" data-act="leave">Leave room</button>
      ${scoreboard(st)}${reactionBoard(st)}
    </section>`;
    main.querySelector('.crowd').scrollTop = rosterScroll;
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
    case 'library': $('library').showModal(); $('shelfSearch').focus(); break;
    case 'close-panel': b.closest('dialog').close(); break;
    case 'invite': $('invite').showModal(); break;
    case 'center': lookHome(); break;
    case 'motion':
      S.lowMotion = !S.lowMotion; store.set('lt.still', S.lowMotion ? 'yes' : 'no'); syncMotion(); break;
    case 'forget-code': S.code = ''; S.homeError = ''; history.replaceState(null, '', '/'); render(); break;
    case 'copy': {
      const link = location.origin + '/' + st.code;
      try { await navigator.clipboard.writeText(link); setText('copyResult', 'Invite link copied.'); toast('Invite link copied.'); }
      catch (err) { const r = document.createRange(); r.selectNodeContents(document.querySelector('dialog[open] #inviteLink') || $('inviteLink')); const s = getSelection(); s.removeAllRanges(); s.addRange(r); setText('copyResult','Link selected. Copy it to send to friends.'); toast('Link selected. Copy it to send to friends.'); }
      break;
    }
    case 'select':
      if (!isHost() || st.game) break;
      $('library').close();
      if (st.selected !== k) {
        const r = await emit('select', { game: k });
        if (!r.ok) toast(r.error || 'Could not change games.');
      }
      break;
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
      sessionStorageRoom('');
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
  if (S.joining) return;
  const name = String($('homeName').value || '').replace(/\s+/g, ' ').trim().slice(0, 20);
  if (!name) { S.homeError = 'Type your name first.'; render(); $('homeName').focus(); return; }
  S.name = name; store.set('pd.name', name);
  if (id === 'codeForm') {
    const code = String($('homeCode').value || '').trim().toUpperCase();
    if (!/^[A-Z]{4}$/.test(code)) { S.homeError = 'Room codes are four letters.'; render(); return; }
    join(code, name); render();
  } else if (S.code) { join(S.code, name); render(); }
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
    GAME_LIST = shelfEntries(S.catalog.games);
    setText('shelfCount',String(GAME_LIST.filter(g => g.ready).length));
    for (const game of S.catalog.games) choices.set(game.id, game);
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
