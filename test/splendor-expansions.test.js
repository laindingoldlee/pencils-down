'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const G=require('../games/splendor');
const R=require('../public/games/splendor/rules');
const {cards,orient,cities}=require('../games/splendor-deck');
const all={cities:true,posts:true,forts:true,orient:true};
const ids=['first001','second02','third003','fourth04'];
function game(mods,n=2) {
  return G.start({onlineIds:()=>ids.slice(0,n),broadcast(){},isHost:pid=>pid===ids[0]},mods);
}
function act(g,action,opts={},ok=true) {
  const before=ok?'':JSON.stringify(g);
  const r=G.pick(g,g.players[g.turn].pid,{action,rev:g.rev,match:g.match,...opts});
  assert.equal(r.ok,ok,action+' '+(r.error||''));
  if(!ok) assert.equal(JSON.stringify(g),before);
}
function own(p,...cs) {
  for(const c of cs) {
    if(c.color!=null) p.bonus[c.color]+=c.mult||1;
    p.bought.push(c);p.score+=c.points;
  }
}
test('options are strict, independent, persisted on first-player changes and frozen at the deal',()=>{
  const settings=G.cleanSettings({...all,first:'first001',garbage:true});
  assert.deepEqual(settings,{...all,first:ids[0]});
  assert.deepEqual(G.cleanSettings({cities:false,first:ids[1],forts:'false'},settings),{...all,cities:false,first:ids[1]});
  const g=game(settings);settings.orient=false;
  assert.equal(g.mods.orient,true);
  assert.equal(g.nobles.length,0);
  assert.deepEqual(g.market.map(row=>row.length),[4,4,4,2,2,2]);
  assert.equal(new Set(g.cities.map(t=>t.name)).size,3);
  assert.equal(new Set(orient.flat().map(c=>c.id)).size,30);
  assert.equal(cities.flat().length,14);
  assert.deepEqual(game(G.defaults()).mods,{cities:false,posts:false,forts:false,orient:false});
});
test('cities score after posts, ignore non-qualifying scores and count distinct card colours',()=>{
  const g=game({cities:true,posts:true}),[p,q]=g.players;
  g.cities=[{cost:[4,0,0,0,0],points:14,other:4,name:'Gate'}];
  p.score=13;p.bonus=[8,0,5,0,0];
  assert.equal(R.qualifies({...p,bonus:[8,0,0,0,0]},g.cities[0]),false);
  act(g,'take',{colors:[0,0]});
  assert.equal(g.phase,'post');act(g,'post',{id:0},false);
  act(g,'post',{id:4});assert.equal(p.score,14);assert.equal(g.finalRound,true);
  q.score=26;act(g,'take',{colors:[2,2]});
  assert.deepEqual(G.result(g),[ids[0]]);
  const other=game({cities:true});other.players[0].score=15;
  other.cities=[{cost:[0,0,0,0,0],points:17}];
  act(other,'take',{colors:[0,0]});assert.equal(other.finalRound,false);
});
test('only face-up reservations trigger the three-second reveal and delay the next bot',()=>{
  const {enter,hold,exit}=R.revealTime;
  assert.equal(hold,3000);
  for (const level of [0,1,2,3,4,5]) {
    const g=game({orient:true});
    const c=g.market[level][0];
    act(g,'reserve',{id:c.id});
    for (const pid of [ids[0],ids[1],'spectator']) {
      const v=G.view(g,pid);
      assert.ok(R.marketReservation(v.history[0]));
      assert.deepEqual(v.history[0].card,c);
      assert.deepEqual(v.players[0].hand,[pid===ids[0]?c:{level}]);
    }
    assert.ok(G.bot(g,ids[1]).delay>=enter+hold+exit);
    act(g,'reserve',{level});
    const v=G.view(g,ids[0]);
    assert.equal(R.marketReservation(v.history[0]),false);
    assert.equal(v.history[0].card,undefined);
    assert.deepEqual(v.players[1].hand,[{level}]);
    assert.equal(G.bot(g,ids[0]).delay,undefined);
  }
});
test('two-card reservation remains private on reconnection and returns the rejected card beneath its own deck',()=>{
  for(const level of [0,1,2,3,4,5]) {
    const g=game({posts:true,orient:true}),p=g.players[0];
    p.posts=[1];const [a,b]=g.decks[level].slice(-2);
    act(g,'reserve',{level});assert.equal(g.phase,'peek');
    assert.deepEqual(G.view(g,p.pid).peek,[b,a]);
    for(const id of [ids[1],'spectator']){
      const other=G.view(g,id);
      assert.deepEqual(other.peek,[]);assert.ok(!other.decks);
      assert.ok(!JSON.stringify(other.history).includes('"id":'+a.id));
    }
    act(g,'peek',{index:2},false);act(g,'peek',{index:1});
    assert.equal(g.decks[level][0],b);assert.equal(p.hand[0],a);assert.equal(p.chips[5],1);
    assert.deepEqual(G.view(g,ids[1]).players[0].hand,[{level}]);
    assert.ok(!G.view(g,ids[1]).history[0].card);
    assert.equal(R.marketReservation(g.history[0]),false);
  }
});
test('extra gem after a pair excludes that colour and gold, then enforces the chip limit',()=>{
  const g=game({posts:true}),p=g.players[0];
  p.posts=[2];p.chips=[2,2,2,2,0,0];
  act(g,'take',{colors:[0,0]});assert.equal(g.phase,'gem');
  for(const color of [0,5,-1]) act(g,'gem',{color},false);
  act(g,'gem',{color:1});assert.equal(g.phase,'return');
  act(g,'return',{amounts:[0,1,0,0,0,0]});assert.equal(g.turn,1);
});
test('virtual gold and doubled gold never split a single chip across colours',()=>{
  const g=game({orient:true,posts:true}),p=g.players[0];
  p.posts=[3];p.chips[5]=1;
  const c={...cards[1][0],cost:[1,1,0,0,0]};p.hand=[c];
  act(g,'buy',{id:c.id,pay:[0,0,0,0,0,1]},false);
  own(p,orient[0][0]);
  assert.equal(R.canBuy(p,c),true);
  act(g,'buy',{id:c.id,pay:R.zero(),virtual:1});
  assert.equal(g.out.length,1);assert.equal(p.chips[5],1);assert.equal(p.bought.length,1);
});
test('copy restrictions, double discounts, priority discards, retained nobles and trading posts',()=>{
  const g=game({orient:true,posts:true}),p=g.players[0];
  const dbl=orient[1][0],clone={...orient[0][5],color:0,mult:2};
  const exchange=orient[2].find(c=>c.discard===0);
  own(p,dbl,clone,cards[0][0]);
  assert.equal(p.bonus[0],5);assert.equal(R.counts(p)[0],3);
  assert.equal(R.qualifies(p,{cost:[4,0,0,0,0]}),false);
  p.posts=[2];p.hand=[exchange];p.visits=[{points:3}];p.score+=3;
  act(g,'buy',{id:exchange.id,pay:R.zero(),discard:[dbl.id,cards[0][0].id]},false);
  act(g,'buy',{id:exchange.id,pay:R.zero(),discard:[dbl.id,clone.id]});
  assert.equal(p.bonus[0],1);assert.equal(p.score,6);assert.deepEqual(p.posts,[2]);assert.equal(p.visits.length,1);
  const q=g.players[1];q.hand=[orient[0][6]];q.chips=[3,3,3,0,0,0];
  act(g,'buy',{id:q.hand[0].id,pay:R.payment(q,q.hand[0]),copy:999},false);
});
test('Orient free chain grants exactly one post gem and one tower, with delayed refills and occupation',()=>{
  const g=game(all),p=g.players[0];p.posts=[0];
  const purchase=orient[2][0],gift=orient[1][5],free=cards[0][0];
  g.market[5][0]=purchase;g.market[4][0]=gift;g.market[0][0]=free;
  g.forts[free.id]={pid:ids[1],n:1};
  p.chips=purchase.cost.concat(0);
  act(g,'buy',{id:purchase.id,pay:R.payment(p,purchase)});
  assert.equal(g.phase,'gem');assert.equal(g.market[5][0],null);
  act(g,'gem',{color:1});act(g,'gift',{id:gift.id,copy:purchase.id});
  assert.equal(g.phase,'gift');act(g,'gift',{id:free.id},false);
  act(g,'gift',{id:g.market[0][1].id});assert.equal(g.phase,'fort');
  act(g,'fort',{id:free.id,from:null},false);
  act(g,'fort',{id:free.id,remove:true});assert.equal(g.turn,1);
  assert.equal(g.market.flat().filter(Boolean).length,18);
  assert.equal(p.bought.length,3);assert.equal(p.chips[1],1);
});
test('conquest spends the bonus gem, grants a second placement and cannot chain conquests',()=>{
  const g=game({forts:true,posts:true}),p=g.players[0];p.posts=[0];
  const a={...cards[0][2],cost:[0,0,0,0,0]},b={...cards[0][3],cost:[0,1,0,0,0]};
  g.market[0]=[a,b,cards[0][4],cards[0][5]];g.forts[b.id]={pid:p.pid,n:2};
  act(g,'buy',{id:a.id,pay:R.zero()});act(g,'gem',{color:1});
  act(g,'fort',{id:b.id,from:null});
  assert.equal(g.phase,'conquest');assert.equal(g.market[0][0],null);
  act(g,'buy',{id:b.id,pay:[0,1,0,0,0,0]});
  assert.equal(R.towersLeft(g,p),3);act(g,'gem',{color:2});
  act(g,'fort',{id:cards[0][4].id,from:null});assert.equal(g.turn,1);
  assert.equal(R.towersLeft(g,p),2);assert.equal(p.bought.length,2);
  for(const action of ['reserve','buy']) act(g,action,{id:cards[0][4].id,pay:R.zero()},false);
});
test('every module combination finishes with all physical pieces accounted for',()=>{
  for(let mask=0;mask<16;mask++) for(const n of [2,3,4]) {
    const g=game(Object.fromEntries(Object.keys(all).map((k,i)=>[k,!!(mask&(1<<i))])),n);
    const bank=g.bank.slice();
    while(!G.result(g) && g.rev<500) {
      const pid=g.players[g.turn].pid;
      const m=G.bot(g,pid).move;act(g,m.action,m);
      const pieces=g.market.flat().filter(Boolean).concat(g.decks.flat(),g.out,...g.players.map(p=>p.bought.concat(p.hand)));
      assert.equal(pieces.length,g.mods.orient?120:90);
      assert.equal(new Set(pieces.map(b=>b.id)).size,pieces.length);
      for(const p of g.players){
        assert.ok(R.towersLeft(g,p)>=0 && p.hand.length<=3);
        assert.equal(R.sum(R.counts(p)),p.bought.filter(c=>c.color!=null).length);
        assert.equal(p.score,R.sum(p.bought.concat(p.visits).map(c=>c.points))+(p.posts.includes(4)?p.posts.length:0));
      }
      bank.forEach((v,i)=>assert.equal(v,g.bank[i]+R.sum(g.players.map(p=>p.chips[i]))));
    }
    assert.ok(G.result(g)?.length);
  }
});

