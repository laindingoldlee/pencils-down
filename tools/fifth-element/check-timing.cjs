'use strict';
// A loopback room with a deterministic photo finish. Hold the result on the
// test server while checking each viewport, without changing production timers.
process.env.GAME_MODULES='fifth-element';
const { chromium }=require('playwright');
const { io:connect }=require('socket.io-client');
const { once }=require('node:events');
const { join }=require('node:path');
const assert=require('node:assert/strict');
const { server,io,registry }=require('../../server');
const engine=registry.engines.fifth, start=engine.start, pick=engine.pick;
let game;
const visitor='challengetwo';
function reveal(){
  const source=game.deck[game.dealt++];
  const card={answer:source.answer,shows:source.shows.map((s,i)=>({...s,rot:i?14:-9,size:98}))};
  Object.assign(game,{
    phase:'card',seq:game.seq+1,shownAt:Date.now(),card,
    attempts:new Map(),pot:1,locked:new Set(),result:null
  });
}
engine.start=(ctx,settings)=>{
  game=start(ctx,{...settings,theme:'space'});
  engine.stop(game);
  // The longest object name and a long winner name must leave room for the gap.
  game.deck[0]={answer:4,shows:[{item:0,color:2},{item:4,color:4}]};
  reveal();
  return game;
};
engine.pick=(g,pid,choice)=>{
  if(g.seq===1 && g.phase==='card'){
    // Let the other seat win just before this real user input is processed.
    g.shownAt=Date.now()-1240;
    assert.equal(pick(g,visitor,{seq:g.seq,item:g.card.answer}).correct,true);
    engine.stop(g);
    g.shownAt=Date.now()-g.result.ms-64;
  }
  return pick(g,pid,choice);
};
async function run(){
  server.listen(0,'127.0.0.1');
  await once(server,'listening');
  const origin='http://127.0.0.1:'+server.address().port;
  const browser=await chromium.launch({
    executablePath:process.env.CHROMIUM_PATH||undefined,
    args:['--num-raster-threads=2','--use-angle=swiftshader','--enable-unsafe-swiftshader','--enable-webgl']
  });
  const page=await browser.newPage({viewport:{width:1280,height:800},reducedMotion:'reduce',hasTouch:true});
  page.setDefaultTimeout(45000);
  const guest=connect(origin,{transports:['websocket'],reconnection:false});
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text());});
  const snap=name=>page.screenshot({path:join(__dirname,'checks','timing-'+name+'.png'),timeout:60000});
  const info=async(w,h)=>{
    await page.setViewportSize({width:w,height:h});
    await page.waitForTimeout(140);
    await page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));
    const result=await page.evaluate(()=>{
      const box=el=>el.getBoundingClientRect();
      const msg=document.querySelector('.fe-msg');
      const b=box(msg), card=box(document.querySelector('.fe-cardwrap')),items=box(document.querySelector('.fe-items'));
      const bad=[...msg.querySelectorAll('.fe-split b,.fe-gap,.fe-clock:not([hidden]),.fe-who,.fe-last,.fe-answer')].filter(el=>{
        const r=box(el);
        return r.x<0||r.right>innerWidth||r.width<2||r.bottom>innerHeight;
      }).map(el=>el.outerHTML);
      const all=[...document.querySelectorAll('.fe-item')].every(el=>{
        const r=box(el);
        return el.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2))&&r.width>=44&&r.height>=44;
      });
      return {all,bad,overflow:msg.scrollWidth-msg.clientWidth,above:b.y-card.bottom,
        gap:items.top>b.top?items.top-b.bottom:b.top-items.bottom,inside:b.bottom<innerHeight};
    });
    assert.deepEqual(result.bad,[],w+' × '+h);
    assert.ok(result.all&&result.inside&&result.overflow<2&&result.above>=-1&&result.gap>=-1,
      w+' × '+h+' '+JSON.stringify(result));
  };
  try{
    await page.route('**/*',route=>route.request().url().startsWith(origin+'/')?route.continue():
      route.fulfill({contentType:'text/css',body:''}));
    await page.addInitScript(()=>Object.defineProperty(navigator,'connection',{value:{saveData:true}}));
    await page.goto(origin);
    await page.fill('#homeName','Rowan');
    await page.click('#goBtn:enabled');
    await page.waitForFunction(()=>!!window.Hub?.api.st?.code);
    const code=await page.evaluate(()=>Hub.api.st.code);
    const reply=await guest.timeout(5000).emitWithAck('join',{code,pid:visitor,secret:'secondplayer123',name:'Alexandra Westwood'});
    assert.ok(reply.ok,JSON.stringify(reply));
    await page.click('[data-act=start]:enabled');
    await page.waitForSelector('.fe-live3d .fe-item.live');
    game.shownAt=Date.now();game.ctx.broadcast();
    await page.waitForFunction(()=>parseFloat(document.querySelector('.fe-clock b').textContent)>12);
    const initial=await page.locator('.fe-clock b').textContent();
    await page.waitForFunction(value=>parseFloat(document.querySelector('.fe-clock b').textContent)<parseFloat(value),initial);
    await snap('clock');
    await page.keyboard.press(String(game.card.answer+1));
    await page.waitForSelector('.fe-timing .nearmiss');
    const own=await page.evaluate(()=>Hub.api.st.you);
    const winner=game.result.ms, mine=game.attempts.get(own);
    assert.ok(mine.near);
    const timing=await page.locator('.fe-timing').textContent();
    assert.ok(timing.includes((winner/1000).toFixed(2)+'s')&&timing.includes((mine.ms/1000).toFixed(2)+'s'));
    assert.ok(timing.includes('+'+(mine.ms-winner)+' ms'));
    assert.equal(await page.locator('.fe-clock:visible').count(),0);
    assert.equal(game.piles[own],0);
    assert.equal(game.piles[visitor],1);
    for(const [w,h] of [[1280,800],[320,568],[390,844],[568,320],[844,390],[1024,600]]){
      await info(w,h);
      if(w!==844&&w!==1024)await snap('miss-'+w);
    }
    game.result.cards=12;
    game.ctx.broadcast();
    await page.waitForFunction(()=>document.querySelector('.fe-award')?.textContent.includes('×12'));
    await info(320,568);
    await snap('carryover');
    console.log('PASS near miss, winner, exact gap, multi-card award and six screen sizes');
    Object.assign(game,{phase:'ready',readyAt:Date.now(),revealAt:Date.now()+1200,card:null,result:null});
    game.ctx.broadcast();
    await page.waitForSelector('.fe-last');
    assert.equal(await page.locator('.nearmiss').count(),1);
    reveal();game.ctx.broadcast();
    await page.waitForSelector('.fe-clock:visible');
    for(const [w,h] of [[1280,800],[320,568],[390,844],[568,320]]){
      await info(w,h);
      await snap('last-'+w);
    }
    await page.keyboard.press('v');
    await page.waitForSelector('[data-act=fe-view][data-k=top][aria-pressed=true]');
    await page.click('[data-act=fe-view][data-k=flat]');
    await page.waitForSelector('.fe-models',{state:'detached'});
    assert.equal(await page.locator('.nearmiss').count(),1);
    game.shownAt=Date.now()-17800;game.ctx.broadcast();
    await page.waitForSelector('.fe-clock.urgent');
    await page.tap('.fe-item[data-k="'+((game.card.answer+1)%5)+'"]');
    await page.waitForFunction(()=>document.querySelector('#feMsg').textContent.includes('Wrong'));
    assert.match(await page.locator('.fe-timing').textContent(),/\d+\.\d{2}s/);
    assert.equal(await page.locator('.nearmiss').count(),0);
    await snap('wrong');
    const r=await guest.timeout(5000).emitWithAck('pick',{seq:game.seq,item:game.card.answer});
    assert.ok(r.correct);
    engine.stop(game);
    Object.assign(game,{phase:'final',winner:visitor,card:null});
    game.ctx.broadcast();
    await page.waitForSelector('.fe-recap strong');
    assert.equal(await page.locator('.fe-recap strong').innerText(),'1');
    assert.deepEqual(errors,[]);
    console.log('PASS next-card recap, camera switch, 2D, wrong pick and final personal count');
  }catch(e){
    await snap('failure').catch(()=>{});throw e;
  }finally{
    if(game)engine.stop(game);
    guest.close();await browser.close();
  }
}
run().catch(e=>{console.error(e);process.exitCode=1;}).finally(()=>io.close(()=>process.exit(process.exitCode||0)));
