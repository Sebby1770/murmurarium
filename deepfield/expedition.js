// Working copies for an upstream station are isolated until the player
// confirms a branch. They survive reopening a tab and exporting the log.
const Expedition=(()=>{
  const sea=m=>m?.mode==="ocean";
  const model=m=>sea(m)?Ocean:Mission;
  function load(raw){
    if(raw?.mode!=null&&!sea(raw))throw Error("Unknown expedition");
    const m=model(raw).load(raw);
    for(const key of model(m).steps){
      if(raw.edits?.[key]!=null)(m.edits??={})[key]=Mission.draft(raw.edits[key]);
    }
    return m;
  }
  function edit(m,i,newDraft){
    const route=model(m),key=route.steps[i];
    const bucket=route.downstream(m,i)?"edits":"drafts";
    return {...m,[bucket]:{...m[bucket],[key]:Mission.draft(newDraft)}};
  }
  function discard(m,key){
    if(m.edits?.[key]==null)return m;
    const {edits,...rest}=m;
    const copy={...edits};delete copy[key];
    return Object.keys(copy).length?{...rest,edits:copy}:rest;
  }
  function finish(m,i,value){
    const route=model(m),key=route.steps[i];
    let result=route.complete(m,i,value);
    if(m.edits?.[key]!=null)result.drafts[key]=m.edits[key];
    result=discard(result,key);
    if(key==="dive"&&result.drafts.dive?.pendingPhoto){
      const {pendingPhoto,thumbnail,...rest}=result.drafts.dive;
      result.drafts.dive=rest;
    }
    if(route.downstream(m,i)&&!route.downstream(result,i)){
      for(const k of route.steps.slice(i+1))result=discard(result,k);
    }
    return result;
  }
  // Pre-ocean apps also read this database and auto-save the most recent
  // flight. They must skip sea records instead of treating them as blank flights.
  function stored(entry){
    const {id,updated,mission}=entry;
    return sea(mission)?{id,updated,ocean:mission}:entry;
  }
  function read(entry){
    return {id:entry.id,updated:entry.updated,mission:load(entry.ocean??entry.mission)};
  }
  return {model,sea,load,edit,discard,finish,stored,read};
})();
