'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {gunzipSync}=require('node:zlib');
const {readFileSync}=require('node:fs');
const {join}=require('node:path');

test('all four upright secret numbers fit clear of the public row and score markers',async()=>{
  const {owlPoint}=await import('../public/spell-rig.mjs');
  const [,kit]=JSON.parse(gunzipSync(readFileSync(join(__dirname,'../public/kit.bin'))));
  const [v]=kit.stone.Obsidian;
  const halfWidth=Math.max(...v.filter((_,i)=>i%6===0))*.52;
  const halfDepth=Math.max(...v.filter((_,i)=>i%6===1))*.26;
  for(let i=0;i<4;i++){
    const [x,z]=owlPoint(i);
    assert.ok(z-halfDepth>2.936*.125);
    assert.ok(z+halfDepth<2.936*(.907-.5)-.09);
    for(let j=0;j<i;j++){
      const [a,b]=owlPoint(j);
      assert.ok(Math.abs(a-x)>2*halfWidth||Math.abs(b-z)>2*halfDepth);
    }
  }
});

test('the tabletop and inset felt are level, circular and concentric after Blender export',()=>{
  const [,kit]=JSON.parse(gunzipSync(readFileSync(join(__dirname,'../public/kit.bin'))));
  for (const [name,r] of [['Walnut veneer',3.72],['Midnight baize',2.975]]) {
    const [vertices]=kit.table[name];
    const angles=new Set();
    const heights=[];
    for (let i=0;i<vertices.length;i+=6) {
      const [x,y,z]=vertices.slice(i,i+3);
      if(y<0) continue;
      heights.push(y);
      const radius=Math.hypot(x,z);
      if(radius>0.001) {
        assert.ok(Math.abs(radius-r)<0.0001,name+' edge radius');
        angles.add(Math.round(Math.atan2(z,x)*1000));
      }
    }
    assert.ok(angles.size>=96,name+' edge is continuous');
    assert.ok(Math.max(...heights)-Math.min(...heights)<0.0001,name+' surface is flat');
  }
});
