'use strict';

const fs = require('node:fs');
const path = require('node:path');
const express = require('express');
const allGames = path.resolve(__dirname, '../games');
const archived = new Set(require('../archive/games.json'));

const staticOptions = {
  maxAge: '5m',
  setHeaders(res, file) {
    if (/\.(html|m?js|json|css)$/.test(file)) res.setHeader('Cache-Control', 'no-cache');
  }
};

function assets(dir, base, kind, pattern) {
  const out = Object.create(null);
  const folder = path.join(dir, kind);
  if (fs.existsSync(folder)) {
    for (const file of fs.readdirSync(folder)) {
      const match = pattern.exec(file);
      if (match) out[match[1].toLowerCase()] ??= base + '/' + kind + '/' + file;
    }
  }
  return out;
}

function publicFile(dir, base, file) {
  if (!/^[a-z0-9_-]+\.(?:js|mjs|html|css)$/i.test(file) ||
      !fs.statSync(path.join(dir, file)).isFile()) throw new Error('Missing or invalid asset ' + file);
  return base + '/' + file;
}

// Each folder contributes one lobby choice. A shared engine is registered once,
// even when only one of its presentations is installed.
function loadGames({ root = allGames, only, io, emotes = [],
                     codeTaken, onFinal, onError = (slug, err) => console.error('[game ' + slug + ']', err) } = {}) {
  const router = express.Router();
  const choices = new Map();
  const engines = Object.create(null);
  const initial = Object.create(null);
  const names = Object.create(null);
  const pages = new Map();
  const shared = new Set();
  const catalog = { emotes, games: [] };
  const errors = [];
  // Apply the archive before require(). An explicit module list can still
  // run any preserved game in isolation, including its sockets and routes.
  const enabled = folder => only ? only.includes(folder) :
    path.resolve(root) !== allGames || !archived.has(folder);
  const folders = fs.readdirSync(root, { withFileTypes: true })
    .filter(d => d.isDirectory() && enabled(d.name)).map(d => d.name).sort();

  for (const folder of folders) {
    try {
      const dir = path.join(root, folder);
      const game = require(path.join(dir, 'game.js'));
      const { id, name, base, players, blurb, icon, hue, order, fit, reaction, instructions } = game;
      if (typeof id !== 'string' || !/^[a-z][a-z0-9-]*$/.test(id) ||
          typeof name !== 'string' || !name || id in catalog || choices.has(id) ||
          !/^\/(?:games\/)?[a-z0-9-]+(?:\/[a-z0-9-]+)*$/.test(base) ||
          (!game.page && !base.startsWith('/games/')) ||
          [...choices.values()].some(c => c.base === base)) throw new Error('Invalid or duplicate game identity');
      const engine = game.shared?.engine || game.engine;
      const key = game.shared?.id || id;
      if (Boolean(engine) === Boolean(game.page)) throw new Error('Expected one engine or page');
      if (game.socket && typeof game.socket !== 'function') throw new Error('Invalid socket hook');
      let defaults;
      if (engine) {
        if (engines[key] && engines[key] !== engine) throw new Error('Conflicting engine ' + key);
        for (const fn of ['defaults', 'cleanSettings', 'start', 'stop', 'view', 'pick', 'playersChanged', 'playerJoined']) {
          if (typeof engine[fn] !== 'function') throw new Error('Missing engine.' + fn);
        }
        // Snapshot validated defaults here. A broken module cannot stop room creation.
        defaults = JSON.parse(JSON.stringify(engine.defaults()));
      }
      const publicDir = path.join(dir, 'public');
      const entry = publicFile(publicDir, base, game.entry || 'client.js');
      const styles = (game.styles || ['style.css']).map(file => publicFile(publicDir, base, file));
      if (game.shared) {
        const common = game.shared;
        styles.unshift(...common.styles.map(file => publicFile(common.publicDir, common.base, file)));
      }
      const info = { id, name, players, blurb, icon, hue, order, fit, reaction, instructions,
        ready: true, styles, client: game.page ? null : entry, engine: game.page ? null : key };
      const data = game.catalog?.({
        engine,
        art: assets(publicDir, base, 'art', /^([a-z0-9-]+)\.(?:webp|png|jpe?g|svg|gif)$/i),
        sounds: assets(publicDir, base, 'sounds', /^([a-z0-9-]+)\.(?:mp3|m4a|wav|ogg|webm)$/i)
      });
      const metadata = JSON.parse(JSON.stringify(info));
      const payload = data === undefined ? null : JSON.parse(JSON.stringify(data));
      // Stage all routes on a private router before publishing a choice.
      const local = express.Router();
      game.routes?.(local, { publicDir });
      local.use(express.static(publicDir, staticOptions));
      if (game.page) {
        const page = game.page(io, { codeTaken, emotes: emotes.map(e => e.id),
          onFinal: (code, winners, byId) => onFinal(code, id, winners, byId) });
        if (typeof page?.rooms?.has !== 'function' || typeof page.prepareRoom !== 'function' ||
            typeof page.returnToParty !== 'function') throw new Error('Invalid page adapter');
        pages.set(id, page);
      } else {
        engines[key] = engine;
        initial[key] = defaults;
        names[key] = engine.name || name;
      }
      if (game.shared && !shared.has(game.shared)) {
        router.use(game.shared.base, express.static(game.shared.publicDir, staticOptions));
        shared.add(game.shared);
      }
      router.use(base, local);
      choices.set(id, { id, key, base, folder, socket: game.socket, preferred: game.preferred });
      names[id] = name;
      if (payload) catalog[id] = payload;
      catalog.games.push(metadata);
    } catch (err) {
      errors.push(folder);
      onError(folder, err);
    }
  }
  catalog.games.sort((a, b) => a.order - b.order || a.id.localeCompare(b.id));
  return {
    router, choices, engines, pages, names, catalog, errors,
    first: catalog.games.find(g => choices.get(g.id).preferred)?.id ?? catalog.games[0]?.id ?? null,
    defaults: () => structuredClone(initial),
    hasCode: code => [...pages.values()].some(p => p.rooms.has(code)),
    connect(socket, context) {
      for (const choice of choices.values()) {
        try { choice.socket?.(socket, context, io); }
        catch (error) { onError(choice.id, error); }
      }
    }
  };
}

module.exports = { loadGames, staticOptions };
