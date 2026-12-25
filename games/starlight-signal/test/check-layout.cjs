'use strict';

// Optional browser regression check. Requires Playwright and Chromium, like tools/check-modules.cjs.
const assert = require('node:assert/strict');
const { once } = require('node:events');
const { chromium } = require('playwright');
process.env.GAME_MODULES = 'starlight-signal';
const { server, io } = require('../../../server');

async function seat(browser, url, name) {
  const page = await browser.newPage({ viewport: { width: 1130, height: 760 } });
  page.setDefaultTimeout(12000);
  await page.route('https://fonts.googleapis.com/**', r => r.fulfill({ contentType: 'text/css', body: '' }));
  await page.goto(url);
  await page.waitForSelector('#goBtn:enabled');
  await page.fill('#homeName', name);
  await page.click('#goBtn');
  await page.waitForFunction(() => Hub.api.st?.code);
  return page;
}

function layout(page) {
  return page.evaluate(() => ({
    fitted: document.querySelector('section.sl').classList.contains('fitted'),
    height: document.querySelector('.sl-table').getBoundingClientRect().height,
    bell: document.querySelector('.sl-bell').getBoundingClientRect().top
  }));
}

async function run() {
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  const origin = 'http://127.0.0.1:' + server.address().port;
  const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || undefined });
  let host;
  try {
    host = await seat(browser, origin, 'Alice');
    const code = await host.evaluate(() => Hub.api.st.code);
    const guest = await seat(browser, origin + '/' + code, 'Bob');
    await host.click('[data-k="totals|1"]');
    await host.click('[data-act=start]:enabled');
    for (const page of [host, guest]) await page.waitForSelector('.sl.fitted .sl-totals');

    // The single comet goes straight to the centre. Only a normal card has a delayed reveal.
    for (let i = 0; i < 2; i++) {
      const [turn, hostId] = await host.evaluate(() => [Hub.api.st.game.turn, Hub.api.st.you]);
      const actor = turn === hostId ? host : guest;
      await actor.waitForFunction(() => Hub.api.st.game.turn === Hub.api.st.you &&
        Hub.api.now() >= Hub.api.st.game.readyAt + 50);
      const before = await layout(actor);
      await actor.keyboard.press('f');
      for (const page of [host, guest]) await page.waitForFunction(pid => Hub.api.st.game.turn !== pid, turn);
      if (!await actor.evaluate(() => Hub.api.st.game.seats[Hub.api.st.you].top)) continue;
      await actor.waitForSelector('.sl-seat.me .sl-face .slc:not(.empty)');
      assert.deepEqual(await layout(actor), before, 'Delayed reveal moved the table or bell');
      const gap = await actor.evaluate(() => {
        document.querySelector('.sl-status').innerHTML = 'First line<br>Second line';
        return document.querySelector('.sl-seat.me').getBoundingClientRect().top -
          document.querySelector('.sl-status').getBoundingClientRect().bottom;
      });
      assert.ok(gap >= 0, 'Status overlaps the player seat');
      assert.deepEqual(await layout(actor), before, 'Changing the message moved the bell');
      await actor.evaluate(() => { document.querySelector('.sl-totals').hidden = true; });
      assert.deepEqual(await layout(actor), before, 'Hiding the totals moved the bell');
      console.log('PASS delayed reveal, totals and multi-line status', before);
      return;
    }
    assert.fail('Expected a regular card within two flips');
  } finally {
    if (host) await host.evaluate(() => Hub.api.emit('toRoom')).catch(() => {});
    await browser.close();
  }
}

run().catch(err => { console.error(err); process.exitCode = 1; }).finally(() => io.close());
