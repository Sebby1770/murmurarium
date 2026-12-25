function diveView(canvas,chart,s){
  const g=canvas.getContext("2d",{alpha:false});
  const {cos,sin,PI}=Math,{clamp,dist}=Trench;
  const {oval,glow,path,grad,draw,species}=Fauna;
  const rand=Mission.random(chart.seed);
  let w,h,scale,dpi,layer,lastLayer,changed=0,zone=-1;
  const count=140+Math.min(chart.crew,12)*4;
  const motes=Array.from({length:count},()=>[rand(),rand(),.15+rand()*.75,rand()*4]);
  let cx=s.x,cy=s.y,faces=[];
  let reveal=0,festival=0;
  // Limit the number and resolution of large bitmaps, especially on phones.
  const backgrounds=new Map();
  function scene(i){
    if(backgrounds.has(i))return backgrounds.get(i);
    const x=Math.round(Math.min(1350,1160*w/h,w*dpi)),y=Math.round(x*h/w);
    const seed=chart.seed+99*i;
    const art={sky:SeaArt.water(x,y,seed,i),reef:SeaArt.terrace(x,y,seed,i)};
    backgrounds.set(i,art);
    if(backgrounds.size>3)backgrounds.delete(backgrounds.keys().next().value);
    return art;
  }
  function size(){
    if(!canvas.clientWidth||!canvas.clientHeight)return;
    const x=canvas.clientWidth,y=canvas.clientHeight;
    if(w===x&&h===y)return;
    w=x;h=y;dpi=Math.min(devicePixelRatio||1,1.75,1860/Math.max(w,h));
    scale=Math.min(h/625,w/Math.min(1300,500+w*.52));
    canvas.width=Math.round(w*dpi);canvas.height=Math.round(h*dpi);
    g.setTransform(dpi,0,0,dpi,0,0);
    backgrounds.clear();zone=-1;lastLayer=null;layer=null;
  }
  function project(p){return {x:w*.5+(p.x-cx)*scale,y:h*.5+(p.y-cy)*scale};}
  function unproject(x,y){
    return {x:clamp(cx+(x-w*.5)/scale,0,Trench.width),y:clamp(cy+(y-h*.5)/scale,0,Trench.height)};
  }
  function targetAt(x,y){
    let best=null,d=Infinity;
    for(const p of faces){
      const a=Math.hypot(p.x-x,p.y-y);
      if(a<Math.max(32,p.size*.47)&&a<d){best=p.id;d=a;}
    }
    return best;
  }
  function backdrop(t){
    const index=Trench.zone(chart,s).id;
    if(zone!==index){
      lastLayer=layer;changed=s.t;layer=scene(index);zone=index;
    }
    const k=lastLayer?clamp((s.t-changed)*1.55,0,1):1;
    const dx=-w*(.042+cx/Trench.width*.31),dy=-h*.10*cy/Trench.height;
    if(k<1)g.drawImage(lastLayer.sky,dx,dy,w*1.42,h*1.11);
    g.globalAlpha=k;g.drawImage(layer.sky,dx,dy,w*1.42,h*1.11);g.globalAlpha=1;
    const big=Math.min(w,h);
    // Floating shafts of light under the surface.
    for(let j=0;j<10;j++){
      const x=w*(.02+j*.128+.046*sin(.28*t+j)-.23*cx/Trench.width);
      const v=.006+.032*(.5+.5*cos(j+t*.5)),r=w*v;
      g.fillStyle=grad(g,0,0,0,h*.9,"#cdffff12","#c1ffff00");
      g.beginPath();g.moveTo(x,0);g.lineTo(x+r,0);g.lineTo(x-h*.3+2*r,h);g.lineTo(x-h*.39,h);g.fill();
    }
    if(zone===1||zone===5){
      g.save();g.globalAlpha=.35;
      for(let i=-1;i<4;i++){
        const p=((w*(i*.35+.3)-cx*.23)%(w*1.4)+w*1.4)%(w*1.4)-w*.2;
        const u=big*(.12+.06*cos(i));
        g.beginPath();g.arc(p,h*.68,u,PI,0);g.lineTo(p+u,h);
        g.strokeStyle="#061337";g.lineWidth=u*.19;g.stroke();
        for(let n=0;n<15;n++)oval(g,p+u*cos(n*.21),h*.68-u*sin(n*.21),1.3,1.3,"#c3ffff");
      }
      g.restore();
    }
    for(let j=0;j<4;j++){
      const u=(w*(j*.46+.57)-cx*.2+t*(j%2?17:26))%(w*1.8);
      SeaArt.shoal(g,(u+w*1.8)%(w*1.8)-w*.4,h*(.26+.13*j+.04*cos(j*2+t*.52)),big*(.3+.026*j),17+j,t,j*5+3);
    }
    if(zone===2||zone===4){
      const plants=Mission.random(zone+chart.seed);
      g.save();g.globalAlpha=.6;
      for(let i=0;i<19;i++){
        const x=((i*.11*w-cx*.45)%(w*1.12)+w*1.12)%(w*1.12)-w*.06;
        SeaArt.kelp(g,x,h*.92,h*(.26+plants()*.42),.21*sin(t*.6+i*.3),plants,"#032642");
      }
      g.restore();
    }
    const fx=(-.5-.4*sin(cx*.0013))*w*.52;
    if(k<1)g.drawImage(lastLayer.reef,fx,0,w*1.52,h);
    g.globalAlpha=k;g.drawImage(layer.reef,fx,0,w*1.52,h);g.globalAlpha=1;
    if(k===1)lastLayer=null;
    for(let i=0;i<6;i++){
      const px=((i*w*.29-cx*.58)%(w*1.23)+w*1.23)%(w*1.23)-w*.12;
      const py=h*(.21+.48*(.5+.5*sin(i*5)))+big*.04*sin(i+t*.71);
      g.globalAlpha=.26+.14*cos(i);
      draw(g,zone===5?0:zone,px,py,big*(.078+.025*cos(i)),t*.7+i,i%2||zone===0?1:-1);
    }
    g.globalAlpha=1;
    const shadow=grad(g,0,0,0,h,"#02102160","#03152400","#02233400","#010b235a");
    g.fillStyle=shadow;g.fillRect(0,0,w,h);
  }
  function ring(x,y,r,color,line=1.4){
    g.strokeStyle=color;g.lineWidth=line;g.beginPath();g.arc(x,y,r,0,Math.PI*2);g.stroke();
  }
  function marker(p,ship,t){
    const size=17;
    const theta=Math.atan2(p.y-ship.y,p.x-ship.x);
    const x=clamp(p.x,32,w-32),y=clamp(p.y,116,h-(w<640?166:115));
    g.save();g.translate(x,y);g.rotate(theta);g.translate(-3*cos(t*3),0);
    oval(g,0,0,size,size,"#031424b5");ring(0,0,size,"#e9fff2aa");
    path(g,"M-6 -8 L10 0 L-6 8 L-2 0Z","#c3fff1");g.restore();
  }
  function wreck(p,i,t,active){
    if(p.x<-260||p.x>w+260||p.y<-260||p.y>h+260)return;
    g.save();g.translate(p.x,p.y);
    g.scale(scale,scale);g.rotate([.19,-.29,.36][i]);
    // A broken transmitter and its pressure housing.
    path(g,"M-95 52 L-80 10 L-56 -13 L31 -18 L84 24 L113 66Z",grad(g,-44,-13,63,66,"#749aa2","#264356","#05192a"),"#7bafae");
    path(g,"M-82 24L-55 -12L-38 -13L-52 45 M35 -14L68 7L86 51L52 28Z","#a54a36");
    path(g,"M-11 -8 L-27 -73M-8 -12L18 -60 M-45 -44L13 -44 M-41 -31L6 -31",null,"#688287",4);
    path(g,"M-47 -82Q-21 -40 12 -76 Q-25 -66 -47 -82",grad(g,0,-83,0,-57,"#b8d6d7","#293a59"),"#afe6fb");
    for(let j=0;j<5;j++)path(g,"M"+(j*6-21)+" 32l5 -17",null,"#061323",4);
    oval(g,34,13,19,19,"#15293c");ring(34,13,19,"#96c9d8",3);
    const color=active?"#ffad48":"#5fffcb";
    glow(g,34,13,72,color);glow(g,-27,-78,30,color);
    oval(g,34,13,9,9,color);oval(g,-27,-78,3,3,"#fff");
    for(let j=0;j<5;j++)oval(g,Math.cos(j*1.32)*76,59+Math.sin(j*5)*9,49,13,"#041f36");
    g.font="bold 14px Plex,monospace";g.fillStyle="white";g.textAlign="center";g.fillText("0"+(i+1),34,18);
    g.restore();
    if(active)ring(p.x,p.y,scale*(137+16*sin(t*3)),"#ffdf9c",1.8);
  }
  function celebration(t){
    const end=t-festival;
    for(let i=0;i<5;i++){
      const a=i*1.257+t*.16;
      const x=w*.5+Math.min(w*.41,h*.56)*cos(a),y=h*.5+h*.30*sin(a);
      const k=clamp(end*.5,0,1);
      glow(g,x,y,66*scale,species[i][2]);
      draw(g,i,x,(1-k)*h*1.25+k*y,Math.min(w*.19,h*.215),t*.65+i,sin(a)<0?1:-1);
    }
    for(let i=0;i<7;i++){
      const r=(end*.17+i/7)%1;
      g.globalAlpha=.36*(1-r);
      ring(w*.5,h*.5,h*.82*r,"#9ffdea",2);
    }
    g.globalAlpha=1;
    draw(g,5,w*.5,h*.46+sin(t)*h*.04,Math.min(w*.65,h*.75),t,1,sin(t*.7)*.12);
  }
  function render(time,delta,mode="play"){
    size();if(!w)return;
    const t=time,quiet=mode!=="play",chorus=mode==="song";
    const near=Trench.zone(chart,s);
    const watching=!s.hunt&&dist(near,s)<380;
    const dx=watching?(near.x-s.x)*(near.id===5?.65:.51):s.dir*(w<650?62:123);
    const k=delta===0?1:1-Math.exp(-delta*5.6);
    cx+=(s.x+dx-cx)*k;cy+=(s.y-(watching?22:0)-cy)*k;
    backdrop(t);
    faces=[];
    const ship=project(s);
    for(let i=0;i<motes.length;i++){
      const [u,v,r,z]=motes[i];
      const a=((u*w+t*r*12-cx*r*scale)%w+w)%w,b=((v*h-t*r*16-cy*r*scale)%h+h)%h;
      oval(g,a,b,r*1.95,r*1.95,i%5?"#caeeff80":"#fffbd3c5");
      if(z>3.83)glow(g,a,b,5*r+4,"#67fffe");
    }
    if(chorus){celebration(t);return;}
    const primary=s.target==null?Trench.next(chart,s):chart.sites[s.target];
    const point=project(s.hunt?chart.wrecks[s.logs]:Trench.animal(primary,s.t));
    for(const [i,beacon] of chart.wrecks.entries()){
      if(i<s.logs||s.hunt&&i===s.logs)wreck(project(beacon),i,t,i===s.logs);
    }
    const aim=s.t-s.sonar;
    if(aim<2.7&&s.lastPing){
      const p=project(s.lastPing);
      g.globalAlpha=Math.max(0,1-aim/2.7);
      for(let j=0;j<3;j++)ring(p.x,p.y,Math.max(1,(aim-j*.11)*522*scale),"#82ffdf",j===0?2.2:.7);
      g.globalAlpha=1;
    }
    for(const site of chart.sites){
      const pos=Trench.animal(site,s.t),p=project(pos),i=site.id;
      const span=[264,243,302,230,302,470][i]*scale;
      if(p.x<-.65*span||p.y<-.6*span||p.x>w+.65*span||p.y>h+.6*span)continue;
      const found=s.found.includes(i),color=species[i][2],facing=i===0?1:-1;
      const radius=span*(i===5?.438:.372),radiusY=span*.37;
      faces.push({...p,id:i,size:span});
      glow(g,p.x,p.y,span*.7,color);
      draw(g,i,p.x,p.y,span,t*.91+site.phase,facing,.055*sin(t*1.14));
      if(quiet||s.hunt)continue;
      const hit=s.target===i&&s.scan>0;
      if(hit||(!found&&i===primary.id)){
        g.save();g.translate(p.x,p.y);
        for(let j=0;j<4;j++){
          const a=j*PI*.5;
          g.beginPath();g.arc(0,0,radius+10,a-.17,a+.17);
          g.lineWidth=2;g.strokeStyle="#f1ffffd4";g.stroke();
        }
        if(hit){
          g.beginPath();g.arc(0,0,radius+10,-PI*.5,-PI*.5+s.scan*PI*2);
          g.strokeStyle="#65ffda";g.lineWidth=4;g.stroke();
          g.fillStyle="#6dfff95e";g.fillRect(-radius,(s.scan*2-1)*radius,radius*2,3);
        }
        g.restore();
      }
      if((i===primary.id||found)&&p.y+radiusY<h*.77&&p.y+radiusY>79){
        const label=found?"✓ "+species[i][0]:hit?"Reading · "+Math.round(s.scan*100)+"%":"Signal 0"+(i+1);
        g.font="500 12px Space, sans-serif";const tw=g.measureText(label).width+24;
        g.fillStyle="#021423bd";g.beginPath();g.roundRect(p.x-tw/2,p.y+radiusY+23,tw,24,12);g.fill();
        g.fillStyle="#fff";g.textAlign="center";g.fillText(label,p.x,p.y+radiusY+39);
      }
    }
    const bank=clamp(s.vy*.0011,-.4,.4)*s.dir;
    const vessel=161*scale;
    for(let j=0;j<27;j++){
      const d=(t*.57+j/27)%1;
      ring(ship.x-s.dir*(.42*vessel+d*108*scale+6*sin(j*3)),ship.y+(1-d)*5-d*d*101*scale+8*cos(j*2.7),1+d*3,"#aeffff95",.9);
    }
    Fauna.vessel(g,ship.x,ship.y+sin(t*1.62)*3,vessel,bank,t,s.dir,s.paint);
    if(!quiet){
      if(s.destination){const q=project(s.destination);ring(q.x,q.y,12,"#a4ffecd4");ring(q.x,q.y,3,"#fcfffd");}
      if((s.hunt||!s.song)&&(point.x<26||point.y<85||point.x>w-26||point.y>h-98))marker(point,ship,t);
      if(reveal>t){
        const p=project(near);g.globalAlpha=(reveal-t)/1.5;
        ring(p.x,p.y,(2.3-reveal+t)*134*scale,"#85ffed",3);g.globalAlpha=1;
      }
    }
  }
  function sonar(c,full){
    const a=c.getContext("2d"),w=c.width,h=c.height;
    const q=(p)=>[w*(.075+.85*p.x/Trench.width),h*(.16+.68*p.y/Trench.height)];
    a.clearRect(0,0,w,h);
    for(let j=1;j<13;j++){
      a.strokeStyle="#80bfcb30";a.beginPath();a.moveTo(j*w/13,0);a.lineTo(j*w/13,h);a.stroke();
      a.beginPath();a.moveTo(0,j*h/6);a.lineTo(w,j*h/6);a.stroke();
    }
    a.beginPath();
    for(const p of s.route)a.lineTo(...q({x:p[0]*Trench.width,y:p[1]*Trench.height}));
    a.lineTo(...q(s));a.lineWidth=full?3:2;a.strokeStyle="#acf9eea6";a.stroke();
    const [px,py]=q(s);
    if(s.hunt){
      const [x,y]=q(chart.wrecks[s.logs]);
      a.beginPath();a.moveTo(px,py);a.lineTo(x,y);a.strokeStyle="#ffe9ae";a.lineWidth=2;a.stroke();
      a.fillStyle="#ffee8b";a.fillRect(x-7,y-7,14,14);glow(a,x,y,24,"#ffb153");
    }
    const ping=s.t-s.sonar;
    if(ping<2.7){
      a.beginPath();a.arc(px,py,w*.27*ping,0,PI*2);a.lineWidth=3;a.strokeStyle="#9affd97e";a.stroke();
    }
    for(const p of chart.sites){
      const [x,y]=q(p),id=p.id,seen=s.found.includes(id),color=seen?species[id][2]:"#e5f6ff";
      const r=full?18:6;
      if(seen||ping<2.6)glow(a,x,y,r*2.8,color);
      oval(a,x,y,r,r,color);
      if(!seen||full)oval(a,x,y,r-2,r-2,"#123250");
      if(full){a.fillStyle="#fff";a.font="20px Plex";a.textAlign="center";a.fillText(id+1,x,y+7);}
    }
    glow(a,px,py,19,"#ffbc63");oval(a,px,py,8,8,"#ffac4b");
  }
  return {render,sonar,unproject,targetAt,reveal:t=>reveal=t+1.5,sing:t=>festival=t};
}
