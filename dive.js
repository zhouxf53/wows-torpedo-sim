'use strict';

// Aircraft, payload, outer/inner reticle dimensions and inner-ring bomb %
// are sourced from live GameParams via ShipTool (shiptool.st).
// In the 2:1 ship coordinate frame, salvoSize * 30 m is full diameter
// (semi-axis = salvoSize * 15 m), matching in-game hull-to-reticle ratios.
const diveBase={
 type:'dive',nation:'us',ammo:'HE',count:3,payload:2,spdFactor:KNOT,
 altCruise:185,peak:500,floor:76,preTime:3,aimTime:5.5,steadyTime:5.2,
 releaseAt:5.65,turnRate:9,climbTurnRate:13.5,
 minRadius:[17.6,74.5],innerRadius:[13.2,35.5],maxRadius:[58,176],innerPct:25,
 direct:false,gravity:90,drift:.74
};
Object.assign(SQUADS,{
 'db-lexington':{...diveBase,carrier:'列克星敦',name:'SB2C 地狱俯冲者',hp:1980,squadSize:9,
  cruise:125,minSpd:99,maxSpd:160,weapon:'AN-M65',damage:9200,penetration:53.4,burn:52,
  minRadius:[17.6,74.3],innerRadius:[13.2,35.3],maxRadius:[58,175],innerPct:25},
 'db-midway':{...diveBase,carrier:'中途岛',name:'BTD 毁灭者',hp:2150,squadSize:12,
  cruise:131,minSpd:105,maxSpd:166,weapon:'AN-M66',damage:11200,penetration:67.1,burn:64,
  minRadius:[17.6,74.5],innerRadius:[13.2,35.5],maxRadius:[58,176],innerPct:25},
 'db-hakuryu':{...diveBase,carrier:'白龙',name:'J5N 天雷',nation:'jp',ammo:'AP',hp:1790,squadSize:12,
  cruise:152,minSpd:122,maxSpd:192,weapon:'Type 99 No. 80 Mk. 5',payload:1,damage:6800,
  penetration:300,threshold:30,ricoStart:45,ricoAlways:60,releaseAt:5.1,steadyTime:4.7,
  minRadius:[17.6,70.1],innerRadius:[11.9,47.4],maxRadius:[56,168],innerPct:75},
 'db-richthofen':{...diveBase,carrier:'里希特霍芬',name:'Ta 152C-1/R14',nation:'de',ammo:'AP',hp:1530,squadSize:12,
  cruise:174,minSpd:144,maxSpd:214,weapon:'PC 1000',payload:1,damage:8800,penetration:331,threshold:30,
  ricoStart:45,ricoAlways:60,direct:true,altCruise:540,peak:540,preTime:1.7,aimTime:4.5,turnRate:5,climbTurnRate:7,drift:.48,
  releaseAt:3.75,steadyTime:3.45,
  minRadius:[23.0,88.8],innerRadius:[17.7,71.1],maxRadius:[68,198],innerPct:66},
 bomb:{...diveBase,carrier:'希尔德布兰德',name:'Ta 152C-1/R14',nation:'de',hp:1530,squadSize:6,
  cruise:174,minSpd:144,maxSpd:214,weapon:'PC 1000',count:6,payload:1,damage:13700,
  penetration:68.7,burn:78,preTime:2.57,aimTime:7,releaseAt:6.5,steadyTime:6.5,
  minRadius:[20.0,20.0],innerRadius:[10.1,10.1],maxRadius:[92,92],innerPct:33.3,reopen:true}
});

const deckArmor={
 yamato:{deck:57,ends:32,inner:200},
 salem:{deck:30,ends:27,inner:89},
 shimakaze:{deck:19,ends:19,inner:null}
};
const deckHeight=()=>TARGETS[G.shipKey].beam*.32;
const diveTime=()=>G.phase==='pre'?G.phaseT:squad().preTime+G.phaseT;
const smooth01=u=>u*u*(3-2*u);

// Closed-form integral of the smooth airspeed ramp. Demo setup, motion and the
// preview share this path, independent of the browser's frame rate.
function rampArea(t,duration){
 const u=clamp(t/duration,0,1);
 return duration*u*u*u*(1-u*.5)+Math.max(0,t-duration);
}
function divePath(s,t,initial=s.altCruise){
 const total=s.preTime+s.aimTime;
 const crest=s.direct?0:s.preTime*.63;
 const duration=total-crest;
 const climb=t<crest;
 const u=clamp(climb?t/crest:(t-crest)/duration,0,1);
 const h0=climb?initial:s.direct?initial:s.peak;
 const h1=climb?s.peak:s.floor;
 const altitude=lerp(h0,h1,smooth01(u));
 const vertical=(h1-h0)*6*u*(1-u)/(climb?crest:duration);
 const inTime=s.direct?1.3:s.preTime;
 // Replay-verified attack horizontal ground speed ratio (~0.30 of cruise,
 // 6.8 u/s / 22.6 u/s from Hildebrand replays) before pulling out.
 const low=s.direct?.26:.30;
 const pull=total-2.4;
 const speed=1-(1-low)*smooth01(clamp(t/inTime,0,1))
  +(.88-low)*smooth01(clamp((t-pull)/2.4,0,1));
 const travel=t-(1-low)*rampArea(t,inTime)+(.88-low)*rampArea(t-pull,2.4);
 return {altitude,vertical,speed,travel};
}

// Vertical motion is integrated to the deck plane in compressed game units.
// Horizontal drift at release is retained until impact. Steering cannot move
// a bomb after it leaves the plane.
function bombBallistics(s,path,speed){
 const down=Math.max(0,-path.vertical);
 const height=Math.max(1,path.altitude-deckHeight());
 const terminal=Math.sqrt(down*down+2*s.gravity*height);
 const fall=2*height/(terminal+down);
 const drift=path.speed*speed*s.drift;
 return {fall,advance:drift*fall,down,impactAngle:Math.atan2(terminal,drift)*180/Math.PI};
}
function plannedDive(s,speed){
 const path=divePath(s,s.releaseAt);
 const shot=bombBallistics(s,path,speed);
 return {distance:path.travel*speed+shot.advance,seconds:s.releaseAt+shot.fall};
}
function setupBombPass(range){
 const s=squad(),speed=s.cruise*s.spdFactor;
 G.approach=$('approachSel').value;
 const fixed={bow:Math.PI,stern:0,cross:-Math.PI/2};
 G.shipHeading=G.approach==='random'?(Math.random()*Math.PI*2-Math.PI):fixed[G.approach];
 const targetSpeed=fwd(G.shipHeading).multiplyScalar(shipSpeedKn()*KNOT);
 const planned=plannedDive(s,speed);
 // Solve |relative position at the start of the exercise| = requested range.
 // The aircraft and target share an intended crossing at the origin.
 const r=fwd(0).multiplyScalar(planned.distance).addScaledVector(targetSpeed,-planned.seconds);
 const v=fwd(0).multiplyScalar(speed).sub(targetSpeed);
 const a=v.lengthSq(),b=r.dot(v),c=r.lengthSq()-range*range;
 G.demoDive=range?Math.max(0,(-b+Math.sqrt(Math.max(0,b*b-a*c)))/a):1.5;
 G.demoRelease=G.demoDive+s.releaseAt;
 G.planePos.set(0,G.alt,-(planned.distance+speed*G.demoDive));
 G.shipPos.copy(targetSpeed).multiplyScalar(-(planned.seconds+G.demoDive));
 G.initialDistance=G.shipPos.clone().sub(G.planePos).setY(0).length();
 G.boundary=Math.max(4800,G.initialDistance*1.25+1800,Math.abs(G.planePos.z)+1500);
}
function diveCountdown(){
 const s=squad(),speed=G.speedKn*s.spdFactor;
 const planned=plannedDive(s,speed),dir=fwd(G.heading);
 const v=fwd(G.shipHeading).multiplyScalar(liveShipSpeedKn()*KNOT);
 const delta=G.shipPos.clone().sub(G.planePos).setY(0)
  .addScaledVector(v,planned.seconds).addScaledVector(dir,-planned.distance);
 const closing=dir.clone().multiplyScalar(speed).sub(v);
 const seconds=delta.dot(closing)/closing.lengthSq();
 return {seconds,cross:delta.addScaledVector(closing,-seconds).dot(lateral(G.heading))};
}
function flyDive(dt,speed){
 const s=squad(),t=diveTime(),next=divePath(s,t+dt,G.diveStart);
 const previous=divePath(s,t,G.diveStart);
 G.alt=next.altitude;
 G.pitch=Math.atan2(-next.vertical,speed*next.speed);
 return speed*(next.travel-previous.travel);
}
function focusDive(dt){
 const s=squad(),t=diveTime();
 // Spiral bombing (螺旋投弹): A/D hard turns bloom the sight strongly, while
 // smooth pointer-locked mouse curving lets the ellipse keep converging.
 const keyTurn=Math.abs(G.keyRoll||0);
 const mouseTurn=Math.abs(G.mouseRoll||0);
 const keyPenalty=(s.ammo==='AP'?.82:.54)*keyTurn;
 const mousePenalty=(s.ammo==='AP'?.09:.05)*Math.max(0,mouseTurn-.42);
 G.focus=clamp(G.focus+dt*(1/s.steadyTime-keyPenalty-mousePenalty),0,1);
 const reopen=s.reopen?clamp((t-s.steadyTime)/(s.aimTime+s.preTime-s.steadyTime),0,1)*.75:0;
 G.acc=clamp(G.focus-reopen,0,1);
}
function diveSolution(){
 const s=squad(),speed=G.speedKn*s.spdFactor,dir=fwd(G.heading);
 const active=attacking(),t=active?diveTime():0;
 // During the yellow phase project the first legal release, not a
 // hypothetical bomb falling from a climbing aircraft.
 const release=active?Math.max(s.preTime,t):s.releaseAt;
 const initial=active?G.diveStart:s.altCruise;
 const path=divePath(s,release,initial);
 const shot=bombBallistics(s,path,speed);
 const distance=(path.travel-divePath(s,t,initial).travel)*speed+shot.advance;
 const center=G.planePos.clone().addScaledVector(dir,distance).setY(deckHeight());
 const target=G.shipPos.clone().addScaledVector(fwd(G.shipHeading),liveShipSpeedKn()*KNOT*(release-t+shot.fall)).setY(deckHeight());
 const delta=target.clone().sub(center);
 const right=lateral(G.heading);
 const [width,length]=s.minRadius.map((r,i)=>lerp(s.maxRadius[i],r,G.acc));
 const [innerWidth,innerLength]=s.innerRadius.map((r,i)=>r*(i?length/s.minRadius[1]:width/s.minRadius[0]));
 return {...shot,center,target,dir,right,width,length,innerWidth,innerLength,distance,
  cross:delta.dot(right),along:delta.dot(dir),lead:liveShipSpeedKn()*KNOT*shot.fall};
}

function sampleBomb(shot,s,random=Math.random){
 const a=random()*2*Math.PI;
 // WoWS two-ring GameParams dispersion: innerPct% land inside innerSalvoSize,
 // remaining (100 - innerPct)% scatter across the outer ring up to outerSalvoSize.
 const inCore=random()*100<(s.innerPct??50);
 let rx,rz;
 if(inCore){
  const r=Math.sqrt(random());
  rx=shot.innerWidth*r;rz=shot.innerLength*r;
 }else{
  const u=Math.sqrt(random());
  rx=lerp(shot.innerWidth,shot.width,u);rz=lerp(shot.innerLength,shot.length,u);
 }
 return shot.center.clone().addScaledVector(shot.dir,Math.cos(a)*rz)
  .addScaledVector(shot.right,Math.sin(a)*rx);
}
function releaseBombs(){
 const s=squad(),shot=diveSolution();
 const alive=planeMeshes.filter((_,i)=>!G.planeHp||G.planeHp[i]>0);
 if(!alive.length)return;
 const total=alive.length*s.payload;
 const volley={total,hits:0,damage:0,fires:0,citadels:0,impacts:[],shot,
  height:G.alt,heading:G.heading,accuracy:G.acc,releaseTime:G.time};
 G.releaseHeading=G.heading;
 G.releaseCenter=shot.center.clone();
 G.releaseTime=shot.fall;
 G.fired=total;
 G.following=$('follow').checked;
 alive.forEach(plane=>{
  const rack=plane.userData.payload;
  for(let i=0;i<s.payload;i++){
   const start=rack.children[i].getWorldPosition(new THREE.Vector3());
   const end=sampleBomb(shot,s);
   const mesh=new THREE.Mesh(new THREE.CapsuleGeometry(.82,3.6,4,10),std(0x414e4e,.58,.48));
   mesh.position.copy(start);mesh.rotation.set(Math.PI/2+G.pitch,G.heading,0,'YXZ');
   scene.add(mesh);
   bombs.push({start,end,mesh,pos:start.clone(),elapsed:0,volley});
  }
  rack.visible=false;
 });
 G.phase='run';G.phaseT=0;G.messageTime=0;
 noiseBurst(.26,.07,1200);
 playBombWhistle(shot.fall);
 playVoice('drop_bomb',2);
}

// Training damage model. Horizontal armor is divided into end plating,
// main deck and a protected central zone. No claim of internal ray tracing.
function classifyBomb(s,key,loc,angle){
 const d=TARGETS[key],armor=deckArmor[key];
 const station=loc.long/d.len+.5;
 if(station<0||station>1||Math.abs(loc.lat)>d.beam*.5*hullProfile(station))return 'miss';
 const plate=Math.abs(loc.long)<d.len*.31?armor.deck:armor.ends;
 if(s.ammo==='HE')return s.penetration>=plate?'pen':'shatter';
 if(angle<30)return 'bounce';
 const normal=Math.sin(angle*Math.PI/180);
 if(plate/normal>s.penetration)return 'shatter';
 if(plate/normal<s.threshold)return 'over';
 const center=armor.inner&&Math.abs(loc.long)<d.len*.24&&Math.abs(loc.lat)<d.beam*.32;
 if(center&&(plate+armor.inner)/normal<=s.penetration)return 'citadel';
 return 'pen';
}
const bombResults={
 miss:['落水',0],bounce:['跳弹',0],shatter:['未击穿',0],over:['过穿',.1],pen:['击穿',.33],citadel:['核心区',1]
};
function impactBomb(b){
 const v=b.volley,s=squad(),loc=shipLocal(b.end);
 const kind=classifyBomb(s,G.shipKey,loc,v.shot.impactAngle);
 v.impacts.push({...loc,kind});
 if(kind==='miss'){
  burst(b.end.clone().setY(.4),60,30,1.25,[.9,.97,1],44,1.9);
 }else{
  v.hits++;G.hits++;
  if(kind==='citadel')v.citadels++;
  addRibbon(kind,1);
  const ratio=bombResults[kind][1];
  const damage=Math.round(s.damage*ratio);
  if(damage>0&&G.shipHp>0){
   const before=G.shipHp;
   damageShip(damage,b.end,null,false);
   v.damage+=before-G.shipHp;
  }
  if(s.ammo==='HE'&&G.shipHp>0&&Math.random()<s.burn*.005005){
   const zone=clamp(Math.floor((loc.long/TARGETS[G.shipKey].len+.5)*4),0,3);
   if(!G.fires[zone]){
    G.fires[zone]=G.shipKey==='yamato'?60:30;
    v.fires++;
    addRibbon('fire',1);
   }
  }
  burst(b.end,kind==='citadel'?110:74,kind==='citadel'?44:35,1.3,[1,.57,.24],28,1.2);
  fireball(b.end,kind==='citadel'?98:damage?72:30);
 }
 if(v.impacts.length===v.total){
  G.shake=reduced?0:v.citadels?.55:v.hits?.37:.08;
  if(v.citadels)playCitadelSound();
  else noiseBurst(.65,.14,v.hits?370:750);
  if(G.sinking===0){
   if(v.citadels)playVoice('citadel',4);
   else if(v.fires)playVoice('fire',3);
   else if(v.hits)playVoice('hit',3);
   else playVoice('miss',2);
  }
  G.phase='result';G.phaseT=0;
  if(v.damage>0)spawnDmg(v.shot.center.clone().setY(deckHeight()+28),(v.citadels?'核心区 ':'')+'−'+fmt(v.damage),'');
  G.report=v;
  showBombReport(v);
  if(typeof recordSessionResult==='function')recordSessionResult(v);
 }
}
function updateBombs(dt){
 for(let i=bombs.length-1;i>=0;i--){
  const b=bombs[i],shot=b.volley.shot;
  b.elapsed+=dt;
  const u=clamp(b.elapsed/shot.fall,0,1);
  b.pos.lerpVectors(b.start,b.end,u);
  b.pos.y=b.start.y-shot.down*shot.fall*u-(b.start.y-b.end.y-shot.down*shot.fall)*u*u;
  b.mesh.position.copy(b.pos);
  b.mesh.rotation.x=Math.PI/2+Math.atan2(shot.down+squad().gravity*b.elapsed,shot.advance/shot.fall);
  if(u===1){
   impactBomb(b);
   removeWeapon(b);bombs.splice(i,1);
  }
 }
}


// The projected ellipse stays visible across the deck, superstructure and sea.
// Its world axes and aim point are the ones sampled at release.
function drawBombSight(shot){
 const sight=$('bombSight'),preview=G.phase==='cruise';
 const show=!!shot&&!G.freeLook;
 visible('bombSight',show);
 visible('diveTape',show&&!preview);
 if(!show)return;
 sight.classList.toggle('preview',preview);
 sight.classList.toggle('locked',!!shot.locked);
 const point=(x,z)=>project(shot.center.clone().addScaledVector(shot.right,x).addScaledVector(shot.dir,z));
 function ellipse(rx,rz){
  let path='';
  for(let i=0;i<72;i++){
   const a=i*Math.PI/36;
   const p=point(rx*Math.sin(a),rz*Math.cos(a));
   if(!p.front)return '';
   path+=(i?'L':'M')+p.x.toFixed(1)+' '+p.y.toFixed(1);
  }
  return path+'Z';
 }
 const outline=ellipse(shot.width,shot.length);
 $('spreadArea').setAttribute('d',outline);
 $('spreadInner').setAttribute('d',preview?'':ellipse(shot.innerWidth??shot.width*.6,shot.innerLength??shot.length*.6));
 const p=point(0,0);
 $('crosshair').setAttribute('d',outline?
  'M'+(p.x-13)+' '+p.y+'h9m8 0h9M'+p.x+' '+(p.y-13)+'v9m0 8v9':'');
 const degrees=Math.round(G.pitch*180/Math.PI);
 if(isRocket()){
  $('pitchValue').textContent=shot.locked?'扫射锁定':(squad().ammo+' 火箭');
  $('fallValue').textContent=shot.locked?'齐射倒计时 '+Math.max(0,squad().firingDelay-G.phaseT).toFixed(1)+' s':
   '延迟 '+squad().firingDelay.toFixed(1)+' s · 高度 '+fmt(G.alt)+' m';
 }else{
  $('pitchValue').textContent=(degrees<0?'爬升 ':'俯冲 ')+Math.abs(degrees)+'°';
  $('fallValue').textContent=G.phase==='pre'?'高度 '+fmt(G.alt)+' m':
   '落弹 '+shot.fall.toFixed(1)+' s · 入射 '+Math.round(shot.impactAngle)+'°';
 }
}

// The camera follows the diving squadron from close behind and above at a steep
// 3/4 overhead angle, diving down with the planes rather than staying parked high.
function diveCamera(pos,aim,dir,dt,portrait){
 const s=squad(),active=attacking();
 const overhead=active&&!G.freeLook?smooth01(clamp(diveTime()/.95,0,1)):0;
 G.diveView=lerp(G.diveView,overhead,1-Math.exp(-dt*10));
 if(G.following&&G.diveEye){
  // Begin the follow shot from the exact release viewpoint.
  pos.copy(G.diveEye);aim.copy(G.diveAim);
  return;
 }
 // High-altitude cruise (e.g. German AP at 540 m) pitches steeper so the
 // preview bomb ellipse stays clearly above the bottom HUD.
 if(!G.freeLook&&!G.fired){
  const preview=diveSolution();
  const cruiseLos=Math.atan2(Math.max(20,G.alt-deckHeight()),Math.max(260,preview.distance));
  const cruisePitch=clamp(cruiseLos*.82,.21,.54);
  if(cruisePitch>.22){
   const dist=(portrait?230:155);
   const elev=clamp(cruisePitch*.82,.28,.45);
   pos.copy(G.planePos).addScaledVector(dir,-dist*Math.cos(elev));
   pos.y+=dist*Math.sin(elev);
   aim.copy(pos).addScaledVector(dir,420*Math.cos(cruisePitch));
   aim.y-=420*Math.sin(cruisePitch);
  }
 }
 if(active&&G.diveView>.001){
  const shot=diveSolution();
  const height=Math.max(20,G.alt-deckHeight());
  const scale=portrait?1.38:1;
  const dist=(154+height*.20)*scale;
  const sightLos=Math.atan2(height,Math.max(20,shot.distance));
  // Stay behind and above the diving planes at 29°-41° elevation so the planes
  // remain large in the upper foreground while the ellipse stays unobstructed.
  const elev=clamp(sightLos-.48,.50,.72);
  const eye=G.planePos.clone().addScaledVector(dir,-dist*Math.cos(elev));
  eye.y+=dist*Math.sin(elev);
  const dz=shot.distance+dist*Math.cos(elev);
  const dy=height+dist*Math.sin(elev);
  const angSight=Math.atan2(dy,Math.max(10,dz));
  const pitch=angSight>elev?clamp(angSight-.11,.30,1.06):clamp(angSight+.05,.26,1.06);
  const look=eye.clone().addScaledVector(dir,420*Math.cos(pitch));
  look.y-=420*Math.sin(pitch);
  pos.lerp(eye,G.diveView);aim.lerp(look,G.diveView);
  G.diveEye=pos.clone();G.diveAim=aim.clone();
 }else if(G.diveEye&&G.diveView>.001){
  pos.lerp(G.diveEye,G.diveView);aim.lerp(G.diveAim,G.diveView);
 }
}

// A snapshot of the desired lead can be misleading on a crossing course.
// Look ahead along the player's current course, using only visible velocity.
function nextBombWindow(){
 const s=squad(),t=diveTime(),v=G.speedKn*s.spdFactor;
 const base=divePath(s,t,G.diveStart).travel;
 const dir=fwd(G.heading),right=lateral(G.heading);
 const shipV=fwd(G.shipHeading).multiplyScalar(liveShipSpeedKn()*KNOT);
 let best=Infinity,wait=0;
 for(let dt=.05;dt<s.aimTime-G.phaseT;dt+=.05){
  const path=divePath(s,t+dt,G.diveStart);
  const shot=bombBallistics(s,path,v);
  const delta=G.shipPos.clone().sub(G.planePos).addScaledVector(shipV,dt+shot.fall)
   .addScaledVector(dir,-((path.travel-base)*v+shot.advance));
  const error=(delta.dot(right)/s.minRadius[0])**2+(delta.dot(dir)/s.minRadius[1])**2;
  if(error<best){best=error;wait=dt;}
 }
 return best<.7?wait:0;
}
function tooEarlyToBomb(){
 const s=squad(),end=s.preTime+s.aimTime,t=diveTime();
 const last=divePath(s,end,G.diveStart),speed=G.speedKn*s.spdFactor;
 const shot=bombBallistics(s,last,speed);
 const remaining=(last.travel-divePath(s,t,G.diveStart).travel)*speed+shot.advance;
 const gap=G.shipPos.clone().sub(G.planePos)
  .addScaledVector(fwd(G.shipHeading),liveShipSpeedKn()*KNOT*(end-t+shot.fall)).dot(fwd(G.heading));
 return gap>remaining+TARGETS[G.shipKey].len*.5+120;
}
function bombGuidance(shot,assisted,click){
 const s=squad();
 if(G.phase==='cruise'){
  if(!assisted)return click+'开始攻击 · '+(s.direct?'高空直接俯冲':'先爬升，再俯冲');
  const timing=diveCountdown();
  if(timing.seconds< -.18)return '已越过建议进场点 · 重新调整航线';
  if(Math.abs(timing.cross)>TARGETS[G.shipKey].beam*.6){
   return (timing.cross>0?'向左':'向右')+'修正航线 · 横向偏差 '+fmt(Math.abs(timing.cross))+' m';
  }
  return timing.seconds>(G.approach==='cross'?.2:.27)?'约 '+timing.seconds.toFixed(1)+' s 后开始攻击 · '+click+'控制':'现在'+click+'开始攻击';
 }
 if(assisted&&tooEarlyToBomb())return '进入攻击过早 · 等待拉起或重新进场';
 if(G.phase==='pre')return (s.direct?'高空切入':'爬升后压低机头')+' · 瞄准 '+fmt(G.acc*100)+'%';
 if(G.phase!=='aim')return '';
 if(!assisted){
  const keyHard=Math.abs(G.keyRoll||0)>.35;
  const spiral=Math.abs(G.mouseRoll||0)>.18&&Math.abs(G.keyRoll||0)<.2;
  const state=keyHard?'A/D 转向增大散布':spiral?'鼠标螺旋跟踪 · 瞄准 '+fmt(G.acc*100)+'%':'瞄准 '+fmt(G.acc*100)+'%';
  return state+' · '+s.ammo+' '+s.weapon;
 }
 const across=Math.abs(shot.cross);
 const hull=TARGETS[G.shipKey];
 const turn=shot.cross>0?'向左':'向右';
 const along=Math.abs(shot.along);
 const wait=nextBombWindow();
 if(wait>.26&&Math.abs(G.turnInput)<.25){
  return '保持航向 · 约 '+wait.toFixed(1)+' s 后投弹';
 }
 if(across>Math.max(shot.width*.64,hull.beam*.4)){
  return turn+'微调 '+fmt(across)+' m · 对准白色菱形';
 }
 if(along>Math.max(shot.length*.64,38))return shot.along>0?'落点偏近 · 等待准星前移':'落点偏远 · 已越过提前点';
 if(s.ammo==='AP'&&shot.impactAngle<35)return '入射角过小 · 易跳弹';
 if(G.acc<.60&&G.phaseT<s.aimTime*.6)return '保持航向 · 等待收束';
 if(s.ammo==='HE'&&s.penetration<deckArmor[G.shipKey].deck)return '中段甲板过厚 · 瞄准舰艏或舰艉';
 return '现在投弹 · 目标预计前移 '+fmt(shot.lead)+' m';
}

// Plot in the hull frame, bow right. Misses are clipped to the chart edge,
// but the numerical offset in the debrief uses uncapped distances.
function showBombReport(v){
 const ship=TARGETS[G.shipKey];
 const counts={};
 for(const p of v.impacts)counts[p.kind]=(counts[p.kind]||0)+1;
 $('impactCount').textContent='命中 '+v.hits+' / '+v.total;
 $('impactDamage').textContent='直接伤害 '+fmt(v.damage);
 const labels=Object.entries(counts).map(([k,n])=>bombResults[k][0]+' '+n);
 if(v.fires)labels.push('起火 '+v.fires);
 if(G.planesLost)labels.push('损机 '+G.planesLost);
 $('impactSummary').textContent=labels.join('　');
 const center=shipLocal(v.shot.center);
 let advice;
 if(counts.bounce)advice='入射角过小，试试更早投放';
 else if(counts.over&&G.shipKey==='shimakaze')advice='薄甲容易过穿，试试高爆弹';
 else if(counts.shatter&&squad().ammo==='HE')advice='甲板过厚，尝试瞄准舰艏或舰艉';
 else if(Math.abs(center.lat)>ship.beam*.42)advice='中心偏'+(center.lat>0?'右':'左')+'舷 '+fmt(Math.abs(center.lat))+' m';
 else if(Math.abs(center.long)>ship.len*.22)advice='中心偏'+(center.long>0?'舰艏':'舰艉')+' '+fmt(Math.abs(center.long))+' m';
 else if(v.accuracy<.8)advice='中心已对准，下次直飞收窄散布';
 else if(Math.abs(Math.sin(v.heading-G.shipHeading))>.55)advice='沿舰艏或舰艉进场，提高覆盖率';
 else advice='航线对准舰体中段';
 v.feedback=advice;
 $('impactAdvice').textContent=advice+' · 入射 '+Math.round(v.shot.impactAngle)+'°';
 const ctx=$('impactMap').getContext('2d');
 const scale=490/ship.len;
 ctx.clearRect(0,0,660,214);
 ctx.strokeStyle='#6796a580';ctx.lineWidth=2;ctx.setLineDash([6,8]);
 ctx.beginPath();ctx.moveTo(6,108);ctx.lineTo(654,108);ctx.moveTo(330,12);ctx.lineTo(330,204);ctx.stroke();
 ctx.setLineDash([]);ctx.fillStyle='#3b5867';ctx.strokeStyle='#b0c4cf';
 ctx.beginPath();
 for(const sign of [-1,1]){
  for(let i=0;i<=60;i++){
   const t=sign===-1?i/60:1-i/60;
   ctx.lineTo(85+490*t,108+sign*ship.beam*.5*hullProfile(t)*scale);
  }
 }
 ctx.closePath();ctx.fill();ctx.stroke();
 ctx.fillStyle='#c9e4ea';ctx.font='22px sans-serif';ctx.fillText('舰艉',6,116);ctx.fillText('舰艏',606,116);
 for(const hit of v.impacts){
  const x=clamp(330+hit.long*scale,18,642),y=clamp(108+hit.lat*scale,13,201);
  ctx.fillStyle=hit.kind==='miss'?'#ff9379':hit.kind==='citadel'?'#ffd06c':'#87ffdf';
  ctx.strokeStyle='#051822';ctx.lineWidth=3;
  ctx.beginPath();ctx.arc(x,y,9,0,Math.PI*2);ctx.fill();ctx.stroke();
 }
 $('bombReport').hidden=false;
}
