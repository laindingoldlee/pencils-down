'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const R=require('../rules.cjs'),E=require('../engine');
const ids=['fern','pip','otis','ash'];
function count(g){
 const all=g.players.flatMap(p=>p.hand.concat(p.stored.map(c=>c.card)));
 assert.equal(all.length+g.supply.length+g.row.length+g.discard.length+g.draw.length,55);
 assert.equal(g.players.flatMap(p=>p.stories).length+g.market.length+g.pile.length,g.opts.variant==='downpour'?19:24);
 assert.equal(g.cells.filter(c=>c.owner>=0).length,g.players.flatMap(p=>p.camps).length);
}
for(const variant of ['base','teams','downpour','lake','volcano'])test('Complete matches with conserved terrain, stories and camp ownership · '+variant,()=>{
 for(const n of (variant==='teams'?[4]:[2,3,4]))for(let k=0;k<10;k++){
  let g=R.newGame(ids.slice(0,n),{variant,difficulty:['easy','normal','hard'][k%3]},k+1);
  assert.equal(g.cells.length,7*g.tiles.length);
  assert.equal(g.cells.filter(c=>c.t==='H').length,n);
  assert.equal(g.cells.filter(c=>c.t==='V').length,Number(variant==='volcano'));
  const seats=[];
  while(g.phase!=='final'&&g.rev<240){
   if(g.phase==='draft')seats.push(g.turn);
   const v=R.tableView(g,g.turn);
   assert.equal(v.players.filter(p=>p.hand).length,1);
   assert.ok(R.act(g,g.turn,R.choose(v)));count(g);
   if(g.rev===13)g=JSON.parse(JSON.stringify(g));
  }
  assert.deepEqual(seats,Array.from({length:n},(_,i)=>(g.first+n-1-i)%n));
  assert.equal(g.phase,'final');assert.ok(g.winners.length>0);
  if(g.exhausted)assert.ok(!g.cells.some(c=>c.owner===-1&&!"WLV".includes(c.t)));
  else if(g.pass>=n){
   // An uncovered island may be completely cut off by lava.
   for(let seat=0;seat<n;seat++)assert.deepEqual(R.options({...g,turn:seat,phase:'play'},seat),[{kind:'pass'}]);
  }else assert.ok(g.players.some(p=>p.camps.length===9));
  for(const s of R.scores(g))assert.equal(s.total,s.fire+s.print+s.majority+s.group+s.fish+s.fruit);
 }
});
function line(types,variant='base'){
 const g=R.newGame(ids.slice(0,2),{variant});
 g.turn=0;g.first=0;g.phase='play';g.resources=[];g.players[1].camps=[];
 g.cells=[...types].map((t,i)=>({i,t,base:t,owner:i?-1:0,berries:0,near:[i-1,i+1].filter(j=>j>=0&&j<types.length)}));R.zones(g);return g;
}
test('Water costs one card across a zone, and an occupied space pays the owner',()=>{
 const g=line('HWWMG'),[a,b]=g.players;a.hand=['DD','WW','MM','GG'];
 g.cells[3].owner=1;b.camps.push(3);
 const m={kind:'place',path:[0,1,3,4],pay:[0,1,2,3]};
 assert.equal(R.act(g,0,{...m,pay:[3,1,2,3]}),false);
 assert.equal(R.act(g,0,{...m,path:[0,1,2,4]}),false);
 assert.equal(R.act(g,0,m),true);
 assert.equal(b.hand.at(-1),'MM');assert.equal(g.discard.length,3);assert.deepEqual(a.camps,[0,4]);
});
test('Lake Village occupies the entire zone and cannot count its own water',()=>{
 const g=line('HWWMG','lake'),p=g.players[0];
 p.hand=['MM','WW','WW','MM'];assert.ok(R.act(g,0,{kind:'place',path:[0,2],pay:[0,1]}));
 assert.equal(R.reach(g,p).score.W,0);
 assert.ok(R.checkRoute(g,p,[2,3],[0,1]));assert.ok(!R.checkRoute(g,p,[0,1],[1,0]));
});
test('Count a shared resource and a joined zone once. Only exposed slot bonuses apply',()=>{
 const g=line('HGGWWM'),p=g.players[0];
 g.resources=[{type:'C',ends:[1,2]},{type:'A',ends:[0]}];p.camps=[0,1,2,5];
 p.stored=[{card:'DDP',end:1},{card:'GGC',end:0}];
 const s=R.reach(g,p).score;
 assert.deepEqual([s.G,s.W,s.C,s.A,s.D,s.P],[2,1,1,0,1,1]);
});
test('Lava splits equal zones and distributes the existing berries',()=>{
 const g=line('HGGGVD','volcano');g.cells[2].near.push(4);g.cells[4].near.push(2);
 g.cells[1].berries=2;g.phase='event';assert.ok(R.act(g,0,{kind:'event',k:2}));
 assert.equal(g.cells[2].t,'L');assert.equal(g.cells[1].berries,1);assert.equal(g.cells[3].berries,1);
 assert.notEqual(g.cells[1].zone,g.cells[3].zone);
});
test('Story rewards trigger once at turn end, including after storing',()=>{
 const g=line('HGMM'),p=g.players[0];g.phase='store';
 p.camps=[0,1,2,3];p.stories=[{id:'S01',done:false}];p.hand=['DDP'];
 p.stored=R.stories.S01.symbols.split('').map(k=>({card:k+k,end:1}));
 assert.ok(R.act(g,0,{kind:'store',k:0,end:1}));
 assert.ok(p.stories[0].done);assert.equal(p.hand.length,1);
 g.turn=0;assert.ok(R.act(g,0,{kind:'take',k:0}));assert.equal(p.hand.length,3);
});
test('Private matches cannot be watched. Cover requires a disconnected seat and the host',()=>{
 let connected=ids.slice(0,2);
 const g=E.start({onlineIds:()=>connected,isHost:x=>x==='host',broadcast(){}},{});
 assert.equal(E.view(g,'outsider').phase,'private');assert.equal(E.replay(g,'outsider',0),undefined);
 const m={rev:g.rev,match:g.match,cover:true};
 assert.equal(E.pick(g,'host',m).ok,false);connected=[];
 assert.equal(E.pick(g,'outsider',m).ok,false);assert.equal(E.pick(g,'host',m).ok,true);
 assert.ok(E.replay(g,ids[0],1).players.every(p=>!p.hand));
});
test('Generated scenario with no free land completes the round',()=>{
 const g=line('HGW','downpour');
 g.phase='event';g.tokens=1;
 assert.ok(R.act(g,0,{kind:'event',k:1}));
 assert.ok(g.finalRound&&g.exhausted);assert.equal(g.turn,1);
 assert.ok(R.act(g,1,{kind:'take',k:0}));
 assert.equal(g.phase,'final');
});
test('Tied fire leaders and mixed team groups count together',()=>{
 const g=R.newGame(ids,{variant:'teams'});
 const k=g.cells[0].near[0];g.players[2].camps.push(k);g.cells[k].owner=2;
 g.players[0].berries=1;g.players[2].berries=3;
 const a=R.scores(g);
 assert.equal(a[0].majority,4);assert.equal(a[1].majority,4);
 assert.equal(a[0].group,4);assert.equal(a[0].fruit,4);
});
test('At most one copy of a matching card can pay each route step',()=>{
 assert.equal(R.payment(['MD','WW'],['M','D']),null);
 assert.deepEqual(R.payment(['MD','MM'],['M','D']),[1,0]);
});
test('An island cut off by lava with an empty card row requires both seats to pass',()=>{
 const g=line('HGLB','volcano');g.row=[];g.supply=[];g.discard=[];g.draw=[];
 g.cells[1].owner=1;g.players[1].camps=[1];
 g.players[0].hand=g.players[1].hand=['GGA','BB','BB'];
 assert.equal(R.act(g,0,{kind:'pass'}),true);assert.equal(g.phase,'play');
 assert.equal(R.act(g,1,{kind:'pass'}),true);assert.equal(g.phase,'final');
 assert.ok(g.cells.some(c=>c.t==='B'&&c.owner===-1));assert.equal(g.pass,2);
});
