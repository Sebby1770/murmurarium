// Opt-in sound. Each instrument is generated locally, including the noise
// bed and the five pitches passed over from the hydrophone array.
function hydrophone(notes){
  const pitches=[220,247,262,294,330,392,440,494];
  const names=["A","B","C","D","E","G","A′","B′"];
  let ctx,bus,filter,enabled=false,bar=0,timer;
  function tone(f,d=1,delay=0,level=.14,end=f,type="sine",attack=.024){
    if(!enabled)return;
    const t=ctx.currentTime+delay,v=ctx.createGain(),osc=ctx.createOscillator();
    osc.type=type;osc.frequency.setValueAtTime(f,t);osc.frequency.exponentialRampToValueAtTime(end,t+d);
    v.gain.setValueAtTime(.00001,t);
    v.gain.exponentialRampToValueAtTime(level,t+attack);
    v.gain.exponentialRampToValueAtTime(.00001,t+d);
    osc.connect(v).connect(bus);osc.start(t);osc.stop(t+d+.01);
  }
  function chord(){
    if(!enabled)return;
    const root=pitches[notes[bar%notes.length]]*.25;
    [1,1.5,2,3.01].forEach((mul,i)=>tone(root*mul,9,i*.18,.08,root*mul*1.008,"sine",2.4));
    for(let j=0;j<5;j++)tone(pitches[notes[(bar+j)%5]],3,j*.73,.024);
    bar++;
  }
  async function set(on){
    if(on&&!ctx){
      ctx=new AudioContext();bus=ctx.createGain();bus.gain.value=.57;bus.connect(ctx.destination);
      const length=ctx.sampleRate*3,noise=ctx.createBuffer(1,length,ctx.sampleRate),data=noise.getChannelData(0);
      for(let i=0;i<length;i++)data[i]=Math.random()*.45-.225;
      const source=ctx.createBufferSource();source.buffer=noise;source.loop=true;
      filter=ctx.createBiquadFilter();filter.type="lowpass";filter.frequency.value=390;
      source.connect(filter).connect(bus);source.start();
    }
    clearInterval(timer);enabled=on;
    if(enabled){await ctx.resume();if(enabled){chord();timer=setInterval(chord,4850);}}
    else if(ctx)await ctx.suspend();
  }
  function note(key,at=0){
    const f=pitches[key];
    tone(f,2.1,at,.31);tone(f*2,1.1,at,.073);tone(f*1.5,1.5,at+.07,.07);
  }
  function reply(){
    notes.forEach((n,i)=>{note(n,.42*i);tone(pitches[n]*.5,3,.42*i,.15,pitches[n]*.54);});
  }
  function ping(){
    [0,.4,.82].forEach((v,i)=>tone(858,.86,v,.14/(1+i*2),796));
  }
  function call(i){
    const f=pitches[notes[i%5]];
    tone(f*.5,1.9,0,.24,f*(i%2?.81:.33));
    tone(f*(1+i*.15),1.35,.19,.12,f*.96);
    note(notes[i%5],.62);
  }
  function output(){
    if(!enabled)return null;
    const sink=ctx.createMediaStreamDestination();
    bus.connect(sink);
    return {track:sink.stream.getAudioTracks()[0],close:()=>bus.disconnect(sink)};
  }
  return {set,note,reply,ping,call,names,output,isOn:()=>enabled};
}
