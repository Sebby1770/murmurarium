// Deepfield v1 flight records are JSON only. Never put user HTML into a frame.
const Mission = (() => {
  const steps = ["discover", "listen", "land", "publish"];
  const labels = ["Discover", "Listen", "Land", "Publish"];

  function seedOf(name) {
    let h=2166136261;
    for (const c of name.trim().normalize("NFC").toLowerCase()) h=Math.imul(h^c.codePointAt(0),16777619);
    return h>>>0;
  }
  function random(seed) {
    return () => {
      seed = (seed + 0x6D2B79F5) | 0;
      let z = Math.imul(seed ^ seed>>>15, seed|1);
      z ^= z + Math.imul(z ^ z>>>7, z|61);
      return ((z ^ z>>>14)>>>0)/4294967296;
    };
  }
  const names=["Vela","Eridanus","Nix","Corvus","Pavo","Mira","Vega","Caelum","Aquila","Indus","Cetus","Altair","Sable","Vesper","Atria","Elara","Lumen","Antlia","Vela Minor","Delta","Ara","Dorado"];
  const suggest=()=>names[Math.floor(Math.random()*names.length)]+" "+(10+Math.floor(Math.random()*980));
  function text(v,max=120) {
    if (typeof v!=="string" || !v.trim() || v.length>max || /[\u0000-\u0008]/.test(v)) throw Error("Invalid text");
    return v.trim();
  }
  function num(v,lo,hi) {
    if (!Number.isFinite(v) || v<lo || v>hi) throw Error("Measurement outside limits");
    return v;
  }
  function file(v,audio=false,png=false) {
    const prefix=audio ? "data:audio/wav;base64," : png?"data:image/png;base64,":"data:image/jpeg;base64,";
    if (typeof v!=="string" || v.length>(png?220000:850000) || !v.startsWith(prefix)) throw Error("Invalid media");
    const data = v.slice(prefix.length);
    if (!/^[A-Za-z0-9+/]+={0,2}$/.test(data) || data.length%4 || !data.startsWith(audio?"UklGR":png?"iVBOR":"/9j/")) {
      throw Error("Invalid media data");
    }
    return v;
  }
  function choice(value,options) {
    if(!options.includes(value))throw Error("Unknown selection");
    return value;
  }
  const molecules=["H2O","CO2","CH4","O2","NH3","CO"];
  function spectrum(v) {
    if(!Array.isArray(v.gases)||v.gases.length>6||new Set(v.gases).size!==v.gases.length)
      throw Error("Invalid spectrum");
    return {gases:v.gases.map(g=>choice(g,molecules)),target:choice(v.target,molecules),
      exposure:num(v.exposure,1,10000),confidence:num(v.confidence,0,1)};
  }
  function contact(v) {
    if(!Array.isArray(v.notes)||v.notes.length!==5||!v.notes.every(Number.isInteger))
      throw Error("Invalid melody");
    return {notes:v.notes.map(n=>num(n,0,7)),reply:choice(v.reply,["greet","trace","echo"]),answer:text(v.answer,200)};
  }
  function samples(v) {
    if(!Array.isArray(v)||v.length>8) throw Error("Invalid sample collection");
    return v.map(s=>({name:text(s.name,80),x:num(s.x,0,1),y:num(s.y,0,1),detail:text(s.detail,200)}));
  }
  function flag(v){
    if(typeof v!=="boolean")throw Error("Expected a boolean");
    return v;
  }
  function integer(v,max){
    if(!Number.isInteger(v))throw Error("Expected a count");
    return num(v,0,max);
  }
  function moon(v){
    return {name:text(v.name,64),period:num(v.period,.01,100),phase:num(v.phase,0,1),
      radius:num(v.radius,.01,.7),confidence:num(v.confidence,0,1),window:num(v.window,0,1000)};
  }
  function flight(v){
    const track=v.track;
    if(track!=null&&(!Array.isArray(track)||track.length<2||track.length>180))throw Error("Invalid track length");
    return {destination:text(v.destination,64),time:num(v.time,0,3600),fuel:num(v.fuel,0,100),
      beacons:integer(v.beacons,3),assisted:flag(v.assisted),
      ...(track!=null&&{track:track.map(p=>{
        if(!Array.isArray(p)||p.length!==3)throw Error("Invalid waypoint");
        return [num(p[0],-157,157),num(p[1],-99,99),num(p[2],0,3000)];
      })})};
  }
  function outpost(v){
    const types=["hub","solar","battery","habitat","greenhouse","drill","relay"];
    if(!Array.isArray(v.modules)||!v.modules.length||v.modules.length>36)throw Error("Invalid station plan");
    const modules=v.modules.map(m=>({type:choice(m.type,types),x:num(m.x,0,1),y:num(m.y,0,1)}));
    return {name:text(v.name,64),modules,crew:integer(v.crew,10000),power:num(v.power,-10000,10000),
      days:num(v.days,0,10000),stable:flag(v.stable)};
  }
  function clean(step,v) {
    if (step==="discover") {
      if (![0,1].includes(v.index)) throw Error("Select a candidate");
      return {index:v.index,name:text(v.name,86),period:num(v.period,.00001,10000),
        depth:num(v.depth,0,1),duration:num(v.duration,0,10000),
        holdout:v.holdout===null ? null : num(v.holdout,-1,1),repeats:num(v.repeats,0,10000),image:file(v.image),
        ...(v.spectrum!=null && {spectrum:spectrum(v.spectrum)}),
        ...(v.moon!=null && {moon:moon(v.moon)})};
    }
    if (step==="listen") return {frequency:num(v.frequency,0,1e6),code:text(v.code,30),
      message:text(v.message,500),image:file(v.image),audio:file(v.audio,true),
      ...(v.contact!=null && {contact:contact(v.contact)}),
      ...(v.flight!=null && {flight:flight(v.flight)})};
    if (step==="land") {
      if (!Array.isArray(v.sites) || !v.sites.length || v.sites.length>24) throw Error("Invalid survey");
      const sites=v.sites.map(s=>({name:text(s.name),x:num(s.x,0,1),y:num(s.y,0,1)}));
      return {title:text(v.title),elevation:num(v.elevation,-1e6,1e6),sites,image:file(v.image),
        ...(v.samples!=null && {samples:samples(v.samples)}),
        ...(v.outpost!=null && {outpost:outpost(v.outpost)})};
    }
    if (step==="publish") return {title:text(v.title,240)};
    throw Error("Unknown stage");
  }
  function create(raw) {
    const name=text(text(raw,30).normalize("NFC"),30);
    return {version:1,name,seed:seedOf(name),discover:null,listen:null,land:null,publish:null,drafts:{}};
  }
  function draft(raw) {
    if (raw===null || raw===undefined) return null;
    const value=JSON.stringify(raw);
    if (value.length>120000 || typeof raw!=="object") throw Error("Draft is too large");
    return JSON.parse(value,(k,v)=>["__proto__","constructor","prototype"].includes(k) ? undefined : v);
  }
  function progress(m) { return steps.filter(step=>m[step]).length; }
  function load(m) {
    if (m?.version!==1) throw Error("Unsupported file");
    const record=create(m.name);
    if (m.seed!==record.seed) throw Error("Mission name changed");
    steps.forEach((step,i)=>{
      if (m[step]!=null) {
        if (progress(record)!==i) throw Error("Missing stage");
        record[step]=clean(step,m[step]);
      }
      if (m.drafts?.[step]!=null) record.drafts[step]=draft(m.drafts[step]);
    });
    if(record.discover?.moon&&record.listen&&!record.land&&m.drafts?.approach?.pending===true)
      record.drafts.approach={pending:true};
    return record;
  }
  // A partial survey or publication can contain hours of work before its
  // first completion. Protect it just like a finished stage on a replay.
  function downstream(m,i) {
    return steps.slice(i+1).some(step=>m[step]!=null||m.drafts[step]!=null);
  }
  function complete(m,i,value) {
    if (i<0 || i>progress(m)) throw Error("Finish the previous stage first");
    const step=steps[i], next=clean(step,value);
    // Replaying a station should keep later work if the physical inputs match.
    const same=(a,b)=>JSON.stringify({...a,image:null,audio:null})===JSON.stringify({...b,image:null,audio:null});
    // The radio cannot include the separate flight desk's result.
    if(step==="listen" && m.listen?.flight && !next.flight &&
       same({...m.listen,flight:undefined},next))next.flight=m.listen.flight;
    const changed=m[step] && !same(m[step],next);
    const result={...m,[step]:next,drafts:{...m.drafts}};
    if(changed||i>=2)delete result.drafts.approach;
    if (changed) for (const later of steps.slice(i+1)) {
      result[later]=null;
      delete result.drafts[later];
    }
    return result;
  }
  function messageJSON(data) {
    return JSON.stringify(data).replace(/</g,"\\u003c").replace(/>/g,"\\u003e");
  }
  return {steps,labels,create,suggest,seedOf,random,clean,draft,load,progress,downstream,complete,messageJSON,
    text,num,integer,flag,file};
})();
