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
  function file(v,audio=false) {
    const prefix=audio ? "data:audio/wav;base64," : "data:image/jpeg;base64,";
    if (typeof v!=="string" || v.length>850000 || !v.startsWith(prefix)) throw Error("Invalid media");
    const data = v.slice(prefix.length);
    if (!/^[A-Za-z0-9+/]+={0,2}$/.test(data) || data.length%4 || !data.startsWith(audio?"UklGR":"/9j/")) {
      throw Error("Invalid media data");
    }
    return v;
  }
  function clean(step,v) {
    if (step==="discover") {
      if (![0,1].includes(v.index)) throw Error("Select a candidate");
      return {index:v.index,name:text(v.name,86),period:num(v.period,.00001,10000),
        depth:num(v.depth,0,1),duration:num(v.duration,0,10000),
        holdout:v.holdout===null ? null : num(v.holdout,-1,1),repeats:num(v.repeats,0,10000),image:file(v.image)};
    }
    if (step==="listen") return {frequency:num(v.frequency,0,1e6),code:text(v.code,30),
      message:text(v.message,500),image:file(v.image),audio:file(v.audio,true)};
    if (step==="land") {
      if (!Array.isArray(v.sites) || !v.sites.length || v.sites.length>24) throw Error("Invalid survey");
      const sites=v.sites.map(s=>({name:text(s.name),x:num(s.x,0,1),y:num(s.y,0,1)}));
      return {title:text(v.title),elevation:num(v.elevation,-1e6,1e6),sites,image:file(v.image)};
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
    return record;
  }
  function complete(m,i,value) {
    if (i<0 || i>progress(m)) throw Error("Finish the previous stage first");
    const step=steps[i], next=clean(step,value);
    // Replaying a station should keep later work if the physical inputs match.
    const same=(a,b)=>JSON.stringify({...a,image:null,audio:null})===JSON.stringify({...b,image:null,audio:null});
    const changed=m[step] && !same(m[step],next);
    const result={...m,[step]:next,drafts:{...m.drafts}};
    if (changed) for (const later of steps.slice(i+1)) {
      result[later]=null;
      delete result.drafts[later];
    }
    return result;
  }
  function messageJSON(data) {
    return JSON.stringify(data).replace(/</g,"\\u003c").replace(/>/g,"\\u003e");
  }
  return {steps,labels,create,suggest,seedOf,random,clean,draft,load,progress,complete,messageJSON};
})();
