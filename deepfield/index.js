const $=id=>document.getElementById(id);
const {steps,labels,progress}=Mission;
const projects=["StatLab","Murmurarium","Aether Atlas","Asteria Studio"];
const hints=[
  "Find a planet, study the passing moon and choose a launch window.",
  "Tune the drifting signal, answer its five notes and set a course for the moon.",
  "Pinpoint the beacon, land beside it and build a self-sustaining outpost.",
  "Turn your discoveries into a journal, a film and a walkable exhibition.",
];
const names=["a candidate","to the beacon","at the source","your story"];
const decoder=new TextDecoder();
const decode=value=>decoder.decode(Uint8Array.from(atob(value),c=>c.charCodeAt(0)));
const encode=value=>{
  const bytes=new TextEncoder().encode(value);
  let out="";
  for(let i=0;i<bytes.length;i+=8192) out+=String.fromCharCode(...bytes.subarray(i,i+8192));
  return btoa(out);
};
// Always serialize the pristine source, never the active DOM or another expedition.
const original="<!doctype html>\n"+document.documentElement.outerHTML.replace(/<script type="application\/json" id="snapshot">[^<]*<\/script>/,'<script type="application/json" id="snapshot">null<\/script>');
let current=Mission.create("Lyra 47"), id, frame, active=-1, store, timer, paintToken=0;
const log=new Map();
let revision;
let quickStart=false,loadingTimer;
const desk=flightDesk({
  finish:record=>{
    const next=Mission.complete(current,1,{...current.listen,flight:record});
    const accept=()=>{
      current=next;
      delete current.drafts.approach;
      save();desk.close();openStage(2);
    };
    if(Mission.downstream(current,1)&&!Mission.downstream(next,1))fork(accept);else accept();
  },
  quit:()=>home(),
  skip:()=>{
    current={...current,drafts:{...current.drafts}};
    delete current.drafts.approach;
    save();desk.close();openStage(2);
  }
});
const slug=()=>current.name.replace(/[^a-z0-9-]+/gi,"-").toLowerCase();
const notify=text=>{
  $("toast").textContent=text;$("toast").hidden=false;
  clearTimeout(timer);timer=setTimeout(()=>{$("toast").hidden=true;},4200);
};
function download(text,type,name) {
  const a=document.createElement("a");
  a.href=URL.createObjectURL(new Blob([text],{type}));a.download=name;a.click();
  setTimeout(()=>URL.revokeObjectURL(a.href),30000);
}
function newId(){return Date.now().toString(36)+"-"+Math.random().toString(36).slice(2,11);}
function memory(){
  store=null;
  $("storage").textContent="Session only · Save your flight before closing";
}
function save(){
  const entry={id,mission:current,updated:Date.now()};
  log.set(id,entry);
  if (!store) return;
  try{
    const tx=store.transaction("flights","readwrite");
    tx.objectStore("flights").put(entry);
    tx.onabort=memory;
  }catch{memory();}
}
function restore(){
  return new Promise(resolve=>{
    try{
      const request=indexedDB.open("deepfield-flights",1);
      request.onupgradeneeded=()=>request.result.createObjectStore("flights",{keyPath:"id"});
      request.onerror=request.onblocked=()=>{memory();resolve();};
      request.onsuccess=()=>{
        store=request.result;
        const read=store.transaction("flights").objectStore("flights").getAll();
        read.onerror=()=>{memory();resolve();};
        read.onsuccess=()=>{
          for(const entry of read.result){
            try {entry.mission=Mission.load(entry.mission);log.set(entry.id,entry);}catch{/* skip only unreadable entries */}
          }
          resolve();
        };
      };
    }catch{memory();resolve();}
  });
}
function recent(){return [...log.values()].sort((a,b)=>b.updated-a.updated);}
function ledger(){
  const campaign=chapters();
  $("campaign-save").hidden=campaign.length<2;
  $("included").textContent="One playable HTML with all "+campaign.length+" answered systems, including drafts. Only the most recently used answered flight per system is included.";
  $("entries").replaceChildren();
  $("import-error").textContent="";
  for(const entry of recent()){
    const button=document.createElement("button"), text=document.createElement("span");
    const date=document.createElement("small"), count=document.createElement("b");
    text.textContent=entry.mission.discover?.name||entry.mission.name;
    const subtitle=entry.mission.publish?.title||entry.mission.land?.title||entry.mission.listen?.code;
    date.textContent=(subtitle ? subtitle+" · " : "")+new Date(entry.updated).toLocaleString();
    count.textContent=progress(entry.mission)+" / 4";
    text.append(date);button.append(text,count);
    button.classList.toggle("selected",entry.id===id);
    button.onclick=()=>{ $("ledger").close(); setMission(entry.mission,entry.id); };
    $("entries").append(button);
  }
  $("ledger").showModal();
}
function setMission(m,key=newId()){
  id=key;current=m;
  save();home();
}
function setName(suggest){
  $("name").value=suggest;
  $("newmission").showModal();
  $("name").select();
}
$("make").onsubmit=event=>{
  event.preventDefault();
  try{
    const m=Mission.create($("name").value);
    $("newmission").close();
    setMission(m);
  }catch{$("name").value="";$("name").reportValidity();}
};
$("new").onclick=()=>setName(Mission.suggest());
$("dice").onclick=()=>{$("name").value=Mission.suggest();};
$("shuffle").onclick=()=>setName(Mission.suggest());
$("log").onclick=ledger;
$("help").onclick=()=>$("guide").showModal();
$("guide-close").onclick=()=>$("guide").close();
for (const btn of document.querySelectorAll(".close"))btn.onclick=()=>btn.closest("dialog").close();
$("saveNotes").onclick=$("download").onclick=()=>download(JSON.stringify(current),"application/json","deepfield-"+slug()+".json");
function packageFlight(data,name){
  const page=original.replace('<script type="application/json" id="snapshot">null<\/script>',
    '<script type="application/json" id="snapshot">"'+encode(JSON.stringify(data))+'"<\/script>');
  download(page,"text/html;charset=utf-8","deepfield-"+name+".html");
}
$("offline").onclick=$("saveflight").onclick=()=>packageFlight(current,slug());
$("archive").onclick=()=>packageFlight({campaign:chapters()},"lost-fleet");
$("import").onclick=()=>$("file").click();
$("file").onchange=async event=>{
  const file=event.target.files[0];
  event.target.value="";
  if (!file)return;
  try{
    if(file.size>5000000)throw Error();
    const record=Mission.load(JSON.parse(await file.text()));
    $("ledger").close();setMission(record);
    notify("Imported as a separate mission");
  }catch{$("import-error").textContent="Choose a Deepfield flight record in JSON format, up to 5 MB.";}
};
function art(){
  const canvas=$("space");
  if(active!==-1 || !canvas.clientWidth)return;
  const density=Math.min(1920/canvas.clientWidth,2);
  const w=Math.round(canvas.clientWidth*density),h=Math.round(canvas.clientHeight*density);
  const key=[w,h,current.seed].join("-");
  if(canvas.dataset.key===key)return;
  const token=++paintToken;
  requestAnimationFrame(()=>{
    if(token!==paintToken || active!==-1)return;
    canvas.dataset.key=key;
    canvas.width=w;canvas.height=h;
    Orbital.hero(canvas,current.seed);
  });
}
let resizeTimer;
new ResizeObserver(()=>{clearTimeout(resizeTimer);resizeTimer=setTimeout(art,125);}).observe($("space"));
const cards=steps.map((stage,i)=>{
  const route=document.createElement("button"),card=document.createElement("button");
  route.innerHTML="<small>0"+(i+1)+"</small>"+labels[i];
  card.className="card";
  card.innerHTML='<canvas width="400" height="210" aria-hidden="true"></canvas><span>0'+(i+1)+' <i></i></span><strong>'+labels[i]+'</strong><small>'+projects[i]+'</small><i class="arrow" data-icon="arrow"></i>';
  $("route").append(route);$("cards").append(card);
  card.onclick=route.onclick=()=>openStage(i);
  return {card,route};
});
function toPlane(image){
  const c=document.createElement("canvas");
  c.width=Stereo.WIDTH;c.height=Stereo.HEIGHT;
  const g=c.getContext("2d");
  g.imageSmoothingQuality="high";
  const scale=Math.min(c.width/image.width,c.height/image.height);
  const w=image.width*scale,h=image.height*scale;
  g.drawImage(image,(c.width-w)/2,(c.height-h)/2,w,h);
  const rgba=g.getImageData(0,0,c.width,c.height).data;
  return Uint8Array.from({length:c.width*c.height},(_,i)=>
    Math.round(rgba[4*i]*.2126+rgba[4*i+1]*.7152+rgba[4*i+2]*.0722));
}
$("souvenir").onclick=async()=>{
  const key=id,images=[current.discover.image,current.land.image];
  $("souvenir").disabled=true;
  try{
    const planes=await Promise.all(images.map(async url=>{
      const image=new Image();
      image.src=url;await image.decode();return toPlane(image);
    }));
    if(key===id)download(Stereo.expose(...planes),"audio/wav",slug()+"-stereo.wav");
  }catch{notify("These photos could not be encoded.");}
  finally{$("souvenir").disabled=false;}
};
function notes(){
  $("evidence").replaceChildren();
  $("results").hidden=!current.discover;
  document.querySelector(".souvenir").hidden=!current.land;
  for(const step of steps.slice(0,3)){
    const v=current[step];
    if(!v)continue;
    const figure=document.createElement("figure"),image=new Image(),caption=document.createElement("figcaption");
    image.src=v.image;image.alt=labels[steps.indexOf(step)]+" · "+current.name;
    caption.textContent=step==="discover" ? v.name+" · "+v.period.toFixed(3)+" day period · "+(v.depth*100).toFixed(3)+"% depth" :
      step==="listen" ? v.code+" · "+v.frequency.toFixed(6)+" MHz · "+v.message :
      v.title+" · "+v.elevation.toFixed(0)+" m · "+v.sites.length+" positions";
    const detail=step==="discover" && v.spectrum ? v.spectrum.target+" scan · "+v.spectrum.exposure+" s · "+(v.spectrum.gases.join(", ")||"No detections") :
      step==="listen" && v.contact ? Choir.modes[v.contact.reply][0]+" · “"+v.contact.answer+"”" :
      step==="land" && v.samples?.length ? v.samples.map(s=>s.name).join(" · ") : "";
    if(detail){
      const extra=document.createElement("div");extra.textContent=detail;caption.append(extra);
    }
    const info=v.moon ? v.moon.name+" · "+v.moon.period.toFixed(3)+" day orbit · Window +"+v.moon.window.toFixed(2)+" h":
      v.flight ? v.flight.destination+" · "+v.flight.time+" s · "+v.flight.beacons+"/3 beacons · "+v.flight.fuel+"% fuel" :
      v.outpost ? v.outpost.name+" · "+v.outpost.modules.length+" modules · Crew "+v.outpost.crew+" · "+v.outpost.power+" kW":"";
    if(info){const extra=document.createElement("div");extra.textContent=info;caption.append(extra);}
    figure.append(image,caption);
    if(v.audio){
      const audio=new Audio(v.audio);
      audio.controls=true;audio.preload="metadata";figure.append(audio);
    }
    $("evidence").append(figure);
  }
}
function home(){
  clearTimeout(loadingTimer);quickStart=false;desk.close();
  frame=null;active=-1;
  $("deck").replaceChildren();$("deck").hidden=true;
  document.body.classList.remove("inflight");
  $("overview").hidden=$("home-tools").hidden=false;
  $("back").hidden=$("route").hidden=true;
  const n=progress(current),title=current.discover?.name||current.name;
  document.title=title+" · Deepfield";
  $("target").textContent=title;
  $("target").className=title.length>14?"xlong":title.length>8?"long":"";
  const ready=current.discover?.moon&&current.listen;
  const pending=ready&&current.drafts.approach;
  $("state").textContent="Moonfall / "+(n===4?"Mission complete":n?"Expedition in progress":"New expedition");
  $("summary").textContent=n===4?"Your field journal “"+current.publish.title+"” is ready. Revisit your exhibition or save the expedition for offline play." :
    pending?"Your ship is ready. Fly through the rings to "+current.discover.moon.name+" and dock above the landing site.":
    n ? hints[n] : "Discover a moon, pilot the approach and build an outpost. Turn your expedition into a walkable exhibition.";
  $("fly").querySelector("span").textContent=ready?(current.listen.flight?"Fly again":"Launch ship"):"Fly now";
  $("flight-hint").textContent=ready?"Destination · "+current.discover.moon.name+" / "+(current.listen.flight?
    "Previous flight · "+current.listen.flight.time.toFixed(2)+" s":"Approach at T+"+current.discover.moon.window.toFixed(2)+" h"):
    "Fly now starts a new flight with the telescope and radio set for you.";
  $("sector").textContent="Sector "+current.seed.toString(16).toUpperCase().padStart(8,"0").replace(/(.{4})(.{4})/,"$1 · $2");
  $("saveflight").hidden=n===0;
  $("shuffle").hidden=n>0;
  $("begin").querySelector("span").textContent=n===4?"Open studio":pending?"Skip to surface":n?"Resume mission":"Start mission";
  $("count").textContent="0"+n+" / 04 complete";
  for(const [i,{card}] of cards.entries()){
    card.classList.toggle("complete",i<n);
    card.toggleAttribute("aria-current",i===n);
    if(i===n)card.setAttribute("aria-current","step");
    const badge=card.querySelector("span i");
    badge.dataset.icon=i<n?"check":i>n?"lock":"";
    badge.hidden=i===n;
    const canvas=card.querySelector("canvas");
    if(canvas.dataset.seed!==String(current.seed)){
      Cosmos.miniature(canvas,i,current.seed);
      canvas.dataset.seed=String(current.seed);
    }
    card.setAttribute("aria-label",labels[i]+" · "+projects[i]+(i<n?", complete":i>n?", preview requirements":", next stage"));
  }
  icons();notes();art();scrollTo(0,0);
}
function brief(i) {
  const n=progress(current);
  $("brief-title").textContent=labels[i]+" "+names[i];
  $("brief-by").textContent="0"+(i+1)+" / "+projects[i];
  $("brief-copy").textContent=hints[i];
  $("requirement").textContent="Complete "+labels[i-1]+" to unlock this stage. Your next stop is "+labels[n]+".";
  $("brief-go").textContent="Continue to "+labels[n];
  $("brief-go").onclick=()=>{$("brief").close();openStage(n);};
  $("brief").showModal();
}
function openStage(i){
  if(i>progress(current))return brief(i);
  if(i===active)return;
  revision=undefined;
  const stage=steps[i];
  const source=decode($("payload-"+stage).textContent);
  const {drafts,...rest}=current;
  const args=Mission.messageJSON({...rest,draft:drafts[stage]??null,...(quickStart&&{quickStart:"moon"})});
  const page=source.replace(/<head>/i,()=>'<head><script>window.deepfieldMission='+args+';<\/script>');
  document.querySelectorAll("#evidence audio").forEach(a=>a.pause());
  active=i;
  document.body.classList.add("inflight");
  $("home-tools").hidden=$("overview").hidden=true;
  $("route").hidden=$("deck").hidden=$("back").hidden=false;
  cards.forEach(({route},j)=>{
    route.disabled=j>progress(current);
    if(j===i)route.setAttribute("aria-current","step");else route.removeAttribute("aria-current");
  });
  frame=document.createElement("iframe");
  frame.title=labels[i]+" · "+projects[i];
  frame.setAttribute("sandbox","allow-scripts allow-modals allow-downloads");
  $("deck").replaceChildren(frame);
  scrollTo(0,0);
  frame.srcdoc=page;
  document.title=labels[i]+" · "+current.name+" · Deepfield";
}
window.addEventListener("message",event=>{
  if(!frame || event.source!==frame.contentWindow || event.data?.stage!==steps[active])return;
  const {type,value,stage}=event.data;
  try{
    if(type==="deepfield:draft"){
      const pending=Mission.draft(value);
      // A replay of an earlier stage must not replace the old branch's draft.
      if(Mission.downstream(current,active)){revision=pending;return;}
      current={...current,drafts:{...current.drafts,[stage]:pending}};
      save();return;
    }
    if(type!=="deepfield:complete" || $("fork").open)return;
    const next=Mission.complete(current,active,value);
    if(revision!==undefined)next.drafts[stage]=revision;
    const advance=()=>{
      current=next;save();
      if(active===3)home();
      else if(active===1&&current.discover.moon&&!current.listen.flight){
        if(!current.land){
          current.drafts.approach={pending:true};save();
        }
        openFlight();
      }else openStage(active+1);
    };
    if(Mission.downstream(current,active)&&!Mission.downstream(next,active)){
      fork(advance);
    }else advance();
  }catch(error){notify("Unable to save this stage. "+error.message);}
});
function fork(advance){
  $("fork").showModal();
  $("keep").onclick=()=>$("fork").close();
  $("branch").onclick=()=>{$("fork").close();id=newId();advance();};
}
function openFlight(){
  clearTimeout(loadingTimer);quickStart=false;
  frame=null;active=-1;$("deck").replaceChildren();
  document.querySelectorAll("#evidence audio").forEach(a=>a.pause());
  desk.start(current);
  document.title="Moonfall · "+current.discover.moon.name+" · Deepfield";
}
function fly(forceNew=false){
  if(!forceNew&&current.discover?.moon&&current.listen){openFlight();return;}
  if(progress(current)||Object.keys(current.drafts).length){
    current=Mission.create(current.name);id=newId();save();
  }
  quickStart=true;desk.loading();
  loadingTimer=setTimeout(()=>{
    if(quickStart){home();notify("The automatic instruments timed out. Open the mission to continue.");}
  },20000);
  openStage(0);
}
$("fly").onclick=()=>fly();
$("fleet-moon").onclick=()=>{$("atlas").close();fly(true);};
$("begin").onclick=()=>{
  if(current.drafts.approach){
    current={...current,drafts:{...current.drafts}};
    delete current.drafts.approach;save();
  }
  openStage(Math.min(progress(current),3));
};
$("home").onclick=$("back").onclick=home;
async function start(){
  await restore();
  try{
    const saved=JSON.parse($("snapshot").textContent);
    if(saved){
      const data=JSON.parse(decode(saved));
      const bundle=data.campaign!=null;
      const records=bundle?Choir.restoreCampaign(data.campaign):[Mission.load(data)];
      for(const snapshot of records){
        const json=JSON.stringify(snapshot);
        const match=recent().find(item=>item.mission.seed===snapshot.seed && JSON.stringify(item.mission)===json);
        current=snapshot;id=match?.id||newId();save();
      }
      home();
      if(bundle)openChart(false);
      return;
    }
    const param=new URLSearchParams(location.search).get("system");
    if(param){
      const target=Mission.create(param);
      const match=recent().find(item=>item.mission.name===target.name);
      setMission(match?.mission||target,match?.id);return;
    }
  }catch{notify("Could not read the requested flight. Your other missions are safe.");}
  const entry=recent()[0];
  setMission(entry?.mission||current,entry?.id);
}
start().then(()=>{
  const view=new URLSearchParams(location.search).get("view");
  if(view==="chart"||view==="choir")openChart(view==="choir");
  if(view==="flight")fly();
});
