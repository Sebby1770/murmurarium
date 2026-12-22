function flightDesk({finish,quit,skip}){
  const screen=$("hangar"),canvas=$("flight-view"),keys=new Set();
  const controls={guide:false,x:0,y:0,boost:false,brake:false,aim:null};
  let rival,challenge=false;
  let mode="closed",run,course,renderer,mission,cockpit=false,token,previous,debt=0,clock=0;
  let fade,resizeTimer,tape=[],startReplay=0,showing,serial=0,grab,buttonBoost=false,buttonBrake=false;
  let context,gain,motor,sounding=false;
  const gates=[];
  for(let i=0;i<6;i++){
    const dot=document.createElement("span");dot.style.left=(i+1)*100/6+"%";
    gates.push(dot);$("corridor").append(dot);
  }
  function sound(active){
    if(active&&!context){
      try{
        context=new AudioContext();gain=context.createGain();gain.gain.value=0;
        gain.connect(context.destination);
        motor=context.createOscillator();motor.type="triangle";motor.frequency.value=57;
        const volume=context.createGain();volume.gain.value=.25;
        motor.connect(volume).connect(gain);motor.start();
      }catch{sounding=false;$("flight-audio").disabled=true;return;}
    }
    sounding=active;
    if(active)context.resume().catch(()=>sound(false));
    if(gain)gain.gain.setTargetAtTime(active?.25:0,context.currentTime,.05);
    $("flight-audio").dataset.icon=active?"sound":"mute";
    $("flight-audio").setAttribute("aria-label",active?"Mute sound":"Enable sound");icons();
  }
  function chime(success,i){
    if(!sounding)return;
    const seq=mission.listen.contact?.notes||Choir.motif(mission);
    const hz=success?Choir.frequencies[seq[i%5]]:114;
    for(let k=0;k<(success?3:1);k++){
      const o=context.createOscillator(),v=context.createGain(),t=context.currentTime+k*.085;
      o.frequency.value=hz*[1,1.5,2][k];o.type=success?"sine":"triangle";
      v.gain.setValueAtTime(.001,t);v.gain.exponentialRampToValueAtTime(.5,t+.012);
      v.gain.exponentialRampToValueAtTime(.001,t+.9);
      o.connect(v).connect(gain);o.start(t);o.stop(t+1);
    }
  }
  function status(text){
    clearTimeout(fade);$("flight-event").textContent=text;
    fade=setTimeout(()=>{$("flight-event").textContent="";},1900);
  }
  function event(e){
    const labels={fuel:"Fuel cell +13%",dock:"Docked",beacon:"Beacon collected"};
    status(e.type==="impact"?"Hull contact · Fuel −13%":e.hit?labels[e.type]:"Gate missed");
    chime(e.hit,run.results.length-1);
  }
  function paint(s){
    showing=s;
    const ghost=challenge?Approach.ghost(rival,s.tick*Approach.dt):null;
    renderer.draw(s,mode,cockpit,controls.boost,mode==="replay"?s.tick*Approach.dt:clock,ghost);
    $("race-gap").hidden=!challenge;
    if(challenge)$("race-gap").textContent=ghost?"Ghost · "+Math.round(Math.abs(s.z-ghost.z))+" m "+(s.z>=ghost.z?"ahead":"behind"):"Ghost docked";
    if(mode!=="run"&&mode!=="replay")return;
    const i=s.results.length,target=course.gates[i];
    $("distance-bar").style.width=(100*s.z/Approach.length)+"%";
    gates.forEach((el,j)=>{el.className=s.results[j]?(s.results[j].hit?"hit":"miss"):"";});
    $("next-gate").textContent=(mode==="replay"?"Replay · ":"")+(target?target.kind+" 0"+(i+1):"Approach complete");
    $("remaining").textContent=(target?Math.ceil(target.z-s.z):0)+" m";
    $("speedometer").textContent=Math.round(s.speed);
    $("propellant").textContent=Math.round(s.fuel)+"%";
    $("collected").textContent=s.beacons+" / 3";
    if(sounding)motor.frequency.setTargetAtTime(24+s.speed*.28,context.currentTime,.07);
  }
  function frame(t){
    if(mode==="closed"||mode==="loading")return;
    const delta=Math.min(.15,Math.max(0,(t-previous)/1000));
    previous=t;clock+=delta;
    if(mode==="run"){
      debt+=delta;
      controls.x=Number(keys.has("d")||keys.has("arrowright"))-Number(keys.has("a")||keys.has("arrowleft"));
      controls.y=Number(keys.has("s")||keys.has("arrowdown"))-Number(keys.has("w")||keys.has("arrowup"));
      controls.boost=buttonBoost||keys.has(" ");controls.brake=buttonBrake||keys.has("shift");
      while(debt>=Approach.dt&&!run.finished){
        debt-=Approach.dt;
        const result=Approach.advance(course,run,controls);
        if(result)event(result);
        if(run.tick%5===0||result){
          tape.push({...run,results:run.results.slice(),hits:run.hits.slice()});
        }
      }
      if(run.finished){debrief();return;}
      paint(run);
    }else if(mode==="replay"){
      const tick=(t-startReplay)/(1000*Approach.dt);
      while(serial+1<tape.length && tape[serial+1].tick<=tick)serial++;
      paint(tape[serial]);
      if(serial>=tape.length-1){debrief();return;}
    }
    token=requestAnimationFrame(frame);
  }
  function resetInput(){
    keys.clear();buttonBoost=buttonBrake=false;grab=null;controls.aim=null;
    controls.boost=controls.brake=false;
  }
  function state(next){
    mode=next;
    const live=mode==="run"||mode==="replay";
    screen.classList.toggle("briefing",!live);
    $("telemetry").hidden=!live;
    $("dash").querySelector(".actions").hidden=mode==="replay";
    $("launch").hidden=live||mode==="done";
    $("logbook").hidden=mode!=="done";
    $("flight-pause").hidden=!live;
    $("flight-pause").setAttribute("aria-label",mode==="replay"?"End replay":"Pause");
    $("pilot-options").hidden=mode==="loading";
    for(const id of ["flight-camera","flight-audio","flight-snap"])$(id).hidden=mode==="loading";
    $("guide-ship").setAttribute("aria-pressed",String(controls.guide));
    $("flight-event").textContent="";
    cancelAnimationFrame(token);
    if(live){
      previous=performance.now();debt=0;token=requestAnimationFrame(frame);
      canvas.focus({preventScroll:true});
    }else{
      resetInput();
      if(motor)motor.frequency.setTargetAtTime(30,context.currentTime,.12);
      if(renderer&&mode!=="loading")paint(run);
    }
  }
  function briefing(resume=false){
    const moon=course.moon;
    $("flight-count").textContent=resume?"Flight paused":"Moonfall / Orbital approach";
    $("flight-name").textContent=resume?"Resume flight":moon.name;
    $("flight-name").classList.toggle("verbose",resume||moon.name.length>10);
    $("instructions").textContent="Fly through three blue beacons, refuel at amber gates and dock in the green ring. Steer with WASD, arrow keys or a drag. Tap a ring to aim.";
    $("conditions").textContent=mission.discover.name+" · T+"+moon.window.toFixed(2)+" h · "+(3-run.z/1000).toFixed(2)+" km";
    $("ghost").hidden=!rival;
    if(rival)$("ghost").querySelector("span").textContent="Race previous flight · "+rival.time.toFixed(2)+" s";
    $("ghost").setAttribute("aria-pressed",String(challenge));
    $("launch-manual").lastChild.textContent=resume?"Resume":"Launch";
    $("bypass").textContent=resume?"Restart approach ↻":"Skip to the surface →";
    state(resume?"paused":"ready");
  }
  function debrief(){
    const ok=run.docked;
    $("run-class").textContent=(run.assisted?"Assisted":"Manual")+" / "+course.moon.name;
    $("arrival").textContent=ok?"Docked":"Fly around";
    $("run-summary").textContent=ok?(run.beacons===3?
      "All three beacons linked. Carry your flight data into the outpost.":"The surface team has your flight data. Land now or try for all three beacons."):
      "You passed outside the docking ring. Retry the last 470 metres with your beacons and remaining fuel.";
    if(ok&&challenge){
      const delta=+(run.tick*Approach.dt-rival.time).toFixed(2);
      $("run-summary").textContent=(delta===0?"Matched your previous flight":Math.abs(delta)+" s "+(delta<0?"faster":"slower")+" than your previous flight")+". Collect beacons to increase your starting supplies.";
    }
    $("final-stats").replaceChildren();
    for(const [label,value] of [["Time",(run.tick*Approach.dt).toFixed(1)+"s"],["Beacons",run.beacons+" / 3"],["Fuel",Math.round(run.fuel)+"%"]]){
      const group=document.createElement("div"),name=document.createElement("small"),val=document.createElement("b");
      name.textContent=label;val.textContent=value;group.append(name,val);$("final-stats").append(group);
    }
    $("finish-flight").querySelector("span").textContent=ok?"Survey surface":"Retry docking";
    state("done");
  }
  function show(){
    document.querySelector("header").inert=$("overview").inert=$("deck").inert=true;
    document.body.classList.add("inflight");screen.hidden=false;
  }
  function loading(){
    show();state("loading");
    $("flight-count").textContent="Preparing flight";
    $("flight-title").textContent="Moonfall";
    $("flight-name").textContent="Moonfall";
    $("instructions").textContent="Fitting the moon’s orbit and tuning the beacon…";
  }
  function start(m){
    mission=m;course=Approach.route(m);run=Approach.initial();tape=[Approach.initial()];clock=0;
    rival=m.listen.flight?.track?m.listen.flight:null;challenge=!!rival;
    show();
    renderer=flightRenderer(canvas,course);renderer.resize();
    $("flight-title").textContent=m.listen.code+" / "+course.moon.name;
    briefing();
    $("launch-manual").focus({preventScroll:true});
  }
  function close(){
    if(mode==="closed")return;
    cancelAnimationFrame(token);clearTimeout(resizeTimer);clearTimeout(fade);resetInput();
    if(sounding)sound(false);
    context?.suspend().catch(()=>{});
    mode="closed";screen.hidden=true;renderer=null;mission=null;tape=[];
    document.querySelector("header").inert=$("overview").inert=$("deck").inert=false;
    document.body.classList.remove("inflight");
  }
  function launch(guide){
    if(!["ready","paused","done"].includes(mode))return;
    controls.guide=guide;state("run");
    status(guide?"Autopilot engaged":"Steer into the ring · Space to boost");
  }
  function pause(){
    if(mode==="replay"){debrief();return;}
    if(mode==="run")briefing(true);
  }
  function manual(){
    controls.aim=null;controls.guide=false;
    $("guide-ship").setAttribute("aria-pressed","false");
  }
  $("launch-manual").onclick=()=>launch(mode==="paused"&&controls.guide);
  $("launch-guide").onclick=()=>launch(true);
  $("guide-ship").onclick=()=>{
    controls.aim=null;controls.guide=!controls.guide;
    $("guide-ship").setAttribute("aria-pressed",String(controls.guide));
    status(controls.guide?"Autopilot engaged":"Manual control");
  };
  $("flight-pause").onclick=pause;
  $("flight-audio").onclick=()=>sound(!sounding);
  $("flight-camera").onclick=()=>{
    cockpit=!cockpit;$("flight-camera").querySelector("span").textContent=cockpit?"Cockpit":"Chase";
    if(mode==="ready")status("");
  };
  $("ghost").onclick=()=>{challenge=!challenge;$("ghost").setAttribute("aria-pressed",String(challenge));};
  $("retry-flight").onclick=()=>{
    if(run.docked){rival=Approach.report(course,run,tape);challenge=true;}
    run=Approach.initial();tape=[Approach.initial()];briefing();
  };
  $("replay-run").onclick=()=>{
    if(!tape.length)return;
    serial=0;startReplay=performance.now();state("replay");
  };
  $("finish-flight").onclick=()=>{
    if(run.docked)finish(Approach.report(course,run,tape));
    else{Approach.retryDock(run);launch(controls.guide);}
  };
  $("bypass").onclick=()=>{
    if(mode==="paused")$("retry-flight").click();
    else skip();
  };
  $("hangar-exit").onclick=()=>quit();
  $("flight-snap").onclick=()=>{
    const a=document.createElement("a");a.download="moonfall-"+course.seed+".png";a.href=canvas.toDataURL();a.click();
  };
  $("csv-run").onclick=()=>{
    const headers="Seconds,X_m,Y_m,Distance_m,Speed_m_s,Fuel_pct,Beacons,Impacts,Assisted";
    const rows=tape.map(s=>[s.tick*Approach.dt,s.x,s.y,s.z,s.speed,s.fuel,s.beacons,s.hits.length,+s.assisted]
      .map(x=>Math.round(x*1000)/1000).join(","));
    download([headers,...rows].join("\n"),"text/csv","approach-"+course.seed+".csv");
  };
  canvas.onpointerdown=e=>{
    if(mode!=="run"||!e.isPrimary)return;
    manual();canvas.setPointerCapture(e.pointerId);
    const target=renderer.aim();
    if(target && (Math.hypot(e.clientX-target.px,e.clientY-target.py)<38 ||
        Math.hypot(e.clientX-target.x,e.clientY-target.y)<Math.max(38,target.r*1.42))){
      controls.aim=target.goal;status("Target locked");
    }
    grab={x:e.clientX,y:e.clientY,ox:run.x,oy:run.y};
  };
  canvas.onpointermove=e=>{
    if(!grab||!e.isPrimary||mode!=="run")return;
    const dx=e.clientX-grab.x,dy=e.clientY-grab.y;
    if(Math.hypot(dx,dy)<6)return;
    const scale=380/Math.min(canvas.clientHeight,canvas.clientWidth);
    controls.aim={x:Approach.clampX(grab.ox+dx*scale),y:Approach.clampY(grab.oy+dy*scale)};
  };
  canvas.onlostpointercapture=()=>{grab=null;};
  for(const id of ["brake","boost"]){
    const el=$(id),set=on=>{if(id==="brake")buttonBrake=on;else buttonBoost=on;};
    el.onpointerdown=e=>{el.setPointerCapture(e.pointerId);set(true);};
    el.onlostpointercapture=()=>set(false);
  }
  addEventListener("keydown",e=>{
    if(["closed","loading"].includes(mode)||e.ctrlKey||e.metaKey||e.altKey||document.querySelector("dialog[open]"))return;
    const key=e.key.toLowerCase();
    if(key==="escape"||key==="p"){
      if(!e.repeat){if(mode==="paused")launch(controls.guide);else pause();}
      return;
    }
    if(mode!=="run")return;
    if(key==="g"&&!e.repeat)$("guide-ship").click();
    if(key==="c"&&!e.repeat)$("flight-camera").click();
    if(!["w","a","s","d","arrowup","arrowleft","arrowdown","arrowright"," ","shift"].includes(key))return;
    if(key===" "&&e.target.closest("button"))return;
    if(key!==" "&&key!=="shift")manual();
    e.preventDefault();keys.add(key);
  });
  addEventListener("keyup",e=>keys.delete(e.key.toLowerCase()));
  addEventListener("blur",()=>{resetInput();pause();});
  document.addEventListener("visibilitychange",()=>{if(document.hidden){pause();if(sounding)sound(false);}});
  new ResizeObserver(()=>{
    clearTimeout(resizeTimer);
    resizeTimer=setTimeout(()=>{
      if(!renderer)return;
      renderer.resize();paint(showing||run);
    },120);
  }).observe(canvas);
  return {start,close,loading};
}
