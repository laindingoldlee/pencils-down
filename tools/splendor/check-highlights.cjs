'use strict';
// A local, repeatable mid-game deal for visual checks. Run separately from
// check-table.cjs, which plays complete turns against the normal shuffled game.
process.env.GAME_MODULES='splendor,splendor-3d';
const {chromium}=require('playwright');
const {io:connect}=require('socket.io-client');
const {once}=require('node:events');
const {join}=require('node:path');
const assert=require('node:assert/strict');
const {server,io,registry}=require('../../server');
const {cards,nobles}=require('../../shared/splendor/splendor-deck');
const engine=registry.engines.splendor, start=engine.start;
let game;
function draw(id){
  const deck=game.decks.find(row=>row.some(c=>c.id===id));
  return deck.splice(deck.findIndex(c=>c.id===id),1)[0];
}
engine.start=(ctx,settings)=>{
  game=start(ctx,{...settings,forts:true});
  game.decks=cards.map(row=>row.slice());
  game.market=[[100,110,120,141],[200,224,240,215],[330,320,310,343]].map(row=>row.map(draw));
  game.nobles=[5,0,3].map(id=>nobles.find(n=>n.id===id));
  game.round=14;
  const [p,q]=game.players;
  p.bought=[102,103,104,105,112,113,114,115,122,123,133].map(draw);
  for(const c of p.bought){p.bonus[c.color]++;p.score+=c.points;}
  p.chips=[0,0,0,1,1,1];
  game.bank=game.bank.map((n,i)=>n-p.chips[i]);
  p.hand=[draw(130)];
  q.hand=[draw(101)];
  game.forts[141]={pid:q.pid,n:1};
  return game;
};
async function run(){
  server.listen(0,'127.0.0.1');
  await once(server,'listening');
  const origin='http://127.0.0.1:'+server.address().port;
  const browser=await chromium.launch({
    executablePath:process.env.CHROMIUM_PATH||undefined,
    args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--enable-webgl','--num-raster-threads=2']
  });
  const page=await browser.newPage({viewport:{width:1280,height:800},reducedMotion:'reduce',hasTouch:true});
  const peer=connect(origin,{transports:['websocket'],reconnection:false});
  const errors=[];
  page.setDefaultTimeout(50000);
  page.on('pageerror',err=>{errors.push(String(err));console.error(err);});
  page.on('console',msg=>{
    if(msg.type()==='error'||msg.text().includes('Lantern Bay reduced view')){
      errors.push(msg.text());console.error(msg.text());
    }
  });
  const button=(act,id)=>'[data-act="sj-'+act+'"]'+(id==null?'':'[data-k="'+id+'"]');
  const at=(act,id)=>page.locator('.sj-stage '+button(act,id)).first();
  const label=(act,id)=>at(act,id).getAttribute('aria-label');
  const click=sel=>page.locator(sel).first().click();
  const settle=async()=>{
    await page.waitForSelector('.lb-solid .sj-card.lb-hit',{timeout:100000});
    await page.waitForFunction(()=>document.querySelector('.sj-card.lb-hit')?.style.left);
    await page.waitForTimeout(320);
    await page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>r()))));
  };
  const snap=async name=>{
    await settle();
    await page.screenshot({path:join(__dirname,'checks','hints-'+name+'.png'),timeout:60000});
    console.log('Captured '+name);
  };
  const clear=async()=>{await page.mouse.move(4,4);await page.locator('.sj-preview').waitFor({state:'hidden'});};
  const checkHand=async()=>{
    const hidden=await page.evaluate(()=>{
      const p=Hub.api.st.game.players[0];
      return p.hand.flatMap(c=>{
        const b=document.querySelector('.sj-stage [data-act=sj-card][data-k="'+c.id+'"]');
        const r=b.getBoundingClientRect();
        // The seated projection is a trapezoid. Its bounding box also covers
        // table felt, so sample the actual four corners of the hit polygon.
        const xy=b.style.clipPath.match(/[-.\d]+(?=%)/g).map(n=>Number(n)/100);
        for(const [u,v] of [[.5,.5],[.825,.58],[.15,.87]]){
          const at=k=>(1-v)*((1-u)*xy[k]+u*xy[k+2])+v*((1-u)*xy[k+6]+u*xy[k+4]);
          const hit=document.elementFromPoint(r.left+at(0)*r.width,r.top+at(1)*r.height);
          if(!b.contains(hit))return [{card:c.id,cover:hit?.className,uv:[u,v],rect:r.toJSON(),width:innerWidth,height:innerHeight}];
        }
        return [];
      });
    });
    assert.deepEqual(hidden,[],'A held card or purchase seal is covered '+JSON.stringify(hidden));
  };
  const change=async()=>{
    game.rev++;game.ctx.broadcast();
    await page.waitForFunction(rev=>Hub.api.st.game.rev===rev,game.rev);
    await settle();
  };
  const resize=async(width,height)=>{
    await page.setViewportSize({width,height});
    await settle();
    assert.ok(await page.evaluate(()=>{
      const dock=document.querySelector('.sj-dock');
      return dock.scrollWidth<=dock.clientWidth+2&&dock.scrollHeight<=dock.clientHeight+2&&
        [...dock.querySelectorAll('button,.lb-key span')].every(el=>el.getBoundingClientRect().right<=innerWidth+1);
    }),'Turn bar clipped at '+width+' × '+height);
  };
  try{
    await page.route('**/*',route=>route.request().url().startsWith(origin+'/')?
      route.continue():route.fulfill({contentType:'text/css',body:''}));
    await page.addInitScript(quality=>{
      Object.defineProperty(navigator,'connection',{value:{saveData:true}});
      localStorage.setItem('lantern.detail',quality);
    },process.argv.includes('--high')?'High':'Low');
    await page.goto(origin);
    await page.fill('#homeName','Rowan');
    await click('#goBtn:enabled');
    await page.waitForFunction(()=>window.Hub?.api.st?.code);
    const code=await page.evaluate(()=>Hub.api.st.code);
    const result=await peer.timeout(8000).emitWithAck('join',{code,pid:'merchant1',secret:'testmerchant1',name:'Asha',avatar:'owl'});
    assert.ok(result.ok,JSON.stringify(result));
    if(await page.evaluate(()=>Hub.api.st.selected)!=='splendor3d'){
      await click('.waitingBay [data-act=library]');
      await click('#library [data-act=select][data-k="splendor3d"]');
      await page.waitForFunction(()=>Hub.api.st.selected==='splendor3d');
    }
    await click('[data-act=start]:enabled');
    await settle();
    await clear();
    assert.match(await label('card',100),/Buy or reserve/);
    assert.match(await label('card',110),/ · Reserve$/);
    assert.doesNotMatch(await label('card',141),/Buy|[Rr]eserve/);
    assert.match(await label('card',130),/ · Buy$/);
    assert.match(await label('deck',0),/^Reserve from/);
    assert.equal(await at('card',101).count(),0);
    assert.match(await label('noble',5),/Diamond 4 of 3 met, Sapphire 4 of 3 met, Emerald 2 of 3/);
    assert.match(await label('noble',0),/All requirements met/);
    await snap('seated');
    await checkHand();
    await page.keyboard.press('o');
    await page.waitForSelector('.sj-flat');
    await snap('overhead');
    await checkHand();
    await at('card',100).hover();
    await page.locator('.sj-preview .lb-action-text').waitFor();
    assert.match(await page.locator('.sj-preview').textContent(),/Buy or reserve/);
    await at('noble',5).hover();
    await page.locator('.sj-preview .lb-conditions').waitFor();
    assert.equal(await page.locator('.sj-preview .lb-met').count(),2);
    assert.match(await page.locator('.sj-preview').textContent(),/1 more/);
    await snap('progress');
    await at('noble',5).click();
    await page.waitForSelector('#sj-dialog[open] .lb-conditions');
    assert.equal(await page.locator('#sj-dialog .lb-met').count(),2);
    await snap('noble');
    await page.keyboard.press('Escape');
    await clear();
    await at('deck',0).hover();
    await page.locator('.sj-preview:not([hidden])').waitFor();
    assert.match(await page.locator('.sj-preview').textContent(),/unseen top card privately/);
    await clear();
    await resize(390,844);
    await snap('phone');
    await checkHand();
    await at('noble',5).tap();
    await page.waitForSelector('#sj-dialog[open] .lb-conditions');
    await snap('phone-noble');
    await page.keyboard.press('Escape');
    await resize(844,390);
    await snap('landscape');
    await resize(1280,800);
    for(const edition of ['C','original','A']){
      await click('.sj-more summary');
      await click(button('art'));
      await click('#sj-dialog '+button('edition',edition));
      if(await page.locator('#sj-dialog[open]').count())await page.keyboard.press('Escape');
      await page.waitForFunction(style=>document.documentElement.dataset.splendorArt===style,edition);
      await clear();
      await settle();
      if(edition!=='A')await snap(edition);
    }
    // Reuse the same match and GPU context. No stale marks should survive.
    game.players[0].hand.push(draw(134),draw(140));
    await change();
    assert.match(await label('card',100),/ · Buy$/);
    assert.doesNotMatch(await label('card',110),/[Rr]eserve/);
    assert.doesNotMatch(await label('deck',0),/Reserve/);
    assert.equal(await page.locator('.lb-full').count(),1);
    await snap('full');
    await checkHand();
    for(const [w,h] of [[390,844],[320,568],[768,1024],[844,390],[1024,768]]){
      await resize(w,h);
      await checkHand();
      if(w===390)await snap('phone-full');
      await page.keyboard.press('o');
      await settle();
      await checkHand();
      if(w===390)await snap('phone-seated');
      await page.keyboard.press('o');
      await settle();
    }
    await resize(1280,800);
    game.turn=1;
    await change();
    assert.doesNotMatch(await label('card',100),/Buy|[Rr]eserve/);
    assert.match(await label('noble',0),/All requirements met/);
    assert.equal(await page.locator('.lb-key').count(),0);
    await snap('other-turn');
    assert.deepEqual(errors,[]);
    console.log('PASS seat-specific card marks, deck privacy, court progress, 3 editions, touch and resizing');
  }catch(e){
    await page.screenshot({path:join(__dirname,'checks','hints-failure.png')}).catch(()=>{});
    throw e;
  }finally{peer.close();await browser.close();}
}
run().catch(e=>{console.error(e);process.exitCode=1;}).finally(()=>io.close(()=>process.exit(process.exitCode||0)));
