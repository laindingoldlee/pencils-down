'use strict';
// Exercise the same raycaster, in-game camera and legal move controls as a player.
const assert=require('node:assert/strict');
const path=require('node:path');
const fs=require('node:fs');

async function lessonCheck(page,{screenshots,lang='en'}={}){
  const click=selector=>page.locator(selector).first().click();
  const advance=()=>click('.dc-try [data-act=du-lesson-next]');
  const capture=async name=>{
    if(!screenshots)return;
    fs.mkdirSync(screenshots,{recursive:true});
    const {width,height}=page.viewportSize();
    await page.screenshot({path:path.join(screenshots,width+'x'+height+'-'+name+'.jpg'),quality:92});
  };
  async function pointAt(re){
    const flag=page.locator('.dc-marker');
    await flag.waitFor({state:'visible'});
    const box=await flag.boundingBox(),x=box.x+box.width/2;
    const tip=page.locator('.dc-tip');
    for(const dy of [18,24,30,36,48,64,88,110,130]){
      const y=box.y+box.height+dy;
      await page.mouse.move(x,y);
      if(await tip.isVisible()&&re.test(await tip.innerText()))return {x,y};
    }
    throw Error('No matching physical object below the prompt '+re);
  }
  const nextChapter=async n=>{
    const line=await page.locator('.dc-progress span').textContent();
    assert.match(line,new RegExp(' '+n+' / 10$'));
  };
  await click('[data-act=du-guide]');
  await click('#du-dialog [data-act=du-lesson-start][data-k='+lang+']');
  await nextChapter(1);
  await page.keyboard.press('f');
  await page.locator('.dc[data-view=survey]').waitFor();
  await page.keyboard.press('b');
  await page.locator('.dc[data-view=board]').waitFor();
  await capture('map');
  await advance();await nextChapter(2);
  await click('.dc-card[data-k="0"]');
  await nextChapter(3);
  await capture('arrakeen');
  const city=await pointAt(/Arrakeen/);
  await page.locator('.dc-aim:not([hidden])').waitFor();
  await capture('destination');
  await page.mouse.click(city.x,city.y);
  await nextChapter(4);
  const accept=page.locator('[data-act=du-orders-commit]');
  assert(await accept.isDisabled());
  const cube=await pointAt(/garrison|troop/i);
  await page.mouse.click(cube.x,cube.y);
  const count=page.locator('.dc-stepper output');
  assert.equal(await count.textContent(),'1');
  await page.mouse.click(cube.x,cube.y,{button:'right'});
  await page.locator('.dc[data-view=focus]').waitFor();
  await page.keyboard.press('Escape');
  await page.locator('.dc[data-view=battle]').waitFor();
  assert.equal(await count.textContent(),'1');
  await click('[data-act=du-order][data-k="troops 1"]');
  assert.equal(await count.textContent(),'2');
  await capture('troops');
  await click('[data-act=du-orders-reset]');
  assert.equal(await count.textContent(),'0');
  await click('[data-act=du-order][data-k="troops 1"]');
  await accept.click();
  await nextChapter(5);
  await advance();
  await nextChapter(6);
  const reserve=await pointAt(/Arrakis Liaison/);
  await page.mouse.click(reserve.x,reserve.y);
  await nextChapter(7);await advance();
  await nextChapter(8);await capture('ix');
  await click('[data-act=du-lesson-tile]');
  await page.locator('.dc[data-view=technology-1]').waitFor();
  await advance();await nextChapter(9);await capture('research');
  await advance();await nextChapter(10);
  await click('.dc-try [data-act=du-lesson-exit]');
  await page.locator('.dc-learning').waitFor({state:'detached'});
  assert.equal(await page.locator('.dc .dc-marker:visible').count(),0);
  await capture('return');
}
module.exports=lessonCheck;
