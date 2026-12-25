// Ocean expeditions have their own data chain. A space mission can seed one
// without duplicating its images or mutating the original flight.
const Ocean=(()=>{
  const steps=["echo","dive","reef","book"];
  const labels=["Locate","Dive","Grow","Story"];
  const {text,num,integer,flag,file}=Mission;
  function notes(value){
    if(!Array.isArray(value)||value.length!==5)throw Error("Five notes required");
    return value.map(n=>integer(n,7));
  }
  function create(name,moon,source={}){
    const star=Mission.create(name);
    const moons=["Vesper","Nacre","Halcyon","Boreal","Thalassa","Serein"];
    return {version:1,mode:"ocean",name:star.name,seed:star.seed,
      moon:text(moon??(star.name==="Lyra 47"?"Vesper":moons[star.seed%moons.length]),64),
      source:{...(source.notes!=null&&{notes:notes(source.notes)}),...(source.crew!=null&&{crew:integer(source.crew,10000)})},
      echo:null,dive:null,reef:null,book:null,drafts:{}};
  }
  function fromSpace(m){
    return create(m.name,m.discover?.moon?.name,{crew:m.land?.outpost?.crew,notes:m.listen?.contact?.notes});
  }
  function clean(step,v){
    if(step==="echo")return {x:num(v.x,0,1),y:num(v.y,0,1),depth:num(integer(v.depth,1800),150,1800),
      frequency:num(v.frequency,20,2000),confidence:num(v.confidence,0,1),notes:notes(v.notes),image:file(v.image)};
    if(step==="dive"){
      if(!Array.isArray(v.route)||!v.route.length||v.route.length>160)throw Error("Invalid dive track");
      if(!Array.isArray(v.finds)||!v.finds.length||v.finds.length>6||
        new Set(v.finds.map(f=>f.id)).size!==v.finds.length)throw Error("Invalid species list");
      const finds=v.finds.map(f=>({id:integer(f.id,5),name:text(f.name,52),depth:integer(f.depth,5000),sprite:file(f.sprite,false,true)}));
      const route=v.route.map(point=>{
        if(!Array.isArray(point)||point.length!==2)throw Error("Invalid fix");
        return point.map(p=>num(p,0,1));
      });
      return {finds,image:file(v.image),route,time:num(v.time,0,1e7),song:flag(v.song)};
    }
    if(step==="reef")return {name:text(v.name,60),diversity:integer(v.diversity,100),cycles:integer(v.cycles,1e7),
      visitors:integer(v.visitors,1e7),corals:integer(v.corals,1e7),image:file(v.image)};
    if(step==="book")return {title:text(v.title,120),author:v.author===""?"":text(v.author,80)};
    throw Error("Unknown expedition stage");
  }
  function progress(m){return steps.filter(s=>m[s]).length;}
  function load(raw){
    if(raw?.mode!=="ocean"||raw.version!==1)throw Error("Invalid ocean record");
    const m=create(raw.name,raw.moon,raw.source);
    if(m.seed!==raw.seed)throw Error("Changed system");
    for(const [i,s] of steps.entries()){
      if(raw[s]!=null){
        if(progress(m)!==i)throw Error("Missing stage");
        m[s]=clean(s,raw[s]);
      }
      if(raw.drafts?.[s]!=null)m.drafts[s]=Mission.draft(raw.drafts[s]);
    }
    return m;
  }
  function downstream(m,i){return steps.slice(i+1).some(s=>m[s]!=null||m.drafts[s]!=null);}
  function complete(m,i,value){
    if(!Number.isInteger(i)||i<0||i>progress(m))throw Error("Finish the previous stage first");
    const step=steps[i],next=clean(step,value);
    const result={...m,[step]:next,drafts:{...m.drafts}};
    // Captions and artwork in the book depend on the actual photographs
    // selected downstream. Never overwrite an existing publication.
    if(m[step]&&JSON.stringify(next)!==JSON.stringify(m[step])){
      for(const key of steps.slice(i+1)){
        result[key]=null;delete result.drafts[key];
      }
    }
    return result;
  }
  return {create,fromSpace,clean,progress,steps,labels,load,downstream,complete};
})();
