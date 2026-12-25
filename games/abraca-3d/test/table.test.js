'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {gunzipSync}=require('node:zlib');
const {readFileSync}=require('node:fs');
const {join}=require('node:path');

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
