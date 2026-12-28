'use strict';

// Optional local browser check. Uses temporary rooms and browser storage only.
const { chromium } = require('playwright');
const assert = require('node:assert/strict');
const { once } = require('node:events');
const { server, io, registry } = require('../server');

async function run() {
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  const origin = 'http://127.0.0.1:' + server.address().port;
  const browser = await chromium.launch({
    executablePath: process.env.CHROMIUM_PATH || undefined,
    args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--enable-webgl', '--disable-dev-shm-usage','--num-raster-threads=2']
  });
  const page = await browser.newPage({ viewport: { width: 1130, height: 760 } });
  const errors = [], requested = [];
  await page.addInitScript(() => Object.defineProperty(navigator, 'connection', { value: { saveData: true } }));
  await page.route('https://fonts.googleapis.com/**', route => route.fulfill({ contentType: 'text/css', body: '' }));
  page.setDefaultTimeout(45000);
  page.on('pageerror', e => { errors.push(e.message); console.error(e); });
  page.on('console', msg => { if (msg.type() === 'error') console.error(msg.text()); });
  page.on('request', r => requested.push(r.url()));
  const games = registry.catalog.games;
  const click = async selector => page.locator(selector).first().click();
  const pick = async id => { await click('.shelfButton'); await click('[data-act=select][data-k="' + id + '"]'); };
  const emit = async (event, data) => {
    const r = await page.evaluate(([name, payload]) => Hub.api.emit(name, payload), [event, data]);
    assert.ok(r.ok, JSON.stringify(r));
  };
  try {
    await page.goto(origin);
    await page.waitForSelector('#goBtn:enabled');
    const {shelfEntries}=await import('../public/foyer/library.mjs');
    assert.equal(await page.locator('.gcard').count(), shelfEntries(games).length);
    assert.equal(requested.filter(url => url.includes('/games/')).length, 0);
    await page.fill('#homeName', 'Module test');
    assert.equal(await page.locator('#nameForm [name=avatar]').count(),require('../public/foyer/cast').ids.length);
    await click('#nameForm label:has(input[value=luma])');
    await click('#goBtn');
    await page.waitForFunction(() => !!Hub.api.st);
    const code = await page.evaluate(() => Hub.api.st.code);
    assert.equal(await page.evaluate(() => Hub.api.st.players[0].avatar), 'luma');
    await click('[data-act=invite]');
    await page.waitForFunction(() => document.querySelector('#invite img')?.naturalWidth > 0);
    await click('#invite [data-act=close-panel]');
    await click('[data-act=edit-me]');
    await click('#profileDlg label:has(input[value=miso])');
    await click('#profileDlg button[type=submit]');
    await page.waitForFunction(() => Hub.api.st.players[0].avatar === 'miso');
    const friend = await browser.newPage({ viewport: { width: 390, height: 844 } });
    await friend.route('https://fonts.googleapis.com/**', route => route.fulfill({ contentType: 'text/css', body: '' }));
    await friend.route('**/foyer/gallery.mjs', route => route.abort());
    await friend.goto(origin + '/' + code);
    await friend.waitForSelector('#goBtn:enabled');
    await friend.fill('#homeName','Guest');
    await friend.locator('#nameForm label:has(input[value=ember])').click();
    await friend.click('#goBtn');
    await friend.waitForFunction(() => window.Hub?.api.st?.players.length === 2);
    await page.waitForFunction(() => Hub.api.st.players[1]?.avatar === 'ember');
    await friend.reload();
    await friend.waitForFunction(() => window.Hub?.api.st?.players[1]?.avatar === 'ember');
    await friend.click('[data-act=leave]');
    await page.waitForFunction(() => Hub.api.st.players.length === 1);
    await friend.close();
    console.log('PASS invite, character choice, fallback, rejoin and leave');
    await emit('addBot');
    await emit('addBot');
    await page.waitForFunction(() => Hub.api.st.players.length === 3);
    for (const game of games.filter(g => g.client)) {
      const count = Math.max(3,registry.engines[game.engine].minPlayers);
      for(let n=3;n<count;n++) await emit('addBot');
      await page.waitForFunction(n=>Hub.api.st.players.length===n,count);
      await emit('select', { game: game.id });
      await page.waitForFunction(id => Hub.api.st.selected === id, game.id);
      await page.waitForSelector('[data-act=start]:enabled');
      assert.deepEqual(await page.locator('link[data-game-style]').evaluateAll(links =>
        links.map(link => link.getAttribute('href'))), game.styles);
      await click('[data-act=start]');
      await page.waitForFunction(id => Hub.api.st.game?.id === id &&
        document.title !== 'Lantern Table' && !!document.querySelector('#main > section:not([role=status])'), game.engine);
      assert.ok((await page.locator('#main').innerText()).trim());
      await emit('toRoom');
      await page.waitForFunction(() => !Hub.api.st.game);
      assert.equal(await page.locator('[data-game-overlay]').count(), 0);
      for (const pid of await page.evaluate(()=>Hub.api.st.players.filter(p=>p.bot).slice(2).map(p=>p.pid))) await emit('kick',{pid});
      await page.waitForFunction(()=>Hub.api.st.players.length===3);
      console.log('PASS', game.name);
    }
    for (const game of games.filter(g => !g.client)) {
      await emit('select', { game: game.id });
      await page.waitForFunction(id => Hub.api.st.selected === id, game.id);
      await click('[data-act=start]');
      await page.waitForURL(origin + registry.choices.get(game.id).base + '/' + code);
      await page.locator('a[href="/' + code + '"]').first().click();
      await page.waitForFunction(() => window.Hub?.api.st?.external);
      await emit('toRoom');
      await page.waitForFunction(() => !Hub.api.st.external);
      console.log('PASS', game.name, 'and return');
    }
    const [broken, good] = games.filter(g => g.client && !registry.choices.get(g.id).preferred);
    if (broken && good) {
      // After a page navigation no imported game is cached in this document.
      await page.reload();
      await page.waitForFunction(() => !!window.Hub?.api.st && !Hub.api.st.game);
      await page.route(origin + broken.client, route => route.fulfill({
        contentType: 'text/javascript', body: 'throw new Error("intentional failed module")'
      }));
      await pick(broken.id);
      await page.waitForSelector('.settings [role=alert]');
      await pick(good.id);
      await page.waitForSelector('[data-act=start]:enabled');
      await click('[data-act=start]');
      await page.waitForFunction(id => Hub.api.st.game?.id === id, good.engine);
      console.log('PASS recovery from intentionally failed client import');
    }
    assert.deepEqual(errors, []);
  } catch (err) {
    console.error((await page.locator('body').innerText()).slice(-650));
    throw err;
  } finally {
    await browser.close();
  }
}

run().catch(err => { console.error(err); process.exitCode = 1; }).finally(() => io.close());
