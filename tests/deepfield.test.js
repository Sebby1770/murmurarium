import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { runInThisContext } from "node:vm";

// Exercise the exact browser sources that the offline builder embeds.
const read=name=>readFileSync(new URL("../deepfield/"+name,import.meta.url),"utf8");
const {Mission:M,Beacon:B,Choir:C}=runInThisContext("(()=>{"+read("mission.js")+read("choir.js")+read("radio.js")+";return {Mission,Beacon,Choir};})()");
const image="data:image/jpeg;base64,/9j/2Q==";
const discovery={name:"Lyra 47 b",index:0,period:3.483,depth:.01044,duration:4.18,holdout:.00955,repeats:11,image};
const base=M.create("Lyra 47");
const start=M.complete(base,0,discovery);

test("canonical system seeds agree with the other instruments",()=>{
  assert.equal(base.seed,1569020492);
  assert.equal(M.seedOf("  LYRA 47 "),base.seed);
  assert.equal(M.seedOf("Soleil e\u0301"),M.seedOf("soleil é"));
  assert.throws(()=>M.create("  "));
  assert.throws(()=>M.create("A".repeat(31)));
});

test("complete missions round-trip and changing a target forks without mutating prior work",()=>{
  let m=M.complete(start,1,{code:"DF-414",message:"MEET AT THE HORIZON",frequency:142.00207,image,audio:B.wav(B.simulate(start))});
  m=M.complete(m,2,{title:"Amethyst Reach",elevation:773,sites:[{x:.2,y:.5,name:"Receiver A"}],image});
  m=M.complete(m,3,{title:"Survey"});
  m.drafts={publish:{author:"A. Pilot"}};
  assert.deepEqual(M.load(JSON.parse(JSON.stringify(m))),m);
  assert.equal(M.progress(M.complete(m,0,discovery)),4);
  const second=M.complete(m,0,{...discovery,index:1,name:"Lyra 47 c",period:5.837});
  assert.equal(M.progress(second),1);
  assert.equal(second.listen,null);
  assert.deepEqual(second.drafts,{});
  assert.equal(m.drafts.publish.author,"A. Pilot");
  assert.equal(M.progress(m),4);
});

test("reject gaps, oversized fields, invalid measurements and non-image references",()=>{
  assert.throws(()=>M.load({...base,publish:{title:"Missing data"}}));
  assert.throws(()=>M.load({...base,seed:1}));
  assert.throws(()=>M.complete(base,1,{}));
  assert.throws(()=>M.complete(base,0,{...discovery,period:Infinity}));
  assert.throws(()=>M.complete(base,0,{...discovery,index:3}));
  assert.throws(()=>M.complete(base,0,{...discovery,image:"https://example.org/image"}));
  assert.throws(()=>M.draft({caption:".".repeat(120001)}));
  const name="</script><b>Test";
  const json=M.messageJSON(M.create(name));
  assert.ok(!json.includes("<"));
  assert.equal(JSON.parse(json).name,name);
});

test("automatic tuning recovers real bits in the 16-bit PCM export",()=>{
  for(let i=0;i<12;i++){
    const m=i ? {...M.create("Callisto "+i),discover:{...discovery,index:i%2}} : start;
    const pcm=B.simulate(m);
    const wav=Buffer.from(B.wav(pcm).split(",")[1],"base64");
    assert.equal(wav.readUInt32LE(24),8000);
    assert.equal(wav.readUInt32LE(40),B.length*8000*2);
    const samples=Float32Array.from(pcm,(_,k)=>wav.readInt16LE(44+k*2)/32767);
    const {pitch,drift}=B.analyze(samples);
    const r=B.receive(samples,pitch,drift);
    assert.ok(r.ok && r.strength>.9);
    assert.match(r.code,/^DF-\d{3}$/);
    if(!i)assert.deepEqual([pitch,drift,r.code,r.message],[2070,-29,"DF-414","MEET AT THE HORIZON"]);
    assert.equal(B.receive(samples,pitch+80,drift).ok,false);
    assert.equal(B.receive(samples,pitch,-drift).ok,false);
  }
});

test("a corrupted data symbol fails the checksum even with the pilot still locked",()=>{
  const samples=B.simulate(start);
  const {pitch,drift}=B.analyze(samples);
  const original=B.receive(samples,pitch,drift);
  assert.ok(original.ok);
  // ASCII D's fourth most significant bit is zero. Replace it with a one.
  const bit=3,carrier=pitch+drift*((bit+.5)*.04-B.length/2);
  for(let i=0;i<320;i++){
    const phase=2*Math.PI*i/8000;
    samples[bit*320+i]=.15*Math.sin(carrier*phase)+.09*Math.sin((carrier+100)*phase);
  }
  const received=B.receive(samples,pitch,drift);
  assert.notEqual(received.bytes[0],original.bytes[0]);
  assert.ok(received.strength>.9);
  assert.equal(received.ok,false);
  assert.equal(received.message,"");
});

test("UI controls referenced by each controller exist in the corresponding template",()=>{
  for(const file of ["index","listen"]){
    const page=read(file+".html")+(file==="index"?read("flight.html"):"");
    const ids=Array.from(page.matchAll(/\bid="([^"]+)"/g),m=>m[1]);
    assert.equal(new Set(ids).size,ids.length);
    const scripts=read(file+".js")+(file==="index"?read("chart.js")+read("fleet.js")+read("flight.js"):"");
    for(const match of scripts.matchAll(/\$\("([\w-]+)"\)/g)){
      assert.ok(ids.includes(match[1]),file+" is missing #"+match[1]);
    }
  }
});

const atmosphere={gases:["H2O","CO2"],exposure:600,confidence:.94,target:"CO2"};
const specimen={x:.23,y:.47,name:"Carbon sail",detail:"Amber scales"};
function flight(world,reply="echo"){
  const m=M.complete(M.create(world.name),0,{...discovery,name:world.name+" b",spectrum:atmosphere});
  const notes=C.motif(m);
  return M.complete(m,1,{code:"DF-414",frequency:142.00207,message:"Signal",
    image,audio:B.wav(B.simulate(m)),contact:C.contact(m,notes,reply)});
}

test("play the measured call back from quantized recordings for all campaign targets",()=>{
  for(const w of C.systems) for(const index of [0,1]){
    const m=M.complete(M.create(w.name),0,{...discovery,index,spectrum:atmosphere});
    const pcm=B.simulate(m),file=Buffer.from(B.wav(pcm).split(",")[1],"base64");
    const signal=Float32Array.from(pcm,(_,k)=>file.readInt16LE(44+2*k)/32767);
    assert.deepEqual(B.melody(signal),C.motif(m));
    const tuned=B.analyze(signal);
    assert.ok(B.receive(signal,tuned.pitch,tuned.drift).ok);
    signal.fill(0,16*320,32*320);
    assert.throws(()=>B.melody(signal),/Missing note/);
  }
  assert.notDeepEqual(C.motif(start),C.motif({...start,discover:{...discovery,spectrum:atmosphere}}));
});

test("surface findings and spectral decisions round-trip, then fork independently",()=>{
  const f=flight(C.systems[0]);
  const survey={title:"Crater",sites:[{name:"Rover",x:.3,y:.4}],image,elevation:-45,samples:[specimen]};
  const original=M.complete(M.complete(f,2,survey),3,{title:"Night voyage"});
  const copy=M.load(JSON.parse(JSON.stringify(original)));
  assert.deepEqual(copy,original);
  assert.equal(M.progress(M.complete(copy,1,copy.listen)),4);
  const trace=M.complete(copy,1,{...copy.listen,contact:{...copy.listen.contact,reply:"trace"}});
  assert.equal(M.progress(trace),2);
  assert.equal(trace.land,null);
  assert.equal(M.progress(M.complete(copy,0,{...copy.discover,spectrum:{...atmosphere,target:"CH4"}})),1);
  assert.equal(M.progress(M.complete(copy,2,{...survey,samples:[]})),3);
  assert.equal(M.progress(original),4);
});

test("reject malformed optional observations before mounting an instrument",()=>{
  const f=flight(C.systems[0]);
  for(const bad of [{gases:["H2O","H2O"]},{confidence:1.2},{target:"BAD"},{exposure:0},{gases:[null]}])
    assert.throws(()=>M.clean("discover",{...f.discover,spectrum:{...atmosphere,...bad}}));
  for(const bad of [{notes:[0]},{notes:[8,0,1,2,3]},{notes:[1.1,1,2,3,4]},{reply:"constructor"},{answer:"A".repeat(201)}])
    assert.throws(()=>M.clean("listen",{...f.listen,contact:{...f.listen.contact,...bad}}));
  for(const bad of [Array(9).fill(specimen),[{...specimen,x:1.2}],[{...specimen,detail:""}]])
    assert.throws(()=>M.clean("land",{title:"X",image,elevation:0,sites:[specimen],samples:bad}));
});

test("a campaign contains at most one completed contact per named system",()=>{
  const all=C.systems.map(w=>flight(w));
  assert.equal(all.length,6);
  assert.equal(new Set(all.map(m=>m.listen.contact.answer)).size,6);
  assert.deepEqual(C.restoreCampaign(all),all);
  for(const bad of [[],[all[0],all[0]],all.concat(all[0]),[start],[flight({name:"Unknown"})]])
    assert.throws(()=>C.restoreCampaign(bad));
});

test("all three replies sound different and keep the received notes intact",()=>{
  const notes=[0,3,4,2,7];
  assert.deepEqual(C.respond(notes,"trace"),[7,2,4,3,0]);
  assert.deepEqual(C.respond(notes,"echo"),[7,4,3,5,0]);
  assert.deepEqual(C.respond(notes,"greet"),[0,3,4,2,7]);
  const duets=Object.keys(C.modes).map(mode=>C.phrase(notes,mode).events);
  assert.equal(duets.length,3);
  for(const events of duets){
    assert.deepEqual(events.slice(0,5).map(e=>e.hz),notes.map(n=>C.frequencies[n]));
    assert.equal(events.length,10);
  }
  assert.equal(new Set(duets.map(events=>JSON.stringify(events))).size,3);
});

test("the arrangement reflects samples, gas detections, tempo and a third voice",()=>{
  const records=C.systems.slice(0,3).map(w=>flight(w));
  const solo=C.arrange(records.slice(0,1),120);
  assert.ok(!solo.events.some(e=>e.timbre==="pulse"));
  assert.ok(solo.events.some(e=>e.timbre==="glass"));
  assert.ok(C.arrange(records,90).events.some(e=>e.timbre==="pulse"));
  const [m]=records;
  const specimenMix=C.arrange([{...m,land:{samples:[specimen]}}],120);
  assert.equal(specimenMix.events.length,solo.events.length+8);
  assert.equal(specimenMix.seconds,19);
  assert.ok(C.arrange(records,60).seconds>solo.seconds);
  for(const args of [[[],80],[records,0],[records,Infinity],[Array(7).fill(m),75]])
    assert.throws(()=>C.arrange(...args));
});

test("stereo performance is deterministic, audible and ends cleanly",()=>{
  const clip=C.phrase([1,0,2,6,7],"echo");
  const wav=Buffer.from(C.render(clip));
  assert.ok(wav.equals(Buffer.from(C.render(clip))));
  assert.equal(wav.readUInt16LE(22),2);
  assert.equal(wav.readUInt32LE(24),16000);
  assert.equal(wav.readUInt32LE(40),wav.length-44);
  assert.equal(wav.readUInt32LE(wav.length-4),0);
  let peak=0,stereo=false;
  for(let i=44;i<wav.length;i+=4){
    const left=wav.readInt16LE(i),right=wav.readInt16LE(i+2);
    peak=Math.max(peak,Math.abs(left),Math.abs(right));
    if(left!==right)stereo=true;
  }
  assert.ok(stereo && peak>5000 && peak<32767);
});

test("mixer keeps audible variants and Greet lowers each voice by an octave",()=>{
  const records=C.systems.map(w=>flight(w,"greet"));
  const [f]=records;
  assert.equal(C.voiceKey(f),C.voiceKey(M.load(f)));
  assert.notEqual(C.voiceKey(f),C.voiceKey({...f,land:{samples:[specimen]}}));
  assert.notEqual(C.voiceKey(f),C.voiceKey({...f,discover:{...f.discover,spectrum:null}}));
  const {events}=C.arrange(records,100);
  records.forEach((_,i)=>{
    const seq=events.filter(item=>item.voice===i);
    const even=i%4%2?5:0;
    assert.equal(seq[even+5].hz,seq[even].hz/2);
  });
});
