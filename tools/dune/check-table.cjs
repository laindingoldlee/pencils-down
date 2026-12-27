'use strict';
// Optional integration check. Real, isolated room and guest connections. The
// test fixture deals Reconnaissance to the host so a legal deployment is always
// available. The browser has no direct access to this process or its game state.
const {chromium}=require('playwright');
const {io:connect}=require('socket.io-client');
const {once}=require('node:events');
const fs=require('node:fs'),path=require('node:path');
const assert=require('node:assert/strict');
const {server,io,registry}=require('../../server');
const output=process.argv[2],width=Number(process.argv[3])||1440,height=Number(process.argv[4])||900;
async function check(){
  const engine=registry.engines.dune,original=engine.start;
  let live,host;
  engine.start=(ctx,opts)=>{
    for(let i=0;i<30;i++){
      const g=original(ctx,{...opts,ix:true,imm:true,draft:'random'});
      if(g.phase!=='agent'){engine.stop(g);continue}
      const p=g.players.find(p=>p.pid===host);
      g.turn=host;
      const deck=[...p.hand,...p.deck],idx=deck.indexOf('recon');
      assert(idx>=0);
      [deck[0],deck[idx]]=[deck[idx],deck[0]];
      p.deck=deck.slice(p.hand.length);p.hand=deck.slice(0,p.hand.length);
      live=g;return g;
    }
    throw Error('Could not deal an agent turn');
  };
  server.listen(0,'127.0.0.1');await once(server,'listening');
  const base='http://127.0.0.1:'+server.address().port;
  const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined,
    args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--num-raster-threads=2']});
  const guests=[];
  try{
    const p=await browser.newPage({viewport:{width,height},hasTouch:true});
    p.setDefaultTimeout(25000);
    const errors=[];
    p.on('pageerror',err=>{errors.push(err.message);console.warn(err.message)});
    p.on('console',m=>{if(m.type()==='error'||m.text().includes('GL_INVALID'))errors.push(m.text().slice(0,200))});
    p.on('response',r=>{if(r.status()>=400&&r.url().startsWith(base))errors.push(r.status()+' '+r.url())});
    const snap=async name=>{
      if(!output)return;
      await p.waitForTimeout(360);
      fs.mkdirSync(output,{recursive:true});
      await p.screenshot({path:path.join(output,width+'-'+name+'.jpg'),quality:92});
    };
    await p.route('https://fonts.googleapis.com/**',r=>r.fulfill({contentType:'text/css',body:''}));
    await p.addInitScript(()=>{
      // Keep the gallery still on software WebGL. The table also runs in
      // full motion in the --motion check, with the lightweight lobby.
      const motion=location.search.includes('motion');
      if(motion&&navigator.connection)Object.defineProperty(navigator.connection,'saveData',{value:true});
      if(!motion)localStorage.setItem('lt.still','yes');
      localStorage.setItem('dune.3d',JSON.stringify({quality:'low',reduced:!motion}));
    });
    await p.goto(base+(process.argv.includes('--motion')?'/?motion':''));
    await p.waitForSelector('#goBtn:enabled');
    await p.fill('#homeName','Scout');await snap('home');
    await p.click('#goBtn');
    await p.waitForFunction(()=>!!window.Hub?.api.st?.code);
    const code=await p.evaluate(()=>Hub.api.st.code);host=await p.evaluate(()=>Hub.api.st.you);
    const names=['River','Orchid','Jade'];
    for(const [i,name] of names.entries()){
      const guest=connect(base,{transports:['websocket'],reconnection:false,forceNew:true});
      guests.push(guest);guest.on('state',s=>{guest.state=s});
      const ack=await guest.timeout(5000).emitWithAck('join',{code,name,pid:'duneguest'+i,secret:'testguestsecret'+i,avatar:['owl','raccoon','fox'][i]});
      assert(ack.ok);
    }
    await p.waitForFunction(()=>Hub.api.st.players.length===4);
    await p.click('.shelfButton');
    await snap('library');
    await p.click('[data-act=select][data-k=dune]');
    await p.waitForFunction(()=>Hub.api.st.selected==='dune');
    await p.evaluate(async()=>{const reply=await Hub.api.emit('start');if(!reply.ok)throw Error(reply.error)});
    await p.waitForSelector('.dc-stage canvas');await p.waitForSelector('.dc-loading',{state:'detached'});
    await p.waitForSelector('.dc-card[data-k="0"].playable');
    await p.waitForTimeout(900);await snap('table');
    assert.equal(live.turn,host);
    for(const guest of guests){
      const g=guest.state.game;
      assert.equal(g.moves.length,0);assert(!g.players.find(q=>q.pid===host).hand);
    }
    const rev=live.rev;
    const x=width*.46,y=height*.45;
    await p.mouse.move(x,y);await p.mouse.down();
    await p.mouse.move(x+64,y-42,{steps:4});await p.mouse.up();
    await p.mouse.wheel(0,-140);
    await p.keyboard.down('Shift');await p.mouse.down();await p.mouse.move(x+99,y+18,{steps:3});
    await p.mouse.up();await p.keyboard.up('Shift');
    await snap('tilt');
    assert.equal(live.rev,rev);
    await p.keyboard.press('b');
    await p.click('.dc-card[data-k="0"]');
    await p.mouse.move(3,3);await p.waitForTimeout(480);await snap('select');
    await p.click('[data-act=du-read]');
    const reader=p.locator('#du-dialog[open][data-panel=reader]');
    assert.match(await reader.innerText(),/Reconnaissance/);
    await p.keyboard.press('ArrowRight');
    assert.match(await reader.innerText(),/2 \/ 5/);
    await snap('reader');
    await p.click('.dc-reader [data-act=du-close]');
    assert.equal(await p.locator('.dc-card.chosen').count(),1);
    assert.equal(live.rev,rev);
    await p.click('[data-k=places]');
    await p.locator('#du-dialog [data-act=du-move]').filter({hasText:'Arrakeen'}).first().click();
    await p.waitForSelector('.dc-orders');
    const before=live.rev;
    assert(before>rev);assert.equal(live.turn,host);
    const add='[data-act=du-order][data-k="troops 1"]';
    await p.click(add);await p.click(add);
    await p.waitForTimeout(640);await snap('deploy');
    assert.equal(live.rev,before);assert.equal(live.players.find(q=>q.pid===host).troops,0);
    await p.keyboard.press('Escape');
    assert.equal(await p.locator('.dc-stepper output').first().textContent(),'0');
    await p.click(add);await p.click('[data-act=du-orders-commit]');
    await p.waitForFunction(old=>Hub.api.st.game.rev>old,before);
    assert.equal(live.rev,before+1);assert.equal(live.players.find(q=>q.pid===host).troops,1);
    await p.waitForTimeout(750);await snap('committed');
    await p.click('[data-k=log]');await p.click('[data-act=du-step]');
    await p.waitForSelector('[data-act=du-live]');
    assert.equal(await p.locator('.dc-hand,.dc-orders').count(),0);
    await p.click('[data-act=du-live]');
    const saved=live.rev;
    await p.click('[data-act=du-guide]');await p.click('[data-act=du-lesson-start][data-k=en]');
    await p.waitForSelector('.dc-learning');await p.keyboard.press('Escape');
    assert.equal(live.rev,saved);
    const ack=await p.evaluate(()=>Hub.api.emit('toRoom'));assert(ack.ok);
    await p.waitForFunction(()=>!Hub.api.st.game);
    assert.equal(await p.locator('.dc-stage,.dc-aim,.dc-marker').count(),0);
    assert.deepEqual(errors,[]);
    console.log('Dune online, three guests, gestures, deployment, public replay, practice and return passed at',width,height);
  }finally{
    engine.start=original;for(const guest of guests)guest.disconnect();
    await browser.close();await new Promise(resolve=>io.close(resolve));
  }
}
check().catch(err=>{console.error(err);process.exitCode=1;io.close()});
