'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const engine=require('../engine');
const navigation=import('../public/framing.mjs');
const book=import('../public/spellbook.mjs');
const table=count=>engine.start({
  onlineIds:()=>Array.from({length:count},(_,i)=>'p'+i),
  isHost:id=>id==='p0',broadcast(){}
},{spectators:true});

test('inspection and known-stone hints obey the active viewer, including spectators',async()=>{
  const {seen,readable}=await book;
  for(const count of [2,5]){
    const g=table(count);
    g.seats[0].secrets.push(g.owl[0]);g.owl[0]=0;
    for(const viewer of [...g.order,'guest']){
      const v=engine.view(g,viewer);
      const expected=Array(9).fill(0);
      for(const n of v.board)expected[n]++;
      for(const seat of g.seats){
        const shown=readable(v,viewer,seat);
        assert.deepEqual(shown.hand,v.seats.find(s=>s.pid===seat.pid).hand);
        assert.deepEqual(shown.secrets,v.seats.find(s=>s.pid===seat.pid).secrets);
        for(const n of [...shown.hand,...shown.secrets])if(n)expected[n]++;
      }
      assert.deepEqual(seen(v,viewer),expected);
      // Even if a rerender hands a panel stale seat arrays, apply current rights.
      assert.deepEqual(seen({...v,seats:g.seats},viewer),expected);
    }
    engine.stop(g);
  }
});

test('only a confirmed selection is submitted, with the current match and revision',async()=>{
  const {intent}=await book;
  const g=table(5);
  g.seats[0].hand=[4,5,6,7,8];
  const move=(selected,action,n,pid='p0')=>intent(engine.view(g,pid),pid,selected,action,n,pid==='p0');
  for(const pid of ['p1','guest'])assert.equal(move(4,'go',4,pid),undefined);
  for(const action of ['cast','pass','owl','next'])assert.equal(move(4,action,4),undefined);
  assert.equal(move(6,'go',4),undefined);
  const first=move(4,'go',4);
  assert.deepEqual(first,{kind:'cast',n:4,rev:0,match:g.match});
  assert.equal(engine.pick(g,'p0',first).ok,true);
  assert.equal(g.phase,'owl');
  assert.equal(move(6,'go',6),undefined);
  assert.equal(move(0,'pass'),undefined);
  assert.equal(move(0,'owl',4),undefined);
  assert.equal(engine.pick(g,'p0',move(0,'owl',2)).ok,true);
  assert.equal(move(0,'owl',2),undefined);
  assert.equal(move(3,'go',3),undefined);
  assert.equal(move(4,'go',4).kind,'cast');
  assert.equal(engine.pick(g,'p0',first).ok,false);
  assert.equal(engine.pick(g,'p0',move(0,'pass')).ok,true);
  assert.equal(move(6,'go',6),undefined);
  engine.stop(g);
});

test('both cameras fit all racks and life tokens inside the HUD at every seat count',async()=>{
  const {rackPos,tableFrame,lens}=await navigation;
  for(const [width,height] of [[1100,560],[320,440],[1900,860],[540,215]]){
    const space={x:width/2+155,y:height/2+66,width,height};
    for(const top of [true,false])for(let count=2;count<=5;count++){
      const frame=tableFrame(top,count,space);
      const view=lens(frame,{zoom:1,x:0,y:0},height+200);
      assert.ok(Math.max(frame.width/width,frame.height/height)>.95);
      const k=(height+200)/(2*Math.tan(view.fov*Math.PI/360));
      const cos=Math.cos(frame.pitch),sin=Math.sin(frame.pitch);
      for(let i=0;i<count;i++){
        const [x,z,a]=rackPos(i,count);
        for(const [dx,dr,h] of [[1.21,.22,.63],[-1.21,.22,.63],[.4,.81,.03],[-.4,.81,.03]]){
          const px=x+dx*Math.cos(a)+dr*Math.sin(a),pz=z-dx*Math.sin(a)+dr*Math.cos(a);
          const depth=(frame.z-pz)*cos+(frame.y-h)*sin;
          const sx=view.x+px*k/depth,sy=view.y+((frame.y-h)*cos-(frame.z-pz)*sin)*k/depth;
          assert.ok(Math.abs(sx-space.x)<=width/2);
          assert.ok(Math.abs(sy-space.y)<=height/2);
        }
      }
    }
  }
});

test('wheel and pinch zoom keep the chosen point fixed and limit extreme travel',async()=>{
  const {tableFrame,lens,moveLens}=await navigation;
  const frame=tableFrame(true,5,{width:900,height:560,x:592,y:320});
  const a={x:688,y:267},view={x:27,y:11,zoom:1.1},v0=lens(frame,view,760);
  const next=moveLens(frame,view,1.7,21,-5,a),v1=lens(frame,next,760);
  assert.ok(Math.abs(v1.x+(a.x-v0.x)*1.7-(a.x+21))<1e-8);
  assert.ok(Math.abs(v1.y+(a.y-v0.y)*1.7-(a.y-5))<1e-8);
  const edge=moveLens(frame,next,1000,1e9,-1e9);
  assert.equal(edge.zoom,4.3);
  assert.equal(edge.x,frame.width*edge.zoom*.5);
  assert.equal(edge.y,-frame.height*edge.zoom*.5);
});

test('pinches, drags and interrupted gestures never select a stone on release',async()=>{
  const {gestures}=await navigation;
  const abort=new AbortController(),doc=new EventTarget();
  doc.defaultView=new EventTarget();
  const canvas=Object.assign(new EventTarget(),{
    getBoundingClientRect:()=>({left:10,top:20}),setPointerCapture(){},ownerDocument:doc
  });
  const moves=[],picks=[];
  const input=gestures(canvas,abort.signal,{move:(...args)=>moves.push(args),pick:p=>picks.push(p),hover(){}});
  function fire(type,id,x,y){
    canvas.dispatchEvent(Object.assign(new Event(type),{pointerId:id,clientX:x,clientY:y,button:0}));
  }
  fire('pointerdown',1,80,90);fire('pointerup',1,81,91);
  assert.deepEqual(picks,[{x:71,y:71}]);
  fire('pointerdown',1,80,90);fire('pointermove',1,120,90);fire('pointerup',1,80,90);
  fire('pointerdown',1,80,90);fire('pointerdown',2,160,90);
  fire('pointermove',2,200,90);fire('pointerup',2,200,90);fire('pointerup',1,80,90);
  assert.equal(moves[1][0],1.5);
  for(const cancel of [()=>fire('pointercancel',1),()=>fire('lostpointercapture',1),
    ()=>doc.defaultView.dispatchEvent(new Event('blur')),()=>input.clear()]){
    fire('pointerdown',1,80,90);cancel();fire('pointerup',1,80,90);
  }
  abort.abort();
  fire('pointerdown',1,80,90);fire('pointerup',1,80,90);
  assert.equal(picks.length,1);
});
