const $=id=>document.getElementById(id);
const m=window.deepfieldMission;
const pcm=Beacon.simulate(m), spectrum=Beacon.analyze(pcm);
const audio=new Audio(Beacon.wav(pcm));
audio.volume=.34;
$("audio").href=audio.src;
$("target").textContent=m.discover.name;
const {min,max,frames,rows,length,limit}=Beacon;
let reading,pitch,drift,drag,animation;
const canvas=$("signal"),offset=$("offset"),slope=$("slope");

function horizon(){
  const g=$("sky").getContext("2d"),rand=Mission.random(m.seed);
  const bg=g.createLinearGradient(0,0,0,400);
  for(const [x,c] of [[0,"#050d23"],[.47,"#1a345c"],[.8,"#a36567"],[1,"#f6ba7c"]])bg.addColorStop(x,c);
  g.fillStyle=bg;g.fillRect(0,0,1320,400);
  for(let i=0;i<1200;i++){
    g.fillStyle="rgba(235,243,255,"+rand()*.85+")";
    g.beginPath();g.arc(rand()*1320,rand()*327,rand()**3*1.7+.38,0,Math.PI*2);g.fill();
  }
  for(let j=0;j<4;j++){
    const level=257+37*j;
    g.beginPath();g.moveTo(0,400);
    for(let x=0;x<1320;x+=2)g.lineTo(x,level+17*Math.sin(x*.015+j)+7*Math.sin(x*.039+j*4)+19*Math.sin(x*.006+8*j)+rand()*6);
    g.lineTo(1320,400);g.fillStyle=["#443e52","#282c41","#161e32","#090e1a"][j];g.fill();
  }
  const line=(x,y,x2,y2,w,color)=>{
    g.strokeStyle=color;g.lineWidth=w;g.beginPath();g.moveTo(x,y);g.lineTo(x2,y2);g.stroke();
  };
  function dish(x,y,size) {
    const c="#070e1e";
    g.save();g.translate(x,y);g.scale(size,size);
    for(const side of [-1,1])line(0,-118,side*44,0,17,c);
    for(let i=0;i<4;i++)line(-32+i*7,-i*24,25-i*7,-24-i*24,5,c);
    line(-30,-119,30,-119,28,c);
    g.translate(0,-139);g.rotate(-.58);
    for(const side of [-1,1]){
      line(side*119,-54,0,-164,3,c);
      line(side*47,-27,0,-164,2.5,c);
    }
    g.beginPath();g.moveTo(-149,-67);g.quadraticCurveTo(0,-35,149,-67);g.quadraticCurveTo(0,86,-149,-67);
    g.fillStyle=c;g.fill();
    g.beginPath();g.ellipse(0,-67,149,17,0,0,Math.PI*2);
    g.fillStyle="#111e32";g.fill();
    g.strokeStyle="#94b7cc";g.lineWidth=1.5;g.stroke();
    g.fillStyle=c;g.fillRect(-8,-169,16,21);g.fillStyle="#ff895c";g.fillRect(-4,-172,8,4);
    for(let i=0;i<3;i++){
      g.beginPath();g.arc(0,-164,32+i*25,-2.22,-.93);g.strokeStyle="#a8ecff";g.lineWidth=3;g.stroke();
    }
    g.restore();
  }
  dish(1220,350,.43);dish(1050,364,.97);dish(758,369,.47);dish(658,351,.25);
  const fade=g.createLinearGradient(0,0,1020,0);
  fade.addColorStop(0,"#080e1be8");fade.addColorStop(.52,"#091120a6");fade.addColorStop(1,"#09112300");
  g.fillStyle=fade;g.fillRect(0,0,1320,400);
}

const raster=document.createElement("canvas");
raster.width=frames;raster.height=rows;
function heatmap(){
  const ctx=raster.getContext("2d"),data=ctx.createImageData(frames,rows);
  const stops=[[4,11,27],[14,37,71],[21,84,138],[71,196,234],[224,251,255],[255,179,95],[255,243,164]];
  for(let i=0;i<frames;i++)for(let j=0;j<rows;j++){
    const a=spectrum.values[i*rows+j];
    const heat=Math.min(5.999,Math.log1p(a*66)*2.72);
    const k=Math.floor(heat),f=heat-k,p=4*((rows-1-j)*frames+i);
    for(let c=0;c<3;c++)data.data[p+c]=stops[k][c]*(1-f)+stops[k+1][c]*f;
    data.data[p+3]=255;
  }
  ctx.putImageData(data,0,0);
}
function draw(target,print=false) {
  const g=target.getContext("2d"),w=target.width,h=target.height;
  const unit=print?1.6:2;
  const left=unit*(w<920?36:48),top=print?90:24,wide=w-left-18,high=h-top-56;
  const y=hz=>top+high*(max-hz)/(max-min);
  g.fillStyle="#0c131e";g.fillRect(0,0,w,h);
  g.drawImage(raster,left,top,wide,high);
  g.lineWidth=1;g.strokeStyle="#c1e2fb44";g.fillStyle="#acbed2";
  g.font=11*unit+"px Plex,monospace";
  g.textAlign="right";g.textBaseline="middle";
  for(let hz=900;hz<=2400;hz+=300) {
    g.fillText(hz,left-12,y(hz));
    g.beginPath();g.moveTo(left,y(hz));g.lineTo(w-18,y(hz));g.stroke();
  }
  g.textAlign="center";
  for(let i=0;i<=10;i+=2){
    const x=left+wide*i/length;
    g.beginPath();g.moveTo(x,top);g.lineTo(x,top+high);g.stroke();
    g.fillText(i+"s",x,h-25);
  }
  if(print){
    g.textAlign="left";g.font="600 28px Space,sans-serif";g.fillStyle="#fff";
    g.fillText(m.discover.name+"   /   Beacon spectrum",left,42,w*.55);
    g.textAlign="right";g.font="21px Plex,monospace";g.fillStyle="#a1d6fa";
    g.fillText($("freq").textContent+" MHz   /   "+drift+" Hz/s",w-24,42);
    return;
  }
  g.save();
  g.beginPath();g.rect(left,top,wide,high);g.clip();
  const a=y(pitch-drift*length/2),b=y(pitch+drift*length/2);
  const color=reading.ok ? "#80ffd3" : "#fff";
  g.strokeStyle=color;g.lineWidth=3;g.setLineDash([14,10]);
  g.shadowColor="#000";g.shadowBlur=4;
  g.beginPath();g.moveTo(left,a);g.lineTo(left+wide,b);g.stroke();
  for(const r of [.08,.92]){
    const x=left+r*wide,q=a+(b-a)*r;
    g.setLineDash([]);g.beginPath();g.arc(x,q,14,0,Math.PI*2);
    g.fillStyle="#071827";g.fill();g.stroke();g.beginPath();g.arc(x,q,4,0,Math.PI*2);g.fillStyle=color;g.fill();
  }
  g.restore();
}
function resize(){
  canvas.width=canvas.clientWidth*2;canvas.height=canvas.clientHeight*2;draw(canvas);
}
function plate(){
  const out=document.createElement("canvas");
  out.width=1080;out.height=648;
  draw(out,true);return out.toDataURL("image/jpeg",.91);
}
const call=Beacon.melody(pcm);
const response=m.draft?.reply ?? m.listen?.contact?.reply;
let contact=typeof response==="string"&&Object.hasOwn(Choir.modes,response)?Choir.contact(m,call,response):null;
let matched=contact?5:Number.isInteger(m.draft?.matched)?limit(m.draft.matched,0,5):0;
function draft(){
  parent.postMessage({type:"deepfield:draft",stage:"listen",value:{pitch,drift,matched,reply:contact?.reply||""}},"*");
}
function update(save=true){
  pitch=offset.valueAsNumber;drift=slope.valueAsNumber;
  reading=Beacon.receive(pcm,pitch,drift);
  $("pitch").textContent=pitch+" Hz";
  $("drift").textContent=(drift>0?"+":"")+drift+" Hz/s";
  $("freq").textContent=(142+pitch/1e6).toFixed(6);
  $("lock").textContent=reading.ok?"Signal locked":"Searching";
  $("score").textContent=Math.round(reading.strength*100)+"%";
  $("meter").firstElementChild.style.width=$("score").textContent;
  $("decoded").classList.toggle("ok",reading.ok);
  $("note").textContent=reading.ok?reading.message:reading.strength>.3?"Almost aligned. Fine-tune the slope.":"Align the traces to decode";
  $("call").textContent=reading.ok?reading.code+" / Verified":"Signal match";
  $("land").disabled=!reading.ok;
  $("contact").hidden=!reading.ok;
  draw(canvas);
  if(save)draft();
}
offset.oninput=slope.oninput=()=>update();
$("auto").onclick=()=>{offset.value=spectrum.pitch;slope.value=spectrum.drift;update();};
$("reset").onclick=()=>{offset.value=1550;slope.value=0;update();};
function move(e){
  if(!drag)return;
  const box=canvas.getBoundingClientRect(),left=canvas.width<920?36:48;
  const r=limit((e.clientX-box.left-left)/(box.width-left-9),0,1);
  const hz=max-(max-min)*((e.clientY-box.top-12)/(box.height-40));
  if(drag.anchor!==null){
    const at=drag.anchor;
    const rise=(hz-drag.hz)/(limit(r-at,-1,1)||1);
    if(Math.abs(r-at)<.1)return;
    slope.value=Math.round(rise/length);
    offset.value=drag.hz-slope.valueAsNumber*length*(at-.5);
  }else offset.value=hz-drift*length*(r-.5);
  update();
}
canvas.onpointerdown=e=>{
  if(!e.isPrimary || e.button!==0)return;
  canvas.setPointerCapture(e.pointerId);
  const x=e.offsetX/canvas.clientWidth;
  const anchor=x<.27?.92:x>.8?.08:null;
  drag={anchor,hz:pitch+drift*length*(anchor-.5)};
  move(e);
};
canvas.onpointermove=e=>{if(e.isPrimary)move(e);};
canvas.onlostpointercapture=()=>{drag=null;};
function tick(){
  const s=audio.currentTime;
  $("scrub").value=s*100;
  $("clock").textContent=s.toFixed(2)+" s";
  const left=canvas.width<920?36:48;
  $("needle").hidden=audio.paused;
  $("needle").style.left=left+(canvas.clientWidth-left-9)*s/length+"px";
  if(!audio.paused)animation=requestAnimationFrame(tick);
}
audio.onplay=()=>{
  $("play").innerHTML='<svg viewBox="0 0 24 24"><path d="M8 5v14m8-14v14" stroke-width="4"/></svg>';
  $("play").setAttribute("aria-label","Pause transmission");tick();
};
audio.onpause=()=>{
  cancelAnimationFrame(animation);
  $("play").setAttribute("aria-label","Play transmission");icons();tick();
};
$("scrub").oninput=()=>{audio.currentTime=$("scrub").valueAsNumber/100;cancelAnimationFrame(animation);tick();};
$("play").onclick=()=>{if(audio.paused)audio.play().catch(()=>{$("clock").textContent="Use WAV";});else audio.pause();};
$("guide").onclick=()=>$("explain").showModal();
$("got").onclick=()=>$("explain").close();
$("chart").onclick=()=>{
  const a=document.createElement("a");a.href=plate();a.download="deepfield-spectrum.jpg";a.click();
};
$("land").onclick=()=>{
  if(!reading.ok)return;
  audio.pause();
  const value={frequency:142+pitch/1e6,code:reading.code,message:reading.message,image:plate(),audio:audio.src};
  if(contact)value.contact=contact;
  parent.postMessage({type:"deepfield:complete",stage:"listen",value},"*");
};
if(m.discover.moon){
  $("land").firstChild.textContent="Fly to moon ";
  $("continue").firstChild.textContent="Fly to moon ";
}
if(Number.isFinite(m.draft?.pitch)&&Number.isFinite(m.draft?.drift)){
  offset.value=m.draft.pitch;slope.value=m.draft.drift;
}else if(m.listen){
  offset.value=Math.round((m.listen.frequency-142)*1e6);slope.value=spectrum.drift;
}
icons();horizon();heatmap();update(false);resize();
new ResizeObserver(resize).observe(canvas);

// Visual and audible input both use the melody measured in the audio samples.
const pads=[],slots=[],player=new Audio(),reduced=matchMedia("(prefers-reduced-motion: reduce)");
let assist=false,live=-1,playing,duetURL,pulseFrame,duet,activeNote;
player.volume=.65;
function display(step,note){
  live=step;
  activeNote=note;
  const sequence=note?.voice?Choir.respond(call,contact.reply):call;
  slots.forEach((el,i)=>{
    el.classList.toggle("live",i===step);
    el.classList.toggle("matched",i<matched);
    el.classList.toggle("next",i===matched);
    const pitchName=Choir.names[sequence[i]];
    const label=note?.scale===.5?pitchName.slice(0,-1)+(Number(pitchName.at(-1))-1):pitchName;
    el.textContent=i<matched || assist?label:"·";
  });
  pads.forEach((key,i)=>key.classList.toggle("hint",assist && call[matched]===i));
}
function ring(t){
  const g=$("call-ring").getContext("2d");
  g.clearRect(0,0,780,780);
  g.save();g.translate(390,390);
  const key=activeNote?.note??call[Math.min(4,matched)];
  const spin=reduced.matches?0:t*.65;
  g.globalCompositeOperation="lighter";
  for(let j=0;j<64;j++){
    const k=j/64;
    g.strokeStyle=contact?"rgba(255,148,82,.16)":"rgba(87,201,255,.17)";
    g.lineWidth=1.55;g.beginPath();
    for(let i=0;i<=420;i++){
      const a=i*Math.PI/210;
      const r=217+45*k+34*Math.sin((key+3)*a+spin+2*k)+
        30*Math.cos(5*a-2.7*k-spin)+16*Math.sin(13*a+spin+k*9);
      g.lineTo(r*Math.cos(a),r*Math.sin(a));
    }
    g.stroke();
  }
  g.globalCompositeOperation="source-over";
  for(let i=0;i<120;i++){
    const a=i*Math.PI/60,r=i%10===0?364:355;
    g.strokeStyle="#9dd5ff99";g.lineWidth=1;
    g.beginPath();g.moveTo(Math.cos(a)*350,Math.sin(a)*350);g.lineTo(Math.cos(a)*r,Math.sin(a)*r);g.stroke();
  }
  g.font="500 68px Space, sans-serif";g.textAlign="center";g.fillStyle="#effeff";
  g.fillText(contact?"LINK":(live>=0?live+1:matched)+" / 5",0,9);
  g.font="500 22px Plex, monospace";g.fillStyle=contact?"#ffba83":"#8ee9fc";
  g.fillText(activeNote?.voice?"OUTGOING":live>=0?"INCOMING":contact?"RECEIVED":"MATCHED",0,57);
  g.restore();
}
function animateRing(){
  if(!$("reply").open)return;
  const t=player.currentTime;
  if(!player.paused){
    const note=duet.events.find(event=>t>=event.t&&t<event.t+event.highlight);
    if(activeNote!==note)display(note?.slot??-1,note);
  }
  ring(t);
  if(!player.paused)pulseFrame=requestAnimationFrame(animateRing);
}
function stopCall(){
  cancelAnimationFrame(pulseFrame);player.pause();
  display(-1);ring(0);
  $("hear").lastChild.textContent=contact?"Hear duet":"Hear call";
}
function playCall(){
  if(playing)URL.revokeObjectURL(playing);
  duet=Choir.phrase(call,contact?.reply);
  playing=URL.createObjectURL(new Blob([Choir.render(duet)],{type:"audio/wav"}));
  player.src=playing;
  $("hear").lastChild.textContent="Stop";
  player.play().then(animateRing).catch(()=>{stopCall();$("step-status").textContent="Audio unavailable. Use Show notes to play visually.";});
}
player.onended=stopCall;
$("hear").onclick=()=>player.paused?playCall():stopCall();
function prepare(){
  $("keys").hidden=$("assist").hidden=matched===5;
  $("responses").hidden=matched!==5 || !!contact;
  $("answered").hidden=!contact;
  $("context").textContent=contact?"Your five notes came back with a message.":matched===5?
    "Choose a reply. The pattern you send will shape your surface survey.":
    "Match the five notes in order. Use the pads or keys 1–8. Show notes reveals the melody.";
  $("step-status").textContent=matched===5?"":(matched?"Good. Keep going.":"Listen for the opening note.");
  $("step-status").hidden=matched===5;
  $("hear").lastChild.textContent=contact?"Hear duet":"Hear call";
  $("contact").lastChild.textContent=contact?"Review contact":"Answer beacon";
  if(contact){
    $("receipt").textContent=Choir.modes[contact.reply][0]+" / Reply received";
    $("answer").textContent=contact.answer;
    if(duetURL)URL.revokeObjectURL(duetURL);
    duetURL=URL.createObjectURL(new Blob([Choir.render(Choir.phrase(call,contact.reply))],{type:"audio/wav"}));
    $("duet").href=duetURL;
  }
  display(-1);ring(0);
}
for(let i=0;i<5;i++){
  const el=document.createElement("span");slots.push(el);$("sequence").append(el);
}
Choir.names.forEach((name,i)=>{
  const key=document.createElement("button"),index=document.createElement("small");
  key.textContent=name;index.textContent=i+1;key.append(index);
  const src=URL.createObjectURL(new Blob([Choir.render(Choir.phrase([i]))],{type:"audio/wav"}));
  const sound=new Audio(src);sound.volume=.6;
  key.onclick=()=>{
    if(matched===5)return;
    stopCall();sound.currentTime=0;sound.play().catch(()=>{});
    if(call[matched]===i){
      matched++;draft();prepare();
      if(matched===5)$("responses").firstElementChild.focus();
    }else $("step-status").textContent="Try a "+(i<call[matched]?"higher":"lower")+" note for position "+(matched+1)+".";
  };
  pads.push(key);$("keys").append(key);
});
for(const [mode,[name,desc]] of Object.entries(Choir.modes)){
  const button=document.createElement("button"),label=document.createElement("b"),text=document.createElement("span");
  label.textContent=name;text.textContent=desc;button.append(label,text);button.dataset.reply=mode;
  button.onclick=()=>{
    stopCall();contact=Choir.contact(m,call,mode);draft();prepare();playCall();
    $("continue").focus({preventScroll:true});
  };
  $("responses").append(button);
}
$("reply").onkeydown=e=>{
  if(!e.repeat && matched<5 && /^[1-8]$/.test(e.key) && !(e.ctrlKey||e.metaKey||e.altKey))pads[Number(e.key)-1].click();
};
$("assist").onclick=()=>{
  assist=!assist;$("assist").setAttribute("aria-pressed",String(assist));
  $("assist").textContent=assist?"Hide notes":"Show notes";display(live);
};
$("again").onclick=()=>{
  stopCall();contact=null;draft();prepare();$("responses").firstElementChild.focus();
};
$("contact").onclick=()=>{
  if(!reading.ok)return;
  audio.pause();
  $("source").textContent=reading.code+" / "+m.discover.name+(m.discover.spectrum?" / "+m.discover.spectrum.target:"");
  prepare();$("reply").showModal();
  if(!matched)playCall();
};
$("dismiss").onclick=()=>$("reply").close();
$("reply").onclose=stopCall;
$("continue").onclick=()=>{stopCall();$("land").click();};
if(contact)$("contact").lastChild.textContent="Review contact";
if(m.quickStart==="moon"){
  $("auto").click();
  if(reading.ok)$("land").click();
}
