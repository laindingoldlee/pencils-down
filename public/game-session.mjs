// A selection owns one client instance, with cleanup even if loading fails
// or another selection arrives before the import finishes.
export function openSession(choice, api, socket, redraw) {
  const controller = new AbortController();
  const { signal } = controller;
  const timers = new Set(), frames = new Set(), handlers = new Map();
  const links = [];
  const session = { choice, handlers, client: null, error: false, close, fail };
  const owned = '[data-game-overlay="' + choice.id + '"]';

  function close() {
    if (signal.aborted) return;
    try { session.client?.stop?.(); } catch (error) { console.error(choice.id, error); }
    controller.abort();
    for (const id of timers) clearTimeout(id);
    for (const id of frames) cancelAnimationFrame(id);
    for (const link of links) link.remove();
    for (const node of document.querySelectorAll(owned)) node.remove();
    handlers.clear();
    session.client = null;
  }

  function fail(error) {
    if (signal.aborted) return;
    console.error('Could not run ' + choice.name, error);
    session.error = true;
    close();
    queueMicrotask(redraw);
  }

  function style(url) {
    return new Promise((resolve, reject) => {
      const link = document.createElement('link');
      link.dataset.gameStyle = choice.id;
      link.rel = 'stylesheet';
      link.href = url;
      link.onload = resolve;
      link.onerror = () => reject(new Error('Could not load ' + url));
      signal.addEventListener('abort', resolve, { once: true });
      links.push(link);
      document.head.appendChild(link);
    });
  }

  // Keep live getters on the shared API. An inactive client cannot send a
  // delayed move into the next game or replace another game's handlers.
  const local = Object.assign(Object.create(api), {
    signal,
    on(action, fn) { handlers.set(action, fn); },
    emit(event, data) {
      return signal.aborted ? Promise.resolve({ ok: false }) : api.emit(event, data);
    },
    render() { if (!signal.aborted) redraw(); },
    listen(target, type, fn, options = {}) {
      const opts = typeof options === 'boolean' ? { capture: options } : options;
      target.addEventListener(type, fn, { ...opts, signal });
    },
    later(fn, ms) {
      if (signal.aborted) return;
      const id = setTimeout(() => { timers.delete(id); fn(); }, ms);
      timers.add(id);
      return id;
    },
    cancel(id) { clearTimeout(id); timers.delete(id); },
    frame(fn) {
      if (signal.aborted) return;
      const id = requestAnimationFrame(t => { frames.delete(id); fn(t); });
      frames.add(id);
      return id;
    },
    overlay(node) {
      node.dataset.gameOverlay = choice.id;
      if (!signal.aborted) document.body.appendChild(node);
    },
    subscribe(event, fn) {
      if (!signal.aborted) socket.on(event, fn);
      const remove = () => socket.off(event, fn);
      signal.addEventListener('abort', remove, { once: true });
      return remove;
    },
    send(event, ...args) {
      if (!signal.aborted && socket.connected) socket.emit(event, ...args);
    },
    sendVolatile(event, ...args) {
      if (!signal.aborted && socket.connected) socket.volatile.emit(event, ...args);
    }
  });

  if (choice.client) {
    Promise.all([import(choice.client), ...choice.styles.map(style)]).then(([module]) => {
      if (signal.aborted) return;
      session.client = module.default(local);
      if (typeof session.client?.render !== 'function') throw new Error('No game renderer');
      redraw();
    }).catch(fail);
  } else {
    session.client = {}; // Dedicated page opened by the server.
  }
  return session;
}
