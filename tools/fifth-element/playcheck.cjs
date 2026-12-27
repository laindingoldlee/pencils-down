'use strict';

// Run with local Playwright and optionally CHROMIUM_PATH. No network game
// activity leaves loopback. Use --all to inspect every miniature set.
process.env.GAME_MODULES = 'fifth-element';
const { chromium } = require('playwright');
const assert = require('node:assert/strict');
const { once } = require('node:events');
const { join } = require('node:path');
const { io: connect } = require('socket.io-client');
const { server, io } = require('../../server');
const { THEMES } = require('../../games/fifth-element/engine');
const out = join(__dirname, 'checks');
const all = process.argv.includes('--all');
const desktop = process.argv.includes('--desktop');
const drill = process.argv.includes('--round');
const crowded = process.argv.includes('--crowded');
const answer = shown => shown.find(s => s.item === s.color)?.item ??
  [0, 1, 2, 3, 4].find(i => !shown.some(s => s.item === i || s.color === i));

async function run() {
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  const origin = 'http://127.0.0.1:' + server.address().port;
  const browser = await chromium.launch({
    executablePath: process.env.CHROMIUM_PATH || undefined,
    args: ['--num-raster-threads=2', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--enable-webgl']
  });
  const page = await browser.newPage({viewport:{width:1280, height:800}, reducedMotion: desktop ? 'no-preference' : 'reduce', hasTouch:!desktop});
  let guest;
  const extraSeats = [];
  const errors = [];
  const snap = name => page.screenshot({path:join(out, name + '.png'),timeout:60000});
  const click = selector => page.locator(selector).first().click();
  const pressed = (key, state) => page.waitForSelector('[data-act=fe-view][data-k="' + key + '"][aria-pressed=' + state + ']');
  const settle = () => page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(() => resolve()))));
  const layout = async (w, h) => {
    await page.setViewportSize({width:w, height:h});
    await page.waitForTimeout(200);
    await settle();
    const data = await page.evaluate(() => {
      const box = el => {
        const {x, y, width, height} = el.getBoundingClientRect();
        return [x, y, width, height].map(Math.round);
      };
      const items = [...document.querySelectorAll('.fe-item')];
      return {
        bounds:box(document.querySelector('.fe-play')),
        deck:box(document.querySelector('.fe-cardwrap')),
        face:box(document.querySelector('.fe-cardwrap .fe-card')),
        message:box(document.querySelector('.fe-msg')),
        models:[...document.querySelectorAll('.fe-piece')].map(box),
        items:items.map(box),
        hit:items.every(el => {
          const {x,y,width,height} = el.getBoundingClientRect();
          return document.elementFromPoint(x + width/2, y + height/2)?.closest('.fe-item') === el;
        })
      };
    });
    console.log(w, h, JSON.stringify(data));
    await snap('layout-' + w + 'x' + h);
    assert.equal(data.items.length,5);
    assert.equal(data.hit,true);
    assert.deepEqual(data.face,data.deck);
    assert.ok(data.deck[1]+data.deck[3] <= data.message[1]+1,'message covers clue');
    for (const [x,y,width,height] of data.items) {
      assert.ok(width >= 44 && height >= 44);
      assert.ok(x >= 0 && y >= 0 && x + width <= w+1 && y+height <= h+1);
    }
    return data;
  };
  page.setDefaultTimeout(35000);
  page.on('pageerror', e => { console.error(e); errors.push(e.message); });
  page.on('console', msg => {
    if (['error','warning'].includes(msg.type())) {
      console.log(msg.type(),msg.text().slice(0,350));
      if (msg.type()==='error') errors.push(msg.text());
    }
  });
  page.on('response', r => { if (r.status() >= 400) errors.push(r.url() + ' ' + r.status()); });
  try {
    await page.route('https://fonts.googleapis.com/**', route => route.fulfill({ contentType:'text/css', body:'' }));
    // Avoid a second 3D renderer in the lobby during isolated table checks.
    await page.addInitScript(() => Object.defineProperty(navigator, 'connection', { value: {saveData:true} }));
    await page.goto(origin);
    await page.waitForSelector('#goBtn:enabled');
    await page.fill('#homeName','Rowan');
    await click('#goBtn');
    await page.waitForFunction(() => !!window.Hub?.api.st);
    await click('.bayOptions summary');
    await page.waitForSelector('[data-act=fe-practice]');
    await snap('settings');
    const sets = all ? THEMES : [THEMES[0]];
    for (const t of sets) {
      await click('[data-act=fe-theme][data-k="' + t.id + '"]');
      await page.waitForFunction(id => Hub.api.st.settings.fifth.theme === id, t.id);
      await click('[data-act=fe-practice]');
      await page.waitForSelector('#fePractice .fe-live3d');
      await page.waitForSelector('#fePractice .fe-item.live');
      await page.waitForSelector('#fePractice .fe-clock:not([hidden])');
      await settle();
      await snap('practice-' + t.id);
      if (t.id === 'magic') {
        if (desktop) {
          await page.hover('.fe-item[data-k="2"]');
          await page.waitForTimeout(200);
          await snap('desktop-hover');
        }
        const before = await layout(1280,800);
        await page.keyboard.press('v');
        await pressed('top',true);
        await settle();
        await snap('top');
        const after = await page.locator('.fe-item').evaluateAll(list => list.map(el => {
          const {x, y, width, height} = el.getBoundingClientRect();
          return [x, y, width, height].map(Math.round);
        }));
        assert.deepEqual(before.items,after);
        await click('[data-act=fe-labels]');
        await layout(390,844);
        await layout(320,568);
        await layout(844,390);
        await layout(1024,600);
        await layout(1920,1080);
        await layout(1280,800);
        await page.mouse.move(10,10);
        await click('[data-act=fe-view][data-k=flat]');
        assert.equal(await page.locator('.fe-models').count(),0);
        await snap('flat');
        await click('[data-act=fe-view][data-k=angle]');
        await page.waitForSelector('.fe-live3d');
        await click('[data-act=fe-labels]');
      }
      const shown = await page.locator('.fe-clue').evaluateAll(els => els.map(el => ({item:+el.dataset.shape,color:+el.dataset.paint})));
      const pick = answer(shown);
      await page.keyboard.press(String((pick+1)%5+1));
      await page.waitForSelector('.fe-item.wrong');
      assert.equal(await page.locator('.fe-item.answer').getAttribute('data-k'),String(pick));
      if (t.id === 'magic') await snap('wrong');
      await page.keyboard.press('Escape');
      await page.waitForSelector('#fePractice',{state:'detached'});
      assert.equal(await page.locator('.fe-models').count(),0);
      console.log('PASS',t.id);
    }
    if (drill) {
      await click('[data-act=fe-theme][data-k=space]');
      await page.waitForFunction(() => Hub.api.st.settings.fifth.theme === 'space');
      await click('[data-act=fe-practice]');
      await page.waitForSelector('#fePractice .fe-live3d');
      await click('[data-act=fe-labels]');
      await page.setViewportSize({width:390, height:844});
      for (let i = 1; i <= 20; i++) {
        await page.waitForSelector('.fe-item.live');
        assert.equal(await page.locator('#prCount').innerText(), 'Card ' + i + ' of 20');
        if (i === 1) await snap('drill-phone');
        const clue = await page.locator('.fe-clue').evaluateAll(nodes =>
          nodes.map(el => ({ item:+el.dataset.shape, color:+el.dataset.paint })));
        const choice = answer(clue);
        if (i % 2 || desktop) await page.keyboard.press(String(choice + 1));
        else await page.tap('.fe-item[data-k="' + choice + '"]');
        await page.waitForSelector('.fe-item.answer[data-k="' + choice + '"]');
      }
      await page.waitForSelector('#prAgain');
      assert.equal(await page.locator('#prResult strong').innerText(), '20 of 20 right');
      assert.equal(await page.locator('.fe-models').count(), 0);
      await snap('summary');
      await page.keyboard.press('Enter');
      await page.waitForSelector('#fePractice .fe-live3d');
      await page.waitForSelector('#fePractice .fe-item.live');
      assert.equal(await page.locator('#prCount').innerText(), 'Card 1 of 20');
      await layout(568,320);
      await click('[data-act=fe-labels]');
      await click('#prClose');
      await page.setViewportSize({width:1280,height:800});
      console.log('PASS full practice and restart');
    }
    await click('[data-act=fe-theme][data-k=magic]');
    await page.waitForFunction(() => Hub.api.st.settings.fifth.theme === 'magic');
    const code = await page.evaluate(() => Hub.api.st.code);
    guest = connect(origin,{transports:['websocket'],reconnection:false});
    const joined = await guest.timeout(3000).emitWithAck('join',{code,pid:'fifthguest',secret:'fifthsafeguest',name:'Asha'});
    assert.ok(joined.ok,JSON.stringify(joined));
    await page.waitForSelector('[data-act=start]:enabled');
    await click('[data-act=start]');
    await page.waitForSelector('#main .fe-live3d');
    await snap('ready');
    await click('.fe-how summary');
    await page.waitForSelector('.fe-how[open] .ddbody');
    await snap('help');
    await page.keyboard.press('Escape');
    assert.equal(await page.locator('.fe-how[open]').count(),0);
    await page.waitForSelector('#main .fe-item.live');
    await page.waitForSelector('#main .fe-clock:not([hidden])');
    await settle();
    await snap('live');
    await page.mouse.move(10,10);
    await layout(320,568);
    await layout(390,844);
    await layout(568,320);
    await layout(844,390);
    await layout(1024,600);
    await layout(1280,800);
    const shown = await page.evaluate(() => Hub.api.st.game.card.shows);
    const choice = answer(shown);
    const correct = '.fe-item[data-k="' + choice + '"]';
    if (desktop) await page.click(correct);
    else await page.tap(correct);
    await page.waitForFunction(() => Hub.api.st.game.result?.winner === Hub.api.st.you);
    assert.match(await page.locator('#main .fe-timing').innerText(),/\d+\.\d{2}s/);
    await settle();
    await snap('won');
    if (crowded) {
      const before = await page.locator('.fe-item').first().boundingBox();
      for (let i = 2; i < 20; i++) {
        const peer = connect(origin, { transports:['websocket'], reconnection:false, forceNew:true });
        extraSeats.push(peer);
        const r = await peer.timeout(3000).emitWithAck('join', {code, pid:'extraseat'+i, secret:'practiceseat'+i, name:'Visitor of the bay '+i});
        assert.ok(r.ok, JSON.stringify(r));
      }
      await page.waitForFunction(() => document.querySelectorAll('#feSeats .seat').length === 20);
      assert.deepEqual(await page.locator('.fe-item').first().boundingBox(), before);
      await snap('crowded');
      console.log('PASS 20 seats and stable targets');
    }
    await page.waitForSelector('#main .fe-item.live');
    if (desktop) {
      await page.evaluate(() => {
        const gl = document.querySelector('.fe-models').getContext('webgl2');
        gl.getExtension('WEBGL_lose_context').loseContext();
      });
      await page.waitForSelector('.fe-models',{state:'detached'});
      await pressed('flat',true);
      await snap('fallback');
      const next = answer(await page.evaluate(() => Hub.api.st.game.card.shows));
      await page.keyboard.press(String(next + 1));
      await page.waitForFunction(() => Hub.api.st.game.result?.winner === Hub.api.st.you);
      console.log('PASS context loss and fallback');
    }
    await click('[data-act=toRoom]');
    await click('[data-act=toRoom]');
    await page.waitForSelector('.waitingBay');
    assert.equal(await page.locator('[data-game-overlay],.fe-models').count(),0);
    console.log('PASS room, guest, live pick and return');
    assert.deepEqual(errors,[]);
  } catch (error) {
    console.error((await page.locator('body').innerText()).slice(-570));
    await snap('failure');
    throw error;
  } finally {
    guest?.close();
    extraSeats.forEach(peer => peer.close());
    await browser.close();
  }
}
run().catch(e => {console.error(e);process.exitCode=1;}).finally(() => io.close(() => process.exit(process.exitCode || 0)));
