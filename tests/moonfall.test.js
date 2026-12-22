import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { runInThisContext } from "node:vm";

const html=readFileSync(new URL("../web/deepfield.html",import.meta.url),"utf8");
// Exercise the actual assembly, so missing or re-ordered graphics modules
// fail CI even when all individual source files pass syntax checks.
const start=html.indexOf("const Mission =");
const end=html.indexOf("const Stereo=",start);
const model=html.slice(start,end);
const {Mission:M,Approach:A,Orbital,flightRenderer}=runInThisContext(
  "(()=>{"+model+";return {Mission,Approach,Orbital,flightRenderer};})()");
const moon={name:"Vesper",period:.57875,phase:.161111,radius:.2514,confidence:.989159,window:11.65};
const image="data:image/jpeg;base64,/9j/2Q==";
const audio="data:audio/wav;base64,UklGRg==";
const discovery={name:"Lyra 47 b",period:3.483,depth:.01044,duration:4.18,holdout:.00955,repeats:11,image,index:0,moon};
const signal={code:"DF-414",message:"MEET AT THE HORIZON",frequency:142.00207,image,audio};
const ready=M.complete(M.complete(M.create("Lyra 47"),0,discovery),1,signal);
const plan=A.route(ready);
function play(course,control){
  const s=A.initial(),tape=[A.initial()];
  while(!s.finished&&s.tick<10000){
    A.advance(course,s,control);
    if(s.tick%8===0||s.finished)tape.push({...s});
  }
  return {s,tape};
}
test("offline package includes the moon, vehicle and tunnel renderers",()=>{
  assert.ok(start>0&&end>start);
  for(const name of ["backdrop","hero","rock","courier"])assert.equal(typeof Orbital[name],"function");
  assert.equal(typeof flightRenderer,"function");
  assert.ok(html.includes('id="flight-view"'));
});
test("sky, orbit solution and chosen window seed the six navigation gates",()=>{
  assert.deepEqual(plan,A.route(ready));
  const later={...ready,discover:{...discovery,moon:{...moon,window:25.55}}};
  assert.notDeepEqual(A.route(later).gates,plan.gates);
  assert.deepEqual(plan.gates.map(g=>g.kind),["beacon","fuel","beacon","fuel","beacon","dock"]);
  assert.equal(plan.gates.at(-1).z,A.length);
});
test("autopilot stays clear and captures all beacons even under boost",()=>{
  for(let i=0;i<48;i++){
    const course=A.route({...ready,seed:i*2201});
    const {s}=play(course,{guide:true,boost:i%2===0});
    assert.equal(s.hits.length,0);
    assert.ok(s.docked&&s.assisted&&s.fuel>0&&s.fuel<=100);
    assert.equal(s.beacons,3);
    assert.equal(s.results.length,6);
  }
});
test("a straight boost always needs steering to dock",()=>{
  for(let seed=0;seed<100;seed++){
    const {s}=play(A.route({...ready,seed}),{boost:true});
    assert.ok(s.finished&&!s.docked);
  }
});
test("retrying cannot collide with a rock that was already destroyed",()=>{
  const course={...plan,rocks:[{id:7,x:0,y:0,z:2620,r:15}]};
  const {s}=play(course,{});
  A.retryDock(s);
  while(!s.finished)A.advance(course,s,{});
  assert.deepEqual(s.hits,[7]);
});
test("braking and boost change the time of flight",()=>{
  const fast=play(plan,{guide:true,boost:true}).s,slow=play(plan,{guide:true,brake:true}).s;
  assert.ok(slow.tick>fast.tick*2);
  assert.ok(fast.fuel<100&&slow.fuel<100);
});
test("a manual overshoot can be retried without gaining fuel or resetting time",()=>{
  const {s}=play(plan,{x:1,y:1});
  const {beacons,tick,fuel}=s;
  assert.ok(s.finished&&!s.docked&&!s.assisted);
  assert.throws(()=>A.report(plan,s));
  assert.equal(s.x,157);assert.equal(s.y,99);
  A.retryDock(s);
  assert.equal(s.results.length,5);
  assert.deepEqual([s.tick,s.fuel,s.beacons],[tick,fuel,beacons]);
  while(!s.finished)A.advance(plan,s,{guide:true});
  assert.ok(s.docked);
  assert.equal(s.beacons,beacons);
  assert.equal(s.assisted,true);
});
test("sampled tracks include launch and docking, with bounded ghost interpolation",()=>{
  const {s,tape}=play(plan,{guide:true});
  const flight=A.report(plan,s,tape);
  assert.equal(flight.track.length,180);
  assert.deepEqual(flight.track[0],[0,0,0]);
  const dock=plan.gates.at(-1);
  assert.deepEqual(flight.track.at(-1),[dock.x,dock.y,dock.z]);
  assert.equal(A.ghost(flight,flight.time+1),null);
  assert.equal(A.ghost(flight,flight.time).z,3000);
  for(const [x,y,z] of flight.track)assert.ok(Math.abs(x)<=157&&Math.abs(y)<=99&&z>=0&&z<=3000);
});
const {s,tape}=play(plan,{guide:true});
const flight=A.report(plan,s,tape);
const landed={title:"Basin",image,sites:[{name:"Landing",x:.5,y:.5}],elevation:-90,
  outpost:{name:"Vesper Station",modules:[{type:"hub",x:.5,y:.5},{type:"relay",x:.1,y:.2}],
    crew:6,power:-8,days:3,stable:true}};
test("old and current records survive export, pending launches and branching",()=>{
  const pending=M.load({...ready,drafts:{approach:{pending:true}}});
  assert.ok(pending.drafts.approach);
  const approach=M.complete(pending,1,{...signal,flight});
  assert.equal(approach.drafts.approach,undefined);
  const finished=M.complete(M.complete(approach,2,landed),3,{title:"First colony"});
  assert.deepEqual(M.load(JSON.parse(JSON.stringify(finished))),finished);
  const branch=M.complete(finished,1,{...signal,flight:{...flight,beacons:1}});
  assert.equal(M.progress(branch),2);assert.equal(M.progress(finished),4);
  const legacy={...ready,discover:{...discovery}};
  delete legacy.discover.moon;assert.deepEqual(M.load(legacy),legacy);
});
test("reconfirming the same signal keeps flight and survey, edits protect downstream drafts",()=>{
  const flown=M.complete(ready,1,{...signal,flight});
  flown.drafts.land={station:"Vesper"};
  assert.deepEqual(M.complete(flown,1,signal),flown);
  const next=M.complete(flown,1,{...signal,flight:{...flight,time:15}});
  assert.ok(M.downstream(flown,1)&&!M.downstream(next,1));
  assert.equal(flown.drafts.land.station,"Vesper");
  const measuring={...ready,listen:null,drafts:{listen:{matched:3}}};
  assert.ok(M.downstream(measuring,0));
  assert.ok(!M.downstream(M.complete(measuring,0,{...discovery,index:1}),0));
});
test("validate trajectory, observation and construction values before opening partner frames",()=>{
  for(const patch of [{phase:2},{period:0},{window:"12"},{radius:-1},{confidence:NaN}])
    assert.throws(()=>M.clean("discover",{...discovery,moon:{...moon,...patch}}));
  for(const patch of [{assisted:1},{beacons:1.5},{fuel:105},{track:[[0,0,0],[0,0,5000]]},{track:Array(181).fill([0,0,0])}])
    assert.throws(()=>M.clean("listen",{...signal,flight:{...flight,...patch}}));
  for(const patch of [{stable:1},{crew:-1},{modules:[{type:"unknown",x:1,y:0}]},{modules:Array(37).fill(landed.outpost.modules[0])}])
    assert.throws(()=>M.clean("land",{...landed,outpost:{...landed.outpost,...patch}}));
});
