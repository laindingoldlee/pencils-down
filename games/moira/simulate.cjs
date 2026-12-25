'use strict';
// Standalone only: node games/moira/simulate.cjs 250 110 [--csv]
const assert = require('node:assert/strict');
const engine = require('./engine');
const { paths, roles } = require('./cards');
const games = Number(process.argv[2] || 250),
  seed = Number(process.argv[3] || 110);
if (!Number.isInteger(games) || games < 1 || !Number.isInteger(seed))
  throw Error('請輸入正整數局數與整數種子。');
let value = seed >>> 0;
const random = Math.random;
function next() {
  value = (Math.imul(value, 1664525) + 1013904223) >>> 0;
  return value / 4294967296;
}
// Reconstruct qualifying pairs by role from the public log independently of
// the engine's counters. Check at each redemption attempt, not just game end.
function audit(g) {
  const seats = new Map(g.P.map((p) => [roles[p.role].name, p.i]));
  const past = g.P.map(() => new Set());
  const totals = g.P.map(() => 0);
  const credit = g.P.map(() => []);
  for (const [round, line] of g.log) {
    const match = line.match(/^(.+)、(.+)「(.+)」履約$/);
    if (match) {
      const [, one, two, kind] = match;
      const a = seats.get(one),
        b = seats.get(two);
      assert.notEqual(a, b);
      totals[a]++;
      totals[b]++;
      if (g.version === '1.2' && ['不侵之誓', '共同試煉', '血之盟約'].includes(kind)) {
        if (!past[a].has(b)) credit[a].push(kind);
        if (!past[b].has(a)) credit[b].push(kind);
        past[a].add(b);
        past[b].add(a);
      } else if (g.version === '1.1') {
        credit[a].push(kind);
        credit[b].push(kind);
      }
    }
    const entry = line.match(/^(.+) 進入生死之門・救贖/);
    if (entry) {
      const seat = seats.get(entry[1]);
      assert.ok(g.version === '1.2' ? past[seat].size >= 2 : totals[seat] >= 2, line + ' R' + round);
    }
  }
  for (const p of g.P) {
    assert.equal(totals[p.i], p.done);
    assert.deepEqual([...past[p.i]], p.partners);
    assert.ok(p.pacts.length <= (g.version === '1.2' ? 2 : 3));
  }
  return credit;
}
function play(n, version, starter = false) {
  const seats = Array.from({ length: n }, (_, i) => 'practice' + i);
  const g = engine.start({ onlineIds: () => seats, broadcast() {} }, { version });
  try {
    const initial = JSON.stringify([
      g.first,
      g.P.map((p) => [p.role, p.hand]),
      g.deck,
      g.event,
      g.events,
      g.contracts.concat(g.P.flatMap((p) => p.pacts).reverse()),
    ]);
    assert.ok(g.P.every((p) => p.pacts.length === (version === '1.1' ? 1 : 0)));
    // Diagnostic only. No choices have been made and first-round events do not touch contracts.
    if (starter) for (const p of g.P) p.pacts.push(g.contracts.pop());
    for (let i = 0; i < 500 && g.phase !== 'over'; i++) {
      let moved = false;
      for (const pid of seats) {
        const plan = engine.bot(g, pid);
        if (!plan) continue;
        assert.ok(engine.pick(g, pid, plan.move).ok, JSON.stringify(plan));
        moved = true;
      }
      assert.ok(moved, '無法推進 ' + g.phase);
    }
    assert.equal(g.phase, 'over');
    assert.equal(g.history.length, g.round);
    assert.equal(new Set(g.history.map((r) => r.event)).size, g.round);
    const cards = g.deck.concat(g.P.flatMap((p) => p.fate.concat(p.bin, p.hand)));
    const deals = g.contracts.concat(
      g.usedPacts,
      g.bonds.map((b) => b.id),
      g.P.flatMap((p) => p.pacts)
    );
    for (const [pile, count] of [
      [cards, 80],
      [deals, 12],
    ]) {
      assert.equal(pile.length, count);
      assert.equal(new Set(pile).size, count);
    }
    const credit = audit(g);
    const winner = g.P.find((p) => p.pid === g.winners[0]);
    const first = (idx, threshold) =>
      g.history.find((row) => row.seats.some((s) => s[idx] >= threshold))?.round ?? '';
    const data = {
      result: winner ? paths[winner.final.path].name : '共同失敗',
      round: g.round,
      firstKept: first(5, 1),
      twoKept: first(5, 2),
      redemptionPacts: first(7, 2),
      firstGateAtDusk: first(6, 0),
      winnerPacts: winner?.final.path === 0 ? credit[winner.i].slice(0, 2).join('+') : '',
    };
    if (version === '1.2' && !starter) {
      assert.ok(!data.firstKept || data.firstKept >= 3);
      assert.ok(!data.redemptionPacts || data.redemptionPacts >= 4);
    }
    return { data, initial };
  } finally {
    engine.stop(g);
  }
}
const groups = ['v11', 'v12', 'v12WithStarter'];
const rows = [];
try {
  Math.random = next;
  for (let n = 3; n <= 6; n++)
    for (let i = 0; i < games; i++) {
      const state = value;
      const a = play(n, '1.1');
      // Preserve the exact V1.1 stream between matches, even if the other
      // versions reshuffle a different number of times within a match.
      const resume = value;
      value = state;
      const b = play(n, '1.2');
      value = state;
      const c = play(n, '1.2', true);
      value = resume;
      assert.equal(a.initial, b.initial);
      assert.equal(a.initial, c.initial);
      rows.push({ n, id: i + 1, state, v11: a.data, v12: b.data, v12WithStarter: c.data });
    }
} finally {
  Math.random = random;
}
if (process.argv.includes('--csv')) {
  const fields = Object.keys(rows[0].v11);
  console.log(
    [
      'seats',
      'pair',
      'rngState',
      ...groups.flatMap((group) => fields.map((key) => group + '_' + key)),
    ].join(',')
  );
  for (const r of rows)
    console.log([r.n, r.id, r.state, ...groups.flatMap((k) => Object.values(r[k]))].join(','));
} else {
  console.log('練習對手配對模擬　種子 ' + seed + '　不代表真人勝率');
  const report = [];
  for (const n of [3, 4, 5, 6, 0])
    for (const group of groups) {
      const data = rows.filter((r) => !n || r.n === n).map((r) => r[group]);
      const count = (fn) => data.filter(fn).length;
      report.push({
        人數: n || '全部',
        版本: group,
        對局: data.length,
        ...Object.fromEntries(
          [...paths.map((p) => p.name), '共同失敗'].map((k) => [k, count((d) => d.result === k)])
        ),
        平均輪數: Number((data.reduce((s, d) => s + d.round, 0) / data.length).toFixed(2)),
        首輪履約: count((d) => d.firstKept === 1),
        第二輪末滿兩份: count((d) => d.twoKept && d.twoKept <= 2),
        第四輪末滿足救贖契約: count((d) => d.redemptionPacts && d.redemptionPacts <= 4),
        六輪內勝出: count((d) => d.round <= 6),
      });
    }
  console.table(report);
}
