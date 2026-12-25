'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const G=require('../games/dune');

function game(n=4,options={}) {
  const ids=Array.from({length:n},(_,i)=>'friend0'+i);
  const ctx={onlineIds:()=>ids.slice(),isHost:id=>id===ids[0],broadcast(){}};
  return G.start(ctx,options);
}
const view=g=>G.view(g,g.turn);
const current=g=>g.players.find(p=>p.pid===g.turn);
function move(g,kind,filter=()=>true) {
  const options=view(g).moves;
  const m=options.find(m=>m.kind===kind && filter(m));
  assert(m,'Missing '+kind+' during '+g.phase+' in '+JSON.stringify(options));
  assert.deepEqual(G.pick(g,g.turn,{match:g.match,rev:g.rev,move:m.move}),{ok:true});
}
function table(n=4,opts={}) {
  const g=game(n,{...opts,draft:'reverse'});
  for(const leader of ['paul','ilban','earl','beast'].slice(0,n).reverse())move(g,'leader',m=>m.leader===leader);
  return g;
}
const place=(g,name)=>move(g,'place',m=>m.space===name);
const effect=(g,key,match=()=>true)=>move(g,'effect',m=>m.key===key && match(m));

test('dice priority, independent first choices, reverse second pass and private Masterstroke',()=>{
  const g=game(),order=g.draftOrder.slice();
  const rolls=order.map(id=>g.players.find(p=>p.pid===id).roll.join(''));
  assert.deepEqual(rolls,rolls.slice().sort().reverse());
  assert.equal(new Set(rolls).size,4);
  for(let i=0;i<8;i++){
    assert.equal(g.turn,order[i<4?i:7-i]);
    const kind=['seat','leader','leader','seat','leader','seat','seat','leader'][i];
    if(i>=4)assert(view(g).moves.every(m=>m.kind===kind));
    move(g,kind,m=>i===1?m.leader==='baron':true);
  }
  assert.equal(g.phase,'secret');
  assert.equal(current(g).leader,'baron');
  const owner=g.turn;
  move(g,'secret');
  assert.equal(G.view(g,owner).players.find(p=>p.pid===owner).secret.length,2);
  assert(G.view(g,'watcher').players.every(p=>!p.secret));
  assert.equal(g.turn,g.players[0].pid);
  assert.equal(new Set(g.players.map(p=>p.leader)).size,4);
  assert.deepEqual(g.players.map(p=>p.seat),[1,2,3,4]);
});
test('expansion overlays, exact deck sizes and variants',()=>{
  for(const ix of [false,true])for(const imm of [false,true])for(const variant of ['standard','epic','eleven']){
    const g=table(4,{ix,imm,variant}),epic=ix && variant==='epic';
    assert.equal(g.conflicts.length,9);
    assert.deepEqual([g.conflict,...g.conflicts].map(c=>c.tier),epic?[2,2,2,2,2,3,3,3,3,3]:[1,2,2,2,2,2,3,3,3,3]);
    assert.equal(g.goal,epic?12:10);
    assert.equal(g.spaces.some(s=>s.name==='Smuggling'),ix);
    assert.equal(g.spaces.some(s=>s.name==='Sell Melange'),!ix);
    assert.equal(g.spaces.find(s=>s.name==='Research Station').effect.includes('research'),imm);
    assert.equal(g.market.length+g.deck.length,67+35*ix+30*imm);
    assert.equal(g.row.length,imm?2:0);
    assert.equal(g.roster.length,ix?14:8);
    assert.equal(g.stacks.flat().length,ix?18:0);
    for(const p of g.players) {
      const ten=[...p.deck,...p.hand];
      assert.equal(ten.length,10);
      assert.equal(ten.filter(x=>x==='experiment').length,imm?2:0);
      assert.equal(ten.includes('control'),epic && !imm);
      assert.deepEqual(p.discard,epic && imm?['control']:[]);
      assert.equal(p.garrison,epic?5:3);
      assert.equal(p.vp,imm && variant==='eleven'?0:1);
      assert.equal(p.atomics,imm);
    }
  }
  assert.equal(table(3,{variant:'eleven'}).goal,11);
  assert.equal(G.cleanSettings({ix:false,variant:'epic',difficulty:'nope'}).variant,'standard');
  assert(G.canStart({},1)&&G.canStart({},5));
});
test('hands and intrigue stay private, revision, match, seat and host gates',()=>{
  const g=table(3,{variant:'epic'}),p=current(g),r=G.view(g,'spectator');
  assert.equal(r.moves.length,0);
  for(const q of r.players)for(const k of ['hand','deck','intrigue','peek','secret'])assert(!Object.hasOwn(q,k));
  assert(!r.plots && !r.conflicts && !r.deck);
  const m={match:g.match,rev:g.rev,move:0};
  for(const invalid of [{...m,cover:true},{...m,move:-1},{...m,move:1.3},{...m,match:'another'}])
    assert.equal(G.pick(g,p.pid,invalid).ok,false);
  assert.equal(G.pick(g,'spectator',m).ok,false);
  assert.equal(G.pick(g,p.pid,m).ok,true);
  assert.equal(G.pick(g,p.pid,m).ok,false);
  const host=g.ctx.onlineIds()[0];
  g.ctx.onlineIds=()=>[host].filter(id=>id!==g.turn);
  const cover={match:g.match,rev:g.rev,cover:true};
  assert.equal(G.pick(g,'spectator',cover).ok,false);
  assert.equal(G.pick(g,host,cover).ok,true);
});
test('Graft uses either icon, never alone, and Ghola does not triple Power Play',()=>{
  const g=table(),p=current(g);
  p.hand=['ghola','power','argument'];
  assert(view(g).moves.filter(m=>m.kind==='place' && m.indices.includes(0)).every(m=>m.indices.length===2));
  assert(view(g).moves.some(m=>m.space==='Carthag' && m.indices.length===2));
  place(g,'Wealth');
  assert.equal(p.inf[0],2);
  assert.equal(p.solari,2);
  assert.equal(p.agents,1);
  assert.deepEqual(p.hand,['argument']);
});
test('infiltration never bypasses your own agent or a faction requirement',()=>{
  const g=table(),p=current(g);
  p.hand=['delegate'];
  g.occupied.Smuggling=[g.players[1].pid];
  assert(view(g).moves.some(m=>m.space==='Smuggling'));
  assert(!view(g).moves.some(m=>m.space==='Interstellar Shipping'));
  g.occupied.Smuggling.push(p.pid);
  assert(!view(g).moves.some(m=>m.space==='Smuggling'));
});
test('shipping rewards may fund a discounted tech purchase before influence',()=>{
  const g=table(),p=current(g);
  p.hand=['dune'];p.inf[1]=2;p.freighter=2;
  g.stacks[0][0]={name:'Test technology',cost:4,gain:'water'};
  place(g,'Interstellar Shipping');
  effect(g,'freight',m=>m.label.startsWith('Advance'));
  effect(g,'freight',m=>m.label.startsWith('Recall'));
  assert(!view(g).moves.some(m=>m.tile===0));
  effect(g,'dividend',m=>m.label.includes('spice'));
  effect(g,'tech',m=>m.tile===0);
  effect(g,'influence');
  assert.equal(p.spice,0);assert.equal(p.water,2);assert.equal(p.freighter,0);
  assert.equal(p.garrison,5);assert.equal(p.tech.length,1);
  assert(!view(g).moves.some(m=>m.ships || m.troops));
});
test('research paths, atomics, Reclaimed Forces and genetic markers',()=>{
  const g=table(),p=current(g);
  p.hand=['experiment'];
  move(g,'atomics');
  assert.equal(g.deck.length,122);
  assert(!view(g).moves.some(m=>m.kind==='atomics'));
  place(g,'Imperial Basin');effect(g,'research');
  assert.equal(p.x,1);assert.equal(p.specimen,1);
  g.phase='agent';g.deployment=null;p.x=8;p.hand=['experiment'];p.water=1;
  place(g,'Hagga Basin');
  assert.equal(p.hand.length,1);assert.equal(p.x,8);
  g.phase='agent';g.deployment=null;p.specimen=6;p.beetle=3;g.row[0]='ghola';
  move(g,'reveal');
  move(g,'forces',m=>m.label.includes('Advance'));
  assert.equal(g.prize,0);assert.equal(p.beetle,4);
  assert.equal(g.row.length,2);
  move(g,'buy',m=>m.source==='row' && m.i===0 && m.top);
  assert.equal(p.deck.at(-1),'ghola');assert.equal(g.row.length,2);
});
test('combat ties drop one reward tier and 0 strength receives nothing',()=>{
  const g=table(),[a,b,c,d]=g.players;
  g.phase='combat';g.passes=0;g.combatants=[a.pid,b.pid,c.pid];
  a.troops=b.troops=2;c.troops=1;d.sword=12;
  g.conflict={name:'Test',rewards:['vp','spice:2','water']};
  for(let i=0;i<3;i++)move(g,'pass');
  assert.equal(a.spice,2);assert.equal(b.spice,2);assert.equal(c.water,2);
  assert.equal(d.water,1);assert.equal(g.round,2);
  assert.equal(g.battle.length,3);
});
test('dreadnought alone participates, reopens after pass and covers control for one combat',()=>{
  const g=table(),[a,b]=g.players;
  g.phase='combat';g.passes=0;g.combatants=[a.pid,b.pid];
  g.control.Carthag=b.pid;a.dreads=1;b.troops=1;
  b.intrigue=[{name:'Feint',when:'combat',effect:'sword'}];
  a.intrigue=[{name:'Ambush',when:'combat',effect:'sword:4'}];
  g.conflict={name:'Test',rewards:['vp','spice:2','water']};
  move(g,'pass');move(g,'plot');move(g,'pass');assert.equal(g.turn,a.pid);
  move(g,'plot');move(g,'pass');move(g,'pass');assert.equal(g.phase,'occupy');
  move(g,'occupy',m=>m.label==='Carthag');
  assert.equal(g.blockade.Carthag.pid,a.pid);assert.equal(a.hangar,0);
  g.phase='combat';g.turn=b.pid;g.combatants=[b.pid];g.passes=0;
  g.conflict={name:'Test',rewards:['vp','spice:2','water']};b.troops=1;
  move(g,'pass');assert.equal(a.hangar,1);
  assert(!g.blockade.Carthag);assert.equal(g.control.Carthag,b.pid);
});
test('bot matches finish across every legal configuration and seat count',()=>{
  for(let n=2;n<=4;n++)for(const ix of [false,true])for(const imm of [false,true])
    for(const variant of ['standard',...ix?['epic']:[],...imm?['eleven']:[]])for(const draft of ['dice','reverse','random']){
      const g=game(n,{ix,imm,draft,variant});
      while(g.phase!=='final' && g.rev<1200){
        const plan=G.bot(g,g.turn);assert(plan,g.phase);
        assert(G.pick(g,g.turn,plan.move).ok);
        for(const p of g.players) {
          assert(p.garrison+p.specimen+p.troops+p.negotiators<=12);
          assert(p.dreads+p.hangar<=2);
          for(const k of ['spice','solari','water','agents','negotiators','garrison','specimen','troops','dreads','hangar','persuasion'])assert(p[k]>=0,k);
        }
      }
      assert.equal(g.phase,'final');assert(G.result(g).length);assert(!g.winners.includes('hagal'));
    }
});
