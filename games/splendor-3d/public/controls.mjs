// The WebGL renderer uses a focal multiplier. In overhead view the market
// runs from z = -49 to +36 and the bank sits in front of it. Fit both
// between the top and bottom controls even when the screen is very short.
const clamp = (n, lo, hi) => Math.max(lo, Math.min(hi, n));
const mix = (a, b, t) => a + (b - a) * t;
export const home = () => ({ x: 0, z: 0, zoom: 1 });
export function tableCamera(w, h, t, offset) {
  const aspect = w / h, compact = aspect < 1.22;
  const available = clamp((h - 125) / h, .48, .864);
  let top = 242 * Math.min(.91 * aspect / 139, available / 95), topZ = -3.8;
  let seated = Math.min(1.87, aspect * 1.39, 1.07 + h / 900), seatZ = 106;
  // Keep tall ears and antlers above the far seat in frame. The glass and
  // felt stay at their original scale. Short screens already have spare sky.
  const angle = compact ? 1.14 : Math.min(.705, .168 + Math.atan(.945 / seated));
  if (compact) {
    // Frame z = -49 through +53, including the row of private reservations.
    // Keep the same framing when that row is empty so buying never moves the camera.
    const small = w <= 860 || h <= 610;
    const above = small ? 103 : .16 * h + 54;
    const below = small ? 193 : Math.max(214, .1 * h + 113);
    const room = Math.max(.36, 1 - (above + below) / h);
    top = 242 * Math.min(.95 * aspect / 82, room / 105);
    topZ = 2 + (below - above) * 121 / (top * h);
    seated = Math.min(1.43, 2.37 * aspect, 2.77 * room);
    // Invert the seated projection at the nearest edge of the hand.
    const k = (1 - 2 * below / h) / seated;
    const c = Math.cos(angle), s = Math.sin(angle);
    seatZ = Math.max(49, 53 + 112 * (c - k * s) / (s + k * c));
  }
  return {
    w, h, pitch: mix(-angle, -Math.PI / 2, t),
    eye: [offset.x, mix(compact ? 112 : 88, 121, t), mix(seatZ, topZ, t) + offset.z],
    fov: mix(seated, top, t) * offset.zoom
  };
}

// Invert the same fixed-yaw projection that places the accessible controls.
// Keeping y = 0 under the cursor makes a pinch and a pan one operation.
export function tablePoint({ w, h, pitch, eye, fov }, point) {
  const x = (2 * point.x - w) / (fov * h), y = (h - 2 * point.y) / (fov * h);
  const c = Math.cos(pitch), s = Math.sin(pitch), den = -(s + c * y);
  if (den < .045) return null;
  const range = eye[1] / den;
  return { x: eye[0] + x * range, z: eye[2] + (-c + y * s) * range };
}
export function navigate(w, h, t, offset, from, to, factor) {
  const next = { ...offset, zoom: clamp(offset.zoom * factor, .69, 3.75) };
  const a = tablePoint(tableCamera(w, h, t, offset), from);
  const b = tablePoint(tableCamera(w, h, t, next), to);
  if (a && b) {
    next.x = clamp(offset.x + a.x - b.x, -74, 74);
    next.z = clamp(offset.z + a.z - b.z, -68, 59);
  }
  return next;
}

export function bindManipulation(area, { available, shift, fit }) {
  const fingers = new Map();
  let origin, dragging = false;
  function point(e) {
    const bounds = area.getBoundingClientRect();
    return { x: e.clientX - bounds.left, y: e.clientY - bounds.top };
  }
  const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
  function sample() {
    const [p, q] = fingers.values();
    return q ? { x: (p.x + q.x) / 2, y: (p.y + q.y) / 2, span: Math.max(12, distance(p, q)) }
      : { ...p, span: 0 };
  }
  function startDrag() {
    dragging = true;
    area.classList.add('lb-dragging');
    // Transfer capture away from the card or chip after the drag threshold.
    // The subsequent click can no longer activate the original button.
    for (const id of fingers.keys()) if (!area.hasPointerCapture(id)) area.setPointerCapture(id);
  }
  const valid = e => available() && !e.target.closest('.sj-player');
  area.addEventListener('pointerdown', e => {
    if (!valid(e) || e.button !== 0 || fingers.size >= 2) return;
    fingers.set(e.pointerId, point(e));
    origin = sample();
    if (fingers.size > 1) startDrag();
  });
  area.addEventListener('pointermove', e => {
    if (!fingers.has(e.pointerId) || !available()) return;
    fingers.set(e.pointerId, point(e));
    const p = sample();
    if (!dragging) {
      if (distance(origin, p) < (e.pointerType === 'touch' ? 8 : 5)) return;
      startDrag();
    }
    shift(origin, p, origin.span ? p.span / origin.span : 1);
    origin = p;
    e.preventDefault();
  });
  function finish(e) {
    if (!fingers.delete(e.pointerId)) return;
    if (fingers.size) origin = sample();
    else {
      dragging = false;
      area.classList.remove('lb-dragging');
    }
  }
  area.addEventListener('pointerup', finish);
  area.addEventListener('pointercancel', finish);
  area.addEventListener('lostpointercapture', e => { if (e.target === area) finish(e); });
  area.addEventListener('pointerleave', e => { if (!dragging) finish(e); });
  area.addEventListener('wheel', e => {
    if (!valid(e)) return;
    e.preventDefault();
    const p = point(e), unit = e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? area.clientHeight : 1;
    shift(p, p, Math.exp(-clamp(e.deltaY * unit * (e.ctrlKey ? .008 : .0016), -.55, .55)));
  }, { passive: false });
  area.addEventListener('dblclick', e => {
    if (valid(e) && !e.target.closest('button')) fit();
  });
}
