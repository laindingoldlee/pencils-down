'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const engine=require('../engine');
const {boards}=require('../../../tools/dune/table-3d/pack/boards/boards.json');
const inventory=require('../../../tools/dune/table-3d/blender/inventory.json');
const seats=[{x:0,z:92,yaw:0},{x:-108,z:0,yaw:-Math.PI/2},{x:0,z:-92,yaw:Math.PI},{x:108,z:0,yaw:Math.PI/2}];
const start=(n,options)=>engine.start({
  onlineIds:()=>['fern','pip','owl','foxy'].slice(0,n),isHost:()=>false,broadcast(){}
},options);

test('The four 3D maps cover every legal destination and use physical inventory models',async()=>{
  const {boardKey,boardPositions,planPieces}=await import('../public/board-layout.mjs');
  const variants=new Set(inventory.pieces.map(p=>p.mesh));
  for(const n of [2,3,4])for(const ix of [false,true])for(const imm of [false,true]) {
    const g=start(n,{draft:'random',ix,imm}), v=engine.publicView(g);
    const layout=boards[boardKey(v.opts)], positions=boardPositions(layout);
    assert.equal(layout.regions.filter(r=>r.kind==='agent').length,v.spaces.length);
    for(const space of v.spaces)assert.equal(positions.get(space.name)?.label,space.name);
    assert(positions.has('conflict-stack') && positions.has('conflict-reveal'));
    assert.equal(positions.has('tech-stack-3'),ix);
    assert.equal(positions.has('research-8-3'),imm);
    const pieces=planPieces(v,seats,positions,null);
    for(const q of pieces){
      assert(variants.has(q.variant),q.variant);
      assert(Number.isFinite(q.x+q.y+q.z+q.scale+q.yaw),q.id);
    }
    assert.equal(new Set(pieces.map(q=>q.id)).size,pieces.length);
    assert.equal(pieces.filter(q=>q.variant==='cube').length,16*v.players.length);
    assert.equal(pieces.filter(q=>q.variant==='agent').length,3*v.players.length);
    assert.equal(pieces.filter(q=>q.variant==='mentat').length,1);
    engine.stop(g);
  }
});

test('Shared destinations, hiring, research and secret markers use the supplied seat view',async()=>{
  const {boardPositions,planPieces}=await import('../public/board-layout.mjs');
  const g=start(4,{draft:'random',ix:true,imm:true});
  const v=engine.publicView(g),at=boardPositions(boards.both);
  const [p,q]=v.players;
  v.round=1;
  v.occupied={Carthag:[p.pid,q.pid]};
  Object.assign(p,{leader:'baron',agents:2,secret:[0,2],x:3,y:-2});
  q.agents=1;
  const spectator=planPieces(v,seats,at,null),owner=planPieces(v,seats,at,p.pid);
  const deployed=spectator.filter(t=>t.space==='Carthag');
  assert.equal(deployed.length,2);
  assert.notEqual(deployed[0].x,deployed[1].x);
  assert.equal(spectator.filter(t=>t.variant.startsWith('baron-')).length,0);
  assert.equal(owner.filter(t=>t.variant.startsWith('baron-')).length,2);
  assert.equal(owner.filter(t=>t.variant==='mentat').length,1);
  assert(owner.find(t=>t.variant==='mentat').title.includes('Seat 1'));
  const study=owner.find(t=>t.variant==='research' && t.color===p.color);
  assert(Math.abs(study.z-at.get('research-3-1').z)<1);
  engine.stop(g);
});
