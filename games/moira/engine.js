'use strict';
const { cards, roles, places, relics, events, pacts, paths } = require('./cards');
const series = (n) => Array.from({ length: n }, (_, i) => i);
function shuffle(a) {
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}
const face = (c) => cards[c % 40],
  deal = (c) => pacts[c % 6],
  name = (p) => roles[p.role].name;
const remove = (a, c) => {
  const i = a.indexOf(c);
  if (i < 0) throw Error('Missing piece ' + c);
  return a.splice(i, 1)[0];
};
const stat = { b: '肉身', s: '靈魂', m: '記憶', z: '罪業' },
  max = { b: 10, s: 8, m: 8, z: 10 };
const active = (p) => p.m > 0 && !p.r.silent;
const open = (g, p, i) => p.art.includes(i) && g.items[i].seal < g.round;
const usable = (g, p, i) => open(g, p, i) && g.items[i].used !== g.round;
const passive = (g, p, r) => active(p) && (p.role === r || (p.r.copy === r && open(g, p, 2)));
const symbol = (p, c) => p.sign[c] || face(c).sym;
const reserved = (p) =>
  p.plan
    .filter(Boolean)
    .map((a) => a.c)
    .filter(Number.isInteger);
const free = (p) => p.hand.filter((c) => !reserved(p).includes(c));
const ordered = (g, reverse = false) =>
  g.P.map((_, i) => g.P[(g.first + g.P.length + (reverse ? -i : i)) % g.P.length]);
const bonds = (g, p) => g.bonds.filter((b) => b.a === p.i || b.t === p.i);
const named = (c) => face(c).name + '・' + face(c).sym;
const log = (g, msg) => {
  g.log.push([g.round, msg]);
  if (g.log.length > 520) g.log.shift();
};
function draw(g, p, n = 1, target = p.hand) {
  for (let i = 0; i < n; i++) {
    if (!g.deck.length) g.deck = shuffle(g.P.flatMap((t) => t.bin.splice(0)));
    if (!g.deck.length) break;
    target.push(g.deck.pop());
  }
}
function discard(p, c) {
  remove(p.fate.includes(c) ? p.fate : p.hand, c);
  delete p.sign[c];
  p.bin.push(c);
}
// Ordinary contracts still count for Styx and the weaver's passive.
const redemptionCount = (g, p) => (g.version === '1.1' ? p.done : p.partners.length);
function qualify(g, p, i) {
  if (!p.art.some((r) => open(g, p, r))) return false;
  return [
    !p.z && p.b >= 5 && p.m >= 3 && p.marks.includes(4) && redemptionCount(g, p) >= 2,
    p.z >= 7 && p.b >= 1 && p.marks.includes(6),
    p.dead && p.lost && p.b >= 3 && p.m >= 3 && p.marks.includes(2) && p.marks.includes(3),
  ][i];
}
function check(g, p) {
  if (p.final && (p.loc !== 8 || !qualify(g, p, p.final.path))) {
    log(g, name(p) + ' 的「' + paths[p.final.path].name + '」中斷，返回入口');
    p.final = null;
    p.loc = -1;
    p.retry = g.round;
  }
}
function gain(g, p, k, n, revive = false) {
  if (k === 'b' && !p.b && !revive) return;
  const value = Math.min(max[k], p[k] + Math.max(0, n - Number(k !== 'z' && !!p.hex.B03)));
  if (k === 'z' && value > p.z && !p.r.sinned) {
    if (passive(g, p, 0)) draw(g, p);
    p.r.sinned = true;
  }
  p[k] = value;
  check(g, p);
}
function lose(g, p, k, n) {
  const before = p[k];
  p[k] = Math.max(0, before - n);
  if (before && !p[k]) {
    if (k === 'm') {
      p.lost = true;
      log(g, name(p) + ' 成為迷失者');
    }
    if (k === 'b') {
      log(g, name(p) + ' 成為亡者');
      if (!p.dead && passive(g, p, 3)) gain(g, p, 's', 3);
      p.dead = true;
      check(g, p);
      if (open(g, p, 4) && !g.items[4].spent) {
        g.items[4].spent = true;
        gain(g, p, 'b', 4, true);
        log(g, '極樂之冠使 ' + name(p) + ' 復生');
      }
    }
  }
  check(g, p);
  return Math.min(n, before);
}
function heal(g, p, choice) {
  if (choice === 'b') gain(g, p, 'b', 2, true);
  else gain(g, p, 'm', 1);
}
const cardOptions = (cs) => cs.map((c) => [c, named(c)]);
const itemOptions = (cs) => cs.map((i) => [i, relics[i].name]);
const yes = [
  [true, '同意'],
  [false, '拒絕'],
];
// Generators suspend the server at decision points. Clients can only submit an
// index into the current private prompt. Group answers are revealed atomically.
function* ask(p, title, options, kind = 'choice') {
  if (!options.length) return null;
  const result = yield { kind, requests: [{ i: p.i, title, options }] };
  return result[p.i];
}
function* group(requests, kind = 'choice') {
  const list = requests.filter((q) => q.options.length);
  return list.length ? yield { kind, requests: list } : {};
}
function* overflow(g, p) {
  while (p.fate.length > 5) {
    const c = yield* ask(
      p,
      '命運區最多五張，選一張棄置',
      p.fate.map((c) => [c, face(c).name + '・' + symbol(p, c)])
    );
    discard(p, c);
  }
  while (p.art.length > 3) {
    const i = yield* ask(p, '神器最多三件，選擇歸還', itemOptions(p.art));
    giveBack(g, p, i, false);
  }
}
function giveBack(g, p, i, sacrifice) {
  remove(p.art, i);
  g.items[i].back = g.round + Number(sacrifice);
  check(g, p);
  log(g, name(p) + (sacrifice ? ' 獻祭' : ' 歸還') + relics[i].name);
}
function* weave(g, p, c, from = p.hand) {
  remove(from, c);
  p.fate.push(c);
  if (symbol(p, c) === '犧' && !p.r.woven) {
    if (passive(g, p, 4)) draw(g, p);
    if (passive(g, p, 7) && p.b <= 3) gain(g, p, 's', 1);
    p.r.woven = true;
  }
  yield* overflow(g, p);
}
function* damage(g, p, n, event = false, split = false) {
  if (!p.b) return 0;
  if (!event) {
    const block = Math.min(p.r.armor || 0, n);
    n -= block;
    p.r.armor = (p.r.armor || 0) - block;
  }
  if (!split && n >= 2) {
    for (const b of bonds(g, p).filter((b) => b.type === 5)) {
      const t = g.P[b.a === p.i ? b.t : b.a];
      if (!t.b || n < 2) continue;
      n--;
      const taken = yield* damage(g, t, 1, event, true);
      if (g.version === '1.2' && taken > 0) b.shared = true;
    }
  }
  return lose(g, p, 'b', n);
}
function finishBond(g, b, offender = null) {
  if (!g.bonds.includes(b)) return;
  const a = g.P[b.a],
    t = g.P[b.t],
    pair = [a, t];
  const title = name(a) + '、' + name(t) + '「' + deal(b.id).name + '」';
  if (g.version === '1.2' && !offender && g.round < b.due) {
    // Reaching the river or passing a trial early locks in the objective.
    if (!b.met) log(g, title + '已達成條件，下輪交涉時履約');
    b.met = true;
    return;
  }
  remove(g.bonds, b);
  g.usedPacts.push(b.id);
  if (offender === 'void') {
    log(g, title + '因第三方干涉失效');
    return;
  }
  if (offender) {
    gain(g, offender, 'z', 3);
    lose(g, offender, offender.s >= 2 ? 's' : 'm', 2);
    draw(g, offender === a ? t : a, 2);
    log(g, title + '由 ' + name(offender) + ' 違約');
    return;
  }
  if (g.version === '1.2' && b.type === 5 && !b.shared) {
    log(g, title + '未實際分擔傷害，到期無獎懲');
    return;
  }
  for (const p of pair) {
    p.done++;
    if (g.version === '1.2' && deal(b.id).fate) {
      const partner = p === a ? t.i : a.i;
      if (!p.partners.includes(partner)) p.partners.push(partner);
    }
    if (!p.r.kept && passive(g, p, 5)) gain(g, p, 's', 2);
    p.r.kept = true;
    switch (b.type) {
      case 0:
        draw(g, p, 2);
        break;
      case 1:
        gain(g, p, 's', 1);
        break;
      case 2:
        draw(g, p);
        break;
      case 3:
        lose(g, p, 'z', 1);
        break;
      case 4:
        if (p === a) draw(g, p, 3);
        else gain(g, p, 's', 1);
        break;
      case 5:
        gain(g, p, 'b', 2);
    }
  }
  log(g, title + '履約');
}
function repay(g, b) {
  const t = g.P[b.t],
    a = g.P[b.a];
  lose(g, t, 's', 2);
  a.s = Math.min(8, a.s + 2);
  finishBond(g, b);
}
function* exchange(g, b) {
  const p = g.P[b.a],
    t = g.P[b.t];
  if (!p.art.includes(b.item) || t[b.res] < b.n) {
    const who = !p.art.includes(b.item) ? p : t;
    finishBond(g, b, b.blocked === who.i ? 'void' : who);
    return;
  }
  const opts = [
    [true, '履行交易'],
    [false, '主動違約'],
  ];
  const votes = yield* group(
    [p, t].map((q) => ({
      i: q.i,
      title: '以 ' + relics[b.item].name + ' 交換 ' + b.n + ' ' + stat[b.res],
      options: opts,
    }))
  );
  if (!votes[p.i] || !votes[t.i]) {
    finishBond(g, b, votes[p.i] ? t : p);
    return;
  }
  remove(p.art, b.item);
  t.art.push(b.item);
  check(g, p);
  lose(g, t, b.res, b.n);
  if (b.res !== 'b' || p.b) p[b.res] = Math.min(max[b.res], p[b.res] + b.n);
  finishBond(g, b);
  yield* overflow(g, t);
}
function validOffer(g, o) {
  const p = g.P[o.a],
    t = g.P[o.t];
  if (!p || !t || p === t || !Number.isInteger(o.t)) return false;
  if (o.id === -1) {
    return (
      [o.give, o.take].every((n) => Number.isInteger(n) && n >= 0 && n <= 8) &&
      p.s >= o.give &&
      t.s >= o.take &&
      p.s - o.give + o.take <= 8 &&
      t.s - o.take + o.give <= 8 &&
      (o.card === -1 || p.hand.includes(o.card)) &&
      (o.want === '' || ['智', '契', '犧', '任'].includes(o.want)) &&
      (o.give || o.take || o.card !== -1 || o.want)
    );
  }
  if (g.event === 6 || !p.pacts.includes(o.id) || [p, t].some((q) => q.r.signed || bonds(g, q).length >= 2))
    return false;
  switch (o.id % 6) {
    case 1:
      return p.s >= 1;
    case 2:
      return p.s >= 2 && t.s <= 6;
    case 3:
      return (
        p.art.includes(o.item) &&
        ['s', 'm', 'b'].includes(o.res) &&
        Number.isInteger(o.n) &&
        o.n >= 1 &&
        o.n <= max[o.res]
      );
    case 4:
      return p.hand.includes(o.card);
    default:
      return true;
  }
}
function accept(g, o, c) {
  const p = g.P[o.a],
    t = g.P[o.t];
  if (!validOffer(g, o)) return false;
  if (o.id === -1) {
    if (o.want && (!t.hand.includes(c) || (o.want !== '任' && face(c).sym !== o.want))) return false;
    p.s += o.take - o.give;
    t.s += o.give - o.take;
    if (o.card !== -1) t.hand.push(remove(p.hand, o.card));
    if (o.want) p.hand.push(remove(t.hand, c));
    log(g, name(p) + ' 與 ' + name(t) + ' 完成交易');
    return true;
  }
  const b = { a: p.i, t: t.i, id: o.id, type: o.id % 6, due: g.round + 1 };
  remove(p.pacts, b.id);
  p.r.signed = t.r.signed = true;
  if (b.type === 1) lose(g, p, 's', 1);
  if (b.type === 2) {
    lose(g, p, 's', 2);
    t.s += 2;
  }
  if (b.type === 3) Object.assign(b, { item: o.item, res: o.res, n: o.n });
  if (b.type === 4) {
    b.sym = face(o.card).sym;
    t.hand.push(remove(p.hand, o.card));
  }
  if (p.loc === 0 || t.loc === 0) {
    draw(g, p);
    draw(g, t);
  }
  g.bonds.push(b);
  log(g, name(p) + ' 與 ' + name(t) + ' 締結「' + deal(b.id).name + '」');
  return true;
}
function talk(g, p, m) {
  const { op } = m;
  if (op === 'ready') {
    p.ready = !p.ready;
    return true;
  }
  if (op === 'repay' || op === 'break') {
    const b = bonds(g, p).find((b) => b.id === m.id);
    if (!b) return false;
    if (op === 'break') finishBond(g, b, p);
    else if (b.type === 2 && b.t === p.i && p.s >= 2 && (g.version === '1.1' || g.round >= b.due))
      repay(g, b);
    else return false;
    return true;
  }
  if (op === 'offer') {
    const { t, id, card = -1, give = 0, take = 0, want = '', item, res, n } = m;
    const o = { a: p.i, t, id, card, give, take, want, item, res, n, num: ++g.serial };
    if (!validOffer(g, o)) return false;
    if (id !== -1) {
      delete o.give;
      delete o.take;
      delete o.want;
      if (id % 6 !== 4) delete o.card;
    }
    if (id % 6 !== 3) {
      delete o.item;
      delete o.res;
      delete o.n;
    }
    g.offers = g.offers.filter((x) => x.a !== p.i || x.t !== t);
    g.offers.push(o);
    p.ready = false;
    g.P[t].ready = false;
    return true;
  }
  const o = g.offers.find((x) => x.num === m.num);
  if (!o || !(o.t === p.i || o.a === p.i)) return false;
  if (op === 'accept') {
    if (o.t !== p.i || !accept(g, o, m.card)) return false;
  } else if (op !== 'decline') return false;
  remove(g.offers, o);
  return true;
}

// The same menu describes admissible private targets for bots and humans.
// Conditional actions remain plannable ahead of a move, resurrection or exchange.
function menu(g, p, slot, locked) {
  const out = [],
    others = g.P.filter((t) => t !== p),
    all = g.P;
  const add = (k, label, pr, data = {}) => out.push({ k, label, pr, ...data });
  const target = (k, label, pr, data, ts = others) =>
    ts.forEach((t) => add(k, label + ' → ' + name(t), pr, { ...data, t: t.i }));
  const walk = (k, pr) =>
    places.forEach((l, x) => add(k, (k === 'role' ? '流亡旅人・' : '探索・') + l.name, pr, { x }));
  const aim = (k, label, pr, data, id) => {
    if (id === 'C05') {
      for (const a of all)
        for (const b of all)
          if (a.i < b.i) add(k, label + '・' + name(a) + ' ⇄ ' + name(b), pr, { ...data, t: a.i, u: b.i });
    } else if (['C03', 'E02', 'C07', 'C06'].includes(id)) {
      for (const t of id === 'C06' ? all : others) {
        const ids = id === 'C07' ? t.fate : id === 'C06' ? t.bin : t.art;
        for (const x of ids)
          add(
            k,
            label + ' → ' + name(t) + '・' + (['C07', 'C06'].includes(id) ? face(x).name : relics[x].name),
            pr,
            { ...data, t: t.i, x }
          );
      }
    } else if (['D04', 'A10'].includes(id)) target(k, label, pr, data, all);
    else if (id === 'A07' || id === 'E03' || 'BCF'.includes(id[0])) target(k, label, pr, data);
    else add(k, label, pr, data);
  };
  for (const c of p.hand) {
    if (c === locked) continue;
    const f = face(c);
    add('weave', '編織・' + named(c), 2, { c });
    if (!p.final || !hostile(f.id) || p.final.path !== 0) aim('card', f.name, f.priority, { c }, f.id);
  }
  for (const x of ['b', 's', 'm']) add('rest', '休整・' + stat[x] + ' +' + (x === 'm' ? 1 : 2), 2, { x });
  add('draw', '冥想・抽 2 牌', 2);
  if (g.version === '1.2' && !p.final) add('pact', '尋求契約・抽 2 留 1', 2);
  if (!p.final) {
    walk('go', 4);
    add('home', '返回冥界入口', 4);
    places.forEach((l, x) => {
      if (!p.marks.includes(x)) add('trial', '試煉・' + l.name, 5, { x });
    });
    if (g.round <= 11 && p.retry !== g.round && p.ban < g.round)
      paths.forEach((l, x) => {
        if (qualify(g, p, x)) add('final', '終極試煉・' + l.name, 6, { x });
      });
  }
  if (!p.r.skill) {
    const r = roles[p.role];
    if (p.role === 1) {
      if (!slot) target('role', r.name, 1, {});
    } else if (p.role === 6) {
      if (!p.final) walk('role', 4);
    } else if (p.role === 7) {
      for (const c of p.hand) if (c !== locked) add('role', r.name + '・' + named(c), 2, { c });
    } else add('role', r.name, r.priority);
  }
  for (const item of p.art) {
    const r = relics[item];
    if (!r.priority || !usable(g, p, item)) continue;
    if (item === 3) {
      for (const src of p.bin)
        if (face(src).id[0] === 'A') aim('item', '鏡・' + face(src).name, 2, { item, src }, face(src).id);
    } else if (item === 5) add('item', r.name, 2, { item });
    else if (p.final?.path !== 0) target('item', r.name, 3, { item });
  }
  add('pass', '放棄行動', 7);
  return out;
}
function hostile(id) {
  return ('BCF'.includes(id[0]) && id !== 'C06') || ['E02', 'E03', 'cup', 'dog'].includes(id);
}
function enter(g, p, i, d = 0) {
  return (
    i === -1 ||
    [
      !p.b || bonds(g, p).length > 0,
      p.m + d >= 2,
      !p.b,
      p.m <= 2 + d,
      p.z <= 1 + d && !p.last,
      p.z + d >= 3,
      !p.b || p.z + d >= 5,
      p.art.filter((r) => open(g, p, r)).length >= 2,
    ][i]
  );
}
function move(g, p, x, explore = false) {
  p.loc = x;
  check(g, p);
  if (x < 0) return;
  if (!p.visited.includes(x)) {
    if (explore && passive(g, p, 6)) draw(g, p, 2);
    p.visited.push(x);
  }
  if (x === 0) for (const b of bonds(g, p)) if (b.type === 1 && b.t === p.i) finishBond(g, b);
}
function* explore(g, p, x, role) {
  if (p.final || x === p.loc || !enter(g, p, x, Number(role))) return false;
  const l = places[x],
    s = l.s + Number(g.event === 0 && !x) + (p.hex.B02 ? 2 : 0),
    m = l.m;
  const discount = Number(!p.r.travel && passive(g, p, 2)),
    coin = usable(g, p, 0);
  const choices = [];
  for (let use = 0; use <= Number(coin); use++) {
    if (use && discount >= s + m) continue;
    const d = Math.min(s + m, discount + use);
    for (let a = 0; a <= d; a++) {
      const b = d - a;
      if (a > s || b > m || p.s < s - a || p.m < m - b) continue;
      choices.push([
        { s: s - a, m: m - b, use },
        (use ? '使用金幣・' : '') + '付 ' + (s - a) + ' 靈魂、' + (m - b) + ' 記憶',
      ]);
    }
  }
  if (!choices.length) {
    if (p.hex.B02 && Math.max(0, s - 2 - p.s) + Math.max(0, m - p.m) <= discount + Number(coin)) {
      p.hit = true;
      p.source = p.hexSource?.B02;
    }
    return false;
  }
  const cost = choices.length === 1 ? choices[0][0] : yield* ask(p, '探索減免', choices);
  if (cost.use) g.items[0].used = g.round;
  p.r.travel = true;
  delete p.hex.B02;
  lose(g, p, 's', cost.s);
  lose(g, p, 'm', cost.m);
  const old = p.loc;
  move(g, p, x, true);
  if (p.hex.B07) {
    delete p.hex.B07;
    if (!p.sh.D03) {
      move(g, p, old);
      if (p.plan[1]?.k === 'trial') p.plan[1].disrupted = p.hexSource?.B07 ?? -1;
      log(g, '伊克西翁之輪使 ' + name(p) + ' 返回原地');
    }
  }
  return true;
}
function* court(g, p) {
  const votes = yield* group(
    g.P.filter((t) => t !== p).map((t) => ({
      i: t.i,
      title: name(p) + ' 接受審判・秘密表決',
      options: [
        [null, '棄權'],
        ...(t.s ? [[-1, '指控・付 1 靈魂']] : []),
        ...free(t).map((c) => [c, '辯護・棄 ' + named(c)]),
      ],
    }))
  );
  const blame = [],
    defend = [];
  for (const t of ordered(g)) {
    const v = votes[t.i];
    if (v == null) continue;
    if (v === -1) {
      lose(g, t, 's', 1);
      blame.push(t);
    } else {
      discard(t, v);
      defend.push(t);
    }
  }
  if (blame.length > defend.length) {
    lose(g, p, 's', 2);
    blame.forEach((t) => draw(g, t));
  } else {
    lose(g, p, 'z', 2);
    defend.forEach((t) => gain(g, t, 's', 1));
  }
  log(g, '審判結果・指控 ' + blame.length + '　辯護 ' + defend.length);
}
// Choose only sacrifices that still permit a complete payment, including the
// public-card constraint. Never spend partial costs on a failed trial.
function* sacrifice(p, syms) {
  const pool = [...p.fate, ...free(p)],
    taken = [];
  const enough = (cs, need, woven) => {
    if (
      cs.length < need.length ||
      (!woven && !cs.some((c) => p.fate.includes(c) && (need.includes(symbol(p, c)) || need.includes('*'))))
    )
      return false;
    return [...'智契犧'].every(
      (s) => cs.filter((c) => symbol(p, c) === s).length >= need.split(s).length - 1
    );
  };
  if (!enough(pool, syms, false)) return null;
  let woven = false;
  while (syms) {
    const s = syms[0];
    syms = syms.slice(1);
    const opts = pool.filter(
      (c) =>
        (s === '*' || symbol(p, c) === s) &&
        enough(
          pool.filter((x) => x !== c),
          syms,
          woven || p.fate.includes(c)
        )
    );
    if (!opts.length) return null;
    const c = yield* ask(
      p,
      '獻祭「' + (s === '*' ? '任意' : s) + '」・尚需 ' + (s + syms).replace('*', '任'),
      opts.map((c) => [
        c,
        (p.fate.includes(c) ? '命運區' : '手牌') + '・' + face(c).name + '（' + symbol(p, c) + '）',
      ])
    );
    woven ||= p.fate.includes(c);
    taken.push(remove(pool, c));
  }
  return taken;
}
function* trial(g, p, x, final) {
  const data = final ? paths[x] : places[x],
    unsealed = p.art.filter((r) => open(g, p, r));
  if (p.final) return false;
  if (final) {
    if (g.round > 11 || p.ban >= g.round || p.retry === g.round || !qualify(g, p, x)) return false;
  } else if (
    p.loc !== x ||
    p.marks.includes(x) ||
    p.sh.fork ||
    ![p.done > 0, !p.m, p.dead, p.lost, p.stayed, true, p.art.length, unsealed.length][x]
  )
    return false;
  const cost = final ? data.s : x === 2 ? 2 : 0;
  if (p.s < cost) return false;
  const chosen = yield* sacrifice(p, data.sym + (p.hex.B06 ? '*' : ''));
  if (!chosen) {
    if (p.hex.B06 && [...p.fate, ...free(p)].length >= data.sym.length && p.fate.length) {
      p.hit = true;
      p.source = p.hexSource?.B06;
    }
    return false;
  }
  delete p.hex.B06;
  lose(g, p, 's', cost);
  chosen.forEach((c) => discard(p, c));
  if (final) {
    p.loc = 8;
    p.final = { path: x, start: g.round, hp: 2 };
    log(g, name(p) + ' 進入生死之門・' + data.name + '，獲得兩層屏障');
    return true;
  }
  if (x === 3) gain(g, p, 'm', 3);
  if (x === 4) lose(g, p, 'z', 2);
  if (x === 5) yield* court(g, p);
  if (x === 6) giveBack(g, p, yield* ask(p, '獻祭一件神器', itemOptions(p.art)), true);
  if (x === 7) g.items[yield* ask(p, '封印一件神器至下輪末', itemOptions(unsealed))].seal = g.round + 1;
  p.marks.push(x);
  const vacant = !g.P.some((t) => t.art.includes(x)) && g.items[x].back <= g.round;
  log(g, name(p) + ' 取得' + data.name + '印記' + (vacant ? '與' + relics[x].name : ''));
  if (vacant) {
    p.art.push(x);
    yield* overflow(g, p);
  }
  for (const b of bonds(g, p)) if (b.type === 4 && b.t === p.i) finishBond(g, b);
  return true;
}
function* convert(g, p, n) {
  const opts = [];
  for (const a of ['b', 's', 'm'])
    if (p[a] >= 2)
      for (const b of ['b', 's', 'm'])
        if (a !== b) opts.push([[a, b], '付 2 ' + stat[a] + ' → ' + n + ' ' + stat[b]]);
  if (!opts.length) return false;
  const [a, b] = yield* ask(p, '資源轉換', opts);
  lose(g, p, a, 2);
  gain(g, p, b, n);
  return true;
}
function* retrieve(p, n, required = false, any = false) {
  for (let i = 0; i < n; i++) {
    const opts = cardOptions(p.bin.filter((c) => any || face(c).id[0] !== 'E'));
    if (!opts.length) return !required;
    if (!required) opts.push([-1, '完成']);
    const c = yield* ask(p, '從個人棄牌取回一張', opts);
    if (c === -1) break;
    p.hand.push(remove(p.bin, c));
  }
  return true;
}
function* resource(g, p, id, t) {
  switch (id) {
    case 'A01':
      gain(g, p, 'b', 3);
      break;
    case 'A02':
      gain(g, p, 's', 3);
      break;
    case 'A03':
      gain(g, p, 'm', 2);
      break;
    case 'A04':
      return yield* convert(g, p, 2);
    case 'A05':
      gain(g, p, 'b', 4, true);
      p.ban = g.round + 1;
      break;
    case 'A06':
      draw(g, p, 3);
      if (free(p).length) discard(p, yield* ask(p, '燈火・棄 1 手牌', cardOptions(free(p))));
      break;
    case 'A07':
      gain(g, p, 's', 2);
      gain(g, t, 's', 2);
      break;
    case 'A08':
      if (!p.pacts.length) return false;
      g.usedPacts.push(
        remove(
          p.pacts,
          yield* ask(
            p,
            '放棄一份未締結契約',
            p.pacts.map((c) => [c, deal(c).name])
          )
        )
      );
      gain(g, p, 'm', 2);
      gain(g, p, 's', 1);
      break;
    case 'A09':
      yield* retrieve(p, 2);
      break;
    case 'A10':
      if (p.s < 3 || (p !== t && (t.b || !(yield* ask(t, name(p) + ' 希望使你復生', yes))))) return false;
      lose(g, p, 's', 3);
      gain(g, t, 'b', 3, true);
      break;
  }
  return true;
}

// Only a disruption relevant to a reserved action can grant compensation.
// Track the source so a contract's own parties cannot void it as a third party.
function affected(g, p, a, id, x) {
  const walk = a.k === 'go' || (a.k === 'role' && p.role === 6);
  const trial = ['trial', 'final'].includes(a.k);
  if (id === 'B01') return a.k === 'role' || a.k === 'item';
  if (id === 'B02') return walk;
  if (id === 'B06' || id === 'C07') return trial;
  if (id === 'C02' || id === 'C05' || id === 'B07') return trial || walk;
  if (id === 'C01') return trial || walk;
  if (id === 'C03' || id === 'E02') return trial || walk || a.item === x;
  if (id === 'cup') return a.k === 'role';
  if (['B04', 'B05', 'B08', 'F01', 'F02', 'F03', 'dog', 'E03'].includes(id))
    return (
      trial ||
      walk ||
      a.k === 'item' ||
      a.k === 'role' ||
      (a.k === 'card' && ['A04', 'A10', 'E01', 'E02', 'E04', 'E05', 'F01'].includes(face(a.c).id))
    );
  return false;
}
function* defend(g, p, t, id, multi = false) {
  if (t === p) return false;
  const sh = t.sh,
    kind = id[0];
  if (sh.D01 && 'BC'.includes(kind)) {
    delete sh.D01;
    return true;
  }
  if (
    (sh.D06 && kind === 'B') ||
    (sh.D03 && ['C02', 'C05'].includes(id)) ||
    (sh.D04 && ['E02', 'C03'].includes(id)) ||
    (sh.D05 && id === 'C07')
  )
    return true;
  if (
    !multi &&
    usable(g, t, 7) &&
    /^[A-F]/.test(id) &&
    (yield* ask(t, '用隱形頭盔取消 ' + name(p) + ' 的「' + cards.find((f) => f.id === id).name + '」？', [
      [true, '使用頭盔'],
      [false, '保留'],
    ]))
  ) {
    g.items[7].used = g.round;
    return true;
  }
  if (t.final?.hp) {
    t.final.hp--;
    return true;
  }
  return false;
}
function* clearHex(p, n, optional) {
  for (let i = 0; i < n && Object.keys(p.hex).length; i++) {
    const opts = Object.keys(p.hex).map((k) => [k, cards.find((f) => f.id === k).name]);
    if (optional) opts.push([null, '完成']);
    const k = yield* ask(p, '解除詛咒', opts);
    if (!k) return;
    delete p.hex[k];
  }
}
function* loss(g, t, id) {
  const sets = {
    B04: ['m', 'hand', 2],
    B05: ['s', 'art', 2],
    B08: ['m', 'fate', 1],
    F03: ['s', 'm', 2],
    dog: ['s', 'fate', 2],
  };
  const [a, b, n] = sets[id];
  const sz = (k) => (k === 'hand' ? free(t).length : k === 'art' || k === 'fate' ? t[k].length : t[k]);
  const cost = (k) => (['art', 'fate'].includes(k) ? 1 : n);
  const both = [a, b].filter((k) => !((k === 'art' && t.sh.D04) || (k === 'fate' && t.sh.D05)));
  const ok = both.filter((k) => sz(k) >= cost(k));
  const options = (ok.length ? ok : both).map((k) => [
    k,
    stat[k]
      ? '失 ' + n + ' ' + stat[k]
      : { hand: '棄 2 手牌', art: '封印 1 神器', fate: '棄 1 命運區牌' }[k],
  ]);
  const k = options.length === 1 ? options[0][0] : yield* ask(t, '選擇承受的代價', options);
  if (!sz(k)) return;
  if (stat[k]) {
    if (k !== 'm' || !t.sh.D03) lose(g, t, k, n);
    return;
  }
  if (k === 'art') {
    const i = yield* ask(t, '指定神器', itemOptions(t.art));
    g.items[i].seal = Math.max(g.items[i].seal, g.round);
    check(g, t);
    return;
  }
  const available = k === 'hand' ? free(t) : t.fate.slice();
  for (let i = 0; i < cost(k) && available.length; i++)
    discard(t, remove(available, yield* ask(t, '選擇棄牌', cardOptions(available))));
}
function* effect(g, p, a, id) {
  const t = g.P[a.t],
    u = g.P[a.u],
    x = a.x;
  if (id[0] === 'A') return yield* resource(g, p, id, t);
  if (id[0] === 'D') {
    if (id === 'D02') p.r.armor = 3;
    else (t || p).sh[id] = true;
    if (id === 'D06') yield* clearHex(p, 2, true);
    return true;
  }
  if (id === 'C06') {
    if (
      !t.bin.includes(x) ||
      (p !== t && (t.sh.D05 || !(yield* ask(t, name(p) + ' 希望編織你的「' + face(x).name + '」', yes))))
    )
      return false;
    yield* weave(g, t, x, t.bin);
    return true;
  }
  if (
    (id === 'B05' && t.z < 5) ||
    (id === 'F01' && (!t.b || !p.b)) ||
    (id === 'C03' && !t.art.includes(x)) ||
    (id === 'C07' && !t.fate.includes(x)) ||
    (id === 'C05' && (t.final || u.final || !enter(g, t, u.loc) || !enter(g, u, t.loc))) ||
    (id === 'E02' && (!t.art.includes(x) || open(g, t, x))) ||
    (id === 'E01' && !p.b) ||
    (id === 'E05' && p.b < 3) ||
    (id === 'E04' && p.m < 2)
  )
    return false;
  if (id[0] === 'E') {
    const cost = id === 'E02' ? 2 - Number(p.loc === 6 && !p.r.taboo) : 0;
    if (p.s < cost) return false;
    p.r.taboo = true;
    lose(g, p, 's', cost);
    if (id === 'E04') lose(g, p, 'm', 2);
    if (id === 'E05') lose(g, p, 'b', 3);
    if (id === 'E01') lose(g, p, 'b', p.b);
    gain(g, p, 'z', ['E01', 'E03'].includes(id) ? 1 : 2);
  }
  if (id === 'dog') gain(g, p, 'z', 1);
  if (hostile(id)) {
    const targets = [t, u].filter((q) => q && q !== p);
    for (const q of targets)
      for (const b of bonds(g, p)) if (b.type === 0 && [b.a, b.t].includes(q.i)) finishBond(g, b, p);
    for (const q of targets)
      if (yield* defend(g, p, q, id, !!u)) {
        log(g, name(q) + ' 抵銷了 ' + name(p) + ' 的效果');
        return true;
      }
    for (const q of targets) {
      const planned = q.plan.filter(Boolean);

      for (const act of planned) if (affected(g, q, act, id, x)) act.disrupted = p.i;
    }
  }
  const before = t && [t.b, t.s, t.m];
  switch (id) {
    case 'B01':
    case 'B02':
    case 'B03':
    case 'B06':
    case 'B07':
      (t.hexSource ??= {})[id] = p.i;
      t.hex[id] = g.round + Number(['B02', 'B06', 'B07'].includes(id));
      break;
    case 'B04':
    case 'B05':
    case 'B08':
    case 'F03':
    case 'dog':
      yield* loss(g, t, id);
      break;
    case 'C01':
      t.sh.look = p.i;
      break;
    case 'C02':
      move(g, t, -1);
      t.sh.fork = true;
      break;
    case 'C03':
      g.items[x].seal = g.round + 1;
      check(g, t);
      break;
    case 'C04':
      p.insight = name(t) + ' 的第二行動・' + (t.plan[1] && !g.slot ? t.plan[1].label : '已揭示');
      draw(g, p);
      break;
    case 'C05': {
      const loc = t.loc;
      move(g, t, u.loc);
      move(g, u, loc);
      break;
    }
    case 'C07':
      discard(t, x);
      break;
    case 'C08':
      if (g.queue.includes(t)) {
        remove(g.queue, t);
        g.queue.push(t);
      }
      break;
    case 'E01':
      gain(g, p, 's', 3);
      break;
    case 'E02':
      p.art.push(remove(t.art, x));
      check(g, t);
      yield* overflow(g, p);
      break;
    case 'E03':
      gain(g, p, 's', lose(g, t, 's', 2));
      break;
    case 'E04':
      gain(g, p, 'b', 4, true);
      break;
    case 'E05':
      draw(g, p, 2, p.fate);
      yield* overflow(g, p);
      break;
    case 'F01':
      if (yield* damage(g, t, 3)) gain(g, p, 'z', 1);
      break;
    case 'F02':
      lose(g, t, 's', 2);
      break;
    case 'cup':
      t.r.silent = true;
      break;
  }
  if (t && t !== p) {
    if (t.b < before[0] || t.s < before[1] || t.m < before[2]) p.harm = true;
    for (const b of bonds(g, t)) {
      if (b.a === p.i || b.t === p.i) continue;
      if (
        (b.type === 3 &&
          ((b.a === t.i && id === 'E02' && x === b.item) ||
            (b.t === t.i && before['bsm'.indexOf(b.res)] >= b.n && t[b.res] < b.n))) ||
        (b.type === 2 && b.t === t.i && before[1] >= 2 && t.s < 2)
      )
        b.blocked = t.i;
    }
  }
  return true;
}
function* drawPact(g, p) {
  const hand = [];
  for (let i = 0; i < 2; i++) {
    if (!g.contracts.length) g.contracts = shuffle(g.usedPacts.splice(0));
    if (g.contracts.length) hand.push(g.contracts.pop());
  }
  if (!hand.length) return false;
  const modern = g.version === '1.2';
  const option = (c) => {
    const d = deal(c);
    return [
      c,
      modern
        ? (d.fate ? '命運・' : '普通・') +
          d.name +
          '　' +
          d.text +
          (c % 6 === 5 ? '須實際分擔才履約。' : '')
        : d.name,
    ];
  };
  const keep = yield* ask(p, '選擇一份契約', hand.map(option));
  p.pacts.push(remove(hand, keep));
  g.contracts.unshift(...hand);
  if (p.pacts.length > (modern ? 2 : 3)) {
    const drop = yield* ask(
      p,
      modern ? '契約上限兩張・放棄一份' : '契約上限三張・放棄一份',
      p.pacts.map(option)
    );
    g.usedPacts.push(remove(p.pacts, drop));
  }
  return true;
}
function* role(g, p, a) {
  switch (p.role) {
    case 0:
      gain(g, p, 'z', 2);
      gain(g, p, 's', 2);
      break;
    case 1: {
      if (g.slot) return false;
      const t = g.P[a.t];
      p.insight = name(t) + ' 的第二行動・' + t.plan[1].label;
      p.r.skill = true;
      p.plan[1] = yield* ask(
        p,
        p.insight + '。重排你的第二行動',
        menu(g, p, 1).map((x) => [x, x.label])
      );
      break;
    }
    case 2: {
      if (!free(p).length) return false;
      discard(p, yield* ask(p, '神墓盜賊・棄 1 手牌', cardOptions(free(p))));
      const temp = [];
      draw(g, p, 1, temp);
      const c = temp[0];
      if (c == null) break;
      p.sign[c] = yield* ask(
        p,
        '為「' + face(c).name + '」指定符號',
        [...'智犧契'].map((s) => [s, s])
      );
      yield* weave(g, p, c, temp);
      break;
    }
    case 3:
      if (p.b || !(yield* retrieve(p, 1, true))) return false;
      gain(g, p, 's', 1);
      break;
    case 4:
      return yield* convert(g, p, 3);
    case 5:
      return yield* drawPact(g, p);
    case 6:
      return yield* explore(g, p, a.x, true);
    case 7:
      if (p.b < 3) return false;
      lose(g, p, 'b', 3);
      gain(g, p, 's', 2);
      yield* weave(g, p, a.c);
      break;
  }
  return true;
}
function* artifact(g, p, a) {
  const i = a.item;
  if (!usable(g, p, i)) return false;
  const cost = Number((i === 1 || i === 3) && g.event !== 8);
  if (p.s < cost || (i === 3 && !p.bin.includes(a.src))) return false;
  p.s -= cost;
  let ok = true;
  if (i === 5) {
    lose(g, p, 'z', 2);
    gain(g, p, 's', 1);
  } else ok = yield* effect(g, p, a, i === 1 ? 'cup' : i === 6 ? 'dog' : face(a.src).id);
  if (ok) g.items[i].used = g.round;
  else p.s += cost;
  return ok;
}
function* beforeAction(g, p) {
  if (!p.r.local && p.m) {
    const opts = [[null, '略過']];
    if (p.loc === 1)
      for (const k of Object.keys(p.hex))
        for (let n = 1; n <= Math.min(2, p.m); n++)
          opts.push([{ k, n }, '付 ' + n + ' 記憶解除 ' + cards.find((f) => f.id === k).name]);
    if (p.loc === 5 && p.z) opts.push([{ n: 1 }, '付 1 記憶減 1 罪業']);
    if (opts.length > 1) {
      const use = yield* ask(p, '行動前・' + places[p.loc].name, opts);
      if (use) {
        lose(g, p, 'm', use.n);
        if (use.k) delete p.hex[use.k];
        else lose(g, p, 'z', 1);
        p.r.local = true;
      }
    }
  }
}
function* resolve(g, p, a) {
  const { k, x, c } = a;
  const id = k === 'card' ? face(c).id : k === 'item' ? [, 'cup', , , , , 'dog'][a.item] : null;
  if (c != null && !p.hand.includes(c)) return false;
  if (
    id &&
    hostile(id) &&
    (p.final?.path === 0 ||
      (p.loc === 4 && ['F01', 'F02', 'F03', 'E03', 'B04', 'B05', 'B08', 'dog', 'C01'].includes(id)))
  )
    return false;
  const walking = k === 'go' || (k === 'role' && p.role === 6);
  if ((walking || k === 'trial' || k === 'final') && p.sh.look != null && !p.sh.D03) {
    if (
      p.m < 2 ||
      !(yield* ask(p, '俄耳甫斯的回眸', [
        [true, '失 2 記憶並繼續'],
        [false, '取消行動'],
      ]))
    )
      return false;
    lose(g, p, 'm', 2);
    g.P[p.sh.look].harm = true;
  }
  if ((k === 'item' || k === 'role') && p.hex.B01) {
    delete p.hex.B01;
    p.hit = true;
    return false;
  }
  switch (k) {
    case 'rest':
      if (x !== 'm' || p.m) gain(g, p, x, x === 'm' ? 1 : 2);
      return true;
    case 'pact':
      return g.version === '1.2' && !p.final && (yield* drawPact(g, p));
    case 'draw':
      draw(g, p, 2);
      return true;
    case 'home':
      if (p.final) return false;
      move(g, p, -1);
      return true;
    case 'go':
      return yield* explore(g, p, x, false);
    case 'trial':
    case 'final':
      return yield* trial(g, p, x, k === 'final');
    case 'weave':
      yield* weave(g, p, c);
      return true;
    case 'role':
      if (!active(p) || p.r.skill) return false;
      if (!(yield* role(g, p, a))) return false;
      p.r.skill = true;
      return true;
    case 'item':
      return yield* artifact(g, p, a);
    case 'card':
      if (!(yield* effect(g, p, a, id))) return false;
      discard(p, c);
      return true;
    default:
      return true;
  }
}

function* dawn(g) {
  g.event = g.events.pop();
  g.phase = 'event';
  g.reveal = [];
  g.slot = -1;
  log(g, '命運揭示・' + events[g.event].name);
  for (const p of g.P) {
    p.ready = false;
    p.insight = '';
    p.hit = false;
    p.r = {};
    p.sh = {};
  }
  const order = ordered(g),
    e = g.event;
  const replies = yield* group(
    order.map((p) => {
      let options = [];
      if (e === 5)
        options = [
          ['b', '恢復 2 肉身，可復生'],
          ['m', '恢復 1 記憶'],
        ];
      if (e === 7) options = cardOptions(p.hand);
      if (e === 10)
        options = [
          ['z', '減 1 罪業'],
          ['s', '恢復 1 靈魂'],
        ];
      if (e === 11 && p.hand.length) options = [...cardOptions(p.hand), [null, '不編織']];
      return { i: p.i, title: events[e].name + '・' + events[e].text, options };
    })
  );
  for (const p of order) {
    const c = replies[p.i];
    if (e === 1) lose(g, p, 'm', 1);
    if (e === 2 && p.z >= 5) yield* damage(g, p, 2, true);
    if (e === 3 && !p.b) gain(g, p, 's', 2);
    if (e === 5) heal(g, p, c);
    if (e === 7 && c != null) g.P[(p.i + 1) % g.P.length].hand.push(remove(p.hand, c));
    if (e === 9 && p.z >= 3) draw(g, p, 2);
    if (e === 10) c === 'z' ? lose(g, p, 'z', 1) : gain(g, p, 's', 1);
    if (e === 11 && c != null) yield* weave(g, p, c);
  }
  for (const p of order) {
    draw(g, p, 2);
    if (open(g, p, 2))
      p.r.copy = yield* ask(
        p,
        '無名者面具・複製被動',
        g.P.filter((t) => t !== p).map((t) => [t.role, name(t) + '・' + roles[t.role].passive])
      );
  }
}
function* dusk(g) {
  g.phase = 'end';
  const order = ordered(g);
  for (const p of order) {
    if (p.loc === 2) gain(g, p, 's', 2);
    if (p.loc === 3) gain(g, p, 'm', 1);
    if (p.loc === 4) {
      p.stayed = true;
      heal(
        g,
        p,
        yield* ask(p, '極樂淨土・輪末恢復', [
          ['b', '恢復 2 肉身，可復生'],
          ['m', '恢復 1 記憶'],
        ])
      );
    }
    if (p.loc === 7) yield* retrieve(p, 1, true, true);
  }
  for (const b of [...g.bonds])
    if (b.due <= g.round) {
      const t = g.P[b.t];
      if (b.met || [0, 5].includes(b.type)) finishBond(g, b);
      else if (
        b.type === 2 &&
        t.s >= 2 &&
        (yield* ask(t, '靈魂借貸到期', [
          [true, '歸還 2 靈魂'],
          [false, '違約'],
        ]))
      )
        repay(g, b);
      else finishBond(g, b, b.blocked === t.i ? 'void' : t);
    }
  for (const p of order) {
    if (g.round >= 4) lose(g, p, 's', 1);
    if (g.round >= 7) lose(g, p, 'm', 1);
    if (g.round >= 10) lose(g, p, 'b', 1);
    if (p.z === 10) lose(g, p, 'm', 1);
  }
  g.history.push({
    round: g.round,
    event: g.event,
    ms: Date.now() - g.started,
    seats: g.P.map((p) => [
      p.b,
      p.s,
      p.m,
      p.z,
      p.marks.length,
      p.done,
      p.final?.path ?? -1,
      redemptionCount(g, p),
    ]),
  });
  const winners = order
    .filter((p) => p.final && p.final.start < g.round)
    .sort((a, b) => a.final.start - b.final.start);
  if (winners.length || g.round === 12) {
    g.phase = 'over';
    g.winners = winners.slice(0, 1).map((p) => p.pid);
    log(g, winners.length ? name(winners[0]) + ' 走過生死之門，重返人間' : '生死之門已關閉，全員留在冥界');
    return;
  }
  for (const p of order) {
    for (const k of Object.keys(p.hex)) if (p.hex[k] <= g.round) delete p.hex[k];
    p.last = p.harm;
    p.harm = false;
    while (p.hand.length > 7)
      discard(
        p,
        yield* ask(p, '輪末手牌上限七張・還需棄 ' + (p.hand.length - 7) + ' 張', cardOptions(p.hand))
      );
  }
  g.first = (g.first + 1) % g.P.length;
  g.round++;
}
function* play(g) {
  while (g.phase !== 'over') {
    yield* dawn(g);
    g.phase = 'talk';
    for (const b of [...g.bonds]) if (b.met && b.due <= g.round) finishBond(g, b);
    for (const b of [...g.bonds]) if (b.type === 3 && b.due === g.round) yield* exchange(g, b);
    g.until = Date.now() + 90000;
    yield { kind: 'talk', requests: [] };
    g.offers = [];
    g.phase = 'plan';
    g.until = 0;
    const plans = yield* group(
      g.P.map((p) => ({ i: p.i, title: '暗置兩項行動', options: menu(g, p, 0) })),
      'plan'
    );
    for (const p of g.P) p.plan = plans[p.i];
    g.phase = 'act';
    for (const slot of [0, 1]) {
      g.slot = slot;
      g.queue = ordered(g, g.event === 4).sort((p, q) => p.plan[slot].pr - q.plan[slot].pr);
      g.reveal = g.queue.map((p) => ({ i: p.i, label: p.plan[slot].label, pr: p.plan[slot].pr }));
      log(g, '第' + (slot ? '二' : '一') + '行動揭示');
      g.until = Date.now() + 5500;
      yield* group(
        g.P.map((p) => ({ i: p.i, title: '命運揭示', options: [[true, '繼續結算']] })),
        'reveal'
      );
      g.until = 0;
      while (g.queue.length) {
        const p = g.queue.shift(),
          a = p.plan[slot];
        g.current = p.i;
        yield* beforeAction(g, p);
        const ok = yield* resolve(g, p, a);
        p.plan[slot] = null;
        const disrupted = p.hit || a.disrupted != null;
        const refund = !ok && disrupted && !p.r.refund;
        if (refund) {
          p.r.refund = true;
          draw(g, p);
        }
        if (!ok && disrupted)
          for (const b of bonds(g, p)) {
            if (
              b.a !== (a.disrupted ?? p.source) &&
              b.t === p.i &&
              ((b.type === 4 && a.k === 'trial') ||
                (b.type === 1 && a.x === 0 && (a.k === 'go' || (a.k === 'role' && p.role === 6))))
            )
              b.blocked = p.i;
          }
        p.hit = false;
        p.source = null;
        log(g, name(p) + '・' + a.label + (ok ? '' : refund ? ' 失敗，補抽 1 牌' : ' 未能發動'));
      }
      for (const p of g.P) p.sh = {};
      g.current = null;
    }
    yield* dusk(g);
  }
}
function advance(g) {
  clearTimeout(g.revealTimer);
  const step = g.flow.next(g.answers);
  g.ask = step.value;
  g.answers = {};
  g.rev++;
  if (g.ask?.kind === 'reveal') {
    const rev = g.rev;
    g.revealTimer = setTimeout(
      () => {
        if (g.stopped || g.rev !== rev) return;
        advance(g);
        g.ctx.broadcast();
        schedule(g);
      },
      Math.max(0, g.until - Date.now())
    ).unref();
  }
}
function cleanSettings(patch, base) {
  const valid = (v) => ['1.1', '1.2'].includes(v);
  return { version: valid(patch?.version) ? patch.version : valid(base?.version) ? base.version : '1.2' };
}
function start(ctx, settings) {
  const roles = shuffle(series(8));
  const P = ctx.onlineIds().map((pid, i) => ({
    pid,
    i,
    role: roles.pop(),
    loc: -1,
    b: 10,
    s: 5,
    m: 5,
    z: 0,
    done: 0,
    partners: [],
    ban: 0,
    hand: [],
    fate: [],
    art: [],
    marks: [],
    bin: [],
    pacts: [],
    plan: [],
    sign: {},
    hex: {},
    visited: [],
    sh: {},
    r: {},
  }));
  const g = {
    id: 'moira',
    version: cleanSettings(settings).version,
    ctx,
    P,
    deck: shuffle(series(80)),
    events: shuffle(series(12)),
    contracts: shuffle(series(12)),
    usedPacts: [],
    round: 1,
    first: Math.floor(Math.random() * P.length),
    items: series(8).map(() => ({ seal: 0, used: 0, back: 0 })),
    started: Date.now(),
    log: [],
    offers: [],
    bonds: [],
    rev: 0,
    serial: 0,
    winners: [],
    history: [],
    answers: {},
  };
  for (const p of P) {
    draw(g, p, 5);
    if (g.version === '1.1') p.pacts.push(g.contracts.pop());
  }
  g.flow = play(g);
  advance(g);
  return g;
}
function view(g, pid) {
  const me = g.P.find((p) => p.pid === pid),
    i = me?.i;
  const q = g.ask?.requests.find((q) => q.i === i),
    kind = g.ask?.kind;
  const pending = !!q && !(i in g.answers);
  const v = {
    id: g.id,
    version: g.version,
    phase: g.phase,
    kind,
    rev: g.rev,
    round: g.round,
    first: g.first,
    event: g.event,
    slot: g.slot,
    me: i,
    until: g.until,
    count: g.deck.length,
    items: g.items,
    log: g.log,
    history: g.history,
    bonds: g.bonds,
    reveal: g.reveal,
    current: g.current,
    winners: g.winners,
    offers: g.offers.filter((o) => o.t === i || o.a === i),
    P: g.P.map((p) => ({
      i: p.i,
      pid: p.pid,
      role: p.role,
      b: p.b,
      s: p.s,
      m: p.m,
      z: p.z,
      dead: p.dead,
      lost: p.lost,
      loc: p.loc,
      art: p.art,
      marks: p.marks,
      bin: p.bin,
      fate: p.fate,
      sign: p.sign,
      hex: p.hex,
      done: p.done,
      partners: p.partners,
      final: p.final,
      ban: p.ban,
      stayed: p.stayed,
      silent: p.r.silent,
      sh: p.sh,
      armor: p.r.armor,
      last: p.last,
      handSize: p.hand.length,
      contracts: p.pacts.length,
      signed: p.r.signed,
      ready: kind === 'talk' ? p.ready : !g.ask?.requests.some((x) => x.i === p.i) || p.i in g.answers,
    })),
  };
  if (me) {
    Object.assign(v, {
      hand: me.hand,
      pacts: me.pacts,
      insight: me.insight,
      copy: me.r.copy,
      next: kind === 'talk' && passive(g, me, 1) ? g.events.at(-1) : undefined,
      plan: kind === 'plan' ? g.answers[i] : me.plan,
      gates: places.map((_, x) => enter(g, me, x)),
      qualified: paths.map((_, x) => qualify(g, me, x)),
    });
    if (pending) {
      v.title = q.title;
      if (kind === 'plan') v.menus = [q.options, menu(g, me, 1)];
      else v.options = q.options.map((o) => o[1]);
    }
  }
  return v;
}
const fail = () => ({ ok: false, error: '此選擇已失效，請確認目前階段與資源。' });
function pick(g, pid, m) {
  const p = g.P.find((t) => t.pid === pid);
  if (!p || !g.ask || !m || m.rev !== g.rev) return fail();
  const i = p.i;
  if (g.ask.kind === 'talk') {
    if (!talk(g, p, m)) return fail();
    g.offers = g.offers.filter((o) => validOffer(g, o));
    if (g.P.every((q) => q.ready)) advance(g);
  } else {
    const q = g.ask.requests.find((r) => r.i === i);
    if (!q || i in g.answers) return fail();
    if (g.ask.kind === 'plan') {
      if (!Number.isInteger(m.a) || !Number.isInteger(m.b)) return fail();
      const a = q.options[m.a],
        b = menu(g, p, 1)[m.b];
      if (
        !a ||
        !b ||
        (a.c != null && a.c === b.c) ||
        (a.k === 'role' && b.k === 'role') ||
        (a.item != null && a.item === b.item)
      )
        return fail();
      g.answers[i] = [a, b];
    } else {
      if (!Number.isInteger(m.choice) || !q.options[m.choice]) return fail();
      g.answers[i] = q.options[m.choice][0];
    }
    if (g.ask.requests.every((x) => x.i in g.answers)) advance(g);
  }
  g.ctx.broadcast();
  schedule(g);
  return { ok: true };
}
function schedule(g) {
  clearTimeout(g.timer);
  if (!g.ask || g.stopped) return;
  const on = g.ctx.onlineIds();
  const absent = g.P.filter((p) => !on.includes(p.pid));
  if (on.some((id) => !g.ctx.isBot?.(id)) && absent.some((p) => bot(g, p.pid)))
    g.timer = setTimeout(() => {
      for (const p of absent) {
        if (g.stopped || g.ctx.onlineIds().includes(p.pid)) continue;
        const action = bot(g, p.pid);
        if (action) pick(g, p.pid, action.move);
      }
    }, 3500).unref();
}
function stop(g) {
  g.stopped = true;
  clearTimeout(g.timer);
  clearTimeout(g.revealTimer);
  g.flow.return();
  g.ask = null;
}
function bot(g, pid) {
  const v = view(g, pid);
  if (v.me == null) return null;
  const move = require('./practice')(v);
  return move ? { move: { ...move, rev: v.rev }, delay: v.kind === 'plan' ? 850 : 420 } : null;
}
module.exports = {
  name: '逆命者：冥界',
  minPlayers: 3,
  defaults: () => cleanSettings(),
  cleanSettings,
  canStart: (_, n) => (n < 3 || n > 6 ? '需要 3 至 6 位玩家。' : null),
  start,
  view,
  pick,
  bot,
  stop,
  playerJoined: schedule,
  playersChanged: schedule,
  result: (g) => (g.winners.length ? g.winners : null),
  rules: {
    menu,
    enter,
    qualify,
    move,
    draw,
    resolve,
    lose,
    gain,
    sacrifice,
    finishBond,
    dusk,
    dawn,
    free,
    ordered,
    check,
    accept,
  },
};
