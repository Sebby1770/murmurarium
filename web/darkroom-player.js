import { RATE, SECONDS, SAMPLES } from "./darkroom-codec.js";
import { icon } from "./instruments.js";

const el = (id) => document.getElementById(id);
const read = (node) => node.getAttribute("aria-pressed") === "true";
const reduced = matchMedia("(prefers-reduced-motion: reduce)");

// Recovered mid and side streams share a clock. A crossfade changes only the
// monitor. The saved WAV always contains the unmodified stereo pair.
export function createPlayer(onError) {
  const play = el("play"), loop = el("loop"), seek = el("seek"), volume = el("volume");
  const canvas = el("levels"), ctx = canvas.getContext("2d");
  let context, active, start, timer, master, samples, peaks, mix = 0, offset = 0;
  function paint() {
    ctx.clearRect(0,0,canvas.width,canvas.height);
    if (!peaks) return;
    for (let i = 0; i < peaks[0].length; i++) {
      const amp = peaks[0][i]*(1-mix) + peaks[1][i]*mix;
      const h = Math.max(1, Math.min(36, amp * 51));
      ctx.fillStyle = i / peaks[0].length <= offset / SECONDS ? "#ff8a4c" : "#838e9c";
      ctx.fillRect(3*i, 36-h, 2, h*2);
    }
  }
  function draw() {
    const pos = offset / SECONDS;
    seek.value = offset;
    el("clock").textContent = offset.toFixed(2).padStart(5,"0");
    el("needle").hidden = reduced.matches || !pos;
    el("needle").style.left = pos*100 + "%";
    paint();
  }
  function stop() {
    cancelAnimationFrame(timer);
    if (active) {
      for (const {source, gain} of active) {
        source.onended = null;
        source.stop(); source.disconnect(); gain.disconnect();
      }
    }
    active = null;
    icon(play,"play");
    play.classList.remove("pause");
    play.setAttribute("aria-label","Play mix");
  }
  function update() {
    offset = Math.max(0, context.currentTime - start);
    if (read(loop)) offset %= SECONDS;
    if (offset >= SECONDS) { stop(); offset = 0; }
    draw();
    if (active) timer = requestAnimationFrame(update);
  }
  function playAt() {
    stop();
    if (!samples) return;
    if (offset >= SECONDS) offset = 0;
    try {
      if (!context) {
        context = new AudioContext();
        master = context.createGain();
        master.connect(context.destination);
        master.gain.value = Number(volume.value);
      }
      context.resume().catch(() => { stop(); onError("Playback is blocked in this browser."); });
      const at = context.currentTime + .02;
      start = at - offset;
      active = samples.map((channel, i) => {
        const source = context.createBufferSource();
        source.buffer = context.createBuffer(1, SAMPLES, RATE);
        source.buffer.copyToChannel(channel,0);
        source.loop = read(loop);
        const gain = context.createGain();
        gain.gain.value = i ? mix : 1-mix;
        source.connect(gain).connect(master);
        source.start(at, offset);
        return {source, gain};
      });
      icon(play, "pause");
      play.classList.add("pause");
      play.setAttribute("aria-label","Pause");
      timer = requestAnimationFrame(update);
    } catch {
      stop(); onError("Audio is unavailable. Try saving the stereo WAV.");
    }
  }
  play.onclick = () => active ? stop() : playAt();
  loop.onclick = () => {
    loop.setAttribute("aria-pressed", String(!read(loop)));
    if (active) playAt();
  };
  let resume = false;
  seek.oninput = () => {
    if (active) { resume = true; stop(); }
    offset = seek.valueAsNumber; draw();
  };
  seek.onchange = () => { if (resume) playAt(); resume = false; };
  volume.oninput = () => {
    volume.style.setProperty("--position", volume.valueAsNumber*100 + "%");
    if (master) master.gain.setTargetAtTime(volume.valueAsNumber,context.currentTime,.01);
  };
  volume.oninput();
  window.addEventListener("pagehide", stop);
  return {
    stop,
    load(channels) {
      stop(); offset = 0; resume = false;
      samples = channels;
      peaks = channels.map((channel) => {
        const values = new Float32Array(288);
        for (let i=0; i<SAMPLES; ++i) {
          const index = Math.floor(i*values.length/SAMPLES);
          values[index] = Math.max(values[index], Math.abs(channel[i]));
        }
        return values;
      });
      draw();
    },
    blend(value) {
      mix = value;
      active?.forEach(({gain}, i) => gain.gain.setTargetAtTime(i ? mix : 1-mix,context.currentTime,.014));
      paint();
    },
  };
}
