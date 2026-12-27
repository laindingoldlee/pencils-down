'use strict';
// Optional UI verification. Run the offline build first, then pass its path.
// Playwright stays a developer tool, outside the production dependency graph.
const fs=require('node:fs');
const path=require('node:path');
const {pathToFileURL}=require('node:url');
const assert=require('node:assert/strict');
const {chromium}=require('playwright');
const R=require('../../games/dewan/rules.cjs');
const html=path.resolve(process.argv[2]||path.join(__dirname,'build/Dewan-Riverwatch.html'));
const output=path.resolve(process.argv[3]||path.join(__dirname,'build/checks'));
const web=process.argv.includes('--web');
fs.mkdirSync(output,{recursive:true});
if(!web&&!fs.existsSync(html))throw Error('Build the standalone HTML first: '+html);

async function main(){
 const N=await import('../../games/dewan/public/navigation.mjs');
 const {workshop}=await import('../../games/dewan/public/workshop.mjs');
 const browser=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM_PATH||undefined,
  args:['--use-angle=swiftshader','--enable-unsafe-swiftshader','--num-raster-threads=2']});
 const issues=[];
 const page=await browser.newPage({offline:!web,viewport:{width:1440,height:900},hasTouch:true,reducedMotion:'reduce'});
 page.setDefaultTimeout(60000);
 page.on('pageerror',e=>{issues.push(e.message);console.error(e.stack)});
 page.on('console',m=>{if(m.type()==='error'){issues.push(m.text());console.error(m.text())}});
 page.on('requestfailed',r=>{if(!r.url().startsWith('blob:'))issues.push(r.url().slice(0,140))});
 const find=k=>page.locator('[data-dw="'+k+'"]:visible').first();
 const click=k=>find(k).click();
 const canvas=page.locator('.dw-scene canvas');
 const ready=async()=>{
  await canvas.waitFor({timeout:60000});
  await page.locator('.dw-loading').waitFor({state:'hidden',timeout:60000});
  await page.evaluate(()=>document.fonts.ready);
 };
 async function still(name){
  // Software WebGL has a lower frame budget than a physical GPU.
  await page.waitForTimeout(350);
  const rects=await page.evaluate(()=>{
   const rect=el=>{const {width,height,x,y}=el.getBoundingClientRect();return [x,y,width,height].map(Math.round)};
   const overflow=[...document.querySelectorAll('.dw-top,.dw-content,.dw-panel,.dw-rail')].filter(el=>el.clientWidth&&el.scrollWidth>el.clientWidth+2).map(el=>el.className);
   return {scene:rect(document.querySelector('.dw-scene')),overflow};
  });
  console.log(name,JSON.stringify(rects));
  const shot=await page.screenshot({path:path.join(output,name+'.png')});
  if(rects.overflow.length)issues.push('Horizontal overflow in '+rects.overflow.join(', ')+' at '+name);
  return shot;
 }
 // Exercise the physical raycast targets on the default three-player photo layout.
 const source=R.tableView(R.newGame(['a','b','c'],{photo:true}),0);
 const layout=N.mapLayout(source),demo=workshop(source);
 async function xy(cam,p){
  const box=await canvas.boundingBox(),aspect=box.width/box.height;
  const v=N.preset(layout,aspect,cam.mode,cam.index,cam.path);
  const {x,z}=N.rotate(p.x-v.x,p.z-v.z,-v.yaw);
  const height=p.y*Math.cos(v.pitch)-z*Math.sin(v.pitch);
  const depth=v.range-z*Math.cos(v.pitch)-p.y*Math.sin(v.pitch);
  const px=box.height*v.zoom/(2*depth*Math.tan(v.fov*Math.PI/360));
  return [box.x+box.width/2+x*px,box.y+box.height/2-height*px];
 }
 async function tapLesson(step){
  const info=demo.go(step),{type,id}=info.targets[0];
  let p;
  if(type==='market')p={x:-38,y:.08,z:(id-2.5)*7.61};
  if(type==='terrain')p={x:38,y:.08,z:(id-3)*5.92};
  if(type==='cell')p={...layout.place[id],y:1.2};
  if(type==='board')p={...N.rotate(0,N.trayRadius,-id*2*Math.PI/3),y:1};
  if(type==='story')p={...N.rotate(-4.965*2.69,N.trayRadius-.517*2.69,-info.other*2*Math.PI/3),y:.259*2.69};
  await page.touchscreen.tap(...await xy(info.cam,p));
  await page.waitForFunction(val=>+document.querySelector('.dw-lesson progress')?.value===val,step+2,{timeout:5000});
 }
 let shutdown;
 try{
  if(web){
   process.env.GAME_MODULES='dewan';
   const {server,io}=require('../../server');
   const {once}=require('node:events');
   const {io:connect}=require('socket.io-client');
   server.listen(0,'127.0.0.1');await once(server,'listening');
   const origin='http://127.0.0.1:'+server.address().port;
   const guest=connect(origin,{forceNew:true,transports:['websocket'],reconnection:false});
   shutdown=()=>{guest.disconnect();io.close()};
   await page.route('https://fonts.googleapis.com/**',route=>route.fulfill({contentType:'text/css',body:''}));
   await page.addInitScript(()=>Object.defineProperty(navigator,'connection',{value:{saveData:true}}));
   await page.goto(origin);
   await page.fill('#homeName','Trail guide');
   await page.click('#nameForm label:has(input[value=skiff])');await page.click('#goBtn:enabled');
   await page.waitForFunction(()=>!!window.Hub?.api.st?.code);
   const code=await page.evaluate(()=>Hub.api.st.code);
   const ack=await guest.timeout(8000).emitWithAck('join',{code,pid:'testguest1',secret:'testguestsecret',name:'River watcher',avatar:'luma'});
   assert.ok(ack.ok);
   await page.waitForFunction(()=>Hub.api.st.players.length===2);
   await page.click('.shelfButton');await page.click('[data-act="select"][data-k="dewan"]');
   await page.click('[data-act=start]:enabled');
   await ready();await still('web-map');
   await find('player 1').hover();await still('web-preview');
   await click('player 1');await still('web-public');
   assert.equal(await page.locator('.dw-panel [data-dw^="inspect "]').count(),0);
   await page.keyboard.press('Escape');
   const rev=await page.evaluate(()=>Hub.api.st.game.rev);
   await click('learn');
   for(let i=0;i<6;i++)await click('lesson next');
   await still('web-rehearsal');await page.keyboard.press('Escape');
   assert.equal(await page.evaluate(()=>Hub.api.st.game.rev),rev);
   await page.setViewportSize({width:393,height:852});await find('hand').tap();await still('web-hand');
   const bottom=await page.locator('.dw-panel .dw-hand').boundingBox();
   assert.ok(bottom.y+bottom.height<=852,'Phone card thumbnails should fit beside the active card');
   await page.keyboard.press('Escape');await page.setViewportSize({width:1440,height:900});
   await click('exit');await click('room');
   await page.waitForFunction(()=>!Hub.api.st.game);
   assert.equal(await page.locator('.dw canvas').count(),0);
   assert.deepEqual(issues,[]);
   console.log('Passed shared lobby, guest, private tray, lesson and teardown checks.');
   return;
  }
  await page.goto(pathToFileURL(html).href,{waitUntil:'domcontentloaded',timeout:60000});
  await ready();await still('01-lodge');
  assert.equal(await page.locator('.dw-crew button').count(),require('../../public/foyer/cast').ids.length);
  await click('set avatar sable');
  await click('learn');
  await click('lang zh');await still('02-story-zh');
  await click('lang en');
  await tapLesson(0);await tapLesson(1);await still('03-pair');
  await tapLesson(2);await tapLesson(3);await tapLesson(4);await still('04-trail');
  await click('lesson next');await still('05-neighbour');
  await tapLesson(6);await tapLesson(7);await still('06-finish');
  await click('lesson restart');await page.keyboard.press('Escape');
  assert.equal(await page.locator('.dw-lesson').count(),0);
  assert.equal(await find('resume').count(),0);
  await click('start');
  await find('market 0').waitFor();
  await still('07-draft');
  await click('market 0');await click('commit');await find('cards').waitFor();
  await find('player 1').hover();await page.locator('.dw-peek').waitFor();
  await still('08-preview');
  await click('cam survey');
  const tray=await xy({mode:'survey',index:0},{...N.rotate(0,N.trayRadius+5,-2*Math.PI/3),y:1});
  await page.mouse.move(...tray);
  await page.locator('.dw-peek').waitFor();
  const bubble=await page.locator('.dw-peek').boundingBox();
  assert.ok(tray[0]<bubble.x||tray[0]>bubble.x+bubble.width,'The preview must not hide the selected tray');
  await still('09-table');
  await page.mouse.click(...tray);
  await page.locator('.dw-panel[data-what=participant]').waitFor();
  assert.equal(await page.locator('.dw-panel [data-dw^="inspect "]').count(),0);
  await still('10-public-board');
  await page.keyboard.press(']');await page.keyboard.press('Escape');
  await click('cam map');
  const box=await canvas.boundingBox(),cx=box.x+box.width/2,cy=box.y+box.height/2;
  await page.mouse.move(cx,cy);
  const start=await still('11-map');
  await page.mouse.down();await page.mouse.move(cx-135,cy+45,{steps:7});await page.mouse.up();
  await page.mouse.wheel(0,-300);
  const moved=await still('12-pan');
  assert.ok(!start.equals(moved));assert.equal(await find('commit').count(),0);
  const touch=await page.context().newCDPSession(page);
  const send=(type,points)=>touch.send('Input.dispatchTouchEvent',{type,touchPoints:points.map(([x,y],id)=>({id,x,y}))});
  await send('touchStart',[[cx-30,cy],[cx+30,cy]]);
  await send('touchMove',[[cx-50,cy+8],[cx+50,cy+8]]);
  await send('touchEnd',[]);
  assert.equal(await find('commit').count(),0);
  await click('reset');await page.mouse.move(0,0);
  await click('expand');await still('13-expanded');await page.keyboard.press('Escape');
  // Exercise a camera transition with full motion before restoring reduced motion.
  await page.keyboard.press('r');await click('cam board');await page.waitForTimeout(860);
  await still('13-my-board');await page.keyboard.press('Escape');await page.waitForTimeout(860);await page.keyboard.press('r');
  await click('terrain 1');await click('terrain 4');
  assert.equal(await find('commit').count(),0);
  await click('terrain 3');await still('14-draw');
  const hand=page.locator('.dw-content .dw-hand [data-dw^="inspect "]');
  const count=await hand.count();
  await click('learn');await click('lesson next');await page.keyboard.press('Escape');
  assert.equal(await hand.count(),count);await find('commit').waitFor();
  await click('commit');await find('cards').waitFor();
  assert.ok(await hand.count()>=count+2);
  const number=async()=>page.locator('.dw-reading .dw-label').innerText();
  await page.keyboard.press('h');const startCard=await number();
  await page.keyboard.press('ArrowLeft');assert.notEqual(await number(),startCard);
  await page.keyboard.press('ArrowRight');assert.equal(await number(),startCard);
  await page.keyboard.press('h');assert.equal(await page.locator('.dw-reading').count(),0);
  for(const [w,h] of [[1024,600],[320,640],[393,852],[844,390],[2560,1080],[1920,1080],[1440,900]]){
   await page.setViewportSize({width:w,height:h});await still('15-play-'+w);
   if(w===393||w===844){
    await find('hand').tap();await find('leaf 1').tap();await still('15-hand-'+w);
    assert.notEqual(await number(),startCard);
    await find('leaf -1').tap();assert.equal(await number(),startCard);
    await find('close').tap();
   }
   if(w===393){
    await click('learn');await still('16-phone-learn');
    await page.locator('.dw-lesson .primary').tap();
    assert.equal(await page.locator('.dw-lesson progress').getAttribute('value'),'2');
    await page.keyboard.press('Escape');
   }
  }
  await click('log');await click('rev 0');await find('live').waitFor();
  assert.equal(await hand.count(),0);await page.keyboard.press('h');
  assert.equal(await page.locator('.dw-reading').count(),0);
  await click('live');await find('cards').waitFor();
  // The opening hand and bot choices vary. Draw again if no route is affordable yet.
  for(let attempt=0;attempt<2&&!await find('place').isEnabled();attempt++){
   await click('terrain 2');await click('terrain 3');await click('commit');await find('cards').waitFor();
  }
  if(await find('place').isEnabled()){
   await click('place');await page.locator('.dw-dest summary').click();
   const first=page.locator('.dw-dest .dw-path').first();
   await first.hover();await still('17-route-preview');
   await page.setViewportSize({width:1920,height:1080});
   await first.hover();await still('17-route-large');
   await page.setViewportSize({width:1440,height:900});
   await first.click();await still('18-review');
   await click('cancel');await click('trace');
   await page.locator('.dw-paths .dw-path').first().click();
   await click('undo');await click('auto');await page.locator('.dw-dest summary').click();
   await first.click();await click('commit');
   await page.waitForFunction(()=>document.querySelector('[data-dw="player 0"] small')?.textContent?.includes('1/8'));
  }
  if(process.argv.includes('--all-seats')){
   for(const n of [2,4]){
    await click('exit');await click('room');await click('set size '+n);await click('start');await ready();
    await click('cam survey');await still('19-table-'+n);
    await click('cam map');await still('20-map-'+n);
   }
  }
  assert.deepEqual(issues,[]);
  console.log('Passed table, lesson, gesture and privacy checks.');
 }catch(e){
  console.error('Issues',issues,'UI',await page.locator('body').innerText().catch(()=>null));
  await page.screenshot({path:path.join(output,'failure.png')}).catch(()=>{});
  throw e;
 }finally{shutdown?.();await browser.close()}
}
main().catch(error=>{console.error(error);process.exitCode=1});
