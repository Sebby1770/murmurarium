// Precompute the distant, seeded scenery. The vehicle and rocks are meshes
// projected with the pilot's live heading and bank.
const Orbital=(()=>{
  const tau=2*Math.PI,clamp=x=>Math.max(0,Math.min(1,x)),glow=Cosmos.haze;
  function surface(w,h){
    const c=document.createElement("canvas");c.width=w;c.height=h;return c;
  }
  function poly(g,pts,fill,edge){
    g.beginPath();for(const p of pts)g.lineTo(p[0],p[1]);g.closePath();
    g.fillStyle=fill;g.fill();
    if(edge){g.strokeStyle=edge;g.stroke();}
  }
  // Stamp craters into a fractal height field, compressing each crater in
  // the radial direction as it approaches the silhouette. Shade its slope.
  function relief(seed){
    const rand=Mission.random(seed),noise=Cosmos.field(rand),size=736,R=size/2;
    const field=new Float32Array(size*size);
    const moon=surface(size,size),g=moon.getContext("2d"),image=g.createImageData(size,size);
    for(let k=0;k<field.length;k++){
      const x=k%size,y=Math.floor(k/size);
      let sum=0;
      for(let a=1,f=.007;a>.02;a*=.56,f*=2.15)sum+=a*(noise(x*f,y*f)-.5);
      field[k]=sum*10+rand()*.32;
    }
    for(let i=0;i<1480;i++){
      const r=1.6+rand()**6*40,ox=rand()*size,oy=rand()*size;
      const z=Math.sqrt(clamp(1-((ox-R)**2+(oy-R)**2)/R**2));
      if(z<.11)continue;
      const theta=Math.atan2(oy-R,ox-R),cs=Math.cos(theta),sn=Math.sin(theta);
      for(let y=Math.max(0,Math.floor(oy-1.35*r));y<Math.min(size,oy+1.35*r);y++)
        for(let x=Math.max(0,Math.floor(ox-1.35*r));x<Math.min(size,ox+1.35*r);x++){
          const dx=x-ox,dy=y-oy;
          const d=Math.sqrt(((dx*cs+dy*sn)/z)**2+(dx*sn-dy*cs)**2)/r;
          if(d<1.32)field[y*size+x]+=r*(.079*Math.exp(-((d-.95)**2)/.021)-.126*clamp(1-d*d));
        }
    }
    const tone=[[210,218,238],[213,187,166],[214,209,192],[165,205,227],[196,190,211]][seed%5];
    for(let k=size;k<field.length-size;k++){
      const x=(k%size-R)/R,y=(Math.floor(k/size)-R)/R,q=x*x+y*y;
      if(q>1)continue;
      const z=Math.sqrt(1-q),tilt=(field[k+1]-field[k-1])*.34+(field[k+size]-field[k-size])*.18;
      const side=-.81*x-.48*y+.27*z,light=clamp(side+tilt*.6);
      const albedo=.82+.38*(noise(x*3+8,y*3+12)-.35)+field[k]*.034+rand()*.088;
      const power=albedo*(Math.sqrt(light)*clamp(1.07+side*4)+.065);
      const rim=(1-z)**5;
      for(let i=0;i<3;i++)image.data[k*4+i]=power*tone[i]+[0,3,9][i]+(side<0?[21,49,88][i]:[89,101,116][i])*rim;
      image.data[k*4+3]=clamp((1-q)*R*.65)*255;
    }
    g.putImageData(image,0,0);return moon;
  }
  function backdrop(w,h,seed,hero){
    const sky=surface(w,h),g=sky.getContext("2d"),rand=Mission.random(seed),n=Cosmos.field(rand);
    Cosmos.sky(g,w,h,rand,n);
    const compact=w/h<1.4;
    const x=w*(hero?(compact?.65:.754):.73),y=h*(hero?.423:compact?.244:.35);
    const r=Math.min(w*(compact?.271:.177),h*(hero?.373:.27));
    glow(g,x,y,r*1.38,[[0,"#70c7ff96"],[.73,"#6b9cd62b"],[1,"#080f2200"]]);
    g.drawImage(relief(seed),x-r,y-r,r*2,r*2);
    const sx=x-r*.836,sy=y-r*.55;
    g.globalCompositeOperation="screen";
    glow(g,sx,sy,r*.82,[[0,"#fff"],[.05,"#fff9ca"],[.17,"#ffb557aa"],[.5,"#fe893733"],[1,"#ff9a3600"]]);
    g.save();g.translate(sx,sy);g.scale(1,.012);
    glow(g,0,0,r*1.58,[[0,"#fff"],[.26,"#ffdda279"],[1,"#fda75200"]]);g.restore();
    g.globalCompositeOperation="source-over";
    // Compress cloud layers towards the limb of the parent world.
    const pixel=g.getImageData(0,0,w,h);
    for(let j=0;j<h;j++)for(let i=0;i<w;i++){
      const u=i/w,v=j/h;
      const edge=hero?1.24-.32*u-.21*u*u:.58+.18*u+.25*u*u;
      const depth=v-edge;
      if(depth<-.28)continue;
      const rim=Math.exp(-Math.abs(depth)*94),blue=Math.exp(-Math.abs(depth)*18);
      const s=depth>0?Math.sqrt(depth)*22:0;
      const a=u*11+21,d=s+3*n(a*.32,s*.31)+.52*n(a*1.1,s)+.09*n(a*6,s*3);
      const cloud=depth<0?0:clamp(2.4*(.46*n(a,d)+.28*n(a*3,d*3)+.17*n(a*8,d*9)+.09*n(a*24,d*32)-.355));
      const wave=depth<0?0:clamp((cloud*.72+.3*n(a,d*.64))*Math.exp(-depth*4.2));
      const off=4*(i+j*w);
      for(let q=0;q<3;q++){
        const base=depth<0?pixel.data[off+q]:[5,13,31][q]+[167,203,235][q]*wave;
        pixel.data[off+q]=base+[51,122,177][q]*blue+[174,202,250][q]*rim;
      }
    }
    g.putImageData(pixel,0,0);
    return sky;
  }
  function rockMesh(id){
    const rand=Mission.random(id*11273),points=[[0,-1,0]],faces=[];
    for(let row=0;row<3;row++)for(let i=0;i<7;i++){
      const lon=(i+row*.48)*tau/7,lat=(row-1)*.77,r=(.75+.42*rand())*Math.cos(lat);
      points.push([r*Math.cos(lon),Math.sin(lat)+rand()*.19,r*Math.sin(lon)]);
      const j=1+i+7*row,k=1+(i+1)%7+row*7;
      if(row===0)faces.push([0,j,k]);
      if(row===2)faces.push([j,22,k]);else faces.push([j,j+7,k],[k,j+7,k+7]);
    }
    points.push([0,1,0]);return {points,faces};
  }
  const stones=Array.from({length:19},(_,i)=>rockMesh(i+1));
  function rock(g,x,y,r,id,t){
    if(r<3){g.fillStyle="#bcd7f9";g.fillRect(x,y,r,r);return;}
    const mesh=stones[id%stones.length],c=Math.cos(t),s=Math.sin(t),b=Math.cos(t*.74),a=Math.sin(t*.74);
    const p=mesh.points.map(([u,v,w])=>[(u*c+w*s)*b-v*a,(u*c+w*s)*a+v*b,w*c-u*s]);
    g.save();g.translate(x,y);g.scale(r,r);g.lineWidth=.018;
    for(const [i,j,k] of mesh.faces){
      const A=p[i],B=p[j],C=p[k];
      const u=B[0]-A[0],v=B[1]-A[1],w=B[2]-A[2],d=C[0]-A[0],e=C[1]-A[1],f=C[2]-A[2];
      const nz=u*e-d*v;
      if(nz<=0)continue;
      const nx=v*f-w*e,ny=w*d-u*f;
      const l=clamp((-.73*nx-.64*ny+.12*nz)/Math.hypot(nx,ny,nz));
      const color="rgb("+(15+125*l)+","+(21+118*l)+","+(35+103*l)+")";
      poly(g,[A,B,C],color,color);
    }
    g.restore();
  }
  // Generate the fuselage, engine nacelles and canopy between octagonal
  // sections. Perspective projection after yaw and pitch, roll in screen space.
  function courier(g,x,y,scale,yaw,bank,pitch,thrust){
    const ca=Math.cos(yaw),sa=Math.sin(yaw),cp=Math.cos(pitch),sp=Math.sin(pitch);
    const faces=[];
    function project([x,y,z]){
      const a=x*ca+z*sa,b=z*ca-x*sa,h=y*cp-b*sp,d=b*cp+y*sp;
      const k=490/(490+d);
      return [a*k,h*k,d];
    }
    function add(vertices,fill,edge="#1a293cbf"){
      const points=vertices.map(project),depth=points.reduce((s,v)=>s+v[2],0)/points.length;
      faces.push({points,fill,edge,depth});
    }
    const white=["#fcf2db","#b3c4d5","#64758c","#30405a","#1a273e","#4a6076","#c2cedb","#fef7e9"];
    const coal=["#748493","#35425b","#2a3547","#15202e","#10141c","#192739","#41516a","#8999ae"];
    const gold=["#ff8d42","#ed6c27","#b64412","#5a290f","#3d1d0c","#772400","#ff9138","#ffbd79"];
    function loft(dx,ribs){
      let prev;
      for(const [z,y,w,h,palette] of ribs){
        const ring=[[-.57,-1],[.57,-1],[1,-.43],[1,.45],[.53,1],[-.53,1],[-1,.45],[-1,-.43]].map(([a,b])=>[dx+w*a,y+h*b,z]);
        if(prev)for(let i=0;i<8;i++){
          const j=(i+1)%8;add([prev[i],prev[j],ring[j],ring[i]],palette[i]);
        }
        prev=ring;
      }
      add(prev,"#1b2637","#8c9daf");
    }
    for(const s of [-1,1]){
      const side=pts=>pts.map(([x,y,z])=>[x*s,y,z]);
      add(side([[10,0,62],[91,-4,-39],[97,-5,-64],[12,6,-43]]),"#cbd7df");
      add(side([[20,0,31],[83,-4,-45],[75,-4,-47],[19,1,2]]),"#ff7338");
      add(side([[24,2,5],[90,-5,-54],[92,-5,-60],[24,2,-40]]),"#43526a");
      add(side([[12,6,-43],[97,-5,-64],[95,0,-61],[13,14,-44]]),"#182236");
      add(side([[83,-4,-36],[111,-37,-65],[111,-34,-80],[93,-4,-64]]),"#e7ede9");
      add(side([[104,-29,-59],[111,-37,-65],[111,-34,-80],[104,-24,-76]]),"#fd783c");
      loft(s*43,[[11,2,4,4],[-16,3,14,14,white],[-31,3,15,14,gold],[-56,3,16,16,white],[-62,3,16,16,coal],[-71,3,14,14,coal]]);
      add(side([[37,-8,-15],[46,-42,-46],[50,-41,-60],[48,-6,-57]]),"#536785");
      add(side([[43,-33,-37],[46,-42,-46],[50,-41,-60],[48,-34,-59]]),"#fe7a43");
    }
    loft(0,[[127,1,2,3],[72,2,13,9,white],[38,0,20,14,gold],[4,0,25,19,white],[-36,0,27,21,white],[-42,0,27,21,gold],[-62,1,24,17,coal]]);
    const glass=["#83d6ef","#234b66","#173a51","#112336","#1c405c","#152942","#31586f","#5cb0cb"];
    loft(0,[[67,-7,4,3],[33,-14,13,12,glass],[14,-16,14,14,glass],[9,-16,14,14,white],[-12,-19,12,10,glass],[-34,-14,10,7,white]]);
    g.save();g.translate(x,y);g.rotate(bank);g.scale(scale,scale);
    g.lineWidth=.67;g.lineJoin="round";
    for(const face of faces.sort((a,b)=>b.depth-a.depth))poly(g,face.points,face.fill,face.edge);
    for(const side of [-1,0,1]){
      const [tx,ty]=project([43*side,side?3:1,side?-72:-64]);
      const r=side?11:14;
      g.save();g.translate(tx,ty);g.rotate(-yaw*.9);
      g.fillStyle="#030c1d";g.strokeStyle="#526e89";g.lineWidth=2;
      g.beginPath();g.ellipse(0,0,r,r*.75,0,0,tau);g.fill();g.stroke();
      const len=r*(1.7+thrust*4);
      const jet=g.createLinearGradient(0,0,0,len);
      jet.addColorStop(0,"#c7ffff");jet.addColorStop(.25,"#52d8ff99");jet.addColorStop(1,"#1b75ff00");
      poly(g,[[-r*.78,0],[r*.78,0],[0,len]],jet);
      glow(g,0,0,r*2.3,[[0,"#fff"],[.26,"#cbffff"],[.48,"#47ceffad"],[1,"#228aff00"]]);
      g.restore();
    }
    g.restore();
  }
  function hero(canvas,seed){
    const g=canvas.getContext("2d"),w=canvas.width,h=canvas.height,narrow=w/h<1.4;
    g.drawImage(backdrop(w,h,seed,true),0,0);
    const rand=Mission.random(seed+2);
    for(let i=0;i<52;i++){
      const x=((narrow?0:.405)+.72*rand())*w,y=(.45+rand()*.47)*h;
      const distance=Math.abs(x/w-.71);
      rock(g,x,y,1+rand()**4*h*.086*clamp(distance*3.3),i,rand()*tau);
    }
    const u=Math.min(w/1460,h/510);
    courier(g,w*(narrow?.38:.618),h*.638,u*(narrow?1.93:1.34),.61,.22,.49,.96);
  }
  return {hero,rock,courier,backdrop,surface,poly,glow};
})();
