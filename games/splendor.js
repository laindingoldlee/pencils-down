'use strict';

const { randomInt, randomUUID } = require('node:crypto');
const { cards, nobles } = require('./splendor-deck');
const { sum, zero, owed, payment, canBuy, qualifies, takes } = require('../public/games/splendor/rules');
const fail = error => ({ ok: false, error });
const defaults = () => ({ first: '' });
function cleanSettings(patch, old = defaults()) {
  const id = patch.first;
  return { first: id === '' || (typeof id === 'string' && /^[a-z0-9]{8,32}$/.test(id)) ? id : old.first };
}
function canStart(settings, n) {
  if (n < 2 || n > 4) return 'Splendor needs 2–4 players, including bots.';
}
function shuffle(list) {
  const copy = list.slice();
  for (let i = copy.length - 1; i > 0; i--) {
    const j = randomInt(i + 1);
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function start(ctx, settings) {
  const order = ctx.onlineIds();
  const first = Math.max(0, order.indexOf(settings.first));
  const seats = order.slice(first).concat(order.slice(0, first));
  const decks = cards.map(shuffle);
  const portraits = shuffle([0,1,2,3,4,5]);
  return {
    ctx, id: 'splendor', match: randomUUID(), rev: 0, phase: 'play',
    players: seats.map((pid, i) => ({
      pid, portrait: portraits[i], chips: zero(), bonus: [0,0,0,0,0],
      score: 0, bought: [], visits: [], hand: []
    })),
    bank: Array(5).fill([0,0,4,5,7][seats.length]).concat(5),
    decks, market: decks.map(d => d.splice(0, 4)),
    nobles: shuffle(nobles).slice(0, seats.length + 1),
    turn: 0, round: 1, finalRound: false, winners: [], history: []
  };
}

// A blind reservation never appears in another seat's view, including the log.
// Only the number and tier of reserved cards are public.
function view(g, pid) {
  const { id, match, rev, phase, bank, market, nobles, turn, round, finalRound, winners, history } = g;
  return {
    id, match, rev, phase, bank, market, nobles, turn, round, finalRound, winners, history,
    remaining: g.decks.map(d => d.length),
    canPass: phase === 'play' && stuck(g, g.players[turn]),
    players: g.players.map(p => ({ ...p, hand: p.pid === pid ? p.hand : p.hand.map(c => ({ level: c.level })) }))
  };
}
function stuck(g, p) {
  if (g.bank.slice(0, 5).some(Boolean)) return false;
  if (p.hand.length < 3 && (g.market.flat().some(Boolean) || g.decks.some(d => d.length))) return false;
  return !p.hand.concat(g.market.flat()).some(c => c && canBuy(p, c));
}
function transfer(g, p, amounts, sign) {
  amounts.forEach((n, i) => {
    g.bank[i] -= sign * n;
    p.chips[i] += sign * n;
  });
}
function validSpend(p, amounts) {
  return Array.isArray(amounts) && amounts.length === 6 &&
    p.chips.every((n, i) => Number.isInteger(amounts[i]) && amounts[i] >= 0 && amounts[i] <= n);
}

function finishTurn(g, p) {
  if (p.score >= 15) g.finalRound = true;
  g.phase = 'play';
  if (++g.turn < g.players.length) return;
  g.turn = 0;
  if (!g.finalRound) { g.round++; return; }
  g.phase = 'final';
  const best = Math.max(...g.players.map(q => q.score));
  const leaders = g.players.filter(q => q.score === best);
  const fewest = Math.min(...leaders.map(q => q.bought.length));
  g.winners = leaders.filter(q => q.bought.length === fewest).map(q => q.pid);
}
function visit(g, p, noble, event) {
  g.nobles.splice(g.nobles.indexOf(noble), 1);
  p.visits.push(noble);
  p.score += noble.points;
  event.visit = noble.id;
  finishTurn(g, p);
}
function settle(g, p, event) {
  if (sum(p.chips) > 10) { g.phase = 'return'; return; }
  const eligible = g.nobles.filter(n => qualifies(p, n));
  if (eligible.length > 1) g.phase = 'noble';
  else if (eligible.length === 1) visit(g, p, eligible[0], event);
  else finishTurn(g, p);
}

function pick(g, pid, m) {
  if (!m || m.match !== g.match || m.rev !== g.rev || g.phase === 'final') return fail('The table has changed.');
  const p = g.players[g.turn];
  if (m.action === 'cover') {
    if (!g.ctx.isHost(pid) || g.ctx.onlineIds().includes(p.pid)) return fail('Only an absent seat can be covered.');
    const plan = bot(g, p.pid);
    return plan ? pick(g, p.pid, plan.move) : fail('No move available.');
  }
  if (p.pid !== pid) return fail('Wait for your turn.');
  const event = { pid, action: m.action, round: g.round };
  if (g.phase === 'return') {
    if (m.action !== 'return' || !validSpend(p, m.amounts) || sum(p.chips) - sum(m.amounts) !== 10)
      return fail('Return exactly the excess chips, including gold if you wish.');
    transfer(g, p, m.amounts, -1);
    event.amounts = m.amounts;
  } else if (g.phase === 'noble') {
    const noble = g.nobles.find(n => n.id === m.id);
    if (m.action !== 'noble' || !noble || !qualifies(p, noble)) return fail('Choose an eligible noble.');
    visit(g, p, noble, event);
  } else if (m.action === 'take') {
    if (!Array.isArray(m.colors) || !takes(g.bank).some(row =>
      row.length === m.colors.length && row.every((v, i) => v === m.colors[i])))
      return fail('Choose different colours or take a pair from a stack of four or more.');
    event.amounts = zero();
    for (const i of m.colors) event.amounts[i]++;
    transfer(g, p, event.amounts, 1);
  } else if (m.action === 'reserve' || m.action === 'buy') {
    const blind = m.level !== undefined;
    const held = p.hand.find(c => c.id === m.id);
    const card = blind ? (Number.isInteger(m.level) && g.decks[m.level]?.at(-1))
      : held || g.market.flat().find(c => c && c.id === m.id);
    if (!card || (blind && m.id !== undefined)) return fail('Choose an available card.');
    event.level = card.level;
    if (!blind) event.card = card;
    if (m.action === 'reserve') {
      if (p.hand.length >= 3 || held) return fail('You can reserve up to three cards.');
      p.hand.push(card);
      event.gold = g.bank[5] > 0;
      if (event.gold) transfer(g, p, [0,0,0,0,0,1], 1);
    } else {
      const due = owed(p, card);
      if (blind || !validSpend(p, m.pay) || sum(m.pay) !== sum(due) || due.some((n,i) => m.pay[i] > n))
        return fail('Check the gems and gold in your payment.');
      transfer(g, p, m.pay, -1);
      event.amounts = m.pay;
      p.bonus[card.color]++;
      p.bought.push(card);
      p.score += card.points;
    }
    if (held) {
      event.fromHand = true;
      p.hand.splice(p.hand.indexOf(card),1);
    } else if (blind) g.decks[card.level].pop();
    else {
      const row = g.market[card.level];
      event.slot = row.indexOf(card);
      row[event.slot] = g.decks[card.level].pop() || null;
    }
  } else if (m.action !== 'pass' || !stuck(g, p)) {
    return fail('Choose a legal action.');
  }
  if (m.action !== 'noble') settle(g, p, event);
  g.rev++;
  g.history.unshift(event);
  g.history.length = Math.min(40, g.history.length);
  g.ctx.broadcast();
  return { ok: true };
}

// A bot only receives the projection for its own seat. Keep toward the next
// purchase, prioritising affordable prestige and bonuses that attract nobles.
function bot(game, pid) {
  if (game.phase === 'final' || game.players[game.turn].pid !== pid) return null;
  const g = view(game, pid);
  const p = g.players[g.turn];
  const plan = (action, fields = {}) => ({move: { action, ...fields, rev: g.rev, match: g.match }});
  if (g.phase === 'noble') return plan('noble', {id: g.nobles.find(n => qualifies(p,n)).id});
  const options = [...p.hand, ...g.market.flat().filter(Boolean)];
  const value = c => 2.8*c.points + g.nobles.filter(n => n.cost[c.color] > p.bonus[c.color]).length
    + (p.hand.includes(c) ? .6 : 0) - sum(owed(p,c))*.15;
  const short = c => Math.max(0, payment(p,c)[5] - p.chips[5]);
  const sorted = options.sort((a,b) => short(a)-short(b) || value(b)-value(a));
  const target = sorted[0];
  const due = target ? owed(p,target) : zero();
  if (g.phase === 'return') {
    const amounts = zero();
    for (let k = sum(p.chips)-10; k > 0; k--) {
      const choices = [0,1,2,3,4,5].filter(i => p.chips[i] > amounts[i]);
      const spare = i => i === 5 ? -100 : p.chips[i]-amounts[i]-due[i];
      choices.sort((a,b) => spare(b)-spare(a));
      amounts[choices[0]]++;
    }
    return plan('return', { amounts });
  }
  if (target && canBuy(p,target)) return plan('buy',{id:target.id,pay:payment(p,target)});
  const choices = takes(g.bank);
  const gain = row => sum(row.map((c,j) => Number(due[c] > p.chips[c] + (j === 1 && row[0] === c ? 1 : 0)))) + row.length*.05;
  choices.sort((a,b) => gain(b)-gain(a));
  if (p.hand.length < 3 && (!choices.length || (g.bank[5] && gain(choices[0]) < 1))) {
    const visible = sorted.find(c => !p.hand.includes(c));
    if (visible) return plan('reserve',{id:visible.id});
    const level = g.remaining.findIndex(Boolean);
    if (level >= 0) return plan('reserve',{level});
  }
  return choices.length ? plan('take',{colors:choices[0]}) : plan('pass');
}
module.exports = {
  name:'Splendor', minPlayers:2, defaults, cleanSettings, canStart, start, view, pick, bot,
  result: g => g.phase === 'final' ? g.winners : null,
  stop() {}, playersChanged() {}, playerJoined() {}
};
