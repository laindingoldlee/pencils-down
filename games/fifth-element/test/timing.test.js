'use strict';
const {test} = require('node:test');
const assert = require('node:assert/strict');
const engine = require('../engine');

function fixture(t) {
  const ids = ['winner', 'near', 'later', 'wrong'];
  const g = engine.start({playerIds:()=>ids,onlineIds:()=>ids,broadcast(){},fx(){}},{theme:'magic',deck:30});
  engine.stop(g);
  t.after(()=>engine.stop(g));
  const card = g.deck[0];
  Object.assign(g,{phase:'card',card,seq:1,pot:1,dealt:1,shownAt:2000});
  let now = g.shownAt;
  t.mock.method(Date,'now',()=>now);
  const pick = (pid,ms,item=card.answer) => {
    now = g.shownAt + ms;
    return engine.pick(g,pid,{seq:g.seq,item});
  };
  return {g,pick,miss:(card.answer+1)%5};
}

test('Live clock uses the same 20-second window and never exposes the answer', t=>{
  const {g,pick,miss}=fixture(t);
  const live=engine.view(g,'near');
  assert.equal(live.cardEndsAt,g.shownAt+20000);
  assert.equal(live.lastRound,null);
  assert.deepEqual(Object.keys(live.card),['shows']);
  assert.equal(pick('wrong',432,miss).correct,false);
  assert.equal(engine.view(g,'wrong').wrongMs,432);
  assert.equal(engine.view(g,'winner').wrongMs,null);
  pick('winner',1050);
  assert.equal(engine.view(g,'near').cardEndsAt,null);
  assert.equal(engine.view(g,'wrong').lastRound.mine.ms,432);
  assert.equal(engine.view(g,'later').lastRound.mine,null);
  assert.equal(pick('wrong',1090).ms,undefined);
});

test('The 100 ms boundary is inclusive and a late pick never moves the pile or duplicates a time',t=>{
  const {g,pick,miss}=fixture(t);
  pick('winner',1117);
  assert.equal(pick('near',1217).near,true);
  assert.equal(pick('later',1218).near,false);
  assert.equal(pick('wrong',1220,miss).near,false);
  assert.equal(pick('near',1400).ms,undefined);
  assert.deepEqual(g.piles,{winner:1,near:0,later:0,wrong:0});
  assert.deepEqual(g.times,{winner:[1117],near:[1217],later:[1218]});
  const saved=engine.view(g,'near').lastRound;
  assert.equal(saved.ms,1117);
  assert.deepEqual(saved.mine,{ms:1217,correct:true,near:true});
  assert.equal(engine.view(g,'wrong').lastRound.mine.correct,false);
  assert.equal(engine.view(g,'near').nearMisses,null);
  assert.equal(engine.view(g,'newcomer').lastRound.mine,null);
  assert.equal('attempts' in saved,false);
  assert.equal('answer' in saved,false);
  g.phase='final';
  assert.equal(engine.view(g,'near').nearMisses,1);
  assert.equal(engine.view(g,'later').nearMisses,0);
  assert.equal(engine.view(g,'wrong').nearMisses,0);
});

test('Reconnects get the last split through the next card, without showing anyone else’s attempt',t=>{
  const {g,pick}=fixture(t);
  pick('winner',800);
  pick('near',871);
  const prev=engine.view(g,'near').lastRound;
  Object.assign(g,{phase:'ready',result:null,card:null});
  assert.deepEqual(engine.view(g,'near').lastRound,prev);
  Object.assign(g,{phase:'card',seq:2,card:g.deck[1],attempts:new Map()});
  assert.deepEqual(engine.view(g,'near').lastRound,prev);
  assert.equal(engine.view(g,'later').lastRound.mine,null);
  assert.equal(engine.view(g,'near').result,null);
  assert.equal(engine.pick(g,'near',{seq:1,item:0}).ms,undefined);
  assert.equal(g.attempts.size,0);
});

test('Sudden-death spectators and invalid items cannot record a late reaction',t=>{
  const {g,pick}=fixture(t);
  g.sudden=['winner','near'];
  pick('winner',700);
  assert.equal(pick('later',701).ms,undefined);
  assert.equal(pick('near',710,8).ms,undefined);
  assert.equal(pick('near',720).near,true);
  assert.equal(engine.view(g,'later').lastRound.mine,null);
  assert.deepEqual(g.times,{winner:[700],near:[720]});
});
