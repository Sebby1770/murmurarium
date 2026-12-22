// Deterministic, CPU-rendered planet plates. The height field, clouds and
// coastline use different octaves of the same continuous noise field.
const Cosmos=(()=>{
  const tau=Math.PI*2;
  const clamp=x=>Math.max(0,Math.min(1,x));
  function field(rand) {
    const a=Float32Array.from({length:512*512},rand);
    return (x,y)=>{
      const i=Math.floor(x),j=Math.floor(y);
      const m=(i&511)+((j&511)<<9);
      let fx=x-i,fy=y-j;
      fx*=fx*(3-2*fx);fy*=fy*(3-2*fy);
      return ((1-fx)*a[m]+fx*a[(m+1)&262143])*(1-fy)+
        ((1-fx)*a[(m+512)&262143]+fx*a[(m+513)&262143])*fy;
    };
  }
  function haze(ctx,x,y,r,stops) {
    const g=ctx.createRadialGradient(x,y,0,x,y,r);
    for(const [stop,tint] of stops) g.addColorStop(stop,tint);
    ctx.fillStyle=g;ctx.fillRect(x-r,y-r,r*2,r*2);
  }
  function dot(ctx,x,y,r,c) {
    ctx.beginPath();ctx.arc(x,y,r,0,tau);ctx.fillStyle=c;ctx.fill();
  }
  function sky(ctx,w,h,rand,n) {
    const dust=document.createElement("canvas");
    dust.width=700;dust.height=330;
    const c=dust.getContext("2d"),d=c.createImageData(700,330);
    for(let i=0;i<d.data.length;i+=4){
      const x=i/4%700,y=Math.floor(i/2800);
      let value=0,scale=.008;
      for(let a=1;a>.025;a*=.57){
        value+=(n(x*scale,y*scale)-.49)*a;
        scale*=2.1;
      }
      const veil=Math.exp(-((y+.32*x-327+value*161)**2)/8800);
      const f=(.72+value)*veil*(.28+.72*clamp((x-175)/260));
      const warm=clamp(.7+value-(x-285)*.006);
      d.data[i]=6+f*(30+warm*54);
      d.data[i+1]=10+f*(44+warm*12);
      d.data[i+2]=19+f*(69-warm*24);
      d.data[i+3]=255;
    }
    c.putImageData(d,0,0);ctx.drawImage(dust,0,0,w,h);
    for(let i=0;i<w*h/295;i++) {
      const x=rand()*w,y=rand()*h,light=rand()**6;
      ctx.globalAlpha=(.2+.76*rand())*(.45+.55*clamp(x/w*1.65));
      dot(ctx,x,y,.35+light*1.18,i%7===0?"#ffdaaf":"#e0eeff");
      if(light>.967)haze(ctx,x,y,9,[[0,"#fff"],[.2,"#9ad1ff80"],[1,"#609dff00"]]);
    }
    ctx.globalAlpha=1;
  }
  function sphere(ctx,x0,y0,r,n,seed,moon=false) {
    const b=Math.ceil(r+3),d=ctx.createImageData(2*b,2*b),p=d.data;
    const themes=[[141,207,213],[132,172,245],[156,205,182],[220,151,116],[181,150,231]];
    const tone=themes[seed%themes.length];
    for(let j=-b;j<b;j++)for(let i=-b;i<b;i++) {
      const x=i/r,y=j/r,q=x*x+y*y;
      if (q>=1)continue;
      const z=Math.sqrt(1-q);
      const l=-x*.76-y*.46+z*.357;
      const a=Math.atan2(x,z)*4.2+18+seed%13;
      const v=Math.asin(y)*4.2+3;
      const warp=1.8*n(a*.7,v*.8)+.35*n(a*3,v*2);
      const u=a+warp,t=v+.81*n(a,v)+.19*n(v*3,a*2);
      const ridge=1-Math.abs(n(u*1.4,t*1.4)*2-1);
      const grain=n(u*127,t*174)-.5;
      const e=.49*n(u*.65,t*.65)+.21*n(u*2,t*2)+.13*n(u*5,t*5)+.09*n(u*12,t*12)
        +.06*n(u*28,t*28)+.045*n(u*72,t*72)+.026*grain+.048*ridge;
      const land=clamp((e-.516)*83), mountain=clamp((e-.54)*6.6);
      const rough=(n(u*68,t*31)-n(u*68-.134,t*31-.119))*3+.3*grain;
      const light=.036+.964*Math.sqrt(clamp(l*1.16+.034));
      const c=v*2.4+1.6*n(a*.7,v*.92)+.45*n(u*2.6,v*3.1)+.12*n(a*6,v*11);
      const cloud=moon ? 0 : clamp((n(u*.61,c)*.44+n(a*2.15,c*2)*.22+n(u*4,c*4)*.15+n(u*10,c*10)*.095+n(u*26,c*22)*.07-.54+.052*grain)*3.7);
      const spec=Math.pow(clamp(-x*.455-y*.275+z*.846),44)*(1-land);
      const shelf=clamp(1-Math.abs(e-.52)*22)*.44;
      const haze=(1-z)**4;
      const limb=clamp(l*.79+.35);
      const hot=clamp((-x*.8-y*.6-.66)*3);
      const ice=clamp((Math.abs(y)+e*.32-.95)*9);
      const city=land*clamp(1-Math.abs(e-.54)*11)*clamp((-l-.04)*4)*clamp((n(u*93,t*86)+.34*n(u*23,t*40)-1.175)*14);
      const color=moon?(.7*e+.23*grain+.22):(.57+rough*.6+mountain*.56);
      const k=4*((j+b)*2*b+i+b);
      for(let channel=0;channel<3;channel++){
        const ground=color*[217,166,117][channel];
        const water=tone[channel]*(.19+.13*e+shelf)+[ -27, -8,12 ][channel];
        const base=moon?215*color:(ground*land+water*(1-land));
        const cover=clamp(ice+cloud*.95);
        let result=(base*(1-cover)+cover*245+spec*[210,156,95][channel])*light;
        if(!moon) result+=city*[151,87,18][channel]+(1-z)*[7,24,51][channel]*limb;
        const glow=moon?0:haze*(.055+limb)*([100,190,249][channel]+hot*[230,65,-52][channel]);
        p[k+channel]=result+glow+[3,6,12][channel];
      }
      p[k+3]=clamp((1-q)*r*.5)*255;
    }
    const disk=document.createElement("canvas");disk.width=disk.height=b*2;
    disk.getContext("2d").putImageData(d,0,0);
    ctx.drawImage(disk,x0-b,y0-b);
  }
  function scene(canvas,seed) {
    const ctx=canvas.getContext("2d"),w=canvas.width,h=canvas.height;
    const rand=Mission.random(seed),n=field(rand);
    sky(ctx,w,h,rand,n);
    const narrow=w/h<1.4;
    const x=w*(narrow?.51:.7), y=h*(narrow?.43:.493);
    const r=Math.min(w*(narrow?.317:.236),h*(narrow?.34:.414));
    haze(ctx,x,y,r*1.55,[[0,"#6eb2f3"],[.61,"#70b9fc72"],[.665,"#659ce82f"],[1,"#17338100"]]);
    const orbit=(scale,angle,front)=>{
      ctx.beginPath();
      ctx.ellipse(x,y,r*scale,r*scale*.297,angle,front?0:Math.PI,front?Math.PI:tau);
      ctx.lineWidth=w/1750;
      ctx.strokeStyle=front?"#dfe8ff56":"#dfe8ff39";
      ctx.stroke();
    };
    orbit(1.75,-.29,false);orbit(2.17,-.29,false);
    const sx=x-r*.82,sy=y-r*.591;
    haze(ctx,sx,sy,r*1.23,[[0,"#ffffe1"],[.10,"#ffd7a2ee"],[.32,"#ffab6565"],[1,"#ff712900"]]);
    sphere(ctx,x,y,r,n,seed);
    ctx.globalCompositeOperation="screen";
    haze(ctx,sx,sy,r*.61,[[0,"#fffffb"],[.058,"#fff7da"],[.25,"#ffbd7255"],[1,"#fd844600"]]);
    ctx.save();ctx.translate(sx,sy);ctx.scale(1,.009);
    haze(ctx,0,0,r*.87,[[0,"#fff8d9"],[1,"#ff8a2f00"]]);ctx.restore();
    ctx.globalCompositeOperation="source-over";
    orbit(1.75,-.29,true);orbit(2.17,-.29,true);
    const mx=x+1.28*r,my=y-.78*r;
    haze(ctx,mx,my,r*.26,[[0,"#6194c370"],[1,"#6b93c100"]]);
    sphere(ctx,mx,my,r*.143,n,seed+8,true);
    for(const [angle,scale] of [[.46,1.75],[2.26,2.17],[3.49,1.75]]) {
      const ox=r*Math.cos(angle)*scale,oy=r*Math.sin(angle)*scale*.297;
      const px=x+ox*.958+oy*.286,py=y-ox*.286+oy*.958;
      dot(ctx,px,py,3,"#ffdeab");haze(ctx,px,py,12,[[0,"#ffbd70bb"],[1,"#ff953400"]]);
    }
  }
  function miniature(canvas,index,seed){
    const g=canvas.getContext("2d"),w=canvas.width,h=canvas.height;
    const rand=Mission.random(seed+index), n=field(rand);
    const x=w*.72,y=h*.45;
    g.clearRect(0,0,w,h);
    if(index===0) {
      haze(g,x,y,w*.56,[[0,"#fff0b3"],[.26,"#ff9445bd"],[.47,"#f4693139"],[1,"#c7360700"]]);
      dot(g,x,y,h*.332,"#ffaf58");
      for(let i=0;i<17000;i++){
        const a=rand()*tau,b=Math.sqrt(rand())*h*.34;
        dot(g,x+Math.cos(a)*b,y+Math.sin(a)*b,rand()*3,rand()>.48?"#fff5a335":"#ff531228");
      }
      dot(g,x-17,y-4,h*.294,"#090f1a");
      haze(g,x+h*.25,y+h*.15,h*.33,[[0,"#fffde8"],[.12,"#ffe9af"],[1,"#ff742100"]]);
      g.strokeStyle="#ffe8cb9c";g.beginPath();g.ellipse(x,y,w*.39,h*.245,-.33,0,Math.PI);g.stroke();
    } else if (index===1) {
      for(let a=0;a<w;a+=2) {
        const peak=Math.exp(-(((a-x)/(w*.22))**2));
        const freq=peak*(.13+Math.abs(Math.sin(a*.033))*.22)*(.23+rand());
        g.fillStyle="rgba(109,186,255,"+(.12+rand()*.6)+")";g.fillRect(a,y-freq*h,1.3,2*freq*h);
      }
      for(let k=0;k<17;k++){
        g.strokeStyle="rgba(91,197,255,"+(.32+k*.028)+")";g.lineWidth=1.3;
        g.beginPath();
        for(let a=0;a<w;a++) {
          const fall=Math.exp(-(((a-x)/109)**2));
          g.lineTo(a,y+fall*57*Math.sin(a*.042+k*.118)*Math.cos(.013*a));
        }g.stroke();
      }
      haze(g,x,y,w*.5,[[0,"#71caff63"],[1,"#277cff00"]]);
    } else if(index===2){
      haze(g,x,y,w*.57,[[0,"#ffc6ba"],[.34,"#806fa4ad"],[1,"#501f6900"]]);
      dot(g,x+24,y-24,31,"#ffdec9");
      for(let j=0;j<5;j++){
        g.beginPath();g.moveTo(0,h);
        for(let i=0;i<w;i++)g.lineTo(i,h*(.71+j*.114)-n(i*.009,j*10)*78-n(i*.038,j*20)*20-rand()*6);
        g.lineTo(w,h);g.fillStyle=["#a986ae","#886b9e","#574476","#342d50","#191b32"][j];g.fill();
      }
    } else {
      haze(g,x,y,w*.48,[[0,"#96efdc54"],[1,"#05695700"]]);
      for(let i=2;i>=0;i--){
        g.save();g.translate(x,y+6);g.rotate(.17+i*.18);g.translate(i*15,-i*5);
        g.fillStyle="#10292e";g.strokeStyle="#97dbc8";g.lineWidth=1.6;g.fillRect(-64,-72,128,148);g.strokeRect(-64,-72,128,148);
        dot(g,0,-19,32,"#92d5c1");g.beginPath();g.ellipse(0,-19,57,11,-.58,0,tau);g.stroke();
        for(let k=0;k<3;k++)g.fillRect(-43,33+k*8,87-k*9,2);
        g.restore();
      }
    }
  }
  return {scene,miniature,sky,field,haze,sphere};
})();
