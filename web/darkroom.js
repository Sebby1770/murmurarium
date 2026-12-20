import { asset } from "./assets.js";
import { WIDTH as W, HEIGHT as H } from "./darkroom-codec.js";
import { landscape, contours, paper, luminance } from "./darkroom-art.js";
import { createPlayer } from "./darkroom-player.js";
import { stationFromURL } from "./receiver.js";
import { display } from "./darkroom-palette.js";
import { offlinePlayer } from "./darkroom-export.js";
import { initPlanets } from "./planets.js";
import { icon } from "./instruments.js";

const el = id => document.getElementById(id);
const all = s => Array.from(document.querySelectorAll(s));
const press = (el, on) => el.setAttribute("aria-pressed", String(on));
const photo = el("photo"), layerButtons = all("[data-layer]");
const station = stationFromURL(location);
const stationName = station.frequency.toFixed(3) + " MHz · " + station.seed;
const worker = new Worker(asset("darkroom-worker.js"), {type:"module"});
const player = createPlayer(error);
const past = [], future = [];
let edit = 0, mix = 0, mono = false, variation = 0;
let layers = [landscape(stationName), landscape(stationName,true)];
let source = stationName, packet, job = 0, importing = false, pending = false;
let brush = "", stroke, lastPoint, exporting = false;
const dot = document.createElement("div");
dot.id = "dot"; dot.hidden = true;
el("surface").append(dot);
for (const button of all("[data-icon]")) icon(button, button.dataset.icon);
for (const id of ["receiver","postcards"]) el(id).hash = new URLSearchParams(station).toString();
for (const dialog of all("dialog")) dialog.querySelector(".icon").onclick = () => dialog.close();
el("learn").onclick = () => el(el("studio").hidden ? "flight" : "about").showModal();

function error(message = "") {
  el("error").hidden = !message;
  el("error").textContent = message;
}
function report(text) {
  el("status").textContent = text;
}
function controls() {
  el("undo").disabled = !past.length;
  el("redo").disabled = !future.length;
  el("save").disabled = el("play").disabled = el("seek").disabled = pending || !packet || !!stroke;
  el("png").disabled = pending || !!stroke;
  el("print").disabled = exporting || el("save").disabled;
  document.body.classList.toggle("busy",pending);
}
function render(preview = layers) {
  display(photo,preview,mix,mono);
  layerButtons.forEach((button,i) => {
    display(button.querySelector("canvas"),preview,i,mono);
    press(button,mix === i);
  });
  el("source").textContent = source;
  el("source").title = source;
  controls();
}
function choose(value) {
  if (stroke) return;
  mix = value;
  el("blend").value = Math.round(value*100);
  el("balance").textContent = value === 0 ? "100% A" : value === 1 ? "100% B" :
    Math.round(100-value*100) + "% A  /  " + Math.round(value*100) + "% B";
  edit = value < .5 ? 0 : 1;
  el("edit-title").textContent = "Edit " + (edit ? "B" : "A");
  el("preset").value = edit ? "orbit" : "coast";
  el("help").textContent = mix === edit ? "Drop a photo onto the spectrogram or select a brush to draw." :
    "An edit isolates the louder channel. Choose A or B to set the editing target.";
  player.blend(value);
  render();
}

function remember() {
  past.push({layers, source, edit});
  if (past.length > 40) past.shift();
  future.length = 0;
}
function restore(stack, other) {
  if (!stack.length || stroke) return;
  other.push({layers,source,edit});
  ({layers, source, edit} = stack.pop());
  choose(edit);
  encode();
}
el("undo").onclick = () => restore(past,future);
el("redo").onclick = () => restore(future,past);

function change(layer, description) {
  if (stroke) return;
  remember();
  layers = layers.slice();
  layers[edit] = layer;
  source = description;
  const preset = el("preset").value;
  choose(edit);
  el("preset").value = preset;
  encode();
}
function encode() {
  player.stop();
  pending = true; importing = false; packet = null;
  error(); controls(); report("Developing…");
  worker.postMessage({id: ++job, layers});
}
function failure(message) {
  pending = false;
  importing = false;
  if (!packet) encode();
  else { report("Decoded from WAV"); controls(); }
  error(message);
}
worker.onmessage = ({data}) => {
  if (data.id !== job) return;
  if (data.error) {
    if (importing) return failure(data.error);
    pending = false; packet = null;
    report("Preview only"); error(data.error); controls();
    return;
  }
  const opened = Boolean(importing);
  if (importing) {
    remember();
    source = importing;
    importing = false;
    edit = 0;
  }
  pending = false;
  packet = data;
  layers = data.layers;
  player.load(data.samples);
  report("Decoded from WAV");
  if (opened) choose(0);
  else render();
};
worker.onerror = () => {
  packet = null; pending = false; controls(); report("Preview only");
  error("The audio worker stopped. Reload this page to start it again.");
};

el("blend").oninput = event => choose(event.target.valueAsNumber/100);
layerButtons.forEach((button,i) => { button.onclick = () => choose(i); });
el("tint").onclick = () => { mono = !mono; press(el("tint"),mono); render(); };

function download(blob, name) {
  if (!blob) return error("Could not save this file.");
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href),30000);
}
el("save").onclick = () => {
  if (packet) download(new Blob([packet.wav],{type:"audio/wav"}),"murmurarium-stereo.wav");
};
el("print").onclick = async () => {
  if (exporting || !packet) return;
  try {
    exporting = true; controls(); error();
    download(await offlinePlayer(layers),"double-exposure.html");
  } catch {
    error("Could not load the player template. Reconnect to the studio or save the WAV.");
  } finally { exporting = false; controls(); }
};
el("png").onclick = () => {
  const frame = document.createElement("canvas");
  frame.width = W*6; frame.height = H*6;
  const ctx = frame.getContext("2d");
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(photo,0,0,frame.width,frame.height);
  frame.toBlob(blob => download(blob,"spectrogram.png"));
};

async function openFile(file, isWav) {
  if (!file || stroke) return;
  if (file.size > (isWav ? 4 : 12)*1024*1024) {
    return error(isWav ? "Use a darkroom WAV under 4 MiB." : "Choose an image under 12 MiB.");
  }
  const id = ++job, target = edit;
  pending = true; importing = false;
  player.stop(); error(); report("Reading file…"); controls();
  try {
    if (isWav) {
      const wav = await file.arrayBuffer();
      if (job !== id) return;
      importing = file.name;
      worker.postMessage({id, wav}, [wav]);
    } else {
      if (!["image/png","image/jpeg","image/webp"].includes(file.type)) throw new Error();
      const bitmap = await createImageBitmap(file);
      try {
        if (job !== id) return;
        const ctx = paper();
        const scale = Math.max(W/bitmap.width,H/bitmap.height);
        const w = bitmap.width*scale, h = bitmap.height*scale;
        ctx.imageSmoothingQuality = "high";
        ctx.drawImage(bitmap,(W-w)/2,(H-h)/2,w,h);
        edit = target;
        change(luminance(ctx),"Imported photo · " + file.name);
      } finally { bitmap.close(); }
    }
  } catch {
    if (job === id) failure(isWav ? "Could not read that WAV." : "Choose a valid PNG, JPEG or WebP.");
  }
}
for (const [button,field] of [["open","file"],["upload","image"]]) {
  el(button).onclick = () => el(field).click();
  el(field).onchange = event => {
    openFile(event.target.files[0],field === "file");
    event.target.value = "";
  };
}
window.addEventListener("dragover",event => event.preventDefault());
window.addEventListener("drop",event => {
  event.preventDefault();
  if (el("studio").hidden || document.querySelector("dialog[open]")) return;
  const file = event.dataTransfer.files[0];
  if (file) openFile(file,/\.wav$/i.test(file.name));
});

el("negative").onclick = () => change(layers[edit].map(x=>255-x),"Inverted brightness");
el("clear").onclick = () => change(new Uint8Array(W*H),"Blank image");
el("generate").onclick = () => {
  const scene = el("preset").value;
  const seed = stationName + "." + ++variation;
  const layer = ["iris","waves"].includes(scene) ? contours(seed,scene === "iris") : landscape(seed,scene === "orbit");
  change(layer,el("preset").selectedOptions[0].textContent + " · " + variation + " / " + stationName);
};
el("letter").onclick = () => el("words").showModal();
el("words").querySelector("form").onsubmit = event => {
  event.preventDefault();
  const text = el("phrase").value.trim();
  if (!text) return el("phrase").focus();
  const ctx = paper(layers[edit]);
  ctx.font = '700 42px "Space Grotesk", sans-serif';
  const y = {top:28,center:64,bottom:100}[el("align").value];
  ctx.textAlign = "center"; ctx.textBaseline = "middle";
  ctx.lineWidth = 4; ctx.lineJoin = "round";
  ctx.strokeStyle = "black"; ctx.fillStyle = "white";
  ctx.strokeText(text,W/2,y,W-16); ctx.fillText(text,W/2,y,W-16);
  el("words").close();
  change(luminance(ctx),"Text exposure");
};

const size = el("size");
size.oninput = () => size.style.setProperty("--position",(size.valueAsNumber-1)*100/19+"%");
size.oninput();
for (const b of all("[data-tool]")) b.onclick = () => {
  if (stroke) return;
  brush = brush === b.dataset.tool ? "" : b.dataset.tool;
  for (const item of all("[data-tool]")) press(item,item.dataset.tool === brush);
  photo.classList.toggle("paint",!!brush);
  el("size-row").hidden = !brush;
  photo.tabIndex = brush ? 0 : -1;
  dot.hidden = true;
  if (brush) choose(edit);
};
function mark(x,y) {
  const ctx = stroke;
  ctx.lineWidth = size.valueAsNumber;
  ctx.lineCap = "round";
  ctx.strokeStyle = brush === "paint" ? "white" : "black";
  ctx.beginPath(); ctx.moveTo(...(lastPoint || [x+.001,y])); ctx.lineTo(x,y); ctx.stroke();
  lastPoint = [x,y];
  display(photo,edit ? [layers[0],luminance(ctx)] : [luminance(ctx),layers[1]],edit,mono);
}
function begin() {
  if (!brush || stroke || pending) return false;
  player.stop(); choose(edit);
  stroke = paper(layers[edit]); lastPoint = null;
  report("Drawing"); controls();
  return true;
}
function finish() {
  if (!stroke) return;
  const result = luminance(stroke);
  stroke = null;
  change(result,"Hand drawn · " + (edit ? "B" : "A"));
}
function pointer(event) {
  const rect = photo.getBoundingClientRect();
  mark((event.clientX-rect.left)*W/rect.width, (event.clientY-rect.top)*H/rect.height);
}
photo.onpointerdown = event => {
  if (!event.isPrimary || event.button !== 0 || !begin()) return;
  dot.hidden = true;
  photo.setPointerCapture(event.pointerId);
  pointer(event);
};
photo.onpointermove = event => { if (stroke && event.isPrimary) pointer(event); };
photo.onlostpointercapture = finish;
let cursorX = W/2, cursorY = H/2;
photo.onblur = () => { dot.hidden = true; };
photo.onkeydown = event => {
  if (!brush) return;
  const delta = event.shiftKey ? 8 : 1;
  if (event.key === "ArrowUp") cursorY -= delta;
  else if (event.key === "ArrowDown") cursorY += delta;
  else if (event.key === "ArrowLeft") cursorX -= delta;
  else if (event.key === "ArrowRight") cursorX += delta;
  else if (event.key === "Enter") {
    if (begin()) { mark(cursorX+.5,cursorY+.5); finish(); }
  } else return;
  event.preventDefault();
  cursorX = Math.max(0, Math.min(W-1,cursorX));
  cursorY = Math.max(0, Math.min(H-1,cursorY));
  dot.hidden = false;
  dot.style.left = (cursorX+.5)/W*100+"%";
  dot.style.top = (cursorY+.5)/H*100+"%";
};
window.addEventListener("keydown",event => {
  if (el("studio").hidden || stroke || event.altKey || event.repeat || document.querySelector("dialog[open]") ||
      event.target.matches("input,select,textarea")) return;
  const key = event.key.toLowerCase();
  if (event.metaKey || event.ctrlKey) {
    if (key !== "z") return;
    el(event.shiftKey ? "redo" : "undo").click();
  } else if (key === "a" || key === "b") choose(key === "b" ? 1 : 0);
  else if (key === " " && !event.target.matches("button,a")) el("play").click();
  else return;
  event.preventDefault();
});
choose(0);
encode();

initPlanets({
  stop: () => { finish(); player.stop(); },
  download,
  transfer(images, title) {
    remember();
    layers = layers.map((layer,i) => images[i] ?? layer);
    source = title;
    choose(images[0] ? 0 : 1);
    encode();
  },
});
