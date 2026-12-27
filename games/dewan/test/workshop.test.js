'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const R=require('../rules.cjs');

test('Every seat can rehearse a legal camp on its own map without touching the session or reading a hand',async()=>{
 const {workshop,lessonMarkup}=await import('../public/workshop.mjs');
 for(const n of [2,3,4])for(const variant of ['base','lake','downpour','volcano',...(n===4?['teams']:[])]){
  const ids=Array.from({length:n},(_,i)=>'seat'+i);
  const g=R.newGame(ids,{variant},2*n+1);
  for(let t=0;t<n+3;t++)R.act(g,g.turn,R.choose(R.tableView(g,g.turn)));
  const before=JSON.stringify(g);
  for(let viewer=-1;viewer<n;viewer++){
   const source=R.tableView(g,viewer);
   const forbidden=()=>{throw Error('Live hand or move used by practice')};
   Object.defineProperty(source,'moves',{get:forbidden});
   for(const p of source.players)Object.defineProperty(p,'hand',{get:forbidden});
   const demo=workshop(source),initial=demo.guide();
   assert.equal(initial.board.players.some(p=>p.hand),false);
   assert.equal(initial.board.n,n);
   assert.equal(initial.board.market[initial.targets[0].id],initial.story);
   const first=demo.go(1),second=demo.go(2);
   const i=first.targets[0].id,j=second.targets[0].id;
   assert.equal(j-i,1);
   const hand=first.board.row.slice(i,j+1);
   const home=demo.go(3).targets[0].id,end=demo.go(4).targets[0].id;
   const review=demo.go(5),pay=hand.indexOf(review.card);
   assert.equal(review.board.cells[home].t,'H');
   assert.ok(review.board.cells[home].near.includes(end));
   assert.equal(review.terrain,review.board.cells[end].t);
   assert.ok(R.checkRoute({...g,cells:review.board.cells},{hand,camps:[home]},[home,end],[1-pay,pay]));
   const next=demo.go(6);
   assert.deepEqual(next.board.last.path,[home,end]);
   assert.equal(next.board.cells[end].owner,next.me);
   assert.notEqual(next.me,next.other);
   assert.equal(next.targets[0].id,next.other);
   assert.equal(demo.go(7).cam.index,next.other);
   assert.equal(demo.go(8).cam.index,next.me);
   const restarted=demo.go(0);
   assert.deepEqual(restarted.board.players,initial.board.players);
   assert.deepEqual(restarted.board.cells,initial.board.cells);
   for(let step=0;step<initial.total;step++){
    const info=demo.go(step);
    for(const zh of [false,true]){
     const markup=lessonMarkup(info,zh,{button:(k,t)=>k+' '+t,image:k=>k});
     assert.ok(markup.includes(zh?'重新開始':'Restart'));
     assert.ok(markup.includes(zh?'略過':'Skip'));
     assert.ok(!markup.includes('undefined'));
     assert.ok(!markup.includes('commit'));
    }
   }
  }
  assert.equal(JSON.stringify(g),before);
 }
});
