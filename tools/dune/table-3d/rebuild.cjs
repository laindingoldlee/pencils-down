
const fs=require('fs'),sharp=require('sharp'),{execFileSync}=require('child_process')
process.chdir(__dirname)
const run=(...args)=>execFileSync(process.execPath,args,{stdio:'inherit'})
const join=(...list)=>list.map(key=>fs.readFileSync(key+'.cjs','utf8')).join('\n')
;(async()=>{
 for(let dir of ['pack/symbols/png','pack/symbols/svg','pack/boards','build'])fs.mkdirSync(dir,{recursive:true})
 fs.writeFileSync('icons.cjs',join('head','press','register','export'))
 run('icons.cjs')
 fs.copyFileSync('build/proof.png','pack/symbols/preview.png')
 fs.writeFileSync('board.cjs',join('head','press','register','panels','tracks'))
 for(let k of ['base','ix','immortality','both'])run('board.cjs',k,'3.2')
 run('check.cjs')
 run('bundle.cjs')
 run('test-state.cjs')
})().catch(e=>{console.error(e);process.exitCode=1})

