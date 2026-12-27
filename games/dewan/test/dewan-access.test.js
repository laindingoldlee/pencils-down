'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const R = require('../rules.cjs');
const E = require('../engine');
const ids = ['fern', 'pip', 'otis', 'ash'];
const near = (a, b) => assert.ok(Math.abs(a - b) < 1e-7, a + ' should equal ' + b);

test('Inspecting a public tray, replaying and returning as a spectator never exposes or depends on an opponent hand', () => {
  for (const n of [2, 3, 4]) {
    let members = ids.slice(0, n);
    const game = E.start({
      onlineIds: () => members, playerIds: () => members, isHost: () => false, broadcast() {}
    }, { watch: true, variant: n === 4 ? 'teams' : 'base' });
    try {
      // Advance through the initial draft and a public pair draw.
      for (let i = 0; i <= n; i++) {
        const pid = game.players[game.turn].pid;
        const action = E.view(game, pid).moves.find(m => m.kind === (i < n ? 'story' : 'take'));
        const result = E.pick(game, pid, { action, rev: game.rev, match: game.match });
        assert.ok(result.ok, result.error);
      }
      const publicFrame = E.replay(game, 'reader', game.rev);
      assert.equal(publicFrame.me, -1);
      assert.deepEqual(publicFrame.moves, []);
      for (const p of publicFrame.players) assert.ok(!Object.hasOwn(p, 'hand'));
      for (const pid of [...members, 'reader']) {
        const visible = E.view(game, pid);
        assert.equal(visible.me, members.indexOf(pid));
        assert.deepEqual(E.replay(game, pid, game.rev), publicFrame);
        for (const p of visible.players) assert.equal(Object.hasOwn(p, 'hand'), p.pid === pid);
        // Change only hidden values, preserving public hand counts. Any private
        // face leaking through hints, logs or scores would change the view.
        const masked = {
          ...game, supply: game.supply.slice().reverse(), pile: game.pile.slice().reverse(),
          players: game.players.map(p => p.pid === pid ? p : {
            ...p, hand: p.hand.map(card => card === 'GB' ? 'DM' : 'GB')
          })
        };
        assert.deepEqual(E.view(masked, pid), visible);
      }
      // Removed players with the same display identity lose their private seat.
      const departed = members[game.turn];
      members = members.filter(id => id !== departed);
      E.playersChanged(game);
      const readOnly = E.view(game, departed);
      assert.equal(readOnly.me, -1);
      assert.deepEqual(readOnly.moves, []);
      assert.ok(readOnly.players.every(p => !Object.hasOwn(p, 'hand')));
      assert.deepEqual(E.replay(game, departed, game.rev), publicFrame);
      game.opts.watch = false;
      assert.equal(E.view(game, departed).phase, 'private');
      assert.equal(E.replay(game, departed, game.rev), undefined);
    } finally { E.stop(game); }
  }
});

test('Lesson stories have one physical target in the intended tray for every viewer, including a spectator', async () => {
  const { workshop, lessonMarkup } = await import('../public/workshop.mjs');
  const { stories } = await import('../public/catalog.mjs');
  const label = (info, zh) => lessonMarkup(info, zh, { button: (_, text) => text, image: id => id });
  for (const n of [2, 3, 4]) {
    const g = R.newGame(ids.slice(0, n), { photo: n === 3 }, 901);
    for (let viewer = -1; viewer < n; viewer++) {
      const demo = workshop(R.tableView(g, viewer));
      for (const step of [7, 8, 7]) {
        const info = demo.go(step);
        const target = info.targets.find(t => t.type === 'story');
        const owners = info.board.players.flatMap((p, i) => p.stories.some(s => s.id === target.id) ? [i] : []);
        assert.deepEqual(owners, [info.cam.index], 'The marker must point at the focused tray');
        assert.equal(info.cam.index, step === 7 ? info.other : info.me);
        assert.equal(info.board.market.includes(target.id), false);
        assert.equal(stories[target.id].symbols, R.stories[target.id].symbols);
        if (step === 7) {
          assert.equal(stories[target.id].symbols, 'BBBGGG');
          assert.match(label(info, false), /(?:three|3) badlands and (?:three|3) forests/i);
          assert.match(label(info, true), /[三3]個荒地區和[三3]個森林區/);
        }
      }
    }
  }
});

// Reconstruct the real tray and all eleven visible hand-card quads from
// scene.mjs in CSS pixels. A percentage fit alone can still leave tiny cards.
function project(N, pose, width, height, point) {
  const { sin, cos, tan, PI } = Math;
  const eye = N.poseAt(pose), x = point.x - eye.x, y = point.y - eye.y, z = point.z - eye.z;
  const across = x * cos(pose.yaw) - z * sin(pose.yaw);
  const depth = x * sin(pose.yaw) + z * cos(pose.yaw);
  const along = y * cos(pose.pitch) - depth * sin(pose.pitch);
  const distance = -y * sin(pose.pitch) - depth * cos(pose.pitch);
  const scale = height / 2 * pose.zoom / (distance * tan(PI * pose.fov / 360));
  return [width / 2 + across * scale, height / 2 - along * scale];
}
const extent = (points, axis) => {
  const values = points.map(p => p[axis]);
  return Math.max(...values) - Math.min(...values);
};
test('Focused trays frame the entire hand and the map keeps large targets on desktop and ultrawide screens', async () => {
  const N = await import('../public/navigation.mjs');
  // Scene dimensions after the open panel and header, at 393, 1440, 1920 and 2560 pixels.
  const screens = [[393, 383, 280, 40], [1068, 838, 760, 110], [1496, 1010, 1070, 155], [2136, 1010, 1200, 180]];
  for (const n of [2, 3, 4]) {
    const layout = N.mapLayout(R.tableView(R.newGame(ids.slice(0, n), {}, 33)));
    for (let i = 0; i < n; i++) for (const [w, h, trayMin, cardMin] of screens) {
      const yaw = -i * Math.PI * 2 / n;
      const view = N.preset(layout, w / h, 'board', i);
      const map = N.preset(layout, w / h, 'map', i);
      const point = (x, y, z) => project(N, view, w, h, { ...N.rotate(x, z + N.trayRadius, yaw), y });
      const corners = [-21, 21].flatMap(x => [-10.25, 10.25].map(z => point(x, 1, z)));
      assert.ok(extent(corners, 0) >= trayMin);
      for (let j = 0; j < 11; j++) {
        const cx = (j - 5) * 13 / 11 * 2.69, cy = (.08 + .022 * j) * 2.69;
        const card = [-1.94, 1.94].flatMap(x => [-2.935, 2.935].map(z => point(cx + x, cy, 5.45 * 2.69 + z)));
        assert.ok(extent(card, 1) >= cardMin);
        for (const [x, y] of card) assert.ok(x > 0 && y > 0 && x < w && y < h);
      }
      if (w > 1000) for (const cell of layout.place) {
        const [a, b] = [-1, 1].map(s => project(N, map, w, h, { ...cell, x: cell.x + s * layout.unit, y: 0 }));
        assert.ok(Math.hypot(a[0] - b[0], a[1] - b[1]) >= 44);
      }
    }
  }
});

test('Offset touch surfaces preserve pinch focus, wheel units and bounds, with no tap after cancellation or reset', async () => {
  const N = await import('../public/navigation.mjs');
  const { gestureInput } = await import('../public/controls.mjs');
  const rect = { left: 44, top: 65, width: 900, height: 600 };
  const canvas = { style: {}, clientHeight: rect.height, getBoundingClientRect: () => rect, setPointerCapture() {} };
  const layout = N.mapLayout(R.tableView(R.newGame(ids, {}, 100)));
  const aspect = rect.width / rect.height;
  let view = N.preset(layout, aspect, 'map', 2);
  const active = gestureInput(canvas, {
    start() {}, hover() {}, looking: () => false, tap() { assert.fail('An interrupted gesture selected a piece'); },
    drag(a, b, factor) { view = N.moveCamera(view, aspect, a, b, factor); },
    zoom(factor, at) { view = N.moveCamera(view, aspect, at, at, factor); }
  });
  const touch = (pointerId, x) => ({ pointerId, pointerType: 'touch', button: 0, clientX: rect.left + x, clientY: rect.top + 300 });
  const original = N.hitPlane(view, aspect, 0, 0);
  canvas.onpointerdown(touch(1, 350));
  canvas.onpointerdown(touch(2, 550));
  canvas.onpointermove(touch(2, 640));
  near(view.zoom, 290 / 200);
  const anchor = N.hitPlane(view, aspect, .1, 0);
  near(anchor.x, original.x);
  near(anchor.z, original.z);
  canvas.onpointerup(touch(1, 350));
  canvas.onpointerup(touch(2, 640));
  canvas.onpointerdown(touch(3, 495));
  active.reset();
  canvas.onpointerup(touch(3, 495));
  let prevented = 0;
  const wheel = (deltaY, deltaMode, ctrlKey = false) => canvas.onwheel({
    ...touch(4, 495), deltaY, deltaMode, ctrlKey, preventDefault() { prevented++; }
  });
  wheel(16, 0); wheel(-1, 1);
  near(view.zoom, 290 / 200);
  for (let i = 0; i < 8; i++) wheel(-1, 2, true);
  near(view.zoom, 5.4);
  for (let i = 0; i < 8; i++) wheel(1, 2, true);
  near(view.zoom, .64);
  const final = N.hitPlane(view, aspect, .1, 0);
  near(final.x, original.x);
  near(final.z, original.z);
  assert.equal(prevented, 18);
  active.dispose();
});

test('The hand reader owns left/right while open and leaves typing, dialogs and the lobby alone', async t => {
  const { hotkeys } = await import('../public/controls.mjs');
  const restore = key => {
    const old = Object.getOwnPropertyDescriptor(globalThis, key);
    t.after(() => {
      if (old) Object.defineProperty(globalThis, key, old);
      else delete globalThis[key];
    });
  };
  restore('window');
  restore('document');
  const body = { nodeType: 1 };
  globalThis.document = { body };
  globalThis.window = new EventTarget();
  const context = { map: true, hand: false, back: 'close', table: { contains: el => el.inGame } };
  const signals = new AbortController(), actions = [];
  hotkeys({
    listen(target, name, fn) { target.addEventListener(name, fn, { signal: signals.signal }); }
  }, () => context, action => actions.push(action));
  function key(key, selector = 'canvas', options = {}) {
    const target = {
      nodeType: 1, inGame: selector !== 'lobby',
      closest(list) { return list.split(',').includes(selector) ? this : null; }
    };
    const event = new Event('keydown', { cancelable: true });
    Object.defineProperty(event, 'target', { value: selector === 'body' ? body : target });
    Object.assign(event, { key }, options);
    window.dispatchEvent(event);
    return event.defaultPrevented;
  }
  for (const selector of ['dialog[open]', '[role=dialog]', '[role=textbox]', 'lobby']) {
    for (const action of ['h', 't', 'Escape', 'ArrowLeft']) assert.equal(key(action, selector), false);
  }
  for (const flag of ['isComposing', 'metaKey', 'ctrlKey', 'altKey', 'repeat']) {
    for (const action of ['T', 'W', 'm', 'h', 'r']) assert.equal(key(action, 'canvas', { [flag]: true }), false);
  }
  assert.deepEqual(actions, []);
  assert.ok(key('H', 'body'));
  context.hand = true;
  assert.ok(key('ArrowRight', 'button'));
  assert.ok(key('ArrowLeft', 'aside'));
  assert.equal(key('ArrowDown', 'aside'), false);
  assert.ok(key('Escape'));
  context.hand = false;
  assert.ok(key('ArrowRight'));
  assert.ok(key('Home'));
  assert.ok(key('4'));
  context.back = 'lesson end';
  assert.ok(key('Escape'));
  assert.deepEqual(actions, ['hand', 'leaf 1', 'leaf -1', 'close', 'pan right', 'reset', 'cam survey', 'lesson end']);
  signals.abort();
  assert.equal(key('T'), false);
});
