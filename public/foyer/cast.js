// Shared by the room server, browser lobby and the self-contained practice builds.
// IDs are part of saved seats. Eye positions are centimetres in the Blender rigs.
(function installCast() {
  'use strict';
  const rows = [
    ['fox',     'Fern',  'Fox',              31.5],
    ['owl',     'Otis',  'Owl',              31],
    ['raccoon', 'Pip',   'Raccoon',          30.2],
    ['sprig',   'Sprig', 'Woodland spirit',  31.07],
    ['ember',   'Ember', 'Dragon chef',      31.12],
    ['sable',   'Sable', 'Badger warrior',   31.33],
    ['luma',    'Luma',  'Moon rabbit',      31.24],
    ['skiff',   'Skiff', 'Otter captain',    31.46],
    ['miso',    'Miso',  'Axolotl herbalist',30.92]
  ];
  const map = field => Object.freeze(Object.fromEntries(rows.map(row => [row[0], row[field]])));
  const ids = Object.freeze(rows.map(row => row[0]));
  const names = map(1), titles = map(2), eyeHeight = map(3);
  const valid = id => typeof id === 'string' && Object.hasOwn(names, id);
  // Shared choices are allowed. Only load each seated model once.
  const seated = avatars => [...new Set(avatars.filter(valid))];
  function companions(id, count = 2) {
    const i = Math.max(0, ids.indexOf(id));
    return ids.slice(i+1).concat(ids.slice(0,i)).slice(0,count);
  }
  const cast = Object.freeze({ids, names, titles, eyeHeight, valid, seated, companions});
  if (typeof module === 'object' && module.exports) module.exports = cast;
  else Object.defineProperty(globalThis, 'LanternCast', { value: cast });
})();
