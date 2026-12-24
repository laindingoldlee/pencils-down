'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const G = require('../games/splendor');
const { cards,nobles } = require('../games/splendor-deck');
const R = require('../public/games/splendor/rules');

function start(n=2, first='') {
  const ids = ['alice123','bravo123','cedar123','delta123'].slice(0,n);
  return G.start({onlineIds:()=>ids, isHost:pid=>pid===ids[0], broadcast(){}},{first});
}
function act(g, action, data={}, pid=g.players[g.turn].pid) {
  return G.pick(g,pid,{match:g.match,rev:g.rev,action,...data});
}
function ok(r) { assert.equal(r.ok,true,r.error); }
function rejected(g,fn) {
  const before=JSON.stringify(g);
  assert.equal(fn().ok,false);
  assert.equal(JSON.stringify(g),before);
}
test('90 distinct developments, 10 noble combinations and the correct setup for each table',()=>{
  assert.deepEqual(cards.map(d=>d.length),[40,30,20]);
  assert.equal(new Set(cards.flat().map(c=>[c.color,c.points,...c.cost].join())).size,90);
  assert.equal(new Set(nobles.map(n=>n.cost.join())).size,10);
  assert.deepEqual(nobles.map(n=>n.cost.join('')).sort(),
    ['44000','04400','00440','00044','40004','33300','03330','00333','30033','33003'].sort());
  for (const n of [2,3,4]) {
    const g=start(n,'bravo123');
    assert.equal(g.players[0].pid,'bravo123');
    assert.equal(g.nobles.length,n+1);
    assert.deepEqual(g.bank,Array(5).fill([0,0,4,5,7][n]).concat(5));
    assert.deepEqual(g.decks.map(d=>d.length),[36,26,16]);
    assert.equal(g.market.flat().length,12);
  }
  for(const n of [1,5]) assert.ok(G.canStart({},n));
});
test('only the acting seat can move, exactly once per revision',()=>{
  const g=start();
  rejected(g,()=>act(g,'take',{colors:[0,1,2]},'bravo123'));
  rejected(g,()=>act(g,'take',{colors:[0,1,2]},'spectator'));
  for(const colors of [[0],[0,1],[0,1,1],[5,5],[1,2,5],[4,4,4],[],[null],[{},1,2]]) {
    rejected(g,()=>act(g,'take',{colors}));
  }
  ok(act(g,'take',{colors:[0,0]}));
  rejected(g,()=>act(g,'take',{colors:[0,0]}));
  rejected(g,()=>act(g,'take',{colors:[1,1],rev:0}));
  rejected(g,()=>act(g,'take',{colors:[1,1],match:'old'}));
  g.bank=[0,1,1,0,0,2];
  ok(act(g,'take',{colors:[1,2]}));
  assert.deepEqual(g.bank,[0,0,0,0,0,2]);
});
test('hidden draws, no-gold reservations, hand cap, refilling and depleted rows',()=>{
  const g=start();
  const card=g.decks[2].at(-1);
  ok(act(g,'reserve',{level:2}));
  assert.equal(g.players[0].chips[5],1);
  assert.deepEqual(G.view(g,'alice123').players[0].hand,[card]);
  for(const id of ['bravo123','spectator']) {
    const v=G.view(g,id);
    assert.deepEqual(v.players[0].hand,[{level:2}]);
    assert.ok(!('decks' in v));
    assert.ok(!('card' in v.history[0]));
    assert.ok(!JSON.stringify(v).includes('"id":'+card.id));
  }
  g.bank[5]=0;
  const id=g.market[1][2].id;
  ok(act(g,'reserve',{id}));
  assert.equal(g.players[1].chips[5],0);
  assert.notEqual(g.market[1][2].id,id);
  g.decks[0]=[];
  rejected(g,()=>act(g,'reserve',{level:0}));
  ok(act(g,'reserve',{id:g.market[0][0].id}));
  assert.equal(g.market[0][0],null);
  for(let i=0;i<3;i++)ok(act(g,'reserve',{level:1}));
  rejected(g,()=>act(g,'reserve',{level:2}));
});
test('costs, voluntary gold, discounts, reserved purchases and invalid payments',()=>{
  const g=start(), p=g.players[0], q=g.players[1];
  const c=cards[0][0]; // 3 blue for a white bonus
  p.hand=[c];p.bonus[1]=1;p.chips=[1,2,0,0,0,1];
  for (const pay of [[0,1,0,0,0,0],[1,1,0,0,0,0],[0,3,0,0,0,0],[0,1,0,0,0,1.5],[0,2,0,0,-1,1],null]) {
    rejected(g,()=>act(g,'buy',{id:c.id,pay}));
  }
  ok(act(g,'buy',{id:c.id,pay:[0,1,0,0,0,1]}));
  assert.deepEqual(p.chips,[1,1,0,0,0,0]);
  assert.equal(p.bonus[0],1);assert.equal(p.hand.length,0);
  const m=g.market[1][0];
  q.bonus=m.cost.slice();
  ok(act(g,'buy',{id:m.id,pay:R.zero()}));
  assert.equal(q.bought[0],m);
  assert.equal(g.decks[1].length,25);
});
test('excess chips must be returned before the turn advances, including freshly taken gold',()=>{
  const g=start(),p=g.players[0];
  p.chips=[2,2,2,2,2,0];
  ok(act(g,'reserve',{level:0}));
  assert.equal(g.phase,'return');
  rejected(g,()=>act(g,'take',{colors:[0,1,2]}));
  rejected(g,()=>act(g,'return',{amounts:[2,0,0,0,0,0]}));
  ok(act(g,'return',{amounts:[0,0,0,0,0,1]}));
  assert.equal(g.turn,1);assert.equal(R.sum(p.chips),10);
  assert.equal(g.bank[5],5);
});
test('choose one noble, check again next turn, never award two at once',()=>{
  const g=start(),p=g.players[0];
  g.nobles=nobles.slice(0,3); p.bonus=[4,4,4,0,0];
  ok(act(g,'take',{colors:[0,0]}));
  assert.equal(g.phase,'noble');
  rejected(g,()=>act(g,'noble',{id:2}));
  ok(act(g,'noble',{id:1}));
  assert.equal(g.turn,1);assert.equal(p.visits.length,1);
  ok(act(g,'take',{colors:[1,1]}));
  ok(act(g,'take',{colors:[2,2]}));
  assert.equal(p.score,6);assert.equal(p.visits.length,2);
});
test('complete the round at 15, then tie on fewest purchases, then share',()=>{
  for(const extra of [false,true]) {
    const g=start(3);
    g.players.forEach(p=>{p.score=15;});
    g.players[2].bought.push(cards[0][1]);
    if(extra) g.players[0].bought.push(cards[0][2]);
    for (let i=0;i<3;i++) {
      assert.equal(G.result(g),null);
      ok(act(g,'take',{colors:[i,i]}));
    }
    assert.deepEqual(G.result(g),extra?['bravo123']:['alice123','bravo123']);
    rejected(g,()=>act(g,'reserve',{level:1}));
  }
});
test('host can cover only a disconnected seat, one decision at a time',()=>{
  const g=start(3,'bravo123');
  rejected(g,()=>act(g,'cover',{},'alice123'));
  g.ctx.onlineIds=()=>['alice123','cedar123'];
  rejected(g,()=>act(g,'cover',{},'cedar123'));
  ok(act(g,'cover',{},'alice123'));
  assert.equal(g.rev,1);assert.equal(g.players[g.turn].pid,'cedar123');
});
test('complete bot games conserve every chip and development',()=>{
  for (const n of [2,3,4]) for (let run=0;run<12;run++) {
    const g=start(n), original=g.bank.slice();
    while (!G.result(g) && g.rev<500) {
      const pid=g.players[g.turn].pid;
      ok(G.pick(g,pid,G.bot(g,pid).move));
      const found=[...g.decks.flat(),...g.market.flat().filter(Boolean),...g.players.flatMap(p=>p.hand.concat(p.bought))];
      assert.equal(found.length,90);assert.equal(new Set(found.map(c=>c.id)).size,90);
      for(let i=0;i<6;i++){
        assert.equal(g.bank[i]+R.sum(g.players.map(p=>p.chips[i])),original[i]);
        assert.ok(g.bank[i]>=0);
      }
      for(const p of g.players) {
        assert.ok(p.hand.length<=3);
        assert.ok(R.sum(p.chips)<=10 || (g.players[g.turn]===p && g.phase==='return'));
        assert.equal(p.score,R.sum(p.bought.concat(p.visits).map(c=>c.points)));
      }
    }
    assert.ok(G.result(g)?.length);
  }
});
