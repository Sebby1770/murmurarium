// Music shared by the receiver and the star chart. Note IDs run up an A pentatonic scale.
const Choir=(()=>{
  const names=["A3","B3","C♯4","E4","F♯4","A4","B4","C♯5"];
  const frequencies=[0,2,4,7,9,12,14,16].map(s=>440*2**((s-12)/12));
  const systems=[
    ["Lyra 47",16,61,"The lighthouse","An unmanned watchtower has kept its vigil through eleven thousand sunsets.","We lit the tower for the ship that never came."],
    ["Vela 76",33,29,"The crossing","A signal follows a flooded railway across a continent of small islands.","We laid the track before the tide swallowed the valley."],
    ["Nix 12",49,47,"The ice library","A buried archive plays the same five seconds every time the ice shifts.","We stored our voices in the ice. We thought it would last."],
    ["Corvus 9",63,21,"The departure","A launch pad on the dark side still broadcasts its departure board.","The last ship left without a crew. We sent our music instead."],
    ["Mira 301",82,45,"The long night","A chain of receivers carries a single transmission around the equator.","Each station learned a different part. None remembers the whole."],
    ["Atria 88",66,76,"The return","A faint reply has arrived from the far side of the dust lane.","The ship heard you. This is the sound of it turning home."]
  ].map(([name,x,y,title,story,fragment])=>({name,x,y,title,story,fragment,seed:Mission.seedOf(name)}));
  const modes={
    greet:["Greet","Send it back an octave lower.","Welcome, traveller. "],
    trace:["Trace","Reverse the call to locate its origin.","You found the source. "],
    echo:["Echo","Mirror every pitch in the scale.","Your reflection reached us. "]
  };
  function motif(m){
    const focus=m.discover.spectrum?.target||"";
    const rand=Mission.random(m.seed^Mission.seedOf(focus)^Math.imul(7+m.discover.index,45157));
    const seq=[Math.floor(rand()*8)];
    while(seq.length<5){
      const note=Math.floor(rand()*8);
      if(note!==seq[seq.length-1])seq.push(note);
    }
    return seq;
  }
  const respond=(notes,reply)=>reply==="trace"?notes.slice().reverse():reply==="echo"?notes.map(n=>7-n):notes.slice();
  function contact(m,notes,reply){
    const world=systems.find(w=>w.seed===m.seed);
    const fragments=["Our children taught these stones to sing.","This relay held one last memory of rain.",
      "A cartographer left a song for the next arrival.","These are the coordinates of a vanished sea."];
    return {notes:notes.slice(),reply,answer:modes[reply][2]+(world?.fragment||fragments[m.seed%fragments.length])};
  }

  // Schedule in beats, before rendering. Each voice keeps its call, then plays
  // the pilot's reply. Physical measurements select the register and overtones.
  function arrange(records,bpm){
    if(!Number.isFinite(bpm)||bpm<48||bpm>144||records.length<1||records.length>6)
      throw Error("Choose one to six voices and a tempo between 48 and 144");
    const events=[],beat=60/bpm;
    const add=(t,n,d,gain,pan,timbre,voice)=>events.push({t:t*beat,hz:n,d:d*beat,gain,pan,timbre,voice});
    const finale=records.length>=3;
    for(let bar=0;bar<8;bar++){
      const root=[0,3,1,0,4,3,1,0][bar],bass=frequencies[root]/4;
      add(bar*4,bass,5,.24,0,"pad",-1);
      add(bar*4+.08,bass*1.5,4.4,.11,-.32,"pad",-1);
      if(finale){
        for(let j=0;j<4;j++)add(bar*4+j,frequencies[(root+j)%5]/2,1.4,.1,.35,"pulse",-1);
      }
      records.forEach((m,i)=>{
        if(bar<4&&bar<i%4)return;
        const {notes,reply}=m.listen.contact;
        const seq=bar%2?respond(notes,reply):notes;
        const pan=records.length===1?0:(i/(records.length-1)-.5)*1.5;
        const delay=(i%3)*.125;
        const timbre=m.discover.spectrum?.gases.length?"glass":"bell";
        const octave=(reply==="greet" && bar%2 ? .5 : 1) * (i%3===2 ? .5 : 1);
        seq.forEach((n,j)=>{
          const when=bar*4+[0,.75,1.5,2.5,3][j]+delay;
          add(when,frequencies[n]*octave,1.95,.25/Math.sqrt(records.length),pan,timbre,i);
        });
        // A surface find adds a high glint in the gap after the last note.
        const samples=m.land?.samples;
        if(samples?.length){
          const s=samples[bar%samples.length];
          add(bar*4+3.625,frequencies[Math.min(7,Math.floor(s.x*8))]*2,1.1,.09/Math.sqrt(records.length),s.y*1.5-.75,"glass",i);
        }
      });
    }
    return {events,seconds:32*beat+3};
  }
  function phrase(notes,reply=null){
    const events=[];
    const add=(seq,t,scale,voice)=>seq.forEach((n,i)=>events.push({
      t:t+i*.48,slot:i,highlight:.48,note:n,scale,hz:frequencies[n]*scale,d:1.28,gain:.37,pan:voice?.26:-.26,timbre:voice?"glass":"bell",voice
    }));
    add(notes,0,1,0);
    if(reply)add(respond(notes,reply),2.9,reply==="greet"?.5:1,1);
    return {events,seconds:events[events.length-1].t+1.55};
  }
  // 16 kHz stereo, signed PCM. Identical samples for playback and download.
  function render({events,seconds}){
    const rate=16000,len=Math.ceil(rate*seconds),left=new Float32Array(len),right=new Float32Array(len);
    for(const {t,hz,d,gain,pan,timbre} of events){
      const start=Math.round(t*rate),end=Math.min(len,start+Math.floor(d*rate));
      const a=gain*Math.sqrt(.5-.5*pan),b=gain*Math.sqrt(.5+.5*pan);
      const pad=timbre==="pad",glass=timbre==="glass";
      for(let k=start;k<end;k++){
        const age=(k-start)/rate,x=age/d,phase=age*hz*2*Math.PI;
        const env=pad?Math.sin(Math.PI*x)**2:Math.min(1,age*95)*Math.exp(-(timbre==="pulse"?9:4)*x)*(1-x);
        const sample=env*(Math.sin(phase)+.24*Math.sin(phase*(pad?1.01:glass?3.006:2.001))+
          .12*Math.sin(phase*(pad?2.003:glass?4.009:3.999)));
        left[k]+=a*sample;right[k]+=b*sample;
      }
    }
    const buffer=new ArrayBuffer(44+len*4),v=new DataView(buffer);
    for(const [k,label] of [[0,"RIFF"],[8,"WAVEfmt "],[36,"data"]]){
      for(let i=0;i<label.length;i++)v.setUint8(k+i,label.charCodeAt(i));
    }
    for(const [k,value] of [[4,len*4+36],[16,16],[24,rate],[28,rate*4],[40,len*4]])v.setUint32(k,value,true);
    for(const [k,value] of [[20,1],[22,2],[32,4],[34,16]])v.setUint16(k,value,true);
    for(let i=0;i<len;i++){
      if(i>=4493)left[i]+=.29*right[i-4493];
      if(i>=6323)right[i]+=.32*left[i-6323];
      const fade=Math.min(1,(len-1-i)/4000);
      v.setInt16(44+i*4,Math.round(32767*fade*Math.tanh(left[i]*1.65)),true);
      v.setInt16(46+i*4,Math.round(32767*fade*Math.tanh(right[i]*1.65)),true);
    }
    return buffer;
  }
  function voiceKey(m){
    const {notes,reply}=m.listen.contact;
    const glass=!!m.discover.spectrum?.gases.length;
    const samples=m.land?.samples?.map(s=>[s.x,s.y])||[];
    return JSON.stringify([m.seed,m.discover.index,notes,reply,glass,samples]);
  }
  function restoreCampaign(data){
    if(!Array.isArray(data)||!data.length||data.length>systems.length)throw Error("Invalid campaign");
    const flights=data.map(Mission.load);
    if(new Set(flights.map(f=>f.seed)).size!==flights.length ||
      flights.some(f=>!f.listen?.contact||!systems.some(w=>w.seed===f.seed)))throw Error("Invalid campaign");
    return flights;
  }
  return {names,frequencies,systems,modes,motif,respond,contact,arrange,phrase,render,restoreCampaign,voiceKey};
})();
