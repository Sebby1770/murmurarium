
// Project the scene from a camera following the ship. Gate radii, positions
// and the collision model use the same world coordinates.
function flightRenderer(canvas,course){
  const g=canvas.getContext("2d",{alpha:false}),tau=2*Math.PI;
  const {surface,backdrop,glow,rock,courier}=Orbital;
  const reduced=matchMedia("(prefers-reduced-motion: reduce)");
  let sky,view,aim;
  function gateArt(kind){
    const dock=kind==="dock",c=surface(840,840),q=c.getContext("2d");
    const light=dock?"#92ffb6":kind==="fuel"?"#ffaf66":"#7ee6ff";
    q.translate(420,420);
    const count=dock?36:24;
    const ring=(r,w,color)=>{
      q.beginPath();q.arc(0,0,r,0,tau);q.strokeStyle=color;q.lineWidth=w;q.stroke();
    };
    ring(284,28,"#102136");ring(285,16,"#738392");
    ring(274,4,"white");ring(304,5,"#14202f");ring(258,9,light+"6e");
    q.shadowColor=light;q.shadowBlur=27;ring(260,7,light);q.shadowBlur=0;
    if(dock){ring(350,21,"#182338");ring(347,3,"#83c0cb");ring(369,2,"#fc9d5f");}
    for(let i=0;i<count;i++){
      q.save();q.rotate(i*tau/count);
      const length=dock?23:35,every=i%(dock?3:4)===0;
      q.fillStyle="#14283d";q.fillRect(-length,282,2*length,30);
      q.fillStyle=i%2?"#cfdeea":"#8b9eb9";q.fillRect(-length+3,285,2*length-6,13);
      q.fillStyle="#405474";q.fillRect(-length+4,298,2*length-8,13);
      q.fillStyle="#263142";q.fillRect(-length+13,291,2*length-26,8);
      if(every){
        q.fillStyle="#1a293c";q.fillRect(-22,273,44,dock?99:61);
        q.fillStyle="#ffc281";q.fillRect(-19,279,38,9);
        q.fillStyle="#597491";q.fillRect(-18,308,36,dock?52:20);
        q.fillStyle="#e2eef5";q.fillRect(-16,318,32,4);
        if(dock){q.fillStyle="#9aafcd";q.fillRect(-14,360,28,29);}
      }
      q.fillStyle=light;q.fillRect(-12,268,24,6);
      q.fillStyle="white";q.fillRect(-6,268,12,3);
      if(every)glow(q,0,270,40,[[0,"white"],[.3,light+"aa"],[1,light+"00"]]);
      q.restore();
    }
    return c;
  }
  const rings={beacon:gateArt("beacon"),fuel:gateArt("fuel"),dock:gateArt("dock")};
  const debris=course.rocks.map(r=>({...r,z:r.z}));
  const objects=debris.concat(course.gates).sort((a,b)=>b.z-a.z);
  function resize(){
    const width=canvas.clientWidth,height=canvas.clientHeight;
    if(!width||!height)return;
    const scale=Math.min(1.6,devicePixelRatio||1,1770/Math.max(width,height));
    if(view?.w===width&&view.h===height&&view.scale===scale)return;
    canvas.width=Math.round(width*scale);canvas.height=Math.round(height*scale);
    g.setTransform(scale,0,0,scale,0,0);
    view={w:width,h:height,scale,compact:width<=660};
    const ratio=width/height;
    const sw=Math.round(Math.min(1520,1480*ratio,Math.max(640,width*scale)));
    sky=backdrop(sw,Math.round(sw/ratio),course.seed,false);
  }
  function draw(s,mode,cockpit,boost,elapsed,ghost){
    if(!view)return;
    const {w,h,compact}=view,brief=mode==="ready"||mode==="done"||mode==="paused";
    const u=Math.min(w,h),time=reduced.matches?0:elapsed;
    const flight=s.z/Approach.length;
    const zoom=1.09+flight*.16,sw=w*zoom,sh=h*zoom;
    const ox=(w-sw)*.62-s.x*.06,oy=(h-sh)*.61-s.y*.05;
    g.drawImage(sky,ox,oy,sw,sh);
    const centerX=w*(brief?(compact?.55:.71):.5);
    const centerY=h*(brief?(compact?.30:.48):.46);
    const focal=Math.min(w*.95,h*.88)*(cockpit?1.12:1);
    const distance=cockpit?30:122;
    const camY=cockpit?0:22;
    const target=course.gates[s.results.length];
    const project=o=>{
      const z=o.z-s.z+distance;
      const k=focal/Math.max(1,z);
      return {x:centerX+(o.x-s.x)*k,y:centerY+(o.y-s.y+camY)*k,z,k};
    };
    for(const o of objects){
      const {x,y,z,k}=project(o);
      if(z<14||z>2350)continue;
      const r=(o.r||o.radius)*k;
      if(x<-1.6*r||y<-1.6*r||x>w+1.6*r||y>h+1.6*r)continue;
      if(o.kind){
        if(brief||r>u*2.6)continue;
        g.save();g.translate(x,y);g.rotate(time*.13+o.z*.042);
        g.globalAlpha=Math.min(1,z/60)*Math.min(1,850/z)*(target===o?1:.6);
        g.drawImage(rings[o.kind],-1.62*r,-1.62*r,3.24*r,3.24*r);g.restore();
      }else{
        if(s.hits.includes(o.id))continue;
        g.globalAlpha=Math.min(1,(2350-z)/560);
        rock(g,x,y,r,o.id,o.spin+time*.16);
        g.globalAlpha=1;
      }
    }
    if(brief){
      const size=u*(compact?.00103:.00168);
      courier(g,centerX-u*.09,centerY+u*.046+Math.sin(time*.75)*5,size,.4,-.14,.45,.72);
      return;
    }
    if(ghost){
      const p=project(ghost);
      if(p.z>distance*.95){
        g.globalAlpha=.37;
        courier(g,p.x,p.y,Math.min(w*.00107,h*.00113)*distance/p.z,0,0,.35,.44);
        g.globalAlpha=1;
        g.fillStyle="#c0fbff";g.font="11px Plex,monospace";g.textAlign="center";
        g.fillText("GHOST",p.x,p.y-40);
      }
    }
    const originX=centerX,originY=centerY+camY*focal/distance;
    const bank=s.vx*.0033;
    if(target){
      const spot=project(target);
      const dx=target.x-s.x,dy=target.y-s.y,dist=Math.hypot(dx,dy);
      const match=dist<=target.radius;
      const tint=match?"#8affa9":"#ffca8a";
      // Lateral error ring. Its dot sits inside the guide circle when the
      // flight vector will pass through the physical gate.
      const px=Math.max(42,Math.min(w-42,spot.x)),py=Math.max(h*.21,Math.min(h*.73,spot.y));
      aim={x:spot.x,y:spot.y,px,py,r:target.radius*spot.k,goal:target};
      g.save();g.translate(px,py);g.lineWidth=1.6;
      g.shadowColor="#020912";g.shadowBlur=4;g.strokeStyle=tint;
      g.beginPath();g.arc(0,0,17,0,tau);g.stroke();
      g.beginPath();g.moveTo(-23,0);g.lineTo(-12,0);g.moveTo(12,0);g.lineTo(23,0);
      g.moveTo(0,-23);g.lineTo(0,-12);g.moveTo(0,12);g.lineTo(0,23);g.stroke();
      const mul=Math.min(17/target.radius,33/Math.max(.01,dist));
      g.fillStyle=tint;g.beginPath();g.arc(-dx*mul,-dy*mul,4.1,0,tau);g.fill();
      if(!match){
        g.save();g.rotate(Math.atan2(dy,dx));Orbital.poly(g,[[22,-5],[31,0],[22,5]],tint);g.restore();
      }
      g.fillStyle=tint;g.font="500 11px Plex, monospace";g.textAlign="center";
      g.fillText(match?"ALIGNED":Math.round(dist)+" m",0,48);
      g.restore();
    }
    if(!cockpit){
      const factor=Math.min(w*.00107,h*.00113);
      courier(g,originX,originY,factor,s.vx*.00165,bank,.38-s.vy*.0015,
        (boost?1.55:.48)+.09*Math.sin(time*35));
    }else{
      for(const side of [-1,1]){
        g.save();g.translate(w/2,h);g.scale(side,1);
        Orbital.poly(g,[[0,-3],[w*.18,-h*.065],[w*.37,-h*.12],[w*.5,-h*.46],[w*.5,0],[0,0]],"#111a28","#73849e");
        Orbital.poly(g,[[w*.16,-h*.05],[w*.39,-h*.13],[w*.5,-h*.43],[w*.5,-h*.33],[w*.405,-h*.115]],"#61738b");
        g.restore();
      }
    }
    if(s.impact>.01){
      const red=g.createRadialGradient(w/2,h/2,0,w/2,h/2,w*.65);
      red.addColorStop(0,"#ea511d00");red.addColorStop(1,"#ff6433");g.globalAlpha=s.impact;
      g.fillStyle=red;g.fillRect(0,0,w,h);g.globalAlpha=1;
    }
  }
  return {resize,draw,aim:()=>aim};
}
