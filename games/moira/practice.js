'use strict';
// Practice players receive exactly the same projection as a connected seat.
const { cards, pacts } = require('./cards');
const card = (c) => cards[c % 40];
// Offer a joint trial to a seat with a plausible nearby trial. Use only
// public information about the target, including location and trial marks.
const pactRank = [0, 4, 5, 1, 2, 3];
const partner = (b, p) => (b.a === p.i ? b.t : b.a);
const pendingFate = (b) => b.type === 0 || b.type === 4 || b.shared;
function negotiate(v, p, other, mine) {
  const ready = { op: 'ready' };
  if (
    v.event === 6 ||
    p.signed ||
    mine.length >= 2 ||
    p.final ||
    v.round === 12 ||
    v.offers.some((o) => o.a === p.i)
  )
    return ready;
  const partners = new Set([...p.partners, ...mine.filter(pendingFate).map((b) => partner(b, p))]);
  const available = other.filter(
    (t) => !t.signed && !t.final && v.bonds.filter((b) => [b.a, b.t].includes(t.i)).length < 2
  );
  for (const type of pactRank) {
    const id = v.pacts.find((c) => c % 6 === type);
    if (id == null || type === 3 || (type === 1 && !p.s) || (type === 2 && p.s < 2)) continue;
    const candidates = available.filter((t) => !pacts[type].fate || !partners.has(t.i));
    if (type === 4) {
      for (const t of candidates) {
        const sym =
          t.loc === 4 && !t.marks.includes(4)
            ? '契'
            : t.loc === 2 && !t.marks.includes(2) && !t.b
              ? '犧'
              : t.loc === 3 && t.lost && !t.marks.includes(3)
                ? '智'
                : t.loc === 5 && !t.marks.includes(5)
                  ? '契'
                  : null;
        const gift = v.hand.find((c) => card(c).sym === sym);
        if (gift != null) return { op: 'offer', id, t: t.i, card: gift };
      }
      continue;
    }
    const to = candidates.find(
      (t) => (type !== 1 || (t.s >= 2 && t.loc !== 0)) && (type !== 2 || t.s <= 6)
    );
    if (to) return { op: 'offer', id, t: to.i };
  }
  return ready;
}
module.exports = function practice(v) {
  const p = v.P[v.me],
    other = v.P.filter((t) => t !== p),
    myBonds = v.bonds.filter((b) => [b.a, b.t].includes(p.i));
  if (v.kind === 'talk') {
    const o = v.offers.find((o) => o.t === p.i);
    if (o) {
      const match = v.hand.find((c) => o.want === '任' || card(c).sym === o.want);
      const no =
        (o.id === -1 && (o.take > o.give || (o.want && (match == null || o.card === -1)))) ||
        (o.id % 6 === 3 && o.n > p[o.res]) ||
        (o.id % 6 === 1 && p.s < 2);
      return { op: no ? 'decline' : 'accept', num: o.num, card: match };
    }
    const loan = myBonds.find(
      (b) => b.t === p.i && b.type === 2 && p.s >= 2 && (v.version === '1.1' || b.due <= v.round)
    );
    if (loan) return { op: 'repay', id: loan.id };
    if (p.ready) return;
    if (v.version === '1.2') return negotiate(v, p, other, myBonds);
    const id = v.pacts.find(
      (c) => [0, 5, 2, 1].includes(c % 6) && (c % 6 !== 2 || p.s >= 2) && (c % 6 !== 1 || p.s)
    );
    const to = other.find(
      (t) =>
        !t.signed &&
        !t.ready &&
        !t.final &&
        !v.offers.some((o) => o.a === p.i) &&
        v.bonds.filter((b) => [b.a, b.t].includes(t.i)).length < 2 &&
        (id % 6 !== 2 || t.s <= 6)
    );
    if (id != null && to && v.event !== 6 && !p.signed && myBonds.length < 2 && p.done < 2)
      return { op: 'offer', t: to.i, id };
    return { op: 'ready' };
  }
  if (v.options) {
    const prefer = (s) =>
      Math.max(
        0,
        v.options.findIndex((o) => o.includes(s))
      );
    let choice = 0;
    if (v.version === '1.2' && (v.title === '選擇一份契約' || v.title.startsWith('契約上限'))) {
      const rank = v.options.map((label) => pactRank.findIndex((id) => label.includes(pacts[id].name)));
      return {
        choice: rank.indexOf(v.title.startsWith('契約上限') ? Math.max(...rank) : Math.min(...rank)),
      };
    }
    if (v.title.includes('極樂淨土') || v.title.includes('冥后降臨'))
      choice = p.b && p.m <= 5 && !p.marks.includes(2) ? 1 : 0;
    if (v.title.includes('無聲審判')) choice = p.z && p.z < 3 ? 0 : 1;
    if (v.title.includes('指定符號')) choice = prefer(p.z >= 3 ? '犧' : '契');
    if (v.title.includes('手牌上限')) choice = prefer(p.dead ? '契' : p.z >= 3 ? '智' : '犧');
    if (v.title.includes('減免')) choice = v.options.length - 1;
    if (v.title.includes('審判・')) choice = prefer('辯護');
    return { choice };
  }
  if (!v.menus) return;
  const used = [],
    sealed = p.art.every((i) => v.items[i].seal >= v.round);
  const has = (sym, n) =>
    [...v.hand, ...p.fate].filter((c) => (p.sign[c] || card(c).sym) === sym).length >= n;
  const can = (sym, n) => has(sym, n) && p.fate.some((c) => (p.sign[c] || card(c).sym) === sym);
  const duty = myBonds.some((b) => b.t === p.i && b.type === 1 && !b.met);
  const plan = (actions, slot) => {
    const options = actions.filter((a) =>
      used.every(
        (u) =>
          !(
            (u.c != null && u.c === a.c) ||
            (u.k === 'role' && a.k === 'role') ||
            (u.item != null && u.item === a.item)
          )
      )
    );
    const find = (k, x) => options.find((a) => a.k === k && (x == null || a.x === x));
    const play = (id) =>
      options.find((a) => a.k === 'card' && card(a.c).id === id && (!a.t || a.t !== p.i || id === 'A10'));
    const woven = (s) => options.find((a) => a.k === 'weave' && card(a.c).sym === s);
    const first = used[0],
      loc = first?.k === 'go' ? first.x : p.loc;
    const spirit = () => play('A02') || play('A07') || find('rest', 's');
    const memory = () => play('A03') || (p.m ? find('rest', 'm') : null);
    const flesh = () => play('A01') || find('rest', 'b');
    if (p.final || first?.k === 'final') {
      if (p.m <= 4 && p.final?.path !== 1) return memory() || find('draw');
      if (p.b < 9) return flesh();
      return play('D01') || play('D04') || spirit();
    }
    // A broken life thread opens a third route. Reserve one public symbol,
    // travel while dead, and only then restore the body and seek the spring.
    if (!p.dead && !slot && v.round <= 5 && play('E01')) return play('E01');
    if (first?.k === 'card' && card(first.c).id === 'E01') return find('go', 2);
    if (!p.b && !p.marks.includes(2)) {
      if (loc !== 2) return find('go', 2);
      if (p.s < 2) return spirit();
      if ((can('犧', 1) && first?.k !== 'trial') || (first?.k === 'weave' && card(first.c).sym === '犧'))
        return find('trial', 2);
      return woven('犧') || find('draw');
    }
    if (!p.b) {
      const revive =
        play('A05') ||
        (p.m >= 2 && play('E04')) ||
        (p.s >= 3 && options.find((a) => a.k === 'card' && card(a.c).id === 'A10' && a.t === p.i));
      if (revive) return revive;
      if (v.gates[4] && p.s && loc !== 4) return find('go', 4);
      if (p.s < 3) return spirit();
      return find('draw');
    }
    if (p.marks.includes(2) && p.dead) {
      if (p.b <= 3 && v.round >= 8) return flesh();
      if (p.s < 2) return spirit();
      if (!p.lost) {
        if (p.m === 1) return find('rest', 'm');
        if (loc === 1) return find('home');
        return find('go', 1);
      }
      if (!p.marks.includes(3)) {
        if (loc !== 3 && p.m <= 2) return find('go', 3);
        if (loc !== 3) return loc === 1 ? find('home') : find('go', 1);
        if (can('智', 2) && first?.k !== 'trial') return find('trial', 3);
        return woven('智') || find('draw');
      }
      if (p.m < 5) return memory() || find('draw');
      if (find('final')) return find('final');
      if (!has('智', 2) || (!can('智', 1) && !can('犧', 1))) return woven('智') || find('draw');
      if (!has('犧', 1)) return woven('犧') || find('draw');
      return spirit();
    }
    if (!p.m && play('A03')) return play('A03');
    if (duty && loc !== 0 && p.s >= 1 + (v.event === 0)) return find('go', 0);
    if (find('final') && p.s >= 3 && !slot) return find('final');
    const modern = v.version === '1.2';
    const pledged = new Set([...p.partners, ...myBonds.filter(pendingFate).map((b) => partner(b, p))]).size;
    if (
      modern &&
      !slot &&
      p.role !== 0 &&
      p.z < 3 &&
      v.round <= 6 &&
      pledged < 2 &&
      !v.pacts.some((c) => c % 6 === 0) &&
      !(v.pacts.some((c) => c % 6 === 4) && v.round <= 2) &&
      !(loc === 4 && p.stayed && !p.marks.includes(4) && can('契', 2))
    )
      return find('pact');
    const redirect = modern ? pledged < 2 && v.round >= 7 : p.done < 2 && v.round >= 5;
    if (p.z >= 3 || p.role === 0 || redirect) {
      if (p.b < 4 && v.round >= 7) return flesh();
      if (p.z < 7 && loc !== 4) {
        const raise =
          (p.role === 0 && p.m && find('role')) ||
          (p.b >= 4 && play('E05')) ||
          (p.m >= 3 && play('E04')) ||
          play('E03') ||
          options.find((a) => a.k === 'card' && card(a.c).id === 'F01' && v.P[a.t].b);
        if (raise) return raise;
      }
      if (!p.art.length && !p.marks.includes(5) && v.gates[5]) {
        if (!p.s) return spirit();
        if (loc !== 5) return find('go', 5);
        if (((can('智', 1) && has('契', 1)) || (can('契', 1) && has('智', 1))) && first?.k !== 'trial')
          return find('trial', 5);
        return woven('智') || woven('契') || find('draw');
      }
      if (!p.marks.includes(6) && v.gates[6] && p.art.length) {
        if (p.s < 2) return spirit();
        if (loc !== 6) return find('go', 6);
        if (can('犧', 2) && first?.k !== 'trial') return find('trial', 6);
        return woven('犧') || find('draw');
      }
      if (!can('犧', 3)) return woven('犧') || find('draw');
    }
    if (!p.marks.includes(4) && v.gates[4]) {
      if (!p.s) return spirit();
      if (loc !== 4) return find('go', 4);
      if (p.stayed && can('契', 2) && first?.k !== 'trial') return find('trial', 4);
      return woven('契') || (p.s < 4 ? spirit() : find('draw'));
    }
    if (sealed && p.done && !p.marks.includes(0) && v.gates[0]) {
      if (p.s < 2) return spirit();
      if (loc !== 0) return find('go', 0);
      if (can('契', 1) && first?.k !== 'trial') return find('trial', 0);
      return woven('契') || find('draw');
    }
    if (p.s < 4) return spirit();
    if (p.m <= 4 && p.m) return memory();
    if (!can('契', 2)) return woven('契') || find('draw');
    if (!has('智', 1)) return find('draw');
    return find('final') || find('draw');
  };
  const [a, b] = v.menus.map((actions, slot) => {
    const x = plan(actions, slot) || actions.find((x) => x.k === 'draw');
    used.push(x);
    return actions.indexOf(x);
  });
  return { a, b };
};
