'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const R=require('../rules.cjs');
const close=(a,b)=>assert.ok(Math.abs(a-b)<1e-7,`${a} should be ${b}`);

// Independent pinhole projection in the basis of Three's YXZ rotation.
function project(v,aspect,p){
 const {sin,cos,tan,PI}=Math;
 const x=(p.x-v.x)*cos(v.yaw)-(p.z-v.z)*sin(v.yaw);
 const z=(p.x-v.x)*sin(v.yaw)+(p.z-v.z)*cos(v.yaw);
 const y=p.y*cos(v.pitch)-z*sin(v.pitch);
 const depth=v.range-p.y*sin(v.pitch)-z*cos(v.pitch);
 assert.ok(depth>.9);
 const scale=v.zoom/(depth*tan(PI*v.fov/360));
 return {x:x*scale/aspect,y:y*scale};
}
function map(n){
 const board=R.newGame(Array.from({length:n},(_,i)=>String(i)),R.defaults(),42);
 return R.tableView(board,0);
}
test('Map, public trays and both markets fit their own camera across seats and viewport sizes',async()=>{
 const N=await import('../public/navigation.mjs');
 for(const n of [2,3,4]){
  const layout=N.mapLayout(map(n));
  for(let seat=0;seat<n;seat++)for(const aspect of [.38,.7,1,1.4,1.8,2.6,3.5]){
   const groups={map:layout.map,survey:layout.table,board:layout.trays[seat],market:layout.stories,cards:layout.cards};
   for(const [mode,points] of Object.entries(groups)){
    const camera=N.preset(layout,aspect,mode,seat);
    const peak=Math.max(...points.flatMap(p=>{
     const {x,y}=project(camera,aspect,p);
     return [Math.abs(x),Math.abs(y)];
    }));
    assert.ok(peak>.88&&peak<.95,`Fit ${peak} for ${mode} ${aspect} ${seat}/${n}`);
    assert.ok(N.poseAt(camera).y<200);
    if(mode==='survey')close(camera.pitch,Math.PI/2);
   }
  }
 }
});
test('Two-player full table follows a wide display and preserves the whole playing area',async()=>{
 const N=await import('../public/navigation.mjs');
 const layout=N.mapLayout(map(2));
 const projected=layout.place.map(p=>project(N.preset(layout,16/9,'survey',0),16/9,{...p,y:0}));
 const span=key=>Math.max(...projected.map(p=>p[key]))-Math.min(...projected.map(p=>p[key]));
 assert.ok(span('x')>span('y')*.8);
 const rotated=N.preset(layout,16/9,'survey',0);
 assert.ok(rotated.range<N.fit(layout.table,16/9,0,90,49,.947).range*.7);
});
test('Pan and pinch keep the same spot under the pointer at every seat, angle and zoom limit',async()=>{
 const N=await import('../public/navigation.mjs');
 const layout=N.mapLayout(map(3));
 for(const mode of ['map','survey','board','cards'])for(const i of [0,1,2])for(const ratio of [.05,.72,1.3,18]){
  const aspect=1.25;
  const pose=N.preset(layout,aspect,mode,i);
  const from={x:.09,y:.07},to={x:.13,y:-.07};
  const anchor=N.hitPlane(pose,aspect,from.x,from.y);
  const moved=N.moveCamera(pose,aspect,from,to,ratio);
  const result=project(moved,aspect,{...anchor,y:0});
  close(result.x,to.x);close(result.y,to.y);
  assert.ok(moved.zoom>=.64&&moved.zoom<=5.4);
 }
 let p=N.preset(layout,1,'map',0);
 for(let i=0;i<100;i++)p=N.moveCamera(p,1,{x:0,y:0},{x:.5,y:.5});
 assert.ok(Math.hypot(p.x,p.z)<=82.00001);
 const turned=N.turnCamera(p,2,100);
 assert.ok(turned.pitch>0&&turned.pitch<Math.PI/2);
 const look=N.preset(layout,1,'look',2);
 assert.deepEqual(N.poseAt(N.turnCamera(N.turnCamera(look,1,.2,true),2,.4,true)),N.poseAt(look));
});
test('Short taps activate once. Drag, orbit, interrupted pinch and lost capture cannot place a piece',async()=>{
 const {gestureInput}=await import('../public/controls.mjs');
 const canvas={setPointerCapture(){},style:{},getBoundingClientRect:()=>({left:0,top:0,width:500,height:400})};
 const calls=[];
 const input=gestureInput(canvas,{
  start(){},tap(){calls.push('tap')},hover(){},looking:()=>false,
  drag:(_a,_b,factor)=>calls.push(factor===1?'pan':'pinch'),turn:()=>calls.push('turn'),zoom:()=>calls.push('zoom')
 });
 const p=(id,x,y,button=0)=>({pointerId:id,clientX:x,clientY:y,pointerType:'touch',button});
 canvas.onpointerdown(p(1,100,120));canvas.onpointerup(p(1,102,121));
 canvas.onpointerdown(p(1,80,80));canvas.onpointermove(p(1,100,80));canvas.onpointerup(p(1,100,80));
 canvas.onpointerdown(p(1,80,80,2));canvas.onpointermove(p(1,100,80,2));canvas.onpointerup(p(1,100,80,2));
 canvas.onpointerdown(p(1,30,40));canvas.onpointerdown(p(2,80,90));canvas.onpointermove(p(2,115,85));
 canvas.onpointercancel(p(2,115,85));canvas.onpointerup(p(1,30,40));
 canvas.onpointerdown(p(3,100,120));canvas.onlostpointercapture(p(3,100,120));canvas.onpointerup(p(3,100,120));
 canvas.onwheel({...p(1,180,60),deltaY:100,preventDefault(){}});
 assert.deepEqual(calls,['tap','pan','turn','pinch','zoom']);
 input.dispose();assert.equal(canvas.onpointerdown,null);assert.equal(canvas.onwheel,null);
});
test('Table shortcuts leave forms and focused controls alone and become inert when the room closes',async t=>{
 const {hotkeys}=await import('../public/controls.mjs');
 const old=globalThis.window;
 globalThis.window={};
 t.after(()=>{if(old===undefined)delete globalThis.window;else globalThis.window=old});
 let fn,active=true;
 const commands=[];
 hotkeys({listen(_node,event,listener){assert.equal(event,'keydown');fn=listener}},()=>active&&{map:true,back:'close'},c=>commands.push(c));
 const fire=(key,tag,repeat=false)=>fn({key,repeat,preventDefault(){},target:{closest:selector=>selector.split(',').includes(tag)}});
 fire('ArrowLeft','canvas');fire('ArrowDown','button');fire(' ','button');fire(' ','summary');
 fire('r','input');fire('t','textarea');fire('t','canvas',true);fire(']','canvas');
 fire('Escape','button');fire('+','canvas',true);fire('t','canvas');
 active=false;fire('Space','canvas');fire('t','canvas');
 assert.deepEqual(commands,['pan left','cycle 1','close','in','learn']);
});
test('Only local presentation preferences persist, and OS reduced motion wins at startup',async t=>{
 const {preferences}=await import('../public/controls.mjs');
 const storage=Object.getOwnPropertyDescriptor(globalThis,'localStorage');
 const data=new Map();
 Object.defineProperty(globalThis,'localStorage',{configurable:true,value:{
  getItem:key=>data.get(key),setItem:(key,value)=>data.set(key,value)
 }});
 t.after(()=>{if(storage)Object.defineProperty(globalThis,'localStorage',storage);else delete globalThis.localStorage});
 const a=preferences(false);
 a.change('sound',false);a.change('zh',true);a.change('reduced',false);
 a.change('mic',true);a.change('seat',3);a.change('mute',true);
 const b=preferences(true);
 assert.deepEqual(b.settings,{sound:false,reduced:true,low:false,zh:true,mute:false});
 assert.equal(data.size,3);
});
