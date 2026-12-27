// 20 ms of 16 kHz mono PCM per message, with no output to the local speakers.
class DewanInput extends AudioWorkletProcessor {
  constructor() {
    super();
    this.frame = new Int16Array(320);
    this.offset = this.phase = this.total = this.count = 0;
  }
  process(inputs) {
    const samples = inputs[0]?.[0];
    if (!samples) return true;
    for (let i = 0; i < samples.length; i++) {
      this.total += samples[i];
      this.count++;
      this.phase += 16000;
      if (this.phase < sampleRate) continue;
      this.phase -= sampleRate;
      const sample = Math.max(-1, Math.min(1, this.total / this.count));
      this.frame[this.offset++] = Math.round(sample * 32767);
      this.total = this.count = 0;
      if (this.offset === this.frame.length) {
        const frame = this.frame.buffer;
        this.port.postMessage(frame, [frame]);
        this.offset = 0;
        this.frame = new Int16Array(320);
      }
    }
    return true;
  }
}
registerProcessor('dewan-input', DewanInput);
