'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const R=require('../../../shared/splendor/public/rules');
const engine=require('../../../shared/splendor/engine');
const {cards,orient,nobles}=require('../../../shared/splendor/splendor-deck');
const card=id=>cards.flat().find(c=>c.id===id);
const tile=id=>nobles.find(n=>n.id===id);
const cues=async(g,pid='local')=>(await import('../public/highlights.mjs')).tableHighlights(g,pid,R);
function deal(){
  const g=engine.start({onlineIds:()=>['local','other']});
  g.market=[[card(100),card(101),null,card(102)],[],[]];
  g.remaining=[2,0,1];
  g.nobles=[tile(0),tile(5)];
  return g;
}
test('Buying and reserving are independent, including private cards and guarded markets',async()=>{
  const g=deal(),p=g.players[0];
  p.chips=[0,2,0,2,1,1];
  p.hand=[card(132)];
  g.forts[100]={pid:'local',n:1};
  g.forts[102]={pid:'other',n:1};
  const hints=await cues(g);
  assert.deepEqual(hints.cards.get(100),{buy:true,reserve:true});
  assert.deepEqual(hints.cards.get(101),{buy:false,reserve:true});
  assert.equal(hints.cards.has(102),false);
  assert.deepEqual(hints.cards.get(132),{buy:true,reserve:false});
  assert.deepEqual([...hints.decks],[0,2]);
  p.hand.push(card(105),card(106));
  const full=await cues(g);
  assert.equal(full.decks.size,0);
  assert.deepEqual(full.cards.get(100),{buy:true,reserve:false});
  assert.equal(full.cards.has(101),false);
});
test('An empty gold supply and a full chip tray do not prohibit a reservation',async()=>{
  const g=deal();
  g.bank[5]=0;
  g.players[0].chips=[3,3,0,2,2,0];
  const hints=await cues(g);
  assert.equal(hints.cards.get(101).reserve,true);
  assert.equal(hints.decks.has(0),true);
});
test('Payment uses Pass, virtual gold, copy prerequisites and legal trades',async()=>{
  const g=deal(),p=g.players[0];
  const copy=orient.flat().find(c=>c.effect==='copy');
  const trade=orient.flat().find(c=>c.effect==='trade');
  g.market.push([copy,trade]);
  p.bought=[orient.flat().find(c=>c.effect==='gold')];
  const before=await cues(g);
  assert.equal(before.cards.get(100).buy,false);
  assert.equal(before.cards.get(trade.id).buy,false);
  p.chips[0]=1;
  p.posts=[3];
  const pass=await cues(g);
  assert.equal(pass.cards.get(100).buy,true);
  assert.equal(pass.cards.get(copy.id).buy,false,'cannot copy until you have a bonus');
  p.bought.push(...cards[0].filter(c=>c.color===trade.discard).slice(0,2));
  p.bonus[trade.discard]=2;
  const after=await cues(g);
  assert.equal(after.cards.get(trade.id).buy,true);
  assert.equal(after.cards.get(copy.id).buy,true);
});
test('Noble checks stay with the viewing seat, count actual cards and clear on undo',async()=>{
  const g=deal(),p=g.players[0];
  p.bonus=[4,4,2,0,0];
  p.chips=[0,0,4,0,0,0];
  p.bought=[{color:1,mult:2}];
  g.turn=1;
  const hints=await cues(g);
  assert.equal(hints.cards.size,0);
  assert.equal(hints.decks.size,0);
  assert.equal(hints.nobles.get(0).met,false);
  assert.deepEqual(hints.nobles.get(5).requirements,[
    {color:0,need:3,have:4,met:true},
    {color:1,need:3,have:3,met:true},
    {color:2,need:3,have:2,met:false}
  ]);
  p.bonus[1]++;
  assert.equal((await cues(g)).nobles.get(0).met,true);
  p.bonus[1]--;
  assert.equal((await cues(g)).nobles.get(0).met,false);
  assert.equal((await cues(g,'other')).nobles.get(0).requirements[0].met,false);
});
test('Only the permitted extra action is marked in Conquest and free-card phases',async()=>{
  const g=deal();
  g.forts[100]={pid:'local',n:3};
  g.forts[102]={pid:'other',n:1};
  g.players[0].chips=[0,3,4,0,0,0];
  g.phase='conquest';
  const conquest=await cues(g);
  assert.deepEqual([...conquest.cards],[[100,{buy:true,reserve:false}]]);
  assert.equal(conquest.decks.size,0);
  g.phase='gift';g.step={row:0};
  const gift=await cues(g);
  assert.deepEqual([...gift.cards],[[100,{free:true}],[101,{free:true}]]);
  assert.equal(gift.decks.size,0);
  for(const phase of ['return','gem','fort','post','noble','peek']){
    g.phase=phase;
    const h=await cues(g);
    assert.equal(h.cards.size+h.decks.size,0,phase);
  }
});
test('No private hand lookup for other players, no marks for spectators or results',async()=>{
  const g=deal();
  Object.defineProperty(g.players[1],'hand',{get(){throw new Error('Other hand was read');}});
  await cues(g);
  const empty=h=>assert.equal(h.cards.size+h.decks.size+h.nobles.size+h.cities.size,0);
  empty(await cues(g,'spectator'));
  g.phase='final';
  empty(await cues(g));
});
test('A city replaces the court and needs both prestige and required developments',async()=>{
  const g=deal(),p=g.players[0];
  g.nobles=[];g.cities=[{id:0,cost:[4,0,0,0,0],points:13,other:2}];
  p.bonus=[4,0,2,0,0];p.score=12;
  assert.equal((await cues(g)).cities.size,0);
  p.score=13;
  assert.deepEqual([...(await cues(g)).cities],[0]);
  p.bonus[2]=1;
  assert.equal((await cues(g)).cities.size,0);
});
