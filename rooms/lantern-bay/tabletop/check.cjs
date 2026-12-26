// Run from any directory after the Godot project has imported.
'use strict';
const { spawn } = require('node:child_process');
const { once } = require('node:events');
const path = require('node:path');
const http = require('node:http');
const room = path.resolve(__dirname,'..');
const server = http.createServer();
const fs = require('node:fs');
const tmp = fs.mkdtempSync(path.join(require('node:os').tmpdir(),'lantern-test-'));
const tables = require('./server.cjs')(server,require('./harbor.cjs'),{saveDir:tmp});
const voice = require('../../../voice/relay')(server);
async function run(name) {
  const child = spawn(process.env.GODOT || 'godot',[
    '--headless','--path',path.join(room,'bay'),'--script',path.join(room,'tests',name+'.gd')
  ],{stdio:['ignore','pipe','pipe'],timeout:90000,env:{...process.env,XDG_DATA_HOME:tmp,APPDATA:tmp,HOME:tmp}});
  let errors = false,passed=false;
  child.stdout.on('data',b=>{process.stdout.write(b); if(b.includes('PASS'))passed=true;});
  child.stderr.on('data',b=>{process.stderr.write(b);if(b.includes('ERROR'))errors=true;});
  const [code] = await once(child,'exit');
  if (code!==0 || errors || !passed) throw Error(name+' did not complete cleanly');
}
(async()=>{
  server.listen(3459,'127.0.0.1');
  await once(server,'listening');
  try {
    await run('voice');
    await run('table');
    await run('seating');
    await run('framework');
    await run('board');
    await run('atmosphere');
  } finally {
    tables.stop(); voice.stop(); server.close();
    fs.rmSync(tmp,{recursive:true,force:true});
  }
})().catch(e=>{console.error(e);process.exitCode=1;});
