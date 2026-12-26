const {chromium}=require('playwright');
const assert=require('node:assert/strict');
(async()=>{
  const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH,
    headless:true,args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
  try{
    const page=await browser.newPage({viewport:{width:1040,height:620},reducedMotion:'no-preference'});
    const errors=[];
    page.on('pageerror',err=>{errors.push(err.message);console.error(err);});
    page.on('console',msg=>{if(['warning','error'].includes(msg.type()))console.error(msg.text().slice(0,520));});
    await page.goto(process.argv[2],{waitUntil:'domcontentloaded'});
    await page.waitForSelector('#move:enabled',{timeout:30000});
    console.log('ready');
    await page.click('#move');
    await page.waitForFunction(()=>document.querySelector('[role=status]').textContent.includes('2 of 6'));
    await page.click('#drop',{timeout:12000});
    await page.waitForTimeout(1300);
    if(process.env.SHOT)await page.screenshot({path:process.env.SHOT});
    await page.click('#motion');
    assert.ok(await page.isDisabled('#drop'));
    await page.click('#move');
    assert.equal(await page.textContent('[role=status]'),'At berth 3 of 6');
    await page.goto('about:blank');
    assert.deepEqual(errors,[]);
    console.log('PASS browser sail, bead, motion toggle and teardown');
  } finally { await browser.close(); }
})().catch(e=>{console.error(e);process.exitCode=1;});
