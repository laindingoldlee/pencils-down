// In this reflex game a pointer goes down immediately. A delayed click from
// that same press must never turn into a pick on the following card.
export function bindControls(H, { choose, changeView, active, unlock }) {
  H.listen(document, 'pointerdown', e => {
    if (e.button !== 0 || e.isPrimary === false) return;
    if (!active() && !e.target.closest?.('[data-act=fe-practice], [data-act=start]')) return;
    unlock();
    const help = document.querySelector('.fe-how[open]');
    if (help && !help.contains(e.target)) help.open = false;
    const b = e.target.closest?.('.fe-item[data-act=fe-pick]');
    if (!b || !active()) return;
    e.preventDefault();
    choose(Number(b.dataset.k));
  });
  H.on('fe-pick', (_, k, event) => {
    if ((!event || event.detail === 0) && active()) choose(Number(k));
  });
  H.listen(document, 'keydown', e => {
    if (e.ctrlKey || e.metaKey || e.altKey || e.defaultPrevented || e.isComposing || !active()) return;
    if (e.target.isContentEditable || e.target.closest?.('input, textarea, select, [role=textbox]')) return;
    if (e.repeat) {
      if (e.target.closest?.('.fe button') && ['Enter', ' '].includes(e.key)) e.preventDefault();
      return;
    }
    if (e.key === 'Escape') {
      const help = document.querySelector('.fe-how[open]');
      if (help) {
        e.preventDefault();
        help.open = false;
        help.querySelector('summary').focus({ preventScroll: true });
      }
      return;
    }
    unlock();
    if (/^[1-5]$/.test(e.key)) { e.preventDefault(); choose(Number(e.key) - 1); }
    else if (e.key.toLowerCase() === 'v') { e.preventDefault(); changeView(); }
  });
}

// Non-musical foley. Shape a short burst of filtered noise into a card
// brushing felt, a glazed piece seating in its cup or a dull mispick.
// Unlock through local input only and use the room's shared volume.
export function createFoley() {
  let ctx, noise, last = -1;
  const volume = () => window.Shared?.volume?.() ?? 0;
  function unlock() {
    if (!volume() || !window.AudioContext) return;
    try {
      ctx ||= new AudioContext();
      if (ctx.state === 'suspended') ctx.resume().catch(() => {});
      if (noise) return;
      noise = ctx.createBuffer(1, Math.ceil(ctx.sampleRate * .22), ctx.sampleRate);
      const data = noise.getChannelData(0);
      for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    } catch { /* The interaction always works without audio. */ }
  }
  function play(event) {
    if (!noise || ctx.state !== 'running' || !volume() || document.hidden) return;
    const t = ctx.currentTime;
    if (t - last < .04) return;
    last = t;
    const gain = volume() ** 2;
    const strike = (frequency, level, length, offset, q, attack) => {
      const source = ctx.createBufferSource(), band = ctx.createBiquadFilter(), envelope = ctx.createGain();
      const start = t + offset;
      source.buffer = noise;
      source.playbackRate.value = .96 + Math.random() * .08;
      band.type = 'bandpass';
      band.frequency.value = frequency * (.965 + Math.random() * .07);
      band.Q.value = q;
      envelope.gain.setValueAtTime(0, start);
      envelope.gain.linearRampToValueAtTime(gain * level, start + attack);
      envelope.gain.exponentialRampToValueAtTime(.00001, start + length);
      source.connect(band).connect(envelope).connect(ctx.destination);
      source.onended = () => { source.disconnect(); band.disconnect(); envelope.disconnect(); };
      source.start(start);
      source.stop(start + length);
    };
    if (event === 'deal') {
      strike(3200, .2, .179, 0, 1.1, .039);
      strike(1550, .425, .096, .061, 1.5, .003);
    } else if (event === 'seat') {
      strike(1090, .87, .131, 0, 4.2, .004);
      strike(3890, .55, .083, .009, 6, .001);
    } else strike(375, .94, .149, 0, 1.6, .009);
  }
  return { unlock, play, dispose() { ctx?.close().catch(() => {}); ctx = noise = null; } };
}
