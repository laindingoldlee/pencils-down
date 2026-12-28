'use strict';
const test=require('node:test'),a=require('node:assert/strict');
const F=require('../rules.cjs'),E=require('../engine.js');
function deal(n=4){
 const s=F.start(n,212399);s.queue=[];s.phase='act';s.active=0;s.left=1;s.order=s.P.map(p=>p.i);
 s.P.forEach((p,i)=>{p.r=7;p.v=[i];p.dead=false;p.bad=i===n-1;p.h=[i,40+i,80+i,120+i]});
 s.fate=[0,6,7];return s
}
function place(s,cards){
 s.pool=Array.from(cards,(as,i)=>({as,ids:as==='*'?[1,2]:[i],up:as==='*'||i<(s.ch?F.goal(s)-s.n:4)}))
}
function act(s,i,key,cards=[],props={}){
 a.equal(F.act(s,i,{key,cards,rev:s.rev,...props}),true,key+' rejected at '+s.phase);
}
const move=(s,i,k)=>F.view(s,i).moves.find(x=>x.key===k);
test('threshold and public quota scale with seats, independently of the number alive',()=>{
 for(let n=4;n<=8;n++){
  const s=deal(n);s.P[2].dead=true;
  for(let c=0;c<3;c++){
   s.ch=c;const v=F.view(s),shown=c?v.goal-n:4;
   a.equal(v.faceUp,shown);a.equal(v.goal,v.need.reduce((x,y)=>x+y,0)+n-1);
   place(s,'A'.repeat(shown-1));s.phase='act';s.active=0;s.left=1;
   act(s,0,'pool',[0,1]);a.deepEqual(F.view(s).event.cards,[s.ch===0?'A':s.ch===1?'C':'A','?']);
   s.P[0].h=c===0?[80,120,1,41]:[1,41,81,121]
  }
 }
});
test('an overfilled pool publishes only suit totals, matching the pre-transition state',async()=>{
 const {describeTally}=await import('../public/tally.mjs');
 const s=deal();place(s,'AABCDBDDXX');s.P[0].h=[80,1,2,45];
 const other=structuredClone(s);[other.pool[5],other.pool[9]]=[other.pool[9],other.pool[5]];
 a.equal(F.view(s).tally,null);
 for(const x of [s,other])act(x,0,'pool',[0,1,2]);
 const v=F.view(s),t=v.tally;
 a.deepEqual(t,F.view(other).tally);a.deepEqual(t,F.view(s,1).tally);
 a.equal(t.size,13);a.equal(t.goal,11);a.equal(t.ch,0);a.equal(v.ch,1);
 a.deepEqual(t.nums,[4,2,2,3,2]);a.deepEqual(t.need,[2,2,2,2]);
 a.ok(t.success);a.equal(describeTally(t).verdict,'開池成功');
 a.ok(!('ids' in t||'cards' in t||'actor' in t));a.deepEqual(v.pool,[]);
 act(s,0,'decline');a.deepEqual(F.view(s).tally,t);
});
test('wild pairs fill deficits without erasing daggers or duplicating cards',async()=>{
 const {describeTally}=await import('../public/tally.mjs');
 for(const x of [6,7]){
  const s=deal(8);s.need=[2,2,2,2];place(s,x===6?'AAABCCDDXXXXXX':'AABCCDDXXXXXXX');s.P[0].h=[40,41,0,80];
  act(s,0,'sac',[0,1]);
  a.deepEqual(s.event.cards,['*']);a.equal(s.tally.wild,1);a.deepEqual(s.tally.bonus,[0,1,0,0]);
  a.equal(s.tally.success,x===6);a.match(describeTally(s.tally).wild,/B ＋1/);
  if(x===7)a.match(describeTally(s.tally).detail,/匕首達 7 張/);
 }
 const s=deal();place(s,'AAAAAABB*X');act(s,0,'pool',[0]);
 a.match(describeTally(s.tally).detail,/C 缺 1.*D 缺 2/);
});
test('a retry resets the clock, preserving chapter powers, vow progress, extra turns and insurance',()=>{
 const s=deal(6);s.turn=5;s.used[0]=2;s.insured=true;s.fail=2;
 Object.assign(s.P[0],{woven:true,once:true,extra:1,opened:true,double:true});
 place(s,'A'.repeat(F.goal(s)-1));act(s,0,'pool',[0]);
 a.equal(s.fail,3);a.equal(s.turn,1);a.equal(s.phase,'draw');a.equal(s.active,0);
 a.equal(s.left,2);a.equal(s.used[0],2);a.equal(s.P[0].extra,1);a.ok(s.P[0].once&&s.P[0].woven&&s.P[0].opened);
 act(s,0,'decline');place(s,'X'.repeat(F.goal(s)-1));act(s,0,'pool',[0]);
 a.ok(s.outcome.bad);a.ok(s.tally.terminal);
});
test('forced opening and direct Death have distinct reveals, Empress checks the lowered goal',()=>{
 const s=deal(5);s.fail=1;place(s,'X'.repeat(F.goal(s)-1));act(s,0,'pool',[0]);
 a.ok(s.tally.forced);a.equal(s.tally.success,false);a.equal(s.ch,1);
 const d=deal(8);d.tarot[0]=13;d.P[0].h=[120,121,122,123];place(d,'ABXX');
 act(d,0,'arc0',[0,1,2,3]);a.equal(F.view(d).tally,null);
 const e=deal();e.tarot[0]=3;e.P[0].h=[80,81,120,5];place(e,'ABC');act(e,0,'arc0',[0,1,2]);
 a.equal(e.tally.goal,3);a.deepEqual(e.tally.need,[0,0,0,0]);a.ok(e.tally.success)
});
test('third chapter sloth is public, owns flips only and releases the lock on death',()=>{
 const s=deal(5);s.ch=2;s.P[1].r=2;s.P[1].v=[3,7];s.tarot[0]=14;
 s.P[0].h=s.P[1].h=[80,81,82,41];
 a.equal(F.view(s).P[1].v,'怠惰');a.deepEqual(F.view(s).sloth,[1]);
 a.equal(move(s,0,'C'),undefined);a.ok(move(s,0,'arc0'));
 s.active=1;a.ok(move(s,1,'C'));s.active=0;s.P[1].dead=true;a.ok(move(s,0,'C'))
});
test('Pride needs exactly three distinct other seats, including dead players',()=>{
 const s=deal(6);s.ch=2;s.fate[2]=7;s.P[1].dead=true;
 s.P[0].v=[7];s.P[0].r=0;s.need=[2,2,2,2];place(s,'AAABBBCCCDDD');act(s,0,'pool',[0]);
 const o=move(s,0,'guess');a.ok(o.eligible.includes(1));a.ok(!o.eligible.includes(0));
 const predictions=[1,3,4,2].map(seat=>({seat,vow:seat}));
 a.equal(F.act(s,0,{key:'guess',rev:s.rev,predictions:predictions.map(x=>({...x,seat:1}))}),false);
 act(s,0,'guess',[],{predictions});
 for(let i=1;i<s.n;i++)act(s,i,'abstain');
 a.equal(s.win.bonuses[0],3);
 a.equal(s.win.bad,false);a.ok(!s.P[0].dead)
});
test('anonymous vote is atomic, survives out-of-order replies and rejects repeat votes and dead seats',()=>{
 const s=deal(5);s.hadDeath=s.P[3].dead=true;
 a.equal(move(s,4,'accuse'),undefined);
 act(s,0,'accuse',[],{targets:[4]});const rev=s.rev,other=structuredClone(s);
 a.deepEqual(F.view(s).vote,{by:0,to:4,required:2,received:1,total:4});
 a.ok(!move(s,0,'yes'));a.equal(move(s,3,'yes'),undefined);
 act(s,2,'yes');act(other,2,'no');
 a.deepEqual(F.view(s),F.view(other));a.deepEqual(F.view(s,0),F.view(other,0));a.deepEqual(F.view(s,1),F.view(other,1));
 a.equal(F.act(s,2,{key:'no',rev}),false);a.equal(F.act(s,1,{key:'yes',rev:rev-1}),false);
 for(const x of [s,other]){
   act(x,4,'no',[],{rev});a.equal(F.view(x).P[4].id,'');
   act(x,1,'no',[],{rev});a.equal(F.view(x).vote,null)
 }
 a.ok(s.P[4].dead);a.equal(F.view(s).P[4].id,'背誓者');
 a.equal(F.view(other).P[4].id,'');a.equal(other.P[4].dead,false);a.equal(other.active,1);
 act(s,0,'identify',[],{targets:[1]});a.equal(s.outcome.bad,false)
});
test('thief can exchange up to three covered cards only, weaver trades at most one X across both piles',()=>{
 const s=deal(6);s.P[0].r=2;place(s,'ABCD*XCBDA');act(s,0,'thief');
 const swap=move(s,0,'swap');a.equal(swap.max,3);a.deepEqual(swap.source,[...'XCBDA']);
 a.ok(!F.act(s,0,{key:'swap',rev:s.rev,cards:[0,1,2,3],src:[0,1,2,3]}));
 act(s,0,'swap',[0,1,2],{src:[0,1,2]});
 a.deepEqual(s.pool.slice(0,8).map(c=>c.as),[...'ABCD*ABC']);
 a.deepEqual(F.view(s).pool,[...'ABCD*?????']);
 const w=deal();w.P[0].r=3;w.P[0].h=[160,0,41];w.bin=[161,82,123];
 a.equal(F.act(w,0,{rev:w.rev,key:'weave',cards:[0,1],src:[0,1]}),false);
 act(w,0,'weave',[0,1],{src:[1,2]});a.equal(w.P[0].woven,true)
});
test('Moon respects World without exposing hidden identities, Sun replaces itself when trio is absent',()=>{
 const s=deal();s.tarot=[18,21,0,1,2,3];s.arcDeck=[12,9];s.P[0].h=[40,41,80,81];
 a.ok(!move(s,0,'arc0').values.includes(1));act(s,0,'arc0',[0,1,2,3],{arg:3});
 a.equal(s.tarot[3],9);a.equal(F.view(s).tarot[3],-1);
 const b=deal();b.tarot=[19,1,2,3,4,5];b.arcDeck=[8,9];b.P[0].h=[40,41,120,121];
 a.equal(move(b,0,'arc0').targets,undefined);act(b,0,'arc0',[0,1,2,3]);a.equal(b.tarot[0],9);
});
test('three games aggregate per-seat points, survive ties and require a host to redeal once',()=>{
 const ids=['a','b','c','d'];
 const ctx={onlineIds:()=>ids,isBot:()=>false,isHost:id=>id==='a',broadcast(){}};
 const g=E.start(ctx);
 const players=[{bad:false,dead:false},{bad:false,dead:true},{bad:false,dead:false},{bad:true,dead:true}];
 a.deepEqual(F.score(players,false),[2,3,2,0]);a.deepEqual(F.score(players,true),[1,2,1,7]);
 for(let k=1;k<=3;k++){
  const s=g.s;Object.assign(s,{phase:'act',active:0,left:1,queue:[],order:[0],turn:5,ch:0});
  s.P.forEach((p,i)=>Object.assign(p,{bad:i===3,r:7,v:[],dead:false,h:[i]}));s.deck=[41];
  a.ok(E.pick(g,'a',{key:'extra',rev:s.rev}).ok);
  a.equal(E.result(g),null);
  const rev=s.rev;for(const id of ids)a.ok(E.pick(g,id,{key:'abstain',rev}).ok);
  a.ok(s.win.bad);
  a.equal(s.history.length,k);a.equal(E.view(g,'a').round,k);
  a.deepEqual(E.view(g,'late').totals,[4*k,4*k,4*k,5*k]);
  const next={key:'nextGame',rev:s.rev};
  a.ok(!E.pick(g,'b',next).ok);
  if(k<3){
    a.equal(E.result(g),null);a.ok(E.pick(g,'a',next).ok);a.equal(s.win,null);a.equal(E.view(g,'a').round,k+1);
    a.ok(!E.pick(g,'a',next).ok);a.ok(F.invariant(s,4))
  }else a.ok(!E.pick(g,'a',next).ok)
 }
 a.equal(g.phase,'over');a.deepEqual(E.result(g),['d']);g.s.history[2]=[5,5,5,3];
 a.deepEqual(E.result(g),ids);E.stop(g)
});
