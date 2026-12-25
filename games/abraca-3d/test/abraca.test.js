'use strict';
const assert = require('node:assert/strict');
const {test} = require('node:test');
const E = require('../engine');
const make = (count=3) => E.start({
  onlineIds:()=>['a','b','c','d','e'].slice(0,count),isHost:p=>p==='a',broadcast(){}
});
function ok(g,kind,n,pid=g.order[g.i]){
  const r=E.pick(g,pid,{kind,n,rev:g.rev});
  assert.ok(r.ok,r.error);
}
function conserved(g) {
  const all=[...g.board,...g.deck,...g.owl.filter(Boolean),...g.seats.flatMap(s=>[...s.hand,...s.secrets])];
  assert.equal(all.length,36);
  for(let n=1;n<=8;n++)assert.equal(all.filter(x=>x===n).length,n);
  for(const s of g.seats)assert.ok(s.hp>=0&&s.hp<=6&&s.hand.length<=5);
}

test('2–5 seats, exactly 36 stones, setup and redacted views',()=>{
  for(let i=2;i<=5;i++){
    const g=make(i);
    conserved(g);
    assert.equal(g.board.length,[0,0,12,6,0,0][i]);assert.equal(g.owl.length,4);
    for (const pid of g.order){
      const v=E.view(g,pid);
      for(const s of v.seats)assert.equal(s.hand.filter(Boolean).length,pid===s.pid?0:5);
      assert.equal(typeof v.deck,'number');assert.deepEqual(v.owl,[true,true,true,true]);
      assert.equal(v.seats[0].score,0);
    }
    assert.equal(E.view(g,'visitor').seats.flatMap(s=>s.hand).some(Boolean),false);
  }
  assert.ok(E.canStart({},6));assert.ok(E.canStart({},1));
});

test('no skipping first cast, stale double tap, peeking or casting down',()=>{
  const g=make();
  const no=(kind,n,pid='a',rev=g.rev)=>assert.equal(E.pick(g,pid,{kind,n,rev}).ok,false);
  no('cast',3,'b');no('cast',0);no('cast','4');no('cast',3.5);no('pass');no('next');no('owl',0);
  g.seats[0].hand=[5,5,6,7,8];
  ok(g,'cast',5);
  no('cast',1);no('cast',5,'a',0);
  ok(g,'cast',5);ok(g,'cast',6);ok(g,'cast',7);
  assert.deepEqual(g.seats.map(s=>s.hp),[6,3,3]);
  assert.equal(g.seats[0].hand.length,1);
  ok(g,'pass');assert.equal(g.seats[0].hand.length,5);assert.equal(g.i,1);assert.equal(g.chain,0);
});

test('dragon rolls one common die, failure replaces ordinary damage',()=>{
  for(const hit of [false,true]){
    const g=make(5);
    g.seats[0].hand=hit?[1,3]:[7,8];
    ok(g,'cast',1);
    const d=g.history.at(-1).roll;
    assert.ok([1,2,3].includes(d));
    assert.equal(g.seats[0].hp,hit?6:6-d);
    for(const t of g.seats.slice(1))assert.equal(t.hp,hit?6-d:6);
  }
});

test('ghost, dream, potion and storm with only one opponent',()=>{
  const g=make(2);const [a,b]=g.seats;
  a.hand=[2,3,5,8,8];a.hp=2;
  ok(g,'cast',2);assert.equal(b.hp,5);assert.equal(a.hp,3);
  ok(g,'cast',3);assert.equal(a.hp,3+g.roll);
  ok(g,'cast',5);assert.equal(b.hp,4);
  a.hp=6;ok(g,'cast',8);assert.equal(a.hp,6);
  g.deck=[];ok(g,'pass');assert.deepEqual(a.hand,[8]);
});

test('owl values remain private, including through history and round end',()=>{
  const g=make();g.seats[0].hand=[4,4];const [one,two]=g.owl;
  ok(g,'cast',4);assert.equal(g.phase,'owl');
  assert.equal(E.pick(g,'a',{kind:'pass',rev:g.rev}).ok,false);
  assert.equal(E.pick(g,'a',{kind:'owl',n:7,rev:g.rev}).ok,false);
  ok(g,'owl',0);ok(g,'cast',4);
  assert.equal(E.pick(g,'a',{kind:'owl',n:0,rev:g.rev}).ok,false);
  ok(g,'owl',1);
  assert.deepEqual(E.view(g,'a').seats[0].secrets,[one,two]);
  assert.deepEqual(E.view(g,'b').seats[0].secrets,[0,0]);
  assert.deepEqual(g.history.at(-1),{pid:'a',owl:1});
  assert.equal(g.reason,'empty');assert.deepEqual(g.seats.map(s=>s.earned),[5,0,0]);
  assert.equal(E.pick(g,'b',{kind:'next',rev:g.rev}).ok,false);
  ok(g,'next',null,'a');
  assert.equal(g.i,1);assert.equal(g.round,2);assert.equal(g.seats[0].score,5);
  assert.deepEqual(g.seats.map(s=>s.hp),[6,6,6]);conserved(g);
});

test('eliminations, last stone precedence, self-elimination and first to eight',()=>{
  const g=make(4);g.seats[0].hand=[5,6];g.seats[1].hp=1;g.seats[1].secrets=[3];g.seats[2].secrets=[2];
  ok(g,'cast',5);assert.equal(g.reason,'attack');assert.deepEqual(g.seats.map(s=>s.score),[3,0,2,1]);
  const f=make(3);f.seats[0].hand=[7];f.seats[2].hp=1;
  ok(f,'cast',7);assert.equal(f.reason,'empty');assert.deepEqual(f.seats.map(s=>s.score),[3,0,0]);
  const h=make();h.seats[0].hp=1;h.seats[0].hand=[6];h.seats[0].secrets=[4];
  h.seats[1].score=h.seats[2].score=7;h.seats[1].hp=3;
  ok(h,'cast',7);assert.equal(h.reason,'miss');assert.equal(h.phase,'over');
  assert.deepEqual(h.seats.map(s=>s.score),[0,8,8]);assert.deepEqual(E.result(h),['c']);
  E.stop(h);assert.equal(E.pick(h,'a',{kind:'next',rev:h.rev}).ok,false);
});

test('100 full bot matches conserve all stones after every move',()=>{
  for(let i=0;i<100;i++){
    const g=make(2+i%4);
    for(let j=0;g.phase!=='over';j++){
      assert.ok(j<1500);
      if(g.phase==='round')ok(g,'next',null,'a');
      else {
        const pid=g.order[g.i],plan=E.bot(g,pid);
        assert.equal(E.pick(g,pid,plan.move).ok,true);
      }
      conserved(g);
    }
    assert.ok(g.winners.length>0);
    E.stop(g);
  }
});
