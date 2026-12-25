'use strict';
// A deterministic driver for regression testing, run only in a standalone process.
// Usage: node games/moira/simulate.cjs 250 110
const assert = require('node:assert/strict');
const engine = require('./engine');
const { paths } = require('./cards');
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
const results = [];
try {
  Math.random = next;
  for (let n = 3; n <= 6; n++) {
    const seats = Array.from({ length: n }, (_, i) => 'practice' + i);
    const row = { 人數: n, 對局: games, 救贖: 0, 禁忌: 0, 超越: 0, 共同失敗: 0, 平均輪數: 0 };
    for (let run = 0; run < games; run++) {
      const g = engine.start({ onlineIds: () => seats, broadcast() {} });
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
      const winner = g.P.find((p) => p.pid === g.winners[0]);
      row[winner ? paths[winner.final.path].name : '共同失敗']++;
      row.平均輪數 += g.round;
      engine.stop(g);
    }
    row.平均輪數 = Number((row.平均輪數 / games).toFixed(2));
    results.push(row);
  }
} finally {
  Math.random = random;
}
console.log('練習對手模擬　種子 ' + seed + '　不代表真人勝率');
console.table(results);
