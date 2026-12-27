'use strict';
// Synchronous local practice bridge. The desktop and browser use the same rules.
const fs=require('node:fs'),A=require('./rules.cjs');
const [file,command,arg,mode]=process.argv.slice(2);
let state;
if(command==='begin'){
 const n=Number(arg);
 if(!(Number.isInteger(n)&&n>=2&&n<=4))throw Error('Unsupported table size');
 state=A.start(n,{expansions:A.expansions.includes(mode)&&!(mode==='teams'&&n!==4)?[mode]:[]});
}else if(command==='act'){
 state=JSON.parse(fs.readFileSync(file,'utf8'));
 const view=A.view(state,0);
 if(!A.act(state,0,view.moves[Number(arg)]))throw Error('Choose a legal action.');
}else throw Error('Unknown command');
let count=0;
while(state.turn>0&&count++<180){
 const i=state.turn;
 if(!A.act(state,i,A.bot(A.view(state,i),i)))throw Error('Bot could not decide');
}
fs.writeFileSync(file,JSON.stringify(state),{mode:0o600});
process.stdout.write(JSON.stringify(A.view(state,0)));
