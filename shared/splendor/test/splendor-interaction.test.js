'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const engine = require('../engine');
const rules = require('../public/rules');
const identities = ['rowan000', 'daphne01', 'mira0002'];

test('The selection tray agrees with the rules for every mix of empty, low and pair-eligible stacks', async () => {
  const { basket } = await import('../public/controls.mjs');
  for (let mask = 0; mask < 3 ** 5; mask++) {
    const bank = Array.from({ length: 5 }, (_, i) => [0, 3, 4][Math.floor(mask / 3 ** i) % 3]).concat(5);
    const choices = rules.takes(bank);
    const complete = new Set(choices.map(row => row.join()));
    const seen = new Set();
    function visit(selection) {
      const id = selection.slice().sort().join();
      if (seen.has(id)) return;
      seen.add(id);
      const state = basket(choices, selection);
      assert.equal(state.legal, complete.has(id));
      assert.equal(state.add[5], false);
      assert.deepEqual(state.held, bank.map((_, i) => selection.filter(c => c === i).length));
      if (complete.size && !state.legal) assert.ok(state.add.some(Boolean));
      state.add.forEach((ok, color) => {
        if (!ok) return;
        assert.ok(bank[color] > 0);
        if (selection.includes(color)) assert.ok(bank[color] >= 4);
        visit(selection.concat(color));
      });
    }
    visit([]);
    for (const option of complete) assert.ok(seen.has(option));
  }
});

// Start with the room's filtered view. Exercise the delegated UI actions
// against a real engine without requiring a WebGL context in the test runner.
async function mount(g, who = identities[0]) {
  const { createTable } = await import('../public/table.mjs');
  const dialog = {
    classList: { toggle() {} }, addEventListener() {}, showModal() { this.open = true; }, close() { this.open = false; }
  };
  const document = {
    documentElement: { dataset: {} }, querySelector: () => null, querySelectorAll: () => [], getElementById: () => dialog
  };
  const main = { firstElementChild: { classList: { contains: () => false } } };
  const handlers = {}, moves = [];
  const api = {
    st: { game: engine.view(g, who), you: who, code: 'TEST' },
    player: () => ({ connected: true }), isHost: () => false, nameOf: id => id, esc: String,
    keepFocus: (_, fn) => fn(), render: () => table.render(main, api.st), on: (act, fn) => { handlers[act] = fn; },
    emit(event, data) { assert.equal(event, 'pick'); moves.push(data); return { ok: true }; }
  };
  const table = createTable(api, rules, null, { document, matchMedia: () => ({ matches: true }) });
  table.render(main, api.st);
  return { moves, main, dialog, press: (act, key) => handlers['sj-' + act](null, String(key)) };
}
const start = (opts = {}) => engine.start({ onlineIds: () => identities, broadcast() {} }, opts);
test('An arbitrary chip can be put back. A partial tray cannot be confirmed', async () => {
  const g = start();
  const { press, main, moves } = await mount(g);
  press('chip', 0); press('chip', 1); press('chip', 2);
  press('drop', 1);
  assert.match(main.innerHTML, /Choose 1 more/);
  press('take');
  assert.equal(moves.length, 0);
  press('chip', 4); press('take');
  assert.equal(moves.length, 1);
  assert.deepEqual(moves[0].colors, [0, 2, 4]);
  assert.ok(engine.pick(g, identities[0], moves[0]).ok);
});
test('Gold substitution, cancellation and a double-value post produce a legal payment', async () => {
  for (const hasPost of [false, true]) {
    const g = start({ posts: true, orient: true });
    const buyer = g.players[0];
    const card = { ...g.market[0][0], cost: [2, 1, 0, 0, 0] };
    g.market[0][0] = card;
    buyer.chips = [2, 1, 0, 0, 0, 2];
    if (hasPost) buyer.posts.push(3);
    const { press, dialog, moves } = await mount(g);
    press('card', card.id);
    assert.match(dialog.innerHTML, /Replace one Diamond with gold/);
    press('gold', 0); press('gem', 0);
    assert.match(dialog.innerHTML, /aria-label="2 Diamond"/);
    press('gold', 0); press('gold', 0);
    assert.equal(dialog.innerHTML.match(/class="sj-swap"/g)?.length, 2);
    assert.equal(moves.length, 0);
    press('buy');
    assert.deepEqual(moves[0].pay, [0, 1, 0, 0, 0, hasPost ? 1 : 2]);
    assert.ok(engine.pick(g, buyer.pid, moves[0]).ok);
  }
});
test('Seat cycling never renders a private reservation or sends a move', async () => {
  const g = start({ orient: true });
  const card = g.decks[3].pop();
  g.players[1].hand.push(card);
  for (const viewer of [identities[0], 'spectator']) {
    const { press, dialog, moves } = await mount(g, viewer);
    press('player', 0);
    press('cycle', 1);
    assert.match(dialog.innerHTML, /Private reservation, level Orient I/);
    assert.ok(!dialog.innerHTML.includes('data-act="sj-card" data-k="' + card.id + '"'));
    press('cycle', 1);
    assert.match(dialog.innerHTML, /mira0002 · 0 prestige/);
    press('cycle', 1);
    assert.match(dialog.innerHTML, /rowan000 · 0 prestige/);
    assert.equal(moves.length, 0);
  }
  const owner = await mount(g, identities[1]);
  owner.press('player', 1);
  assert.ok(owner.dialog.innerHTML.includes('data-act="sj-card" data-k="' + card.id + '"'));
});

test('Shortcuts respect editors, unrelated dialogs, IME composition, voice and focus outside the game', async () => {
  const { bindKeys } = await import('../public/controls.mjs');
  const log = [], events = {};
  const button = id => ({ click: () => log.push(id), dataset: { seat: id } });
  const table = {
    contains: target => target === table,
    classList: { contains: () => false }, closest: () => null,
    querySelector: sel => sel.includes('sj-more') ? null : button(sel),
    querySelectorAll: sel => sel.includes('sj-drop') ? [button('first'),button('last')] :
      [button('me'),button('second'),button('third')]
  };
  let dialog;
  const document = { body: {}, querySelector: sel => sel === '.sj-table' ? table : dialog };
  bindKeys({ listen: (_, name, handler) => { events[name] = handler; }, st: { you: 'me' } }, document);
  const press = (key,extra) => events.keydown({key, target:table, preventDefault() {}, ...extra});
  press('1', {ctrlKey:true});
  press('2', {isComposing:true});
  press('3', {target:{closest:()=>true}});
  press('4', {target:{closest:()=>false}});
  press('5', {repeat:true});
  press('v');
  press('Enter');
  dialog={id:'other'};
  press('ArrowRight');
  press('1');
  assert.deepEqual(log,[]);
  dialog=null;
  press(']');
  press('[');
  press('Backspace');
  press('o');
  press('2');
  press('Escape');
  assert.deepEqual(log,['second','third','last','.sj-view','[data-act=sj-chip][data-k="1"]','[data-act=sj-reset]']);
  dialog={id:'sj-dialog',querySelector:button};
  press('5');
  press('ArrowLeft');
  assert.deepEqual(log.slice(6),['[data-act=sj-cycle][data-k="-1"]']);
});
