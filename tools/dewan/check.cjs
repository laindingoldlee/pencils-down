// Validate the self-contained runtime library, including pigment loss in glTF.
'use strict';
const fs = require('node:fs');
const assert = require('node:assert/strict');
const raw = fs.readFileSync(process.argv[2] || 'build/Dewan.glb');
assert.equal(raw.toString('ascii',0,4),'glTF');
assert.equal(raw.readUInt32LE(4),2);
assert.equal(raw.readUInt32LE(8),raw.length);
const end = 20 + raw.readUInt32LE(12);
const g = JSON.parse(raw.subarray(20,end));
const bin = raw.subarray(end+8);
assert.equal(g.buffers.length,1);
assert(!g.buffers[0].uri && bin.length>=g.buffers[0].byteLength);
const ids = ['camp-saffron','camp-coral','camp-teal','camp-plum',
             'territory-start','territory-river','berry','story-miners'];
assert.deepEqual(g.nodes.map(o=>o.extras.dewan_id).sort(),ids.slice().sort());
const coats=new Set();
let tris=0;
for(const n of g.nodes){
  const id=n.extras.dewan_id, parts=g.meshes[n.mesh].primitives;
  const top=parts.map(t=>g.accessors[t.attributes.POSITION]);
  for(const t of parts){
    const a=g.accessors[t.indices],p=g.accessors[t.attributes.POSITION];
    assert.equal(a.count%3,0);
    const view=g.bufferViews[a.bufferView],offset=(view.byteOffset||0)+(a.byteOffset||0);
    const size=({5121:1,5123:2,5125:4})[a.componentType];
    for(let j=0;j<a.count;j++)assert(bin.readUIntLE(offset+j*size,size)<p.count);
    assert.equal(p.count,g.accessors[t.attributes.NORMAL].count);
    const mat=g.materials[t.material].pbrMetallicRoughness;
    assert(mat.baseColorFactor||mat.baseColorTexture,`Missing finish on ${id}`);
    if(mat.baseColorTexture) assert(Number.isInteger(t.attributes.TEXCOORD_0));
    if(id.startsWith('camp-'))coats.add(JSON.stringify(mat.baseColorFactor));
    tris+=a.count/3;
  }
  const min=Math.min(...top.map(t=>t.min[1]));
  const max=Math.max(...top.map(t=>t.max[1]));
  assert(Math.abs(min)<1e-6);
  if(n.extras.thickness_mm)assert(Math.abs(max*1000-n.extras.thickness_mm)<.01);
  else assert(max>.009 && max<.013);
}
assert.equal(coats.size,4);
for(const img of g.images){
  assert(!img.uri);
  const v=g.bufferViews[img.bufferView];
  assert(v.byteOffset+v.byteLength<=bin.length);
  assert(v.byteLength>1000);
}
console.log(g.nodes.length,'components,',tris,'triangles,',g.images.length,'packed textures.');
