// Models lie on a common XY workbench. +Z is the polished face, +Y is
// the top of the card. Merge the parts of each miniature into one draw call.
// Only luminance is baked in. The same shape can wear any of the five paints.
export function mould(T) {
  const positions = [], normals = [], colors = [], indices = [];
  const point = (a = 0, b = 0, c = 0) => new T.Vector3(a, b, c);
  const vector = point(), up = point(0, 1, 0);
  const angle = z => new T.Quaternion().setFromAxisAngle(point(0, 0, 1), z);
  const unit = point(1, 1, 1);
  let frame = new T.Matrix4();

  function assemble([x, y, z], spin, scale, build) {
    const outer = frame;
    frame = outer.clone().multiply(new T.Matrix4().compose(point(x, y, z), angle(spin), point(scale, scale, scale)));
    build();
    frame = outer;
  }

  function part(g, x, y, z, tint, rotation = 0, scale = unit) {
    const p = g.attributes.position, n = g.attributes.normal, first = positions.length / 3;
    const q = typeof rotation === 'number' ? angle(rotation) : rotation;
    const m = new T.Matrix4().compose(point(x, y, z), q, scale).premultiply(frame);
    const normal = new T.Matrix3().getNormalMatrix(m);
    for (let i = 0; i < p.count; i++) {
      vector.fromBufferAttribute(p, i).applyMatrix4(m);
      positions.push(vector.x, vector.y, vector.z);
      vector.fromBufferAttribute(n, i).applyNormalMatrix(normal);
      normals.push(vector.x, vector.y, vector.z);
      colors.push(tint, tint, tint);
    }
    if (g.index) for (const i of g.index.array) indices.push(first + i);
    else for (let i = 0; i < p.count; i++) indices.push(first + i);
    g.dispose();
  }
  function orb(x, y, z, rx, ry = rx, rz = rx, tint = 1, spin = 0) {
    const s = Math.max(rx, ry, rz) > .31 ? 28 : 14;
    part(new T.SphereGeometry(1, s, s / 2), x, y, z, tint, spin, point(rx, ry, rz));
  }
  function rod(a, b, start, end = start, tint = 1, sides = 16) {
    const dir = point(...b).sub(point(...a)), mid = point(...a).add(point(...b)).multiplyScalar(.5);
    const g = new T.CylinderGeometry(end, start, dir.length(), sides);
    part(g, mid.x, mid.y, mid.z, tint, new T.Quaternion().setFromUnitVectors(up, dir.normalize()));
  }
  function wire(points, radius, tint = 1, closed = false) {
    const path = new T.CatmullRomCurve3(points.map(v => point(...v)), closed);
    part(new T.TubeGeometry(path, Math.min(80, points.length * 5), radius, 8, closed), 0, 0, 0, tint);
  }
  function ring(x, y, z, radius, tube, tint = 1, stretch = 1, spin = 0, tilt = 0) {
    const q = new T.Quaternion().setFromEuler(new T.Euler(tilt, 0, spin, 'ZXY'));
    part(new T.TorusGeometry(radius, tube, 10, radius > .4 ? 48 : 24), x, y, z, tint, q, point(1, stretch, 1));
  }
  function disk(x, y, z, radius, height, tint = 1, sides = 32) {
    rod([x, y, z - height / 2], [x, y, z + height / 2], radius, radius, tint, sides);
  }
  function plate(points, z, thickness, tint = 1, bevel = .03) {
    const shape = new T.Shape(points.map(([x, y]) => new T.Vector2(x, y)));
    const g = new T.ExtrudeGeometry(shape, {
      depth: thickness, bevelEnabled: bevel > 0, bevelThickness: bevel,
      bevelSize: bevel, bevelSegments: 3, curveSegments: 8
    });
    part(g, 0, 0, z - thickness / 2, tint);
  }
  function block(x, y, z, w, h, d, tint = 1, bevel = .035, spin = 0) {
    const radius = Math.min(w * .44, h * .44, d * .44, bevel);
    // Weld the rounded corners visually by sharing the analytic normals
    // across the six grids. Larger radii need more steps along the arc.
    const steps = radius > .08 ? 7 : 3;
    const g = new T.BoxGeometry(1, 1, 1, steps, steps, steps);
    const position = g.attributes.position, normal = g.attributes.normal;
    const bend = c => Math.sign(c) * Math.max(0, Math.abs(c) - .5 / steps);
    for (let i = 0; i < position.count; i++) {
      const a = position.getX(i), b = position.getY(i), c = position.getZ(i);
      vector.set(bend(a), bend(b), bend(c)).normalize();
      normal.setXYZ(i, vector.x, vector.y, vector.z);
      position.setXYZ(i, Math.sign(a) * (w / 2 - radius) + radius * vector.x,
        Math.sign(b) * (h / 2 - radius) + radius * vector.y,
        Math.sign(c) * (d / 2 - radius) + radius * vector.z);
    }
    part(g, x, y, z, tint, spin);
  }

  // Sweep rings around the model's long axis. Each section is
  // [height, radius, optional lateral bend, optional face offset].
  function loft(sections, depth = 1, tint = 1, sides = 28, faceted = false, bendRadius = 0) {
    const pos = [], tris = [];
    for (const [y, r, bend = 0, rise = 0] of sections) {
      for (let k = 0; k < sides; k++) {
        const a = k * Math.PI * 2 / sides;
        const x = bend + Math.sin(a) * r, z = rise + Math.cos(a) * r * depth;
        if (bendRadius) pos.push((bendRadius + x) * Math.cos(y), (bendRadius + x) * Math.sin(y), z);
        else pos.push(x, y, z);
      }
    }
    for (let row = 0; row < sections.length - 1; row++) {
      for (let k = 0; k < sides; k++) {
        const a = row * sides + k, b = row * sides + (k + 1) % sides;
        tris.push(a, b, b + sides, a, b + sides, a + sides);
      }
    }
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
    g.setIndex(tris);
    const body = faceted ? g.toNonIndexed() : g;
    body.computeVertexNormals();
    part(body, 0, 0, 0, tint);
    if (faceted) g.dispose();
  }

  function eye(x, y, z, r = .067) {
    orb(x, y, z, r, r, r, .04);
    orb(x - r * .32, y + r * .3, z + r * .85, r * .25, r * .25, r * .18, 2.4);
  }
  function finish() {
    const g = new T.BufferGeometry();
    g.setIndex(indices);
    for (const [name, values] of [['position', positions], ['normal', normals], ['color', colors]]) {
      g.setAttribute(name, new T.Float32BufferAttribute(values, 3));
    }
    g.computeBoundingBox();
    const center = g.boundingBox.getCenter(point());
    let radius = 0;
    for (let i = 0; i < positions.length; i += 3) {
      radius = Math.max(radius, Math.hypot(positions[i] - center.x, positions[i + 1] - center.y));
    }
    g.translate(-center.x, -center.y, -g.boundingBox.min.z);
    g.scale(1 / radius, 1 / radius, 1 / radius);
    g.computeBoundingSphere();
    return g;
  }
  return {assemble, orb, rod, wire, ring, disk, plate, block, loft, eye, finish};
}
