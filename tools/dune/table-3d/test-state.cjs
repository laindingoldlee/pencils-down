
const fs=require('fs'),assert=require('node:assert/strict')
const cards=require('./original/cards.json')
const boards=require('./original/boards.json').boards
if (fs.existsSync('build/cards.json')) {
  const catalog = require('./build/cards.json')
  for (const c of Object.values(catalog)) delete c.img
  assert.deepEqual(catalog, cards)
}
if (fs.existsSync('pack/boards/boards.json')) {
  const parsed = require('./pack/boards/boards.json').boards
  for (const [id,board] of Object.entries(boards)) assert.deepEqual(board.regions, parsed[id].regions)
}
const test=()=>{
 const closeDialog=()=>{},viewHome=()=>{},refresh=()=>{save()},toast=()=>{},homePiece=()=>[0,0],matchMedia=()=>({matches:false}),localStorage={setItem:()=>{}}
 let animation,hot
 for(let key of BOARD_KEYS){
  for(let i=2;i<=4;i++){
   activate(key,i)
   assert.equal(S.players.length,i)
   for(let p of S.players){
    let cards=[...p.deck,...p.hand]
    assert.equal(cards.length,10)
    assert.equal(cards.filter(c=>c.endsWith('experimentation')).length,imOn()?2:0)
   }
   assert.equal(S.conflicts.length,10);assert.equal(S.row.length,5)
   assert.equal(S.tech.flat().length,ixOn()?18:0);assert.equal(S.trow.length,imOn()?2:0)
   let initial=JSON.stringify(S)
   place('heighliner')
   assert.equal(initial,JSON.stringify(S))
   place('wealth');assert.equal(player().solari,2);undo();assert.equal(initial,JSON.stringify(S))
   player().water=2;place('research-station');assert.equal(player().hand.length,imOn()?7:8)
   undo()
   if(imOn()){researchNext('research-1-1');assert.equal(player().specimen,1);researchNext('research-2-2');assert.equal(player().beetle,1);undo();undo()}
   if(ixOn()){place('smuggling');assert.equal(player().freight,1);undo()}
   activate(key,i)
   for(let round=1;round<=10;round++){
    assert.equal(S.round,round)
    for(let j=0;j<i;j++){
     assert.equal(S.placed,false)
     selected=0;place(['arrakeen','wealth','imperial-basin','stillsuits'][j]);assert.equal(S.placed,true);advance()
    }
    for(let j=0;j<i;j++){advance();assert.equal(player().passed,true);advance()}
    assert.equal(S.combat,true);advance()
   }
   assert.equal(S.finished,true)
  }
  console.log(key,'2 to 4 seats, ten rounds passed')
 }
}
const logic=fs.readFileSync('game/state.js','utf8')
new Function('CARDS','BOARDS','assert',logic+'\n'+test.toString().slice(test.toString().indexOf('{')+1,-1))(cards,boards,assert)

