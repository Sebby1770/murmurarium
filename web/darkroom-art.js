import { WIDTH as W, HEIGHT as H } from "./darkroom-codec.js";
import { display } from "./darkroom-palette.js";

export function paper(layer) {
  const canvas = document.createElement("canvas");
  canvas.width = W; canvas.height = H;
  const ctx = canvas.getContext("2d", {willReadFrequently: true});
  if (layer) display(canvas, [layer, layer], 0, true);
  return ctx;
}

export function luminance(ctx) {
  const {data} = ctx.getImageData(0, 0, W, H);
  const out = new Uint8Array(W * H);
  for (let i = 0; i < out.length; i++) {
    out[i] = Math.round((data[4*i]*.2126 + data[4*i+1]*.7152 + data[4*i+2]*.0722) * data[4*i+3]/255);
  }
  return out;
}

function randomSource(seed) {
  let n = 48271;
  for (const c of seed) n = Math.imul(n ^ c.codePointAt(0), 16777619);
  return () => {
    n = (Math.imul(n, 1664525) + 1013904223) >>> 0;
    return n / 4294967296;
  };
}

const gray = (v) => "rgb(" + [v,v,v].join(",") + ")";
export function landscape(seed, night = false) {
  const random = randomSource(seed + (night ? "night" : "day"));
  const ctx = paper();
  function line(points, v, width = 1, closed = false) {
    ctx.beginPath();
    for (const p of points) ctx.lineTo(...p);
    if (closed) { ctx.fillStyle = gray(v); ctx.fill(); }
    else { ctx.lineWidth = width; ctx.strokeStyle = gray(v); ctx.stroke(); }
  }
  function rect(x, y, w, h, v) {
    ctx.fillStyle = gray(v); ctx.fillRect(x,y,w,h);
  }
  function disk(x, y, r, value) {
    ctx.fillStyle = gray(value);
    ctx.beginPath(); ctx.arc(x,y,r,0,2*Math.PI); ctx.fill();
  }
  const sun = Math.round((night ? 89 : 193) + random()*16);
  const sky = ctx.createLinearGradient(0,0,0,90);
  sky.addColorStop(0, gray(night ? 6 : 30));
  sky.addColorStop(.53, gray(night ? 46 : 136));
  sky.addColorStop(1, gray(night ? 160 : 228));
  ctx.fillStyle = sky; ctx.fillRect(0,0,W,H);
  for (let i=0; i < (night ? 330 : 85); ++i) {
    const x = Math.floor(random()*W), y = Math.floor(random()*63);
    rect(x,y,1,1,85+random()*160);
    if (i % 31 === 0) { rect(x-1,y,3,1,178); rect(x,y-1,1,3,198); rect(x,y,1,1,255); }
  }
  if (night) {
    const rings = (behind) => {
      for (const r of [46,48,51,57,59,64]) {
        ctx.strokeStyle = gray(90 + r * 2); ctx.lineWidth = r === 51 ? 3 : .65;
        ctx.beginPath(); ctx.ellipse(sun,48,r,r*.24,-.3,behind ? Math.PI : 0,behind ? 2*Math.PI : Math.PI);
        ctx.stroke();
      }
    };
    rings(true);
    disk(sun,48,34,252);
    const shade = ctx.createRadialGradient(sun+22,64,4,sun+22,64,56);
    shade.addColorStop(0,gray(5)); shade.addColorStop(.7,gray(65)); shade.addColorStop(1,gray(234));
    ctx.fillStyle = shade; ctx.beginPath(); ctx.arc(sun+1,49,33,0,Math.PI*2); ctx.fill();
    rings(false);
    for (const [x,y] of [[197,31],[218,44],[37,18]]) {
      line([[x+26,y-13],[x,y]],164,.6); rect(x,y,2,1,247);
    }
  } else {
    disk(sun,57,38,246);
    for (let i=0; i<5; i++) rect(sun-39,54+i*6,79,.7+i*.22,151+i*5);
    for (let i=0; i<49; i++) {
      const y = Math.floor(random()*51+18), x = Math.floor(random()*W);
      rect(x,y,random()*32,.4 + random()*.7,144+y*.88);
    }
    for (const [x,y] of [[108,33],[120,27],[124,40],[135,32],[115,42]]) {
      line([[x-4,y-2],[x-1,y-1],[x,y+1],[x+2,y-1],[x+5,y-2]],16,1);
    }
  }

  const horizon = 89;
  for (let layer=0; layer<4; layer++) {
    const pts = [[0,horizon]];
    let jitter = 0;
    for (let x=0; x<=W; ++x) {
      const exponent = Math.min(1, Math.abs((sun-x)/103));
      jitter = jitter*.89 + (random()-.5)*4;
      const y = 79+layer*5 - exponent*(19-layer*3 + Math.cos(x/12+layer*8)*7 + Math.sin(x/5+layer)*3) + jitter;
      pts.push([x, Math.min(horizon,y)]);
    }
    line([...pts,[W,horizon]],(night ? 111 : 153)-layer*(night ? 26 : 34),1,true);
  }
  for (let y=horizon; y<H; y++) {
    const depth = (y-horizon) / (H-horizon);
    rect(0,y,W,1,(1-depth)*(night ? 90 : 140)+15);
    for (let i=0; i<36; i++) {
      const x = random()*W;
      rect(x,y,random()*15,.6,random()*80+5);
    }
    const span = (1-depth)*28 + 5;
    for (let i=0; i<8; i++) {
      const x = sun+(random()-.5)*span*2;
      rect(x,y,random()*span*.6,.85,125+random()*128);
    }
  }
  if (night) ctx.setTransform(-1,0,0,1,W,0);
  const rocks = [[0,61],[20,69],[45,69],[60,78],[78,78],[90,89],[113,96],[121,101],[105,104],[65,102],[49,113],[0,121]];
  line(rocks,12,1,true);
  for (let i=0; i<17; i++) {
    const x = Math.floor(random()*83), y = Math.floor(70+x*.35+random()*13);
    line([[x,y],[x+6,y+1],[x+10,y+4]],35,.85);
  }
  // A coastal relay mast, taut guy wires and a cabin on the headland.
  for (let i=0; i<6; i++) {
    const y = 26+i*8, w = 1+i*1.35;
    line([[64-w,y],[64+w+1,y+8],[64-w-1,y+8],[64+w,y]],4,.95);
  }
  line([[55,79],[64,16],[73,79]],6,1.65);
  line([[37,74],[64,30],[91,91]],6,.65);
  rect(59,28,11,2,9); rect(61,22,7,1,8); rect(63,16,2,13,8); disk(64,15,1.6,255);
  rect(34,66,18,10,6); line([[31,66],[41,60],[54,66]],4,1,true); rect(45,69,4,3,234);
  for (let i=0; i<34; i++) {
    const x = Math.floor(random()*34), y = 65+.23*x, h = random()*26+7;
    line([[x,y-h],[x-h*.14,y+5],[x+h*.14,y+5]],8,1,true);
  }
  for (let i=0; i<29; i++) {
    const x = Math.floor(226+random()*64), h = random()*(x-214)*.55;
    const y = 112-(x-226)*.32;
    line([[x,y-h],[x-h*.19,y+8],[x+h*.19,y+8]],12,1,true);
  }
  line([[154,128],[228,109],[W,86],[W,H]],6,1,true);
  line([[0,110],[52,117],[132,H],[0,H]],4,1,true);
  return luminance(ctx);
}

export function contours(seed, petals = false) {
  const ctx = paper(), random = randomSource(seed);
  const phase = random()*Math.PI, lobes = Math.floor(4 + random()*6);
  for (let i=0; i<60; ++i) {
    ctx.beginPath();
    for (let j=0; j<=1200; ++j) {
      const t = j/1200;
      if (petals) {
        const a = t*2*Math.PI, r = 7+1.42*i + (4+i/4)*Math.sin(lobes*a+.13*i+phase);
        ctx.lineTo(W/2 + r*Math.cos(a)*1.32, H/2 + r*Math.sin(a)*.65);
      } else {
        const y = Math.cos(16*t+.06*i+phase)*22 + Math.sin(30*t-.05*i)*11;
        ctx.lineTo(t*W, 21+1.43*i + (y-12)*Math.sin(Math.PI*t));
      }
    }
    ctx.lineWidth = .8; ctx.strokeStyle = gray(82+170*(1-Math.abs(1-i/30))); ctx.stroke();
  }
  return luminance(ctx);
}
