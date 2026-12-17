import { RATE, encodeWav } from "./audio.js";

const LIMIT = 58;
const id = (name) => document.getElementById(name);

async function resample(chunks, rate, size) {
  const context = new OfflineAudioContext(1, Math.max(1, Math.round(size * RATE / rate)), RATE);
  const input = context.createBuffer(1, size, rate);
  const samples = input.getChannelData(0);
  let offset = 0;
  for (const chunk of chunks) {
    samples.set(chunk, offset);
    offset += chunk.length;
  }
  const player = context.createBufferSource();
  player.buffer = input;
  player.connect(context.destination);
  player.start();
  const output = await context.startRendering();
  return encodeWav(output.getChannelData(0));
}

export function installNearby({ onStart, onRecording }) {
  const dialog = id("nearby");
  const status = id("nearby-state");
  const start = id("nearby-start"), finish = id("nearby-finish");
  const level = id("nearby-level");
  let active = null;

  function reset() {
    const session = active;
    active = null;
    if (!session) return;
    clearTimeout(session.timer);
    session.stream?.getTracks().forEach((track) => track.stop());
    session.node?.disconnect();
    session.context?.close();
    level.value = 0;
    start.disabled = false;
    finish.disabled = true;
  }

  function fail() {
    reset();
    status.textContent = "Could not read microphone audio. Check browser permissions or use Open WAV.";
  }

  id("microphone").onclick = () => {
    status.textContent = "Ready when you are.";
    start.disabled = !navigator.mediaDevices?.getUserMedia || !window.AudioWorkletNode;
    if (start.disabled) status.textContent = "Use a supported browser on HTTPS or localhost, or choose Open WAV.";
    dialog.showModal();
  };
  dialog.addEventListener("close", reset);
  window.addEventListener("pagehide", reset);
  document.addEventListener("visibilitychange", () => {
    if (document.hidden && dialog.open) dialog.close();
  });
  id("nearby-cancel").onclick = () => dialog.close();
  finish.onclick = () => {
    if (!active?.node) return;
    clearTimeout(active.timer);
    finish.disabled = true;
    active.finishing = true;
    active.node.port.postMessage("finish");
    active.stream.getTracks().forEach((track) => track.stop());
    status.textContent = "Reading the signal…";
    active.timer = setTimeout(fail, 5000);
  };
  start.onclick = async () => {
    if (active) return;
    onStart();
    const session = {};
    active = session;
    start.disabled = true;
    status.textContent = "Waiting for microphone permission…";
    try {
      const ctx = session.context = new AudioContext();
      await ctx.resume();
      await ctx.audioWorklet.addModule(new URL("./pcm-input.js", import.meta.url));
      if (active !== session) return;
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: { channelCount: 1, echoCancellation: false, noiseSuppression: false, autoGainControl: false },
      });
      if (active !== session) {
        stream.getTracks().forEach((track) => track.stop());
        return;
      }
      session.stream = stream;
      const node = session.node = new AudioWorkletNode(ctx, "postcard-input");
      const input = ctx.createMediaStreamSource(stream);
      const chunks = [];
      let size = 0;
      node.onprocessorerror = () => { if (session === active) fail(); };
      node.port.onmessage = async ({ data }) => {
        if (active !== session) return;
        if (data === null) {
          clearTimeout(session.timer);
          if (size < ctx.sampleRate * 0.5) {
            reset();
            status.textContent = "Recording too short. Try playing the entire postcard.";
            return;
          }
          try {
            const recording = await resample(chunks, ctx.sampleRate, size);
            if (active !== session) return;
            reset();
            dialog.close();
            onRecording(new File([recording], "Nearby signal.wav", { type: "audio/wav" }));
          } catch { if (active === session) fail(); }
          return;
        }
        if (size > LIMIT * ctx.sampleRate + 8192) return;
        chunks.push(data);
        size += data.length;
        if (session.finishing) return;
        let sum = 0;
        for (const x of data) sum += x * x;
        level.value = Math.min(1, Math.sqrt(sum / data.length) * 10);
        const sec = size / ctx.sampleRate;
        status.textContent = "Listening · " + sec.toFixed(1) + " s";
        if (sec >= LIMIT) finish.click();
      };
      input.connect(node);
      node.connect(ctx.destination);
      status.textContent = "Listening. Play a postcard nearby.";
      finish.disabled = false;
      session.timer = setTimeout(() => finish.click(), LIMIT * 1000);
    } catch { if (session === active) fail(); }
  };
}
