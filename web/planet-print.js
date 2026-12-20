import { worlds, getWorld, camera, linkBudget, duration, fmt, RAD } from "./worlds.js";
import { loadMaps, renderGlobe, frameRadius, stars } from "./orbit-render.js";
import { paper, luminance } from "./darkroom-art.js";

function photograph(world, view, maps, width, height) {
  const target = document.createElement("canvas");
  const disk = document.createElement("canvas");
  target.width = disk.width = width;
  target.height = disk.height = height;
  stars(target);
  renderGlobe(disk,world,view,maps,frameRadius(width,height,world,view));
  target.getContext("2d").drawImage(disk,0,0);
  return target;
}

function plane(canvas) {
  const ctx = paper();
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(canvas,0,0,ctx.canvas.width,ctx.canvas.height);
  return luminance(ctx);
}

function drawOrbits(canvas, pair, angle) {
  // Fixed diagram sizes keep the inner orbit visible even for Mercury and Neptune.
  const ctx = canvas.getContext("2d");
  ctx.clearRect(0,0,340,260);
  ctx.save();
  ctx.translate(170,130);
  function disk(x,y,r,color) {
    ctx.beginPath(); ctx.arc(x,y,r,0,Math.PI*2);
    ctx.fillStyle=color; ctx.fill();
  }
  const radii = pair[0].distance < pair[1].distance ? [60,104] : [104,60];
  ctx.lineWidth=2; ctx.strokeStyle="#424e60";
  for (const r of radii) {
    ctx.beginPath(); ctx.arc(0,0,r,0,Math.PI*2); ctx.stroke();
  }
  const points = [[radii[0],0],[radii[1]*Math.cos(angle*RAD),-radii[1]*Math.sin(angle*RAD)]];
  ctx.beginPath(); ctx.moveTo(...points[0]); ctx.lineTo(...points[1]);
  ctx.strokeStyle="#ffa468"; ctx.setLineDash([6,5]); ctx.stroke();
  disk(0,0,14,"#ffb677");
  ctx.font="bold 20px sans-serif"; ctx.textAlign="center";
  points.forEach(([x,y],i) => {
    disk(x,y,16,"rgb("+pair[i].tone.join(",")+")");
    ctx.fillStyle="#091229"; ctx.fillText(i ? "B" : "A",x,y+7);
  });
  ctx.restore();
}

export function initPrint({send, download}) {
  const el = id => document.getElementById(id);
  const photo = el("photo-dialog"), duo = el("duo");
  const controls = [el("first"),el("second")];
  const angle = el("angle"), sendBoth = el("send-both");
  let pair, loaded, request = 0;

  function align() {
    const degrees = angle.valueAsNumber;
    const {seconds,distance} = linkBudget(...pair,degrees);
    el("degrees").textContent = degrees+"°";
    angle.style.setProperty("--position",degrees/1.8+"%");
    el("delay").textContent = duration(seconds);
    el("distance").textContent = fmt(distance)+" million km";
    drawOrbits(el("model"),pair,degrees);
  }
  angle.oninput = align;
  async function compare() {
    const token = ++request;
    pair = controls.map(field=>getWorld(field.value));
    const drawing = el("sizes"), ctx = drawing.getContext("2d");
    sendBoth.disabled = true;
    const [big,small] = pair.slice().sort((a,b)=>b.diameter-a.diameter);
    el("comparison").textContent = big.name+" is "+(big.diameter/small.diameter).toFixed(2)+" times as wide as "+small.name+".";
    drawing.setAttribute("aria-label", pair.map(w=>w.name).join(" and ")+" at the same scale");
    align();
    ctx.clearRect(0,0,960,344);
    try {
      const maps = await Promise.all(pair.map(loadMaps));
      if (token!==request) return;
      loaded = maps;
      // Frame both at the same scale, including space for projected rings.
      const disk = document.createElement("canvas");
      disk.width = 480; disk.height = 344;
      const views = pair.map(w=>camera(w));
      const scale = Math.min(...pair.map((w,i)=>frameRadius(480,344,w,views[i])/w.diameter));
      pair.forEach((w,i)=>{
        renderGlobe(disk,w,views[i],maps[i],w.diameter*scale);
        ctx.drawImage(disk,i*480,0);
        ctx.fillStyle="rgb("+w.tone.join(",")+")"; ctx.font="bold 24px monospace";
        ctx.fillText(i ? "B" : "A",i*480+18,36);
      });
      sendBoth.disabled = false;
    } catch {
      if (token===request) el("comparison").textContent = "Unable to load a map. Choose another pair or try again.";
    }
  }
  controls.forEach((field,i)=>{
    for (const world of worlds) field.add(new Option(world.name,world.id));
    field.onchange = ()=>{
      if (field.value===controls[1-i].value) controls[1-i].value=pair[i].id;
      compare();
    };
  });
  duo.onclose = ()=>{ request++; loaded = null; };
  sendBoth.onclick = ()=>{
    if (!loaded || sendBoth.disabled) return;
    const images = pair.map((w,i)=>plane(photograph(w,camera(w),loaded[i],864,384)));
    duo.close();
    send(images,pair.map(w=>w.name).join(" + ")+" · Planet portraits");
  };
  return {
    compare(world) {
      controls[0].value = world.id;
      controls[1].value = world.id==="earth" ? "saturn" : "earth";
      compare();
      duo.showModal();
    },
    capture(world,view,maps) {
      const portrait = el("portrait");
      const image = photograph(world,view,maps,portrait.width,portrait.height);
      const ctx = portrait.getContext("2d");
      ctx.drawImage(image,0,0);
      const title = [world.name,world.stops[view.feature]?.[0]].filter(Boolean).join(" · ");
      el("capture-title").textContent = title;
      ctx.shadowColor="black"; ctx.shadowBlur=5;
      ctx.fillStyle="#fff"; ctx.font="bold 22px sans-serif";
      ctx.fillText("Murmurarium   /   "+title,24,portrait.height-44);
      ctx.font="16px sans-serif";
      ctx.fillText("Projected map by Solar System Scope   ·   solarsystemscope.com/textures/   ·   CC BY 4.0   ·   creativecommons.org/licenses/by/4.0/",24,portrait.height-18);
      el("download-photo").onclick = ()=>portrait.toBlob(blob=>download(blob,world.id+"-portrait.png"));
      el("send-a").onclick = ()=>{ photo.close(); send([plane(image),null],title+" · A"); };
      el("send-b").onclick = ()=>{ photo.close(); send([null,plane(image)],title+" · B"); };
      photo.showModal();
    },
  };
}
