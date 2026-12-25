'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {readFileSync}=require('node:fs');
const {gunzipSync}=require('node:zlib');
const {join}=require('node:path');
const engine=require('../engine');
const moduleReady=import('../public/spell-rig.mjs');

test('all eight spells follow real targets, independent of which of 2–5 seats is the viewer',async()=>{
  const {targets,successfulCast}=await moduleReady;
  for(let count=2;count<=5;count++){
    const ids=['a','b','c','d','e'].slice(0,count);
    for(let i=0;i<count;i++)for(let n=1;n<=8;n++){
      const g=engine.start({onlineIds:()=>ids,isHost:k=>ids[i]===k,broadcast(){}});
      for(const s of g.seats)s.hp=5;
      g.seats[i].hand=[8,n,7];
      const snapshots=ids.map(pid=>engine.view(g,pid));
      assert.ok(engine.pick(g,ids[i],{kind:'cast',n,rev:0}).ok);
      const affected=g.seats.filter(s=>s.pid!==ids[i]&&s.hp!==5).map(s=>s.pid);
      const expected=affected.length?affected:[ids[i]];
      for(let j=0;j<count;j++){
        const order=ids.slice(j).concat(ids.slice(0,j));
        const result=engine.view(g,ids[j]);
        const e=successfulCast(snapshots[j],result);
        assert.equal(e.n,n);assert.equal(e.pid,ids[i]);
        assert.deepEqual(targets(e.n,e.pid,order).sort(),expected);
        assert.equal(successfulCast(result,result),null);
        assert.equal(successfulCast(null,result),null);
      }
      engine.stop(g);
    }
  }
});
test('mistakes, pass, owl collection, skipped updates and new rounds never animate a historical success',async()=>{
  const {successfulCast}=await moduleReady;
  const g=engine.start({onlineIds:()=>['a','b'],isHost:pid=>pid==='a',broadcast(){}});
  g.seats[0].hand=[4,6,8];
  const cast=(kind,n)=>{
    const before=engine.view(g,'a');
    assert.ok(engine.pick(g,g.order[g.i],{kind,n,rev:g.rev}).ok);
    return successfulCast(before,engine.view(g,'a'));
  };
  const first=engine.view(g,'a');
  assert.equal(cast('cast',4).n,4);
  assert.equal(cast('owl',0),null);
  assert.equal(cast('cast',6).n,6);
  assert.equal(successfulCast(first,engine.view(g,'a')),null);
  assert.equal(successfulCast({...first,round:0},engine.view(g,'a')),null);
  assert.equal(cast('pass'),null);
  g.seats[1].hand=[8,7];
  assert.equal(cast('cast',3),null);
  engine.stop(g);
});
test('a moving character follows its player across seat rotations and detaching it restores the rack',async()=>{
  const {characterSockets}=await moduleReady;
  const v=(x=0,y=0,z=0)=>({x,y,z,clone(){return v(this.x,this.y,this.z);},add(p){this.x+=p.x;this.y+=p.y;this.z+=p.z;return this;}});
  const {bind,read}=characterSockets(i=>[2*i,4],v);
  const ids=['a','b','c'];
  let dx=2;
  const bone=y=>({getWorldPosition:()=>v(dx,y,-1.2)});
  const remove=bind('b',{head:bone(1.7),chest:bone(.9),hand:bone(1.4),feet:bone(.05),radius:.91});
  assert.equal(read('b',ids).chest.x,2);
  dx=-3;
  const live=read('b',['c','a','b']);
  assert.equal(live.radius,.91);assert.equal(live.chest.y,.9);
  for(const key of ['head','chest','hand','feet'])assert.equal(live[key].x,-3);
  const undo=bind('b',{root:bone(.14)});
  remove();assert.equal(read('b',ids).bound,true);
  undo();assert.equal(read('b',ids).bound,false);assert.equal(read('b',ids).chest.x,2);
});
test('Blender kit has eight distinct palettes and a complete 72-frame action for each seal',()=>{
  const kit=JSON.parse(gunzipSync(readFileSync(join(__dirname,'../public/seals.bin'))));
  assert.equal(kit.length,8);
  assert.equal(new Set(kit.map(o=>o.colors[0])).size,8);
  for(const seal of kit){
    assert.ok(seal.parts.length>=3);
    for(const {v,i,keys} of seal.parts){
      assert.equal(keys.length,72);
      assert.ok(keys.every(frame=>frame.length===12&&frame.every(Number.isFinite)));
      assert.notDeepEqual(keys[0],keys[36]);
      assert.ok(v.length>0&&v.length%4===0&&i.length%3===0);
      assert.ok(i.every(idx=>idx>=0&&idx<v.length/4));
    }
  }
});
