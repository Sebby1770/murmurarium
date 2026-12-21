// Homecoming. Clock the fleet against the rendered recording so scrubbing,
// pausing and replaying give the same positions, including on slower devices.
const fleet=$("fleet"),finalScore=$("final-score");
const scenery=document.createElement("canvas");
scenery.width=2000;scenery.height=960;
const motionOff=matchMedia("(prefers-reduced-motion: reduce)");
let formation=0,course=[0,0],finalURL,performanceScore,animationId;
const formations=["Delta","Orbit","Line"];
function ship(g,x,y,scale,bank,tint,thrust){
  // View from slightly above and behind. Split the hull into lit faces,
  // a pair of swept wings, fuel tanks and two plasma nozzles.
  g.save();g.translate(x,y);g.rotate(bank);g.scale(scale,scale);
  const face=(points,fill,stroke)=>{
    g.beginPath();for(const pair of points)g.lineTo(...pair);g.closePath();
    g.fillStyle=fill;g.fill();
    if(stroke){g.strokeStyle=stroke;g.lineWidth=1;g.stroke();}
  };
  g.shadowColor="#030911";g.shadowBlur=8;
  face([[0,-65],[105,28],[36,27],[0,40],[-36,27],[-105,28]],"#111723");
  g.shadowBlur=0;
  for(const side of [-1,1]){
    g.save();g.scale(side,1);
    face([[7,-53],[73,4],[110,27],[38,13],[14,17]],side>0?"#e0d8c5":"#95a7bc","#fee3b2");
    face([[36,-22],[108,27],[60,9]],"#62758d");
    face([[41,-3],[81,14],[43,7]],"#283746");
    face([[10,-30],[29,-8],[40,28],[12,26]],"#263344");
    face([[27,-9],[30,-47],[41,19],[33,18]],side<0?"#455773":"#b7baca","#ead2ac");
    face([[0,-72],[18,-29],[24,17],[0,28]],side>0?"#ccc5b8":"#61728b","#c3d8ed");
    face([[0,-54],[10,-31],[11,-17],[0,-24]],side<0?"#133451":"#5795ab",tint);
    face([[0,-20],[12,-12],[17,8],[0,15]],side>0?"#8b98a5":"#374860");
    face([[0,5],[14,0],[19,19],[0,27]],"#1b273a");
    g.fillStyle=tint;g.fillRect(5,10,8,3);g.fillRect(84,19,9,2);
    g.translate(27,23);
    g.fillStyle="#26313e";g.beginPath();g.ellipse(0,0,13,10,0,0,Math.PI*2);g.fill();
    g.save();g.scale(1,2.7+thrust);
    const flame=g.createRadialGradient(0,3,0,0,4,15);
    flame.addColorStop(0,"white");flame.addColorStop(.19,tint);flame.addColorStop(1,tint+"00");
    g.fillStyle=flame;g.fillRect(-15,0,30,20);g.restore();
    g.fillStyle="#ebffff";g.shadowBlur=22;g.shadowColor=tint;
    g.beginPath();g.ellipse(0,0,8,5,0,0,Math.PI*2);g.fill();g.restore();
  }
  g.restore();
}
function paintFleet(){
  if(!performanceScore||$("fleet-panel").hidden)return;
  const g=fleet.getContext("2d"),duration=performanceScore.seconds;
  const time=finalScore.currentTime;
  const fraction=motionOff.matches?.45:time/duration;
  const turn=fraction*2*Math.PI;
  const zoom=1+fraction*.16;
  g.drawImage(scenery,-2000*(zoom-1)*.73,-60-960*(zoom-1)*.48,2000*zoom,960*zoom);
  const rand=Mission.random(7127);
  for(let i=0;i<570;i++){
    const a=rand()*Math.PI*2,z=(rand()+fraction*1.8)%1;
    const dx=Math.cos(a)*z*z*1450,dy=Math.sin(a)*z*z*1000;
    g.strokeStyle="rgba(215,233,255,"+z*.76+")";
    g.lineWidth=.3+z*1.8;
    g.beginPath();g.moveTo(1140+dx,380+dy);g.lineTo(1140+dx*1.014,380+dy*1.014);g.stroke();
  }
  const pulses=Array(6).fill(0);
  for(const note of performanceScore.events){
    const age=time-note.t;
    if(note.voice>=0 && age>=0 && age<note.d)pulses[note.voice]=Math.max(pulses[note.voice],Math.exp(-age*4));
  }
  const x=890+course[0]*(.57+.43*fraction)+220*fraction,y=470+course[1]*.68-103*fraction;
  const fleetScale=1.12-.43*fraction;
  const poses=colors.map((color,i)=>{
    const side=i%2===0?1:-1,rank=Math.floor(i/2),theta=turn+i*Math.PI/3;
    let dx,dy,bank=0;
    if(formation===0){
      dx=side*(115+rank*230);dy=rank*104-126;bank=side*.11;
    }else if(formation===1){
      dx=Math.cos(theta)*485;dy=Math.sin(theta)*206;bank=.37*Math.cos(theta);
    }else{
      dx=(i-2.5)*228;dy=42*Math.sin(turn*2+i*.8);bank=.2*Math.cos(turn+i);
    }
    const depth=(dy+200)/400;
    return {x:x+dx*fleetScale,y:y+dy*fleetScale+14*Math.sin(turn*3+i),scale:(.59+.56*depth)*fleetScale,
      bank:bank+.1*Math.sin(turn*2+i)-course[0]*.00055,color,pulse:pulses[i]};
  });
  for(const p of poses.sort((a,b)=>a.scale-b.scale))ship(g,p.x,p.y,p.scale,p.bank,p.color,p.pulse);
  const lines=["Six calls. One course home.","The ice gives back its voices.","A light comes on at the old tower.","For the first time in eleven thousand nights, the watch is over."];
  const line=lines[Math.min(3,Math.floor(time*4/duration))];
  if($("transcript").textContent!==line)$("transcript").textContent=line;
}
function animateFleet(){
  paintFleet();
  if(!finalScore.paused)animationId=requestAnimationFrame(animateFleet);
}
function stopFleet(){
  finalScore.pause();cancelAnimationFrame(animationId);
}
finalScore.onplay=()=>{cancelAnimationFrame(animationId);animateFleet();};
finalScore.onpause=stopFleet;
finalScore.onseeked=paintFleet;
function steer(dx,dy){
  course=[Math.max(-170,Math.min(170,dx)),Math.max(-145,Math.min(105,dy))];paintFleet();
}
function pilot(event){
  const box=fleet.getBoundingClientRect();
  steer(((event.clientX-box.left)/box.width-.5)*420,((event.clientY-box.top)/box.height-.5)*360);
}
fleet.onpointerdown=e=>{fleet.setPointerCapture(e.pointerId);pilot(e);};
fleet.onpointermove=e=>{if(fleet.hasPointerCapture(e.pointerId))pilot(e);};
fleet.onkeydown=e=>{
  const delta={ArrowLeft:[-32,0],ArrowRight:[32,0],ArrowDown:[0,24],ArrowUp:[0,-24]}[e.key];
  if(delta){e.preventDefault();steer(course[0]+delta[0],course[1]+delta[1]);}
};
$("formation").onclick=()=>{
  formation=(formation+1)%3;$("formation").lastChild.textContent=formations[formation];paintFleet();
};
$("print-fleet").onclick=()=>{
  const a=document.createElement("a");
  a.href=fleet.toDataURL("image/png");a.download="deepfield-homecoming.png";a.click();
};
$("to-fleet").onclick=$("fleet-tab").onclick=()=>{
  const records=chapters();
  if(records.length!==6)return;
  concert.pause();stopFleet();
  $("map-tab").setAttribute("aria-pressed","false");
  $("mix-tab").setAttribute("aria-pressed","false");
  $("fleet-tab").setAttribute("aria-pressed","true");
  $("galaxy-panel").hidden=$("mix-panel").hidden=true;
  $("fleet-panel").hidden=false;
  $("atlas").scrollTop=0;
  const signature=records.map(m=>m.listen.contact.reply[0]+m.listen.contact.notes.join("")).join("-");
  const channel=(1+Mission.seedOf(signature)%18901/1000).toFixed(3);
  $("station").href="https://sebby1770.github.io/murmurarium/#"+new URLSearchParams({
    seed:"Homecoming "+signature,frequency:channel,mode:"beacon",modulation:"fm",noise:.09
  });
  $("station").title=channel+" MHz";
  performanceScore=Choir.arrange(records,74);
  if(finalURL)URL.revokeObjectURL(finalURL);
  finalURL=URL.createObjectURL(new Blob([Choir.render(performanceScore)],{type:"audio/wav"}));
  finalScore.src=finalURL;
  if(!scenery.dataset.drawn){
    Cosmos.scene(scenery,records[0].seed);scenery.dataset.drawn="1";
  }
  paintFleet();
  finalScore.play().catch(()=>paintFleet());
};
