'use strict';
const assert=require('node:assert/strict');
const {pathToFileURL}=require('node:url');
const {chromium}=require('playwright');
const lessonCheck=require('./lesson-check.cjs');

async function verify(){
  const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined,
    args:['--no-zygote','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--num-raster-threads=2']});
  try{
    const viewport={width:Number(process.argv[3])||910,height:Number(process.argv[4])||600};
    const context=await browser.newContext({viewport,offline:true});
    await context.addInitScript(()=>localStorage.setItem('dune.3d',JSON.stringify({quality:'low',reduced:true})));
    const page=await context.newPage();
    page.setDefaultTimeout(35000);
    const faults=[];
    page.on('request',r=>{if(!/^(blob|data|file):/.test(r.url()))faults.push(r.url());});
    page.on('console',m=>{if(m.type()==='error'||m.text().includes('GL_INVALID'))faults.push(m.text());});
    page.on('pageerror',e=>{console.warn(e.message);faults.push(e.message)});
    await page.goto(pathToFileURL(process.argv[2]||'Dune-Practice.html').href);
    await page.waitForSelector('#scene.ready');
    await page.click('[data-model=owl]');
    await page.selectOption('[name=count]','1');
    await page.check('input[name=ix]');
    await page.check('input[name=imm]');
    await page.click('.begin');
    await page.waitForSelector('.dc-stage canvas');
    await page.waitForSelector('.dc-loading',{state:'detached'});
    await page.waitForSelector('.dc-action [data-act=du-move]');
    await lessonCheck(page,{screenshots:process.argv[5],lang:process.argv[6]||'en'});
    await page.locator('.dc-action [data-act=du-move]').first().click();
    await page.click('.dc-action button[data-k=leaders]');
    await page.locator('#du-dialog [data-k="draft:paul"]:enabled,#du-dialog [data-k="draft:ilban"]:enabled').first().click();
    await page.click('#du-dialog [data-act=du-move]');
    await page.click('.dc-action button:has-text("Reveal")');
    if(await page.locator('#du-dialog[open] [data-act=du-move]').count())await page.click('#du-dialog [data-act=du-move]');
    await page.click('[data-k=log]');
    await page.click('#du-dialog [data-act=du-step]');
    await page.click('[data-act=du-live]');
    await page.click('[data-k=settings3]');
    assert(!/Enable mic|Seat voice/.test(await page.locator('#du-dialog').innerText()));
    await page.click('[data-k=exit]');
    await page.click('[data-act=du-room]');
    await page.waitForSelector('.begin');
    assert.equal(await page.locator('[name=count]').inputValue(),'1');
    assert.equal(await page.locator('[data-model=owl]').getAttribute('aria-pressed'),'true');
    assert.deepEqual(faults,[]);
    console.log(viewport,'Offline setup, physical tutorial, draft, bot play, reveal, public replay, reset and isolation passed.');
  }finally{await browser.close();}
}
verify().catch(error=>{console.error(error);process.exitCode=1;});
