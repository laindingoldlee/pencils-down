'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),F=require('../rules.cjs');
function table(n=4){
 const s=F.start(n,212399);
 Object.assign(s,{queue:[],phase:'act',order:s.P.map(p=>p.i),active:0,left:1,tarot:[5,7,11,4,9,12],fate:[0,6,7]});
 s.P.forEach((p,i)=>Object.assign(p,{bad:i===n-1,h:[i,40+i,80+i,120+i],dead:false,v:[i],r:7,personal:2}));
 return s
}
function play(s,i,key,cards=[],params={}){
 assert.equal(F.act(s,i,{key,rev:s.rev,cards,...params}),true,key+' failed at '+s.phase)
}
const action=(s,key,i=0)=>F.view(s,i).moves.find(x=>x.key===key);
const pool=(s,str)=>s.pool=Array.from(str,(as,i)=>({as,ids:[i],up:i<4}));
test('individual signs are public and distinct, World excluded, no other private data in the opening',()=>{
 for(let n=4;n<=8;n++)for(let seed=8;seed<60;seed++){
  const s=F.start(n,seed),v=F.view(s);
  assert.equal(new Set([...s.tarot,...v.P.map(p=>p.personal)]).size,n+6);
  assert.ok(v.P.every(p=>p.personal!==21&&!p.h&&!p.id&&!p.v));
  assert.deepEqual(v.tarot.slice(3),[-1,-1,-1]);assert.ok(!v.hand&&!v.notes&&!v.moves&&!v.vows);
  assert.equal(s.deck.length,196-4*n);assert.ok(F.invariant(s,n));
  for(let i=0;i<n;i++){
   const me=F.view(s,i);
   assert.deepEqual(me.vows,s.P[i].v);
   assert.equal(me.P[i].personal,s.P[i].personal);
   assert.ok(!me.moves.some(m=>m.candidate!=null&&me.P[i].r!==4))
  }
 }
});
test('hybrids match two tallies but a single fee slot, including wildcard and leading X costs',async()=>{
 const {manual}=await import('../public/manual.mjs');
 for(const rules of [manual,F]){
  assert.equal(rules.payment('aBCD','ABCDX'),null);
  assert.equal(rules.payment('aDDA','XAAD'),null);
  assert.deepEqual(rules.payment('aaAD','XAAD'),[2,0,3,1]);
  assert.deepEqual(rules.payment('aAbcd','ABCDX'),[1,2,3,4,0]);
  assert.equal(rules.valid({cost:'AX',min:2,max:2},'aB',{cards:[0,1]}),false);
  assert.equal(rules.valid({pair:true,min:2,max:2},'XX',{cards:[0,1]}),false);
  assert.equal(rules.valid({pair:true,min:2,max:2},'aA',{cards:[0,1]}),true)
 }
 const s=table();s.P[0].h=[180,184,188,192];
 assert.equal(F.view(s,0).hand,'abcd');
 pool(s,'ABBCCDDXXX');play(s,0,'pool',[0]);
 assert.deepEqual(s.tally.nums,[2,2,2,2,4]);assert.equal(s.tally.size,11);assert.equal(s.tally.success,true);
 const v=table();v.P[0].h=[180,0,160,161];play(v,0,'sac',[0,1]);assert.deepEqual(v.pool[0],{as:'*',up:true,ids:[180,0]});
 const t=table();t.P[0].h=[160,161];assert.equal(action(t,'sac'),undefined)
});
test('new resource skills show only the owner the last fate and preserve the face-down slot',()=>{
 const s=table();s.P[0].h.push(192);
 play(s,0,'foresee',[0,1,2,3,4]);
 assert.match(F.view(s,0).notes[0],/現在/);assert.equal(F.view(s,1).fate[2],-1);
 assert.doesNotMatch(JSON.stringify(F.view(s)),/現在/);
 const t=table();t.arcDeck=[4,6];play(t,0,'replace',[0,1,2,3],{arg:4});
 assert.equal(t.tarot[4],6);assert.equal(F.view(t).tarot[4],-1)
});
test('lust can respond immediately at three, then again before lethal four, and the choice is private',()=>{
 const s=table(),p=s.P[0];Object.assign(p,{r:1,v:[4,0],h:[160,161,0]});s.deck=[180,184];
 play(s,0,'extra');assert.ok(action(s,'rescue'));assert.equal(F.view(s).active,-1);
 assert.equal(F.view(s,1).P[0].v,'');play(s,0,'declineRescue');assert.equal(p.dead,false);
 s.phase='draw';s.active=0;s.left=1;s.deck=[3,188];play(s,0,'draw');
 assert.equal(p.dead,false);assert.ok(action(s,'rescue'));
 play(s,0,'rescue',[0,3]);assert.equal(p.dead,false);assert.equal(F.view(s).P[0].v,'色慾');assert.equal(s.phase,'act');
 for(const accept of [true,false]){
  const x=table();Object.assign(x.P[0],{r:3,v:[4],h:[160,161]});x.deck=[180,181];x.phase='draw';play(x,0,'draw');
  assert.ok(action(x,'rescue'));
  if(accept)play(x,0,'rescue',[0,1]);else play(x,0,'declineRescue');
  assert.equal(x.P[0].dead,!accept)
 }
});
test('Sin distributes a dagger per living player, Greed punishes voluntary extra draws, Star replaces the hand',()=>{
 let s=table();s.fate[0]=11;s.deck=[160,161,162,163,...Array(20).fill(2)];s.P[2].dead=true;
 pool(s,'AABBCCDDAB');play(s,0,'pool',[0]);assert.deepEqual(s.P.map(p=>p.h.length),[4,5,4,5]);
 assert.equal(s.up.filter(Boolean).length,4);assert.ok(s.log.some(t=>t.includes('罪孽')));
 s=table();s.P[0].r=2;s.P[0].v=[2];play(s,0,'extra');assert.equal(s.P[0].dead,true);
 s=table();s.P[0].shield=1;s.P[0].h=[160,161,180];s.deck=[1,2,3,4,162];play(s,0,'extra');
 assert.equal(s.P[0].shield,0);assert.equal(s.P[0].dead,false);assert.deepEqual(s.P[0].h,[4,3,2,1])
});
test('personal use cannot consume a shared charge, Empress and Death stay spent across chapters',async()=>{
 const {useState,landing}=await import('../public/room.mjs');
 const s=table(8);s.P[0].personal=6;play(s,0,'arc6',[0,3],{targets:[1,2]});
 const v=F.view(s);assert.deepEqual(v.used,[0,0,0,0,0,0]);assert.equal(v.P[0].personalUsed,1);
 assert.equal(useState(v,6,1).dim,1);assert.equal(useState(v,6,2).dim,2);assert.equal(useState(v,14,17).dim,0);
 for(let i=0;i<6;i++){assert.equal(landing(i,i*152).f,0);assert.equal(landing(i,1480).f,1);assert.ok(landing(i,i*152+360).lift>.99)}
 for(const [k,h] of [[3,[80,81,120]],[13,[120,121,122,123]]]){
  const t=table(8);t.P[6].bad=true;t.P[0].personal=k;t.P[0].h=h.slice();if(k===3)pool(t,'ABCDABCDABC');
  play(t,0,'arc6',h.map((_,i)=>i));assert.equal(t.ch,1);
  t.P[0].dead=false;t.P[0].h=h;t.active=0;t.phase='act';
  assert.equal(action(t,'arc6'),undefined);assert.equal(useState(F.view(t),k,0).dim,2)
 }
});
test('World waits for unblocked reveals and remaining table charges, ignoring Fool, Temperance and personal signs',()=>{
 for(const blocked of [-1,5]){
  const s=table(6);s.ch=2;s.tarot=[21,0,14,6,13,4];s.up=[true,true,true,true,true,false];s.blocked=blocked;s.spent=[13];s.used[3]=1;
  play(s,0,'arc3',[0,3],{targets:[1,2]});
  assert.equal(!!s.outcome,blocked===5);
  if(s.outcome)assert.match(s.outcome.reason,/世界/)
 }
 const t=table();t.tarot[0]=15;t.P[0].h=[120,121,122];play(t,0,'arc0',[0,1,2]);
 assert.deepEqual(t.need,[3,3,3,3]);assert.equal(t.drawN,3)
});
test('secret simultaneous scoring includes dead seats, identity-independent bonus, no early disclosure or double counting',()=>{
 const s=table();s.P[1].dead=true;s.P[2].shown=true;s.P[3].h=[160,161,162,163,164,180];
 play(s,0,'extra');const rev=s.rev;assert.ok(s.outcome);assert.equal(s.history.length,0);
 const submit=(i,wrong=false)=>({rev,key:'guess',predictions:s.P.filter(p=>p.i!==i).map(q=>({seat:q.i,vow:wrong?8:q.v[0]}))});
 const copy=structuredClone(s);
 assert.ok(F.act(s,1,submit(1)));assert.ok(F.act(copy,1,submit(1,true)));
 assert.deepEqual(F.view(s),F.view(copy));assert.deepEqual(F.view(s,0),F.view(copy,0));
 assert.equal(F.act(s,1,submit(1)),false);assert.equal(F.act(s,2,{...submit(2),rev:rev-1}),false);
 for(const i of [3,0,2])assert.ok(F.act(s,i,submit(i,i===0)));
 assert.deepEqual(s.win.bonuses,[0,3,3,3]);assert.equal(s.history.length,1);assert.equal(s.win.points[3],9)
});
test('Solitude checks only the first three different players, fourth matters for the bonus',()=>{
 for(const miss of [1,4]){
  const s=table(5);s.P[0].r=1;s.P[0].v=[7];s.turn=5;s.order=[0];play(s,0,'extra');
  assert.equal(action(s,'abstain'),undefined);
  play(s,0,'guess',[],{predictions:[1,2,3,4].map(seat=>({seat,vow:miss===seat?8:seat}))});
  for(let i=1;i<5;i++)play(s,i,'abstain');
  assert.equal(s.win.bonuses[0],0);assert.equal(s.P[0].dead,miss===1)
 }
});
test('a full three-game match reaches the scoreboard with only filtered decisions at every seat count',()=>{
 const engine=require('../engine.js');
 for(let n=4;n<=8;n++){
  const ids=Array.from({length:n},(_,i)=>'p'+i);
  const game=engine.start({onlineIds:()=>ids,isHost:id=>id===ids[0],isBot:()=>true,broadcast(){}});
  for(let round=1;round<=3;round++){
   const s=game.s;
   for(let k=0;!s.win&&k<620;k++){
    const id=ids.find(pid=>engine.bot(game,pid));
    assert.ok(id,'missing action in '+s.phase);
    const {move}=engine.bot(game,id);
    assert.ok(engine.pick(game,id,move).ok);
    assert.ok(F.invariant(s,n))
   }
   assert.ok(s.win);assert.equal(s.history.length,round);
   if(round<3){
    assert.equal(engine.result(game),null);assert.ok(engine.pick(game,ids[0],{key:'nextGame',rev:s.rev}).ok);
    assert.equal(game.s.dealRev,game.s.rev);assert.ok(!game.s.outcome&&!game.s.win)
   }
  }
  const v=engine.view(game,'late');
  assert.deepEqual(engine.result(game),ids.filter((_,i)=>v.totals[i]===Math.max(...v.totals)));
  engine.stop(game)
 }
});
