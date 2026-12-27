// Each client owns one connection to this match. Voice never uses a public
// room broadcast. Looking around rotates the ears, leaning does not move them.
export function connectCrew({api, pid, match, THREE, camera, places, onWave, onMicChange}) {
  const channels = new Map(), blocked = new Set(), talking = new Map();
  const listeners = new AbortController(), {signal} = listeners;
  const right = new THREE.Vector3(), orientation = new THREE.Quaternion();
  let ctx, output, stream, source, input, moduleLoad;
  let subscribed = false, dead = false, muted = false, generation = 0, nextWave = 0;
  const active = () => !dead && api.S.connected && api.st?.game?.match === match &&
    api.st.you === pid && places.has(pid);
  const listen = (target, event, fn) => target.addEventListener(event, fn, {signal});

  function openAudio() {
    if (!ctx) {
      ctx = new AudioContext({latencyHint:'interactive'});
      output = ctx.createGain();
      output.gain.value = muted ? 0 : .72;
      output.connect(ctx.destination);
    }
    return ctx.state === 'running' ? Promise.resolve() : ctx.resume();
  }
  function unlock() {
    if (!active() || muted || ctx?.state === 'running' || !window.AudioContext) return;
    try { openAudio().catch(()=>{}); } catch { /* Audio is optional. */ }
  }
  for (const type of ['pointerdown','pointerup','keydown']) listen(window, type, unlock);

  function pan(channel, place) {
    const me = places.get(pid);
    if (!me || !place) return;
    const x = place.x - me.x, z = place.z - me.z;
    const position = .94 * (right.x * x + right.z * z) / (Math.hypot(x,z) || 1);
    if (Math.abs(position - channel.lastPan) > .005) {
      channel.panner.pan.setTargetAtTime(position, ctx.currentTime, .025);
      channel.lastPan = position;
    }
  }
  function orient() {
    if (!channels.size) return;
    camera.getWorldQuaternion(orientation);
    right.set(1,0,0).applyQuaternion(orientation);
    for (const [id,channel] of channels) pan(channel, places.get(id));
  }
  function receive(id, from, frame) {
    if (id !== match || !subscribed || !active() || muted || blocked.has(from) ||
        !places.has(from) || from === pid || ctx?.state !== 'running' ||
        !(frame instanceof ArrayBuffer) || frame.byteLength !== 640) return;
    let channel = channels.get(from);
    if (!channel) {
      channel = {panner:ctx.createStereoPanner(), next:0, lastPan:2};
      channel.panner.connect(output);
      channels.set(from,channel);
      orient();
    }
    const now = ctx.currentTime;
    if (channel.next > now + .16) return;
    const pcm = new Int16Array(frame), buffer = ctx.createBuffer(1,320,16000);
    const samples = buffer.getChannelData(0);
    let peak = 0;
    for (let i=0; i<pcm.length; i++) {
      samples[i] = pcm[i] / 32768;
      peak = Math.max(peak, Math.abs(samples[i]));
    }
    if (peak > .022) talking.set(from, performance.now() + 275);
    const sound = ctx.createBufferSource();
    sound.buffer = buffer;
    sound.connect(channel.panner);
    if (channel.next < now) channel.next = now + .045;
    sound.start(channel.next);
    channel.next += .02;
  }

  function release() {
    generation++;
    if (input) { input.port.onmessage = null; input.disconnect(); input = null; }
    if (source) { source.disconnect(); source = null; }
    if (stream) {
      for (const track of stream.getTracks()) { track.onended = null; track.stop(); }
      stream = null;
    }
    onMicChange?.(false);
  }
  async function mic(enabled) {
    if (!enabled || !active() || !subscribed || document.hidden) { release(); return false; }
    if (stream) return true;
    const request = ++generation;
    const valid = () => request === generation && active() && subscribed && !document.hidden;
    try {
      await openAudio();
      if (!valid()) return false;
      moduleLoad ??= ctx.audioWorklet.addModule(new URL('./crew-input.js',import.meta.url));
      await moduleLoad;
      if (!valid()) return false;
      const captured = await navigator.mediaDevices.getUserMedia({
        audio:{channelCount:1,echoCancellation:true,noiseSuppression:true},video:false
      });
      // The user may have muted, changed tabs or left while the prompt was open.
      if (!valid()) { captured.getTracks().forEach(track => track.stop()); return false; }
      stream = captured;
      for (const track of stream.getTracks()) track.onended = release;
      source = ctx.createMediaStreamSource(stream);
      input = new AudioWorkletNode(ctx,'dune-input');
      input.port.onmessage = event => {
        if (stream && valid()) api.sendVolatile('dune:voice',match,event.data);
      };
      source.connect(input).connect(ctx.destination);
      onMicChange?.(true);
      return true;
    } catch {
      if (request === generation) {
        moduleLoad = null;
        release();
        api.toast('Microphone unavailable. Check browser permission and use HTTPS.');
      }
      return false;
    }
  }

  function clearPeer(id) {
    channels.get(id)?.panner.disconnect();
    channels.delete(id);
    talking.delete(id);
  }
  function leave() {
    if (subscribed) api.send('dune:crew',match,false);
    subscribed = false;
    release();
    for (const id of channels.keys()) clearPeer(id);
  }
  function sync() {
    if (!active()) { if (subscribed) leave(); return; }
    for (const id of channels.keys()) if (!places.has(id)) clearPeer(id);
    if (!subscribed) {
      api.send('dune:crew',match,true);
      subscribed = true;
      if (navigator.userActivation?.hasBeenActive) unlock();
    }
  }
  const off = [
    api.subscribe('dune:voice',receive),
    api.subscribe('dune:wave',(id,from) => {
      if (active() && id === match && places.has(from)) onWave(from);
    }),
    api.subscribe('disconnect',leave),
    api.subscribe('connect',sync)
  ];
  listen(window,'blur',release);
  listen(window,'pagehide',leave);
  listen(window,'pageshow',sync);
  listen(document,'visibilitychange',()=>{ if (document.hidden) release(); });
  return {
    sync, orient, mic,
    get micOn() { return !!stream; },
    mute(value) {
      muted = !!value;
      if (output) output.gain.value = muted ? 0 : .72;
      if (muted) for (const id of channels.keys()) clearPeer(id);
      else unlock();
    },
    mutePlayer(id,value) {
      if (value) { blocked.add(id); clearPeer(id); }
      else blocked.delete(id);
    },
    speaking(id) { return talking.get(id) > performance.now(); },
    wave() {
      if (!active() || !subscribed || performance.now() < nextWave) return;
      nextWave = performance.now() + 1050;
      onWave(pid);
      api.send('dune:wave',match);
    },
    dispose() {
      if (dead) return;
      dead = true;
      leave();
      listeners.abort();
      off.forEach(unsubscribe=>unsubscribe());
      if (ctx) ctx.close().catch(()=>{});
    }
  };
}
