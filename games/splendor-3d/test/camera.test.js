'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const near = (a, b) => assert.ok(Math.abs(a - b) < 1e-7, a + ' != ' + b);

// Project the flat playing surface independently using the renderer's axes.
function project(cam, p) {
  const x = p.x - cam.eye[0], y = (p.y || 0) - cam.eye[1], z = p.z - cam.eye[2];
  const s = Math.sin(cam.pitch), c = Math.cos(cam.pitch);
  const scale = cam.fov * cam.h / 2 / (s * y - c * z);
  return { x: cam.w / 2 + scale * x, y: cam.h / 2 - scale * (c * y + s * z) };
}
test('The seated camera clears the tallest guest while keeping the bank in reach', async () => {
  const { tableCamera, home } = await import('../public/controls.mjs');
  for (const [w,h] of [[844,390],[1130,760],[1280,800],[1440,900],[2560,1080]]) {
    const cam=tableCamera(w,h,0,home());
    const crown=project(cam,{x:0,y:50,z:-111});
    const bank=project(cam,{x:0,y:2,z:36});
    assert.ok(crown.y>0 && bank.y<h-55,`Seated view at ${w} × ${h}`);
  }
});
test('True overhead contains the market and the chip stacks on phones and large desktops', async () => {
  const { tableCamera, home } = await import('../public/controls.mjs');
  for (const [w,h] of [[320,568], [390,844], [844,390], [1024,768], [1440,900], [2560,1080]]) {
    const view = tableCamera(w, h, 1, home());
    near(view.pitch, -Math.PI / 2);
    for (const x of [-39,39]) for (const z of [-48,35]) {
      const point = project(view, { x, y: 7.6, z });
      assert.ok(point.x > 0 && point.x < w, 'Width ' + w);
      assert.ok(point.y > 45 && point.y < h - 58, 'Height ' + h);
    }
    const cell = project(view, { x: 10, z: 0 }).x - project(view, { x: 0, z: 0 }).x;
    if (w >= 1024) assert.ok(cell > 48);
  }
});
test('The portrait hand stays between the court header and bottom controls in either camera', async () => {
  const {tableCamera,home}=await import('../public/controls.mjs');
  for(const [w,h] of [[320,568],[375,667],[390,844],[768,1024],[900,920],[1024,860]]){
    for(const t of [0,1]){
      const cam=tableCamera(w,h,t,home());
      const far=project(cam,{x:0,z:-49,y:1.2});
      const near=project(cam,{x:18,z:52.5,y:.6});
      const small=w<=860||h<=610;
      assert.ok(far.y>(small?91:h*.16+40),'Court below player names at '+w+' × '+h);
      assert.ok(near.x<w&&near.y<h-(small?184:195),'Reservations above controls at '+w+' × '+h);
    }
  }
});
test('Pinch, pan and hard zoom limits retain the point beneath the pointer in either camera', async () => {
  const { tableCamera, tablePoint, home, navigate } = await import('../public/controls.mjs');
  for (const [w, h] of [[390,844], [1440,900], [2560,1080]]) for (const t of [0, .38, 1]) {
    for (const factor of [.001, .92, 1.3, 40]) {
      const offset = home(), from = { x: .54*w, y: .49*h }, to = { x: .48*w, y: .52*h };
      const target = tablePoint(tableCamera(w,h,t,offset), from);
      const next = navigate(w,h,t,offset,from,to,factor);
      const result = project(tableCamera(w,h,t,next), target);
      near(result.x, to.x);
      near(result.y, to.y);
      near(next.zoom, Math.min(3.75, Math.max(.69, factor)));
    }
  }
});
test('A pinch can never become a click on the held development', async () => {
  const { bindManipulation } = await import('../public/controls.mjs');
  const events = {}, captured = new Set(), motion = [];
  const area = {
    classList: { add() {}, remove() {} }, hasPointerCapture: id => captured.has(id),
    addEventListener: (event, fn) => { events[event] = fn; }, setPointerCapture: id => captured.add(id),
    getBoundingClientRect: () => ({ left: 4, top: 20 })
  };
  bindManipulation(area, { available: () => true, shift: (a, b, amount) => motion.push([a, b, amount]) });
  const p = (pointerId, clientX) => ({
    pointerId, pointerType: 'touch', clientX, clientY: 200, button: 0, preventDefault() {},
    target: { closest: () => null }
  });
  events.pointerdown(p(1,110));
  events.pointermove(p(1,112));
  assert.equal(captured.size, 0);
  events.pointerdown(p(2,212));
  assert.deepEqual([...captured], [1,2]);
  events.pointermove(p(2,262));
  events.pointercancel(p(2,262));
  events.pointermove(p(1,92));
  events.pointerup(p(1,92));
  events.pointermove(p(1,500));
  assert.equal(motion.length, 2);
  near(motion[0][2], 1.5);
  near(motion[1][2], 1);
  near(motion[1][1].x, 88);
});
