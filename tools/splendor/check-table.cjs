'use strict';
// Play through one room in each presentation without modifying the server's
// state directly. Route the remote lobby font to the system fallback.
const classic = !process.argv.includes('--room');
const room = !process.argv.includes('--classic');
const quick = process.argv.includes('--quick');
const reduced = !process.argv.includes('--motion');
process.env.GAME_MODULES = 'splendor,splendor-3d';
const { chromium } = require('playwright');
const { join } = require('node:path');
const { once } = require('node:events');
const assert = require('node:assert/strict');
const { server, io } = require('../../server');
const { io: connect } = require('socket.io-client');
const R = require('../../shared/splendor/public/rules');

async function check() {
  server.listen(0,'127.0.0.1');
  await once(server,'listening');
  const origin = 'http://127.0.0.1:' + server.address().port;
  const browser = await chromium.launch({
    executablePath: process.env.CHROMIUM_PATH || undefined,
    args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--enable-webgl', '--num-raster-threads=2']
  });
  const page = await browser.newPage({
    viewport:{width:1280,height:800}, reducedMotion: reduced ? 'reduce' : 'no-preference', hasTouch:true
  });
  page.setDefaultTimeout(35000);
  const errors = [];
  let variant = 'start';
  const snap = name => page.screenshot({ path:join(__dirname,'checks',variant+'-'+name+'.png'),timeout:60000 });
  const locator = sel => page.locator(sel).first();
  const click = sel => locator(sel).click();
  const button = (act, key) => '[data-act="sj-' + act + '"]' + (key == null ? '' : '[data-k="' + key + '"]');
  const wait = sel => page.waitForSelector(sel);
  const key = input => page.keyboard.press(input);
  const settle = async () => {
    await page.waitForTimeout(190);
    await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(() => resolve()))));
  };
  const st = () => page.evaluate(() => Hub.api.st.game);
  const ownTurn = () => page.waitForFunction(() => Hub.api.st.game.turn === 0);
  const guests = [];
  let code;
  async function joinSeat(name, index) {
    const peer = connect(origin, { transports:['websocket'],reconnection:false,forceNew:true });
    guests.push(peer);
    const avatar=['fox','sprig','skiff','miso'][index];
    const result = await peer.timeout(5000).emitWithAck('join', {code, pid:'merchant'+index, secret:'testmerchant'+index, name,avatar});
    assert.ok(result.ok,JSON.stringify(result));
  }
  async function select(id) {
    await page.setViewportSize({width:1280,height:800});
    if (await page.evaluate(() => Hub.api.st.selected) !== id) {
      await click('.waitingBay [data-act=library]');
      await click('#library [data-act=select][data-k="' + id + '"]');
      await page.waitForFunction(k => Hub.api.st.selected === k, id);
    }
    await page.waitForSelector('.bayOptions ' + button('mod'), { state:'attached' });
  }
  async function start() {
    const began=Date.now();
    await click('[data-act=start]:enabled');
    await wait('.sj-table');
    await ownTurn();
    if (variant.startsWith('room')) {
      // A cold shader cache under software WebGL can take longer than the DOM table.
      await page.waitForSelector('.lb-solid .sj-card.lb-hit',{timeout:100000});
      await page.waitForFunction(() => !!document.querySelector('.sj-card.lb-hit').style.left);
    }
    console.log(variant,'market ready in',Date.now()-began,'ms');
    await settle();
    await snap('opening');
  }
  async function end() {
    await click('.sj-more summary');
    await click(button('exit'));
    await click('#sj-dialog ' + button('room'));
    await wait('.waitingBay');
    assert.equal(await page.locator('.lb-window,.lb-loupe,.sj-preview,.sj-table').count(),0);
  }
  async function guestTurn(command) {
    await page.waitForFunction(() => Hub.api.st.game.turn === 1);
    const { match,rev } = await st();
    const reply = await guests[0].timeout(3000).emitWithAck('pick', { ...command, match, rev });
    assert.ok(reply.ok,JSON.stringify(reply));
    await ownTurn();
  }
  async function layout(width,height,screen) {
    await page.setViewportSize({width,height});
    await page.mouse.move(2,2);
    await settle();
    if (variant.startsWith('room')) {
      await page.waitForFunction(() => {
        const canvas=document.querySelector('.lb-world');
        const pile=document.querySelector('.sj-pile').getBoundingClientRect();
        return canvas.width===Math.round(innerWidth*.65) && canvas.height===Math.round(innerHeight*.65)
          && (!document.querySelector('.sj-flat') || Math.abs(pile.height-pile.width)<1);
      });
      await settle();
    }
    await snap(screen);
    const info = await page.evaluate(() => {
      const piles = [...document.querySelectorAll('.sj-pile')];
      const cards = [...document.querySelectorAll('.sj-grid .sj-card')].filter(el => el.offsetWidth);
      const blocked = elements => elements.filter(b => {
        const { x,y,width:w,height:h } = b.getBoundingClientRect();
        return document.elementFromPoint(x+w/2,y+h/2)?.closest('button') !== b;
      }).map(b => b.dataset.act+' '+b.dataset.k);
      return {
        blocked:blocked([...piles,...cards]), pieces:cards.length,
        wide:document.documentElement.scrollWidth-innerWidth,
        header:document.querySelector('.sj-header').getBoundingClientRect().right,
        targetMin: Math.min(...piles.map(b => b.getBoundingClientRect().width))
      };
    });
    console.log(variant,screen,JSON.stringify(info));
    assert.ok(info.wide<3);
    assert.ok(info.header<=width+1);
    if ((variant.startsWith('room') || width >= 560) && info.blocked.length) errors.push(variant+' '+screen+' covered targets '+info.blocked.join(', '));
  }
  page.on('pageerror', e => { errors.push(e.message); console.error(e); });
  page.on('console', m => {
    if (m.type()==='error') errors.push(m.text());
    if (['error','warning'].includes(m.type())) console.log(m.type(),m.text().slice(0,260));
  });
  page.on('response', r => { if(r.status()>=400) errors.push(r.url()+' '+r.status()); });
  try {
    await page.route('https://fonts.googleapis.com/**', route => route.fulfill({ contentType:'text/css',body:'' }));
    await page.addInitScript(() => {
      Object.defineProperty(navigator,'connection',{ value:{ saveData:true } });
      localStorage.setItem('lantern.detail','Low');
    });
    await page.goto(origin);
    await wait('#goBtn:enabled');
    await page.fill('#homeName','Rowan');
    await click('#goBtn:enabled');
    await page.waitForFunction(() => !!window.Hub?.api.st);
    code=await page.evaluate(() => Hub.api.st.code);
    await joinSeat('Asha',1);

    function plan(g, state=g.players[0], bank=g.bank, draws=[]) {
      const target=g.market[0].find(c => R.canBuy(state,c) && R.payment(state,c)[5]===0);
      if (target) return {target,draws};
      if (draws.length>=3) return null;
      let best;
      for (const choice of R.takes(bank)) {
        const chips=state.chips.slice(), next=bank.slice();
        for (const i of choice) { chips[i]++; next[i]--; }
        const path=plan(g,{...state,chips},next,[...draws,choice]);
        if (path && (!best || path.draws.length<best.draws.length)) best=path;
      }
      return best;
    }
    async function view(flat) {
      if (await page.locator('.sj-flat').count() !== Number(flat)) await key('o');
      if (!reduced) await page.waitForTimeout(800);
      await settle();
      assert.equal(await page.locator('.sj-flat').count(),Number(flat));
    }
    async function movement() {
      const card = page.locator('.sj-grid '+button('card')).nth(5);
      const box = await card.boundingBox();
      const x=box.x+box.width/2, y=box.y+box.height/2;
      await page.mouse.move(x,y);
      await page.mouse.down();
      await page.mouse.move(x+64,y+20,{steps:4});
      await page.mouse.up();
      await page.waitForFunction(({sel,x}) => document.querySelectorAll(sel)[5].getBoundingClientRect().x>x+35,
        {sel:'.sj-grid '+button('card'),x:box.x});
      assert.equal(await page.locator('#sj-dialog[open]').count(),0);
      assert.ok((await card.boundingBox()).x>box.x+35,'Board did not follow drag');
      await page.mouse.wheel(0,-210);
      await page.waitForFunction(() => parseInt(document.querySelector('.lb-zoom output').textContent)>100);
      await click('[data-zoom=fit]');
      assert.equal(await locator('.lb-zoom output').textContent(),'100%');
      await page.waitForFunction(({sel,x}) => Math.abs(document.querySelectorAll(sel)[5].getBoundingClientRect().x-x)<2,
        {sel:'.sj-grid '+button('card'),x:box.x});
      assert.ok(Math.abs((await card.boundingBox()).x-box.x)<2);
      await card.focus();
      await key('i');
      await wait('.lb-loupe[open]');
      assert.equal(await locator('.lb-loupe').evaluate(el=>getComputedStyle(el,'::backdrop').backdropFilter),'none');
      await page.waitForTimeout(800);
      await snap('inspect');
      await key('Escape');
      await key('l');
      await wait('.lb-looking');
      await key('Escape');
      await wait('.lb-solid:not(.lb-looking)');
      console.log('PASS drag from card, wheel, fit, optical inspection and look');
    }
    async function play() {
      await view(false);
      await layout(1280,800,'seated');
      await locator(button('player',1)).hover();
      await wait('.sj-preview:not([hidden])');
      await snap('peek');
      await click(button('player',1));
      await wait('#sj-dialog[open] .sj-browse');
      assert.match(await locator('.sj-owner h2').textContent(),/Asha/);
      await key('ArrowRight');
      assert.match(await locator('.sj-owner h2').textContent(),/Rowan/);
      await key('Escape');
      await click('.sj-more summary');
      await click(button('art'));
      await wait('#sj-dialog[open] '+button('edition'));
      await key('Escape');
      await view(true);
      await layout(1280,800,'overhead');
      if (!quick) {
        await layout(390,844,'phone');
        await layout(844,390,'landscape');
        await layout(1920,1080,'wide');
        await layout(1280,800,'returned');
      }
      if (variant==='room') await movement();
      await locator(button('chip',0)).tap();
      await key('2'); await key('3');
      assert.equal(await page.locator('.sj-pocket button').count(),3);
      await click(button('drop',1));
      assert.ok(await locator(button('take')).isDisabled());
      await key('4');
      await wait(button('take')+':enabled');
      await snap('selected');
      // For a rare all-expensive level I deal, start with a pair to
      // retain enough headroom for one spare gold and two further takes.
      const opener=await st(), optimal=plan(opener);
      if (optimal.draws[0].join()!=='0,2,3') {
        await key('Escape');
        for (const i of optimal.draws[0]) await key(String(i+1));
      }
      await click(button('take'));
      await guestTurn({action:'reserve',level:2});
      const player=(await st()).players[1];
      assert.equal(player.hand[0].id,undefined);
      await key(']');
      await wait('.sj-held .sj-hidden');
      assert.equal(await page.locator('.sj-held '+button('card')).count(),0);
      await snap('private');
      await key('Escape');
      await click(button('deck',0));
      await click(button('reserve'));
      await guestTurn({action:'reserve',level:1});
      const g=await st();
      const payment=plan(g);
      assert.ok(payment && payment.draws.length<=2,'No affordable level I card within 2 draws');
      for (const choice of payment.draws) {
        const guest=(await st()).players[1];
        for (const i of choice) await key(String(i+1));
        await click(button('take'));
        const missing=payment.target.cost;
        const next=R.takes((await st()).bank).sort((a,b) =>
          a.reduce((n,i)=>n+missing[i],0)-b.reduce((n,i)=>n+missing[i],0))[0];
        await guestTurn(guest.hand.length<3?{action:'reserve',level:1}:{action:'take',colors:next});
      }
      await settle();
      await click('.sj-grid '+button('card',payment.target.id));
      await wait(button('gold')+':enabled');
      const before=await locator('.sj-tender').textContent();
      await click(button('gold')+':enabled');
      assert.ok(await locator(button('gem')+':enabled').count());
      await snap('substitution');
      await click(button('gem')+':enabled');
      assert.equal(await locator('.sj-tender').textContent(),before);
      await click(button('gold')+':enabled');
      await click(button('buy'));
      await page.waitForFunction(() => Hub.api.st.game.players[0].bought.length===1);
      assert.equal((await st()).players[0].chips[5],0);
      console.log('PASS',variant,'tray, private reservation, collection, gold undo and purchase');
    }
    const modes=[];
    if (classic) modes.push(['splendor','classic']);
    if (room) modes.push(['splendor3d','room']);
    for (const [id,name] of modes) {
      variant=name;
      await select(id);
      await start();
      await play();
      await end();
    }
    if (!quick) {
      await joinSeat('Violet',2);
      await joinSeat('Quill',3);
      for (const [id,name] of modes.reverse()) {
        variant=name+'-expanded';
        await select(id);
        if (!await page.locator('.bayOptions[open]').count()) await click('.bayOptions summary');
        for (const mod of ['orient','posts','cities','forts']) {
          if (await locator(button('mod',mod)).getAttribute('aria-checked')!=='true') {
            await click(button('mod',mod));
            await wait(button('mod',mod)+'[aria-checked=true]');
          }
        }
        await start();
        assert.equal((await st()).players.length,4);
        await view(true);
        await layout(1280,800,'overhead');
        await layout(390,844,'phone');
        await layout(844,390,'landscape');
        await layout(1280,800,'return');
        await end();
      }
      console.log('PASS 4 seats, all modules');
    }
    assert.deepEqual(errors,[]);
  } catch (e) {
    await snap('failure').catch(()=>{});
    throw e;
  } finally {
    guests.forEach(peer=>peer.close());
    await browser.close();
  }
}
check().catch(e=>{console.error(e);process.exitCode=1;}).finally(()=>io.close(()=>process.exit(process.exitCode||0)));
