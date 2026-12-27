'use strict';
// Optional developer check. One browser, one table and no remote services.
// node tools/abraca-3d/check-table.cjs OUTSIDE_REPO [--offline /path/to/Abraca-Spellcraft.html]
// Supply Playwright via NODE_PATH and the headless Chromium binary via CHROMIUM_PATH.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { once } = require('node:events');
const { pathToFileURL } = require('node:url');
const cast = require('../../public/foyer/cast');

async function check() {
  const [out, flag, file, extra] = process.argv.slice(2);
  if (!out || out.startsWith('--') || extra || (flag && (flag !== '--offline' || !file))) {
    throw new Error('Usage: node tools/abraca-3d/check-table.cjs OUTPUT_DIR [--offline FILE.html]');
  }
  const output = path.resolve(out);
  const repo = fs.realpathSync(path.resolve(__dirname, '../..'));
  const relative = path.relative(repo, output);
  assert(path.isAbsolute(relative) || relative.startsWith('..' + path.sep) || relative === '..',
    'Choose a screenshot folder outside the checkout');
  if (file) assert(fs.statSync(file).isFile(), 'Supply an existing standalone build');
  fs.mkdirSync(output, { recursive: true });

  const { chromium } = require('playwright');
  const guests = [], errors = [], models = new Set();
  let io, browser, origin;
  try {
    if (!file) {
      process.env.GAME_MODULES = 'abraca-3d';
      const room = require('../../server');
      io = room.io;
      room.server.listen(0, '127.0.0.1');
      await once(room.server, 'listening');
      origin = 'http://127.0.0.1:' + room.server.address().port;
    }
    browser = await chromium.launch({
      headless: true, executablePath: process.env.CHROMIUM_PATH || undefined,
      args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--enable-webgl',
        '--num-raster-threads=2', '--disable-background-networking']
    });
    const page = await browser.newPage({
      viewport: { width: 1280, height: 760 }, reducedMotion: 'reduce',
      hasTouch: true, offline: !!file, serviceWorkers: 'block'
    });
    page.setDefaultTimeout(45000);
    page.on('pageerror', err => errors.push(err.stack || err.message));
    page.on('console', msg => {
      if (msg.type() === 'error' || /GL_INVALID|^Cottage cast|^3D Error/.test(msg.text())) {
        errors.push(msg.text().slice(0, 240));
      }
    });
    page.on('response', response => {
      if (!response.url().startsWith('http:')) return;
      const name = new URL(response.url()).pathname;
      if (response.status() >= 400) errors.push(response.status() + ' ' + name);
      if (name.startsWith('/bay/') && name.endsWith('.glb')) models.add(path.basename(name, '.glb'));
    });
    await page.route(/^https?:/, route => {
      const url = new URL(route.request().url());
      if (origin && url.origin === origin) return route.continue();
      if (origin && url.hostname === 'fonts.googleapis.com') {
        return route.fulfill({ contentType: 'text/css', body: '' });
      }
      errors.push('Unexpected remote request to ' + url.origin);
      return route.abort();
    });
    await page.addInitScript(() => {
      // Skip the separate animated lobby on shared machines.
      if (navigator.connection) Object.defineProperty(navigator.connection, 'saveData', { value: true });
      if (location.protocol === 'http:') localStorage.setItem('lt.still', 'yes');
    });

    const button = cmd => page.locator('.ab [data-ab="' + cmd + '"]:visible').first();
    const click = cmd => button(cmd).click();
    const escape = () => page.keyboard.press('Escape');
    const read = page.locator('.ab-read');
    const ready = async count => {
      await page.waitForFunction(n => document.querySelectorAll('.ab-still .ab-tag').length === n - 1, count);
      await page.locator('.ab-load').waitFor({ state: 'detached' });
      assert.equal(await page.locator('.ab-flat').count(), 0, '3D table fell back to the flat board');
      await page.waitForFunction(() => {
        const c = document.querySelector('.ab canvas');
        return c && Math.abs(c.width / c.height - innerWidth / innerHeight) < .02;
      });
      assert.deepEqual(errors, []);
    };
    async function snap(name) {
      await page.waitForTimeout(360);
      const overflow = await page.evaluate(() => [...document.querySelectorAll(
        '.ab-layout,.ab-banner,.ab-dock,.ab-choice,.ab-line,.ab-actions,.ab-context'
      )].filter(el => el.scrollWidth > el.clientWidth + 2).map(el => el.className));
      const target = path.join(output, (file ? 'offline-' : 'room-') + name + '.jpg');
      const image = await page.screenshot({ path: target, quality: 88, timeout: 60000 });
      assert.deepEqual(overflow, [], 'Control overflow in ' + name + ': ' + overflow.join(', '));
      console.log(target);
      return image;
    }
    async function join(avatar) {
      const { io: connect } = require('socket.io-client');
      const socket = connect(origin, { transports: ['websocket'], forceNew: true, reconnection: false });
      guests.push(socket);
      const code = await page.evaluate(() => Hub.api.st.code);
      const result = await socket.timeout(12000).emitWithAck('join', {
        code, pid: 'abracaguest' + guests.length, secret: 'abracatestkey' + guests.length,
        name: cast.names[avatar], avatar
      });
      assert.ok(result.ok, result.error || 'Guest could not join');
      await page.waitForFunction(n => Hub.api.st.players.length === n, guests.length + 1);
    }
    async function start(avatars) {
      models.clear();
      await page.click('.waitingBay [data-act="start"]:enabled');
      await ready(avatars.length);
      const actual = await page.evaluate(() => {
        const { players, game, you } = Hub.api.st;
        const portraits = [...document.querySelectorAll('.ab [data-rack]')];
        return {
          hostFirst: game.turn === you,
          ownHand: game.seats.find(s => s.pid === you).hand,
          seated: game.seats.map(s => players.find(p => p.pid === s.pid).avatar),
          images: game.seats.map(s => portraits.find(el => el.dataset.rack === s.pid)
            ?.querySelector('img')?.getAttribute('src'))
        };
      });
      assert(actual.hostFirst);
      assert.deepEqual(actual.ownHand, [0, 0, 0, 0, 0]);
      assert.deepEqual(actual.seated, avatars);
      assert.deepEqual(actual.images, avatars.map(id => '/foyer/' + id + '.webp'));
      for (const id of avatars) assert(models.has(id), 'Missing seated model ' + id);
    }
    async function leave() {
      const canvas = await page.locator('.ab canvas').elementHandle();
      await click('menu'); await click('confirm'); await click('exit');
      await page.waitForFunction(() => !Hub.api.st.game && !!document.querySelector('.waitingBay'));
      assert.equal(await page.locator('.ab,.ab-read,.ab-talk').count(), 0);
      assert.equal(await canvas.evaluate(c => c.isConnected), false);
      await canvas.dispose();
      const released = await page.evaluate(() => window.dispatchEvent(new KeyboardEvent(
        'keydown', { code: 'KeyB', key: 'b', cancelable: true }
      )));
      assert(released, 'The old table is still handling the overhead shortcut');
    }
    async function restart(count) {
      const old = await page.locator('.ab canvas').elementHandle();
      await click('menu'); await click('new:' + count); await click('restart:' + count);
      await ready(count);
      assert.equal(await old.evaluate(c => c.isConnected), false);
      await old.dispose();
    }

    if (file) {
      await page.goto(pathToFileURL(path.resolve(file)).href, { waitUntil: 'domcontentloaded' });
      await ready(3);
      const packed = await page.evaluate(() => LanternCast.ids.filter(id =>
        window.ABRACA_FILES[id + '.glb']?.startsWith('data:model/gltf-binary;base64,')));
      assert.deepEqual(packed, cast.ids);
      await restart(5);
    } else {
      await page.goto(origin);
      await page.waitForSelector('#homeName');
      assert.equal(await page.locator('#nameForm input[name=avatar]').count(), cast.ids.length);
      await page.fill('#homeName', 'Cedar');
      await page.click('#nameForm label:has(input[value=sprig])');
      await page.click('#goBtn:enabled');
      await page.waitForFunction(() => !!window.Hub?.api.st?.code);
      await join('ember');
      await start(['sprig', 'ember']);
      await snap('two-seats'); await leave();
      const profile = await page.evaluate(() => Hub.api.emit('profile', { avatar: 'sable' }));
      assert.ok(profile.ok, profile.error);
      for (const id of ['skiff', 'miso', 'luma']) await join(id);
      await start(['sable', 'ember', 'skiff', 'miso', 'luma']);
    }
    await snap('five-seats');
    await button('seat:1').hover();
    await read.waitFor({ state: 'visible' });
    assert.equal(await read.locator('.ab-row b').count(), 5);
    await click('seat:1'); await click('cast:6');
    assert(await read.evaluate(el => el.classList.contains('ab-pinned')));
    assert.equal(await page.locator('.ab-target[data-ab="seat:1"]').count(), 1);
    await snap('inspect');
    await escape(); await read.waitFor({ state: 'hidden' });
    assert(await button('go:6').isVisible(), 'Closing the rack should preserve the draft');
    await escape();
    assert.equal(await page.locator('.ab-choice[aria-pressed=true]').count(), 0);
    await click('seat:0');
    assert.equal(await read.locator('.ab-back').count(), 5);
    assert.equal(await read.locator('.ab-row b').count(), 0, 'Private hand revealed in the reader');
    await escape();

    await click('top');
    await page.setViewportSize({ width: 390, height: 844 });
    await page.mouse.move(1, 1);
    const before = await snap('phone');
    const box = await page.locator('.ab-safe').boundingBox();
    const cx = box.x + box.width * .47, cy = box.y + box.height * .49;
    const touch = await page.context().newCDPSession(page);
    const send = (type, offsets) => touch.send('Input.dispatchTouchEvent', {
      type, touchPoints: offsets.map((x, id) => ({ x: cx + x, y: cy, id }))
    });
    await send('touchStart', [-42, 42]); await send('touchMove', [-75, 75]);
    await send('touchEnd', []); await touch.detach();
    assert(!before.equals(await snap('pinch')), 'Pinch left the board unchanged');
    assert.equal(await page.locator('.ab-card,.ab-pinned,.ab-choice[aria-pressed=true]').count(), 0);
    await button('fit').tap(); await button('seat:1').tap();
    await page.locator('.ab-read.ab-pinned').waitFor();
    await button('unpin').tap(); await button('cast:7').tap();
    assert(await button('go:7').isVisible());
    await snap('phone-choice'); await escape();
    await page.setViewportSize({ width: 844, height: 390 });
    await snap('landscape');
    if (file) {
      await restart(2); await snap('two-seats');
    } else {
      assert.equal(await page.evaluate(() => Hub.api.st.game.rev), 0, 'Inspection or navigation sent a move');
      await page.keyboard.press('8'); await page.keyboard.press('Enter');
      await page.waitForFunction(() => Hub.api.st.game.rev > 0);
      assert.deepEqual(await page.evaluate(() => {
        const { rev, history } = Hub.api.st.game;
        return [rev, history.length, history.at(-1).n];
      }), [1, 1, 8]);
      await leave();
    }
    assert.deepEqual(errors, []);
    console.log('Passed Abraca seating, character, inspection, spell, touch and teardown checks.');
  } finally {
    for (const guest of guests) guest.close();
    if (browser) await browser.close();
    if (io) await new Promise(done => io.close(done));
  }
}
check().catch(error => { console.error(error); process.exitCode = 1; });
