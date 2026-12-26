'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { pathToFileURL } = require('node:url');
const path = require('node:path');

test('Space belongs to the current module and releases on exit', async t => {
  const games = ['signal-salvage','starlight-signal'];
  const enabled = process.env.GAME_MODULES?.split(',');
  if (enabled && !games.every(game => enabled.includes(game))) {
    return t.skip('Requires both presentations');
  }
  const { openSession } = await import('../public/game-session.mjs');
  const doc = new EventTarget();
  doc.body = doc;
  doc.querySelectorAll = () => [];
  const previous = global.document;
  global.document = doc;
  t.after(() => { if (previous === undefined) delete global.document; else global.document = previous; });
  const state = { you: 'me', game: null };
  const actions = [];
  const api = { st: state, record: action => actions.push(action) };
  const press = (key, props = {}) => {
    const e = Object.assign(new Event('keydown', {cancelable:true}), {key}, props);
    doc.dispatchEvent(e);
    return e.defaultPrevented;
  };
  async function enter(folder, id, bindings) {
    // Supply only the action callbacks. Load the real game bindings through the real session.
    const url = pathToFileURL(path.resolve(__dirname, '../games',folder,'public/controls.mjs')).href;
    const source = `import { bindControls } from '${url}';
      export default function create(room) {
        bindControls(room, ${bindings});
        return { render(){} };
      }`;
    const client = 'data:text/javascript,' + encodeURIComponent(source);
    let ready;
    const loaded = new Promise(resolve => { ready = resolve; });
    const session = openSession({id,client,styles:[]},api,{},ready);
    await loaded;
    assert.ok(session.client);
    return session;
  }
  const salvage = await enter(games[0], 'ss', 'move => room.record(move.a)');
  assert.equal(press(' '),false);
  state.game = {id:'ss',turn:{pid:'me',canScan:true,canCollect:true}};
  press(' '); press('s',{repeat:true}); press('Enter');
  state.game.turn.pid = 'other';
  assert.equal(press(' '),false);
  state.game.turn.pid = 'me';
  salvage.close();
  assert.equal(press(' '),false);
  assert.equal(salvage.handlers.size,0);
  state.game = {id:'sl'};
  const stars = await enter(games[1], 'sl', "{ringBell:()=>room.record('ring'),flipCard:()=>room.record('flip')}");
  press(' '); press('F'); press(' ',{repeat:true}); press('f',{ctrlKey:true});
  doc.isContentEditable = true;
  assert.equal(press(' '),false);
  doc.isContentEditable = false;
  stars.handlers.get('sl-ring')();
  assert.equal(stars.handlers.has('ss-scan'),false);
  stars.close();
  assert.equal(press(' '),false);
  assert.deepEqual(actions,['scan','collect','ring','flip','ring']);
});
