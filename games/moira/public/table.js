import * as T from './three.module.js';

const url = (file) => new URL(file, import.meta.url).href;
export const colors = ['#ff7867', '#58dabb', '#8cbcff', '#f6c861', '#e099ff', '#fbf2cb'];
const point = (i) => [[-4.62, -2.45, 2.45, 4.62][i % 4], i < 4 ? -1.64 : 1.64];

// Restricted to the tightly packed, untransformed meshes from blender/moira.py.
// Keep the Three runtime and all geometry local to this game.
function readKit(buffer) {
  const header = new DataView(buffer);
  const len = header.getUint32(12, true);
  const json = JSON.parse(new TextDecoder().decode(new Uint8Array(buffer, 20, len)));
  const data = (i) => {
    const a = json.accessors[i],
      b = json.bufferViews[a.bufferView];
    const array = { 5126: Float32Array, 5123: Uint16Array, 5125: Uint32Array }[a.componentType];
    const size = a.type === 'VEC3' ? 3 : 1;
    return new T.BufferAttribute(
      new array(buffer, 28 + len + (b.byteOffset || 0) + (a.byteOffset || 0), size * a.count),
      size
    );
  };
  const mats = json.materials.map(({ name, pbrMetallicRoughness: m }) => {
    const color = new T.Color().fromArray(m.baseColorFactor);
    const mat = new T.MeshStandardMaterial({
      name,
      color,
      side: T.DoubleSide,
      metalness: m.metallicFactor * 0.72,
      roughness: m.roughnessFactor,
    });
    if (['Glow', 'Turquoise'].includes(name)) {
      mat.emissive.copy(color);
      mat.emissiveIntensity = 1.85;
    }
    return mat;
  });
  const kit = {};
  for (const model of json.meshes) {
    const group = (kit[model.name] = new T.Group());
    for (const part of model.primitives) {
      const geometry = new T.BufferGeometry();
      geometry.setAttribute('position', data(part.attributes.POSITION));
      geometry.setAttribute('normal', data(part.attributes.NORMAL));
      geometry.setIndex(data(part.indices));
      const m = new T.Mesh(geometry, mats[part.material]);
      m.castShadow = m.receiveShadow = true;
      group.add(m);
    }
  }
  return kit;
}
function texture(w, h, draw) {
  const el = document.createElement('canvas');
  el.width = w;
  el.height = h;
  draw(el.getContext('2d'), w, h);
  const map = new T.CanvasTexture(el);
  map.colorSpace = T.SRGBColorSpace;
  map.anisotropy = 4;
  return map;
}
function soft(c, w, h) {
  const f = c.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
  f.addColorStop(0, 'white');
  f.addColorStop(0.24, '#ffffff88');
  f.addColorStop(0.55, '#ffffff32');
  f.addColorStop(1, '#ffffff00');
  c.fillStyle = f;
  c.fillRect(0, 0, w, h);
}
// World-space UVs keep the grain continuous across the concentric brass inlay.
function stone(altar) {
  const marble = texture(768, 768, (ctx, w, h) => {
    const data = ctx.createImageData(w, h);
    let seed = 114;
    const rnd = () => ((seed = Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
    const noise = Float32Array.from({ length: 65536 }, rnd);
    function lattice(x, y) {
      const i = Math.floor(x),
        j = Math.floor(y),
        u = x - i,
        v = y - j;
      const a = (i & 255) + ((j & 255) << 8),
        b = ((i + 1) & 255) + ((j & 255) << 8);
      const top = noise[a] * (1 - u) + noise[b] * u;
      const base = noise[(a + 256) & 65535] * (1 - u) + noise[(b + 256) & 65535] * u;
      return top * (1 - v) + base * v;
    }
    for (let y = 0; y < h; y++)
      for (let x = 0; x < w; x++) {
        let f = 0,
          scale = 115;
        for (let i = 0; i < 6; i++) {
          f += lattice(x / scale, y / scale) * scale;
          scale *= 0.48;
        }
        const vein = Math.sin(0.026 * x + 0.017 * y + 0.074 * f);
        const v = 126 + 0.55 * f + 38 * rnd() + 52 * Math.pow(Math.abs(vein), 21);
        const i = 4 * (y * w + x);
        data.data.set([v * 0.96, v, v, 255], i);
      }
    ctx.putImageData(data, 0, 0);
  });
  marble.wrapS = marble.wrapT = T.RepeatWrapping;
  altar.traverse((o) => {
    if (!['Serpentine', 'Slate', 'Jade', 'Inkwell'].includes(o.material?.name)) return;
    const a = o.geometry.attributes.position,
      uv = new Float32Array(a.count * 2);
    for (let i = 0; i < a.count; i++) {
      uv[i * 2] = a.getX(i) / 16 + 0.5;
      uv[2 * i + 1] = a.getZ(i) / 16 + 0.5;
    }
    o.geometry.setAttribute('uv', new T.BufferAttribute(uv, 2));
    o.material.map = marble;
    o.material.color.multiplyScalar(1.35);
  });
}

function illustrated(atlas, i, place) {
  return texture(512, 800, (c, w, h) => {
    const sw = atlas.width / 4,
      sh = atlas.height / 2;
    c.drawImage(atlas, sw * (i % 4) + 3, sh * Math.floor(i / 4) + 3, sw - 6, sh - 6, 0, 0, w, h);
    const fade = c.createLinearGradient(0, 0, 0, h);
    for (const [n, color] of [
      [0, '#10100d99'],
      [0.22, '#1110'],
      [0.5, '#1110'],
      [1, '#09080df9'],
    ])
      fade.addColorStop(n, color);
    c.fillStyle = fade;
    c.fillRect(0, 0, w, h);
    c.strokeStyle = '#f4be72';
    c.lineWidth = 3;
    c.strokeRect(23, 24, 466, 752);
    c.strokeStyle = '#edd6a4ae';
    c.lineWidth = 1;
    c.strokeRect(31, 32, 450, 736);
    for (const sx of [-1, 1])
      for (const sy of [-1, 1]) {
        c.save();
        c.translate(sx === 1 ? 25 : 487, sy === 1 ? 25 : 775);
        c.scale(sx, sy);
        c.strokeStyle = '#ffd59a';
        c.lineWidth = 3;
        c.fillStyle = '#b96d39';
        const curl = new Path2D(
          'M0 92 Q-4 45 21 48 Q50 50 32 67 Q34 54 22 61 Q3 69 17 34 Q62 10 60 37 Q80 8 20 19 Q-12 21 0 0 Q0 -7 9 0 Q14 10 4 11 M19 19 Q35 -7 110 0 Q82 18 67 4 Q35 33 19 19'
        );
        c.fill(curl);
        c.stroke(curl);
        c.restore();
      }
    c.textAlign = 'center';
    c.fillStyle = '#fff2cd';
    c.shadowBlur = 8;
    c.shadowColor = '#1a0907';
    c.font = 'bold 38px Georgia,serif';
    c.fillText(['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII'][i], 256, 85);
    c.font = 'bold 61px "Noto Serif CJK TC","Songti TC","PMingLiU",serif';
    c.fillText(place.name, 256, 697, 428);
    c.font = 'bold 37px serif';
    c.fillStyle = '#ffd28b';
    c.fillText('—  ' + place.sym.split('').join(' ') + '  —', 256, 755);
  });
}
export async function table(host, api, places, onClick) {
  const renderer = new T.WebGLRenderer({ alpha: true, antialias: true, powerPreference: 'low-power' });
  const gl = renderer.getContext(),
    debug = gl.getExtension('WEBGL_debug_renderer_info');
  const low =
    !!debug && /swiftshader|llvmpipe|software/i.test(gl.getParameter(debug.UNMASKED_RENDERER_WEBGL));
  renderer.setPixelRatio(Math.min(devicePixelRatio, low ? 1 : 1.65));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = T.PCFSoftShadowMap;
  renderer.shadowMap.autoUpdate = false;
  const scene = new T.Scene(),
    camera = new T.PerspectiveCamera(30, 1, 0.1, 70);
  const canvas = renderer.domElement;
  canvas.setAttribute('aria-hidden', 'true');
  const loader = new T.ImageLoader();
  let disposed = false,
    ro,
    last = 0,
    moveTime = 0,
    dirty = true,
    mode = 0,
    frame = 0;
  function dispose() {
    if (disposed) return;
    disposed = true;
    ro?.disconnect();
    cancelAnimationFrame(frame);
    const resources = new Set();
    scene.traverse((n) => {
      if (n.material) {
        resources.add(n.geometry);
        resources.add(n.material);
        if (n.material.map) resources.add(n.material.map);
      }
      n.shadow?.dispose();
    });
    resources.forEach((v) => v?.dispose());
    renderer.dispose();
    renderer.forceContextLoss();
    canvas.remove();
  }
  api.signal.addEventListener('abort', dispose, { once: true });
  let buf, art;
  try {
    [buf, art] = await Promise.all([
      fetch(url('./altar.glb'), { signal: api.signal }).then((r) => r.arrayBuffer()),
      loader.loadAsync(url('./art/places.webp')),
    ]);
  } catch (e) {
    dispose();
    throw e;
  }
  if (disposed) return;
  const kit = readKit(buf);
  stone(kit.Altar);
  scene.add(kit.Altar);
  const ambient = new T.HemisphereLight(0xffedde, 0x8498ad, 1.44);
  scene.add(ambient);
  const sun = new T.DirectionalLight(0xffe0b0, 2.15);
  sun.position.set(-5, 10, -6);
  sun.castShadow = true;
  sun.shadow.mapSize.set(low ? 768 : 1536, low ? 768 : 1536);
  Object.assign(sun.shadow.camera, { left: -9, right: 9, top: 9, bottom: -9, near: 1, far: 30 });
  sun.shadow.normalBias = 0.014;
  sun.shadow.bias = -0.0002;
  scene.add(sun);
  const sky = new T.DirectionalLight(0x93dcff, 0.83);
  sky.position.set(3, 4, 5);
  scene.add(sky);
  const haze = texture(128, 128, soft);
  function bloom(x, y, z, r, color, opacity) {
    const s = new T.Sprite(
      new T.SpriteMaterial({
        map: haze,
        blending: T.AdditiveBlending,
        color,
        transparent: true,
        depthWrite: false,
        opacity,
      })
    );
    s.scale.set(r, r, 1);
    s.position.set(x, y, z);
    scene.add(s);
    return s;
  }
  function shadow(parent, x, y, z, w, d, opacity) {
    const plane = new T.Mesh(
      new T.PlaneGeometry(w, d),
      new T.MeshBasicMaterial({ map: haze, transparent: true, depthWrite: false, color: 0x050107, opacity })
    );
    plane.rotation.x = -Math.PI / 2;
    plane.position.set(x, y, z);
    parent.add(plane);
  }
  const lamps = [];
  for (const side of [-1, 1])
    for (const z of [-1, 1]) {
      const l = new T.PointLight(0xff8529, 5, 4);
      l.position.set(6.12 * side, 1.32, 1.61 * z);
      scene.add(l);
      lamps.push(l);
      bloom(l.position.x, 1.46, l.position.z, 3.52, 0xff8b2a, 0.55);
    }
  const gate = new T.PointLight(0x50f6e8, 3, 4);
  gate.position.set(0, 1.3, -0.53);
  scene.add(gate);
  const fire = bloom(0, 1.73, -1.08, 3, 0x36dfff, 0.83);
  shadow(scene, 0, 0.013, 0, 5, 8, 0.96);
  const targets = [],
    tokens = [],
    locs = [];
  const marker = texture(128, 128, (c) => {
    c.fillStyle = '#ffdc8d';
    c.beginPath();
    c.arc(64, 64, 60, 0, Math.PI * 2);
    c.fill();
    c.fillStyle = '#171d19';
    c.beginPath();
    c.arc(64, 64, 53, 0, Math.PI * 2);
    c.fill();
    c.fillStyle = '#fff3c9';
    c.font = 'bold 70px serif';
    c.textAlign = 'center';
    c.fillText('器', 64, 87);
  });
  for (let i = 0; i < 8; i++) {
    const [x, z] = point(i),
      base = kit.Tablet.clone();
    base.position.set(x, 0.032, z);
    scene.add(base);
    const map = illustrated(art, i, places[i]);
    const face = new T.Mesh(new T.PlaneGeometry(1.84, 2.89), new T.MeshBasicMaterial({ map }));
    face.rotation.x = -Math.PI / 2;
    face.position.y = 0.181;
    base.add(face);
    face.userData.i = i;
    targets.push(face);
    locs.push(base);
    const coin = new T.Mesh(
      new T.PlaneGeometry(0.364, 0.364),
      new T.MeshBasicMaterial({ map: marker, transparent: true })
    );
    coin.rotation.x = -Math.PI / 2;
    coin.position.set(0.68, 0.19, -1.14);
    base.add(coin);
    tokens.push(coin);
    shadow(scene, x + 0.09, 0.026, z + 0.12, 3.74, 5.03, 1);
  }
  const figures = colors.map((col) => {
    const fig = kit.Pilgrim.clone();
    fig.traverse((n) => {
      if (n.material?.name === 'Cloak') {
        n.material = n.material.clone();
        n.material.color.set(col);
        n.material.emissive.set(col).multiplyScalar(0.23);
      }
    });
    shadow(fig, 0, 0.016, 0.025, 0.92, 0.9, 1);
    const circle = new T.Mesh(
      new T.RingGeometry(0.226, 0.276, 40),
      new T.MeshBasicMaterial({ color: col })
    );
    circle.rotation.x = -Math.PI / 2;
    circle.position.y = 0.106;
    fig.add(circle);
    scene.add(fig);
    fig.visible = false;
    return fig;
  });
  const motes = new T.BufferGeometry(),
    coords = [];
  for (let i = 0; i < 160; i++)
    coords.push((Math.random() - 0.5) * 14, Math.random() * 2.8, (Math.random() - 0.5) * 8);
  motes.setAttribute('position', new T.Float32BufferAttribute(coords, 3));
  const sparks = new T.Points(
    motes,
    new T.PointsMaterial({
      color: 0xffd296,
      size: 0.05,
      map: haze,
      blending: T.AdditiveBlending,
      transparent: true,
      depthWrite: false,
    })
  );
  scene.add(sparks);
  host.append(canvas);
  host.classList.add('lit');
  function resize() {
    const w = host.clientWidth,
      h = host.clientHeight;
    if (!w || !h) return;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    const d = Math.max(13.48 / camera.aspect, mode ? 7.5 : 6.97) / (2 * Math.tan(Math.PI / 12));
    const angle = mode ? 0.055 : 0.57;
    camera.position.set(0, d * Math.cos(angle) + 0.34, d * Math.sin(angle) + 0.18);
    camera.lookAt(0, 0.34, 0.18);
    camera.updateProjectionMatrix();
    dirty = true;
  }
  ro = new ResizeObserver(resize);
  ro.observe(host);
  resize();
  const ray = new T.Raycaster();
  function hit(e) {
    const r = canvas.getBoundingClientRect();
    ray.setFromCamera(
      new T.Vector2(((e.clientX - r.x) / r.width) * 2 - 1, 1 - ((e.clientY - r.y) / r.height) * 2),
      camera
    );
    return ray.intersectObjects(targets, false)[0]?.object.userData.i;
  }
  api.listen(canvas, 'click', (e) => {
    const i = hit(e);
    if (i != null) onClick(i);
  });
  api.listen(canvas, 'pointermove', (e) => {
    canvas.style.cursor = hit(e) != null ? 'pointer' : '';
  });
  const reduced = low || matchMedia('(prefers-reduced-motion: reduce)').matches;
  function render(t) {
    if (disposed) return;
    frame = requestAnimationFrame(render);
    if (document.hidden || (!dirty && (reduced || t - last < (t < moveTime + 730 ? 22 : 64)))) return;
    last = t;
    if (dirty || t < moveTime + 790) {
      const k = reduced ? 1 : Math.max(0, Math.min(1, (t - moveTime) / 680));
      for (const f of figures)
        if (f.visible) {
          const { from, to } = f.userData;
          f.position.lerpVectors(from, to, k * k * (3 - 2 * k));
          f.position.y += Math.sin(k * Math.PI) * from.distanceTo(to) * 0.18;
        }
      renderer.shadowMap.needsUpdate = true;
    }
    lamps.forEach((l, i) => (l.intensity = 5 + Math.sin(t * 0.007 + i) * 0.5));
    fire.material.opacity = 0.73 + Math.sin(t * 0.0015) * 0.1;
    sparks.position.y = 0.15 * Math.sin(t * 0.0009);
    renderer.render(scene, camera);
    dirty = false;
  }
  function update(v) {
    if (disposed) return;
    const keys = v.P.map((p) => p.loc).join(',');
    const show = v.items.map((it, i) => it.back <= v.round && !v.P.some((p) => p.art.includes(i)));
    const state = keys + ';' + show.join();
    if (scene.userData.state === state) return;
    scene.userData.state = state;
    if (scene.userData.keys !== keys) {
      scene.userData.keys = keys;
      moveTime = performance.now();
      for (const fig of figures.slice(v.P.length)) fig.visible = false;
      for (const p of v.P) {
        const peers = v.P.filter((q) => q.loc === p.loc),
          i = peers.indexOf(p),
          n = peers.length;
        const fig = figures[p.i],
          enter = p.loc === -1,
          center = enter || p.loc === 8;
        const [x, z] = center ? [0, enter ? 1.64 : -0.55] : point(p.loc);
        const cols = center ? 4 : 3;
        const to = new T.Vector3(
          x +
            ((i % cols) - (Math.min(n - Math.floor(i / cols) * cols, cols) - 1) / 2) *
              (center ? 0.63 : 0.49),
          center ? 0.263 : 0.225,
          z + Math.floor(i / cols) * 0.57
        );
        fig.scale.setScalar(center ? 1 : 0.75);
        fig.userData = { to, from: fig.visible ? fig.position.clone() : to.clone() };
        fig.visible = true;
      }
    }
    tokens.forEach((m, i) => (m.visible = show[i]));
    dirty = true;
  }
  render(performance.now());
  return {
    update,
    dispose,
    tilt() {
      mode = 1 - mode;
      resize();
    },
  };
}
