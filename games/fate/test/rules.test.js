const test=require('node:test'),a=require('node:assert/strict'),F=require('../rules.cjs');
function finish(s){
 a.ok(s.outcome);
 for(const p of s.P)go(s,p.i,'abstain');
 a.ok(s.win)
}
function setup(n=4){
 const s=F.start(n,212399);s.queue=[];s.phase='act';
 s.P.forEach((p,i)=>{p.v=[];p.r=7;p.bad=i===n-1;p.dead=false;p.h=[i,40+i,80+i,120+i]});
 s.fate=[5,8,7];return s
}
function place(s,terms){
 let serial=[8,48,88,128,161];
 s.pool=Array.from(terms,(as,i)=>({ids:[serial[F.suits.indexOf(as)]++],up:i<4,as}))
}
function go(s,i,key,cards=[],rest={}){a.ok(F.act(s,i,{key,cards,rev:s.rev,...rest}),key+' refused in '+s.phase)}
test('Justice identifies each revealed hand by seat number',()=>{
 const s=setup();
 s.P[0].h=[160,4,44,84,124];s.tarot[0]=11;
 go(s,0,'arc0',[0,1,2,3,4]);
 const msg=s.log.find(x=>x.startsWith('正義公開'));
 a.match(msg,/1 號 空 · 2 號 ABCD · 3 號 ABCD · 4 號 ABCD/);
});
test('4–8 seats, only owner data, distinct roles, full decks',()=>{
 for(let i=4;i<=8;i++){
  const s=F.start(i,10001);
  a.ok(F.invariant(s,i));a.equal(s.P.filter(p=>p.bad).length,i>=7?2:1);
  a.equal(new Set(s.P.map(p=>p.r)).size,i);a.ok(s.P.every(p=>p.h.length===4&&p.v.length===(p.r===6?2:1)));
  a.deepEqual(s.up,[true,true,true,false,false,false]);a.deepEqual(s.need,Array(4).fill(i===4?2:3));
  const v=F.view(s);a.ok(!['hand','notes','bad','seed','moves','alt','pass'].some(k=>k in v));
  a.deepEqual(v.fate,[-1,-1,-1]);a.deepEqual(v.tarot.slice(3),[-1,-1,-1]);
  a.ok(v.P.every(p=>!p.id&&!p.v&&!p.h));a.equal(F.view(s,0).hand.length,4);
 }
 a.throws(()=>F.start(3));a.throws(()=>F.start(9))
});
test('public four then backs, no hidden IDs, stale and malformed moves rejected',()=>{
 const s=setup();go(s,0,'pool',[0,1,2]);go(s,1,'decline');
 let prev=structuredClone(s);
 for(let m of [{cards:[0,0]},{cards:[22]},{cards:[1],rev:0},{cards:[0],targets:[1]},{cards:[3],src:[0]}]){
  a.equal(F.act(s,1,{rev:s.rev,key:'pool',...m}),false)
 }
 a.deepEqual(s,prev);go(s,1,'pool',[0,1,2]);let pub=F.view(s);
 a.deepEqual(pub.pool,['A','B','C','A','?','?']);a.deepEqual(pub.event.cards,['A','?','?'])
});
test('failed pools clear, shrink all requirements, 3 fails end or 4/5 seat exception',()=>{
 for(let n of [4,5,6,7,8]){
   const s=setup(n);s.turn=2;
   for(let i=0;i<3;i++){
    place(s,'A'.repeat(F.goal(s)-1));go(s,0,'pool',[0]);
    a.equal(s.pool.length,0);
    if(n<=5&&i===1){a.equal(s.ch,1);a.equal(s.phase,'draw');a.equal(s.active,0);break}
    a.deepEqual(s.need,Array(4).fill((n===4?1:2)-i));a.equal(s.turn,1);
    if(i===2){finish(s);a.equal(s.win.bad,true);break}
    go(s,0,'decline')
   }
 }
});
test('persistent arcana, hand sizes after Fate, first draw and requirements after transition',()=>{
 const s=setup();s.fate=[4,6,7];s.bin=[165];let old=s.tarot.slice();
 place(s,'AABBCCDDXA');go(s,0,'pool',[0]);
 a.equal(s.ch,1);a.equal(s.active,0);a.equal(s.phase,'draw');a.deepEqual(s.need,[2,2,2,2]);
 a.deepEqual(s.P.map(p=>p.h.length),[4,4,4,4]);a.deepEqual(s.tarot,old);
 a.deepEqual(s.up,[true,true,true,true,false,false]);go(s,0,'decline');
 place(s,'AAABBBCCCDDDX');go(s,0,'pool',[1]);
 a.equal(s.ch,2);a.deepEqual(s.P.map(p=>p.h.length),[5,6,6,6]);a.ok(s.need.every(x=>x>=3&&x<=8));a.deepEqual(s.tarot,old);
});
test('hard deadlines 5,7,9',()=>{
 for(let ch=0;ch<3;ch++){let s=setup();s.ch=ch;s.turn=5+2*ch;s.order=[0];go(s,0,'extra');finish(s);a.ok(s.win.bad);a.match(s.win.reason,/期限/)}
});
test('simultaneous passing, including short hands, any reply order',()=>{
 const s=setup();s.P[2].h=[2];s.order=[0];go(s,0,'extra');
 const before=s.P.map(p=>p.h.slice()),rev=s.rev;
 for(const i of [3,1,0]){
  go(s,i,'pass',[0,1],{rev});a.deepEqual(s.P.map(p=>p.h),before);
  a.equal(F.act(s,i,{key:'pass',cards:[0,1],rev}),false)
 }
 go(s,2,'pass',[0],{rev});
 for(const p of s.P)a.deepEqual(p.h,before[p.i].slice(2).concat(before[(p.i+3)%4].slice(0,2)));
 a.equal(s.turn,2)
});
test('Strength conceals zero and two discarded daggers from others',()=>{
 const s=setup();s.P[1].h.push(160,161);s.tarot[0]=8;
 go(s,0,'arc0',[0,1,3],{targets:[1]});
 const other=structuredClone(s);go(s,1,'secret',[4,5]);go(other,1,'secret');
 a.deepEqual(F.view(s),F.view(other));a.deepEqual(F.view(s,0),F.view(other,0));a.notDeepEqual(F.view(s,1).hand,F.view(other,1).hand);
});
test('World needs the last covered card and all other chargeable public arcana exhausted in III',()=>{
 for(const ch of [0,1,2])for(const last of [true,false]){
  const s=setup();s.ch=ch;s.tarot=[1,0,14,9,8,21];s.used=[1,0,0,1,1,0];s.P[0].h=[80,81,82,2];s.up[3]=true;s.up[4]=last;
  go(s,0,'C',[0,1,2],{arg:5});a.equal(!!s.outcome,ch===2&&last);if(s.outcome){finish(s);a.equal(s.win.bad,false)}
 }
});
test('Judgment survives a roll of 3',()=>{
 const s=setup();s.ch=1;s.fate[1]=0;s.P[1].h.push(168);
 s.seed=1;for(let i=1;i<=65536;i++){let x=i;x^=x<<13;x^=x>>>17;x^=x<<5;x^=x<<13;x^=x>>>17;x^=x<<5;if(Math.floor((x>>>0)/4294967296*6)===2){s.seed=i;break}}
 place(s,'AABBCCDDXA');go(s,0,'pool',[0]);a.ok(s.log.some(x=>x.includes('擲出 3')));a.equal(s.P[1].dead,false)
});
test('X thresholds, extra life and accusation',()=>{
 for(const [i,r,x,dead]of [[0,3,3,false],[0,3,4,true],[0,6,4,false],[0,6,5,true],[3,2,6,false]]){
   let s=setup();s.deck=[8];s.P[i].r=r;s.P[i].h=Array.from({length:x},(_,j)=>160+j);go(s,0,'extra');a.equal(s.P[i].dead,dead);if(i===3){finish(s);a.ok(s.win.bad)}
 }
 let s=setup();s.P[2].dead=s.hadDeath=true;go(s,0,'accuse',[],{targets:[3]});go(s,1,'yes');go(s,3,'no');go(s,0,'identify',[],{targets:[1]});finish(s);a.equal(s.win.bad,false);
 s=setup();s.P[2].dead=s.hadDeath=true;go(s,0,'accuse',[],{targets:[1]});go(s,1,'no');go(s,3,'yes');finish(s);a.equal(s.win.bad,true)
});
test('1000 seeded matches across all counts conserve cards and terminate',()=>{
 let wins=0,moves=0;
 for(let k=1;k<=1000;k++){
  const n=4+k%5,s=F.start(n,k*5741);
  while(!s.win){
   const i=s.queue[0]?.i??(s.phase==='pass'?s.P.find(p=>!p.dead&&!s.pass[p.i])?.i:s.active);
   const v=F.view(s,i),m=F.bot(v);if(!F.act(s,i,m))throw Error(JSON.stringify({k,i,phase:s.phase,m,role:v.P[i].r,hand:v.hand,moves:v.moves}));
   if(!F.invariant(s,n)||s.rev>500)throw Error('seed '+k);
   moves++;
  }
  if(!s.win.bad)wins++
 }
 console.log({moves,keeperWins:wins})
});
test('all 30 Fate events resolve through real contributions and optional choices',()=>{
 for(let ch=0;ch<3;ch++)for(let k=0;k<F.fates[ch].length;k++){
  const s=setup(6);s.ch=ch;s.need=[2,2,2,2];s.fate[ch]=k;s.bin.push(160,161,162);
  place(s,'ABCDABCDXABC');go(s,0,'pool',[1]);
  for(let i=0;i<60&&s.queue.length&&!s.win;i++){
   let seat=s.queue[0].i;const m=F.bot(F.view(s,seat));a.ok(F.act(s,seat,m),F.fates[ch][k])
  }
  a.ok(s.open[ch]);a.ok(s.win||s.ch===ch+1);a.ok(!s.queue.length)
 }
});
test('all 22 revelations offer the right payment and resolve',()=>{
 for(let k=0;k<22;k++){
   const s=setup(6);s.tarot=[k,17,18,2,1,0];s.P[2].dead=true;
   const c=F.cost[k].replace('**','AB'),types=t=>F.suits.indexOf(t)*40;
   s.P[0].h=[...c].map((t,i)=>types(t)+8+i).concat([2,42,82,122]);let v=F.view(s,0);
   const move=v.moves.find(j=>j.key==='arc0');
   if(k===21){a.equal(move,undefined);continue}
   a.ok(move,F.arc[k]);a.equal(move.cost,F.cost[k]);
   const indices=Array.from({length:move.min},(_,i)=>i);
   go(s,0,move.key,indices,{targets:move.targets?.slice(0,move.n)||[],arg:move.values?.[0]});
   if(k===8){a.equal(s.queue[0].k,'secret');go(s,0,'secret')}
   a.equal(s.used[0],k===13||k===18&&s.tarot[0]!==18?0:1)
 }
});
test('A, B, D, sacrifice, thief, weaving and resurrection use public and private surfaces',()=>{
 let s=setup();s.P[1].v=[3];s.P[0].h=[0,1,2,4];go(s,0,'A',[0,1,2],{targets:[1]});
 a.match(F.view(s,0).notes[0],/怠惰/);a.equal(F.view(s).P[1].v,'');
 s=setup();s.P[0].h=[40,41,42,4];go(s,0,'B',[0,1]);a.equal(s.P[0].h.length,5);
 s=setup();place(s,'ABCDXBD');s.P[0].h=[120,121,122,4];go(s,0,'D',[0,1,2]);a.deepEqual(F.view(s).pool,['A','B','C','D','X','B','?']);
 s=setup();place(s,'ABCD');s.P[0].h=[40,41,42,4];go(s,0,'sac',[0,1]);a.equal(F.view(s).pool[4],'*');a.equal(s.pool[4].ids.length,2);
 s=setup();place(s,'ABCDX');s.P[0].r=2;go(s,0,'thief');a.equal(F.view(s).pool[4],'?');a.equal(F.view(s,0).moves[0].source[0],'X');go(s,0,'swap',[3],{src:[0]});a.equal(s.pool[4].as,'D');a.ok(s.P[0].once);
 s=setup();s.P[0].r=3;s.bin=[162,92];go(s,0,'weave',[0,1],{src:[0,1]});a.match(s.log[0],/換回 XC/);
 s=setup();s.P[0].r=5;s.P[1].dead=true;go(s,0,'revive',[],{targets:[1]});a.ok(!s.P[1].dead&&s.P[0].once)
});
test('party module: seats, late viewer, bots, scoreboard, and teardown',()=>{
 const engine=require('../engine.js'),ids=['a','b','c','d'];
 const g=engine.start({onlineIds:()=>ids,isBot:i=>i!=='a',broadcast:()=>{}});
 a.equal(engine.view(g,'late').hand,undefined);a.equal(engine.bot(g,'late'),null);
 let n=0;while(!g.s.win&&n++<500){let pid=ids.find(id=>engine.bot(g,id));a.ok(pid);a.equal(engine.pick(g,pid,engine.bot(g,pid).move).ok,true)}
 a.ok(g.s.win);a.equal(engine.result(g),null);engine.stop(g);a.equal(engine.pick(g,'a',{}).ok,false)
});

test('Twilight II: independent passing, hidden until ready, empty and dead hands, no duplicate or stale choices',()=>{
 const s=setup(5);s.order=[0];s.P[1].dead=true;s.P[3].h=[];s.P[4].h=[4];
 go(s,0,'extra');const rev=s.rev,before=s.P.map(p=>[...p.h]);
 a.equal(s.phase,'pass');
 const move=i=>F.view(s,i).moves[0];
 a.deepEqual([move(0).min,move(0).max],[1,2]);a.equal(move(1),undefined);a.equal(move(3),undefined);
 a.deepEqual([move(4).min,move(4).max],[1,1]);
 for(const cards of [[],[1,1],[0,1,2],[0,9]])a.equal(F.act(s,0,{key:'pass',rev,cards}),false);
 a.equal(F.act(s,0,{key:'pass',rev:rev-1,cards:[0]}),false);
 const other=structuredClone(s);
 go(s,0,'pass',[1],{rev});go(other,0,'pass',[2,3],{rev});
 a.deepEqual(F.view(s),F.view(other));a.deepEqual(F.view(s,2),F.view(other,2));
 a.equal(F.act(s,0,{key:'pass',rev,cards:[1,2]}),false);
 go(s,4,'pass',[0],{rev});a.deepEqual(s.P.map(p=>p.h),before);
 go(s,2,'pass',[0,2],{rev});
 a.deepEqual(s.P.map(p=>p.h),[
  [before[0][0],...before[0].slice(2),4],before[1],[before[2][1],before[2][3],before[0][1]],
  [before[2][0],before[2][2]],[]
 ]);a.equal(s.turn,2);a.equal(s.phase,'draw')
});
test('Twilight II: Blessing keeps daggers, draws for each survivor before vow checks and respects hand sizes on refill',()=>{
 const s=setup();s.fate[0]=0;
 const q=s.P[1];q.v=[4];q.r=1;q.h=[160,41,81,121];
 s.P[2].dead=true;s.P[2].h=[162,3];s.deck=Array.from({length:40},(_,i)=>i);
 place(s,'AABBCCDDXA');go(s,0,'pool',[0]);
 a.equal(s.ch,1);a.equal(q.dead,false);
 a.deepEqual(s.P.map(p=>p.h.length),[4,5,2,5]);a.deepEqual(s.P[2].h,[162,3]);
 a.equal(s.deck.length,23);a.match(F.ft[0][0],/各抽一張/)
});
test('Twilight II: Gluttony needs a dedicated extra draw in I and II and 4+ cards at every end',()=>{
 for(const ch of [0,1,2])for(const extra of [0,1,2])for(const size of [3,4,5]){
  const s=setup();s.ch=ch;s.fate=[5,8,7];
  const p=s.P[1];p.r=2;p.v=[5];p.extra=extra;p.h=[1,2,40,41,80].slice(0,size);
  place(s,'AABBCCDDXA');go(s,0,'pool',[0]);
  a.equal(p.dead,size<4||ch<2&&!extra,JSON.stringify({ch,extra,size}));
  if(ch<2)a.equal(p.extra,0)
 }
 const s=setup();s.fate[0]=0;s.P[1].r=3;s.P[1].v=[5];s.P[1].h=[5,47,91];
 place(s,'AABBCCDDXA');go(s,0,'pool',[0]);a.equal(s.P[1].h.length,4);a.equal(s.P[1].dead,true)
});
test('Twilight II: bots can choose either pass count, and stop compulsory extra draws after one',()=>{
 const s=setup();s.P[0].v=[5];s.P[0].r=1;s.P[0].h=[1,42,43,80,81,120];
 const move=()=>F.bot(F.view(s,0));
 a.equal(move().key,'extra');s.P[0].extra=1;a.notEqual(move().key,'extra');
 s.phase='pass';s.passRev=s.rev;a.equal(move().cards.length,2);
 s.P[0].h=[1,42,43];a.equal(move().cards.length,1)
});
