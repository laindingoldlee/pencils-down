'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const E = require('../engine');
const { cards, roles, places, relics, pacts, paths, events } = require('../cards');
const R = E.rules;
const ids = (n) => Array.from({ length: n }, (_, i) => 'seat' + i);
const room = (n, version = '1.2') => E.start({ onlineIds: () => ids(n), broadcast() {} }, { version });
const id = (s) => cards.findIndex((c) => c.id === s);
const move = (g, i, m) => E.pick(g, g.P[i].pid, { rev: g.rev, ...m });
const ok = (g, i, m) => assert.equal(move(g, i, m).ok, true);
const view = (g, i) => E.view(g, g.P[i].pid);
function settle(gen, choose = () => 0) {
  let s = gen.next();
  while (!s.done) {
    const values = {};
    for (const q of s.value.requests) values[q.i] = q.options[choose(q)][0];
    s = gen.next(values);
  }
  return s.value;
}
function talk(version) {
  const g = room(3, version);
  for (const q of g.ask.requests.slice()) ok(g, q.i, { choice: 0 });
  assert.equal(g.ask.kind, 'talk');
  return g;
}
function clean(version) {
  const g = talk(version);
  g.event = 0;
  g.first = 0;
  for (const p of g.P)
    Object.assign(p, {
      role: p.i,
      hand: [],
      s: 5,
      m: 5,
      b: 10,
      bin: [],
      fate: [],
      plan: [],
      loc: -1,
      r: {},
      sh: {},
    });
  return g;
}
function plan(g, i, f, h) {
  const [a, b] = view(g, i).menus;
  ok(g, i, { a: a.findIndex(f), b: b.findIndex(h) });
}
function reveal(g) {
  assert.equal(g.ask.kind, 'reveal');
  for (const p of g.P) ok(g, p.i, { choice: 0 });
}
function playCard(g, i, key, data = {}, choose) {
  const p = g.P[i],
    c = id(key);
  assert.ok(c >= 0);
  p.hand.push(c);
  const action = { k: 'card', c, ...data };
  p.plan[0] = action;
  const done = settle(R.resolve(g, p, action), choose);
  p.plan[0] = null;
  return done;
}
function verify(g) {
  const all = g.P.flatMap((p) => [...p.bin, ...p.hand, ...p.fate]).concat(g.deck);
  assert.equal(all.length, 80);
  assert.equal(new Set(all).size, 80);
  const agreements = [
    ...g.contracts,
    ...g.usedPacts,
    ...g.bonds.map((b) => b.id),
    ...g.P.flatMap((p) => p.pacts),
  ];
  assert.equal(agreements.length, 12);
  assert.equal(new Set(agreements).size, 12);
  const owned = g.P.flatMap((p) => p.art);
  assert.equal(new Set(owned).size, owned.length);
  for (const p of g.P) {
    for (const [r, n] of Object.entries({ b: 10, m: 8, s: 8, z: 10 })) assert.ok(p[r] >= 0 && p[r] <= n);
    assert.ok(p.art.length <= 3 && p.fate.length <= 5 && p.pacts.length <= (g.version === '1.2' ? 2 : 3));
    assert.equal(new Set(p.marks).size, p.marks.length);
  }
}
test('V1.1 inventory, independent setup, seat limits and private projection', () => {
  assert.equal(
    cards.length * 2 +
      roles.length +
      places.length +
      relics.length +
      pacts.length * 2 +
      paths.length +
      events.length,
    131
  );
  assert.equal(new Set(cards.map((c) => c.id)).size, 40);
  assert.ok(E.canStart({}, 2) && E.canStart({}, 7));
  for (let n = 3; n <= 6; n++) {
    const g = room(n, '1.1');
    assert.ok(g.P.every((p) => p.pacts.length === 1));
    assert.ok(!R.menu(g, g.P[0], 0).some((a) => a.k === 'pact'));
    verify(g);
    assert.equal(E.canStart({}, n), null);
    assert.equal(new Set(g.P.map((p) => p.role)).size, n);
    const a = view(g, 0),
      w = E.view(g, 'visitor');
    assert.ok(!w.hand && !w.options && !w.menus && !w.pacts);
    assert.equal(a.hand.length, g.phase === 'event' ? 5 : 7);
    assert.equal(
      a.P.some((p) => 'hand' in p || 'plan' in p || 'pacts' in p),
      false
    );
    assert.ok(!a.deck && !a.events);
    assert.equal(E.pick(g, 'visitor', {}).ok, false);
    E.stop(g);
  }
});
test('locked cards, simultaneous reveals, reverse order, stale moves and blind seer privacy', () => {
  const g = clean();
  g.event = 4;
  g.P[0].hand = [0, 2];
  g.P[1].role = 1;
  assert.equal(view(g, 1).next, g.events.at(-1));
  assert.equal(view(g, 0).next, undefined);
  g.P.forEach((p) => ok(g, p.i, { op: 'ready' }));
  assert.equal(move(g, 0, { a: 0, b: 1 }).ok, false);
  plan(
    g,
    0,
    (a) => a.k === 'weave' && a.c === 0,
    (a) => a.k === 'card' && a.c === 2
  );
  assert.equal(view(g, 1).P[0].plan, undefined);
  assert.equal(move(g, 0, { a: 0, b: 2 }).ok, false);
  const draw = (a) => a.k === 'draw',
    pass = (a) => a.k === 'pass';
  plan(g, 1, draw, pass);
  plan(g, 2, draw, pass);
  assert.deepEqual(
    g.reveal.map((a) => a.i),
    [0, 2, 1]
  );
  assert.ok(!JSON.stringify(view(g, 1).reveal).includes('昔日殘影'));
  assert.deepEqual(R.free(g.P[0]), []);
  const rev = g.rev;
  reveal(g);
  assert.deepEqual(g.P[0].fate, [0]);
  assert.equal(g.reveal[0].label, '昔日殘影');
  assert.equal(move(g, 0, { rev, choice: 0 }).ok, false);
  reveal(g);
  assert.equal(g.round, 2);
  E.stop(g);
});
test('state transitions, prevention, explicit resurrection, cap and persistent history', () => {
  const g = clean(),
    p = g.P[0];
  p.role = 3;
  p.s = 0;
  R.lose(g, p, 'b', 20);
  assert.equal(p.s, 3);
  R.lose(g, p, 's', 3);
  R.lose(g, p, 'm', 6);
  assert.ok(p.dead && p.lost && !p.s && !p.b && !p.m);
  playCard(g, 0, 'A01');
  assert.equal(p.b, 0);
  settle(R.resolve(g, p, { k: 'rest', x: 'm' }));
  assert.equal(p.m, 0);
  playCard(g, 0, 'A03');
  assert.equal(p.m, 2);
  playCard(g, 0, 'A05');
  assert.equal(p.b, 4);
  assert.equal(p.ban, 2);
  R.lose(g, p, 'b', 4);
  assert.equal(p.s, 0);
  R.gain(g, p, 'z', 15);
  assert.equal(p.z, 10);
  p.art = [4];
  R.gain(g, p, 'b', 1, true);
  R.lose(g, p, 'b', 1);
  assert.equal(p.b, 4);
  R.lose(g, p, 'b', 4);
  assert.equal(p.b, 0);
});
test('payment is atomic, locked hand cannot be sacrificed and fate symbols revert', () => {
  const g = clean(),
    p = g.P[0];
  p.hand = [0, 1];
  p.plan = [{ k: 'trial' }, { k: 'card', c: 0 }];
  p.fate = [2];
  p.sign[2] = '契';
  p.loc = 4;
  p.stayed = true;
  const task = () => settle(R.resolve(g, p, { k: 'trial', x: 4 }));
  assert.equal(task(), false);
  assert.deepEqual(p.fate, [2]);
  assert.equal(p.bin.length, 0);
  p.plan = [];
  assert.equal(task(), true);
  assert.equal(p.sign[2], undefined);
  assert.deepEqual(p.art, [4]);
  assert.equal(task(), false);
  p.hand = [0, 3];
  assert.equal(settle(R.sacrifice(p, '契智')), null);
  p.fate = [1];
  assert.equal(settle(R.sacrifice(p, '契智*')).length, 3);
  const t = g.P[1];
  t.loc = 4;
  t.stayed = true;
  t.fate = [0];
  t.hand = [40];
  assert.ok(settle(R.resolve(g, t, { k: 'trial', x: 4 })));
  assert.deepEqual(t.art, []);
  assert.deepEqual(t.marks, [4]);
});
test('agreements need both parties, private proposals, immediate fulfillment and breach', () => {
  const g = clean('1.1'),
    [a, b, c] = g.P;
  a.pacts = [2, 0];
  a.hand = [1];
  ok(g, 0, { op: 'offer', id: 2, t: 1 });
  assert.equal(view(g, 2).offers.length, 0);
  const num = g.offers[0].num;
  assert.equal(move(g, 2, { op: 'accept', num }).ok, false);
  ok(g, 1, { op: 'accept', num });
  assert.equal(a.s, 3);
  assert.equal(b.s, 7);
  ok(g, 1, { op: 'repay', id: 2 });
  assert.equal(a.done, 1);
  assert.equal(b.done, 1);
  assert.equal(move(g, 0, { op: 'offer', id: 0, t: 2 }).ok, false);
  c.pacts = [0];
  a.r.signed = false;
  ok(g, 2, { op: 'offer', t: 0, id: 0 });
  ok(g, 0, { op: 'accept', num: g.offers[0].num });
  playCard(g, 0, 'F02', { t: 2 });
  assert.equal(a.z, 3);
  assert.equal(a.s, 3);
  assert.equal(c.s, 3);
  assert.equal(c.hand.length, 2);
  assert.equal(g.bonds.length, 0);
});
test('all districts and relics, judgement votes, altar sacrifice and palace seal', () => {
  for (let i = 0; i < 8; i++) {
    const g = clean(),
      p = g.P[0];
    Object.assign(p, {
      loc: i,
      dead: true,
      lost: true,
      done: 1,
      stayed: true,
      m: i === 1 ? 0 : 5,
      art: i > 5 ? [0, 1] : [],
    });
    p.fate = [...places[i].sym].map((s, j) => cards.findIndex((c) => c.sym === s) + (j === 1 ? 40 : 0));
    assert.ok(settle(R.resolve(g, p, { k: 'trial', x: i }), (q) => (q.title.includes('秘密') ? 1 : 0)));
    assert.ok(p.art.includes(i) && p.marks.includes(i));
    if (i === 3) assert.equal(p.m, 8);
    if (i === 5) assert.equal(p.s, 3);
    if (i === 6) assert.equal(g.items[0].back, 2);
    if (i === 7) assert.equal(g.items[0].seal, 2);
  }
});
test('shield order, paid cancelled cards, theft preserving seals and once-per-round protection', () => {
  const g = clean(),
    [p, t] = g.P;
  t.art = [1];
  g.items[1].seal = 2;
  g.items[1].used = 1;
  playCard(g, 1, 'D04', { t: 1 });
  assert.ok(playCard(g, 0, 'E02', { t: 1, x: 1 }));
  assert.equal(p.s, 3);
  assert.equal(p.z, 2);
  assert.deepEqual(t.art, [1]);
  assert.ok(p.bin.includes(id('E02')));
  t.sh = {};
  assert.ok(playCard(g, 0, 'E02', { t: 1, x: 1 }));
  assert.deepEqual(p.art, [1]);
  assert.equal(g.items[1].seal, 2);
  assert.equal(g.items[1].used, 1);
  t.art = [7];
  playCard(g, 0, 'F02', { t: 1 });
  assert.equal(t.s, 5);
  playCard(g, 0, 'F02', { t: 1 });
  assert.equal(t.s, 3);
  playCard(g, 1, 'D02');
  playCard(g, 0, 'F01', { t: 1 });
  assert.equal(t.b, 10);
  assert.equal(p.z, 4);
  playCard(g, 1, 'D03');
  playCard(g, 0, 'C02', { t: 1 });
  assert.equal(t.sh.fork, undefined);
});
test('three routes win only after the next erosion; transcendence requires both experiences', () => {
  for (let i = 0; i < 3; i++) {
    const g = clean(),
      p = g.P[0];
    g.round = 10;
    p.art = [0];
    p.done = 2;
    p.partners = [1, 2];
    p.marks = [2, 3, 4, 6];
    p.z = i === 1 ? 7 : 0;
    if (i === 2) {
      assert.ok(!R.qualify(g, p, i));
      R.lose(g, p, 'm', 5);
      R.lose(g, p, 'b', 10);
      R.gain(g, p, 'm', 7);
      R.gain(g, p, 'b', 9, true);
      assert.ok(p.lost && p.dead);
    }
    p.fate = [...paths[i].sym].map(
      (s, j) => cards.map((c, k) => (c.sym === s ? k : null)).filter((c) => c != null)[j]
    );
    assert.ok(settle(R.resolve(g, p, { k: 'final', x: i })));
    assert.equal(p.final.hp, 2);
    assert.equal(p.loc, 8);
    assert.equal(p.fate.length, 0);
    settle(R.dusk(g));
    assert.equal(g.round, 11);
    assert.equal(E.result(g), null);
    settle(R.dusk(g));
    assert.deepEqual(E.result(g), [p.pid]);
    assert.equal(g.phase, 'over');
  }
});
test('an interrupted trial cannot resume by healing, even with two layers left', () => {
  const g = clean(),
    p = g.P[0];
  Object.assign(p, { art: [5], marks: [6], z: 8, b: 2, loc: 8, final: { path: 1, start: 1, hp: 2 } });
  playCard(g, 0, 'D01');
  playCard(g, 1, 'C02', { t: 0 });
  assert.equal(p.final.hp, 2);
  for (let i = 0; i < 2; i++) playCard(g, 1, 'C02', { t: 0 });
  assert.equal(p.final.hp, 0);
  playCard(g, 1, 'C02', { t: 0 });
  assert.equal(p.loc, -1);
  assert.equal(p.final, null);
  g.round = 12;
  p.loc = 8;
  p.final = { path: 1, start: 11, hp: 2 };
  p.b = 1;
  settle(R.dusk(g));
  assert.equal(g.phase, 'over');
  assert.equal(p.final, null);
  assert.deepEqual(g.winners, []);
});
test('3–6 seats finish without assistance and preserve all physical cards', () => {
  for (let run = 0; run < 16; run++) {
    const g = room(3 + (run % 4));
    for (let i = 0; i < 450 && g.phase !== 'over'; i++) {
      let moved = false;
      for (const p of g.P) {
        const plan = E.bot(g, p.pid);
        if (!plan) continue;
        ok(g, p.i, plan.move);
        moved = true;
        if (g.ask?.kind === 'talk' || g.phase === 'over') verify(g);
      }
      assert.ok(moved);
    }
    assert.equal(g.phase, 'over');
    assert.equal(g.history.length, g.round);
    assert.equal(new Set(g.history.map((r) => r.event)).size, g.round);
    E.stop(g);
  }
});
test('all 40 faces have executable legal examples and move to their own discard', () => {
  for (const f of cards) {
    const g = clean(),
      [p, t] = g.P;
    p.s = 8;
    p.pacts = [1];
    p.bin = [2, 3];
    p.hand = [7, 8];
    t.m = 6;
    t.z = 5;
    t.fate = [6];
    t.art = [3];
    g.items[3].seal = 2;
    t.loc = 4;
    t.plan = [{ k: 'pass' }, { label: '冥想', k: 'draw' }];
    g.queue = [t];
    g.slot = 0;
    const c = id(f.id);
    p.hand.push(c);
    const a = R.menu(g, p, 0).find((a) => a.k === 'card' && a.c === c);
    assert.ok(a, f.id);
    p.plan = [a, null];
    assert.equal(settle(R.resolve(g, p, a)), true, f.id);
    assert.ok(p.bin.includes(c), f.id);
  }
});
test('the eight active character skills have legal uses, and being lost suppresses them', () => {
  for (let role = 0; role < 8; role++) {
    const g = clean(),
      [p, t] = g.P;
    p.role = role;
    g.slot = 0;
    t.plan = [null, { k: 'draw', label: '冥想' }];
    p.hand = [1, 2, 4];
    p.bin = [3];
    p.pacts = [];
    if (role === 3) p.b = 0;
    const a = R.menu(g, p, 0).find((a) => a.k === 'role' && (role !== 6 || a.x === 1));
    assert.ok(a);
    p.plan = [a, null];
    p.m = 0;
    assert.equal(settle(R.resolve(g, p, a)), false);
    p.m = 5;
    assert.equal(settle(R.resolve(g, p, a)), true, roles[role].name);
    assert.equal(settle(R.resolve(g, p, a)), false);
  }
});
test('all 12 events, including simultaneous handoff, apply before the two-card draw', () => {
  for (let i = 0; i < 12; i++) {
    const g = clean();
    g.events = [i];
    g.deck = Array.from({ length: 50 }, (_, j) => j + 5);
    for (const p of g.P) {
      p.hand = [p.i];
      p.z = 5;
      p.b = i === 3 ? 0 : 6;
    }
    settle(R.dawn(g));
    const p = g.P[0];
    assert.equal(g.event, i);
    assert.equal(p.hand.length, i === 9 ? 5 : i === 11 ? 2 : 3);
    if (i === 1) assert.equal(p.m, 4);
    if (i === 2) assert.equal(p.b, 4);
    if (i === 3) assert.equal(p.s, 7);
    if (i === 5) assert.equal(p.b, 8);
    if (i === 7)
      assert.deepEqual(
        g.P.map((p) => p.hand[0]),
        [2, 0, 1]
      );
    if (i === 10) assert.equal(p.z, 4);
    if (i === 11) assert.deepEqual(p.fate, [0]);
  }
});
test('third party theft cancels a due exchange without punishing either party', () => {
  const g = clean(),
    [p, t, u] = g.P;
  p.art = [4];
  p.pacts = [3];
  g.items[4].seal = 2;
  ok(g, 0, { op: 'offer', t: 1, id: 3, item: 4, res: 's', n: 2 });
  ok(g, 1, { op: 'accept', num: g.offers[0].num });
  assert.equal(g.bonds.length, 1);
  playCard(g, 2, 'E02', { t: 0, x: 4 });
  assert.equal(g.bonds[0].blocked, 0);
  assert.deepEqual(u.art, [4]);
  assert.equal(t.s, 5);
  for (const p of g.P) ok(g, p.i, { op: 'ready' });
  for (const p of g.P)
    plan(
      g,
      p.i,
      (a) => a.k === 'pass',
      (a) => a.k === 'pass'
    );
  g.events = [0];
  reveal(g);
  reveal(g);
  assert.equal(g.bonds.length, 0);
  assert.equal(t.z, 0);
  assert.equal(p.z, 0);
  assert.equal(t.done, 0);
});
test('only the active room resumes its reveal after switching games', () => {
  const g = talk();
  g.P.forEach((p) => ok(g, p.i, { op: 'ready' }));
  g.P.forEach((p) =>
    plan(
      g,
      p.i,
      (a) => a.k === 'pass',
      (a) => a.k === 'pass'
    )
  );
  assert.ok(g.revealTimer);
  E.stop(g);
  assert.ok(!g.ask);
  assert.equal(E.bot(g, g.P[0].pid), null);
});

test('V1.2 is the default and has no starter contracts for any seat count', () => {
  assert.deepEqual(E.defaults(), { version: '1.2' });
  assert.deepEqual(E.cleanSettings({ version: 'other' }, { version: '1.1' }), { version: '1.1' });
  assert.deepEqual(E.cleanSettings({ version: '1.2', cheat: true }, { version: '1.1' }), E.defaults());
  for (let n = 3; n <= 6; n++) {
    const g = E.start({ onlineIds: () => ids(n), broadcast() {} });
    assert.equal(view(g, 0).version, '1.2');
    assert.equal(g.contracts.length, 12);
    assert.ok(g.P.every((p) => p.pacts.length === 0));
    assert.ok(g.P.every((p) => R.menu(g, p, 0).some((a) => a.k === 'pact' && a.pr === 2)));
    verify(g);
    E.stop(g);
  }
});
test('a private draw costs a planned action, keeps one card, and bottoms the other', () => {
  const g = clean(),
    [p, t] = g.P;
  g.contracts = [3, 4, 0];
  g.events = [0];
  g.P.forEach((q) => ok(g, q.i, { op: 'ready' }));
  const pass = (a) => a.k === 'pass';
  plan(g, 0, (a) => a.k === 'pact', pass);
  for (const i of [1, 2]) plan(g, i, pass, pass);
  reveal(g);
  assert.equal(view(g, 0).options.length, 2);
  assert.match(view(g, 0).options[0], /命運・不侵之誓/);
  assert.equal(view(g, 1).options, undefined);
  assert.equal(move(g, 1, { choice: 0 }).ok, false);
  ok(g, 0, { choice: 1 });
  assert.deepEqual(p.pacts, [4]);
  assert.deepEqual(g.contracts, [0, 3]);
  assert.deepEqual(view(g, t.i).pacts, []);
  assert.equal(view(g, t.i).P[0].contracts, 1);
  assert.ok(!JSON.stringify(view(g, t.i)).includes('共同試煉'));
  reveal(g);
  assert.equal(g.round, 2);
  E.stop(g);
});
test('the action and weaver share the hand cap, recycle and short draw behavior', () => {
  for (const k of ['pact', 'role']) {
    const g = clean(),
      [p] = g.P;
    p.role = 5;
    p.pacts = [2, 3];
    g.contracts = [];
    g.usedPacts = [0];
    assert.ok(settle(R.resolve(g, p, { k })));
    assert.deepEqual(p.pacts, [3, 0]);
    assert.deepEqual(g.usedPacts, [2]);
    p.pacts = [];
    g.usedPacts = [];
    assert.equal(settle(R.resolve(g, p, { k: 'pact' })), false);
    E.stop(g);
  }
});
test('a V1.2 loan can only be repaid next round and is ordinary credit', () => {
  const g = clean(),
    [p, t] = g.P;
  p.pacts = [2];
  p.role = 5;
  assert.ok(R.accept(g, { a: 0, t: 1, id: 2 }));
  assert.equal(move(g, 1, { op: 'repay', id: 2 }).ok, false);
  assert.equal(t.s, 7);
  assert.equal(t.done, 0);
  g.round++;
  ok(g, 1, { op: 'repay', id: 2 });
  assert.equal(p.done, 1);
  assert.equal(t.done, 1);
  assert.equal(p.s, 7);
  assert.deepEqual(p.partners, []);
  assert.deepEqual(t.partners, []);
  t.loc = 0;
  t.fate = [0];
  assert.ok(settle(R.resolve(g, t, { k: 'trial', x: 0 })));
  E.stop(g);
});
test('early crossing and joint trials are credited once at next negotiation', () => {
  for (const type of [1, 4]) {
    const g = clean(),
      [p, t] = g.P;
    g.events = [0];
    p.pacts = [type];
    p.hand = [0];
    assert.ok(R.accept(g, { a: 0, t: 1, id: type, card: 0 }));
    if (type === 1) R.move(g, t, 0);
    else {
      t.loc = 4;
      t.stayed = true;
      t.fate = [40];
      assert.ok(settle(R.resolve(g, t, { k: 'trial', x: 4 })));
    }
    assert.ok(g.bonds[0].met);
    assert.equal(t.done, 0);
    g.P.forEach((q) => ok(g, q.i, { op: 'ready' }));
    const pass = (a) => a.k === 'pass';
    g.P.forEach((q) => plan(g, q.i, pass, pass));
    reveal(g);
    reveal(g);
    if (type === 4) ok(g, 1, { choice: 0 }); // Elysium upkeep
    assert.equal(g.ask.kind, 'talk');
    assert.equal(g.bonds.length, 0);
    assert.equal(g.round, 2);
    assert.equal(p.done, 1);
    assert.equal(t.done, 1);
    assert.deepEqual(t.partners, type === 1 ? [] : [0]);
    assert.equal(g.history[0].seats[0][5], 0);
    E.stop(g);
  }
});
test('only distinct fate partners advance redemption, including reciprocal proposals', () => {
  const g = clean(),
    [p] = g.P;
  p.marks = [4];
  p.art = [4];
  function fulfill(id, a, t) {
    const b = { id, type: id % 6, a, t, due: g.round };
    g.bonds.push(b);
    R.finishBond(g, b);
  }
  fulfill(1, 0, 2);
  fulfill(3, 2, 0);
  assert.ok(!R.qualify(g, p, 0));
  fulfill(0, 0, 1);
  fulfill(4, 1, 0);
  assert.equal(p.done, 4);
  assert.deepEqual(p.partners, [1]);
  assert.ok(!R.qualify(g, p, 0));
  fulfill(6, 2, 0);
  assert.ok(R.qualify(g, p, 0));
  assert.deepEqual(view(g, 1).P[0].partners, [1, 2]);
  E.stop(g);
});
test('blood alliance requires actual shared damage in V1.2 only', () => {
  for (const [version, attack, armor, credit] of [
    ['1.1', false, 0, 1],
    ['1.2', false, 0, 0],
    ['1.2', true, 1, 0],
    ['1.2', true, 0, 1],
  ]) {
    const g = clean(version),
      [p, t] = g.P;
    p.b = t.b = 5;
    p.pacts = [5];
    t.r.armor = armor;
    assert.ok(R.accept(g, { a: 0, t: 1, id: 5 }));
    if (attack) assert.ok(playCard(g, 2, 'F01', { t: 0 }));
    const before = t.b;
    g.round = 2;
    settle(R.dusk(g));
    assert.equal(g.bonds.length, 0);
    assert.equal(p.done, credit);
    assert.equal(t.b, before + credit * 2);
    assert.equal(t.z, 0);
    assert.equal(t.s, 5);
    assert.deepEqual(t.partners, credit && version === '1.2' ? [0] : []);
    E.stop(g);
  }
});
