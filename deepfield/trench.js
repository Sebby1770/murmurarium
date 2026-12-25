// Distances in the pilot's chart are game units. The vertical scale depends
// on the measured depth of the singer. There is no oxygen timer.
const Trench=(()=>{
  const width=4800,height=1520,dt=1/60;
  const clamp=(x,a,b)=>Math.min(b,Math.max(a,x));
  const dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
  function chart(m){
    const {x,y,frequency,depth}=m.echo;
    const seed=Mission.seedOf([m.seed,m.moon,x,y,frequency,depth].join("|"));
    const rand=Mission.random(seed);
    const sites=[[478,235],[1225,730],[2000,395],[2730,980],[3550,620],[4410,1320]].map(([u,v],id)=>{
      const r=id===0?16:140;
      return {id,x:u+(rand()-.5)*r*2,y:v+(rand()-.5)*r*2,phase:rand()*6.28};
    });
    const c=sites[5];
    c.x=4180+x*390;c.y=1155+y*218;
    const depthAt=p=>Math.max(1,Math.round(depth*p.y/c.y));
    const wrecks=[[742,920],[2190,1080],[3720,224]].map(([x,y],id)=>({
      x:x+rand()*245,y:y+rand()*175,id
    }));
    return {seed,sites,wrecks,depthAt,crew:m.source?.crew||0};
  }
  function animal(site,t){
    const k=site.phase+t*(site.id===0?.4:.34),delta=site.id===5?0:site.id===0?14:42;
    return {...site,x:site.x+Math.sin(k)*delta,y:site.y+Math.cos(2*k)*delta*.44};
  }
  function position(v){return [+(v.x/width).toFixed(5),+(v.y/height).toFixed(5)];}
  const validPoint=p=>Array.isArray(p)&&p.length===2&&p.every(x=>Number.isFinite(x)&&x>=0&&x<=1);
  function restore(m){
    const d=m.draft||{},last=m.dive;
    const point=validPoint(d.pos)?d.pos:last?.route.at(-1);
    const route=Array.isArray(d.route)&&d.route.every(validPoint)?d.route.slice(-160):last?.route.slice()||[];
    const t=Number.isFinite(d.time)?clamp(d.time,0,1e7):last?.time||0;
    const found=Array.isArray(d.found)?[...new Set(d.found.filter(n=>Number.isInteger(n)&&n>=0&&n<=5))]:last?.finds.map(f=>f.id)||[];
    const logs=Number.isInteger(d.logs)?clamp(d.logs,0,3):0;
    const s={x:point?point[0]*width:260,y:point?point[1]*height:298,vx:0,vy:0,dir:1,t,logs,
      hunt:logs<3&&d.hunt===true,
      found,route,song:found.length===6&&(d.song??last?.song)===true,paint:[0,1,2].includes(d.paint)||logs===3&&d.paint===3?d.paint:0,
      target:null,scan:0,destination:null,sonar:-5,lastPing:null,free:false};
    if(!route.length)route.push(position(s));
    return s;
  }
  function save(s){
    return {found:s.found.slice(),time:+s.t.toFixed(3),pos:position(s),song:s.song,route:s.route.slice(),paint:s.paint,logs:s.logs,hunt:s.hunt};
  }
  function zone(chart,s){
    return chart.sites.reduce((a,b)=>dist(a,s)<dist(b,s)?a:b);
  }
  function next(c,s){
    const unknown=c.sites.filter(a=>!s.found.includes(a.id));
    if(!unknown.length)return c.sites[5];
    return unknown.reduce((a,b)=>dist(a,s)<dist(b,s)?a:b);
  }
  function manual(s,destination=null){
    s.target=null;s.scan=0;s.destination=destination;
  }
  function track(s,id){
    manual(s);s.hunt=false;s.target=id;
  }
  function ping(s){
    s.sonar=s.t;s.lastPing={x:s.x,y:s.y};
  }
  // Sonar has a finite recovery range. Pilots can close it with steering
  // or send the vessel along the bearing, then ping again at the wreck.
  function search(c,s){
    if(s.logs>=3)return;
    manual(s);s.hunt=true;ping(s);
    const target=c.wrecks[s.logs],range=dist(s,target);
    if(range<=155){
      s.hunt=false;s.logs++;
      if(s.logs===3)s.paint=3;
      return {recovered:true,range};
    }
    return {recovered:false,range};
  }
  function step(c,s,keys){
    s.t+=dt;
    const ax=+!!keys.right-!!keys.left,ay=+!!keys.down-!!keys.up;
    if(ax||ay)manual(s);
    const goal=s.target!=null?animal(c.sites[s.target],s.t):null;
    // Stop outside each animal's silhouette, leaving room for propeller drift.
    const dest=goal?{x:goal.x-[190,211,235,221,258,332][goal.id],y:goal.y+40}:s.destination;
    let vx=ax,vy=ay;
    if(dest){
      vx=(dest.x-s.x)*.015;vy=(dest.y-s.y)*.015;
      if(!goal&&dist(dest,s)<6)s.destination=null;
    }
    const f=(keys.boost||goal||(s.hunt&&dest)?365:222)/Math.max(1,Math.hypot(vx,vy));
    s.vx+=(vx*f-s.vx)*dt*6.6;s.vy+=(vy*f-s.vy)*dt*6.6;
    s.x=clamp(s.x+s.vx*dt,0,width);s.y=clamp(s.y+s.vy*dt,0,height);
    if(s.hunt&&dest&&dist(s,dest)<65)s.dir=1;
    else if(goal&&dist(goal,s)<395)s.dir=1;
    else if(Math.abs(s.vx)>14)s.dir=Math.sign(s.vx);
    const p=position(s),prior=s.route[s.route.length-1];
    if(Math.hypot((prior[0]-p[0])*width,(prior[1]-p[1])*height)>60){
      if(s.route.length>=159)s.route=s.route.filter((_,i)=>i%2===0);
      s.route.push(p);
    }
    if(!goal)return;
    if(dist(s,dest)>38){s.scan=0;return;}
    if(s.found.includes(s.target)){
      s.target=null;
      return {type:"visit",id:goal.id};
    }
    s.scan+=dt*.93;
    if(s.scan>=1){
      s.found.push(s.target);
      manual(s);
      return {type:"find",id:goal.id};
    }
  }
  function pad(notes,n,key){
    return notes[n]===key?n+1:Number(key===notes[0]);
  }
  return {width,height,dt,clamp,dist,chart,animal,position,restore,save,zone,next,manual,track,ping,step,pad,search};
})();
