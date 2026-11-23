'use strict';
// Small local decision engine: finite states, projectile awareness, and grid routing.
// No network requests, model downloads, or paid AI calls.
(function(root){
  const profiles={
    sentinel:{name:'Sentinel Ash',label:'Sentinel Ash',description:'A balanced patrol robot. Strafes at medium range and falls back to recharge.',range:330,weapon:0,chassis:0,head:0,drive:0,color:'#697b63',accent:'#b9ef83'},
    reaper:{name:'Reaper Voss',label:'Reaper Voss',description:'A fast close-range hunter. Flanks around cover and pressures you with a scattergun.',range:175,weapon:2,chassis:1,head:2,drive:1,color:'#b95149',accent:'#ff8b57'},
    spectre:{name:'Spectre Nyx',label:'Spectre Nyx',description:'A railgun sniper. Keeps its distance, uses cover, and retreats when you get close.',range:510,weapon:1,chassis:1,head:1,drive:1,color:'#657e9b',accent:'#72d6ff',status:'vulnerable'},
    bulwark:{name:'Bulwark Rook',label:'Bulwark Rook',description:'A heavy suppression unit. Advances behind reinforced plating and punishes close approaches.',range:285,weapon:0,chassis:2,head:0,drive:2,color:'#73776d',accent:'#ffd36a',status:'staggered'},
    arclight:{name:'Arclight Vega',label:'Arclight Vega',description:'A mobile energy skirmisher. Circles aggressively and overloads weapon control systems.',range:360,weapon:0,chassis:1,head:2,drive:1,color:'#405f76',accent:'#72d6ff',status:'shocked'},
    venom:{name:'Venom Shade',label:'Venom Shade',description:'A corrosive ambusher. Pressures medium range and leaves persistent poison damage.',range:260,weapon:2,chassis:0,head:1,drive:0,color:'#4e6748',accent:'#8ee36b',status:'poisoned'}
  };
  const difficulties={rookie:{label:'Rookie',reaction:.36,error:.18,awareness:.22,strafe:.14},veteran:{label:'Veteran',reaction:.18,error:.075,awareness:.42,strafe:.35},elite:{label:'Elite',reaction:.09,error:.028,awareness:.65,strafe:.6}};
  const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
  function clear(a,b,world,radius=23){const n=Math.max(1,Math.ceil(distance(a,b)/12));for(let i=1;i<=n;i++)if(world.blocked(a.x+(b.x-a.x)*i/n,a.y+(b.y-a.y)*i/n,radius))return false;return true;}
  function route(from,to,world){
    if(clear(from,to,world))return[to];
    const cell=40,cols=Math.ceil(world.width/cell),rows=Math.ceil(world.height/cell),nodes=[];
    for(let y=0;y<rows;y++)for(let x=0;x<cols;x++){const p={x:x*cell+cell/2,y:y*cell+cell/2,id:y*cols+x};if(!world.blocked(p.x,p.y,24))nodes.push(p);}
    if(!nodes.length)return[];
    const nearest=p=>nodes.reduce((a,b)=>distance(a,p)<distance(b,p)?a:b);
    const start=nearest(from),goal=nearest(to),valid=new Map(nodes.map(p=>[p.id,p])),previous=new Map([[start.id,null]]),queue=[start.id];
    for(let q=0;q<queue.length;q++){const id=queue[q];if(id===goal.id)break;for(const next of [id-1,id+1,id-cols,id+cols]){if(!valid.has(next)||previous.has(next)||Math.abs((next%cols)-(id%cols))>1)continue;previous.set(next,id);queue.push(next);}}
    if(!previous.has(goal.id))return[];
    const result=[];let id=goal.id;while(id!==null){result.push(valid.get(id));id=previous.get(id);}result.reverse();if(clear(result[result.length-1],to,world))result.push(to);while(result.length>1&&clear(from,result[1],world))result.shift();return result;
  }
  function create(profile='sentinel',difficulty='veteran',random=Math.random){return{profile:profiles[profile]?profile:'sentinel',difficulty:difficulties[difficulty]?difficulty:'veteran',think:0,path:[],goal:null,repath:0,state:'ACQUIRE',recovering:false,side:random()<.5?-1:1,aimError:0,decision:{},random};}
  function decide(brain,f,target,projectiles,world,dt){
    const cfg=difficulties[brain.difficulty],profile=profiles[brain.profile];brain.think-=dt;brain.repath-=dt;
    if(brain.think>0)return brain.decision;brain.think=cfg.reaction;
    const dist=distance(f,target),dx=(target.x-f.x)/Math.max(1,dist),dy=(target.y-f.y)/Math.max(1,dist);
    const ideal=f.s.meleeReach?f.s.meleeReach*.6:f.b.weapon===2?Math.min(profile.range,200):profile.range;
    if(f.energy<Math.max(f.s.energyCost,22))brain.recovering=true;
    if(f.energy>72)brain.recovering=false;
    const los=clear(f,target,world,2),threats=[];
    for(const shot of projectiles){if(shot.owner!==0||shot.life<=0)continue;const vv=shot.vx**2+shot.vy**2;if(!vv)continue;const t=((f.x-shot.x)*shot.vx+(f.y-shot.y)*shot.vy)/vv;if(t<0||t>cfg.awareness)continue;const miss=Math.hypot(shot.x+shot.vx*t-f.x,shot.y+shot.vy*t-f.y);if(miss<48)threats.push({shot,t});}
    threats.sort((a,b)=>a.t-b.t);
    let mx=0,my=0,dash=false;
    if(threats.length){const shot=threats[0].shot,length=Math.hypot(shot.vx,shot.vy);for(const side of [brain.side,-brain.side]){const x=-shot.vy/length*side,y=shot.vx/length*side;if(clear(f,{x:f.x+x*95,y:f.y+y*95},world)){mx=x;my=y;dash=f.dash<=0&&brain.difficulty!=='rookie';brain.state='EVADE';break;}}}
    if(!mx&&!my){
      if(brain.recovering){brain.state='RECHARGE';}
      else if(!los)brain.state='FLANK';
      else if(dist>ideal+(f.s.meleeReach?15:75))brain.state='ADVANCE';
      else if(dist<ideal-(f.s.meleeReach?20:65))brain.state='RETREAT';
      else brain.state='STRAFE';
      if(brain.state==='STRAFE'){mx=-dy*brain.side;my=dx*brain.side;if(!clear(f,{x:f.x+mx*65,y:f.y+my*65},world)){brain.side*=-1;mx*=-1;my*=-1;}}
      else {
        if(!brain.goal||brain.repath<=0||distance(brain.goal,f)<35){
          const points=[];
          for(let a=0;a<16;a++){const angle=a*Math.PI/8,r=brain.recovering?Math.max(ideal,400):ideal;points.push({x:target.x+Math.cos(angle)*r,y:target.y+Math.sin(angle)*r});}
          for(const b of world.blocks)for(const sx of [-35,b.w+35])for(const sy of [-35,b.h+35])points.push({x:b.x+sx,y:b.y+sy});
          const ranked=points.filter(p=>!world.blocked(p.x,p.y,25)).map(p=>{const visible=clear(p,target,world,14);let cost=distance(p,f)+Math.abs(distance(p,target)-ideal)*1.8;if(brain.recovering)cost+=(visible?600:0)-Math.min(400,distance(p,target))*.4;else cost+=visible?0:600;return{p,cost};}).sort((a,b)=>a.cost-b.cost);
          brain.goal=ranked[0]?.p??{x:f.x-dx*100,y:f.y-dy*100};brain.path=route(f,brain.goal,world);brain.repath=.7;
        }
        while(brain.path.length&&distance(f,brain.path[0])<(brain.path.length===1?7:22))brain.path.shift();const waypoint=brain.path[0];if(waypoint){mx=waypoint.x-f.x;my=waypoint.y-f.y;const length=Math.hypot(mx,my);mx/=Math.max(1,length);my/=Math.max(1,length);}
      }
    }
    // Prevent stale waypoints or edge positions from trapping a moving NPC.
    if((mx||my)&&world.blocked(f.x+mx*26,f.y+my*26,23)){brain.repath=0;brain.side*=-1;const choices=[{x:-my,y:mx},{x:my,y:-mx},{x:-mx,y:-my}];const escape=choices.find(p=>clear(f,{x:f.x+p.x*45,y:f.y+p.y*45},world));if(escape){mx=escape.x;my=escape.y;}else{mx=0;my=0;}}
    brain.aimError=(brain.random()-.5)*2*cfg.error;
    const maxRange=f.s.meleeReach|| (f.b.weapon===2?305:f.b.weapon===1?1000:920);
    brain.decision={left:mx<-.25,right:mx>.25,up:my<-.25,down:my>.25,fire:los&&!brain.recovering&&dist<maxRange&&f.energy>=f.s.energyCost,dash};
    return brain.decision;
  }
  root.IroncladAI={profiles,difficulties,create,decide,route,clear};
})(typeof window!=='undefined'?window:globalThis);
