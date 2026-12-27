// One transparent WebGL layer for all seven miniatures. The buttons and card
// own layout, focus and hit testing, so a camera change cannot move a target.
import * as T from 'three/webgpu';
import { color, mix, mx_noise_float, positionLocal } from 'three/tsl';
import { buildFigure } from './figures.mjs';

const slope = 19 * Math.PI / 180;
const angleOf = view => view === 'top' ? 0 : slope;
const ease = t => 1 - (1 - t) ** 3;
const smooth = t => (1 - Math.cos(Math.PI * t)) / 2;

// A soft contact in addition to the key shadow keeps even the thinnest
// miniature grounded. Alpha is zero at the edge of the texture.
function contactMap() {
  const n = 64, rgba = new Uint8Array(n * n * 4);
  for (let i = 0; i < n * n; i++) {
    const r = Math.hypot((i % n + .5) / n - .5, (Math.floor(i / n) + .5) / n - .5);
    rgba.set([255, 255, 255, Math.round(183 * (1 - smooth(Math.min(1, r * 2.1))))], i * 4);
  }
  const map = new T.DataTexture(rgba, n, n);
  map.magFilter = map.minFilter = T.LinearFilter;
  map.needsUpdate = true;
  return map;
}

export async function createTable(root, items, options) {
  const canvas = document.createElement('canvas');
  canvas.setAttribute('aria-hidden', 'true');
  canvas.className = 'fe-models';
  const context = canvas.getContext('webgl2', { antialias: true, alpha: true, powerPreference: 'low-power' });
  if (!context) throw Error('WebGL 2 unavailable');
  const renderer = new T.WebGPURenderer({ canvas, forceWebGL: true, alpha: true, antialias: true });
  const scene = new T.Scene(), camera = new T.OrthographicCamera(-1, 1, 1, -1, 1, 4200);
  const assets = new Set(), controller = new AbortController();
  const own = x => { assets.add(x); return x; };
  const buttons = [...root.querySelectorAll('.fe-item')];
  const ports = buttons.map(b => b.querySelector('.fe-piece'));
  const card = root.querySelector('.fe-cardwrap');
  const events = { signal: controller.signal };
  const pieces = [], clues = [];
  let observer, ready = false, destroyed = false, next = null, width = 0, height = 0;
  let angle = angleOf(options.view), viewTween, hover = -1, focus = -1;
  let reduced = options.reduced, key;
  function dispose() {
    if (destroyed) return;
    destroyed = true;
    controller.abort();
    observer?.disconnect();
    if (next !== null) cancelAnimationFrame(next);
    canvas.remove();
    root.classList.remove('fe-live3d');
    scene.clear();
    for (const asset of assets) asset.dispose();
    assets.clear();
    key?.shadow.dispose();
    renderer.dispose();
    context.getExtension('WEBGL_lose_context')?.loseContext();
  }
  function fail(error) {
    if (destroyed) return;
    dispose();
    options.fallback(error);
  }

  function mesh(geometry, material, parent = scene) {
    const result = new T.Mesh(geometry, material);
    parent.add(result);
    return result;
  }
  function setup() {
    const figures = items.map(item => {
      const model = buildFigure(T, item);
      if (!model) throw Error('This custom set uses illustrated pieces.');
      return own(model);
    });
    // Preserve the assigned hue on every model, including the shaded side.
    const paints = items.map(item => own(new T.MeshStandardMaterial({
      color: item.color, vertexColors: true, metalness: .055, roughness: .315
    })));
    const cup = own(new T.LatheGeometry([
      [0, -.124], [.874, -.124], [.944, -.087], [.983, -.038], [1, .02],
      [.99, .061], [.96, .091], [.91, .091], [.884, .061], [.864, .012], [0, .012]
    ].map(p => new T.Vector2(...p)), 64).rotateX(Math.PI / 2));
    const border = own(new T.MeshStandardMaterial({ color: 0x946245, metalness: .48, roughness: .36 }));
    const velvet = own(new T.MeshStandardNodeMaterial());
    const nap = mx_noise_float(positionLocal.mul(58)).mul(.255).add(.49);
    velvet.colorNode = mix(color(0x182135), color(0x405777), nap);
    velvet.roughnessNode = nap.mul(.08).add(.81);
    const liner = own(new T.CircleGeometry(.881, 64));
    const inlay = own(new T.TorusGeometry(.937, .024, 8, 64));
    const plane = own(new T.PlaneGeometry(1, 1));
    const shadow = own(new T.MeshBasicMaterial({
      map: own(contactMap()), color: 0x050611, transparent: true, depthWrite: false
    }));
    scene.add(new T.HemisphereLight(0xfff9ef, 0xd7e1fe, 1.53));
    key = new T.DirectionalLight(0xfff3df, 2.19);
    key.position.set(-740, 990, 1690);
    key.castShadow = true;
    key.shadow.mapSize.set(1024, 1024);
    key.shadow.normalBias = .7;
    key.shadow.bias = -.00019;
    const rim = new T.DirectionalLight(0xb6dbff, 1.82);
    rim.position.set(2, .6, .33);
    scene.add(key, rim);
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = T.PCFSoftShadowMap;
    for (let i = 0; i < 5; i++) {
      const group = new T.Group();
      scene.add(group);
      mesh(cup, border, group);
      const pad = mesh(liner, velvet, group);
      pad.position.z = .026;
      pad.receiveShadow = true;
      const trim = own(new T.MeshStandardMaterial({ color: 0xeab975, roughness: .28, metalness: .39 }));
      mesh(inlay, trim, group).position.z = .09;
      const under = mesh(plane, shadow, group);
      under.scale.set(2.96, 2.84, 1);
      under.position.set(.066, -.142, -.139);
      const shade = mesh(plane, shadow, group);
      shade.position.set(.043, -.067, .038);
      shade.scale.set(2.28, 2.18, 1);
      const figure = mesh(figures[i], paints[i], group);
      figure.castShadow = figure.receiveShadow = true;
      pieces.push({group, shade, figure, trim, lift: 0, target: 0});
    }
    for (let i = 0; i < 2; i++) {
      const group = new T.Group();
      scene.add(group);
      const shade = mesh(plane, shadow, group);
      shade.scale.set(2.63, 2.38, 1);
      shade.position.set(.126, -.149, -.012);
      const figure = mesh(figures[i], paints[i], group);
      clues.push({group, figure});
    }

    function measure() {
      if (destroyed || !root.isConnected) return;
      const rect = root.getBoundingClientRect();
      if (rect.width < 1 || rect.height < 1) return;
      const w = Math.round(rect.width), h = Math.round(rect.height);
      if (w !== width || h !== height) {
        width = w; height = h;
        renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1, Math.sqrt(1650000 / (w * h))));
        renderer.setSize(w, h, false);
        Object.assign(camera, { left: -w / 2, right: w / 2, bottom: -h / 2, top: h / 2 });
        camera.updateProjectionMatrix();
        const extent = Math.hypot(w, h) * .54 + 75;
        Object.assign(key.shadow.camera, { left: -extent, right: extent, bottom: -extent, top: extent, near: 100, far: 3900 });
        key.shadow.camera.updateProjectionMatrix();
      }
      function anchor(node, info, factor) {
        const b = node.getBoundingClientRect();
        info.x = b.left - rect.left + b.width / 2 - w / 2;
        info.y = h / 2 - (b.top - rect.top + b.height / 2);
        info.size = Math.min(b.width, b.height) * factor;
      }
      pieces.forEach((info, i) => anchor(ports[i], info, .462));
      const slots = card.querySelectorAll('.fe-clue');
      clues.forEach((info, i) => {
        const node = slots[i];
        info.group.visible = !!node;
        if (!node) return;
        info.figure.geometry = figures[Number(node.dataset.shape)];
        info.figure.material = paints[Number(node.dataset.paint)];
        info.figure.rotation.z = -Number(node.dataset.rot) * Math.PI / 180;
        anchor(node, info, .438 * Number(node.dataset.size) / 100);
      });
      invalidate();
    }
    observer = new ResizeObserver(measure);
    [root, card, ...ports].forEach(el => observer.observe(el));
    return measure;
  }

  function invalidate() {
    if (!destroyed && next === null) next = requestAnimationFrame(draw);
  }
  function draw(time) {
    next = null;
    if (destroyed || !root.isConnected || !width || !height) return;
    try {
      if (viewTween) {
        const t = Math.min(1, Math.max(0, (time - viewTween.start) / 280));
        angle = T.MathUtils.lerp(viewTween.from, viewTween.to, smooth(t));
        if (t === 1) viewTween = null;
        else invalidate();
      }
      const sin = Math.sin(angle), cos = Math.cos(angle);
      camera.position.set(0, -sin * 2000, cos * 2000);
      camera.lookAt(0, 0, 0);
      for (const p of pieces) {
        if (p.lift !== p.target) {
          const t = Math.min(1, Math.max(0, (time - p.at) / 147));
          p.lift = T.MathUtils.lerp(p.start, p.target, ease(t));
          if (t < 1) invalidate();
        }
        p.group.position.set(p.x, (p.y - .15 * p.size * sin) / cos, 0);
        p.group.scale.setScalar(p.size);
        p.figure.position.y = -.31 * p.figure.geometry.boundingBox.max.z * sin;
        p.figure.position.z = .049 + p.lift * .206;
        p.figure.rotation.y = p.lift * -.142;
        p.figure.scale.setScalar(.776 + p.lift * .064);
        p.shade.position.y = -.067 - p.lift * .107;
      }
      for (const c of clues) if (c.group.visible) {
        const center = c.figure.geometry.boundingBox.max.z * .47;
        c.group.position.set(c.x, (c.y - c.size * center * sin) / cos, 0);
        c.group.scale.setScalar(c.size);
      }
      renderer.render(scene, camera);
      if (!ready) {
        ready = true;
        root.classList.add('fe-live3d');
      }
    } catch (error) { fail(error); }
  }

  function refresh() {
    if (destroyed) return;
    let changed = false;
    pieces.forEach((p, i) => {
      const states = buttons[i].classList;
      const hot = states.contains('live') && (hover === i || focus === i);
      const won = states.contains('answer'), wrong = states.contains('wrong');
      const tint = won ? 0x94ffd8 : wrong ? 0xff695f : hot ? 0xffe7ad : states.contains('live') ? 0xfbc887 : 0xaf8f62;
      if (tint !== p.tint) {
        p.tint = tint;
        p.trim.color.setHex(tint);
        p.trim.emissive.setHex(tint).multiplyScalar(won || hot || wrong ? .65 : .075);
        changed = true;
      }
      const target = reduced ? 0 : won ? 1 : hot ? .61 : 0;
      if (p.target !== target || (reduced && p.lift)) {
        p.start = p.lift; p.target = target; p.at = performance.now();
        if (reduced) p.lift = 0;
        changed = true;
      }
    });
    if (changed) invalidate();
  }
  try {
    await renderer.init();
    if (options.signal.aborted) { dispose(); return; }
    options.signal.addEventListener('abort', dispose, { once: true });
    renderer.onDeviceLost = () => fail(Error('Graphics context lost.'));
    const measure = setup();
    root.appendChild(canvas);
    buttons.forEach((b, i) => {
      b.addEventListener('pointerenter', e => { if (e.pointerType !== 'touch') { hover = i; refresh(); } }, events);
      b.addEventListener('pointerleave', () => { hover = -1; refresh(); }, events);
      b.addEventListener('focus', () => { focus = i; refresh(); }, events);
      b.addEventListener('blur', () => { focus = -1; refresh(); }, events);
    });
    document.addEventListener('visibilitychange', () => { if (!document.hidden) measure(); }, events);
    document.fonts?.ready.then(measure);
    measure();
    refresh();
    return {
      refresh, measure, dispose,
      setView(view, still) {
        const to = angleOf(view);
        reduced = still;
        if (still || angle === to) { angle = to; viewTween = null; }
        else viewTween = { from: angle, to, start: performance.now() };
        refresh();
        invalidate();
      }
    };
  } catch (error) { dispose(); throw error; }
}
