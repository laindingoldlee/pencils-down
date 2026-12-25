'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const G=require('../games/splendor');
const R=require('../public/games/splendor/rules');
const {nobles}=require('../games/splendor-deck');
const a='alice001',b='bravo002';
const start=(mods={})=>G.start({onlineIds:()=>[a,b],isHost:id=>id===a,broadcast(){}},mods);
const action=(g,id)=>G.view(g,id).undoAction;
function play(g,id,move,expected=true) {
  const before=expected?null:JSON.stringify(g);
  const r=G.pick(g,id,{match:g.match,rev:g.rev,...move});
  assert.equal(r.ok,expected,r.error||move.action);
  if(!expected)assert.equal(JSON.stringify(g),before);
}
const undo={action:'undo'};
const take={action:'take',colors:[0,1,2]};

test('undo belongs to the actor, restores the bank and invalidates stale moves',()=>{
  const g=start(),bank=g.bank.slice();
  let cancelled=0;
  g.ctx.cancelBotMoves=()=>cancelled++;
  play(g,a,take);
  assert.equal(action(g,a),'take');
  assert.equal(G.bot(g,b).delay,5000);
  for (const pid of [b,'spectator']) {
    assert.equal(action(g,pid),null);
    play(g,pid,undo,false);
  }
  play(g,a,{...undo,rev:0},false);
  play(g,b,{action:'take',colors:[5]},false);
  play(g,a,undo);
  assert.equal(cancelled,1);
  assert.equal(g.turn,0);
  assert.deepEqual(g.bank,bank);
  assert.deepEqual(g.players[0].chips,R.zero());
  assert.equal(g.rev,2);
  assert.equal(g.history[0].action,'undo');
  play(g,a,undo,false);
  play(g,a,{...take,rev:0},false);
  play(g,b,{...take,rev:1},false);
});

test('a new player locks prior moves, even after undoing their own round-ending turn',()=>{
  const g=start();
  play(g,a,take);
  play(g,b,{action:'take',colors:[4,4]});
  assert.equal(g.round,2);
  play(g,a,undo,false);
  play(g,b,undo);
  assert.equal(g.round,1);
  assert.equal(g.turn,1);
  assert.deepEqual(g.players[0].chips,[1,1,1,0,0,0]);
  play(g,a,undo,false);
});

test('multiple chip decisions unwind in order, including bonus gems and returns',()=>{
  const g=start({posts:true});
  g.players[0].posts=[2];
  g.players[0].chips=[0,2,2,2,2,1];
  const original=structuredClone(g.players[0]);
  play(g,a,{action:'take',colors:[0,0]});
  play(g,a,{action:'gem',color:4});
  play(g,a,{action:'return',amounts:[1,0,0,0,0,1]});
  for(const [step,phase,n] of [['return','return',12],['gem','gem',11],['take','play',9]]) {
    assert.equal(action(g,a),step);
    play(g,a,undo);
    assert.equal(g.phase,phase);
    assert.equal(R.sum(g.players[0].chips),n);
  }
  assert.deepEqual(g.players[0],original);
  assert.equal(g.queue.length,0);
  assert.deepEqual(g.bank,[4,4,4,4,4,5]);
});

test('normal and Orient draws, market reservations, peeks and purchases lock at disclosure',()=>{
  for(const level of [0,3]) {
    for (const mode of ['market','blind','peek','buy','hand']) {
      const g=start({posts:true,orient:true});
      const c=g.market[level][0], p=g.players[0];
      if(mode==='peek')p.posts=[1];
      if(mode==='hand'||mode==='buy'){
        const card=mode==='hand'?g.decks[0].pop():g.market[0][0];
        if(mode==='hand')p.hand=[card];
        p.chips=card.cost.concat(0);
        play(g,a,{action:'buy',id:card.id,pay:R.payment(p,card)});
      } else play(g,a,{action:'reserve',...(mode==='market'?{id:c.id}:{level})});
      play(g,a,undo,false);
      assert.equal(action(g,a),null);
      if(mode==='peek') {
        play(g,a,{action:'peek',index:0});
        play(g,a,undo,false);
      }
    }
  }
});

test('a return after a blind draw is reversible only up to the draw itself',()=>{
  const g=start();
  g.players[0].chips=[2,2,2,2,2,0];
  play(g,a,{action:'reserve',level:2});
  const held=g.players[0].hand[0];
  play(g,a,{action:'return',amounts:[0,1,0,0,0,0]});
  play(g,a,undo);
  assert.equal(g.phase,'return');
  assert.deepEqual(G.view(g,a).players[0].hand,[held]);
  assert.deepEqual(G.view(g,b).players[0].hand,[{level:2}]);
  assert.ok(!JSON.stringify(G.view(g,b)).includes('"id":'+held.id));
  play(g,a,undo,false);
});

test('a delayed market refill locks the tower decision and all earlier choices',()=>{
  const g=start({forts:true});
  const c=g.market[0][0], other=g.market[0][1], pay=c.cost.concat(0);
  g.players[0].chips=pay.slice();
  play(g,a,{action:'buy',id:c.id,pay});
  assert.equal(g.phase,'fort');
  assert.equal(g.market[0][0],null);
  play(g,a,undo);
  assert.deepEqual(g.market[0][0],c);
  assert.deepEqual(g.players[0].chips,pay);
  play(g,a,{action:'buy',id:c.id,pay});
  play(g,a,{action:'fort',id:other.id,from:null});
  assert.ok(g.market[0][0]);
  play(g,a,undo,false);
});

test('undo restores automatic rewards and final round, never a recorded finish',()=>{
  const g=start();
  g.nobles=[nobles[0]];
  g.players[0].score=12;
  g.players[0].bonus=[4,4,0,0,0];
  play(g,a,take);
  assert.equal(g.finalRound,true);
  play(g,a,undo);
  assert.equal(g.finalRound,false);
  assert.equal(g.nobles.length,1);
  assert.equal(g.players[0].score,12);
  assert.equal(g.players[0].visits.length,0);
  play(g,a,take);play(g,b,take);
  assert.equal(g.phase,'final');
  play(g,b,undo,false);
  assert.equal(action(g,b),null);
});

test('a bot action clears a human undo and does not slow the next bot',()=>{
  const g=start();
  g.ctx.isBot=pid=>pid===b;
  play(g,a,take);play(g,b,take);
  assert.equal(action(g,a),null);
  assert.equal(action(g,b),null);
  assert.equal(G.bot(g,a).delay,undefined);
});
