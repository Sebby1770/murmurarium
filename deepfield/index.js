const $=id=>document.getElementById(id);
const {sea:isSea,model,load:loadRecord}=Expedition;
const progress=m=>model(m).progress(m);
let {steps,labels}=Mission;
const projects=["StatLab","Murmurarium","Aether Atlas","Asteria Studio"];
const hints=[
  "Find a planet, study the passing moon and choose a launch window.",
  "Tune the drifting signal, answer its five notes and set a course for the moon.",
  "Pinpoint the beacon, land beside it and build a self-sustaining outpost.",
  "Turn your discoveries into a journal, a film and a walkable exhibition.",
];
const names=["a candidate","to the beacon","at the source","your story"];
const seaHints=[
  "Find the singer under the ice. Align the hydrophones to locate its call.",
  "Follow the song, scan luminous creatures and listen for a reply.",
  "Grow coral colonies side by side to attract animals you found on your dive.",
  "Make a keepsake with your photographs, your reef and the song of this sea."
];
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
let current=Ocean.create("Lyra 47"), id, frame, active=-1, store, timer, paintToken=0;
const log=new Map();
let quickStart=false,loadingTimer;
const desk=flightDesk({
  finish:record=>{
    const next=Expedition.finish(current,1,{...current.listen,flight:record});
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
const slug=()=>current.name.replace(/[^a-z0-9-]+/gi,"-").toLowerCase()+(isSea(current)?"-sea":"");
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
    tx.objectStore("flights").put(Expedition.stored(entry));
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
            try {log.set(entry.id,Expedition.read(entry));}catch{/* skip only unreadable entries */}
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
    const sea=isSea(entry.mission);
    text.textContent=(sea?"Sea · ":"Flight · ")+(entry.mission.discover?.name||entry.mission.name);
    const subtitle=sea?entry.mission.book?.title||entry.mission.reef?.name||entry.mission.moon:
      entry.mission.publish?.title||entry.mission.land?.title||entry.mission.listen?.code;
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
function switchMode(sea){
  if(isSea(current)===sea)return;
  const next=sea?Ocean.fromSpace(current):Mission.create(current.name);
  const entry=recent().find(({mission:m})=>isSea(m)===sea&&m.seed===current.seed&&
    (!sea||(!current.discover&&!current.listen)||(m.moon===next.moon&&JSON.stringify(m.source)===JSON.stringify(next.source))));
  setMission(entry?.mission||next,entry?.id);
}
$("sea-mode").onclick=()=>switchMode(true);
$("sky-mode").onclick=()=>switchMode(false);
function setName(suggest){
  $("name").value=suggest;
  $("newmission").showModal();
  $("name").select();
}
$("make").onsubmit=event=>{
  event.preventDefault();
  try{
    const m=model(current).create($("name").value);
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
    const record=loadRecord(JSON.parse(await file.text()));
    $("ledger").close();setMission(record);
    notify("Imported as a separate mission");
  }catch{$("import-error").textContent="Choose a Deepfield flight record in JSON format, up to 5 MB.";}
};
function art(){
  const canvas=$("space");
  if(active!==-1 || !canvas.clientWidth)return;
  const density=Math.min(1920/canvas.clientWidth,2);
  const w=Math.round(canvas.clientWidth*density),h=Math.round(canvas.clientHeight*density);
  const key=[w,h,current.seed,current.mode].join("-");
  if(canvas.dataset.key===key)return;
  const token=++paintToken;
  requestAnimationFrame(()=>{
    if(token!==paintToken || active!==-1)return;
    canvas.dataset.key=key;
    canvas.width=w;canvas.height=h;
    (isSea(current)?SeaArt:Orbital).hero(canvas,current.seed);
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
  $("results").hidden=!current[steps[0]];
  document.querySelector(".souvenir").hidden=!current.land;
  for(const step of steps.slice(0,3)){
    const v=current[step];
    if(!v)continue;
    const figure=document.createElement("figure"),image=new Image(),caption=document.createElement("figcaption");
    image.src=v.image;image.alt=labels[steps.indexOf(step)]+" · "+current.name;
    caption.textContent=step==="echo"?v.depth+" m · "+v.frequency.toFixed(1)+" Hz · "+Math.round(v.confidence*100)+"% confidence":
      step==="dive"?v.finds.map(f=>f.name).join(" · ")+(v.song?" · Song answered":""):
      step==="reef"?v.name+" · "+v.corals+" corals · "+v.diversity+"% diversity":
      step==="discover" ? v.name+" · "+v.period.toFixed(3)+" day period · "+(v.depth*100).toFixed(3)+"% depth" :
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
function flightHome(n,title){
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
  $("begin").querySelector("span").textContent=n===4?"Open studio":pending?"Skip to surface":n?"Resume mission":"Start mission";
}
function oceanHome(n){
  document.title="The Singing Sea · "+current.name+" · Deepfield";
  $("target").innerHTML="The Singing <em>Sea</em>";
  $("target").className="";
  $("state").textContent=current.name+" / "+current.moon+" · "+(n===4?"Complete":"Ocean expedition");
  $("summary").textContent=n===4?"Your book “"+current.book.title+"” is ready. Return to the reef or swim with the animals you found.":
    n?seaHints[n]:"A five-note call is rising through the ice. Pilot a submersible, meet six luminous creatures and grow a reef of your own.";
  $("fly").querySelector("span").textContent=current.dive?"Dive again":current.drafts.dive?"Resume dive":"Dive now";
  $("begin").querySelector("span").textContent=["Start with sonar","View sonar","Grow reef","Make book","Open book"][n];
  $("flight-hint").textContent=current.echo?current.echo.depth+" m underwater · "+(current.dive?current.dive.finds.length+" of 6 species found":"Follow the singer"):
    current.source.notes?"Your radio call has returned from beneath the ice.":"Dive now locates the call for you.";
  $("sector").textContent="Under the ice · "+current.moon;
}
function home(){
  clearTimeout(loadingTimer);quickStart=false;desk.close();
  frame=null;active=-1;
  $("deck").replaceChildren();$("deck").hidden=true;
  document.body.classList.remove("inflight");
  $("overview").hidden=$("home-tools").hidden=false;
  $("back").hidden=$("route").hidden=true;
  const sea=isSea(current);
  ({steps,labels}=model(current));
  document.body.classList.toggle("ocean",sea);
  $("sea-mode").setAttribute("aria-pressed",String(sea));
  $("sky-mode").setAttribute("aria-pressed",String(!sea));
  const n=progress(current),title=current.discover?.name||current.name;
  $("fly").dataset.icon=sea?"dive":"orbit";
  $("saveflight").hidden=n===0&&!Object.keys(current.drafts).length;
  $("saveflight").querySelector("span").textContent=sea?"Save dive":"Save flight";
  $("saveflight").setAttribute("aria-label",sea?"Save offline dive":"Save offline flight");
  $("shuffle").hidden=n>0;
  $("space").setAttribute("aria-label",sea?"Submersible and luminous Choir ray under the ice":"Ship and moon in orbit");
  if(sea)oceanHome(n);else flightHome(n,title);
  $("count").textContent="0"+n+" / 04 complete";
  for(const [i,{card,route}] of cards.entries()){
    route.lastChild.textContent=labels[i];
    card.querySelector("strong").textContent=labels[i];
    card.classList.toggle("complete",i<n);
    card.toggleAttribute("aria-current",i===n);
    if(i===n)card.setAttribute("aria-current","step");
    const badge=card.querySelector("span i");
    badge.dataset.icon=i<n?"check":i>n?"lock":"";
    badge.hidden=i===n;
    const canvas=card.querySelector("canvas");
    const key=(sea?"sea":"sky")+current.seed;
    if(canvas.dataset.seed!==key){
      (sea?SeaArt:Cosmos).miniature(canvas,i,current.seed);
      canvas.dataset.seed=key;
    }
    card.setAttribute("aria-label",labels[i]+" · "+projects[i]+(i<n?", complete":i>n?", preview requirements":", next stage"));
  }
  icons();notes();art();scrollTo(0,0);
}
function brief(i) {
  const n=progress(current);
  $("brief-title").textContent=isSea(current)?["Locate the call","Dive beneath the ice","Grow a reef","Tell your story"][i]:labels[i]+" "+names[i];
  $("brief-by").textContent="0"+(i+1)+" / "+projects[i];
  $("brief-copy").textContent=(isSea(current)?seaHints:hints)[i];
  $("requirement").textContent="Complete "+labels[i-1]+" to unlock this stage. Your next stop is "+labels[n]+".";
  $("brief-go").textContent="Continue to "+labels[n];
  $("brief-go").onclick=()=>{$("brief").close();openStage(n);};
  $("brief").showModal();
}
function openStage(i){
  if(i>progress(current))return brief(i);
  if(i===active)return;
  const stage=steps[i];
  const source=decode($("payload-"+stage).textContent);
  const {drafts,edits,...rest}=current;
  const args=Mission.messageJSON({...rest,draft:edits?.[stage]??drafts[stage]??null,...(quickStart&&{quickStart:isSea(current)?"dive":"moon"})});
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
  if(stage==="dive")frame.onload=event=>{
    if(frame===event.target&&!$("fork").open)frame.contentWindow.focus();
  };
  frame.srcdoc=page;
  document.title=labels[i]+" · "+current.name+" · Deepfield";
}
window.addEventListener("message",event=>{
  if(!frame || event.source!==frame.contentWindow || event.data?.stage!==steps[active])return;
  const {type,value,stage}=event.data;
  try{
    if(type==="deepfield:draft"){
      current=Expedition.edit(current,active,value);
      save();return;
    }
    if(type!=="deepfield:complete" || $("fork").open)return;
    const next=Expedition.finish(current,active,value);
    const advance=()=>{
      current=next;save();
      if(active===3)home();
      else if(isSea(current)){quickStart=false;openStage(active+1);}
      else if(active===1&&current.discover.moon&&!current.listen.flight){
        if(!current.land){
          current.drafts.approach={pending:true};save();
        }
        openFlight();
      }else openStage(active+1);
    };
    if(model(current).downstream(current,active)&&!model(current).downstream(next,active)){
      fork(advance,stage);
    }else advance();
  }catch(error){notify("Unable to save this stage. "+error.message);}
});
function fork(advance,stage){
  $("fork").showModal();
  $("keep").onclick=()=>$("fork").close();
  $("branch").onclick=()=>{
    $("fork").close();
    if(stage){current=Expedition.discard(current,stage);save();}
    id=newId();advance();
  };
}
function openFlight(){
  clearTimeout(loadingTimer);quickStart=false;
  frame=null;active=-1;$("deck").replaceChildren();
  document.querySelectorAll("#evidence audio").forEach(a=>a.pause());
  desk.start(current);
  document.title="Moonfall · "+current.discover.moon.name+" · Deepfield";
}
function fly(forceNew=false){
  if(isSea(current))switchMode(false);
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
function dive(){
  if(current.echo)return openStage(1);
  // Keep a partially measured source available when requesting an automatic fix.
  if(current.drafts.echo)setMission(Ocean.create(current.name,current.moon,current.source));
  quickStart=true;openStage(0);
}
$("fly").onclick=()=>isSea(current)?dive():fly();
$("fleet-moon").onclick=()=>{$("atlas").close();fly(true);};
$("begin").onclick=()=>{
  if(isSea(current)&&progress(current)===1)return openStage(0);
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
      const records=bundle?Choir.restoreCampaign(data.campaign):[loadRecord(data)];
      for(const snapshot of records){
        const json=JSON.stringify(snapshot);
        const match=recent().find(item=>item.mission.seed===snapshot.seed && JSON.stringify(item.mission)===json);
        current=snapshot;id=match?.id||newId();save();
      }
      home();
      if(bundle)openChart(false);
      return;
    }
    const search=new URLSearchParams(location.search),param=search.get("system");
    if(param){
      const sea=["ocean","dive"].includes(search.get("view"));
      const target=(sea?Ocean:Mission).create(param);
      const match=recent().find(item=>item.mission.name===target.name&&isSea(item.mission)===sea);
      setMission(match?.mission||target,match?.id);return;
    }
  }catch{notify("Could not read the requested flight. Your other missions are safe.");}
  const entry=recent()[0];
  setMission(entry?.mission||current,entry?.id);
}
start().then(()=>{
  const view=new URLSearchParams(location.search).get("view");
  if(view==="ocean"||view==="dive")switchMode(true);
  if(view==="space"||view==="flight"||view==="chart"||view==="choir")switchMode(false);
  if(view==="dive")dive();
  if(view==="chart"||view==="choir")openChart(view==="choir");
  if(view==="flight")fly();
});
