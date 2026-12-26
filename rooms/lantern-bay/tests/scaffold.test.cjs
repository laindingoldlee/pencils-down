'use strict';
const fs=require('node:fs');
const os=require('node:os');
const path=require('node:path');
const assert=require('node:assert/strict');
const {test}=require('node:test');
test('scaffold two separate games and preserve edits', t=>{
  const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'lantern-'));
  t.after(()=>fs.rmSync(tmp,{recursive:true,force:true}));
  for(const p of ['tabletop/new-game.cjs','tabletop/harbor.cjs','bay/tabletop/harbor.gd','bay/tabletop/harbor.tscn']){
    fs.mkdirSync(path.dirname(path.join(tmp,p)),{recursive:true});
    fs.copyFileSync(path.resolve(__dirname,'..',p),path.join(tmp,p));
  }
  const generate=require(path.join(tmp,'tabletop/new-game.cjs'));
  for(const id of ['../wrong','harbor','',undefined,'no spaces'])assert.throws(()=>generate(id));
  for(const id of ['ship-yard','festival']){
    generate(id);
    const adapter=require(path.join(tmp,'tabletop/games',id,'rules.cjs'));
    assert.equal(adapter.id,id);
    const client=path.join(tmp,'bay/games',id);
    const scene=fs.readFileSync(path.join(client,'table.tscn'),'utf8');
    assert.ok(scene.includes('res://tabletop/stage.gd'));
    assert.ok(scene.includes('res://games/'+id+'/view.gd'));
    const view=path.join(client,'view.gd');
    assert.ok(fs.readFileSync(view,'utf8').includes('GAME_ID = "'+id+'"'));
    fs.writeFileSync(view,'edited');
    assert.throws(()=>generate(id),/preserved/);
    assert.equal(fs.readFileSync(view,'utf8'),'edited');
  }
});
