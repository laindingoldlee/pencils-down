
const sharp=require('sharp'),fs=require('fs'),assert=require('assert/strict'),crypto=require('crypto')
const lib=require('./original/boards.json')
let check={},hash=b=>crypto.createHash('sha256').update(b).digest('hex')
;(async()=>{
for(let key in lib.boards){
 let board=require('./build/'+key+'.json'),hasIx=key==='ix'||key==='both',hasIm=['immortality','both'].includes(key),raw=fs.readFileSync('pack/boards/'+board.file)
 assert.equal(hash(raw),board.sha256)
 assert.deepEqual(board.regions,lib.boards[key].regions)
 assert.equal(board.regions.filter(r=>r.kind==='agent').length,22)
 const info=await sharp(raw).metadata();assert.equal(info.width,board.width);assert.equal(info.height,3840)
 for(let [id,x,y,w,h] of [['r'+hasIm,500,420,186,116],['t'+hasIx,340,15,845,220],['m',370,550,730,595],['f',16,19,315,1150]]){
 const data=await sharp(raw).extract({left:Math.round(x*3.2),top:Math.round(y*3.2),width:Math.round(w*3.2),height:Math.round(h*3.2)}).removeAlpha().raw().toBuffer()
 if(check[id])assert.equal(check[id],hash(data),key+' '+id)
 check[id]=hash(data)
 }
 lib.boards[key]=board
 console.log(key,info.width,info.height,board.regions.length)
}
assert.notEqual(check.rtrue,check.rfalse);assert.notEqual(check.ttrue,check.tfalse)
lib.version=3;lib.artwork='Printed icons from the restored cards, traced board markings, and the original soft ivory wash.'
fs.writeFileSync('pack/boards/boards.json',JSON.stringify(lib,null,2))
})()

