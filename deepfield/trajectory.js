// Arcade-scale approach in metres. The third axis follows the flight corridor.
// All runs use the same fixed physics step, regardless of the display frame rate.
const Approach=(()=>{
  const dt=1/90, length=3000, bound=(x,a,b)=>Math.min(b,Math.max(a,x));
  const clampX=x=>bound(x,-157,157),clampY=y=>bound(y,-99,99);
  function route(m){
    const moon=m.discover.moon;
    const seed=Mission.seedOf([m.seed,m.discover.index,moon.name,moon.window,moon.phase,m.listen.code].join("/"));
    const rand=Mission.random(seed);
    const gates=[];
    for(let i=0;i<6;i++){
      const a=moon.phase*Math.PI*2+i*1.98+rand()*.62;
      // The docking ring always lies outside the launch vector, even when
      // nearly vertical. A straight boost cannot win a race without steering.
      const r=i===5?90+rand()*14:62+rand()*42;
      gates.push({x:Math.round(Math.cos(a)*r),y:Math.round(Math.sin(a)*r*.62),
        z:(i+1)*500,kind:i===5?"dock":i%2?"fuel":"beacon",radius:i===5?49:41});
    }
    // Keep the inside of the ring corridor clear for guided approaches.
    const rocks=[];
    for(let i=0;i<210;i++){
      const z=75+rand()*length,x=(rand()-.5)*900,y=(rand()-.5)*600;
      const r=3+rand()**2*29;
      if(Math.hypot(x/1.45,y)<96+r)continue;
      rocks.push({x,y,z,r,spin:rand()*6.28,id:i});
    }
    return {gates,rocks,seed,moon};
  }
  function initial(){
    return {tick:0,x:0,y:0,z:0,vx:0,vy:0,speed:68,fuel:100,beacons:0,assisted:false,
      results:[],hits:[],impact:0,aligned:false,finished:false,docked:false};
  }
  function advance(course,s,control){
    if(s.finished)return;
    const prev=s.z,goal=course.gates[s.results.length];
    const boost=control.boost&&s.fuel>0;
    if(control.guide)s.assisted=true;
    const aim=control.guide?goal:control.aim;
    const aimSpeed=s.fuel<=0?67:control.brake?57:boost?211:118;
    // Die away smoothly when the pilot releases the keys. Assisted targeting
    // uses the same acceleration and thrust limits as keyboard flight.
    const steer=(delta,key)=>{
      const requested=aim?bound(delta*3.65,-128,128):key*125;
      return s.fuel>0?requested:bound(requested,-82,82);
    };
    s.tick++;
    s.speed+=(aimSpeed-s.speed)*dt*2.9;
    s.vx+=(steer(aim?.x-s.x,control.x||0)-s.vx)*dt*7.1;
    s.vy+=(steer(aim?.y-s.y,control.y||0)-s.vy)*dt*7.1;
    s.x=clampX(s.x+s.vx*dt);s.y=clampY(s.y+s.vy*dt);
    s.z=Math.min(length,s.z+s.speed*dt);
    s.fuel=bound(s.fuel-dt*(1.03+(boost?3.6:0)+.008*Math.hypot(s.vx,s.vy)),0,100);
    s.impact=Math.max(0,s.impact-dt);
    if(!s.impact){
      for(const rock of course.rocks){
        if(rock.z<prev || rock.z>=s.z || s.hits.includes(rock.id) || Math.hypot(rock.x-s.x,rock.y-s.y)>rock.r+6)continue;
        s.hits.push(rock.id);s.impact=.72;s.speed*=.59;s.fuel=Math.max(0,s.fuel-13);
        return {type:"impact"};
      }
    }
    const miss=Math.hypot(s.x-goal.x,s.y-goal.y);
    s.aligned=miss<=goal.radius;
    if(s.z>=goal.z){
      const hit=s.aligned;
      if(hit&&goal.kind==="beacon")s.beacons++;
      if(hit&&goal.kind==="fuel")s.fuel=Math.min(100,s.fuel+13);
      s.results.push({hit,miss,kind:goal.kind});
      if(goal.kind==="dock"){s.finished=true;s.docked=hit;}
      s.aligned=false;
      return {type:goal.kind,hit};
    }
  }
  // Export a bounded, equally timed track for exhibition and ghost playback.
  function sample(tape,tick){
    let lo=0,hi=tape.length-1;
    while(hi-lo>1){
      const mid=(lo+hi)>>1;
      if(tape[mid].tick<=tick)lo=mid;else hi=mid;
    }
    const a=tape[lo],b=tape[hi],k=bound((tick-a.tick)/(b.tick-a.tick||1),0,1);
    return ["x","y","z"].map(axis=>Math.round(a[axis]+(b[axis]-a[axis])*k)||0);
  }
  function ghost(record,elapsed){
    if(!record?.track||elapsed>record.time||!record.time)return null;
    const n=record.track.length-1,t=bound(elapsed/record.time,0,1)*n,i=Math.min(n-1,Math.floor(t));
    const [x,y,z]=record.track[i].map((p,j)=>p+(t-i)*(record.track[i+1][j]-p));
    return {x,y,z};
  }
  function report(course,s,tape){
    if(!s.finished || !s.docked)throw Error("Dock before recording the approach");
    return {destination:course.moon.name,time:+(s.tick*dt).toFixed(2),fuel:+s.fuel.toFixed(1),
      beacons:s.beacons,assisted:s.assisted,
      ...(tape?.length&&{track:Array.from({length:180},(_,i)=>sample(tape,i*s.tick/179))})};
  }
  // Rewind only the final approach after an overshoot. Missed beacons stay
  // missed and the ship keeps the propellant it had left.
  function retryDock(s){
    if(!s.finished||s.docked)return;
    s.results.pop();s.z=2530;s.vx=s.vy=0;s.speed=67;s.finished=false;
  }
  return {route,initial,advance,dt,length,report,retryDock,clampX,clampY,ghost};
})();
