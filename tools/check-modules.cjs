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
    args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--enable-webgl', '--disable-dev-shm-usage']
  });
  const page = await browser.newPage({ viewport: { width: 1130, height: 760 } });
  const errors = [], requested = [];
  await page.route('https://fonts.googleapis.com/**', route => route.fulfill({ contentType: 'text/css', body: '' }));
  page.setDefaultTimeout(15000);
  page.on('pageerror', e => { errors.push(e.message); console.error(e); });
  page.on('console', msg => { if (msg.type() === 'error') console.error(msg.text()); });
  page.on('request', r => requested.push(r.url()));
  const games = registry.catalog.games;
  const click = async selector => page.locator(selector).first().click();
  const pick = async id => click('[data-act=select][data-k="' + id + '"]');
  const emit = async (event, data) => {
    const r = await page.evaluate(([name, payload]) => Hub.api.emit(name, payload), [event, data]);
    assert.ok(r.ok, JSON.stringify(r));
  };
  try {
    await page.goto(origin);
    await page.waitForSelector('#goBtn:enabled');
    assert.equal(await page.locator('.gcard').count(), games.length);
    assert.equal(requested.filter(url => url.includes('/games/')).length, 0);
    await page.fill('#homeName', 'Module test');
    await click('#goBtn');
    await page.waitForFunction(() => !!Hub.api.st);
    const code = await page.evaluate(() => Hub.api.st.code);
    await emit('addBot');
    await emit('addBot');
    await page.waitForFunction(() => Hub.api.st.players.length === 3);
    for (const game of games.filter(g => g.client)) {
      await emit('select', { game: game.id });
      await page.waitForFunction(id => Hub.api.st.selected === id, game.id);
      await page.waitForSelector('[data-act=start]:enabled');
      assert.deepEqual(await page.locator('link[data-game-style]').evaluateAll(links =>
        links.map(link => link.getAttribute('href'))), game.styles);
      await click('[data-act=start]');
      await page.waitForFunction(id => Hub.api.st.game?.id === id &&
        document.title !== 'Game Night' && !!document.querySelector('#main > section:not([role=status])'), game.engine);
      assert.ok((await page.locator('#main').innerText()).trim());
      await emit('toRoom');
      await page.waitForFunction(() => !Hub.api.st.game);
      assert.equal(await page.locator('[data-game-overlay]').count(), 0);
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
    if (broken && good && games.some(g => !g.client)) {
      // After a page navigation no imported game is cached in this document.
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
