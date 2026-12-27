'use strict';
// The gallery is tested separately from game imports. All room traffic and
// character downloads stay on one temporary loopback server.
const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const {once}=require('node:events');
const {join}=require('node:path');
const {io:connect}=require('socket.io-client');
const {server,io}=require('../server');
const cast=require('../public/foyer/cast');

async function check(){
  server.listen(0,'127.0.0.1');
  await once(server,'listening');
  const origin='http://127.0.0.1:'+server.address().port;
  const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined,
    args:['--use-angle=swiftshader','--enable-unsafe-swiftshader','--num-raster-threads=2']});
  const guests=[],faults=[],models=[];
  try{
    const page=await browser.newPage({viewport:{width:1440,height:900},hasTouch:true,reducedMotion:'reduce'});
    page.setDefaultTimeout(60000);
    page.on('pageerror',err=>faults.push(err.message));
    page.on('console',msg=>{if(msg.type()==='error'||msg.text().includes('GL_INVALID'))faults.push(msg.text())});
    await page.route('https://fonts.googleapis.com/**',route=>route.fulfill({contentType:'text/css',body:''}));
    await page.addInitScript(()=>localStorage.setItem('lt.still','yes'));
    page.on('response',res=>{
      if(!res.url().startsWith(origin))return;
      if(res.status()>=400)faults.push(res.url());
      const id=/\/bay\/([a-z]+)\.glb$/.exec(res.url())?.[1];
      if(cast.valid(id))models.push(id);
    });
    const view=async(width,height,name)=>{
      await page.setViewportSize({width,height});
      await page.evaluate(()=>document.fonts.ready);
      await page.waitForTimeout(780);
      const info=await page.evaluate(()=>{
        const {clientWidth}=document.documentElement;
        const rect=el=>el.getBoundingClientRect();
        const overlaps=(a,b)=>a.left<b.right&&a.right>b.left&&a.top<b.bottom&&a.bottom>b.top;
        const tags=Array.from(document.querySelectorAll('.atSeat:not([hidden])')).map(rect);
        const duplicates=tags.some((a,i)=>tags.slice(0,i).some(b=>overlaps(a,b)));
        const controls=[...document.querySelectorAll('.cast label,#goBtn,.crowd li,.crowd [data-act],.rowTitle,.baySelected,[data-act=start]')];
        const clipped=controls.filter(el=>el.offsetWidth&&(rect(el).left<0||rect(el).right>clientWidth+1));
        const obstructed=tags.some(t=>controls.some(c=>overlaps(t,rect(c))));
        return {labels:tags.length,duplicates,clipped:clipped.map(el=>el.className),obstructed};
      });
      if(process.argv[2])await page.screenshot({path:join(process.argv[2],name+'.jpg'),quality:92});
      console.log(name,JSON.stringify(info));
      if(info.duplicates||info.obstructed||info.clipped.length)faults.push(name+' has overlapping or clipped controls');
      if(width>=1280&&[2,4,5].includes(guests.length+1)&&info.labels!==guests.length+1)faults.push('Missing seat labels at '+name);
    };
    await page.goto(origin);
    await page.waitForSelector('#goBtn:enabled');
    await page.waitForSelector('#world[data-live] canvas');
    await page.waitForLoadState('networkidle');
    assert.deepEqual(new Set(models),new Set(['fox','owl','raccoon']));
    await page.fill('#homeName','Oriole');
    await page.focus('#nameForm input[value=fox]');
    await page.keyboard.press('ArrowRight');
    assert.equal(await page.inputValue('#nameForm [name=avatar]:checked'),'owl');
    await page.click('#nameForm label:has([value=ember])');
    await page.click('#nameForm label:has([value=sprig])');
    await page.waitForLoadState('networkidle');
    assert.match(await page.innerText('#nameForm output'),/Sprig/);
    await view(390,844,'phone-entrance');
    await view(1440,900,'entrance');
    await page.mouse.move(900,370);
    await page.mouse.down();
    await page.mouse.move(1020,410,{steps:3});
    await page.mouse.up();
    await page.click('#recenter');
    await page.click('#goBtn');
    await page.waitForFunction(()=>!!window.Hub?.api.st?.code);
    const code=await page.evaluate(()=>Hub.api.st.code);
    const add=async(avatar,name)=>{
      const guest=connect(origin,{transports:['websocket'],reconnection:false,forceNew:true});
      const i=guests.push(guest);
      const ack=await guest.timeout(10000).emitWithAck('join',{code,name:name||'Guest '+i,pid:'visitor'+i,secret:'visitorsecret'+i,avatar});
      assert.ok(ack.ok,JSON.stringify(ack));
    };
    const seats=n=>page.waitForFunction(n=>Hub.api.st.players.length===n&&document.querySelectorAll('.crowd li').length===n,n);
    await add('sprig','Lin');
    await seats(2);await view(1280,720,'twins');
    await add('luma','Alexandria Magnolia');
    await add('miso','Captain Stargazer');
    await seats(4);await view(1366,768,'four');
    await add('ember','Little Firefly');
    await seats(5);await view(1440,900,'five');
    await view(1024,768,'tablet');
    await view(390,844,'phone');
    await view(320,568,'narrow');
    await page.click('.shelfButton');
    if(process.argv[2])await page.screenshot({path:join(process.argv[2],'shelf-narrow.jpg'),quality:91});
    await page.fill('#shelfSearch','splend');
    await page.waitForSelector('#library .gcard:visible');
    assert.equal(await page.locator('#library .gcard:visible').count(),1);
    assert.equal(await page.locator('#library .gcard:visible [data-act=select]').count(),2);
    await page.click('#library [data-act=close-panel]');
    await page.waitForSelector('#library',{state:'hidden'});
    for(let i=5;i<20;i++)await add(cast.ids[i%cast.ids.length]);
    await seats(20);await view(1440,900,'full');
    assert.equal(await page.locator('.atSeat').count(),0);
    const last=page.locator('.crowd li').last();
    await last.scrollIntoViewIfNeeded();
    await last.locator('[data-act=kick]').click();
    await page.waitForSelector('.crowd li:last-child [data-act=kick].armed');
    assert.equal(await page.locator('.crowd li').count(),20);
    await last.locator('[data-act=kick]').click();await seats(19);
    await page.click('.shelfButton');
    await page.fill('#shelfSearch','');
    if(process.argv[2])await page.screenshot({path:join(process.argv[2],'shelf.jpg'),quality:93});
    await page.waitForLoadState('networkidle');
    assert.equal(models.length,new Set(models).size,'One model load per distinct character');
    assert.deepEqual(new Set(models),new Set(cast.ids));
    assert.deepEqual(faults,[]);
    console.log('PASS keyboard selection, recenter, duplicate models, five-seat labels, shelf search and full room');
  }finally{
    for(const guest of guests)guest.disconnect();
    await browser.close();
  }
}
check().catch(err=>{console.error(err);process.exitCode=1}).finally(()=>io.close());
