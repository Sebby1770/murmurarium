import { asset } from "./assets.js";
import { RAD, limit } from "./worlds.js";

// Equirectangular maps by Solar System Scope (CC BY 4.0). See planets/README.md.
// The renderer traces parallel camera rays against a sphere and an inclined
// ring plane. Each pixel has an actual surface normal, even without WebGL.
const maps = new Map();
function texture(name) {
  if (!maps.has(name)) {
    const image = new Image();
    image.src = asset("planets/" + name + ".jpg");
    maps.set(name, image.decode().then(() => {
      const canvas = document.createElement("canvas");
      canvas.width = 2048;
      canvas.height = 1024;
      const ctx = canvas.getContext("2d");
      ctx.drawImage(image,0,0,2048,1024);
      return ctx.getImageData(0,0,2048,1024).data;
    }).catch(err => { maps.delete(name); throw err; }));
  }
  const ready = maps.get(name);
  maps.delete(name); maps.set(name,ready);
  if (maps.size > 5) maps.delete(maps.keys().next().value);
  return ready;
}

export function loadMaps(world) {
  const names = [world.map];
  if (world.id === "earth") names.push("earth_nightmap","earth_clouds");
  if (world.id === "venus") names.push("venus_surface");
  return Promise.all(names.map(texture));
}

function dust(radius, ice) {
  if (ice) {
    for (const band of [1.52,1.59,1.65,1.72,1.75,1.84,1.91,1.97]) {
      if (Math.abs(band-radius) < .005) return band > 1.9 ? .46 : .19;
    }
    return 0;
  }
  // Bands are illustrative. Separate the translucent inner ring, bright
  // middle ring and fainter outer ring with a distinct Cassini Division.
  const r = radius;
  if (r < 1.205 || r > 2.31) return 0;
  let opacity = r < 1.51 ? .21 : r < 1.94 ? .88 : r < 2.02 ? .073 : r < 2.245 ? .63 : .44;
  if (r > 2.255 && r < 2.266) opacity *= .08;
  const grains = Math.sin(r*3119)*.048 + Math.cos(r*703)*.07 + Math.cos(r*103)*.054;
  opacity *= 1 + grains + .044*Math.sin(r*142) + .066*Math.sin(r*31);
  if (r < 1.52) opacity *= .9 + .35*Math.sin(r*86);
  return limit(opacity,0,1);
}

function ringTable(ice) {
  const values = new Float32Array(8192);
  for (let i=0;i<values.length;i++) values[i] = dust(i/3200,ice);
  return values;
}
const saturn = ringTable(false), uranus = ringTable(true);

export function radiusFactor(world) {
  return world.id === "saturn" ? 2.38 : world.id === "uranus" ? 2.04 : 1.055;
}

export function renderGlobe(canvas, world, view, maps, radius) {
  const width = canvas.width, height = canvas.height;
  const ctx = canvas.getContext("2d");
  const frame = ctx.createImageData(width,height);
  const rgba = frame.data;
  const ice = world.id === "uranus", rings = world.rings;
  const [map, night, clouds] = maps;
  const base = view.layer === "surface" ? night : map;
  const earth = world.id === "earth", displayNight = view.layer === "night";
  const ring = ice ? uranus : saturn;
  const [red,green,blue] = world.tone;
  const pitch = view.lat*RAD, roll = view.roll*RAD;
  const cp = Math.cos(pitch), sp = Math.sin(pitch);
  const cr = Math.cos(roll), sr = Math.sin(roll);
  const nx = -sr*cp, ny = cr*cp, nz = sp;
  const horizontal = view.lon/360 + .5;
  const noAtmosphere = world.id === "mercury";
  const lightX = -.744, lightY = .402, lightZ = .5336;
  const lightDotAxis = lightX*nx + lightY*ny + lightZ*nz;
  const bound = radius * radiusFactor(world) + 3;
  const x0 = Math.max(0,Math.floor(width/2-bound)), x1 = Math.min(width,width-x0);
  const y0 = Math.max(0,Math.floor(height/2-bound)), y1 = Math.min(height,height-y0);
  const inv = 1/radius;
  const sat = world.id === "saturn";
  for (let row=y0; row<y1; ++row) {
    const y = (height/2-row-.5)*inv;
    for (let col=x0, i=4*(row*width+x0); col<x1; ++col,i+=4) {
      const x = (col+.5-width/2)*inv, d2 = x*x+y*y;
      const disk = d2 < 1;
      const z = disk ? Math.sqrt(1-d2) : 0;
      const plane = x*nx + y*ny;
      const lit = x*lightX+y*lightY;
      let r=0, g=0, b=0, a=0;
      if (disk) {
        const v = plane + z*nz;
        const u = x*cr + y*sr, depth = z*cp+(x*sr-y*cr)*sp;
        const tx = (Math.floor((horizontal + Math.atan2(u,depth)/(Math.PI*2))*2048) & 2047);
        const ty = limit(Math.floor((.5-Math.asin(limit(v,-1,1))/Math.PI)*1024),0,1023);
        const index = (ty*2048+tx)*4;
        const light = displayNight ? -.7 : lit+z*lightZ;
        let shade = .048 + 1.069*Math.sqrt(Math.max(0, light+.015));
        if (rings && light>0 && v*lightDotAxis<0) {
          const t = -v/lightDotAxis;
          const distance = 1+t*t+2*light*t;
          if (distance < 5.36) shade *= 1-.87*ring[Math.floor(Math.sqrt(distance)*3200)];
        }
        const limb = (1-z)**3;
        const rim = noAtmosphere ? 0 : limb*(.10+.48*Math.max(0,light));
        const dusk = .035 + .13*Math.max(0,light);
        const fill = earth ? .012 : .025;
        r=base[index]; g=base[index+1]; b=base[index+2];
        if (earth) {
          const cloud = view.layer === "clear" ? 0 : clouds[index]/255;
          r += (255-r)*cloud; g += (255-g)*cloud; b += (255-b)*cloud;
          const city = limit(-light*4,0,1);
          r = r*shade + city*night[index]*1.35;
          g = g*shade + city*night[index+1]*1.3;
          b = b*shade + city*night[index+2]*1.3;
        } else {
          // Enhance low-contrast cloud bands while keeping the map's color.
          if (sat) {
            const contrast = .82 + .0018*(r+g-335);
            r *= 1.03*contrast; g *= .965*contrast; b *= .86*contrast;
          }
          r*=shade; g*=shade; b*=shade;
        }
        const haze = rim + (1-z)*dusk*.35;
        r += red*haze + 4; g += green*haze + 5; b += blue*haze + 255*fill;
        a = limit((1-d2)*radius*.5+.48,0,1);
      } else if (!noAtmosphere && d2<1.25) {
        a = (.16+.59*Math.max(0,lit))*Math.exp(-(d2-1)*39);
        r=red; g=green; b=blue;
      }
      if (rings && Math.abs(nz)>.0001) {
        const planeZ = -plane/nz;
        const rr = d2 + planeZ*planeZ;
        if ((!disk || planeZ > z) && rr>1.43 && rr<5.35) {
          const radiusAt = Math.sqrt(rr);
          const coverage = ring[Math.floor(radiusAt*3200)];
          if (coverage>0) {
            const sunlight = lit+planeZ*lightZ;
            const shadow = sunlight<0 ? limit((rr-sunlight*sunlight-.965)*16,0,1) : 1;
            const light = (.22+.78*shadow) * (.62+.47*Math.abs(lightDotAxis));
            const color = (ice ? .94 : .55 + .39*coverage + .08*Math.cos(radiusAt*118))*light;
            const opacity = limit(coverage*(1.15-.29*Math.abs(nz)),0,1);
            const background = a*(1-opacity);
            a = opacity + background;
            r = (r*background + (ice?184:255)*color*opacity)/a;
            g = (g*background + (ice?224:222)*color*opacity)/a;
            b = (b*background + (ice?243:186)*color*opacity)/a;
          }
        }
      }
      rgba[i]=r; rgba[i+1]=g; rgba[i+2]=b; rgba[i+3]=a*255;
    }
  }
  ctx.putImageData(frame,0,0);
}

export function frameRadius(width,height,world,view) {
  const bound = radiusFactor(world);
  const expansion = world.rings ? Math.sqrt(1-(Math.cos(view.roll*RAD)*Math.cos(view.lat*RAD))**2) : 1;
  return Math.min(width/(2*bound),height/(2*Math.max(1.07,bound*expansion))) * view.zoom;
}

// Static stellar dust is drawn only on resize. No network or animation loop.
export function stars(canvas) {
  const ctx = canvas.getContext("2d");
  const w = canvas.width, h = canvas.height;
  let n = 290863;
  const random = () => ((n=Math.imul(1664525,n)+1013904223>>>0) / 4294967296);
  ctx.fillStyle="#06090f"; ctx.fillRect(0,0,w,h);
  const seed = Float32Array.from({length:256*256},random);
  const noise = (x,y) => {
    const u=Math.floor(x), v=Math.floor(y), i=(v&255)*256+(u&255);
    const fx=(x-u)**2*(3-2*(x-u)), fy=(y-v)**2*(3-2*(y-v));
    const j=(i+1)&65535, k=(i+256)&65535, m=(j+256)&65535;
    return (seed[i]*(1-fx)+seed[j]*fx)*(1-fy)+(seed[k]*(1-fx)+seed[m]*fx)*fy;
  };
  const dust = document.createElement("canvas");
  dust.width=540; dust.height=280;
  const dc=dust.getContext("2d"), pixels=dc.createImageData(dust.width,dust.height);
  for(let i=0;i<pixels.data.length;i+=4) {
    const x=(i/4)%540, y=Math.floor(i/2160);
    let value=0, k=.011;
    for (const amplitude of [1,.57,.32,.2,.14,.09]) {
      value+=(noise(x*k,y*k)-.5)*amplitude;
      k*=2.24;
    }
    const proximity = Math.exp(-(((y-277+.56*x+value*78)/67)**2));
    const alpha = Math.max(0,.64+value)*proximity;
    pixels.data[i]=52+12*value; pixels.data[i+1]=74; pixels.data[i+2]=103; pixels.data[i+3]=alpha*96;
  }
  dc.putImageData(pixels,0,0);
  ctx.drawImage(dust,0,0,w,h);
  const count = Math.round(w*h/390);
  for(let i=0;i<count;i++) {
    const x=random()*w, y=random()*h;
    const bright = random()**5;
    const size = .38+bright*.86;
    ctx.fillStyle = i%4 === 0 ? "#ffe0b5" : "#d7e6ff";
    ctx.globalAlpha = .16 + .72*random();
    ctx.beginPath();ctx.arc(x,y,size,0,Math.PI*2);ctx.fill();
    if (i%107===0) {
      const bloom = ctx.createRadialGradient(x,y,0,x,y,9);
      bloom.addColorStop(0,"#ecf8ff");bloom.addColorStop(.29,"#91b5e54d");bloom.addColorStop(1,"#6490ec00");
      ctx.fillStyle=bloom;ctx.fillRect(x-9,y-9,18,18);
    }
  }
  ctx.globalAlpha=1;
}
