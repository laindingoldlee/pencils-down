'use strict';
// Optional end-to-end test against a local Game Night server. Uses two independent
// browser profiles. No audio device, credentials or production room are needed.
const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const base='http://127.0.0.1:'+(process.env.PORT||3000)+'/';
async function run(){
  const browser=await chromium.launch({
    executablePath:process.env.CHROMIUM_PATH||undefined,
    args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--enable-webgl','--disable-dev-shm-usage']
  });
  const errors=[];
  async function open(name,code=''){
    const page=await browser.newPage({viewport:{width:934,height:635}});
    page.setDefaultTimeout(45000);
    page.on('pageerror',e=>{errors.push(e.message);console.error(e.message);});
    await page.route('**/*',r=>r.request().url().startsWith(base)?r.continue():r.abort());
    await page.addInitScript(()=>{
      localStorage.setItem('lantern.detail','Low');
      // Inspect actual GPU uploads in the test browser. Positions pass through
      // the renderer in centimetres. The fourth column contains the translation.
      window.travel=[];
      window.cards=[];
      const proto=WebGL2RenderingContext.prototype,send=proto.bufferData;
      proto.bufferData=function(target,data,usage){
        if(usage===this.DYNAMIC_DRAW&&data instanceof Float32Array&&data.length%24===0){
          for(let i=0;i<data.length;i+=24){
            const kind=data[i+20],pos=[data[i+9],data[i+10],data[i+11]];
            if(kind===1&&pos[1]>2)window.travel.push(pos);
            if(kind===0)window.cards.push(pos);
          }
        }
        return send.apply(this,arguments);
      };
    });
    await page.goto(base+code,{waitUntil:'domcontentloaded'});
    await page.fill('#homeName',name);
    await page.click('#goBtn');
    await page.waitForSelector('.code');
    return page;
  }
  const chip=n=>'[data-act="sj-chip"][data-k="'+n+'"]';
  const click=async(p,...selectors)=>{for(const s of selectors)await p.click(s);};
  try{
    const p=await open('South'),q=await open('North',await p.locator('.code').innerText());
    const both=fn=>Promise.all([p,q].map(fn));
    const sync=rev=>both(a=>a.waitForFunction(r=>Hub.api.st.game?.rev===r,rev));
    await click(p,'[data-k=splendor3d]','.lb-invite','[data-act=start]');
    await both(a=>a.waitForSelector('.lb-solid .sj-pile.lb-hit'));
    console.log('PASS both players have a WebGL board');
    const piece=p.locator('.sj-grid .lb-hit[data-act=sj-card]').first();
    await piece.click({button:'right'});
    await p.waitForSelector('.lb-loupe[open]');
    await p.keyboard.press('ArrowRight');
    await p.keyboard.press('Escape');
    await p.waitForSelector('.lb-loupe[open]',{state:'detached'});
    assert.equal(await p.evaluate(()=>Hub.api.st.game.rev),0);
    await click(p,chip(0),chip(1),chip(2));
    assert.equal(await p.locator('.lb-hit.sj-selected').count(),3);
    await both(a=>a.evaluate(()=>window.travel=[]));
    await click(p,'[data-act=sj-take]');
    await sync(1);

    await p.waitForFunction(()=>travel.some(([x,y,z])=>y>8&&z>0&&z<38));
    await q.waitForFunction(()=>travel.some(([x,y,z])=>y>8&&z<-14));
    await both(a=>a.waitForTimeout(1000));
    console.log('PASS chips travel toward the taker on one screen and away on the other');
    await click(p,'[data-act=sj-undo]');
    await sync(2);
    assert.deepEqual(await q.evaluate(()=>Hub.api.st.game.bank),[4,4,4,4,4,5]);
    await click(p,'[data-act=sj-deck][data-k="0"]','[data-act=sj-reserve]');
    await sync(3);
    await p.waitForSelector('.sj-reserves .lb-hit');
    assert.equal(await q.locator('.sj-reserves .lb-hit').count(),0);
    assert.deepEqual(await q.evaluate(()=>Hub.api.st.game.players[0].hand),[{level:0}]);
    await click(p,'.sj-reserves .lb-hit','#sj-dialog [data-act=sj-close]');
    console.log('PASS undo, private draw, hidden opponent hand, clickable reserved card');
    await q.setViewportSize({width:390,height:844});
    await q.waitForSelector('.lb-tall');
    await click(q,chip(0),chip(1),chip(2),'[data-act=sj-take]');
    await sync(4);
    await click(p,'.sj-view');
    await p.waitForTimeout(1400);
    await p.locator('.sj-grid .lb-hit[data-act=sj-card]').first().click();
    await click(p,'#sj-dialog [data-act=sj-close]');
    await click(p,'.lb-look');await p.keyboard.press('ArrowLeft');await p.keyboard.press('Escape');
    await p.waitForSelector('.lb-looking',{state:'detached'});
    console.log('PASS phone turn, overhead card inspection, free look and return');
    await piece.click();
    await click(p,'[data-act=sj-reserve]');
    await sync(5);
    await both(a=>a.waitForSelector('.lb-showcase .sj-reveal[data-begin][open]'));
    await both(a=>a.waitForSelector('.sj-reveal',{state:'detached'}));
    assert.equal(await p.locator('.sj-reserves .lb-hit').count(),2);
    assert.deepEqual(await q.evaluate(()=>Hub.api.st.game.players[0].hand),[{level:0},{level:0}]);
    console.log('PASS public reveal and return to private hand');
    // North reserves blindly while South collects the gems for its second
    // reserved card. Use the dealt cost so the test works with a shuffled deck.
    let rev=5;
    const pick=async(a,move)=>{
      const result=await a.evaluate(m=>{
        const {match,rev}=Hub.api.st.game;
        return Hub.api.emit('pick',{...m,match,rev});
      },move);
      assert.ok(result.ok,result.error);
      await sync(++rev);
    };
    const id=await p.evaluate(()=>Hub.api.st.game.players[0].hand[1].id);
    for(let n=0;n<3;n++){
      await pick(q,{action:'reserve',level:1});
      const colors=await p.evaluate(()=>{
        const r=SplendorRules,g=Hub.api.st.game,s=g.players[0],c=s.hand[1];
        if(r.canBuy(s,c))return null;
        const due=take=>r.payment({...s,chips:s.chips.map((x,i)=>x+take.filter(k=>k===i).length)},c)[5];
        return r.takes(g.bank).sort((a,b)=>due(a)-due(b))[0];
      });
      if(!colors)break;
      assert.ok(n<2,'Two chip turns plus the two gold should cover a level I card');
      await pick(p,{action:'take',colors});
    }
    await both(a=>a.evaluate(()=>window.cards=[]));
    await click(p,'.sj-reserves .lb-hit[data-k="'+id+'"]','[data-act=sj-buy]');
    await sync(++rev);
    const owned='[data-act=sj-table-owned][data-owner="0"][data-k="'+id+'"]';
    await both(async a=>{
      await a.waitForSelector(owned);
      await a.waitForFunction(()=>cards.some(([,y])=>y>8));
      await a.waitForFunction(near=>cards.some(([x,y,z])=>Math.abs(x)<1&&y<1&&(near?z>37:z< -50)),a===p);
      assert.equal(await a.locator('[data-act=sj-table-owned]').count(),1);
      await click(a,owned);
      await a.waitForSelector('#sj-dialog[open] .sj-inspect');
      await click(a,'[data-act=sj-back]','#sj-dialog [data-act=sj-close]');
    });
    assert.deepEqual(await q.evaluate(()=>Hub.api.st.game.players[0].hand),[{level:0}]);
    console.log('PASS reserved card flies to the purchaser, visible and inspectable from both seats');
    for(const id of ['original','C','A']){
      await click(p,'[data-act=sj-art]','[data-act=sj-edition][data-k='+id+']');
      await p.waitForSelector('.lb-solid');
      await click(p,'#sj-dialog [data-act=sj-close]');
    }
    await both(async a=>assert.equal(await a.evaluate(()=>document.querySelector('.lb-world').getContext('webgl2').getError()),0));
    await click(p,'[data-act=sj-exit]','[data-act=sj-room]');
    await q.waitForSelector('.lb-invite');
    await click(p,'[data-k=splendor]','[data-act=start]');
    await both(a=>a.waitForSelector('.sj-table:not(.lb-room)'));
    assert.equal(await p.locator('.lb-world').count(),0);
    assert.deepEqual(errors,[]);
    console.log('PASS three styles, clean teardown, regular Splendor');
  }finally{await browser.close();}
}
run().catch(e=>{console.error(e);process.exitCode=1;});
