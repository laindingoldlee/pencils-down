'use strict'
// Run from tools/dune/table-3d with node --test game/preview.test.cjs.
const fs=require('node:fs')
const path=require('node:path')
const {test}=require('node:test')
const assert=require('node:assert/strict')
const source=name=>fs.readFileSync(path.join(__dirname,name+'.js'),'utf8')
const cards=require('../original/cards.json')
const boards=require('../pack/boards/boards.json').boards

function harness(){
 // The same script that ships in the single-file table, with a disposable
 // in-memory save and no WebGL context.
 return new Function('CARDS','BOARDS',source('state')+`
  let animation,hot,saved,saveCount=0
  const localStorage={setItem(_key,value){saved=value;saveCount++}}
  function closeDialog(){}
  function viewHome(){}
  function refresh(){save()}
  return {activate,planTroops,moveTroops,undo,get state(){return S},
   get history(){return historyStack.length},get saved(){return saved},get saveCount(){return saveCount}}
 `)(cards,boards)
}

test('Every troop preview conserves supply and respects both stack limits, including manual overflow',()=>{
 const api=harness()
 for(let troops=0;troops<=19;troops++)for(let battle=0;battle<=12;battle++){
  const original=Object.freeze({troops,battle})
  for(let n=-16;n<=16;n++){
   const q=api.planTroops(original,n)
   assert.equal(q.troops+q.battle,troops+battle)
   assert.ok(q.troops>=0&&q.troops<=Math.max(12,troops))
   assert.ok(q.battle>=0&&q.battle<=12)
   assert.equal(q.battle-battle,q.delta)
   if(n===0)assert.equal(q.delta,0)
   if(n>0)assert.equal(q.delta,Math.min(n,troops,12-battle))
   if(n<0)assert.equal(Math.abs(q.delta),Math.min(-n,battle,Math.max(0,12-troops)))
  }
 }
})

test('A whole order saves and undoes exactly once, with no side effects from previews or invalid orders',()=>{
 for(const key of Object.keys(boards))for(const seats of [2,3,4]){
  const api=harness()
  api.activate(key,seats)
  const initial=JSON.stringify(api.state),saved=api.saved
  for(let i=0;i<seats;i++){
   const p=api.state.players[i]
   for(const amount of [0,1,2,3,2,1,0])api.planTroops(p,amount)
   for(const amount of [-1,4,0,.5,Infinity,null,'2'])assert.equal(api.moveTroops(i,amount),false)
  }
  assert.equal(api.history,0)
  assert.equal(api.saved,saved)
  assert.equal(api.saveCount,1)
  assert.equal(JSON.stringify(api.state),initial)
  for(let i=0;i<seats;i++){
   assert.equal(api.moveTroops(i,3),true)
   assert.equal(api.history,1)
   assert.equal(api.state.players[i].battle,3)
   assert.equal(api.state.players[i].troops,0)
   assert.equal(api.moveTroops(i,-2),true)
   assert.equal(api.history,2)
   assert.equal(api.state.players[i].battle,1)
   assert.equal(api.state.players[i].troops,2)
   api.undo();assert.equal(api.state.players[i].battle,3)
   api.undo();assert.equal(api.saved,saved);assert.equal(api.history,0)
  }
 }
})

test('The overhead and angled table presets keep all four layouts inside the unobstructed frame',()=>{
 const render=source('render')
 const layout=render.slice(render.indexOf('function framing('),render.indexOf('function camera('))
 const {cos,sin}=Math
 for(const board of Object.values(boards)){
  const {framing,fitDistance}=new Function('BW','sin','cos',layout+'return {framing,fitDistance}')(board.units[0]*.07,sin,cos)
  for(const mode of ['top','angle','board'])for(const [width,height] of [[390,650],[1440,760],[2136,925],[640,289]]){
   const frame=framing(mode),T=frame.tilt
   const tx=.321*width/height,ty=.321,dist=fitDistance(frame,.969*tx,.969*ty)
   if(mode==='top')assert.equal(T,0)
   let peak=0
   for(const x of [-frame.w/2,frame.w/2])for(const z of [-frame.d/2,frame.d/2])for(const y of [0,4]){
    const depth=dist-y*cos(T)-z*sin(T)
    peak=Math.max(peak,Math.abs(x/depth/tx),Math.abs((y*sin(T)-z*cos(T))/depth/ty))
   }
   assert.ok(peak>.96&&peak<.97)
  }
 }
})
