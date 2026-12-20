import { worlds, getWorld, camera, viewQuery, limit, wrap, fmt, years } from "./worlds.js";
import { loadMaps, renderGlobe, frameRadius, stars } from "./orbit-render.js";
import { monitor } from "./planet-signal.js";
import { initPrint } from "./planet-print.js";

const el = id => document.getElementById(id);
const press = (button,on) => button.setAttribute("aria-pressed",String(on));
const features = Array.from(document.querySelectorAll("[data-point]"));

export function initPlanets({stop,transfer,download}) {
  const globe = el("globe"), sky = el("sky"), orbit = el("observatory");
  const params = new URLSearchParams(location.search);
  let world = getWorld(params.get("planet")), view = camera(world,params), maps;
  let loading = 0, timer, noticeTimer, drawing, spinFrame, spinning = false;
  const pointers = new Map();
  function notify(text) {
    clearTimeout(noticeTimer);
    el("orb-notice").textContent = text;
    el("orb-notice").hidden = false;
    noticeTimer = setTimeout(()=>{ el("orb-notice").hidden = true; },3000);
  }
  const audio = monitor(notify);
  const print = initPrint({
    download,
    send(images,title) {
      if (expanded()) tour(false);
      transfer(images,title);
      mode(false);
    },
  });

  // Update a single history entry. Keep an incoming receiver seed private
  // when the user copies a planet link.
  function saveView() {
    const query = orbit.hidden ? "view=studio" : viewQuery(world,view);
    if (location.protocol!=="file:") history.replaceState(null,"","?"+query+location.hash);
  }
  function mode(planet, initial=false) {
    if (!initial && planet===(!orbit.hidden)) return;
    el("studio").hidden = planet;
    orbit.hidden = el("share-view").hidden = !planet;
    document.body.classList.toggle("in-orbit",planet);
    el(planet ? "world-tab":"editor-tab").setAttribute("aria-current","page");
    el(planet ? "editor-tab":"world-tab").removeAttribute("aria-current");
    document.title = (planet ? world.name+" · Planets" : "Spectral darkroom")+" · Murmurarium";
    if (planet) {
      stop();
      if (!maps) select(world,view);
      else resize();
    } else {
      audio.stop();
      pauseSpin();
      pointers.clear();
      clearTimeout(timer);
    }
    if (!initial) {
      saveView();
      window.scrollTo(0,0);
    }
  }
  el("world-tab").onclick = el("add-planet").onclick = ()=>mode(true);
  el("editor-tab").onclick = ()=>mode(false);
  el("share-view").onclick = async ()=>{
    pauseSpin(); saveView();
    const base = location.protocol==="file:" ? "https://sebby1770.github.io/murmurarium/darkroom.html" : location.origin+location.pathname;
    const url = base+"?"+viewQuery(world,view);
    try {
      await navigator.clipboard.writeText(url);
      notify("View copied · "+world.name);
    } catch { window.prompt("Copy this planet view",url); }
  };

  function resize() {
    if (orbit.hidden) return;
    const scale = Math.min(devicePixelRatio,1.5,2100/sky.clientWidth);
    const width = Math.round(sky.clientWidth*scale), height = Math.round(sky.clientHeight*scale);
    if (sky.width!==width || sky.height!==height) {
      sky.width=width; sky.height=height; stars(sky);
    }
    render();
  }
  new ResizeObserver(resize).observe(orbit);
  new ResizeObserver(()=>render()).observe(globe);
  function render(moving=false) {
    cancelAnimationFrame(drawing);
    drawing = requestAnimationFrame(()=>{
      if (!maps || orbit.hidden || !globe.clientWidth) return;
      const maxSide = moving ? 560 : 1540;
      const scale = Math.min(Math.max(devicePixelRatio,1.35),2,maxSide/Math.max(globe.clientWidth,globe.clientHeight));
      const w = Math.round(globe.clientWidth*scale), h = Math.round(globe.clientHeight*scale);
      if (globe.width!==w || globe.height!==h) { globe.width=w; globe.height=h; }
      renderGlobe(globe,world,view,maps,frameRadius(w,h,world,view));
    });
  }
  function describe() {
    const feature = world.stops[view.feature];
    el("notes").textContent = feature ? feature[1] : world.description;
    globe.setAttribute("aria-label",world.name+" globe"+(feature ? " · "+feature[0] : ""));
    features.forEach((button,i)=>{
      button.querySelector("span").textContent = world.stops[i][0];
      press(button,view.feature===i);
    });
  }
  function zoomReadout() {
    globe.classList.toggle("closeup",view.zoom>1.05);
    el("home").textContent = view.zoom.toFixed(1)+"×";
    el("smaller").disabled = view.zoom<=.76;
    el("bigger").disabled = view.zoom>=3.3;
  }
  function finish() {
    clearTimeout(timer);
    el("read-view").hidden = true;
    render(); saveView();
    audio.update(world,view);
  }
  function change(lon,lat,factor=1) {
    pauseSpin();
    view.lon = wrap(view.lon+lon);
    view.lat = limit(view.lat+lat,-89,89);
    view.zoom = limit(view.zoom*factor,.76,3.3);
    zoomReadout();
    render(true);
    el("read-view").hidden = false;
    el("read-view").textContent = Math.round(view.lon)+"°  /  "+Math.round(view.lat)+"°  ·  "+view.zoom.toFixed(1)+"×";
    clearTimeout(timer);
    timer=setTimeout(finish,220);
  }
  function pauseSpin() {
    if (!spinning) return;
    spinning = false;
    cancelAnimationFrame(spinFrame);
    press(el("spin"),false);
    finish();
  }
  el("spin").onclick = ()=>{
    if (spinning) return pauseSpin();
    spinning=true;
    press(el("spin"),true);
    let last = performance.now(), elapsed = 0;
    const tilt = view.lat;
    function step(time) {
      if (time-last>40) {
        view.lon = wrap(view.lon+Math.sign(world.spin)*Math.min(time-last,120)*.013);
        elapsed += Math.min(time-last,120);
        if (world.rings) view.lat=limit(tilt+13*Math.sin(elapsed/3800),-89,89);
        last = time;
        render(true);
      }
      spinFrame=requestAnimationFrame(step);
    }
    spinFrame=requestAnimationFrame(step);
  };
  document.addEventListener("visibilitychange",()=>{ if (document.hidden) pauseSpin(); });
  el("home").onclick = ()=>point(-1);
  el("smaller").onclick = ()=>change(0,0,.8);
  el("bigger").onclick = ()=>change(0,0,1.25);
  globe.onpointerdown = event=>{
    if (event.button!==0 || pointers.size>=2) return;
    pauseSpin();
    pointers.set(event.pointerId,event);
    globe.setPointerCapture(event.pointerId);
  };
  const span = (a,b)=>Math.max(1,Math.hypot(a.clientX-b.clientX,a.clientY-b.clientY));
  globe.onpointermove = event=>{
    const old = pointers.get(event.pointerId);
    if (!old) return;
    const before = pointers.size===2 && span(...pointers.values());
    pointers.set(event.pointerId,event);
    if (before) change(0,0,span(...pointers.values())/before);
    else {
      const speed = 130/(globe.clientHeight*view.zoom);
      change((old.clientX-event.clientX)*speed,(event.clientY-old.clientY)*speed);
    }
  };
  globe.onlostpointercapture = event=>{
    pointers.delete(event.pointerId);
    if (!pointers.size) finish();
  };
  globe.addEventListener("wheel",event=>{
    if (event.ctrlKey || event.metaKey) return;
    const delta = event.deltaY*(event.deltaMode ? 16 : 1);
    if ((delta<0 && view.zoom>=3.3) || (delta>0 && view.zoom<=.76)) return;
    event.preventDefault();
    change(0,0,Math.exp(-limit(delta,-140,140)/580));
  },{passive:false});
  globe.onkeydown = event=>{
    if (event.ctrlKey || event.metaKey || event.altKey) return;
    const directions = {ArrowLeft:[-6,0],ArrowRight:[6,0],ArrowUp:[0,6],ArrowDown:[0,-6]};
    if (Object.hasOwn(directions,event.key)) change(...directions[event.key]);
    else if (event.key==="Home") point(-1);
    else if (event.key==="+" || event.key==="=") el("bigger").click();
    else if (event.key==="-") el("smaller").click();
    else return;
    event.preventDefault();
  };
  window.addEventListener("keydown",event=>{
    if (orbit.hidden || event.ctrlKey || event.altKey || event.metaKey || document.querySelector("dialog[open]")) return;
    if (event.key==="Escape" && expanded()) tour(false);
    if (/^[1-8]$/.test(event.key)) select(worlds[Number(event.key)-1]);
  });
  function point(i) {
    pauseSpin();
    view = camera(world,new URLSearchParams({point:view.feature===i ? -1 : i}));
    describe(); zoomReadout(); finish();
  }
  features.forEach((button,i)=>{ button.onclick=()=>point(i); });
  el("listen").onclick = ()=>audio.toggle(world,view);
  el("capture").onclick = ()=>{ pauseSpin(); if (maps) print.capture(world,view,maps); };
  el("compare").onclick = ()=>{ pauseSpin(); print.compare(world); };
  el("previous").onclick = ()=>select(worlds[(world.index+7)%8]);
  el("following").onclick = ()=>select(worlds[(world.index+1)%8]);
  const expanded = ()=>document.body.classList.contains("immersive");
  function tour(open) {
    document.body.classList.toggle("immersive",open);
    document.querySelector(".tour-bar").hidden = !open;
    el("expand-view").hidden = open;
    for (const outside of document.querySelectorAll("header,.story,.planets,#observatory footer")) {
      outside.inert = open;
    }
    resize();
    (open ? globe : el("expand-view")).focus({preventScroll:true});
  }
  el("expand-view").onclick = ()=>tour(true);
  el("exit-tour").onclick = ()=>tour(false);
  el("tour-audio").onclick = el("listen").onclick;
  el("tour-previous").onclick = el("previous").onclick;
  el("tour-next").onclick = el("following").onclick;

  const fleet = worlds.map((w,i)=>{
    const button = document.createElement("button");
    const preview = document.createElement("span");
    preview.className="preview";
    preview.style.backgroundPosition=(i*100/7)+"% 0";
    button.append(preview,w.name);
    button.onclick = ()=>{
      select(w);
      if (window.innerWidth<=760) window.scrollTo(0,0);
    };
    el("fleet").append(button);
    return button;
  });
  async function select(w,cam=camera(w)) {
    pauseSpin();
    clearTimeout(timer);
    const token=++loading;
    maps=null;
    world=w; view=cam;
    globe.getContext("2d").clearRect(0,0,globe.width,globe.height);
    orbit.style.setProperty("--glow",w.tone.join(","));
    el("ordinal").textContent = "0"+(w.index+1)+" / 08";
    el("classification").textContent = w.type;
    el("name").textContent = el("tour-name").textContent = w.name;
    el("diameter").textContent = fmt(w.diameter)+" km";
    el("year").textContent = years(w);
    el("temp").textContent = String(w.temp).replace("-","−")+" °C";
    el("facts").href = "https://science.nasa.gov/"+w.id+"/facts/";
    document.title = w.name+" · Planets · Murmurarium";
    fleet.forEach((button,i)=>press(button,w.index===i));
    describe(); zoomReadout();
    if (token>1) saveView();
    audio.update(world,view);
    el("read-view").hidden=true;
    el("capture").disabled = true;
    const status=el("unavailable");
    status.hidden=false;
    status.textContent="Loading map…";
    try {
      const ready = await loadMaps(w);
      if (token!==loading) return;
      maps=ready;
      status.hidden=true;
      el("capture").disabled = false;
      resize();
    } catch {
      if (token===loading) status.textContent="Map unavailable. Reselect to retry.";
    }
  }
  mode(params.get("view")!=="studio",true);
}
