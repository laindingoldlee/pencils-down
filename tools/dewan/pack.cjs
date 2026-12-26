'use strict';
const fs=require('node:fs');
const path=require('node:path');
const root=process.argv[2]||'build';
fs.mkdirSync(root,{recursive:true});
const glb=fs.readFileSync(process.argv[3]||path.join(root,'Dewan.glb'));
const html=fs.readFileSync(path.join(__dirname,'viewer.html'),'utf8').replace('__GLB__',glb.toString('base64'));
fs.writeFileSync(path.join(root,'Dewan-Viewer.html'),html);
