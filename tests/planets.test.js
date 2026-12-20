import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { worlds, getWorld, camera, linkBudget, duration, stationAt, viewQuery } from "../web/worlds.js";
import { frameRadius, renderGlobe } from "../web/orbit-render.js";
import { beatsFor, signal } from "../web/planet-signal.js";
import { stationFromURL } from "../web/receiver.js";
import { RATE, encodeWav } from "../web/audio.js";

const saturn=getWorld("saturn"), earth=getWorld("earth");

test("all eight planets and the three alternate maps are bundled locally",async()=>{
  assert.deepEqual(worlds.map(w=>w.id),["mercury","venus","earth","mars","jupiter","saturn","uranus","neptune"]);
  for(const map of [...worlds.map(w=>w.map),"venus_surface","earth_clouds","earth_nightmap"]) {
    const file=await readFile(new URL("../web/planets/"+map+".jpg",import.meta.url));
    assert.equal(file.readUInt16BE(),0xffd8);
    assert.equal(file.readUInt16BE(file.length-2),0xffd9);
  }
  assert.ok((await readFile(new URL("../web/planets/previews.webp",import.meta.url))).includes("WEBP"));
});

test("camera links round-trip all feature layers and receiver settings",()=>{
  for(const w of worlds) {
    assert.equal(w.stops.length,2);
    for(const point of [-1,0,1]) {
      const view = camera(w,new URLSearchParams({point}));
      const q = new URLSearchParams(viewQuery(w,view));
      assert.deepEqual(camera(getWorld(q.get("planet")),q),view);
      const beacon=stationAt(w,view);
      const reception=stationFromURL(new URL("https://example.test/#"+new URLSearchParams(beacon)));
      for (const key of Object.keys(beacon)) assert.equal(reception[key],beacon[key]);
    }
  }
  assert.equal(camera(earth,new URLSearchParams("point=1")).layer,"night");
});

test("bad links cannot select arbitrary layers or escape camera limits",()=>{
  assert.equal(getWorld("../../elsewhere"),saturn);
  const view=camera(earth,new URLSearchParams("lon=-380&lat=1000&z=1e90&point=8&layer=clear"));
  assert.deepEqual([view.lon,view.lat,view.zoom,view.feature,view.layer],[-20,89,3.3,-1,"normal"]);
  assert.deepEqual(camera(earth,new URLSearchParams("lon=Infinity&point=NaN&z=")),camera(earth));
});

test("circular orbit comparison uses the difference, diagonal and sum at 0, 90 and 180 degrees",()=>{
  const a = linkBudget(earth,saturn,0), b=linkBudget(earth,saturn,90), c=linkBudget(saturn,earth,180);
  assert.ok(Math.abs(a.distance-1282.4)<1e-8);
  assert.ok(Math.abs(b.distance-Math.hypot(earth.distance,saturn.distance))<1e-8);
  assert.ok(Math.abs(c.distance-1581.6)<1e-8);
  assert.ok(Math.abs(a.ratio*c.ratio-1)<1e-8);
  assert.equal(duration(a.seconds),"01:11:18");
  assert.equal(duration(3599.8),"01:00:00");
});

test("planetary scores are repeatable, bounded eight-second WAV loops with distinct rhythms",()=>{
  for (const w of worlds) {
    const samples = signal(w,camera(w));
    assert.equal(samples.length,RATE*8);
    assert.ok(samples.every(sample=>Math.abs(sample)<1));
    assert.ok(samples.some(sample=>sample>.25));
    assert.ok(Math.abs(samples[0]-samples.at(-1))<.08);
    assert.equal(encodeWav(samples).byteLength,44+RATE*16);
  }
  const view=camera(earth);
  assert.deepEqual(signal(earth,view),signal(earth,view));
  assert.notDeepEqual(signal(earth,view),signal(earth,{...view,lon:80}));
  assert.ok(beatsFor(saturn)>beatsFor(getWorld("venus")));
});

test("the projected ring is visible when tilted and disappears edge-on",()=>{
  const width=281, height=141;
  const image=new Uint8ClampedArray(width*height*4);
  const ctx={createImageData:()=>({data:image}), putImageData:()=>{}};
  const canvas={width,height,getContext:()=>ctx};
  const texture=new Uint8ClampedArray(2048*1024*4).fill(180);
  function render(w,lat) {
    image.fill(0);
    const view={...camera(w),lat,roll:0};
    renderGlobe(canvas,w,view,[texture],frameRadius(width,height,w,view));
  }
  const alpha=(x,y)=>image[((y+70)*width+x+140)*4+3];
  render(saturn,30);
  assert.equal(alpha(0,0),255);
  assert.ok(alpha(100,0)>160);
  assert.equal(alpha(0,69),0);
  render(saturn,0);
  assert.equal(alpha(100,0),0);
  assert.equal(alpha(0,0),255);
  assert.ok(image[((70*width)+110)*4] > image[((70*width)+170)*4]);
});
