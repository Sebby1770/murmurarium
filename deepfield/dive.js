(()=>{
  const $=id=>document.getElementById(id);
  const m=window.deepfieldMission;
  const originalBody=document.body.innerHTML.split('<script id="engine">')[0];
  const canvas=$("ocean"),chart=Trench.chart(m),s=Trench.restore(m),view=diveView(canvas,chart,s);
  const audio=hydrophone(m.echo.notes),freq=m.echo.notes;
  const species=Fauna.species,album=!!m.aquarium;
  const plates=species.map((_,i)=>Fauna.plate(i));
  const stem=m.moon.toLowerCase().replace(/[^a-z0-9]+/g,"-");
  const keys=new Set(),dialogs=[...document.querySelectorAll("dialog")];
  const moving=()=>!dialogs.some(d=>d.open)&&!document.hidden;
  let song=album,quiet=false,reduced=matchMedia("(prefers-reduced-motion: reduce)").matches;
  let selected=0,answer=0,tip=0,t=0,clock=0,debt=0,last=0,hudAt=-1,saveAt=-1;
  let touched=false,cover=null,thumbnail=null,raw,lens=0,playing=[];
  const label=(node,value)=>{if(node.textContent!==String(value))node.textContent=value;};
  const post=(type,value)=>parent.postMessage({type:"deepfield:"+type,stage:"dive",value},"*");
  function download(url,name){
    const a=document.createElement("a");a.href=url;a.download=stem+"-"+name;a.click();
  }
  function message(value,duration=3){
    $("message").textContent=value;tip=s.t+duration;
  }
  function save(){
    if(album||!touched)return;
    post("draft",{...Trench.save(s),...(thumbnail&&{thumbnail,pendingPhoto:true})});
    saveAt=clock;touched=false;
  }
  function change(){touched=true;hudAt=-1;}
  function settings(){
    $("still").checked=reduced;
    [...$("colors").querySelectorAll("button")].forEach((b,i)=>{
      b.setAttribute("aria-pressed",s.paint===i);
      b.hidden=i===3&&s.logs!==3;
    });
  }
  function sound(on){
    audio.set(on).catch(()=>message("Audio unavailable on this device"));
    for(const id of ["sound","mute-choir"]){
      $(id).dataset.icon=on?"sound":"mute";
      $(id).setAttribute("aria-label",on?"Mute sound":"Enable sound");
    }
    icons();
  }
  function guide(){
    $("discoveries").replaceChildren();
    for(const [i,[name]] of species.entries()){
      const img=new Image();img.src=plates[i];
      img.classList.toggle("missing",!s.found.includes(i));
      img.alt=s.found.includes(i)?name:"Unidentified";
      $("discoveries").append(img);
      $("grid").children[i].querySelector("img").className=img.className;
    }
    label($("total"),s.found.length+"/6");
    $("next").disabled=!s.found.length;
    $("next").title=s.found.length?"Take your discoveries to the reef":"Scan one creature first";
  }
  function actionLabel(){
    if(s.hunt)return Trench.dist(s,chart.wrecks[s.logs])<=155?"Recover log":s.destination?"Approaching…":"Approach";
    if(s.target!=null)return s.scan?"Scanning…":"Tracking…";
    if(s.found.length===6)return s.song?"Open aquarium":"Answer the ray";
    return Trench.dist(Trench.next(chart,s),s)<330?"Scan signal":"Track signal";
  }
  function hud(){
    if(clock<hudAt)return;
    hudAt=clock+.09;
    const zone=Trench.zone(chart,s),depth=chart.depthAt(s)+" m";
    label($("zone"),species[zone.id][1]);label($("depth"),depth);label($("deep"),depth);
    $("deep").style.top=$("gauge").style.top=(s.y/Trench.height*100)+"%";
    label($("action").querySelector("span"),actionLabel());
    $("next").hidden=s.hunt;$("cancel-hunt").hidden=!s.hunt;
    label($("hint"),s.hunt?"Recorder 0"+(s.logs+1)+" · "+Math.round(Trench.dist(s,chart.wrecks[s.logs]))+" m · Ping within 155 m":
      s.target!=null?"Steer to take control":s.found.length===6?
      (s.song?"All six voices in harmony":"Play the five-note call") :
      !s.found.length?"Tap a creature or steer with the arrow keys":
      "Next call · "+Math.round(Trench.dist(Trench.next(chart,s),s))+" m away");
    if(tip<s.t)label($("message"),"");
    view.sonar($("track"),false);
  }
  function event(e){
    if(e.type==="visit"){
      message(species[e.id][0]+" · "+species[e.id][1]);return;
    }
    audio.call(e.id);guide();view.reveal(t);change();save();
    message(species[e.id][0]+" · "+s.found.length+"/6 found",2.3);
  }
  function loop(now){
    requestAnimationFrame(loop);
    const delta=Math.min(.1,(now-last)/1000);
    if(delta<(reduced?1/25:1/61))return;
    last=now;
    if(!moving())return;
    clock+=delta;t+=delta*(reduced?.18:1);
    if(!song){
      const input={left:keys.has("a")||keys.has("arrowleft"),right:keys.has("d")||keys.has("arrowright"),
        up:keys.has("w")||keys.has("arrowup"),down:keys.has("s")||keys.has("arrowdown"),boost:keys.has("shift")};
      if(s.destination||s.target!=null||keys.size||Math.abs(s.vx)+Math.abs(s.vy)>1)touched=true;
      debt+=delta;
      while(debt>=Trench.dt){
        const result=Trench.step(chart,s,input);
        if(result)event(result);
        debt-=Trench.dt;
      }
      hud();
      if(touched&&clock-saveAt>.65)save();
    }
    view.render(t,delta,song?"song":"play");
  }
  function follow(id){
    Trench.track(s,id);Trench.ping(s);audio.ping();
    label($("message"),"");change();canvas.focus({preventScroll:true});
  }
  const logs=[
    ["The carrier","We found no wreckage under the ice. Only our own distress call, coming back an octave lower."],
    ["An answer","The radio is off. A giant wing grazes the glass. Five lamps along its edge are flashing the pattern we sent."],
    ["Safe passage","The ray led our last ship to open water. If you hear us again, answer. The song belongs to both of us now."]
  ];
  function salvage(){
    keys.clear();$("logs").replaceChildren();
    label($("signal-copy"),s.logs===3?"All three logs recovered. Aurora paint and its light trails are yours. Change the hull in the pilot guide.":
      "Three recorders fell through the ice. Fly along the bearing or use Approach. Ping within 155 m to recover a message. Find all three to unlock Aurora paint.");
    logs.forEach(([title,text],i)=>{
      const line=document.createElement("p"),head=document.createElement("b");
      head.textContent="0"+(i+1)+" / "+(i<s.logs?title:i===s.logs?"Beacon online":"No fix");
      line.append(head);
      if(i<s.logs)line.append(document.createElement("br"),text);
      $("logs").append(line);
    });
    label($("search").querySelector("span"),s.logs===3?"Continue dive":"Trace recorder 0"+(s.logs+1));
    $("salvage").showModal();
  }
  function seek(){
    const fix=Trench.search(chart,s);
    if(!fix)return;
    audio.ping();change();save();label($("message"),"");
    if(fix.recovered){
      settings();audio.call(s.logs);salvage();
    }else message("Recorder 0"+(s.logs+1)+" · "+Math.round(fix.range)+" m");
  }
  $("blackbox").onclick=salvage;
  $("search").onclick=()=>{$("salvage").close();if(s.logs<3)seek();};
  $("cancel-hunt").onclick=()=>{Trench.manual(s);s.hunt=false;change();save();};
  function pulse(){
    if(s.hunt)return seek();
    Trench.ping(s);audio.ping();
    const p=Trench.next(chart,s);
    message((s.found.length===6?"Choir ray":"Signal 0"+(p.id+1))+" · "+chart.depthAt(p)+" m deep",2.5);
  }
  function act(){
    if(s.hunt){
      const site=chart.wrecks[s.logs];
      if(Trench.dist(site,s)<=155)return seek();
      Trench.manual(s,{x:site.x-119,y:site.y-84});change();return;
    }
    if(s.target!=null)return;
    if(s.found.length!==6)return follow(Trench.next(chart,s).id);
    if(s.song)return encore();
    answer=0;music();$("music").showModal();keys.clear();
  }
  $("action").onclick=act;
  $("ping").onclick=pulse;
  $("sound").onclick=$("mute-choir").onclick=()=>sound(!audio.isOn());
  $("help").onclick=()=>{$("manual").showModal();keys.clear();};
  $("resume").onclick=()=>$("manual").close();
  $("still").onchange=()=>{reduced=$("still").checked;};
  ["Amber","Rose","Cobalt","Aurora"].forEach((name,i)=>{
    const button=document.createElement("button");
    button.style.background=["#ff9c25","#ff4984","#4aabff","linear-gradient(140deg,#6effd5,#b785ff)"][i];
    button.title=name;button.setAttribute("aria-label",name);
    button.onclick=()=>{s.paint=i;settings();change();save();};
    $("colors").append(button);
  });
  function inspect(id){
    selected=id;
    const found=s.found.includes(id),[name,habitat,,notes]=species[id];
    label($("habitat"),habitat+" · "+chart.depthAt(chart.sites[id])+" m");
    label($("name"),found?name:"Signal 0"+(id+1));
    label($("notes"),found?notes:"Track this call and your vessel will move in for a closer look.");
    const plate=$("plate").getContext("2d");plate.clearRect(0,0,400,300);
    Fauna.draw(plate,id,200,140,355,.1);
    $("plate").style.filter=found?"":"brightness(0) invert(1) opacity(.45)";
    $("listen").hidden=$("save-plate").hidden=!found;
    $("pursue").lastChild.textContent=found?"Revisit":"Track signal";
    [...$("grid").children].forEach((b,i)=>b.setAttribute("aria-pressed",i===id));
  }
  for(let i=0;i<6;i++){
    const button=document.createElement("button"),img=new Image();
    img.src=plates[i];img.alt="";button.append(img,"0"+(i+1));
    button.onclick=()=>inspect(i);$("grid").append(button);
  }
  function journal(){
    keys.clear();
    view.sonar($("chart").querySelector("canvas"),true);
    inspect(s.target??s.found.at(-1)??0);
    $("journal").showModal();
  }
  $("guide").onclick=$("nav-map").onclick=journal;
  $("chart").onclick=e=>{
    const box=$("chart").getBoundingClientRect();
    const x=(e.clientX-box.left)/box.width,y=(e.clientY-box.top)/box.height;
    const distance=p=>Math.hypot((.075+.85*p.x/Trench.width-x)*box.width,(.16+.68*p.y/Trench.height-y)*box.height);
    inspect(chart.sites.reduce((a,b)=>distance(a)<distance(b)?a:b).id);
  };
  $("listen").onclick=()=>{if(!audio.isOn())sound(true);audio.call(selected);};
  $("save-plate").onclick=()=>download(plates[selected],species[selected][0].toLowerCase().replace(" ","-")+".png");
  $("pursue").onclick=()=>{$("journal").close();follow(selected);};
  function capture(){
    view.render(t,0,"photo");
    const factor=Math.min(1,1520/Math.max(canvas.width,canvas.height));
    const c=SeaArt.canvas(canvas.width*factor,canvas.height*factor);
    c.getContext("2d").drawImage(canvas,0,0,c.width,c.height);
    return c;
  }
  function expose(){
    const photo=$("photo");
    photo.width=raw.width;photo.height=raw.height;
    const p=photo.getContext("2d");
    p.filter=["none","saturate(1.65) contrast(1.16) hue-rotate(35deg)","grayscale(1) contrast(1.21) sepia(.18)"][lens];
    p.drawImage(raw,0,0);p.filter="none";
    if($("caption").checked){
      const h=photo.height,w=photo.width,k=Math.max(12,Math.min(h,w)*.031);
      p.fillStyle=Fauna.grad(p,0,h-k*4,0,h,"#03152500","#031525df");p.fillRect(0,h-k*4,w,k*4);
      p.fillStyle="white";p.font="500 "+k+"px Plex, monospace";
      p.fillText(m.moon+" / "+species[Trench.zone(chart,s).id][1]+" · "+chart.depthAt(s)+" m",w*.05,h-k*1.1,w*.9);
    }
    [...$("lenses").children].forEach((b,i)=>b.setAttribute("aria-pressed",i===lens));
  }
  function fit(c,max){
    for(const q of [.91,.81,.7,.56,.43]){
      const url=c.toDataURL("image/jpeg",q);
      if(url.length<max)return url;
    }
    const small=SeaArt.canvas(c.width*.7,c.height*.7);
    small.getContext("2d").drawImage(c,0,0,small.width,small.height);
    return fit(small,max);
  }
  function camera(){
    raw=capture();keys.clear();expose();$("camera").showModal();
  }
  $("snap").onclick=camera;
  $("caption").onchange=expose;
  [...$("lenses").children].forEach((b,i)=>b.onclick=()=>{lens=i;expose();});
  $("save-photo").onclick=()=>download($("photo").toDataURL("image/jpeg",.96),"dive.jpg");
  $("use").onclick=()=>{
    cover=fit($("photo"),680000);
    const image=$("photo");
    const k=Math.min(480/Math.max(image.width,image.height),1);
    const small=SeaArt.canvas(image.width*k,image.height*k);
    small.getContext("2d").drawImage(image,0,0,small.width,small.height);
    thumbnail=fit(small,73000);
    $("camera").close();change();save();message("Story photograph set");
  };
  if(/^data:image\/jpeg;base64,\/9j\/[a-zA-Z0-9+/=]+$/.test(m.draft?.thumbnail||"")){
    thumbnail=m.draft.thumbnail;
  }
  $("next").onclick=()=>{
    if(!s.found.length||album)return;
    const route=s.route.slice(),end=Trench.position(s),tail=route.at(-1);
    if(route.length<160&&(tail[0]!==end[0]||tail[1]!==end[1]))route.push(end);
    const finds=s.found.map(id=>({id,name:species[id][0],depth:chart.depthAt(chart.sites[id]),sprite:plates[id]}));
    change();save();
    const same=m.dive&&s.song===m.dive.song&&s.found.length===m.dive.finds.length&&
      s.found.every((id,i)=>id===m.dive.finds[i].id)&&m.dive.route.length===route.length&&
      Trench.dist(s,{x:m.dive.route.at(-1)[0]*Trench.width,y:m.dive.route.at(-1)[1]*Trench.height})<2;
    if(!cover&&!thumbnail&&same){post("complete",m.dive);return;}
    post("complete",{finds,image:cover||thumbnail||fit(capture(),680000),route,time:+s.t.toFixed(2),song:s.song});
  };
  // Five live pitches. The visual cue is always available for silent play.
  function music(){
    [...$("melody").children].forEach((el,i)=>el.classList.toggle("lit",i<answer));
    const assist=$("show").getAttribute("aria-pressed")==="true";
    [...$("keys").children].forEach((el,i)=>el.classList.toggle("hint",assist&&i===freq[answer]));
  }
  function play(id){
    if(!$("music").open)return;
    audio.note(id);
    const hit=freq[answer]===id;
    answer=Trench.pad(freq,answer,id);music();
    $("feedback").textContent=hit?answer+" of 5 notes matched":"Listen again or choose Guide me.";
    if(answer===5){
      s.song=true;change();save();$("music").close();encore();
    }
  }
  freq.forEach(n=>{
    const item=document.createElement("span");item.textContent=audio.names[n];$("melody").append(item);
  });
  audio.names.forEach((name,id)=>{
    const key=document.createElement("button"),note=document.createElement("b"),index=document.createElement("span");
    note.textContent=name;index.textContent=id+1;key.append(note,index);key.onclick=()=>play(id);
    $("keys").append(key);
  });
  $("play").onclick=()=>{
    if(!audio.isOn())sound(true);
    audio.reply();playing.forEach(clearTimeout);playing=[];
    [...$("melody").children].forEach((el,i)=>{
      el.classList.remove("playing");
      playing.push(setTimeout(()=>el.classList.add("playing"),i*420),
        setTimeout(()=>el.classList.remove("playing"),i*420+380));
    });
  };
  $("show").onclick=()=>{
    const on=$("show").getAttribute("aria-pressed")!=="true";
    $("show").setAttribute("aria-pressed",on);music();
  };
  function encore(){
    keys.clear();song=true;quiet=false;audio.reply();
    view.sing(t);$("encore").hidden=false;$("instruments").hidden=true;
    $("aquarium").hidden=$("return").hidden=album;
    $("encore-title").textContent=album?m.moon:"The choir returns";
  }
  function unhide(){
    quiet=!quiet;$("encore").hidden=quiet;
  }
  $("hide-choir").onclick=unhide;
  const film=recordAquarium(canvas,audio,$,download);
  $("return").onclick=()=>{
    song=quiet=false;$("encore").hidden=true;$("instruments").hidden=false;guide();
  };
  // Export a standalone, animated scene. Omit all mission data except the
  // moon, small chart seed, pitch values and palette.
  $("aquarium").onclick=()=>{
    const {x,y,depth,notes,frequency}=m.echo;
    const data=Mission.messageJSON({moon:m.moon,seed:m.seed,echo:{x,y,depth,notes,frequency},aquarium:true,
      draft:{found:[0,1,2,3,4,5],song:true,paint:s.paint,pos:Trench.position(s)}});
    const html='<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>The Singing Sea · Aquarium</title>'+
      document.querySelector("style").outerHTML+'<script>window.deepfieldMission='+data+';<\/script></head><body>'+
      originalBody+$("engine").outerHTML+'</body></html>';
    const url=URL.createObjectURL(new Blob([html],{type:"text/html;charset=utf-8"}));
    download(url,"aquarium.html");setTimeout(()=>URL.revokeObjectURL(url),20000);
  };
  canvas.onpointerdown=e=>{
    if(!e.isPrimary)return;
    if(song){unhide();return;}
    canvas.focus({preventScroll:true});
    const id=view.targetAt(e.clientX,e.clientY);
    if(id!=null&&!s.hunt){follow(id);return;}
    Trench.manual(s,view.unproject(e.clientX,e.clientY));change();
  };
  window.addEventListener("keydown",e=>{
    if(e.ctrlKey||e.altKey||e.metaKey)return;
    const k=e.key.toLowerCase();
    if($("music").open&&/^[1-8]$/.test(k)&&!e.repeat){play(+k-1);return;}
    if(!moving())return;
    if(k==="m"&&!e.repeat&&!film.active()){sound(!audio.isOn());return;}
    if(song){
      if(k==="escape"&&!album)$("return").click();
      else if(k==="h")unhide();
      return;
    }
    if(["arrowleft","arrowright","arrowdown","arrowup","a","s","w","d","shift"].includes(k)){
      keys.add(k);e.preventDefault();return;
    }
    if(e.repeat)return;
    if(k===" "&&!e.target.closest("button")){e.preventDefault();act();}
    if(k==="p")pulse();
    if(k==="g")journal();
    if(k==="l")salvage();
    if(k==="c")camera();
    if(k==="escape")$("help").click();
  });
  window.addEventListener("keyup",e=>keys.delete(e.key.toLowerCase()));
  window.addEventListener("blur",()=>{keys.clear();save();});
  document.addEventListener("visibilitychange",()=>{
    keys.clear();if(document.hidden){save();film.stop();if(audio.isOn())sound(false);}
  });
  for(const button of document.querySelectorAll(".close"))button.onclick=()=>button.closest("dialog").close();
  for(const dialog of dialogs)dialog.addEventListener("close",()=>canvas.focus({preventScroll:true}));
  $("sector").textContent=m.moon+" / Dive 07";
  settings();icons();guide();hud();
  if(album)encore();
  view.render(0,0,song?"song":"play");
  requestAnimationFrame(loop);
})();
