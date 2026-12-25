
const {chromium}=require('playwright'),assert=require('assert/strict')
;(async()=>{
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH || undefined,args:['--no-sandbox','--disable-dev-shm-usage','--use-angle=swiftshader','--enable-unsafe-swiftshader','--enable-webgl','--ignore-gpu-blocklist']})
try{
let page=await browser.newPage({viewport:{width:1440,height:900},deviceScaleFactor:1})
let errors=[]
page.on('pageerror',e=>{console.log('error',e.message,e.stack?.slice(0,200));errors.push(e.message)})
page.on('console',msg=>{if(msg.type()!=='debug')console.log(msg.type(),msg.text().slice(0,220))})
await page.goto(require('url').pathToFileURL(require('path').resolve('Dune-Table-3D.html')).href)
let wait=ms=>page.waitForTimeout(ms)
const shot=async(key)=>{await wait(580);await page.screenshot({path:'build/'+key+'.jpg',quality:90})}
await shot('table')
if(errors.length)throw Error('load')
console.log(await page.evaluate(()=>[S.key,S.players.length,areas.length,gl.getError(),textures.size,!!document.getElementById('status').hidden]))
function coords(kind,id){return page.evaluate(([kind,id])=>{let a=areas.find(x=>x.kind===kind&&x.id===id);if(!a)throw Error('missing '+kind+' '+id);let {eye,rt,up,fw,lens,w,h}=world;let d=[a.x-eye[0],a.y-eye[1],a.z-eye[2]],prod=v=>v.reduce((s,x,i)=>s+x*d[i],0);return [(prod(rt)/prod(fw)/lens[0]+1)*w/2+world.dx,(1-prod(up)/prod(fw)/lens[1])*h/2]},[kind,id])}
let click=async(kind,id)=>{let q=await coords(kind,id);await page.mouse.click(...q);await wait(170)}
await click('hand',1);await shot('card')
await page.getByText('Play with agent',{exact:true}).click({timeout:2200})
await click('action','wealth')
await page.getByText('Send agent',{exact:true}).click({timeout:2200})
await wait(700)
assert.deepEqual(await page.evaluate(()=>[player().solari,player().agents,player().hand.length,S.placed]),[2,1,4,true])
await page.click('#next');await wait(100);assert.equal(await page.evaluate(()=>S.turn),1)
await page.click('#undo');assert.equal(await page.evaluate(()=>S.turn),0)
await page.click('#undo');assert.equal(await page.evaluate(()=>player().solari),0)
await page.mouse.move(690,415);await page.mouse.down();await page.mouse.move(624,530,{steps:5});await page.mouse.up();await page.mouse.wheel(0,-350);await shot('tilt')
await page.click('text=Reset view')
for(let i=0;i<4;i++){
 await page.locator('#profiles button').nth(i).click();await wait(650);let report=await page.evaluate(()=>[S.key,S.players[0].deck.concat(S.players[0].hand).length,document.querySelectorAll('#profiles .active').length,areas.filter(q=>q.kind==='action').length,areas.filter(q=>q.kind==='tech').length,areas.filter(q=>q.kind==='tleilax').length,gl.getError()]);console.log(report)
 assert.deepEqual(report.slice(1),[10,1,22,(i%2)?3:0,i>1?2:0,0])
 if(i===0)await shot('classic')
}
await page.setViewportSize({width:390,height:844});await shot('mobile')
console.log('PASS',errors)
}finally{await browser.close()}
})().catch(e=>{console.log(e.message);process.exitCode=1})

