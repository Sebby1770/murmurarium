import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { runInThisContext } from "node:vm";

// Exercise the exact browser sources that the offline builder embeds.
const read=name=>readFileSync(new URL("../deepfield/"+name,import.meta.url),"utf8");
const {Mission:M,Beacon:B}=runInThisContext("(()=>{"+read("mission.js")+read("radio.js")+";return {Mission,Beacon};})()");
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
    const page=read(file+".html");
    const ids=Array.from(page.matchAll(/\bid="([^"]+)"/g),m=>m[1]);
    assert.equal(new Set(ids).size,ids.length);
    for(const match of read(file+".js").matchAll(/\$\("([\w-]+)"\)/g)){
      assert.ok(ids.includes(match[1]),file+" is missing #"+match[1]);
    }
  }
});
