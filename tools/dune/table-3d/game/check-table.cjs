'use strict'
// Optional single-browser smoke check for the standalone manual table.
// node game/check-table.cjs <Dune-Table-3D.html> [capture-directory]
const fs=require('node:fs')
const path=require('node:path')
const {pathToFileURL}=require('node:url')
const assert=require('node:assert/strict')
const {chromium}=require('playwright')
const html=path.resolve(process.argv[2]||'Dune-Table-3D.html')
const out=path.resolve(process.argv[3]||'build/manual')
fs.mkdirSync(out,{recursive:true})

async function main(){
 const browser=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM_PATH||undefined,
  args:['--use-angle=swiftshader','--enable-unsafe-swiftshader','--num-raster-threads=2']})
 const issues=[]
 const page=await browser.newPage({viewport:{width:1440,height:900},offline:true,hasTouch:true})
 page.on('pageerror',e=>{console.error(e.stack);issues.push(e.message)})
 page.on('console',m=>{if(m.type()==='error')issues.push(m.text().slice(0,180))})
 page.setDefaultTimeout(12000)
 const delay=n=>page.waitForTimeout(n)
 const status=()=>page.evaluate(()=>({saved:localStorage.getItem('arrakis-preview-2'),history:historyStack.length,
  state:JSON.stringify(S),selected,turn:S.turn}))
 const frame=()=>page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve()))))
 const fit=async(w,h)=>{await page.setViewportSize({width:w,height:h});await frame()}
 async function shot(name){
  await frame();await delay(130)
  const result=await page.evaluate(()=>{
   const visible=e=>e.offsetHeight&&e.offsetWidth
   const over=[...document.querySelectorAll('header,nav,aside,footer,#order,dialog,#mobileStats')]
    .filter(e=>visible(e)&&e.scrollWidth>e.clientWidth+2).map(e=>e.id||e.tagName)
   const bar=document.querySelector('nav').getBoundingClientRect()
   for(const el of document.querySelectorAll('#mobile,#mobileOrder,#dock')){
    const r=el.getBoundingClientRect()
    if(visible(el)&&r.top<bar.bottom-1&&r.bottom>bar.top+1&&r.left<bar.right-1&&r.right>bar.left+1)over.push('nav overlaps '+el.id)
   }
   const box=document.querySelector('#fitZone').getBoundingClientRect()
   return {over,gl:gl.getError(),safe:[box.x,box.y,box.width,box.height],view:cam.mode}
  })
  console.log(name,result)
  if(result.over.length||result.gl)issues.push({name,...result})
  await page.screenshot({path:path.join(out,name+'.png'),timeout:45000})
 }
 async function point(kind,id){
  await frame()
  return page.evaluate(([kind,id])=>{
   const a=areas.find(a=>a.kind===kind&&a.id===id)
   if(!a)throw Error('Missing '+kind+' '+id)
   const {eye,rt,up,fw,lens,w,h,dx,dy}=world
   const d=[a.x-eye[0],a.y-eye[1],a.z-eye[2]]
   const dot=v=>v.reduce((sum,n,i)=>sum+n*d[i],0)
   return [(dot(rt)/dot(fw)/lens[0]+1)*w/2+dx,(1-dot(up)/dot(fw)/lens[1])*h/2+dy]
  },[kind,id])
 }
 const click=async(kind,id)=>page.mouse.click(...await point(kind,id))
 const tap=async(kind,id)=>page.touchscreen.tap(...await point(kind,id))
 const byText=text=>page.getByText(text,{exact:true}).first().click()
 const force=()=>page.locator('#strength').textContent()
 try{
  await page.goto(pathToFileURL(html).href,{waitUntil:'domcontentloaded',timeout:60000})
  await page.locator('#status').waitFor({state:'hidden',timeout:60000})
  await delay(450)
  assert.equal(await page.evaluate(()=>cam.tilt),0)
  const baseline=await status()
  await shot('01-overhead')
  await click('hand',1);await shot('02-inspect');await byText('Play with agent')
  await click('action','wealth');await byText('Send agent');await delay(675)
  assert.deepEqual(await page.evaluate(()=>[player().solari,player().agents,player().hand.length,S.placed]),[2,1,4,true])
  await page.click('#next');assert.equal((await status()).turn,1)
  await page.click('#undo');await page.click('#undo')
  assert.deepEqual(await status(),baseline)
  await click('garrison',0);await page.locator('#order').waitFor()
  await page.click('#addTroop');await tap('combat',0);await delay(380)
  assert.equal(await force(),'0 → 4');assert.deepEqual(await status(),baseline)
  await shot('03-preview')
  await tap('garrison',0);assert.equal(await force(),'0 → 2')
  await page.keyboard.press('Escape');assert.deepEqual(await status(),baseline)
  await page.emulateMedia({reducedMotion:'reduce'})
  await fit(1920,1080);await byText('Overhead');await shot('04-large')
  await page.click('#deploy')
  await page.click('#addTroop');await page.click('#addTroop');await page.click('#addTroop')
  assert.ok(await page.locator('#addTroop').isDisabled())
  await page.click('#orderReset');assert.ok(await page.locator('#confirm').isDisabled())
  await page.keyboard.press('=');await page.keyboard.press('=');await delay(380)
  await shot('05-large-preview')
  await page.click('#confirm')
  assert.deepEqual(await page.evaluate(()=>[player().troops,player().battle,historyStack.length]),[1,2,1])
  await page.click('#deploy');await page.click('#removeTroop');await page.click('#confirm')
  assert.deepEqual(await page.evaluate(()=>[player().troops,player().battle,historyStack.length]),[2,1,2])
  await page.click('#undo');await page.click('#undo');assert.deepEqual(await status(),baseline)
  await page.locator('#players button').nth(1).click()
  await page.locator('#modal .ledger-order button').click();await page.click('#addTroop');await page.click('#confirm')
  assert.equal(await page.evaluate(()=>S.players[1].battle),1)
  await page.keyboard.press('Escape');await page.click('#undo')
  assert.deepEqual(await status(),baseline)
  await fit(1440,900)
  await page.mouse.move(650,400);await page.mouse.down()
  await page.mouse.move(810,478,{steps:5});await page.mouse.up()
  assert.equal(await page.evaluate(()=>cam.tilt),0)
  assert.ok(await page.evaluate(()=>Math.abs(cam.x)>5&&Math.abs(cam.z)>2))
  await page.mouse.wheel(0,-300);await frame()
  assert.ok(await page.evaluate(()=>cam.zoom>1.1))
  await page.mouse.down({button:'right'});await page.mouse.move(925,551,{steps:5});await page.mouse.up({button:'right'})
  assert.ok(await page.evaluate(()=>cam.tilt>.2&&Math.abs(cam.yaw)>.3))
  await byText('Reset view')
  assert.deepEqual(await page.evaluate(()=>[cam.x,cam.zoom,cam.tilt]),[0,1,0])
  const touch=await page.context().newCDPSession(page)
  const send=(type,points)=>touch.send('Input.dispatchTouchEvent',{type,touchPoints:points.map(([x,y],id)=>({id,x,y}))})
  await send('touchStart',[[750,450],[850,450]])
  await send('touchMove',[[705,430],[940,430]])
  await send('touchEnd',[])
  assert.ok(await page.evaluate(()=>cam.zoom>2&&!modal.open&&!order))
  assert.deepEqual(await status(),baseline)
  await page.keyboard.press('Home')
  await byText('Angle');await shot('06-angle')
  await byText('Board');await shot('07-board')
  await byText('Overhead')
  for(let i=0;i<4;i++){
   await page.locator('#profiles button').nth(i).click();await frame()
   const report=await page.evaluate(()=>[S.players[0].deck.length+S.players[0].hand.length,document.querySelectorAll('#profiles .active').length,...['action','tech','tleilax'].map(k=>areas.filter(q=>q.kind===k).length)])
   assert.deepEqual(report,[10,1,22,(i%2)?3:0,i>1?2:0])
  }
  assert.equal((await status()).state,baseline.state)
  for(const [w,h] of [[1024,600],[390,844],[320,640],[844,390],[768,1024],[1366,768],[2560,1080]]){
   await fit(w,h);await shot('08-table-'+w)
   await tap('combat',0);await page.locator('#order').waitFor()
   await page.locator('#addTroop').tap();assert.equal(await force(),'0 → 2')
   await shot('09-order-'+w)
   await page.keyboard.press('Escape')
   assert.equal((await status()).state,baseline.state)
  }
  await page.reload({waitUntil:'domcontentloaded',timeout:60000})
  await page.locator('#status').waitFor({state:'hidden',timeout:60000})
  assert.equal((await status()).state,baseline.state)
  assert.deepEqual(issues,[])
  console.log('Passed local table, deployment, undo, save, gesture, expansion and viewport checks.')
 }catch(error){
  console.error('Issues',issues,'UI',await page.locator('body').innerText().catch(()=>null))
  await page.screenshot({path:path.join(out,'failure.png')}).catch(()=>{})
  throw error
 }finally{await browser.close()}
}
main().catch(error=>{console.error(error);process.exitCode=1})
