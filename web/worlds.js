// Equatorial diameters (km), mean distances from the Sun (million km),
// orbital periods (Earth days), rotation periods (hours), mean temperatures (°C).
// NASA Planetary Fact Sheet. Texture orientations are illustrative.
export const worlds = [
  {
    name:"Mercury", type:"Terrestrial", diameter:4879, distance:57.9, orbit:88, spin:1407.6, temp:167,
    map:"mercury", tone:[218,198,168], view:[-38,19,4],
    description:"The smallest planet wears its history in craters. One sunrise to the next takes two trips around the Sun.",
    stops:[
      ["Impact basins","Asteroid strikes carved the largest basins. Caloris spans roughly 1,550 km, nearly a third of Mercury’s diameter.",150,32,2],
      ["Polar shadows","Near the poles, deep crater floors can remain in permanent shadow. Some may hold water ice.",-50,79,1.65],
    ],
  },{
    name:"Venus", type:"Terrestrial", diameter:12104, distance:108.2, orbit:224.7, spin:-5832.5, temp:464,
    map:"venus_atmosphere", tone:[255,193,117], view:[48,9,-6],
    description:"A thick blanket of carbon dioxide traps heat beneath the clouds. Venus is hotter than Mercury despite orbiting farther out.",
    stops:[
      ["Cloud deck","Sulfuric acid clouds hide the landscape. Winds near the cloud tops can reach 360 km/h.",30,19,1.5],
      ["Surface map","Look beneath the clouds in this false-color view. Broad volcanic plains stretch across the surface.",-72,-10,1.65,"surface"],
    ],
  },{
    name:"Earth", type:"Terrestrial", diameter:12756, distance:149.6, orbit:365.2, spin:23.9, temp:15,
    map:"earth_daymap", tone:[90,171,255], view:[26,14,14],
    description:"Our ocean covers about 71% of the surface. From orbit, the line between daylight and darkness moves across it every day.",
    stops:[
      ["Pacific Ocean","A broad stretch of open ocean fills the view between Asia and the Americas. This view lifts the cloud layer.",-154,1,1.22,"clear"],
      ["City lights","Lights cluster along coastlines and rivers. The night map combines observations from many different nights.",24,31,1.52,"night"],
    ],
  },{
    name:"Mars", type:"Terrestrial", diameter:6792, distance:228, orbit:687, spin:24.6, temp:-65,
    map:"mars", tone:[255,148,93], view:[-85,2,17],
    description:"A day on Mars lasts a little over 24 hours. Beyond its rust-colored plains lie immense canyons and extinct volcanoes.",
    stops:[
      ["Valles Marineris","This enormous canyon system cuts east to west near the equator. On Earth it would span much of the United States.",-64,-13,2.5],
      ["Olympus Mons","The largest volcano in the Solar System rises from the western edge of the Tharsis region.",-134,18,2.6],
    ],
  },{
    name:"Jupiter", type:"Gas giant", diameter:142984, distance:778.5, orbit:4331, spin:9.9, temp:-110,
    map:"jupiter", tone:[255,193,141], view:[-27,4,-8],
    description:"The biggest planet turns in under ten hours. Fast winds pull its clouds into bands that race in opposite directions.",
    stops:[
      ["Great Red Spot","A vast storm churns in the southern hemisphere. Measurements from Juno suggest it reaches about 500 km below the cloud tops.",-47,-20,2.2],
      ["Belts and zones","Dark belts run between bright zones. Their boundaries trace powerful jets in the atmosphere.",75,16,1.8],
    ],
  },{
    name:"Saturn", type:"Gas giant", diameter:120536, distance:1432, orbit:10747, spin:10.7, temp:-140,
    map:"saturn", tone:[255,198,137], view:[20,22,18], rings:true,
    description:"Billions of pieces of ice and rock orbit this gas giant. Its main rings are only about ten meters thick in places.",
    stops:[
      ["Cassini Division","The dark gap separates the bright B ring from the outer A ring. Tilt the view to see how its apparent width changes.",18,56,1.08],
      ["Cloud bands","Saturn’s pale stripes trace winds that can reach 500 meters per second near the equator.",-50,2,1.68],
    ],
  },{
    name:"Uranus", type:"Ice giant", diameter:51118, distance:2867, orbit:30589, spin:-17.2, temp:-195,
    map:"uranus", tone:[147,250,255], view:[28,24,71], rings:true,
    description:"This ice giant rotates almost on its side. Its poles spend long stretches of the 84-year orbit facing toward or away from the Sun.",
    stops:[
      ["Ring plane","Two families of narrow rings follow the tipped equator. The faint bands here are brightened for visibility.",45,47,1.08],
      ["Methane haze","Methane absorbs red light. Much of the light scattered back from the atmosphere is blue-green.",-94,74,1.54],
    ],
  },{
    name:"Neptune", type:"Ice giant", diameter:49528, distance:4515, orbit:59800, spin:16.1, temp:-200,
    map:"neptune", tone:[92,141,255], view:[45,-8,-20],
    description:"Sunlight takes over four hours to reach this distant ice giant. Its atmosphere has the fastest winds of any planet.",
    stops:[
      ["Wind belts","Jet streams race around Neptune. Winds here can blow more than three times as fast as those on Jupiter.",-30,17,1.7],
      ["Deep atmosphere","There is no solid floor below these clouds. The atmosphere gradually merges into hot, dense fluid.",138,-40,1.7],
    ],
  },
].map((p, index) => ({...p, index, id:p.name.toLowerCase()}));

export const getWorld = id => worlds.find(w => w.id === id) || worlds[5];
export const limit = (n, lo, hi) => Math.max(lo, Math.min(n,hi));
export const wrap = n => ((n + 180) % 360 + 360) % 360 - 180;
export const RAD = Math.PI/180;
export const fmt = n => n.toLocaleString("en-US", { maximumFractionDigits:1 });
export const years = w => w.orbit < 365 ? fmt(w.orbit) + " days" : fmt(w.orbit/365.2) + (w.id==="earth" ? " year" : " years");

export function camera(world, params = new URLSearchParams()) {
  const read = (key, fallback) => {
    const raw = params.get(key);
    return raw?.trim() && Number.isFinite(+raw) ? +raw : fallback;
  };
  const feature = read("point",-1);
  const stop = world.stops[feature];
  return {
    lon: wrap(read("lon", stop?.[2] ?? world.view[0])),
    lat: limit(read("lat", stop?.[3] ?? world.view[1]), -89, 89),
    zoom: limit(read("z", stop?.[4] ?? 1),.76,3.3),
    roll: world.view[2], feature:stop ? feature : -1,
    layer:stop?.[5] || "normal",
  };
}

export function viewQuery(world, cam) {
  const q = new URLSearchParams({planet:world.id});
  if (cam.feature >= 0) q.set("point",cam.feature);
  for (const [key,value] of [["lon",cam.lon],["lat",cam.lat],["z",cam.zoom]]) {
    q.set(key,Math.round(value*100)/100);
  }
  return q.toString();
}

// A circular-orbit teaching model, not an ephemeris.
export function linkBudget(a,b,angle) {
  const distance = Math.hypot(a.distance - b.distance*Math.cos(angle*RAD),b.distance*Math.sin(angle*RAD));
  return { distance, seconds: distance*1e6 / 299792.458, ratio:a.diameter/b.diameter };
}
export function duration(seconds) {
  const whole = Math.round(seconds);
  return [Math.floor(whole/3600), Math.floor(whole/60)%60, whole%60]
    .map(n => String(n).padStart(2,"0")).join(":");
}
export function stationAt(world, cam) {
  return {
    seed: world.name + " / " + Math.round(cam.lat) + " / " + Math.round(cam.lon) + " / " + cam.layer,
    frequency: Math.round((2.8+world.index*2.07+(cam.lat+89)/200)*1000)/1000,
    packets:12 + world.index*3, noise:.15, mode:"beacon", modulation:"fm",
  };
}
