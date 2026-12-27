'use strict';
// Deterministic deal order for the isolated process so regressions can be reproduced.
const R=require('../../../games/dewan/rules.cjs'),assert=require('node:assert/strict');
let x=21973;
Math.random=()=>{x=(1664525*x+1013904223)>>>0;return x/4294967296};
const output=[];
for(const variant of ['base','volcano','downpour','lake','teams']){
 for(const n of variant==='teams'?[4]:[2,3,4]){
  const rounds=Number(process.argv[2]||100);
  let exhausted=0,stalled=0,actions=0,max=0;
  for(let i=0;i<rounds;i++){
   const ids=Array.from({length:n},(_,k)=>'player'+k),g=R.newGame(ids,{variant,difficulty:['easy','normal','hard'][i%3]},i+1);
   while(g.phase!=='final'&&g.rev<300){
    const v=R.tableView(g,g.turn),m=R.choose(v);
    assert.equal(v.players.filter(v=>v.hand).length,1);
    assert.ok(R.act(g,g.turn,m));actions++;
   }
   assert.equal(g.phase,'final');assert.ok(g.winners.length);
   assert.equal(g.players.flatMap(p=>p.hand.concat(p.stored)).length+g.draw.length+g.row.length+g.discard.length+g.supply.length,55);
   max=Math.max(max,g.rev);
   if(g.exhausted)exhausted++;
   if(!g.finalRound)stalled++;
  }
  output.push({variant,n,rounds,actions,max,exhausted,stalled});
 }
}
console.table(output);
console.log(output.reduce((n,r)=>n+r.rounds,0),'completed games');
