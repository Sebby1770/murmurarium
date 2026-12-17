// Capture in memory only. No audio is routed back to the speakers.
class PcmInput extends AudioWorkletProcessor {
  constructor() {
    super();
    this.chunk = new Float32Array(4096);
    this.used = 0;
    this.port.onmessage = () => {
      this.port.postMessage(this.chunk.slice(0, this.used));
      this.port.postMessage(null);
      this.stopped = true;
    };
  }

  process(inputs) {
    if (this.stopped) return false;
    const channel = inputs[0][0];
    if (!channel) return true;
    for (let i = 0; i < channel.length; i++) {
      this.chunk[this.used++] = channel[i];
      if (this.used === this.chunk.length) {
        this.port.postMessage(this.chunk, [this.chunk.buffer]);
        this.chunk = new Float32Array(4096);
        this.used = 0;
      }
    }
    return true;
  }
}
registerProcessor("postcard-input", PcmInput);
