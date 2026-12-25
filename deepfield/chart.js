// Build a spiral disk once. Pan by rotating that texture and the six
// destinations together. DOM buttons keep the route keyboard navigable.
let disk,angle=0,selection=0,dragMap;
const catalogue=Choir.systems;
const flightsFor=world=>recent().filter(f=>f.mission.mode!=="ocean"&&f.mission.seed===world.seed);
const linked=world=>flightsFor(world).find(f=>f.mission.listen?.contact);
const chapters=()=>catalogue.map(w=>linked(w)?.mission).filter(Boolean);
function galaxy(){
  const c=document.createElement("canvas"),size=1280;
  c.width=c.height=size;
  const g=c.getContext("2d"),rand=Mission.random(76523);
  g.translate(size/2,size/2);
  g.globalCompositeOperation="lighter";
  function glow(x,y,r,rgb,alpha){
    const gradient=g.createRadialGradient(x,y,0,x,y,r);
    gradient.addColorStop(0,"rgba("+rgb+","+alpha+")");
    gradient.addColorStop(1,"rgba("+rgb+",0)");
    g.fillStyle=gradient;g.fillRect(x-r,y-r,r*2,r*2);
  }
  const blue="86,140,243",warm="255,177,112",rose="225,106,141";
  const jitter=()=>rand()+rand()+rand()-1.5;
  for(let i=0;i<1650;i++){
    const r=rand()**.72,a=(i%3)*2.094+r*4.8+.46*jitter();
    const x=520*r*Math.cos(a),y=520*r*Math.sin(a),tint=r<.26?warm:rand()<.16?rose:blue;
    glow(x,y,25+rand()*64,tint,(1-r*.9)*.045);
    for(let j=0;j<40;j++){
      const px=x+jitter()*85,py=y+jitter()*85,v=rand()**5;
      g.fillStyle="rgba("+tint+","+((.08+.55*v)*(1-r*.92))+")";
      g.fillRect(px,py,.6+2*v,.6+2*v);
    }
  }
  glow(0,0,258,warm,.24);glow(0,0,111,warm,.54);glow(0,0,42,"255,223,201",1);
  glow(0,0,14,"253,231,202",1);
  return c;
}
const stars=catalogue.map((world,i)=>{
  const button=document.createElement("button"),label=document.createElement("span");
  label.textContent=world.name;button.append(label);button.dataset.star=i;
  button.onclick=()=>destination(i);
  $("systems").append(button);
  return button;
});
function plotMap(){
  if(!$("atlas").open||$("galaxy-panel").hidden)return;
  const c=$("spiral"),w=c.clientWidth,h=c.clientHeight;
  if(!w||!h)return;
  const g=c.getContext("2d"),rand=Mission.random(2411);
  const density=Math.min(2,devicePixelRatio||1);
  c.width=Math.round(w*density);c.height=Math.round(h*density);g.scale(density,density);
  g.save();
  g.translate(w/2,h/2);g.scale(w*1.28,h*1.33);g.rotate(angle-.4);
  disk??=galaxy();g.drawImage(disk,-.5,-.5,1,1);
  g.restore();
  for(let i=0;i<w*h/134;i++){
    const x=rand()*w,y=rand()*h,r=.25+1.1*rand()**8;
    g.fillStyle="rgba(220,233,255,"+(.17+rand()*.64)+")";
    g.beginPath();g.arc(x,y,r,0,Math.PI*2);g.fill();
  }
  g.strokeStyle="#99bcf33d";g.lineWidth=.7;
  for(const r of [.16,.32,.44]){
    g.beginPath();g.ellipse(w/2,h/2,w*r,h*r,0,0,Math.PI*2);g.stroke();
  }
  const points=catalogue.map(({x,y})=>[
    w*(.5+((x-50)*Math.cos(angle)-(y-50)*Math.sin(angle))*.01),
    h*(.5+((x-50)*Math.sin(angle)+(y-50)*Math.cos(angle))*.01)
  ]);
  points.forEach(([x,y],i)=>{
    const b=stars[i];
    b.style.left=x+"px";b.style.top=y+"px";
    b.classList.toggle("heard",!!linked(catalogue[i]));
    b.setAttribute("aria-pressed",String(i===selection));
    if(i){
      g.strokeStyle=linked(catalogue[i])&&linked(catalogue[i-1])?"#8ff8ce":"#cee6ffae";
      g.lineWidth=1.3;g.setLineDash([3,5]);
      g.beginPath();g.moveTo(...points[i-1]);g.lineTo(x,y);g.stroke();
    }
  });
}
$("rotate").onclick=()=>{angle+=Math.PI/3;plotMap();};
$("systems").onpointerdown=e=>{
  if(e.target!==$("systems")||e.button!==0)return;
  $("systems").setPointerCapture(e.pointerId);
  dragMap={origin:e.clientX,angle};
};
$("systems").onpointermove=e=>{
  if(!dragMap||!$("systems").hasPointerCapture(e.pointerId))return;
  angle=dragMap.angle+(e.clientX-dragMap.origin)*.009;plotMap();
};
$("systems").onlostpointercapture=()=>{dragMap=null;};
new ResizeObserver(plotMap).observe($("map"));

function destination(index){
  selection=index;
  const world=catalogue[index],answered=linked(world);
  const entry=answered||flightsFor(world)[0];
  const flight=entry?.mission;
  const n=flight?progress(flight):0;
  $("chapter").textContent="0"+(index+1)+" / "+world.title;
  $("planet").textContent=world.name;
  $("dispatch").textContent=answered?"“"+answered.mission.listen.contact.answer+"”":world.story;
  $("route-status").textContent=(answered?"Answered":n?"In progress":"Unheard")+" · "+n+" / 4 stages";
  $("travel").querySelector("span").textContent=answered?(n===4?"View mission":"Resume mission"):n?"Return to receiver":"Start expedition";
  $("travel").onclick=()=>{
    $("atlas").close();
    setMission(flight||Mission.create(world.name),entry?.id);
    if(!answered||n<4)openStage(!answered&&n?1:n);
  };
  const visit=flightsFor(world).find(({mission:m})=>m.discover?.moon&&m.listen);
  const base=visit?.mission.land?.outpost;
  if(base)$("route-status").textContent+=" · "+base.crew+" crew · "+base.days+" nights";
  $("map-flight").querySelector("span").textContent=visit?
    "Fly to "+visit.mission.discover.moon.name:"Fly to the moon";
  $("map-flight").onclick=()=>{
    $("atlas").close();
    setMission(visit?.mission||Mission.create(world.name),visit?.id);
    fly();
  };
  Cosmos.scene($("world"),world.seed);
  plotMap();
}

const concert=$("concert");
const colors=["#ffb270","#87e9ff","#b4a1ff","#87f1be","#ff9dbc","#f4da82"];
let tracks=[],mix=new Set(),score,concertURL,scoreFrame,mixTimer,renderer;
function drawScore(){
  if(!score || $("mix-panel").hidden)return;
  const c=$("score"),g=c.getContext("2d"),w=c.width,h=c.height;
  const t=concert.currentTime,line=t/score.seconds*w;
  g.clearRect(0,0,w,h);
  const grad=g.createLinearGradient(0,0,w,h);
  grad.addColorStop(0,"#152539");grad.addColorStop(.58,"#0a1220");grad.addColorStop(1,"#1a2131");
  g.fillStyle=grad;g.fillRect(0,0,w,h);
  for(let i=0;i<32;i++){
    const x=i/32*(score.seconds-3)/score.seconds*w;
    g.fillStyle=i%4?"#e4efff10":"#e4efff28";g.fillRect(x,0,2,h);
  }
  for(const {hz,t:start,d,voice} of score.events){
    const x=w*start/score.seconds,y=h*(.92-.21*Math.log2(hz/52));
    const width=Math.min(d*w/score.seconds*.69,w-x),lit=t>start&&t<start+d;
    g.globalAlpha=voice<0?.35:lit?1:.74;
    g.fillStyle=voice<0?"#92adce":colors[voice];
    g.shadowColor=g.fillStyle;g.shadowBlur=lit?37:0;
    g.beginPath();g.roundRect(x,y,width,voice<0?6:12,6);g.fill();
    if(lit){g.fillStyle="#fff";g.beginPath();g.arc(x+5,y+5,5,0,Math.PI*2);g.fill();}
  }
  g.shadowBlur=0;g.globalAlpha=1;g.fillStyle="#fffb";g.fillRect(line,0,3,h);
}
function animateScore(){
  drawScore();
  if(!concert.paused)scoreFrame=requestAnimationFrame(animateScore);
}
concert.onplay=()=>{cancelAnimationFrame(scoreFrame);animateScore();};
concert.onpause=()=>cancelAnimationFrame(scoreFrame);
concert.onseeked=drawScore;
// Render in a disposable worker. A subsequent change cancels the old job,
// and the local fallback supports file viewers without worker permission.
function renderMix(plan){
  clearTimeout(mixTimer);
  renderer?.terminate();renderer=null;
  if(concertURL)URL.revokeObjectURL(concertURL);
  concert.removeAttribute("src");concert.load();
  $("recording").removeAttribute("href");
  function finish(samples){
    if(plan!==score)return;
    renderer?.terminate();renderer=null;
    concertURL=URL.createObjectURL(new Blob([samples],{type:"audio/wav"}));
    concert.src=concertURL;$("recording").href=concertURL;
  }
  mixTimer=setTimeout(()=>{
    const code="const render="+Choir.render.toString()+
      ";onmessage=e=>{const wav=render(e.data);postMessage(wav,[wav]);};";
    const url=URL.createObjectURL(new Blob([code],{type:"text/javascript"}));
    try{
      renderer=new Worker(url);
      renderer.onmessage=e=>finish(e.data);
      renderer.onerror=e=>{e.preventDefault();if(plan===score)finish(Choir.render(plan));};
      renderer.postMessage(plan);
    }catch{finish(Choir.render(plan));}
    finally{URL.revokeObjectURL(url);}
  },130);
}
function compose(){
  concert.pause();
  const ids=[...mix],bpm=$("tempo").valueAsNumber;
  [...$("tracks").children].forEach((b,i)=>{
    const on=mix.has(i);
    b.setAttribute("aria-pressed",String(on));
    b.style.setProperty("--tone",on?colors[ids.indexOf(i)]:"#bdcee6");
    b.disabled=on?mix.size===1:mix.size>=6;
  });
  $("voices").textContent=ids.length+" / 6";
  $("mix-state").textContent=mix.size>=3?"Full arrangement · All voices and bass arpeggio":"Select three voices to add a bass arpeggio.";
  if(tracks.length<3)$("mix-state").textContent="Answer "+(3-tracks.length)+" more "+(tracks.length===2?"call":"calls")+" to add a bass arpeggio.";
  score=Choir.arrange(ids.map(i=>tracks[i]),bpm);
  renderMix(score);
  drawScore();
}
$("tempo").oninput=()=>{$("speed").textContent=$("tempo").value+" BPM";};
$("tempo").onchange=compose;
function mixer(){
  // Duplicate imports and replays of the same reply count as a single voice.
  const seen=new Set();
  tracks=recent().map(e=>e.mission).filter(m=>{
    const c=m.listen?.contact;
    if(!c)return false;
    const key=Choir.voiceKey(m);
    if(seen.has(key))return false;
    seen.add(key);return true;
  });
  const demo=!tracks.length;
  if(demo){
    tracks=catalogue.slice(0,3).map((w,i)=>{
      const m={seed:w.seed,discover:{name:w.name,index:0}};
      m.listen={contact:Choir.contact(m,Choir.motif(m),Object.keys(Choir.modes)[i])};return m;
    });
  }
  $("mix-label").textContent=demo?"Preview · Three simulated voices":"Flight log / "+tracks.length+(tracks.length===1?" transmission":" transmissions");
  $("mix-guide").textContent=demo?
    "Try the score with example calls. Answer a beacon in Listen and begin descent to bring your own melody here.":
    "Mix up to six calls. Gas detections add glass tones. Rover samples place high notes across the stereo field.";
  $("tracks").replaceChildren();
  mix=new Set();
  tracks.forEach((m,i)=>{
    const b=document.createElement("button"),title=document.createElement("span"),reply=document.createElement("small");
    title.textContent=m.discover.name;
    const count=m.land?.samples?.length||0;
    reply.textContent=Choir.modes[m.listen.contact.reply][0]+" · "+(m.discover.spectrum?.gases.length?"Glass":"Bell")+(count?" +"+count:"");
    b.title=m.listen.contact.notes.map(j=>Choir.names[j]).join(" ")+" / "+count+" samples";
    b.append(title,reply);
    if(i<6)mix.add(i);
    b.onclick=()=>{
      if(mix.has(i))mix.delete(i);else mix.add(i);
      compose();
    };
    $("tracks").append(b);
  });
  $("tempo").oninput();compose();
}
function panel(music){
  stopFleet();
  $("fleet-tab").setAttribute("aria-pressed","false");
  $("fleet-tab").hidden=$("to-fleet").hidden=chapters().length!==catalogue.length;
  $("fleet-panel").hidden=true;
  $("galaxy-panel").hidden=music;$("mix-panel").hidden=!music;
  $("mix-tab").setAttribute("aria-pressed",String(music));
  $("map-tab").setAttribute("aria-pressed",String(!music));
  $("atlas").scrollTop=0;
  if(music)mixer();else{
    concert.pause();
    $("reach").textContent=$("fleet-tab").hidden?"Campaign / "+chapters().length+" of 6 answered":"All six answered / Finale unlocked";
    destination(selection);
  }
}
function openChart(music){
  document.querySelectorAll("#evidence audio").forEach(a=>a.pause());
  selection=catalogue.findIndex(w=>w.seed===current.seed);
  if(selection<0)selection=0;
  $("atlas").showModal();panel(music);
}
$("atlas").onclose=()=>{concert.pause();stopFleet();};
$("map-open").onclick=()=>openChart(false);
$("mix-tab").onclick=$("to-mix").onclick=()=>panel(true);
$("map-tab").onclick=$("to-map").onclick=()=>panel(false);
