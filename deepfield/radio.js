// Each 40 ms symbol carries a continuous pilot and one of two data tones.
// All measurements below use the rendered mono samples, including auto-tune.
const Beacon=(()=>{
  const rate=8000,size=320,frames=256,period=size/rate,length=frames*period;
  const min=750,max=2550,bin=rate/size,rows=1+(max-min)/bin;
  const tau=2*Math.PI,center=i=>(i+.5)*period-length/2;
  const limit=(n,a,b)=>Math.min(b,Math.max(a,n));
  const hann=Float64Array.from({length:size},(_,k)=>.5-.5*Math.cos(tau*k/size));
  const check=bytes=>bytes.slice(0,31).reduce((sum,b)=>((sum*31)^b)&255,97);

  function simulate(m) {
    const d=m.discover;
    const rand=Mission.random(m.seed^Math.imul(d.index+7,9103)^Math.round(d.period*1000));
    const pitch=1200+10*Math.floor(rand()*90);
    const drift=(rand()>.5?1:-1)*(24+Math.floor(36*rand()));
    const messages=["TRACE THE THIRD ECHO","MEET AT THE HORIZON","FOLLOW THE FADING TONE","WE LEFT A LIGHT ON","THE GROUND IS SINGING","FIND THE HIDDEN RELAY","THREE RANGES ONE POINT","LISTEN FOR THE RETURN"];
    const code="DF-"+(100+Math.floor(900*rand()));
    const text=code+" "+messages[Math.floor(rand()*messages.length)];
    const bytes=Uint8Array.from(text.padEnd(32),c=>c.charCodeAt(0));
    bytes[31]=check(bytes);
    const pcm=new Float32Array(size*frames);
    let carrier=0,tone=0;
    // Low notes provide a musical interpretation of the measured orbital period.
    const bass=69+Math.round(d.period*9)%47;
    const notes=[0,7,12,14,15,7,10,12].map(n=>2*bass*2**(n/12));
    const call=Choir.motif(m).map(n=>Choir.frequencies[n]);
    for(let i=0;i<frames;i++){
      const bit=bytes[i>>3]>>(7-i%8)&1;
      const hz=pitch+drift*center(i);
      for(let j=0;j<size;j++){
        carrier+=(tau/rate)*hz;
        tone+=(tau/rate)*(hz+(bit?100:-100));
        const k=i*size+j,t=k/rate;
        const noise=(rand()+rand()+rand()-1.5)*.128;
        const age=t%.64;
        const envelope=Math.min(1,age*30,(.64-age)*30)*Math.exp(-age*4);
        const slot=Math.floor(i/16),pulse=slot%2 && slot<10;
        const key=pulse?call[(slot-1)/2]:notes[slot%8];
        const pad=.17*Math.sin(tau*bass*t)+.11*Math.sin(tau*1.5*bass*t)+
          (pulse?.21:.16)*envelope*Math.sin(tau*key*age);
        const chirp=.034*Math.sin(tau*(2380*t-68*t*t+4*Math.sin(t*3)));
        const fade=Math.min(1,k/128,(pcm.length-1-k)/128);
        pcm[k]=fade*(pad+noise+chirp+.142*Math.sin(carrier)+.091*Math.sin(tone));
      }
    }
    return pcm;
  }
  // Goertzel power measured over a Hann window.
  function amplitude(pcm,i,hz) {
    let p=0,q=0;
    const coeff=2*Math.cos(tau*hz/rate);
    for(let j=0;j<size;j++){
      const a=hann[j]*pcm[i*size+j]+coeff*p-q;
      q=p;p=a;
    }
    return Math.sqrt(Math.max(0,p*p+q*q-coeff*p*q))*4/size;
  }
  // Read the five low notes independently of the mission seed and the text.
  function melody(pcm) {
    return Array.from({length:5},(_,j)=>{
      const powers=Choir.frequencies.map(hz=>{
        let sum=0;
        for(let k=0;k<10;k++)sum+=amplitude(pcm,16+j*32+k,hz)**2;
        return sum;
      });
      const peak=Math.max(...powers);
      if(!(peak>.04))throw Error("Missing note");
      return powers.indexOf(peak);
    });
  }
  function analyze(pcm) {
    const values=new Float32Array(rows*frames);
    let sum=0,xy=0,xx=0;
    for(let i=0;i<frames;i++){
      let top=0;
      const row=i*rows;
      for(let k=0;k<rows;k++) {
        const a=amplitude(pcm,i,min+k*bin);
        values[row+k]=a;
        if(a>values[row+top])top=k;
      }
      top=limit(top,1,rows-2);
      const left=Math.log(values[row+top-1]+1e-8),middle=Math.log(values[row+top]+1e-8),right=Math.log(values[row+top+1]+1e-8);
      const peak=top+limit(.5*(left-right)/(left-2*middle+right||1),-.5,.5);
      const f=min+peak*bin,x=center(i);
      sum+=f;xy+=f*x;xx+=x*x;
    }
    return {values,pitch:10*Math.round(sum/(frames*10)),drift:Math.round(xy/xx)};
  }
  function receive(pcm,pitch,drift){
    const bytes=new Uint8Array(32);
    let quality=0;
    for(let i=0;i<frames;i++){
      const hz=pitch+drift*center(i);
      const low=amplitude(pcm,i,hz-100),high=amplitude(pcm,i,hz+100);
      const pilot=amplitude(pcm,i,hz);
      quality+=limit((pilot-.015)/.124,0,1)*limit(Math.abs(low-high)/.072,0,1);
      bytes[i>>3]|=Number(high>low)<<(7-(i%8));
    }
    const strength=quality/frames;
    const text=String.fromCharCode(...bytes.slice(0,31)).trim();
    const ok=strength>.79 && check(bytes)===bytes[31] && /^DF-[0-9]{3} [A-Z ]+$/.test(text);
    return {ok,strength,code:ok?text.slice(0,6):"",message:ok?text.slice(7):"",bytes};
  }
  function wav(pcm) {
    const buffer=new ArrayBuffer(44+pcm.length*2),v=new DataView(buffer);
    for(const [pos,str] of [[0,"RIFF"],[8,"WAVEfmt "],[36,"data"]]){
      for(let i=0;i<str.length;i++)v.setUint8(pos+i,str.charCodeAt(i));
    }
    for(const [pos,x] of [[4,buffer.byteLength-8],[16,16],[24,rate],[28,2*rate],[40,2*pcm.length]])v.setUint32(pos,x,true);
    for(const [pos,x] of [[20,1],[22,1],[32,2],[34,16]])v.setUint16(pos,x,true);
    pcm.forEach((s,i)=>v.setInt16(44+2*i,Math.round(limit(s,-1,1)*32767),true));
    const b=new Uint8Array(buffer);
    let data="";
    for(let i=0;i<b.length;i+=8192)data+=String.fromCharCode(...b.subarray(i,i+8192));
    return "data:audio/wav;base64,"+btoa(data);
  }
  return {simulate,analyze,melody,receive,wav,length,period,frames,rows,min,max,bin,limit};
})();
