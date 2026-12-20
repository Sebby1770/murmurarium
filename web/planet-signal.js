import { RATE, encodeWav } from "./audio.js";
import { stationAt } from "./worlds.js";
import { icon } from "./instruments.js";

const TAU = Math.PI*2;
const scales = [[0,3,7,10,14],[0,5,7,12,14],[0,4,7,11,14],[0,2,7,10,15]];
export const beatsFor = w => Math.max(3, Math.round(15 - 3*Math.log10(Math.abs(w.spin))));

// A composed interpretation of the catalogue. It never requests remote audio.
// All drones use an integer number of cycles per loop. Bells wrap at the seam.
export function signal(w, view) {
  const seconds=8, size=RATE*seconds, samples=new Float32Array(size);
  const root=Math.round(130 - 40*Math.log10(w.diameter/4800));
  const scale=scales[w.index%4], beats=beatsFor(w);
  const degree=Math.round((view.lon+180)/36);
  const color=(view.lat+90)/180;
  const cycles=scale.slice(0,3).map(step=>Math.round(seconds*root*2**(step/12)));
  for(let i=0;i<size;i++) {
    const t=TAU*i/size;
    const pulse=.19+.31*(1+Math.cos(beats*t));
    samples[i] = (.12+.15*pulse)*Math.sin(t*cycles[0]) +
      .085*Math.sin(t*cycles[1]+Math.cos(3*t)) +
      .094*Math.sin(t*cycles[2]+.4*Math.sin(2*t)) +
      .047*Math.sin(2*t*cycles[2]+2*Math.sin(4*t));
  }
  for(let beat=0;beat<beats;beat++) {
    const index=(degree+beat*(1+w.index%3))%scale.length;
    const pitch=root*(color>.64 ? 4 : 2)*2**(scale[index]/12);
    const offset=Math.round(beat*size/beats);
    const steps=2*RATE;
    for(let j=0;j<steps;j++) {
      const time=j/RATE;
      const envelope=Math.min(1,time*22, (2-time)*10)*Math.exp(-time*(1.9+color));
      const phase=TAU*pitch*time;
      const bell=Math.sin(phase + (.15+color*.6)*Math.sin(phase*2.01)*envelope);
      samples[(offset+j)%size] += .218*envelope*(bell+.14*Math.sin(phase*3.006));
    }
  }
  return samples;
}

export function monitor(notify) {
  const $ = id=>document.getElementById(id);
  const audio=new Audio();
  audio.volume=.34; audio.loop=true;
  let file, animation, samples, generation=0;
  const button=$("listen"), panel=document.querySelector(".signal");
  const ctx=$("signal-trace").getContext("2d");
  function trace() {
    const start = Math.floor(audio.currentTime*RATE);
    ctx.clearRect(0,0,290,56);
    ctx.strokeStyle="#fb9e63";ctx.lineWidth=2;ctx.beginPath();
    for(let i=0;i<290;i++) ctx.lineTo(i,28+samples[(start+4*i)%samples.length]*40);
    ctx.stroke();
    if(!audio.paused && !matchMedia("(prefers-reduced-motion: reduce)").matches) animation=requestAnimationFrame(trace);
  }
  function stop() {
    generation++;
    cancelAnimationFrame(animation);
    audio.pause();
    if(file) URL.revokeObjectURL(file);
    file=null;
    panel.hidden=true;
    $("tour-audio").setAttribute("aria-pressed","false");
    $("tour-audio").setAttribute("aria-label","Play signal");
    icon(button,"phones");
    button.querySelector("span").textContent="Play signal";
  }
  async function start(w,cam) {
    stop();
    const current=generation;
    samples=signal(w,cam);
    const wav=encodeWav(samples);
    file=URL.createObjectURL(new Blob([wav],{type:"audio/wav"}));
    audio.src=file;
    $("tune-radio").hash=new URLSearchParams(stationAt(w,cam)).toString();
    $("sound-file").onclick=()=>{
      const link=document.createElement("a");
      link.download=w.id+"-signal.wav";link.href=file;link.click();
    };
    try {
      await audio.play();
      if(current!==generation) return;
      icon(button,"pause"); button.querySelector("span").textContent="Stop signal";
      panel.hidden=false;
      $("tour-audio").setAttribute("aria-pressed","true");
      $("tour-audio").setAttribute("aria-label","Stop signal");
      trace();
    } catch {
      if(current===generation) { stop();notify("Playback is unavailable in this browser."); }
    }
  }
  window.addEventListener("pagehide",stop);
  return {
    stop,
    toggle(w,cam) { if(file) stop(); else start(w,cam); },
    update(w,cam) { if(file) start(w,cam); },
  };
}
