'use strict';

// Attack aircraft (rocket planes): stats, outer/inner reticle ellipses, inner %
// and ripple trail from live GameParams via ShipTool (semi-axis = salvoSize * 15 m),
// calibrated with 2026-12-27 Midway replay (sample_data/): spdFactor = KNOT (2.6854),
// rocket preTime = 3.0 s, HVAR fallTime = 0.19 s / standOff = 575 m, Tiny Tim
// fallTime = 0.50 s / standOff = 1170 m, strafe ground speed ratio = 0.49.
const rocketBase={
 type:'rocket',nation:'us',ammo:'HE',count:3,squadSize:9,payload:10,spdFactor:KNOT,
 altCruise:310,altAttack:490,altStrafeEnd:260,hop:0,preTime:3.0,aimTime:5.5,steadyTime:3.5,
 releaseAt:3.7,turnRate:11,strafeSpeedFactor:.49,standOff:575,flightTime:.19,
 firingDelay:3.5,minRadius:[57.5,34.5],innerRadius:[40.1,24.0],maxRadius:[135,88],
 innerPct:75,salvoTrail:85,horizontal:true
};
Object.assign(SQUADS,{
 'rk-midway-hvar':{...rocketBase,carrier:'中途岛',name:'F8F 熊猫',nation:'us',ammo:'HE',
  hp:1590,cruise:176,minSpd:146,maxSpd:216,count:3,squadSize:9,payload:10,weapon:'HVAR 127 mm',
  damage:2000,penetration:33.5,burn:7,firingDelay:3.5,preTime:3.0,steadyTime:3.5,releaseAt:3.7,
  altAttack:490,altStrafeEnd:250,strafeSpeedFactor:.49,standOff:575,flightTime:.19,
  minRadius:[57.5,34.5],innerRadius:[40.1,24.0],maxRadius:[135,88],
  innerPct:75,salvoTrail:85,horizontal:true},
 'rk-midway-tim':{...rocketBase,carrier:'中途岛',name:'F8F 熊猫 · 小蒂姆',nation:'us',ammo:'HE',
  hp:1660,cruise:176,minSpd:146,maxSpd:216,count:3,squadSize:9,payload:3,weapon:'Tiny Tim',
  damage:5400,penetration:68.5,burn:33,firingDelay:5.0,preTime:3.0,steadyTime:3.4,releaseAt:3.6,
  hop:140,altAttack:760,altStrafeEnd:420,strafeSpeedFactor:.49,standOff:1170,flightTime:.50,
  minRadius:[57.5,23.0],innerRadius:[45.6,18.2],
  maxRadius:[135,68],innerPct:75,salvoTrail:47,horizontal:true},
 'rk-richthofen':{...rocketBase,carrier:'里希特霍芬',name:'Me 155G',nation:'de',ammo:'AP',
  hp:1440,cruise:172,minSpd:142,maxSpd:212,count:3,squadSize:9,payload:4,weapon:'Panzerbrechend 2 L/4.8',
  damage:3100,penetration:277,threshold:25,ricoStart:45,ricoAlways:70,firingDelay:1.5,preTime:1.5,steadyTime:2.6,releaseAt:3.0,
  altAttack:360,altStrafeEnd:210,strafeSpeedFactor:.49,standOff:520,flightTime:.18,
  minRadius:[59.0,20.7],innerRadius:[24.6,8.6],maxRadius:[138,62],
  innerPct:66,salvoTrail:35,horizontal:true},
 'rk-hakuryu':{...rocketBase,carrier:'白龙',name:'A8M 陆风',nation:'jp',ammo:'HE',
  hp:1510,cruise:165,minSpd:135,maxSpd:205,count:3,squadSize:9,payload:6,weapon:'Type 5 No. 6 Mk. 9',
  damage:3150,penetration:30.5,burn:14,firingDelay:4.0,preTime:3.0,steadyTime:3.5,releaseAt:3.7,
  altAttack:510,altStrafeEnd:270,strafeSpeedFactor:.49,standOff:620,flightTime:.24,
  minRadius:[53.0,31.8],innerRadius:[35.6,21.3],maxRadius:[125,82],
  innerPct:50,salvoTrail:44,horizontal:false},
 'rk-audacious':{...rocketBase,carrier:'大胆',name:'飞龙',nation:'uk',ammo:'HE',
  hp:2280,cruise:140,minSpd:110,maxSpd:180,count:3,squadSize:9,payload:12,weapon:'RP-3 60 lb No2 Mk.I',
  damage:2350,penetration:28,burn:9,firingDelay:3.0,preTime:3.0,steadyTime:3.5,releaseAt:3.7,
  altAttack:420,altStrafeEnd:230,strafeSpeedFactor:.49,standOff:560,flightTime:.24,
  minRadius:[66.5,39.9],innerRadius:[48.5,29.1],maxRadius:[152,98],
  innerPct:75,salvoTrail:83,horizontal:false},
 'rk-nakhimov':{...rocketBase,carrier:'纳希莫夫',name:'拉-9',nation:'su',ammo:'HE',
  hp:1090,cruise:168,minSpd:138,maxSpd:208,count:8,squadSize:8,payload:4,weapon:'S-21',
  damage:4050,penetration:40.9,burn:22,firingDelay:5.0,preTime:3.0,steadyTime:3.4,releaseAt:3.6,
  altAttack:680,altStrafeEnd:370,strafeSpeedFactor:.49,standOff:920,flightTime:.42,
  minRadius:[120.0,45.0],innerRadius:[59.4,25.1],maxRadius:[230,108],
  innerPct:50,salvoTrail:34,horizontal:true}
});

const beltArmor={
 yamato:{belt:410,upper:57,ends:32,super:19,citadel:true},
 salem:{belt:152,upper:30,ends:27,super:19,citadel:true},
 shimakaze:{belt:19,upper:19,ends:19,super:13,citadel:false}
};

function rocketAttackSpeedFactor(s){return .62;}
function rocketStrafeDistance(s,speed){return speed*s.strafeSpeedFactor*s.firingDelay+s.standOff;}
function rocketTravelTo(s,t){
 // Smooth speed compression from 1.0x cruise down to rocketAttackSpeedFactor during preTime.
 const low=rocketAttackSpeedFactor(s);
 return t-(1-low)*rampArea(t,s.preTime);
}
function rocketPath(s,t,initial=s.altCruise){
 const low=rocketAttackSpeedFactor(s);
 const u=clamp(t/s.preTime,0,1);
 const speed=1-(1-low)*smooth01(u);
 const travel=rocketTravelTo(s,t);
 let altitude;
 if(s.hop>0&&t<s.preTime){
  // Tiny Tim rockets perform a brief climb hop before settling into the strafe glide.
  const crest=s.preTime*.42;
  if(t<crest)altitude=lerp(initial,initial+s.hop,smooth01(t/crest));
  else altitude=lerp(initial+s.hop,s.altAttack,smooth01((t-crest)/(s.preTime-crest)));
 }else{
  altitude=lerp(initial,s.altAttack,smooth01(u));
 }
 return {altitude,speed,travel};
}
function plannedRocket(s,speed){
 const travel=rocketTravelTo(s,s.releaseAt)*speed;
 const sightDist=rocketStrafeDistance(s,speed);
 return {distance:travel+sightDist,seconds:s.releaseAt+s.firingDelay+s.flightTime};
}
function setupRocketPass(range){
 const s=squad(),speed=s.cruise*s.spdFactor;
 G.approach=$('approachSel').value;
 const fixed={bow:Math.PI,stern:0,cross:-Math.PI/2};
 G.shipHeading=G.approach==='random'?(Math.random()*Math.PI*2-Math.PI):fixed[G.approach];
 const targetSpeed=fwd(G.shipHeading).multiplyScalar(shipSpeedKn()*KNOT);
 const planned=plannedRocket(s,speed);
 const r=fwd(0).multiplyScalar(planned.distance).addScaledVector(targetSpeed,-planned.seconds);
 const v=fwd(0).multiplyScalar(speed).sub(targetSpeed);
 const a=v.lengthSq(),b=r.dot(v),c=r.lengthSq()-range*range;
 G.demoDive=range?Math.max(0,(-b+Math.sqrt(Math.max(0,b*b-a*c)))/a):1.4;
 G.demoRelease=G.demoDive+s.releaseAt;
 G.planePos.set(0,G.alt,-(planned.distance+speed*G.demoDive));
 G.shipPos.copy(targetSpeed).multiplyScalar(-(planned.seconds+G.demoDive));
 G.initialDistance=G.shipPos.clone().sub(G.planePos).setY(0).length();
 G.boundary=Math.max(5200,G.initialDistance*1.25+2000,Math.abs(G.planePos.z)+1800);
 G.rocketLock=null;
 G.mgTimer=0;
 clearMgTracers();
}
// Pooled 3D golden machine-gun tracer streaks for Update 0.10.5 strafe telegraph.
const MG_MAX=48;
const mgPos=new Float32Array(MG_MAX*6);
const mgGeo=new THREE.BufferGeometry();
mgGeo.setAttribute('position',new THREE.BufferAttribute(mgPos,3));
const mgLines=new THREE.LineSegments(mgGeo,new THREE.LineBasicMaterial({
 color:0xffc64a,transparent:true,opacity:.78,blending:THREE.AdditiveBlending,depthWrite:false
}));
mgLines.frustumCulled=false;mgLines.renderOrder=8;scene.add(mgLines);
const mgBolts=Array.from({length:MG_MAX},()=>({active:false,from:new THREE.Vector3(),to:new THREE.Vector3(),u:0,du:0}));
function clearMgTracers(){
 mgBolts.forEach(b=>b.active=false);
 mgPos.fill(0);mgGeo.attributes.position.needsUpdate=true;
}
function spawnMgTracer(from,to){
 for(let i=0;i<MG_MAX;i++){
  const b=mgBolts[i];
  if(!b.active){
   b.active=true;b.from.copy(from);b.to.copy(to);b.u=0;
   b.du=1/clamp(from.distanceTo(to)/1900,.14,.38);
   return;
  }
 }
}
function tickMgTracers(dt){
 let any=false;
 for(let i=0;i<MG_MAX;i++){
  const b=mgBolts[i],o=i*6;
  if(!b.active){mgPos[o]=mgPos[o+1]=mgPos[o+2]=mgPos[o+3]=mgPos[o+4]=mgPos[o+5]=0;continue;}
  b.u+=b.du*dt;
  if(b.u>=1.18){b.active=false;mgPos[o]=mgPos[o+1]=mgPos[o+2]=mgPos[o+3]=mgPos[o+4]=mgPos[o+5]=0;continue;}
  any=true;
  const head=Math.min(1,b.u),tail=Math.max(0,b.u-.085);
  mgPos[o]=lerp(b.from.x,b.to.x,tail);mgPos[o+1]=lerp(b.from.y,b.to.y,tail);mgPos[o+2]=lerp(b.from.z,b.to.z,tail);
  mgPos[o+3]=lerp(b.from.x,b.to.x,head);mgPos[o+4]=lerp(b.from.y,b.to.y,head);mgPos[o+5]=lerp(b.from.z,b.to.z,head);
 }
 mgLines.visible=any;
 if(any)mgGeo.attributes.position.needsUpdate=true;
}

function flyRocket(dt,speed){
 const s=squad();
 if(G.phase==='strafe'){
  // Locked nose-down strafe glide descending toward the locked impact zone.
  const u=clamp((G.phaseT+dt)/s.firingDelay,0,1);
  G.alt=lerp(s.altAttack,s.altStrafeEnd||72,smooth01(u));
  G.pitch=lerp(G.pitch,.19,1-Math.exp(-dt*7));
  return speed*s.strafeSpeedFactor*dt;
 }
 const t=diveTime();
 const prev=rocketPath(s,t,G.diveStart);
 const next=rocketPath(s,t+dt,G.diveStart);
 G.alt=next.altitude;
 const dy=next.altitude-prev.altitude;
 const dx=Math.max(1,speed*(next.travel-prev.travel));
 const targetPitch=G.phase==='aim'?.14:clamp(Math.atan2(-dy,dx),-.26,.28);
 G.pitch=lerp(G.pitch,targetPitch,1-Math.exp(-dt*7));
 return speed*(next.travel-prev.travel);
}
function focusRocket(dt){
 const s=squad();
 const keyTurn=Math.abs(G.keyRoll||0);
 const mouseTurn=Math.abs(G.mouseRoll||0);
 // Smooth tracking narrows the rocket ellipse; hard A/D turns bloom it.
 const penalty=.65*keyTurn+.14*Math.max(0,mouseTurn-.45);
 G.focus=clamp(G.focus+dt*(1/s.steadyTime-penalty),0,1);
 G.acc=G.focus;
}
function rocketCountdown(){
 const s=squad(),speed=G.speedKn*s.spdFactor;
 const planned=plannedRocket(s,speed),dir=fwd(G.heading);
 const v=fwd(G.shipHeading).multiplyScalar(liveShipSpeedKn()*KNOT);
 const delta=G.shipPos.clone().sub(G.planePos).setY(0)
  .addScaledVector(v,planned.seconds).addScaledVector(dir,-planned.distance);
 const closing=dir.clone().multiplyScalar(speed).sub(v);
 const seconds=delta.dot(closing)/closing.lengthSq();
 return {seconds,cross:delta.addScaledVector(closing,-seconds).dot(lateral(G.heading))};
}
function rocketSolution(){
 if(G.phase==='strafe'&&G.rocketLock){
  const lock=G.rocketLock;
  const rem=Math.max(0,squad().firingDelay-G.phaseT)+squad().flightTime;
  const target=G.shipPos.clone().addScaledVector(fwd(G.shipHeading),liveShipSpeedKn()*KNOT*rem).setY(deckHeight());
  const delta=target.clone().sub(lock.center);
  return {...lock,target,fall:rem,cross:delta.dot(lock.right),along:delta.dot(lock.dir),
   lead:liveShipSpeedKn()*KNOT*rem,locked:true};
 }
 const s=squad(),speed=G.speedKn*s.spdFactor,dir=fwd(G.heading),right=lateral(G.heading);
 const active=attacking(),t=active?diveTime():0;
 const release=active?Math.max(s.preTime,t):s.releaseAt;
 const untilFire=(release-t)+s.firingDelay+s.flightTime;
 const preDist=(rocketTravelTo(s,release)-rocketTravelTo(s,t))*speed;
 const distance=preDist+rocketStrafeDistance(s,speed);
 const center=G.planePos.clone().addScaledVector(dir,distance).setY(deckHeight());
 const target=G.shipPos.clone().addScaledVector(fwd(G.shipHeading),liveShipSpeedKn()*KNOT*untilFire).setY(deckHeight());
 const delta=target.clone().sub(center);
 const [width,length]=s.minRadius.map((r,i)=>lerp(s.maxRadius[i],r,G.acc));
 const [innerWidth,innerLength]=s.innerRadius.map((r,i)=>r*(i?length/s.minRadius[1]:width/s.minRadius[0]));
 const impactAngle=Math.atan2(s.altAttack,s.standOff)*180/Math.PI;
 return {center,target,dir,right,width,length,innerWidth,innerLength,distance,fall:s.firingDelay+s.flightTime,
  impactAngle,cross:delta.dot(right),along:delta.dot(dir),
  lead:liveShipSpeedKn()*KNOT*(s.firingDelay+s.flightTime),locked:false};
}
function startRocketStrafe(){
 const s=squad(),shot=rocketSolution();
 const alive=planeMeshes.filter((_,i)=>!G.planeHp||G.planeHp[i]>0);
 if(!alive.length)return;
 // Lock the aiming ellipse onto the exact water point; steering locks & planes gain AA immunity.
 G.rocketLock={
  center:shot.center.clone(),dir:shot.dir.clone(),right:shot.right.clone(),
  width:shot.width,length:shot.length,innerWidth:shot.innerWidth,innerLength:shot.innerLength,
  distance:shot.distance,impactAngle:shot.impactAngle,accuracy:G.acc,heading:G.heading,
  speed:G.speedKn*s.spdFactor
 };
 G.phase='strafe';G.phaseT=0;G.mgTimer=0;G.messageTime=0;
 G.roll=0;G.keyRoll=0;G.mouseRoll=0;G.mouseTurn=0;G.turnInput=0;G.yawRate=0;
 showMsg('机枪扫射锁定 · '+s.firingDelay.toFixed(1)+' s 后齐射火箭',Math.min(1.5,s.firingDelay));
 beep(780,.10,'sawtooth',.04);
 playVoice('strafe',2);
}
function updateRocketStrafe(dt){
 const s=squad(),lock=G.rocketLock;
 if(!lock)return;
 G.mgTimer-=dt;
 if(G.mgTimer<=0){
  G.mgTimer=.045;
  const alive=planeMeshes.filter((_,i)=>!G.planeHp||G.planeHp[i]>0);
  for(const plane of alive){
   for(const side of [-1,1]){
    const from=plane.localToWorld(new THREE.Vector3(side*2.6,-.3,4.2));
    const a=Math.random()*Math.PI*2,r=Math.sqrt(Math.random());
    const hit=lock.center.clone()
     .addScaledVector(lock.right,Math.sin(a)*r*lock.width*.94)
     .addScaledVector(lock.dir,Math.cos(a)*r*lock.length*.94)
     .setY(1.2);
    spawnMgTracer(from,hit);
    // Walk white foamy water-splash plumes across the locked ellipse like WoWS PC.
    spawnP(hit.x,1.5,hit.z,(Math.random()-.5)*10,28+Math.random()*22,(Math.random()-.5)*10,.42,.93,.98,1,54);
    spawnP(hit.x+(Math.random()-.5)*8,1.2,hit.z+(Math.random()-.5)*8,(Math.random()-.5)*14,14+Math.random()*12,(Math.random()-.5)*14,.55,.88,.96,1,24);
   }
  }
  if(typeof playMgBurst==='function')playMgBurst();
 }
 if(G.phaseT+1e-8>=s.firingDelay)launchRockets();
}
function sampleRocket(lock,s,slotIdx=0,random=Math.random){
 const a=random()*2*Math.PI;
 // WoWS two-ring GameParams dispersion + ripple firing salvo trail along flight axis.
 const inCore=random()*100<(s.innerPct??66);
 let rx,rz;
 if(inCore){
  const r=Math.sqrt(random());
  rx=lock.innerWidth*r;rz=lock.innerLength*r;
 }else{
  const u=Math.sqrt(random());
  rx=lerp(lock.innerWidth,lock.width,u);rz=lerp(lock.innerLength,lock.length,u);
 }
 const frac=s.payload>1?(slotIdx/(s.payload-1)-.5):0;
 const trailOff=frac*(s.salvoTrail||0)*.5;
 return lock.center.clone().addScaledVector(lock.dir,Math.cos(a)*rz+trailOff)
  .addScaledVector(lock.right,Math.sin(a)*rx);
}
function launchRockets(){
 const s=squad(),lock=G.rocketLock;
 const alive=planeMeshes.filter((_,i)=>!G.planeHp||G.planeHp[i]>0);
 if(!alive.length||!lock)return;
 const total=alive.length*s.payload;
 const volley={total,hits:0,damage:0,fires:0,citadels:0,impacts:[],shot:{...lock,fall:s.flightTime},
  height:G.alt,heading:lock.heading,accuracy:lock.accuracy,releaseTime:G.time,isRocket:true};
 G.releaseHeading=lock.heading;
 G.releaseCenter=lock.center.clone();
 G.releaseTime=s.flightTime;
 G.fired=total;
 G.following=$('follow').checked;
 alive.forEach(plane=>{
  const rack=plane.userData.payload;
  for(let i=0;i<s.payload;i++){
   const wingSide=i%2===0?-1:1;
   const slot=Math.floor(i/2);
   const start=plane.localToWorld(new THREE.Vector3(wingSide*(2.4+slot*.55),-1.1,.8));
   const end=sampleRocket(lock,s,i);
   const grp=new THREE.Group();
   const body=cyl(.24,.28,3.2,std(s.ammo==='AP'?0x566470:0x4b564a,.45,.55),0,0,0,8);
   body.rotation.x=Math.PI/2;grp.add(body);
   const flame=new THREE.Mesh(new THREE.SphereGeometry(.62,6,6),
    new THREE.MeshBasicMaterial({color:0xff9c38}));
   flame.position.z=-1.8;grp.add(flame);
   grp.position.copy(start);
   grp.lookAt(end);
   scene.add(grp);
   rockets.push({start,end,mesh:grp,pos:start.clone(),elapsed:0,flight:s.flightTime*(.88+Math.random()*.24),volley});
  }
  rack.visible=false;
 });
 G.phase='run';G.phaseT=0;G.messageTime=0;
 if(typeof playRocketSalvo==='function')playRocketSalvo();
 else noiseBurst(.35,.09,900);
 playVoice('drop_rocket',2);
}
function classifyRocket(s,key,loc,heading,random=Math.random){
 const d=TARGETS[key],armor=beltArmor[key];
 const station=loc.long/d.len+.5;
 // Shallow rocket trajectory projects the hull & superstructure profile slightly wider.
 const halfBeam=d.beam*.5*hullProfile(station)+(station>.14&&station<.86?7:2);
 if(station<0||station>1||Math.abs(loc.lat)>halfBeam)return 'miss';
 const midship=Math.abs(loc.long)<d.len*.30;
 const superHit=midship&&Math.abs(loc.lat)<d.beam*.32&&random()<.42;
 if(s.ammo==='HE'){
  const plate=superHit?armor.super:midship?armor.upper:armor.ends;
  return s.penetration>=plate?'pen':'shatter';
 }
 // AP rockets: horizontal angle vs. the ship's side belt (GameParams PGPR005: 45°/70°).
 const sinAngle=Math.abs(Math.sin(heading-G.shipHeading));
 const offNormal=Math.acos(clamp(sinAngle,0,1))*180/Math.PI;
 const ricoStart=s.ricoStart??45,ricoAlways=s.ricoAlways??60;
 if(offNormal>=ricoAlways)return 'bounce';
 if(offNormal>ricoStart&&random()<(offNormal-ricoStart)/(ricoAlways-ricoStart))return 'bounce';
 if(superHit)return armor.super/sinAngle<s.threshold?'over':'pen';
 if(!armor.citadel)return armor.belt/sinAngle<s.threshold?'over':'pen';
 const citadelZone=Math.abs(loc.long)<d.len*.27&&Math.abs(loc.lat)<d.beam*.42;
 if(citadelZone){
  const effBelt=armor.belt/sinAngle;
  if(effBelt<=s.penetration&&effBelt>=s.threshold)return 'citadel';
  if(effBelt>s.penetration)return 'shatter';
 }
 const sidePlate=midship?armor.upper:armor.ends;
 const eff=sidePlate/sinAngle;
 if(eff>s.penetration)return 'shatter';
 if(eff<s.threshold)return 'over';
 return 'pen';
}
function impactRocket(r){
 const v=r.volley,s=squad(),loc=shipLocal(r.end);
 const kind=classifyRocket(s,G.shipKey,loc,v.heading);
 v.impacts.push({...loc,kind});
 if(kind==='miss'){
  if(Math.random()<.55)burst(r.end.clone().setY(.4),18,18,.8,[.9,.97,1],38,1.5);
 }else{
  v.hits++;G.hits++;
  if(kind==='citadel')v.citadels++;
  addRibbon(kind,1);
  const ratio=bombResults[kind][1];
  const damage=Math.round(s.damage*ratio);
  if(damage>0&&G.shipHp>0){
   const before=G.shipHp;
   damageShip(damage,r.end,null,false);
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
  if(kind==='citadel'||Math.random()<.5){
   burst(r.end,kind==='citadel'?55:24,kind==='citadel'?32:22,.9,[1,.6,.22],24,1);
   fireball(r.end,kind==='citadel'?64:damage?38:18);
  }
 }
 if(v.impacts.length===v.total){
  G.shake=reduced?0:v.citadels?.52:v.hits?.32:.06;
  if(v.citadels)playCitadelSound();
  else noiseBurst(.52,.12,v.hits?440:780);
  if(G.sinking===0){
   if(v.citadels)playVoice('citadel',4);
   else if(v.fires)playVoice('fire',3);
   else if(v.hits)playVoice('hit',3);
   else playVoice('miss',2);
  }
  G.phase='result';G.phaseT=0;
  if(v.damage>0)spawnDmg(v.shot.center.clone().setY(deckHeight()+26),(v.citadels?'核心区 ':'')+'−'+fmt(v.damage),'');
  G.report=v;
  showRocketReport(v);
  if(typeof recordSessionResult==='function')recordSessionResult(v);
 }
}
function updateRockets(dt){
 tickMgTracers(dt);
 for(let i=rockets.length-1;i>=0;i--){
  const r=rockets[i];
  r.elapsed+=dt;
  const u=clamp(r.elapsed/r.flight,0,1);
  r.pos.lerpVectors(r.start,r.end,u);
  r.pos.y+=Math.sin(u*Math.PI)*3.5;
  r.mesh.position.copy(r.pos);
  if(Math.random()<.65)spawnP(r.pos.x,r.pos.y,r.pos.z,(Math.random()-.5)*4,2,(Math.random()-.5)*4,.32,1,.78,.42,-2);
  if(u===1){
   impactRocket(r);
   removeWeapon(r);rockets.splice(i,1);
  }
 }
}
function showRocketReport(v){
 showBombReport(v);
 const s=squad(),ship=TARGETS[G.shipKey],counts={};
 for(const p of v.impacts)counts[p.kind]=(counts[p.kind]||0)+1;
 const center=shipLocal(v.shot.center);
 const broadside=Math.abs(Math.sin(v.heading-G.shipHeading));
 let advice;
 if(counts.bounce)advice='入射角过小发生跳弹 · AP 火箭需垂直侧舷攻击';
 else if(counts.over&&G.shipKey==='shimakaze')advice='驱逐舰薄甲易过穿 · 改用 HE 火箭更有效';
 else if(counts.shatter&&s.ammo==='AP'&&G.shipKey==='yamato')advice='战列舰主装甲带过厚 · 瞄准上层建筑或改打巡洋舰';
 else if(Math.abs(center.long)>ship.len*.28)advice='提前量偏'+(center.long>0?'前':'后')+' '+fmt(Math.abs(center.long))+' m · 留意 '+s.firingDelay+' s 扫射延迟';
 else if(s.horizontal&&broadside<.55)advice='横向准星优先从侧舷进场以覆盖舰身';
 else if(!s.horizontal&&broadside>.55)advice='纵向准星优先从舰艏或舰艉进场';
 else if(v.accuracy<.75)advice='中心已对准 · 下次尽量直飞缩圈再扫射';
 else advice='提前量与角度准确 · '+s.weapon+' 覆盖良好';
 v.feedback=advice;
 $('impactAdvice').textContent=advice+' · 扫射延迟 '+s.firingDelay.toFixed(1)+' s';
}
function rocketCamera(pos,aim,dir,dt,portrait){
 // Keep camera close behind the fighters at a fixed ~34.5° depression to the
 // flight while framing the replay-verified 20° sight line at ~33% Y and the
 // fighters cleanly at ~69% Y above the bottom HUD bar across 0.86-2.33 km.
 const targetView=G.freeLook?0:G.phase==='pre'?.58:(G.phase==='aim'||G.phase==='strafe')?1:0;
 G.diveView=lerp(G.diveView,targetView,1-Math.exp(-dt*5.5));
 if(G.diveView>.001&&!G.freeLook){
  const shot=rocketSolution();
  const scale=portrait?1.32:1;
  const back=138*scale;
  const lift=96*scale;
  const eye=G.planePos.clone().addScaledVector(dir,-back);
  eye.y+=lift;
  const dz=Math.max(120,shot.distance+back);
  const dy=Math.max(80,eye.y-deckHeight());
  const sightAng=Math.atan2(dy,dz);
  const planeAng=Math.atan2(lift,back);
  const pitch=clamp((sightAng+planeAng)*.52,.38,.78);
  const look=eye.clone().addScaledVector(dir,520*Math.cos(pitch));
  look.y-=520*Math.sin(pitch);
  pos.lerp(eye,G.diveView);
  aim.lerp(look,G.diveView);
 }
}
function rocketGuidance(shot,assisted,click){
 const s=squad();
 if(G.phase==='strafe'){
  const rem=Math.max(0,s.firingDelay-G.phaseT);
  return '机枪扫射指示落点 · 航向锁定 · 免受防空伤害（'+rem.toFixed(1)+' s）';
 }
 if(G.phase==='cruise'){
  const orient=s.horizontal?'横向准星 · 推荐侧舷进场':'纵向准星 · 推荐舰艏/舰艉进场';
  if(!assisted)return click+'进入攻击 · '+orient;
  const timing=rocketCountdown();
  if(timing.seconds< -.25)return '已越过建议攻击点 · 重新调整航线';
  if(Math.abs(timing.cross)>TARGETS[G.shipKey].beam*.8){
   return (timing.cross>0?'向左':'向右')+'修正航线 · 横向偏差 '+fmt(Math.abs(timing.cross))+' m';
  }
  return timing.seconds>.25?'约 '+timing.seconds.toFixed(1)+' s 后进入攻击 · '+orient:'现在'+click+'开始攻击';
 }
 if(G.phase==='pre')return (s.hop?'爬升切入':'压低高度进入扫射航线')+' · 瞄准 '+fmt(G.acc*100)+'%';
 if(G.phase!=='aim')return '';
 if(!assisted)return '瞄准 '+fmt(G.acc*100)+'% · 按'+click+'开始 '+s.firingDelay.toFixed(1)+' s 机枪扫射';
 const across=Math.abs(shot.cross),along=Math.abs(shot.along);
 const hull=TARGETS[G.shipKey];
 if(across>Math.max(shot.width*.62,hull.beam*.55)){
  return (shot.cross>0?'向左':'向右')+'微调 '+fmt(across)+' m · 对准白色提前点';
 }
 if(along>Math.max(shot.length*.62,55))return shot.along>0?'提前点偏远 · 继续接近目标':'落点偏远 · 已越过提前点';
 if(s.ammo==='AP'&&Math.abs(Math.sin(G.heading-G.shipHeading))<.55)return '入射角偏小 · 尽量从侧舷 90° 打击核心区';
 if(G.acc<.55&&G.phaseT<s.aimTime*.55)return '保持直飞缩圈 · 等待绿色准星收束';
 return '现在'+click+'锁定扫射 · 目标将在 '+s.firingDelay.toFixed(1)+' s 内前移 '+fmt(shot.lead)+' m';
}
