'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const engine=require('../engine');
const {boards}=require('../../../tools/dune/table-3d/pack/boards/boards.json');

function library() {
  const data=fs.readFileSync(path.resolve(__dirname,'../public/atelier.glb'));
  assert.equal(data.toString('ascii',0,4),'glTF');
  assert.equal(data.readUInt32LE(4),2);
  assert.equal(data.readUInt32LE(8),data.length);
  return JSON.parse(data.toString('utf8',20,20+data.readUInt32LE(12)));
}

test('The Blender fittings contain blank forms, correctly registered foils and finish attributes',async()=>{
  const {dealBounds}=await import('../public/atelier.mjs');
  const glb=library(),forms=new Map(glb.nodes.map(node=>[node.name,node]));
  assert.match(glb.asset.generator,/Blender/);
  assert(!glb.images && !glb.textures && !glb.buffers.some(b=>b.uri));
  const expected=['BoardBase','BoardFace','CardCore','CardFace','TechCore','TechFace',
    'LeaderCore','LeaderFace','Well','RivalTray','MarketTray','LabTray'];
  assert.deepEqual([...forms.keys()].sort(),expected.sort());
  for(const [name,node] of forms) {
    const mesh=glb.meshes[node.mesh];
    assert.equal(mesh.primitives.length,1,name);
    const primitive=mesh.primitives[0],a=primitive.attributes;
    const position=glb.accessors[a.POSITION],indices=glb.accessors[primitive.indices];
    assert.equal(indices.count%3,0,name);
    for(const attr of ['NORMAL','TEXCOORD_0',...node.extras.print?[]:['TEXCOORD_1','COLOR_0']])
      assert.equal(glb.accessors[a[attr]].count,position.count,name+' '+attr);
    assert(Math.abs(position.min[1])<1e-5,name+' rests on Y=0');
    const [width,depth,height]=node.extras.span;
    assert(width>0 && depth>0 && height>=0,name+' dimensions');
    if(node.extras.print) {
      assert.equal(position.max[1],0,name);
      assert(Math.abs(position.max[0]-width/2)<1e-4,name);
      assert(Math.abs(position.max[2]-depth/2)<1e-4,name);
    } else assert(position.max[1]>0,name+' must be solid');
  }
  for(const key of ['market','lab']){
    const fit=dealBounds(key);
    const node=forms.get(key==='market'?'MarketTray':'LabTray');
    assert.deepEqual(node.extras.span.slice(0,2),[fit.width,fit.depth]);
    assert(Math.hypot(node.translation[0]-fit.x,node.translation[2]-fit.z)<1e-5);
  }
});

test('All 18 personal tech slots fit between the hand and the opposite market',async()=>{
  const {techSlot,dealBounds}=await import('../public/atelier.mjs');
  const market=dealBounds('market'),lab=dealBounds('lab');
  for(let n=1;n<=18;n++) {
    const slots=Array.from({length:n},(_,i)=>techSlot(i,n));
    for(const a of slots){
      const reach=5.4-a.z+a.w/(2*1.545);
      assert(92-reach>Math.abs(market.z)+market.depth/2,n+' clears the north row');
      assert(108-reach>Math.abs(lab.x)+lab.width/2,n+' clears the lab');
      for(const b of slots)if(a!==b)assert(
        Math.abs(a.x-b.x)>a.w || Math.abs(a.z-b.z)>a.w/1.545,n+' separated tiles');
    }
  }
});

test('Only the local, legal troop and ship preview lands in the final battlefield slots',async t=>{
  const {boardPositions,planPieces,deploymentPlan}=await import('../public/board-layout.mjs');
  const seats=[{x:0,z:92,yaw:0},{x:-108,z:0,yaw:-Math.PI/2},
    {x:0,z:-92,yaw:Math.PI},{x:108,z:0,yaw:Math.PI/2}];
  const g=engine.start({onlineIds:()=>['one','two','three','four'],isHost:()=>false,broadcast(){}},
    {draft:'reverse',ix:true,imm:true});
  t.after(()=>engine.stop(g));
  // Use ordinary opening leaders so this fixture never waits on a secret,
  // intrigue inspection or set-aside choice before the round begins.
  for(const id of ['paul','ilban','beast','rhombur']){
    const leader=engine.view(g,g.turn).moves.find(m=>m.leader===id);
    assert(leader);
    assert(engine.pick(g,g.turn,{match:g.match,rev:g.rev,move:leader.move}).ok);
  }
  const map=boardPositions(boards.both),p=g.players[0],pid=p.pid;
  Object.assign(g,{phase:'resolve',turn:pid,queue:[],round:1,deployment:true});
  Object.assign(p,{fresh:2,hangar:2,garrison:5,troops:1});
  const view=engine.view(g,pid),before=JSON.stringify(view);
  const move=view.moves.find(m=>m.kind==='deploy'&&m.troops===2&&m.ships===1);
  assert(move);
  const request={pid, ...move};
  const preview=deploymentPlan(view,seats,map,pid,request);
  assert.deepEqual(preview.starts.map(q=>q.zone),['garrison','garrison','hangar']);
  assert.deepEqual(preview.ends.map(q=>q.zone),['battle','battle','deployed']);
  assert.deepEqual(preview,deploymentPlan({...view,lesson:true},seats,map,pid,{pid,troops:2,dreads:1}));
  const effect={kind:'effect',units:{kind:'deploy',troops:2,ships:1}};
  assert.deepEqual(preview,deploymentPlan({...view,moves:[effect]},seats,map,pid,request));
  assert.equal(deploymentPlan(view,seats,map,pid,null),null);
  assert.equal(deploymentPlan(view,seats,map,pid,{...request,troops:12}),null);
  assert.equal(deploymentPlan(view,seats,map,g.players[1].pid,request),null);
  assert.equal(deploymentPlan({...view,replay:true},seats,map,pid,request),null);
  assert.equal(deploymentPlan(engine.publicView(g),seats,map,pid,request),null);
  assert.equal(JSON.stringify(view),before);
  assert(engine.pick(g,pid,{match:g.match,rev:g.rev,move:move.move}).ok);
  const landed=planPieces(engine.view(g,pid),seats,map,pid);
  for(const q of preview.ends)assert.deepEqual(landed.find(k=>k.id===q.id),q);
  for(const q of preview.starts)assert(!landed.some(k=>k.id===q.id));
});
