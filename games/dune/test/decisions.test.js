'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const engine=require('../engine');
const content=require('../dune-content');
const {boards}=require('../../../tools/dune/table-3d/pack/boards/boards.json');
function setup(count,opts={}){
  const ids=['red','green','blue','yellow'].slice(0,count);
  return engine.start({onlineIds:()=>ids,playerIds:()=>ids,isHost:()=>false,broadcast(){}},
    {draft:'dice',ix:true,imm:true,...opts});
}
test('The first overhead view fits all four printed maps, market, laboratory and rival without a pole singularity',async()=>{
  const {playBounds,fit,screenRect,between}=await import('../public/framing.mjs');
  const {boardPositions}=await import('../public/board-layout.mjs');
  const {dealBounds}=await import('../public/atelier.mjs');
  for(const [key,b] of Object.entries(boards)){
    const pos=boardPositions(b),width=70*b.units[0]/b.units[1];
    const market=dealBounds('market'),lab=['both','immortality'].includes(key)&&dealBounds('lab');
    for(const rival of [null,pos.get('rival')]){
      const box=playBounds({width,depth:70},market,lab,rival);
      for(const [w,h] of [[320,660],[390,844],[844,390],[1024,600],[1366,768],[1920,1080],[3440,1440]]){
        const area=screenRect(w,h),v=fit(box,{width:w,height:h},area);
        assert.equal(v.tilt,0);assert.equal(v.yaw,0);
        const pixels=h/(2*Math.tan(v.fov*Math.PI/360)*(v.distance-3.6));
        assert(box.width*pixels<=area.width+.001);
        assert(box.depth*pixels<=area.height+.001);
        assert.equal(w/2-v.dx,area.left+area.width/2);
        assert(Object.values(between(v,{...v,yaw:2*Math.PI},.5)).every(Number.isFinite));
        for(const [x,z] of [[-width/2,35],[width/2,35],[market.x+market.width/2,-51.8],
          [lab?lab.x-lab.width/2:0,0],[rival?rival.x+rival.w/2:0,17]]){
          assert(Math.abs(x-v.x)*pixels<=area.width/2+.01);
          assert(Math.abs(z-v.z)*pixels<=area.height/2+.01);
        }
      }
    }
  }
});
test('A single deploy confirmation selects one actual engine move, including new ships and conditional swords',async()=>{
  const {unitOrders,nextOrder,afterOrder}=await import('../public/orders.mjs');
  for(const leader of ['rhombur','paul']){
    const g=setup(4,{draft:'random'}),p=g.players[0];
    Object.assign(g,{turn:p.pid,phase:'resolve',queue:[],deployment:true});
    Object.assign(p,{leader,garrison:5,hangar:2,dreads:0,troops:0,fresh:1,newShip:1,sword:3});
    const moves=engine.view(g,p.pid).moves;
    const {options:[o],initial}=unitOrders(moves,null);
    assert.equal(afterOrder(p,initial).strength,0);
    const reached=new Map([[initial.move,initial]]);
    for(const q of reached.values())for(const field of ['troops','ships'])for(const by of [1,-1]){
      const n=nextOrder(o,q,field,by);
      if(n)reached.set(n.move,n);
    }
    assert.deepEqual([...reached.keys()].sort(),moves.filter(m=>m.kind==='deploy').map(m=>m.move).sort());
    const selected=o.choices.find(q=>q.troops===2&&q.ships===2);
    const predicted=afterOrder(p,selected);
    assert.equal(nextOrder(o,selected,'troops',1),undefined);
    assert.equal(p.troops,0);
    const command={match:g.match,rev:g.rev,move:selected.move};
    assert(engine.pick(g,p.pid,command).ok);
    const after=engine.view(g,p.pid).players.find(a=>a.pid===p.pid);
    for(const [key,value] of Object.entries(predicted))assert.equal(after[key],value,key);
    assert(!engine.pick(g,p.pid,command).ok);
    assert.deepEqual(engine.publicView(g).moves,[]);
    engine.stop(g);
  }
});
test('Tleilaxu loss swaps the source of a fixed number without exposing options to another seat',async()=>{
  const {unitOrders,nextOrder}=await import('../public/orders.mjs');
  const g=setup(3,{draft:'random'}),p=g.players[0];
  Object.assign(p,{garrison:2,troops:2});
  Object.assign(g,{turn:p.pid,phase:'resolve',queue:[{token:'troopSpecimens'}]});
  const {options:[option],initial}=unitOrders(engine.view(g,p.pid).moves,0);
  assert.equal(option.kind,'lose');assert(option.skip);
  const chosen=nextOrder(option,initial,'troops',1);
  assert.equal(chosen.garrison,1);
  assert.equal(chosen.troops,1);
  assert.equal(unitOrders(engine.view(g,g.players[1].pid).moves,0),null);
  assert(engine.pick(g,p.pid,{match:g.match,rev:g.rev,move:chosen.move}).ok);
  assert.equal(p.specimen,2);
  engine.stop(g);
});
test('Withdrawal trades reach all three-unit mixtures and keep a separate skip',async()=>{
  const {unitOrders,nextOrder,afterOrder}=await import('../public/orders.mjs');
  const g=setup(3,{draft:'random'}),p=g.players[0];
  Object.assign(p,{garrison:1,troops:4,hangar:0,dreads:2});
  Object.assign(g,{turn:p.pid,phase:'resolve',queue:[{token:'withdrawalTrade'}]});
  const {options:[o],initial}=unitOrders(engine.view(g,p.pid).moves,0);
  assert(o.skip);assert.equal(initial.troops,3);
  const second=nextOrder(o,initial,'ships',1);
  assert.equal(second.troops,2);
  const third=nextOrder(o,second,'troops',-1);
  assert.equal(third.ships,2);
  assert.equal(nextOrder(o,third,'ships',1),undefined);
  const preview=afterOrder(p,third);
  assert(engine.pick(g,p.pid,{match:g.match,rev:g.rev,move:third.move}).ok);
  for(const key of ['garrison','troops','dreads','hangar'])assert.equal(preview[key],p[key]);
  engine.stop(g);
});
test('Every tutorial step works before the draft with public designs and does not mutate a real seat',async()=>{
  const {lessonView,lessonSteps}=await import('../public/lesson.mjs');
  const {boardPositions,boardKey,planPieces,deploymentPlan}=await import('../public/board-layout.mjs');
  const seats=[{x:0,z:92,yaw:0},{x:-108,z:0,yaw:-Math.PI/2},{x:0,z:-92,yaw:Math.PI},{x:108,z:0,yaw:Math.PI/2}];
  for(const count of [2,3,4])for(const imm of [true,false])for(const ix of [true,false]){
    const g=setup(count,{imm,ix}),pid=g.players[0].pid,live=engine.view(g,pid);
    const old=JSON.stringify(live),positions=boardPositions(boards[boardKey(live.opts)]);
    assert.equal(live.phase,'draft');
    for(const [i,[id]] of lessonSteps(live.opts).entries()){
      const view=lessonView(live,pid,i,1),p=view.players[0];
      assert.equal(view.lesson,id);
      assert.equal(view.players.some(q=>q.pid!==pid&&q.hand),false);
      for(const card of [...p.hand,...view.market,...view.row])assert(view.cards[card],card);
      for(const {tile} of view.stacks)assert(content.definitions.has(tile.printId));
      assert(content.definitions.has(view.conflict.printId));
      const rendered=planPieces(view,seats,positions,pid);
      assert(rendered.length>20);
      assert(rendered.every(q=>Number.isFinite(q.x+q.y+q.z)));
      if(id==='deploy')assert.equal(deploymentPlan(view,seats,positions,pid,{pid,troops:1}).ends.length,1);
      if(id==='buy')assert.equal(p.strength,4);
    }
    assert.equal(JSON.stringify(live),old);
    engine.stop(g);
  }
});
