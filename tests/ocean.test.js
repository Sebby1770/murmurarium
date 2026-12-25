import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { runInThisContext } from "node:vm";

// Use the browser sources directly so the model tests also run before assembly.
const read=name=>readFileSync(new URL("../deepfield/"+name+".js",import.meta.url),"utf8");
const source=["mission","ocean","expedition","trench"].map(read).join("\n");
const {Mission:M,Ocean:O,Expedition:E,Trench:T}=runInThisContext(
  "(()=>{"+source+"\nreturn {Mission,Ocean,Expedition,Trench};})()");
const copy=value=>JSON.parse(JSON.stringify(value));
const image="data:image/jpeg;base64,/9j/2Q==";
const photo="data:image/jpeg;base64,/9j/AA==";
const sprite="data:image/png;base64,iVBORw0KGgo=";
const notes=[0,2,4,5,7];
const echo={x:.21,y:.82,depth:980,frequency:220,confidence:.97,notes,image};
const jelly={id:0,name:"Crown jelly",depth:181,sprite};
const ray={id:5,name:"Choir ray",depth:980,sprite};
const dive={finds:[jelly],route:[[.05417,.19605],[.06,.18]],time:3.11,song:false,image};
const reef={name:"Vesper Reef",corals:3,cycles:2,visitors:1,diversity:40,image};
const book={title:"Under the ice",author:"A. Pilot"};
const origin=O.create("Lyra 47");
const located=E.finish(origin,0,echo);
const surveyed=E.finish(located,1,dive);
const garden=E.finish(surveyed,2,reef);
const published=E.finish(garden,3,book);
const entry=mission=>({id:"log-47",updated:1001,mission});
const reopen=m=>E.read(copy(E.stored(entry(m)))).mission;

function moonfall(){
  const discovery={index:0,name:"Lyra 47 b",period:3.48,depth:.011,duration:4.2,holdout:null,
    repeats:12,image,moon:{name:"Nacre",period:.42,phase:.1,radius:.25,confidence:.93,window:5}};
  const signal={frequency:142.00207,code:"DF-414",message:"Find the light",audio:"data:audio/wav;base64,UklGRg==",
    image,contact:{notes,reply:"echo",answer:"Meet me at the shore"}};
  const landing={title:"North coast",elevation:39,sites:[{name:"Base",x:.5,y:.5}],image,
    outpost:{name:"North",modules:[{type:"hub",x:.5,y:.5}],crew:6,power:32,days:3,stable:true}};
  return [discovery,signal,landing,{title:"North coast"}].reduce((m,value,index)=>E.finish(m,index,value),M.create("Lyra 47"));
}

test("the sea inherits the moon, notes and crew without sharing the flight's data",()=>{
  const flight=moonfall(),before=copy(flight),sea=O.fromSpace(flight);
  assert.equal(E.model(flight),M);
  assert.equal(E.model(sea),O);
  assert.deepEqual(sea,O.create(flight.name,"Nacre",{notes,crew:6}));
  assert.deepEqual(O.fromSpace(M.create("Lyra 47")),origin);
  assert.equal(sea.seed,flight.seed);
  assert.equal(sea.moon,"Nacre");
  sea.source.notes[0]=7;
  assert.deepEqual(flight,before);
  assert.equal(O.progress(sea),0);
  assert.equal(M.progress(flight),4);
});

test("the storage envelope hides sea entries from old flight readers",()=>{
  const old=entry(moonfall()),current=entry(published);
  assert.deepEqual(E.stored(old),old);
  assert.deepEqual(E.read(copy(old)),old);
  const stored=E.stored(current);
  // Previous builds read only entry.mission and skip records that throw.
  assert.throws(()=>M.load(stored.mission),/Unsupported file/);
  assert.deepEqual(E.read(copy(stored)),current);
  assert.deepEqual(E.read(copy(current)),current);
  assert.deepEqual(E.load(copy(published)),published);
  assert.deepEqual([origin,located,surveyed,garden,published].map(O.progress),[0,1,2,3,4]);
});

test("an interrupted scan survives export without overwriting the reef or committed finds",()=>{
  const original=E.edit(E.edit(surveyed,1,{found:[0]}),2,{cells:[[2,3]],cycle:1});
  assert.equal(O.downstream(original,1),true);
  const revision={found:[0,5],route:dive.route,paint:2};
  const working=E.edit(original,1,revision);
  const restored=reopen(working);
  assert.deepEqual(E.load(copy(working)),restored);
  assert.deepEqual(restored.drafts,original.drafts);
  assert.deepEqual(restored.dive,surveyed.dive);
  assert.deepEqual(restored.edits.dive,revision);
  revision.found.length=0;
  assert.deepEqual(working.edits.dive.found,[0,5]);
  const branch=E.finish(restored,1,{...dive,finds:[jelly,ray]});
  assert.deepEqual(branch.drafts.dive.found,[0,5]);
  assert.equal(O.downstream(branch,1),false);
  assert.equal(branch.edits,undefined);
  assert.deepEqual(E.discard(restored,"dive"),original);
  assert.deepEqual(restored.drafts.reef,{cells:[[2,3]],cycle:1});
});

test("pending story photographs survive interruption and are consumed exactly once",()=>{
  const pending={pos:[.06,.18],found:[0],thumbnail:photo,pendingPhoto:true};
  for(const m of [surveyed,published]){
    const saved=reopen(E.edit(m,1,pending));
    const edit=saved.edits?.dive??saved.drafts.dive;
    assert.deepEqual(edit,pending);
    const next=E.finish(saved,1,{...dive,image:edit.thumbnail});
    assert.equal(next.dive.image,photo);
    assert.equal(next.book,null);
    assert.deepEqual(next.drafts.dive,{pos:pending.pos,found:[0]});
    assert.equal(next.edits,undefined);
    assert.equal(saved.dive.image,image);
    assert.deepEqual(reopen(next),next);
  }
});

test("replaying a completed stage keeps downstream work until evidence changes",()=>{
  let working=E.edit(published,3,{page:3,author:"new author"});
  working=E.edit(working,2,{cycle:4});
  working=E.edit(working,1,{paint:1});
  const original=copy(working);
  const unchanged=E.finish(working,1,copy(dive));
  assert.equal(O.progress(unchanged),4);
  assert.deepEqual(unchanged.edits,{reef:{cycle:4}});
  assert.deepEqual(unchanged.drafts.dive,{paint:1});
  assert.deepEqual(unchanged.drafts.book,original.drafts.book);
  const newReef=E.finish(working,2,{...reef,cycles:4});
  assert.equal(O.progress(newReef),3);
  assert.deepEqual(newReef.edits,{dive:{paint:1}});
  assert.deepEqual(newReef.drafts,{reef:{cycle:4}});
  const replacement=E.finish(working,0,{...echo,image:photo});
  assert.equal(O.progress(replacement),1);
  assert.deepEqual(replacement.drafts,{});
  assert.equal(replacement.edits,undefined);
  assert.deepEqual(working,original);
});

test("flight edits also survive a restart and branch independently",()=>{
  const flight=E.edit(moonfall(),3,{author:"Expedition crew"});
  const edit=reopen(E.edit(flight,1,{matched:4}));
  assert.deepEqual(edit.edits.listen,{matched:4});
  assert.deepEqual(E.discard(edit,"listen"),flight);
  const changed=E.finish(edit,1,{...flight.listen,message:"New signal"});
  assert.equal(M.progress(changed),2);
  assert.equal(changed.land,null);
  assert.deepEqual(changed.drafts,{listen:{matched:4}});
  assert.deepEqual(flight.drafts.publish,{author:"Expedition crew"});
});

test("imports reject unknown modes, skipped stages and malformed notes, edits or crew",()=>{
  for(const override of [{version:2},{seed:1},{mode:"other"},{moon:" "},{book},
    {source:{notes:[5]}},{source:{notes:[0,1,2,3,8]}},{source:{crew:-1}},
    {drafts:{dive:"invalid"}},{edits:{reef:{title:"a".repeat(120001)}}}]){
    assert.throws(()=>E.load({...origin,...override}));
  }
  for(const index of [-1,.5,1,4])assert.throws(()=>O.complete(origin,index,echo));
  const odd=E.edit(origin,0,JSON.parse('{"point":{"x":0.4,"constructor":"ignore"},"__proto__":{"extra":1}}'));
  assert.deepEqual(odd.drafts.echo,{point:{x:.4}});
  const safe=M.messageJSON(O.create("</script>","<ocean>"));
  assert.ok(!safe.includes("<"));
  assert.equal(E.load(JSON.parse(safe)).moon,"<ocean>");
});

test("each instrument validates its measurements, media and collection limits",()=>{
  const reject=(key,base,patches)=>{
    for(const patch of patches)assert.throws(()=>O.clean(key,{...base,...patch}),key+" / "+Object.keys(patch)[0]);
  };
  reject("echo",echo,[{notes:[0,1,2,3,4.5]},{x:-.1},{y:NaN},{depth:149},{depth:1801},
    {frequency:19},{frequency:Infinity},{confidence:1.1},{image:sprite}]);
  reject("dive",dive,[{route:[]},{route:Array(161).fill([0,0])},{route:[[1,2]]},{route:[[1]]},
    {route:[[0,null]]},{finds:[]},{finds:[jelly,jelly]},{time:-3},{song:1}]);
  for(const patch of [{id:6},{depth:.1},{name:""},{sprite:image},{sprite:"https://example.org/a.png"},
    {sprite:"data:image/png;base64,iVBORw0KGgo="+"A".repeat(220000)}]){
    assert.throws(()=>O.clean("dive",{...dive,finds:[{...jelly,...patch}]}));
  }
  reject("reef",reef,[{cycles:-1},{corals:.5},{visitors:NaN},{diversity:101},{name:"x".repeat(61)}]);
  reject("book",book,[{title:" "},{author:"a".repeat(81)}]);
  assert.equal(O.clean("book",{...book,author:""}).author,"");
});

test("a repeatable sea chart anchors the ray to the sonar depth and carries the crew",()=>{
  const m=E.finish(O.fromSpace(moonfall()),0,echo);
  const chart=T.chart(m);
  assert.equal(chart.crew,6);
  assert.equal(chart.depthAt(chart.sites[5]),echo.depth);
  assert.deepEqual(T.chart(reopen(m)).sites,chart.sites);
  assert.notDeepEqual(T.chart({...m,moon:"Vesper"}).sites,chart.sites);
  assert.notDeepEqual(T.chart({...m,echo:{...echo,x:.95}}).sites,chart.sites);
  assert.deepEqual(T.animal(chart.sites[5],100),chart.sites[5]);
  assert.notDeepEqual(T.animal(chart.sites[1],100),chart.sites[1]);
});

function follow(chart,s,id){
  T.track(s,id);
  for(let tick=0;tick<1800;tick++){
    const result=T.step(chart,s,{});
    if(result)return result;
  }
  assert.fail("No scan or visit at site "+id+" on chart "+chart.seed);
}

test("tracking reaches all six creatures across 120 seeded seas and never double-counts",()=>{
  for(let i=0;i<120;i++){
    const m=E.finish(O.create("Sea "+i),0,{...echo,x:i/119,y:1-i/119,depth:i%2?150:1800});
    const chart=T.chart(m),s=T.restore(m);
    for(let count=1;count<=6;count++){
      const id=T.next(chart,s).id;
      assert.deepEqual(follow(chart,s,id),{type:"find",id});
      assert.equal(s.found.length,count);
      assert.equal(s.target,null);
    }
    assert.equal(new Set(s.found).size,6);
    assert.equal(T.next(chart,s).id,5);
    assert.deepEqual(follow(chart,s,5),{type:"visit",id:5});
    assert.equal(s.found.length,6);
    assert.equal(s.logs,0);
  }
});

test("manual steering interrupts a partial scan, and a tap moves to a new destination",()=>{
  const c=T.chart(located),s=T.restore(located);
  T.track(s,0);
  for(let i=0;i<180&&s.scan<.25;i++)T.step(c,s,{});
  assert.ok(s.scan>=.25&&s.scan<1);
  T.step(c,s,{right:true});
  assert.deepEqual([s.target,s.scan,s.found.length],[null,0,0]);
  T.ping(s);
  const origin={x:s.x,y:s.y},goal={x:780,y:970};
  T.manual(s,goal);
  for(let i=0;i<480;i++)T.step(c,s,{});
  assert.equal(s.destination,null);
  assert.ok(T.dist(s,goal)<10);
  assert.deepEqual(s.lastPing,origin);
  assert.deepEqual(follow(c,s,0),{type:"find",id:0});
});

test("boost speeds travel while long crossings keep the path normalized and bounded",()=>{
  const c=T.chart(located),s=T.restore(located),slow=T.restore(located);
  const initial=T.position(s);
  for(let i=0;i<60;i++){
    T.step(c,s,{right:true,boost:true});
    T.step(c,slow,{right:true});
  }
  assert.ok(s.x>slow.x);
  for(let i=0;i<8;i++){
    const left=!!(i%2);
    const controls={left,up:left,right:!left,down:!left,boost:true};
    for(let j=0;j<1250;j++){
      T.step(c,s,controls);
      assert.ok(s.route.length<=160);
    }
    assert.deepEqual(T.position(s),left?[0,0]:[1,1]);
  }
  assert.deepEqual(s.route[0],initial);
  assert.ok(s.route.length>1);
  assert.ok(s.route.every(point=>point.length===2&&point.every(n=>n>=0&&n<=1)));
  assert.deepEqual(O.clean("dive",{...dive,route:s.route}).route,s.route);
});

test("a paused dive restores its route, positions, scanned animals and song",()=>{
  const chart=T.chart(located),s=T.restore(located);
  for(const id of [5,3,0,2,1,4])follow(chart,s,id);
  s.song=true;
  s.paint=2;
  const save=T.save(s);
  const restored=reopen(E.edit(located,1,save));
  const fresh=T.restore({...restored,draft:restored.drafts.dive});
  assert.deepEqual(T.save(fresh),save);
  assert.equal(fresh.song,true);
  assert.equal(fresh.target,null);
  assert.equal(fresh.vx,0);
  assert.equal(fresh.vy,0);
  assert.deepEqual(T.position(T.restore(surveyed)),dive.route.at(-1));
});

test("invalid draft fields cannot move outside the chart or unlock the finale early",()=>{
  const fallback=T.restore(surveyed);
  const draft={pos:[12,0],route:[[.3,-1]],found:[0,0,5,8,null,1.5],time:NaN,paint:3,song:true};
  const s=T.restore({...surveyed,draft});
  assert.deepEqual(T.position(s),T.position(fallback));
  assert.deepEqual(s.route,dive.route);
  assert.deepEqual(s.found,[0,5]);
  assert.equal(s.song,false);
  assert.equal(s.paint,0);
  assert.equal(s.t,dive.time);
});

test("recorders require a nearby ping, survive interruptions and unlock a fourth paint",()=>{
  const c=T.chart(located);
  let s=T.restore(located);
  T.track(s,1);
  assert.equal(T.search(c,s).recovered,false);
  assert.equal(s.target,null);
  assert.equal(s.logs,0);
  for(const wreck of c.wrecks){
    assert.equal(T.search(c,s).recovered,false);
    s=T.restore({...located,draft:copy(T.save(s))});
    assert.equal(s.hunt,true);
    T.manual(s,wreck);
    for(let tick=0;tick<1800&&s.destination;tick++)T.step(c,s,{});
    assert.ok(T.dist(s,wreck)<=155);
    assert.equal(s.logs,wreck.id);
    assert.equal(T.search(c,s).recovered,true);
    assert.equal(s.logs,wreck.id+1);
    assert.equal(s.hunt,false);
    assert.equal(s.paint,wreck.id===2?3:0);
  }
  T.search(c,s);
  const saved=T.restore({...located,draft:copy(T.save(s))});
  assert.deepEqual([saved.logs,saved.paint,saved.found.length],[3,3,0]);
});

test("the melody accepts repeats and retains a matching first note after a mistake",()=>{
  const call=[3,3,1,4,7];
  let progress=0;
  for(const key of [3,3,7])progress=T.pad(call,progress,key);
  assert.equal(progress,0);
  for(const key of [3,3,1,3])progress=T.pad(call,progress,key);
  assert.equal(progress,1);
  for(const key of call.slice(1))progress=T.pad(call,progress,key);
  assert.equal(progress,5);
});
