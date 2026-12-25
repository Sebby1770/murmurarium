// Prerender the water, refracted ceiling, relief and branching sea fans.
// Only the schools, particles, light ripples and visitors animate each frame.
const SeaArt=(()=>{
  const {sin,cos,PI}=Math, {oval,grad,rad,glow,path}=Fauna;
  function canvas(w,h){
    const c=document.createElement("canvas");c.width=Math.round(w);c.height=Math.round(h);return c;
  }
  const palettes=[
    ["#04538a","#2fe0db","#11718f","#064567","#02091c"],
    ["#201e63","#60eeff","#24569f","#113462","#020822"],
    ["#172348","#85cdff","#286495","#173660","#050920"],
    ["#264182","#ec9bd1","#844890","#1e2553","#090b21"],
    ["#023347","#73ffbb","#0c807e","#063955","#020e20"],
    ["#051643","#63daff","#264dab","#102454","#020723"]
  ];
  function water(w,h,seed,zone=0){
    const c=canvas(w,h),g=c.getContext("2d"),rand=Mission.random(seed+97);
    const p=palettes[zone],sx=w*.64;
    g.fillStyle=grad(g,0,0,0,h,p[0],p[2],p[3],p[4]);g.fillRect(0,0,w,h);
    g.fillStyle=rad(g,sx,0,h*.97,"#f0ffff",p[1],p[2]+"60",p[3]+"00");g.fillRect(0,0,w,h);
    // A rift overhead. Long, broken bands of ice and caustic streaks.
    for(let i=0;i<1700;i++){
      const x=rand()*w,y=rand()**2*h*.134,r=h*(.003+.14*rand()**4)*(1-y/(h*.18));
      const t=Math.abs(x-sx)/w;
      g.globalAlpha=(1-y/(h*.134))*(.04+.57*rand());
      oval(g,x,y,r,r*.07,(rand()<.45+t*.5?p[0]:rand()<.54?"#e2ffff":p[1]),(rand()-.5)*.18);
    }
    g.globalAlpha=1;
    for(let i=0;i<110;i++){
      const u=rand()*w,r=(.004+rand()**3*.09)*w;
      const end=h*(.25+.8*rand()),skew=(u-w*.79)*.56-.15*w;
      g.fillStyle=grad(g,0,0,0,end,i%3?"#ebffff11":p[1]+"2a","#7dffff00");
      g.beginPath();g.moveTo(u,0);g.lineTo(u+r,0);g.lineTo(u+skew+r*1.75,end);g.lineTo(u+skew,end);g.fill();
    }
    for(let i=0;i<8000;i++){
      g.globalAlpha=rand()*.36;
      const r=.18+rand()**9*h*.002;
      oval(g,rand()*w,rand()*h,r,r,i%4?p[1]:"#fff");
    }
    g.globalAlpha=1;
    for(let j=0;j<3;j++){
      const base=h*(.79+j*.092);
      for(let i=0;i<32;i++){
        const x=rand()*w,r=(.02+rand()*.15)*w,y=base-(.035+rand()**1.5*.26)*h;
        g.fillStyle=grad(g,0,y,0,h,p[3]+["69","bf","f2"][j],p[4]);
        g.beginPath();g.moveTo(x-r,h);
        for(let k=0;k<18;k++){
          const f=k/17-.5;
          g.lineTo(x+f*r*1.6+rand()*3,y+h*(.05*rand()+Math.pow(f*2,4)*.24));
        }
        g.lineTo(x+r,h);g.fill();
      }
    }
    return c;
  }
  function fan(g,x,y,l,a,rand,color,n=5){
    const b=a+(rand()-.5)*.35,u=x+l*sin(b),v=y-l*cos(b);
    g.beginPath();g.moveTo(x,y);g.quadraticCurveTo(x+.34*l*sin(a),y-.63*l*cos(a),u,v);
    g.lineWidth=l*(.062+n*.014);g.strokeStyle=color;g.stroke();
    if(n>0){
      fan(g,u,v,l*.78,b-.21-rand()*.4,rand,color,n-1);
      fan(g,u,v,l*.75,b+.16+rand()*.49,rand,color,n-1);
      if(n>1&&rand()<.24)fan(g,u,v,l*.61,b,rand,color,n-1);
    }else{
      oval(g,u,v,l*.22,l*.25,"#ffdacf");
      if(rand()<.08)glow(g,u,v,l*2.9,color);
    }
  }
  function kelp(g,x,y,length,angle,rand,color){
    const phase=rand()*5,q=[x,y];
    for(let i=1;i<=16;i++){
      const k=i/16,u=x+length*(k*angle+.043*(sin(phase+5*k)-sin(phase))),v=y-k*length;
      g.lineWidth=length*.016*(1-k*.8);g.strokeStyle=color;
      g.beginPath();g.moveTo(...q);g.lineTo(u,v);g.stroke();
      g.save();g.translate(u,v);g.rotate(angle+.29*cos(phase+5*k));
      const s=length/320*(1-.6*k);g.scale(i%2?s:-s,s);
      path(g,"M0 0Q-23 -7 -24 -47Q-6 -33 0 0",color);
      g.restore();q[0]=u;q[1]=v;
    }
  }
  function terrace(w,h,seed,zone=0){
    const c=canvas(w,h),g=c.getContext("2d"),rand=Mission.random(seed+237),p=palettes[zone];
    g.lineCap="round";
    for(let j=0;j<3;j++){
      const floor=k=>h*(.87+j*.067+.05*sin(k*14+seed)+.038*cos(k*25)-.09*Math.abs(2*k-1));
      const color=["#084565","#07233f","#030f21"][j];
      for(let i=0;i<52;i++){
        const k=rand(),x=k*w,y=floor(k),factor=.25+Math.abs(k-.5)*1.9;
        if(i%4)kelp(g,x,y+h*.035,h*(.04+.36*rand())*factor,.37*(.5-rand()),rand,
          j===0?p[3]:j===2?"#041b2d":"#065069");
        else if(j>0){
          const color=zone===4?"#51dfa9":i%3?"#ff725e":"#aa72ff";
          fan(g,x,y+h*.019,h*(.014+.044*rand())*factor,rand()-.5,rand,color,4);
        }
      }
      for(let i=-2;i<=60;i++){
        const k=i/58,x=k*w,y=floor(k)+rand()*h*.04,r=w*(.013+rand()*.036);
        g.beginPath();g.moveTo(x-r,h);g.lineTo(x-r*.69,y+r*.28);g.lineTo(x-r*.21,y);g.lineTo(x+r*.49,y+.14*r);g.lineTo(x+r,y+r);g.lineTo(x+r,h);
        g.fillStyle=grad(g,x,y,x,y+r*.75,j===2?"#10344a":"#12627a",color,"#020a1b");g.fill();
        for(let l=0;l<6;l++){
          const xx=x+r*(rand()-.5),yy=y+rand()*.2*r;
          oval(g,xx,yy,r*.054,r*.17,l%2?"#59dcbe":"#099d9c",rand()-.5);
          if(l===1)glow(g,xx,yy,r*.38,"#22d8ff");
        }
      }
    }
    return c;
  }
  function shoal(g,x,y,w,count,t,seed=3){
    const rand=Mission.random(seed);
    for(let i=0;i<count;i++){
      const k=rand(),s=w*(.018+rand()*.046);
      g.save();g.translate(x+w*(k-.5),y+w*((rand()-.5)*.34+.065*sin(k*4+t)));
      g.scale(s*(.86+.12*cos(t*3+i)),s);g.rotate(.15*sin(i+t));
      g.globalAlpha*=.5+.5*rand();
      path(g,"M.53 0Q.23 -.27 -.31 0L-.54 -.17L-.52 .19L-.29 .03Q.2 .29 .53 0","#021632");
      oval(g,.28,-.038,.055,.036,"#b9ffee");
      g.restore();
    }
  }
  function hero(canvas,seed){
    const w=canvas.width,h=canvas.height,g=canvas.getContext("2d"),narrow=w/h<1.62;
    const scale=Math.min(w*(narrow?.93:.49),h*1.19);
    const x=w*(narrow?.55:.735),y=h*.414;
    g.drawImage(water(w,h,seed),0,0);
    shoal(g,x-.1*scale,y+.24*h,scale*.73,47,1);
    shoal(g,x+.24*scale,y-.24*h,scale*.49,24,7);
    Fauna.draw(g,0,x+.32*scale,y+.2*h,scale*.185,2);
    Fauna.draw(g,0,x+.39*scale,y+.04*h,scale*.096,4);
    glow(g,x-.1*scale,y,scale*.44,"#05adc9");
    Fauna.draw(g,5,x,y,scale,.58,-1,-.115);
    Fauna.vessel(g,x-.346*scale,h*.688,scale*.205,-.29,1.5);
    g.drawImage(terrace(w,h,seed),0,0);
    const rand=Mission.random(seed);
    for(let i=0;i<61;i++){
      const u=rand(),r=(.3+rand()**5*3)*h/500;
      const a=x-scale*(.41+u*.23+rand()*.077),b=h*(.724-.24*u+rand()*.071);
      oval(g,a,b,r,r,"#beefffa3");
    }
    if(!narrow){
      g.fillStyle=grad(g,0,0,w*.61,0,"#030c1d","#040f21ef","#05132cbc","#05293b00");g.fillRect(0,0,w,h);
    }
  }
  function miniature(c,i,seed){
    const w=c.width,h=c.height,g=c.getContext("2d"),rand=Mission.random(seed);
    g.drawImage(water(w,h,seed,[1,0,4,3][i]),0,0);
    if(!i){
      g.save();g.translate(w*.64,h*.5);g.scale(1,.73);
      for(let n=0;n<5;n++){
        g.beginPath();g.arc(0,0,24+n*29,0,PI*2);g.strokeStyle="#a9ffffbe";g.lineWidth=1.7;g.stroke();
      }
      path(g,"M0 0L88 -118A148 148 0 0 1 145 -28Z",grad(g,93,-83,144,-23,"#83ffe700","#79ffdcda"));
      for(let k=0;k<5;k++){
        const x=rand()*210-110,y=rand()*200-102;
        glow(g,x,y,22,"#ff8451");oval(g,x,y,5,5,"#ffe6c5");
      }
      g.restore();
    }else if(i===1)Fauna.vessel(g,239,99,201,-.21,0);
    else if(i===2){
      for(let k=0;k<6;k++)fan(g,115+k*34,199,30+rand()*21,(k-2)*.18,rand,["#d35497","#ef7645","#ffb56e"][k%3]);
    }else{
      path(g,"M80 60Q130 31 220 68Q282 27 361 53V168Q280 136 220 179 Q140 142 80 171Z",grad(g,80,0,350,0,"#facf97","#ffefdf","#c19d77","#fff9ee","#ffe3bd"),"#ffe9c6",3);
      Fauna.draw(g,0,236,75,180,.1);
    }
  }
  return {canvas,water,terrace,fan,kelp,shoal,hero,miniature,palettes};
})();
