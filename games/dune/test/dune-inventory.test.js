const test = require('node:test');
const assert = require('node:assert/strict');
const { sets, decks, items, accessories } = require('../../../tools/dune/Dune-Imperium-Inventory.json');

const count = rows => rows.reduce((n, row) => n + row.copies, 0);

test('Dune inventory has stable, distinct filenames and physical counts', () => {
  const all = [...items, ...accessories];
  assert.equal(new Set(all.map(row => row.id)).size, all.length);
  for (const row of all) {
    assert.match(row.id, /^[a-z0-9]+(-[a-z0-9]+)*$/);
    assert.ok(sets[row.set] && row.title && Number.isInteger(row.copies) && row.copies > 0);
    if (row.perPlayer != null) assert.equal(row.copies, row.perPlayer * 4);
  }
  assert.ok(items.every(row => decks[row.deck]));
  assert.equal(count(accessories), 209);
});

test('per-box quantities agree with the three component lists', () => {
  // Base, Rise of Ix, Immortality. All four colors and all setup options.
  const expected = {
    imperium: [67, 35, 30], intrigue: [40, 17, 15], tleilax: [0, 0, 18],
    reserve: [24, 0, 1], starter: [40, 4, 8], conflict: [18, 4, 0],
    tech: [0, 18, 0], leader: [8, 6, 0], hagal: [31, 9, 4]
  };
  for (const [deck, totals] of Object.entries(expected)) {
    assert.deepEqual(['base', 'ix', 'immortality'].map(set =>
      count(items.filter(row => row.set === set && row.deck === deck))), totals, deck);
  }
  assert.deepEqual([1, 2, 3].map(tier => count(items.filter(row => row.tier === tier))), [6, 11, 5]);
});

test('different printings with the same name stay separate from duplicates', () => {
  const skirmishes = items.filter(row => row.title === 'Skirmish');
  assert.equal(new Set(skirmishes.map(row => row.variant)).size, 6);
  assert.ok(skirmishes.every(row => row.copies === 1 && row.tier === 1));
  const permanent = items.filter(row => row.title === 'Reclaimed Forces');
  assert.equal(count(permanent), 1);
  assert.equal(permanent[0].deck, 'reserve');
  assert.equal(items.filter(row => row.deck === 'imperium').length, 97);
  assert.equal(items.filter(row => row.deck === 'intrigue').length, 62);
  assert.equal(items.find(row => row.title === 'Power Play').copies, 3);
  assert.equal(items.find(row => row.title === 'Dissecting Kit').copies, 2);
});
