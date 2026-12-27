'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const game = require('../engine');

test('Each of the twelve supplied sets has five distinct, recolorable 3D models that fit their wells', async () => {
  // Import the exact self-contained browser build even on Node 18, where
  // ESM inside .js otherwise inherits this repository's CommonJS type.
  const vendor = join(__dirname, '../../../rooms/lantern-bay/web/vendor/build/three.core.min.js');
  const T = await import('data:text/javascript;base64,' + readFileSync(vendor, 'base64'));
  const { buildFigure } = await import('../public/figures.mjs');
  const shapes = new Set();
  const ids = ['magic', 'bakery', 'camping', 'dinosaurs', 'forest', 'insects', 'medieval', 'music', 'pirate', 'space', 'underwater', 'weather'];
  for (const id of ids) {
    const set = game.THEMES.find(t => t.id === id);
    assert.equal(set.items.length, 5);
    let triangles = 0;
    for (const item of set.items) {
      const model = buildFigure(T, item);
      assert.ok(model && model.isBufferGeometry, item.src);
      assert.ok(!shapes.has(model.name), model.name);
      shapes.add(model.name);
      assert.ok(model.index.count > 0 && model.index.count % 3 === 0);
      triangles += model.index.count / 3;
      const { position, normal, color } = model.attributes;
      assert.ok(model.index.array.every(i => i < position.count));
      assert.equal(position.count, normal.count);
      assert.equal(color.count, normal.count);
      for (const attr of [position, normal, color]) assert.ok(attr.array.every(Number.isFinite), model.name);
      let radius = 0;
      for (let i = 0; i < position.count; i++) {
        radius = Math.max(radius, Math.hypot(position.getX(i), position.getY(i)));
        // A baked hue could give away the original color of a clue.
        assert.equal(color.getX(i), color.getY(i));
        assert.equal(color.getY(i), color.getZ(i));
      }
      assert.ok(Math.abs(radius - 1) < 1e-5);
      assert.ok(Math.abs(model.boundingBox.min.z) < 1e-5);
      assert.ok(model.boundingBox.max.z > .1, model.name);
      model.dispose();
    }
    assert.ok(triangles < 40000, id + ' renders ' + triangles + ' triangles');
  }
  assert.equal(shapes.size, 60);
  assert.equal(buildFigure(T, { src: '/custom/new-shape.svg' }), null);
});

test('A press is immediate and its synthetic click cannot make a second pick', async t => {
  const { bindControls } = await import('../public/controls.mjs');
  const before = Object.getOwnPropertyDescriptor(globalThis, 'document');
  const doc = globalThis.document = new EventTarget();
  t.after(() => {
    if (before) Object.defineProperty(globalThis, 'document', before);
    else delete globalThis.document;
  });
  const controller = new AbortController(), actions = new Map(), picked = [];
  let active = true, changes = 0;
  doc.querySelector = () => null;
  bindControls({
    listen(target, name, listener) { target.addEventListener(name, listener, { signal: controller.signal }); },
    on(action, handler) { actions.set(action, handler); }
  }, {
    active: () => active, choose: i => picked.push(i), changeView: () => changes++, unlock() {}
  });
  function fire(type, fields, match = '') {
    const event = Object.assign(new Event(type, { cancelable: true }), fields);
    const target = { closest: selector => match && selector.includes(match) ? { dataset: { k: '1' } } : null };
    Object.defineProperty(event, 'target', { value: target });
    doc.dispatchEvent(event);
    return event.defaultPrevented;
  }
  const key = (key, extra = {}, tag) => fire('keydown', { key, ...extra }, tag);
  const press = (button, isPrimary) => fire('pointerdown', { button, isPrimary }, '.fe-item');
  assert.ok(press(0, true));
  assert.deepEqual(picked, [1]);
  actions.get('fe-pick')(null, '1', { detail: 1 });
  assert.equal(press(2, true), false);
  assert.equal(press(0, false), false);
  assert.deepEqual(picked, [1]);
  actions.get('fe-pick')(null, '2', { detail: 0 });
  for (const k of ['1', '2', '3', '4', '5']) assert.ok(key(k));
  for (const flag of ['ctrlKey', 'metaKey', 'altKey', 'repeat', 'isComposing']) assert.equal(key('5', { [flag]: true }), false);
  assert.equal(key('3', {}, 'input'), false);
  assert.equal(key('V', {}, 'textarea'), false);
  assert.ok(key('v'));
  assert.equal(key('Enter', { repeat: true }, '.fe button'), true);
  assert.equal(key('Escape'), false, 'Practice uses the native dialog cancel action');
  active = false;
  assert.equal(key('2'), false);
  assert.equal(press(0, true), false);
  controller.abort();
  active = true;
  assert.equal(key('3'), false);
  assert.equal(key('V'), false);
  assert.deepEqual(picked, [1, 2, 0, 1, 2, 3, 4]);
  assert.equal(changes, 1);
});

test('All 120 cards are solvable from the two visible shape and color pairs alone', () => {
  const round = game.start({ playerIds: () => ['first', 'last'], broadcast() {} }, { theme: 'magic', deck: 120 });
  game.stop(round);
  assert.equal(game.view(round).card, null);
  assert.equal(round.deck.length, 120);
  round.phase = 'card';
  for (const card of round.deck) {
    round.card = card;
    const visible = game.view(round);
    assert.deepEqual(Object.keys(visible.card), ['shows']);
    assert.equal(visible.result, null);
    assert.equal(visible.deck, undefined);
    const clue = visible.card.shows;
    assert.equal(clue.length, 2);
    const own = clue.find(s => s.item === s.color);
    const candidates = own ? [own.item] : [0, 1, 2, 3, 4].filter(k => !clue.some(s => k === s.item || k === s.color));
    assert.deepEqual(candidates, [card.answer]);
  }
});
