// Plates for the vessel and the six native species. Draw the same animal
// in motion in the sea, on the sonar cards and on a transparent field plate.
const Fauna=(()=>{
  const pi=Math.PI,tau=2*pi,{sin,cos}=Math;
  const species=[
    ["Crown jelly","Prism shallows","#ff97b8","The bells pulse in pairs. Watch the fine threads inside the dome turn on a moment before the tentacles move."],
    ["Lanternfish","Lantern pass","#ffb961","A single light hangs ahead of its mouth. Smaller lights along the flank flash in sequence, like boats following a channel."],
    ["Glass squid","Glass forest","#d1acff","Its mantle is almost transparent. The copper fins steer while a jet under the eyes sends it darting backwards."],
    ["Tide nautilus","Whorl gardens","#ff936b","Each pale chamber traps a little gas. The animal can hover for hours above a warm vent without beating its fins."],
    ["Leaf dragon","Emerald gate","#8fffb9","What look like leaves are fins. It can disappear in the kelp simply by letting the current move it."],
    ["Choir ray","The listening vault","#6dfaff","Five light organs run along the edge of each wing. Together they repeat the pattern that led your crew beneath the ice."]
  ];
  function fill(g,color){g.fillStyle=color;g.fill();}
  function line(g,color,w=1){g.strokeStyle=color;g.lineWidth=w;g.stroke();}
  function oval(g,x,y,w,h,color,a=0){
    g.beginPath();g.ellipse(x,y,w,h,a,0,tau);fill(g,color);
  }
  function path(g,d,color,edge,w=1){
    const p=new Path2D(d);
    if(color){g.fillStyle=color;g.fill(p);}
    if(edge){g.strokeStyle=edge;g.lineWidth=w;g.stroke(p);}
    return p;
  }
  function gradient(o,colors){colors.forEach((c,i)=>o.addColorStop(i/(colors.length-1),c));return o;}
  const grad=(g,x,y,u,v,...colors)=>gradient(g.createLinearGradient(x,y,u,v),colors);
  const rad=(g,x,y,r,...colors)=>gradient(g.createRadialGradient(x,y,0,x,y,r),colors);
  function glow(g,x,y,r,color){
    oval(g,x,y,r,r,rad(g,x,y,r,color+"a8",color+"24",color+"00"));
  }
  function jewel(g,x,y,size,color){
    glow(g,x,y,size*4.5,color);
    oval(g,x,y,size,size,"#faffff");
  }
  function eye(g,x,y,r,col="#65ffff"){
    oval(g,x,y,r*1.26,r*1.3,"#051729");
    oval(g,x,y,r,r,rad(g,x-1,y-2,r,"#fff",col,"#046482"));
    oval(g,x+r*.2,y,r*.54,r*.8,"#030f23");
    oval(g,x+r*.04,y-r*.48,r*.25,r*.26,"#fff");
  }
  function tendril(g,x,y,dx,dy,phase,bend,size,c1,c2){
    const len=Math.hypot(dx,dy),nx=dy/len,ny=-dx/len;
    let a=x,b=y;
    for(let i=1;i<=24;i++){
      const k=i/24,q=bend*(sin(k*6+phase)-sin(phase))*(.32+.68*k);
      const u=x+dx*k+nx*q,v=y+dy*k+ny*q;
      g.beginPath();g.moveTo(a,b);g.lineTo(u,v);line(g,i<14?c1:c2,Math.max(.38,size*(1-.9*k)));a=u;b=v;
    }
    return [a,b];
  }
  function jelly(g,t){
    const f=1+.058*sin(2*t);
    g.scale(.9,.9);
    for(let i=0;i<25;i++){
      const x=cos(i*2.2)*55;
      tendril(g,x,-15,x*.25-29,70+54*(.5+.5*cos(i*1.44)),i*.62-t*1.42,9+i%12,i%4?1.1:4,
        i%3?"#ff81acac":"#ffddbccc",i%2?"#ff85d076":"#67fdfca0");
    }
    for(let j=0;j<5;j++)for(let i=0;i<29;i++){
      const p=i/29,a=(j-2)*12-23*p+sin(p*9-t+j)*11;
      oval(g,a,-27+i*3.6,6-p*5,4-p*2,i%3?"#ffa4c386":"#ffedef88",i*.7+t);
    }
    g.scale(f,2-f);
    const cap="M-79 -8C-68 -120 65 -118 79 -8 Q75 3 68 -3 Q57 5 49 -1 Q37 8 27 1 Q16 11 5 3 Q-6 11 -14 3 Q-24 9 -36 1 Q-46 8 -57 -2 Q-71 4 -79 -8Z";
    path(g,cap,rad(g,-18,-77,105,"#fffdeb","#ffbec9c0","#d73b80a0","#953f8fa8","#ff8fce"),"#ffebed",1.4);
    for(let i=-7;i<=7;i++){
      const k=i/7;
      g.beginPath();g.moveTo(0,-89);g.bezierCurveTo(60*k,-79,75*k,-53,76*k,-5-k*k*4);
      line(g,"#ffd6ed82",.86);
      jewel(g,k*73,-11-k*k*3,1.6,"#ffb18e");
    }
    for(let i=0;i<4;i++)oval(g,20*cos(i*1.58),-43+11*sin(i*1.58),17,10,"#fff4e5a8",i*1.58);
    oval(g,-15,-74,24,5,"#fff9eaa0",-.26);
    path(g,"M-74 -16 Q0 -41 74 -16",null,"#ffbdf5",1.3);
  }
  function lantern(g,t){
    const metal=grad(g,-25,-47,-24,42,"#ffa276","#984968","#321f49","#051930","#ff793b");
    g.scale(1.12,1.12);
    g.save();g.translate(-53,1);g.scale(.9+.18*cos(t*3),1);
    path(g,"M12 -4Q-4 -35 -62 -43Q-49 -12 -37 0Q-59 22 -62 45Q-21 41 14 5Z",metal,"#ffad60");
    for(let i=-5;i<=5;i++)path(g,"M6 0Q-22 "+i*3+" -55 "+i*7,null,"#ff974580",.7);
    g.restore();
    path(g,"M-42 -15Q-23 -46 -5 -60L-5 -46L11 -52L12 -45L36 -50L26 -23Z",metal,"#fb8952");
    path(g,"M-74 0Q13 -83 79 -14L60 3L83 10Q31 77 -74 0Z",metal,"#fdba78",1.2);
    path(g,"M71 -17Q25 -47 25 -1Q23 38 67 26 Q41 35 36 14",null,"#ffa762",1.6);
    for(let i=0;i<6;i++)path(g,"M69 -5l"+(-5*i)+" 3l5 8",null,"#eeeada",1);
    path(g,"M24 1Q-3 -7 -38 28 Q8 34 24 1",grad(g,0,0,-14,35,"#4c2550","#f57645"),"#ffae61");
    for(let i=0;i<12;i++)jewel(g,-55+i*8,-6-sin(i/12*pi)*10,1.2+.55*sin(i-t*5),"#ff9445");
    path(g,"M41 -32C56 -77 111 -67 103 -28",null,"#ffb073",2.1);
    jewel(g,103,-28,6+sin(t*3),"#ff8530");eye(g,52,-11,10,"#ffc265");
  }
  function squid(g,t){
    g.rotate(-.24);
    for(let i=0;i<12;i++){
      const p=i/11-.5,end=tendril(g,26,36*p,-126+12*cos(i*2),p*115+12,t*2+i*.37,-15,i%2?4:2.1,"#ae8fff","#f68edbcc");
      if(i%3===0)jewel(g,...end,1.5,"#a975ff");
    }
    const silk=grad(g,0,-38,0,38,"#9987ff","#7253beab","#ea9cef99","#f1add4");
    for(const side of [-1,1]){
      g.save();g.scale(1,side*(1+.13*sin(t*3)));
      path(g,"M5 -7 Q45 -88 126 -2 L49 8Z",silk,"#c6beff",1.2);
      for(let i=0;i<12;i++)path(g,"M79 -3L"+(23+6*i)+" "+(-23-14*sin(i*.264)),null,"#fad9ff8f",.9);
      g.restore();
    }
    path(g,"M8 -15Q38 -36 129 0 Q41 39 8 16Z",silk,"#f0dbff");
    path(g,"M48 -9L112 0L43 10Z","#f9c2efac");eye(g,24,1,12,"#cba0ff");
    for(let j=0;j<8;j++)jewel(g,41+j*9,-14+j*.92,1.9,"#a8ceff");
  }
  function nautilus(g,t){
    for(let j=0;j<16;j++)tendril(g,46,30,j%3?55:80,26*sin(j*.36)+j*1.7-19,t*1.76+j*.24,9,3,"#f97642","#fbb488");
    g.save();g.translate(-17,-5);g.rotate(sin(t)*.09);
    oval(g,0,0,80,77,rad(g,-28,-40,114,"#fffdeb","#ffdea4","#df7041","#411e39"));
    for(let i=0;i<22;i++){
      g.save();g.rotate(i*tau/22);
      path(g,"M75 -20Q76 -12 79 -8 Q53 0 28 42 Q32 9 75 -20","#a83628be");
      g.restore();
    }
    for(let n=0;n<2;n++){
      g.beginPath();
      for(let i=0;i<155;i++){
        const a=i/12,r=4*Math.exp(i*.018)+n*2;
        g.lineTo(cos(a)*r,sin(a)*r*.97);
      }
      line(g,n?"#fff2c9":"#922f2d",n?1.8:4.5);
    }
    g.restore();
    path(g,"M6 7 Q69 -22 83 26 Q61 59 11 47",grad(g,0,0,0,51,"#ffb885","#a63e35","#47203c"),"#ff955d");
    eye(g,58,24,10,"#fdbe63");
    for(let j=0;j<8;j++)jewel(g,14+j*7,40+sin(j*.53)*5,1.4,"#ff8b49");
  }
  function dragon(g,t){
    const pos=k=>[109-238*k,36*sin(k*6.8-t*1.35)-19*cos(k*6.8)];
    for(let i=54;i>0;i--){
      const k=i/54,[x,y]=pos(k),r=3+13*(1-k);
      g.save();g.translate(x,y);g.rotate(-.24+.54*cos(k*7-t));
      if(i%4===0){
        for(const side of [-1,1]){
          g.save();g.scale(1,side);
          path(g,"M0 3 Q-26 17 -24 42Q-33 50 -40 48 Q-26 13 0 3",grad(g,0,0,-30,48,"#1c8598","#64f29d","#effa83"),"#b6fff3");
          g.restore();
        }
      }
      oval(g,0,0,r*.87,r*1.35,grad(g,0,-r,0,r,"#d4ff74","#117679","#133754","#59eead"));
      if(i%3===0)jewel(g,0,-r*.49,1.6,"#8affa2");
      g.restore();
    }
    const [x,y]=pos(.025);
    g.translate(x,y);
    path(g,"M-14 -18 Q14 -16 18 0L42 3L42 11L10 10Q-10 24 -21 11",grad(g,0,-21,0,17,"#ceff9a","#129b87","#174967"),"#83ffc5");
    eye(g,4,-4,7,"#63ffc0");
    tendril(g,9,-8,-11,-37,t*1.7,8,2,"#e9ff88","#fffbb5");
  }
  // The two wings have separate articulated bends. The leading edge stays
  // attached to the shoulder, the flexible trailing edge lags by a beat.
  function ray(g,t){
    const beat=sin(t*1.34),tip=sin(t*1.34-.66);
    for(let j=0;j<4;j++){
      const [x,y]=tendril(g,-23,j*1.7,-113-j*6,j*8-13,1.2-t*.9+j*.37,9,3.4-j*.6,"#1cb6d2","#91fcffad");
      jewel(g,x,y,1.25,"#4ef6ff");
    }
    function wing(back){
      g.save();
      g.translate(back?25:47,back?-8:5);
      g.scale(back?.86:1,back?-.87:1);
      const h=91+tip*20,q=60+beat*19;
      const shape="M47 3C22 14 -16 "+q+" -103 "+h+" C-82 "+(h-23)+" -125 "+(q-6)+" -44 0Z";
      const body=path(g,shape,grad(g,34,0,-35,h,"#09408a","#053667","#116ca0","#2fdddf"),"#82feff",1.4);
      g.save();g.clip(body);
      for(let i=0;i<26;i++){
        const u=i/26;
        g.beginPath();g.moveTo(-44+88*u,-6);
        g.bezierCurveTo(-15,26,-71+90*u,40,-123+95*u,h+7);
        line(g,i%4?"#c3faff36":"#4bbaff85",i%4?.54:1.25);
      }
      for(let j=0;j<7;j++){
        for(let i=0;i<23;i++){
          const u=i/22,v=j/7;
          const x=36-u*131-v*57,y=7+u*q*.8+u*u*(h-q*.8)-v*36;
          oval(g,x,y,1.74-.75*u,1.07-.44*u,(i+j)%3?"#8dfdffcc":"#f7ffc6",-.58);
        }
      }
      g.restore();
      for(let k=0;k<5;k++){
        const u=(k+1)/7;
        jewel(g,32-146*u+25*u*(1-u),5+u*q*.63+u*u*(h-q*.63),1.48+.49*cos(k+t*2),"#fdbd64");
      }
      g.restore();
    }
    wing(true);
    path(g,"M-91 -3C-42 -10 -32 -41 30 -37Q69 -37 98 -20Q112 -13 125 -22 Q122 -4 103 1Q117 16 129 13Q122 33 82 23 Q25 60 -45 10L-91 0Z",
      grad(g,15,-33,14,42,"#75fff6","#168fae","#0e407e","#071841","#45acbf","#d1fcdd"),"#8ceef6",1.3);
    path(g,"M-83 -2C-30 -5 16 -31 87 -17Q65 4 46 5C-10 24 -30 -1 -83 -2",grad(g,0,-15,0,7,"#063b71","#007a9f","#54b9c6"));
    path(g,"M-64 -2Q55 -15 80 -30 L50 -13Q2 4 -64 -2","#47e1dd68");
    for(let i=0;i<25;i++){
      const x=-48+i*5;
      for(let j=0;j<4;j++){
        const y=-sin(i*.104)*(4+j*6)+cos(i*.54+j*4)*2;
        oval(g,x+j*2,y,1.34+.5*sin(j+i),.7,"#94fff4",-.12);
      }
    }
    for(let i=0;i<6;i++){
      const x=42+i*5;
      path(g,"M"+x+" 2q-6 7 0 13q-1 -7 0 -13","#ffdf8e");
    }
    wing(false);
    path(g,"M74 13Q91 26 120 18Q105 16 102 8Q100 4 93 6Q99 16 74 13","#afeee3");
    path(g,"M95 -5Q115 -1 123 -18 Q110 -14 95 -14","#083c69","#6caad1",.5);
    eye(g,87,-7,5.1,"#ffc245");
    jewel(g,87,-8,1.1,"#ffe9a8");
    for(let i=0;i<9;i++)jewel(g,70-i*6,-8+sin(i*.65)*2,1.1,"#6bf3ff");
    path(g,"M-27 -25Q-15 -36 17 -48Q16 -35 37 -29",grad(g,0,-52,0,-29,"#89fff4","#096793"));
  }
  const artists=[jelly,lantern,squid,nautilus,dragon,ray];
  function draw(g,id,x,y,size,t,dir=1,angle=0){
    g.save();g.lineCap="round";g.lineJoin="round";g.translate(x,y);g.rotate(angle);
    g.scale(dir*size/300,size/300);artists[id](g,t);g.restore();
  }
  function plate(id){
    const c=document.createElement("canvas");c.width=380;c.height=290;
    draw(c.getContext("2d"),id,190,140,345,.1);
    return c.toDataURL("image/png");
  }
  function vessel(g,x,y,w,angle,t,dir=1,paint=0){
    const mid=["#fb6a12","#ee2d78","#1771ed","#694de8"][paint],hi=["#ffde50","#ffa7bf","#91faff","#70ffbc"][paint];
    g.save();g.translate(x,y);g.rotate(angle);g.scale(w*dir/200,w/200);g.lineCap="round";g.lineJoin="round";
    const metal=grad(g,0,-8,0,15,"#abdeeb","#37506b","#04162b","#123849");
    const enamel=grad(g,-9,-43,-8,32,"#fff8be",hi,mid,"#7e3126");
    // Narrow light shaft through suspended particles.
    const beam=grad(g,71,0,490,0,"#f7ffddab","#a9ffe433","#87fff400");
    path(g,"M69 18L490 -54V172L69 26Z",beam);
    for(let j=-1;j<2;j+=2){
      path(g,"M-49 15 Q-52 55 -20 55L57 55 Q71 53 73 46",null,"#041423",7);
      path(g,"M-49 16Q-52 54 -20 54L57 54 Q71 52 73 45",null,"#87bfd2",2);
      g.translate(-5,-3);
    }
    path(g,"M-29 -25V-49H5V-16Z",metal,"#36506a");
    path(g,"M-24 -50V-74 M-19 -58 H-7",null,"#7297ac",3);
    jewel(g,-24,-73,3.2+1.25*cos(t*6),"#ff5031");
    path(g,"M-69 -22L-88 -37H-97L-91 27H-63Z",enamel,"#162235",3);
    oval(g,-85,0,12,27,"#062036");oval(g,-85,0,7,24,"#4decff");
    if(paint===3){
      for(let i=0;i<5;i++){
        tendril(g,-86,4*i-10,-102-i*19,0,.56*i-t*3,7,3,i%2?"#d3a4ff":"#65ffe4","#99eeef6b");
      }
    }
    glow(g,-88,0,41,"#2cf4ff");
    path(g,"M-74 -17Q-64 -46 23 -46Q92 -45 93 2Q89 45 5 41Q-68 42 -74 14Z",enamel,"#112944",3);
    path(g,"M-70 10Q12 19 42 1L47 24 Q21 45 -64 24Z","#193f52");
    oval(g,44,-4,48,44,"#071429");oval(g,44,-5,44,41,"#7098a7");
    oval(g,47,-6,41,39,rad(g,67,-30,62,"#f4ffff","#6cdbe8","#114477","#042443","#02121e"));
    oval(g,66,-30,13,5,"#eeffffff",.56);
    path(g,"M50 -43Q14 -17 41 31",null,"#11344c",4);
    path(g,"M46 -43Q10 -17 37 30",null,"#9addff",1.1);
    for(let i=0;i<8;i++)oval(g,42+46*cos(i*pi/4),-5+43*sin(i*pi/4),1.5,1.5,"#bbe5f9");
    for(let i=0;i<3;i++)path(g,"M"+(-51+i*8)+" -20l-4 13",null,"#432930",4);
    g.save();g.translate(-24,26);g.scale(dir,1);
    g.fillStyle="#fff6d7";g.font="bold 12px monospace";g.textAlign="center";g.fillText("07",0,0);g.restore();
    path(g,"M-76 3H-40Q-26 9 -41 16H-76Z",metal,"#112c46");
    oval(g,-76,9,4,7,"#9dffff");
    path(g,"M36 22L72 17L82 33L33 38Z",metal,"#12334a",2);
    jewel(g,80,24,5.6,"#fbffb6");
    g.restore();
  }
  return {draw,plate,vessel,species,glow,grad,oval,rad,path};
})();
