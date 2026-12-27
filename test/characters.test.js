'use strict';

const {test}=require('node:test');
const assert=require('node:assert/strict');
const {readFileSync}=require('node:fs');
const {join}=require('node:path');
const vm=require('node:vm');
const cast=require('../public/foyer/cast');
const room=join(__dirname,'../rooms/lantern-bay/bay');

test('server, lobby and offline rooms use the same stable characters',()=>{
  const browser={};
  vm.runInNewContext(readFileSync(require.resolve('../public/foyer/cast'),'utf8'),browser);
  assert.deepEqual([...browser.LanternCast.ids],cast.ids);
  assert.deepEqual(cast.ids.slice(0,3),['fox','owl','raccoon']);
  assert.equal(new Set(cast.ids).size,cast.ids.length);
  assert.equal(new Set(Object.values(cast.names)).size,cast.ids.length);
  assert.ok(cast.ids.length>=9);
  for(const invalid of ['__proto__','constructor','toString','../fox',null,['fox'],0,{}])
    assert.equal(cast.valid(invalid),false);
  assert.deepEqual(cast.seated(['sprig',null,'sprig','ember','constructor']),['sprig','ember']);
  for(const id of cast.ids){
    assert.ok(cast.valid(id));
    assert.match(id,/^[a-z]+$/);
    assert.ok(cast.names[id]&&cast.titles[id]);
    assert.equal(new Set([id,...cast.companions(id,3)]).size,4);
    const portrait=readFileSync(join(__dirname,'../public/foyer',id+'.webp'));
    assert.equal(portrait.toString('ascii',8,12),'WEBP');
    assert.equal(portrait.readUInt32LE(4)+8,portrait.length);
  }
});

for(const set of ['art','lamp'])test(set+' seats support hand, head and blink animation for every character',()=>{
  for(const id of cast.ids){
    const b=readFileSync(join(room,set,id+'.glb'));
    const where=set+'/'+id;
    assert.equal(b.toString('ascii',0,4),'glTF',where);
    assert.equal(b.readUInt32LE(8),b.length,where);
    const json=JSON.parse(b.toString('utf8',20,20+b.readUInt32LE(12)));
    const parts=json.nodes.filter(n=>n.mesh!=null);
    assert.deepEqual(parts.map(n=>n.name.split('.')[0]).sort(),['Body','Eyes','Head','PawL','PawR'],where);
    for(const node of parts){
      const primitives=json.meshes[node.mesh].primitives;
      assert.equal(primitives.length,1,where);
      const {indices,attributes:a}=primitives[0];
      const color=json.accessors[a.COLOR_0],position=json.accessors[a.POSITION];
      assert.ok(color?.normalized && color.type==='VEC4',where);
      assert.equal(color.count,position.count,where);
      assert.equal(json.accessors[a.NORMAL].count,position.count,where);
      assert.ok(json.accessors[indices].count>0,where);
      for(const i of [a.POSITION,a.NORMAL,a.COLOR_0,indices]){
        const attr=json.accessors[i], view=json.bufferViews[attr.bufferView];
        assert.ok(!view.byteStride&&!attr.sparse,where+' must work with the packed mesh readers');
        assert.ok([5123,5125,5126].includes(attr.componentType),where);
      }
      if(node.name.startsWith('Eyes')){
        assert.ok(position.min[1]<cast.eyeHeight[id] && position.max[1]>cast.eyeHeight[id],where+' blink pivot');
      }
    }
  }
});
