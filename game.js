'use strict';

// Each exercise starts on a fresh approach. Meshes are reused across retries.
const G={
 started:false,paused:false,demo:false,mode:'torp',phase:'cruise',keys:{},
 planePos:new THREE.Vector3(),shipPos:new THREE.Vector3(),shipKey:'yamato',
 time:0,heading:0,alt:105,shipHeading:-Math.PI/2,turnInput:0
};
const formation=new THREE.Group(),fleets={},airframes={};
scene.add(formation);
let planeMeshes=[],shipMesh=null,torps=[],bombs=[],rockets=[];
const isDive=()=>SQUADS[G.mode].type==='dive';
const isRocket=()=>SQUADS[G.mode].type==='rocket';
const isTorp=()=>!isDive()&&!isRocket();
const attacking=()=>G.phase==='pre'||G.phase==='aim';
const fwd=h=>new THREE.Vector3(Math.sin(h),0,Math.cos(h));
const lateral=h=>new THREE.Vector3(Math.cos(h),0,-Math.sin(h));
const shipSpeedKn=()=>$('speedSel').value==='real'?TARGETS[G.shipKey].speed:Number($('speedSel').value);
const liveShipSpeedKn=()=>G.evade&&!G.demo&&G.shipSpeedKn!=null?G.shipSpeedKn:shipSpeedKn();
const squad=()=>SQUADS[G.mode];
const airborne=()=>G.started&&!G.paused;
const lane=(i,count)=>i-(count-1)*.5;

function rebuildFormation(){
 formation.clear();
 const s=squad();
 planeMeshes=airframes[G.mode]??=Array.from({length:s.count},()=>buildPlane(G.mode));
 planeMeshes.forEach((p,i)=>{
  const x=lane(i,s.count);
  const offsets=isTorp()?[x*29,0,-Math.abs(x)*6]:
   isRocket()?(s.count<=3?[[0,0,10],[-24,-1,-4],[24,-1,-4]][i]:[x*24,-Math.abs(x)*1.2,-Math.abs(x)*6]):
   [[0,0,12],[-26,-2,-6],[26,-2,-6],[-49,-5,-26],[49,-5,-26],[0,-6,-28]][i];
  p.position.fromArray(offsets);
  p.userData.offset=p.position.clone();
  p.userData.payload.visible=true;
  p.visible=true;
  p.rotation.set(0,0,0);
  formation.add(p);
 });
 G.planeHp=planeMeshes.map(()=>s.hp);
}
function rebuildShip(){
 if(shipMesh)scene.remove(shipMesh);
 shipMesh=fleets[G.shipKey]??=buildShip(G.shipKey);
 scene.add(shipMesh);
 const target=TARGETS[G.shipKey];
 G.shipMaxHp=G.shipHp=target.hp;
 water.dimensions.value.set(target.len,target.beam);
 shipMesh.userData.mainTurrets.forEach((m,i)=>m.rotation.y=i===2?Math.PI:0);
}
function setupTorpedoPass(s,range){
 // Extend the same broadside drill backwards in time. The target moves
 // during ingress too, so the selected distance is the initial separation.
 const run=s.arming+225;
 const fall=Math.sqrt(2*s.altAttack/55);
 const planeSpeed=s.cruise*s.spdFactor,shipSpeed=shipSpeedKn()*KNOT;
 const shortRelease=8.4;
 let z=(shortRelease+fall)*planeSpeed+run;
 let x=(shortRelease+fall+run/(s.torpSpeed*KNOT))*shipSpeed;
 const a=planeSpeed**2+shipSpeed**2,b=z*planeSpeed+x*shipSpeed;
 // On fast squadrons 5 km can be closer than the short reference setup.
 const extra=range?(Math.sqrt(b*b+a*(range*range-x*x-z*z))-b)/a:0;
 z+=planeSpeed*extra;x+=shipSpeed*extra;
 G.demoRelease=extra+shortRelease;
 G.demoDive=Math.max(0,extra+1.3);
 G.planePos.set(0,G.alt,-z);
 G.shipPos.set(x,0,0);
 G.initialDistance=Math.hypot(x,z);
 G.boundary=Math.max(4200,G.initialDistance+900);
}
function resetGame(){
 G.mode=$('modeSel').value;
 G.shipKey=$('targetSel').value;
 const s=squad();
 clearInput();
 const nominalKn=shipSpeedKn();
 Object.assign(G,{
  time:0,phase:'cruise',phaseT:0,acc:0,alt:s.altCruise,speedKn:s.cruise,heading:0,
  bank:0,pitch:0,focus:0,turnInput:0,boost:1,exhausted:false,cooling:0,boostUsed:false,
  shipHeading:-Math.PI/2,shipTurn:0,shipSpeedKn:nominalKn,
  evadeAI:{
   detected:false,detectAt:Infinity,side:Math.random()<.5?1:-1,
   tactic:Math.random()<.55?0:1,jukeDone:false,throttle:1,
   lastPhase:'cruise',diveReactAt:Infinity
  },
  shake:0,flakHitFlash:0,floodT:0,fires:[0,0,0,0],dotAcc:0,sinking:0,
  fired:0,hits:0,totalDamage:0,paused:false,following:false,report:null,
  message:'',messageTime:0,look:0,lookPitch:0
 });
 G.planeHp=Array(s.count).fill(s.hp);
 // Exact GameParams squadron reserve pool (e.g. Midway DB 12/3 -> 9 reserves; Hildebrand 6/6 & Nakhimov 8/8 -> 0).
 const flightPlanes=s.flightSize||s.count;
 const squadPlanes=s.squadSize||flightPlanes;
 G.reserves=Math.max(0,Math.round((squadPlanes/flightPlanes-1)*s.count));
 G.planesLost=0;
 const range=Number($('rangeSel').value);
 if(isTorp())setupTorpedoPass(s,range);
 else if(isRocket())setupRocketPass(range);
 else setupBombPass(range);
 $('hud').classList.toggle('diveMode',!isTorp());
 $('hud').classList.remove('flakHit');
 $('bombReport').hidden=true;
 $('bombSight').style.display='none';
 clearRibbons();
 clearFlakClouds();
 clearProjectiles();
 rebuildFormation();
 rebuildShip();
 pLife.fill(0);updateParticles(0);
 fireballs.forEach(f=>{f.t=0;f.s.material.opacity=0});
 dmgEls.splice(0).forEach(d=>d.el.remove());
 aaTimer=.8;flakTimer=.45;
 $('squadVal').textContent=s.name+' ×'+s.count;
 $('weaponName').textContent=isTorp()?s.weapon+' · '+s.torpSpeed+' 节 · '+s.arming+' m 解锁':
  isRocket()?s.ammo+' · '+s.weapon+' ×'+s.count*s.payload+' · '+s.firingDelay+' s 扫射':
  s.ammo+' · '+s.weapon+' ×'+s.count*s.payload;
 $('settle').style.display='none';
 $('msg').style.opacity='0';
 $('shipTagFill').style.width='100%';
 updateShip(0);
 updateFormation(0);
 resetView();
}
function showMsg(message,duration=1.4){
 G.message=message;
 G.messageTime=duration;
}
function tryAttackAction(){
 if(!airborne()||G.sinking>0)return;
 if(G.phase==='cruise'){
  G.phase='pre';G.phaseT=0;G.acc=0;G.focus=0;G.diveStart=G.alt;
  beep(620,.11,'sine',.045);
  playVoice('attack',1);
 }else if(G.phase==='pre'){
  showMsg('准备中 · 等准星变绿',.65);
 }else if(G.phase==='strafe'){
  showMsg('机枪扫射中 · 落点已锁定',.6);
 }else if(G.phase==='aim'){
  dropWeapons();
 }
}
function updatePhase(dt){
 const s=squad();
 const turn=Math.abs(G.turnInput);
 G.phaseT+=dt;
 G.messageTime=Math.max(0,G.messageTime-dt);
 if(isDive()&&attacking())focusDive(dt);
 if(isRocket()&&attacking())focusRocket(dt);
 if(G.phase==='strafe'){
  updateRocketStrafe(dt);
  return;
 }
 if(G.phase==='pre'){
  if(isTorp()){
   const aim=s.torpAim||torpAimProfiles.us;
   const keyTurn=Math.abs(G.keyRoll||0),mouseTurn=Math.abs(G.mouseRoll||0);
   const mouseScale=aim.mouseBloom/Math.max(.1,aim.keyBloom);
   const preBloom=(keyTurn+Math.max(0,mouseTurn-.05)*mouseScale)*aim.preBloom;
   G.acc=clamp(G.acc+(aim.preRate-preBloom)*dt,0,.38);
  }
  if(G.phaseT+1e-8>=s.preTime){
   G.phase='aim';G.phaseT=0;G.messageTime=0;
   beep(990,.15,'sine',.045);
  }
 }else if(G.phase==='aim'){
  if(isTorp()){
   const aim=s.torpAim||torpAimProfiles.us;
   const keyTurn=Math.abs(G.keyRoll||0),mouseTurn=Math.abs(G.mouseRoll||0);
   const bloom=Math.max(0,keyTurn-.035)*aim.keyBloom+Math.max(0,mouseTurn-.04)*aim.mouseBloom;
   G.acc=clamp(G.acc+(aim.aimRate-bloom)*dt,0,1);
  }
  if(G.phaseT+1e-8>=s.aimTime){
   G.phase='cruise';G.phaseT=0;G.acc=0;
   showMsg('攻击窗口结束 · 已拉起重组');
  }
 }
}

function entryPoint(){
 const s=squad();
 return G.planePos.clone().addScaledVector(fwd(G.heading),G.speedKn*s.spdFactor*fallTime()).setY(0);
}
function fallTime(){return Math.sqrt(2*G.alt/55)}
// The same lanes define the projected sight and the water-entry state.
// Only the small within-lane dispersion is randomized on release.
function torpedoSolution(){
 const s=squad(),aim=s.torpAim||torpAimProfiles.us,center=entryPoint(),side=lateral(G.heading);
 const spread=lerp(aim.maxSpread,aim.minSpread,G.acc),jitter=lerp(.027,.0015,G.acc);
 const lines=[];
 for(let i=0;i<s.count;i++){
  const n=lane(i,s.count);
  lines.push({origin:center.clone().addScaledVector(side,n*29),heading:G.heading+n*spread});
 }
 return {center,lines,jitter,spread};
}
// Estimate future target position at constant speed, without peeking at the AI.
function intercept(){
 const s=squad(),fall=fallTime(),v=fwd(G.shipHeading).multiplyScalar(liveShipSpeedKn()*KNOT);
 const target=G.shipPos.clone().addScaledVector(v,fall);
 const delta=target.clone().sub(G.planePos).setY(0);
 const distance=G.speedKn*s.spdFactor*fall;
 let travel=0;
 if(isTorp()){
  const speed=s.torpSpeed*KNOT;
  const a=v.lengthSq()-speed*speed,b=2*(delta.dot(v)-distance*speed),c=delta.lengthSq()-distance*distance;
  const disc=b*b-4*a*c;
  const roots=Math.abs(a)<1e-8?[-c/b]:disc<0?[]:[(-b-Math.sqrt(disc))/(2*a),(-b+Math.sqrt(disc))/(2*a)];
  travel=Math.min(...roots.filter(t=>t>=0&&Number.isFinite(t)));
  if(!Number.isFinite(travel)||travel*speed>s.torpRange)return null;
  target.addScaledVector(v,travel);
 }
 const rel=target.clone().sub(G.planePos);
 const angle=angDiff(Math.atan2(rel.x,rel.z),G.heading);
 return {target,angle,run:travel*(s.torpSpeed||0)*KNOT,fall,travel,along:rel.dot(fwd(G.heading))-distance};
}

// Closest broadside crossing on the current course. This keeps the cue
// stable when the torpedoes bracket the center but still intersect the hull.
function predictContact(delay=0){
 const s=squad(),d=TARGETS[G.shipKey];
 const forward=fwd(G.shipHeading),side=lateral(G.shipHeading);
 const velocity=forward.clone().multiplyScalar(liveShipSpeedKn()*KNOT);
 const atEntry=G.shipPos.clone().addScaledVector(velocity,fallTime()+delay);
 const rel=entryPoint().addScaledVector(fwd(G.heading),G.speedKn*s.spdFactor*delay).sub(atEntry);
 const speed=s.torpSpeed*KNOT;
 const delta=fwd(G.heading).multiplyScalar(speed).sub(velocity);
 const across=delta.dot(side);
 if(Math.abs(across)<1)return null;
 const t=-rel.dot(side)/across;
 const run=t*speed;
 if(t<=0||run>s.torpRange)return null;
 const offset=Math.abs(rel.addScaledVector(delta,t).dot(forward));
 const aim=s.torpAim||torpAimProfiles.us;
 const span=14.5*(s.count-1)+5+run*Math.max(0,lerp(aim.maxSpread,aim.minSpread,Math.min(1,G.acc+aim.aimRate*delay)));
 if(offset+span>d.len/2)return null;
 return run-speed*d.beam*.5/Math.abs(across)>=s.arming?'hit':'dud';
}
function ribbon(color,opacity){
 var geo=new THREE.BufferGeometry();
 geo.setAttribute('position',new THREE.Float32BufferAttribute(new Float32Array(12),3));
 geo.setIndex([0,1,2,1,3,2]);
 var m=new THREE.Mesh(geo,new THREE.MeshBasicMaterial({color:color,transparent:true,opacity:opacity,depthWrite:false,side:THREE.DoubleSide}));
 m.renderOrder=4;m.frustumCulled=false;scene.add(m);return m;
}
function setRibbon(mesh,origin,dir,perp,d0,d1,w0,w1,y){
 var p=mesh.geometry.attributes.position.array;
 var pts=[[d0,-w0],[d0,w0],[d1,-w1],[d1,w1]];
 for(var i=0;i<4;i++){
  p[i*3]=origin.x+dir.x*pts[i][0]+perp.x*pts[i][1];
  p[i*3+1]=y;p[i*3+2]=origin.z+dir.z*pts[i][0]+perp.z*pts[i][1];
 }
 mesh.geometry.attributes.position.needsUpdate=true;
}
const coneYellow=ribbon(0xffc247,.15),coneGreen=ribbon(0x55ffb6,.19);
const armDashes=Array.from({length:9},()=>ribbon(0xffd163,1));
const tracks=Array.from({length:8},()=>ribbon(0x7bffbb,.94));
const borders=[ribbon(0xb2eadb,.85),ribbon(0xb2eadb,.85)];
function updateAimVisuals(){
 const s=squad(), active=attacking(), preview=G.phase==='cruise';
 const show=G.started&&isTorp()&&(active||preview)&&!G.freeLook;
 coneYellow.visible=coneGreen.visible=show;
 armDashes.forEach(m=>m.visible=show&&active);
 tracks.forEach((m,i)=>m.visible=show&&active&&i<s.count);
 borders.forEach(m=>m.visible=show);
 if(!show)return;
 const solution=torpedoSolution();
 const dir=fwd(G.heading),side=lateral(G.heading);
 const edge=(s.count-1)*.5;
 const angle=solution.spread*edge+solution.jitter;
 const half=d=>Math.max(4,edge*29+5+Math.sin(angle)*d);
 const arm=s.arming*Math.cos(angle),range=s.torpRange*Math.cos(angle);
 const origin=solution.center;
 if(preview){
  // Cruise sight predicts the earliest release after a descent.
  const release=s.preTime+Math.sqrt(2*s.altAttack/55);
  origin.copy(G.planePos).setY(0).addScaledVector(dir,release*G.speedKn*s.spdFactor);
 }
 coneGreen.material.color.setHex(preview?0xe1edf5:G.phase==='pre'?0xffd266:0x5cffa2);
 coneGreen.material.opacity=preview?.09:.21;
 coneYellow.material.color.setHex(preview?0xe1edf5:0xffb942);
 coneYellow.material.opacity=preview?.05:.20;
 setRibbon(coneYellow,origin,dir,side,0,arm,half(0),half(arm),1);
 setRibbon(coneGreen,origin,dir,side,arm,range,half(arm),half(range),1);
 borders.forEach((m,i)=>{
  const sign=i===0?-1:1;
  m.material.color.copy(coneGreen.material.color);
  m.material.opacity=preview?.45:.9;
  setRibbon(m,origin.clone().addScaledVector(side,sign*half(0)),fwd(G.heading+sign*angle),side,0,s.torpRange,1.1,3,1.2);
 });
 if(preview)return;
 const width=half(arm)*2/armDashes.length;
 armDashes.forEach((m,i)=>{
  const p=origin.clone().addScaledVector(side,width*lane(i,armDashes.length));
  setRibbon(m,p,dir,side,arm-7,arm+7,.34*width,.34*width,1.7);
 });
 solution.lines.forEach((line,i)=>{
  tracks[i].material.color.copy(coneGreen.material.color);
  setRibbon(tracks[i],line.origin,fwd(line.heading),lateral(line.heading),s.arming,s.torpRange,1.8,3,1.4);
 });
}
function removeWeapon(item){
 if(item.wake){
  scene.remove(item.wake);
  item.wake.geometry.dispose();item.wake.material.dispose();
 }
 scene.remove(item.mesh);
 item.mesh.traverse(child=>{
  if(child.isMesh)child.geometry.dispose();
  if(child.material)child.material.dispose();
 });
}
function clearProjectiles(){
 [...torps,...bombs,...rockets].forEach(removeWeapon);
 torps=[];bombs=[];rockets=[];
 if(typeof clearMgTracers==='function')clearMgTracers();
}
function dropWeapons(){
 if(isRocket())return startRocketStrafe();
 if(isDive())return releaseBombs();
 const s=squad();
 const aliveIdx=planeMeshes.map((_,i)=>i).filter(i=>!G.planeHp||G.planeHp[i]>0);
 if(!aliveIdx.length)return;
 const volley={total:aliveIdx.length,resolved:0,hits:0,damage:0,duds:0,fires:0,floods:0,longs:[],lats:[],items:[]};
 const solution=torpedoSolution();
 const center=entryPoint();
 const fall=fallTime();
 G.fired=aliveIdx.length;
 G.releaseHeading=G.heading;
 G.releaseCenter=center;
 G.releaseTime=fall;
 G.following=$('follow').checked;
 for(const i of aliveIdx){
  const start=planeMeshes[i].userData.payload.getWorldPosition(new THREE.Vector3());
  const common={start,pos:start.clone(),elapsed:0,fall,volley};
  const line=solution.lines[i];
  const heading=line.heading+(Math.random()*2-1)*solution.jitter;
  const mesh=new THREE.Group();
  const body=cyl(.55,.55,8,std(0x7d888c,.38,.72),0,0,0,14);
  body.rotation.x=Math.PI/2;mesh.add(body);
  const tri=new THREE.Sprite(new THREE.SpriteMaterial({map:triTex,transparent:true,depthWrite:false}));
  tri.scale.set(8,8,1);tri.position.y=7;tri.visible=false;tri.renderOrder=9;mesh.add(tri);
  mesh.position.copy(start);mesh.rotation.y=heading;scene.add(mesh);
  const wake=new THREE.Mesh(new THREE.PlaneGeometry(12,190),
   new THREE.MeshBasicMaterial({map:wakeTex,transparent:true,opacity:.8,depthWrite:false}));
  wake.rotation.x=-Math.PI/2;wake.visible=false;wake.renderOrder=3;scene.add(wake);
  torps.push({...common,mesh,wake,tri,heading,origin:line.origin,state:'fall',run:0,
   armed:false,closest:Infinity,closeLong:0,closeLat:0});
  planeMeshes[i].userData.payload.visible=false;
 }
 G.phase='run';G.phaseT=0;G.messageTime=0;
 noiseBurst(.32,.055,1400);
 playVoice('drop_torp',2);
}
function fallTo(item,end,dt){
 item.elapsed+=dt;
 const u=Math.min(item.elapsed/item.fall,1);
 item.pos.lerpVectors(item.start,end,u);
 item.pos.y=.45+(item.start.y-.45)*(1-u*u);
 item.mesh.position.copy(item.pos);
 item.mesh.rotation.x=u*.39;
 return u===1;
}
function shipLocal(pos){
 const delta=pos.clone().sub(G.shipPos);
 return {long:delta.dot(fwd(G.shipHeading)),lat:-delta.dot(lateral(G.shipHeading))};
}
function damageShip(amount,pos,volley,display=true){
 amount=Math.min(amount,G.shipHp);
 G.shipHp-=amount;G.totalDamage+=amount;
 if(volley){volley.damage+=amount;volley.hits++;G.hits++;}
 if(display)spawnDmg(pos,'−'+fmt(amount),'');
 if(G.shipHp<=0&&G.sinking===0){
  G.sinking=.001;showMsg('击沉 '+TARGETS[G.shipKey].name+'！');
  addRibbon('sunk',1);playSunkHorn();
  playVoice('sunk',5);
  const at=G.shipPos.clone().setY(16);
  burst(at,240,60,2.4,[1,.55,.2],26,1);fireball(at,180);
  noiseBurst(1.6,.24,420);G.shake=reduced?0:1.2;
 }
}
function resolveVolleyItem(volley,long,lat,outcome){
 volley.resolved++;volley.longs.push(long);volley.lats.push(lat);
 if(volley.items)volley.items.push({kind:outcome||'miss',long,lat});
 if(volley.resolved<volley.total)return;
 const avg=a=>a.reduce((x,y)=>x+y,0)/a.length;
 const lo=avg(volley.longs),la=avg(volley.lats);
 const d=TARGETS[G.shipKey];
 let feedback='';
 if(volley.duds)feedback=volley.duds+' 枚未解锁 · 下次更早投放';
 else if(volley.hits===volley.total)feedback='全部命中 · 保持这个提前量';
 else if(Math.abs(lo)>d.len*.32)feedback=(lo>0?'偏向舰艏 · 减少提前量':'偏向舰艉 · 增加提前量')+' '+fmt(Math.abs(lo))+' m';
 else feedback='最近点偏'+(la>0?'右':'左')+'舷 '+fmt(Math.abs(la))+' m · 调整进场角度';
 G.report={...volley,feedback};
 G.phase='result';G.phaseT=0;
 const pills=(volley.items||[]).map((it,idx)=>{
  const zone=it.long>d.len*.18?'舰艏':it.long<-d.len*.18?'舰艉':'中段';
  const text=it.kind==='hit'?zone+'命中':it.kind==='dud'?'未解锁哑弹':(it.long>0?'偏艏 ':'偏艉 ')+fmt(Math.abs(it.long))+' m';
  return '<span class="torpPill '+it.kind+'">#'+(idx+1)+' '+text+'</span>';
 }).join('');
 const lostNote=G.planesLost?'　损机 '+G.planesLost+' 架':'';
 $('settle').innerHTML='<b>命中 '+volley.hits+' / '+volley.total+'</b>　直接伤害 '+fmt(volley.damage)+lostNote+'<br>'+feedback+(pills?'<div class="torpStrip">'+pills+'</div>':'');
 $('settle').style.display='block';
 if(G.sinking===0){
  if(volley.floods)playVoice('flood',3);
  else if(volley.hits)playVoice('hit_torp',3);
  else playVoice('miss',2);
 }
 if(typeof recordSessionResult==='function')recordSessionResult(G.report);
}
function updateTorps(dt){
 const d=TARGETS[G.shipKey],s=squad();
 for(let i=torps.length-1;i>=0;i--){
  const t=torps[i];
  if(t.state==='fall'){
   if(!fallTo(t,t.origin,dt))continue;
   t.state='run';t.wake.visible=true;
   burst(t.pos,42,17,1.1,[.9,.97,1],34,1);noiseBurst(.3,.07,1800);
  }else t.elapsed+=dt;
  t.run=Math.min((t.elapsed-t.fall)*s.torpSpeed*KNOT,s.torpRange);
  t.pos.copy(t.origin).addScaledVector(fwd(t.heading),t.run).setY(.45);

  if(!t.armed&&t.run>=s.arming){
   t.armed=true;if(t.tri)t.tri.visible=true;playTorpArmSound();
   burst(t.pos,16,9,0.7,[0.45,1,0.6],18,1);
  }
  t.mesh.position.copy(t.pos);t.mesh.rotation.set(0,t.heading,0);
  if(t.tri&&t.tri.visible)t.tri.position.y=8.5+Math.sin(G.time*6+t.run*0.02)*1.1;
  var wlen=Math.min(200,t.run*0.85+30);
  t.wake.scale.y=wlen/190;
  var back=fwd(t.heading).multiplyScalar(-wlen/2);
  t.wake.position.set(t.pos.x+back.x,0.45,t.pos.z+back.z);
  t.wake.rotation.z=t.heading+Math.PI;
  if(Math.random()<0.75)spawnP(t.pos.x,1.2,t.pos.z,(Math.random()-0.5)*4,3+Math.random()*4,(Math.random()-0.5)*4,
   0.9,0.92,0.98,1,7);
  var loc=shipLocal(t.pos);
  var dist=Math.hypot(loc.long,loc.lat);
  if(dist<t.closest){t.closest=dist;t.closeLong=loc.long;t.closeLat=loc.lat;}
  var hitHull=Math.abs(loc.long)<d.len/2&&Math.abs(loc.lat)<d.beam*.5*hullProfile(.5+loc.long/d.len)+.55;
  if(hitHull&&G.sinking===0){
   let outcome='dud';
   if(t.armed){
    outcome='hit';
    var dmg=s.damage*(1-d.tds);
    burst(new THREE.Vector3(t.pos.x,10,t.pos.z),190,52,2.0,[1,0.6,0.22],30,1.2);
    burst(new THREE.Vector3(t.pos.x,4,t.pos.z),160,42,2.1,[0.92,0.97,1],38,2.1);
    fireball(new THREE.Vector3(t.pos.x,16,t.pos.z),115);
    noiseBurst(0.9,0.30,520);G.shake=Math.max(G.shake,reduced?0:0.75);
    showMsg('鱼雷命中！');
    addRibbon('torp',1);
    damageShip(dmg,new THREE.Vector3(t.pos.x,26,t.pos.z),t.volley);
    if(Math.random()*100<s.flood&&G.sinking===0){
     G.floodT=30;if(t.volley)t.volley.floods++;
     addRibbon('flood',1);
     showMsg('命中并造成进水！');
    }
   }else{
    t.volley.duds++;addRibbon('dud',1);
    spawnDmg(new THREE.Vector3(t.pos.x,24,t.pos.z),'未解锁 · 哑弹','dud');
    showMsg('未解锁撞击——不爆炸！');
    burst(t.pos,50,20,1.1,[0.85,0.92,0.95],34,1);beep(190,0.3,'square',0.05);
   }
   resolveVolleyItem(t.volley,loc.long,loc.lat,outcome);
   removeWeapon(t);torps.splice(i,1);continue;
  }
  var passedShip=(G.shipPos.x-t.pos.x)*Math.sin(t.heading)+(G.shipPos.z-t.pos.z)*Math.cos(t.heading)<-260;
  if(t.run>=s.torpRange||(t.run>250&&(passedShip||(t.closest<1100&&dist>t.closest+620)))){
   resolveVolleyItem(t.volley,t.closeLong,t.closeLat,'miss');
   removeWeapon(t);torps.splice(i,1);
  }
 }
}
function updateDoT(dt){
 if(G.sinking>0)return;
 var dps=0;
 if(G.floodT>0){G.floodT-=dt;dps+=G.shipMaxHp*0.0025;}
 for(let i=0;i<G.fires.length;i++){
  if(G.fires[i]<=0)continue;
  G.fires[i]=Math.max(0,G.fires[i]-dt);dps+=G.shipMaxHp*.003;
  if(Math.random()<dt*15){
   const p=G.shipPos.clone().addScaledVector(fwd(G.shipHeading),(i-1.5)*TARGETS[G.shipKey].len*.24);
   spawnP(p.x,deckHeight()+5,p.z,1,15,1,1.1,1,.32,.06,-5);
  }
 }
 if(dps<=0)return;
 G.dotAcc+=dps*dt;
 if(G.dotAcc>=G.shipMaxHp*0.0025){
  var amt=G.dotAcc;G.dotAcc=0;
  damageShip(amt,new THREE.Vector3(G.shipPos.x,34,G.shipPos.z),null);
 }
}
function evadeControl(d,distPlane){
 const ai=G.evadeAI;
 const detectRange=10000; // GameParams aircraft visibilityFactor = 10 km for all carrier planes
 if(!ai.detected){
  if(distPlane<=detectRange&&!Number.isFinite(ai.detectAt)){
   ai.detectAt=G.time+(G.shipKey==='shimakaze'?.35:G.shipKey==='salem'?.45:.55);
  }
  if(G.time<ai.detectAt){ai.throttle=1;return 0;}
  ai.detected=true;
  if(!isTorp()){
   // Against dive bombers, pick the quicker turn to get broadside unless dead-on.
   const dPlus=Math.abs(angDiff(G.heading+Math.PI/2,G.shipHeading));
   const dMinus=Math.abs(angDiff(G.heading-Math.PI/2,G.shipHeading));
   if(Math.abs(dPlus-dMinus)>.22)ai.side=dPlus<dMinus?1:-1;
  }
  showMsg('目标已发现编队 · 主动规避',1.5);
 }
 // Notice when the squadron commits to an attack run or machine-gun strafe.
 const committed=attacking()||G.phase==='strafe';
 if(committed&&ai.lastPhase==='cruise')ai.diveReactAt=G.time+.45;
 if(!committed&&ai.lastPhase!=='cruise'){ai.diveReactAt=Infinity;ai.jukeDone=false;}
 ai.lastPhase=G.phase;
 const reactingToDive=committed&&G.time>=ai.diveReactAt;
 const closerHeading=(a,b)=>Math.abs(angDiff(a,G.shipHeading))<=Math.abs(angDiff(b,G.shipHeading))?a:b;
 if(isRocket()){
  const s=squad();
  // Horizontal-ellipse rockets (US/DE/RU) hate angled bow/stern; vertical-ellipse (JP/UK) hate broadside.
  const toPlane=Math.atan2(G.planePos.x-G.shipPos.x,G.planePos.z-G.shipPos.z);
  const goal=s.horizontal?closerHeading(toPlane,toPlane+Math.PI):(G.heading+ai.side*Math.PI/2);
  if(G.phase==='strafe'){
   // Machine guns reveal the exact locked impact zone — slam brakes & rudder to dodge!
   ai.throttle=G.shipKey==='shimakaze'?.38:G.shipKey==='salem'?.48:.65;
   return clamp(angDiff(goal,G.shipHeading)*3.0,-1,1);
  }
  ai.throttle=reactingToDive?(G.shipKey==='shimakaze'?.52:G.shipKey==='salem'?.64:.78):1;
  return clamp(angDiff(goal,G.shipHeading)*2.4,-1,1);
 }
 if(isTorp()){
  const active=torps.find(t=>t.state==='run');
  if(active){
   // Comb parallel to incoming torpedoes (bow-in or stern-out, whichever is closer).
   const goal=closerHeading(active.heading,active.heading+Math.PI);
   ai.throttle=G.shipKey==='shimakaze'?.55:G.shipKey==='salem'?.65:.78;
   return clamp(angDiff(goal,G.shipHeading)*2.6,-1,1);
  }
  // Turn bow-in or kite stern-out as soon as torpedo bombers are spotted.
  const toPlane=Math.atan2(G.planePos.x-G.shipPos.x,G.planePos.z-G.shipPos.z);
  const bowErr=Math.abs(angDiff(toPlane,G.shipHeading));
  const sternErr=Math.abs(angDiff(toPlane+Math.PI,G.shipHeading));
  const preferBow=Math.abs(bowErr-sternErr)<.28?ai.tactic===0:bowErr<sternErr;
  const goal=preferBow?toPlane:toPlane+Math.PI;
  ai.throttle=reactingToDive?(G.shipKey==='shimakaze'?.48:G.shipKey==='salem'?.60:.74):1;
  return clamp(angDiff(goal,G.shipHeading)*2.4,-1,1);
 }
 // Against dive bombers: swing perpendicular (broadside) immediately on detection,
 // then throw a human speed cut or counter-rudder juke once the planes commit to dive.
 const goal=G.heading+ai.side*Math.PI/2;
 if(reactingToDive){
  if(!ai.jukeDone&&G.shipKey!=='yamato'&&Math.abs(angDiff(goal,G.shipHeading))<.34){
   ai.side=-ai.side;
   ai.jukeDone=true;
  }
  const brake=G.shipKey==='shimakaze'?.45:G.shipKey==='salem'?.56:.72;
  ai.throttle=ai.tactic===0?brake:1;
 }else{
  ai.throttle=1;
 }
 return clamp(angDiff(G.heading+ai.side*Math.PI/2,G.shipHeading)*2.4,-1,1);
}
function updateShip(dt){
 var d=TARGETS[G.shipKey];
 if(G.sinking>0){
  G.sinking+=dt;
  shipMesh.position.set(G.shipPos.x,-G.sinking*1.55,G.shipPos.z);
  shipMesh.rotation.set(G.sinking*0.016,G.shipHeading,G.sinking*0.05);
  if(Math.random()<dt*22)burst(new THREE.Vector3(G.shipPos.x+(Math.random()-0.5)*d.len*0.5,5,G.shipPos.z+(Math.random()-0.5)*d.len*0.5),
   26,20,1.6,[0.9,0.96,0.98],30,1);
  return;
 }
 const nominalKn=shipSpeedKn();
 /* 躲避 AI：发现编队后按机种主动转向与变速规避 */
 var desiredTurn=0;
 var distPlane=G.planePos.distanceTo(G.shipPos);
 const returning=Math.hypot(G.shipPos.x,G.shipPos.z)>G.boundary*.82&&G.phase!=='result';
 if(returning){
  const toCenter=Math.atan2(-G.shipPos.x,-G.shipPos.z);
  desiredTurn=clamp(angDiff(toCenter,G.shipHeading),-1,1);
  if(G.evadeAI)G.evadeAI.throttle=1;
 }else if(G.evade&&!G.demo){
  desiredTurn=evadeControl(d,distPlane);
 }
 /* 转向率=v/R 须用实际航速（旧版用名义航速+1.15倍，掉速后半径缩到约一半、大和能以5.3°/s持续转）；舵效 rudder 为满舵时间，tau=rudder/3 使约22s达满舵（旧版 tau=rudder/10 约7s满舵过快） */
 const maxTurnRate=G.shipSpeedKn*KNOT/d.turnR;
 G.shipTurn=lerp(G.shipTurn,desiredTurn*maxTurnRate,1-Math.exp(-dt/(d.rudder/3)));
 if(G.evade&&!G.demo){
  const turnFrac=maxTurnRate>1e-5?Math.min(1,Math.abs(G.shipTurn)/maxTurnRate):0;
  const bleed=1-turnFrac*(G.shipKey==='shimakaze'?.14:G.shipKey==='salem'?.18:.22);
  const targetKn=nominalKn*(G.evadeAI?G.evadeAI.throttle:1)*bleed;
  const accelTau=G.shipKey==='shimakaze'?2.8:G.shipKey==='salem'?5.2:9.0;
  const tau=targetKn<G.shipSpeedKn?accelTau*.72:accelTau;
  G.shipSpeedKn=lerp(G.shipSpeedKn,targetKn,1-Math.exp(-dt/tau));
 }else{
  G.shipSpeedKn=nominalKn;
 }
 var speedKn=G.shipSpeedKn;
 G.shipHeading+=G.shipTurn*dt;
 G.shipPos.add(fwd(G.shipHeading).multiplyScalar(speedKn*KNOT*dt));
 shipMesh.position.set(G.shipPos.x,Math.sin(G.time*0.55)*0.55,G.shipPos.z);
 shipMesh.rotation.set(Math.sin(G.time*0.42)*0.006,G.shipHeading,clamp(-G.shipTurn*2.4,-0.05,0.05)+Math.sin(G.time*0.5)*0.007);
 /* 主炮塔跟踪编队（转动 + 炮管俯仰） */
 if(shipMesh.userData.mainTurrets){
  var bearing=Math.atan2(G.planePos.x-G.shipPos.x,G.planePos.z-G.shipPos.z);
  var localB=angDiff(bearing,G.shipHeading);
  var pitch=clamp(Math.atan2(Math.max(G.alt-16,0),Math.max(distPlane,120)),0.02,0.34);
  shipMesh.userData.mainTurrets.forEach(function(tur,ti){
   var cur=tur.rotation.y;
   tur.rotation.y=cur+angDiff(localB,cur)*Math.min(1,dt*(0.55+ti*0.12));
   if(tur.userData.barrelPivot)tur.userData.barrelPivot.rotation.x=-pitch;
  });
 }

 /* 艏浪水花 */
 if(Math.random()<dt*30&&speedKn>12){
  var bow=G.shipPos.clone().add(fwd(G.shipHeading).multiplyScalar(d.len*0.46));
  spawnP(bow.x+(Math.random()-0.5)*d.beam,1.4,bow.z+(Math.random()-0.5)*d.beam,
   (Math.random()-0.5)*9,4+Math.random()*6,(Math.random()-0.5)*9,1.1,0.93,0.98,1,15);
 }
 /* 持续火情烟 */
 if(G.shipHp<G.shipMaxHp*0.55&&Math.random()<dt*18){
  spawnP(G.shipPos.x+(Math.random()-0.5)*d.len*0.4,20+Math.random()*10,G.shipPos.z+(Math.random()-0.5)*d.len*0.4,
   (Math.random()-0.5)*4,13+Math.random()*8,(Math.random()-0.5)*4,2.2,0.16,0.15,0.15,-3);
 }
}
var aaTimer=0,flakTimer=0;
// Exact GameParams AA profiles (ShipTool live dump: AuraFar_Bubbles inner/outer
// counts, hitChance, bubbleDamage*7, bubbleRadius=2.75 BW -> 41.25 m visual radius).
const AA_PROFILES={
 salem:{
  flakMin:3500,flakMax:5800,innerFlak:4,outerFlak:1,flakCount:5,hitChance:.90,flakDmg:1680,radius:41.25,hitRadius:26,reload:2.0,
  auras:[[5800,55],[4000,210]]
 },
 yamato:{
  flakMin:3500,flakMax:5800,innerFlak:5,outerFlak:1,flakCount:6,hitChance:.75,flakDmg:1610,radius:41.25,hitRadius:26,reload:2.0,
  auras:[[5800,65],[2500,190]]
 },
 shimakaze:{
  flakMin:3500,flakMax:5800,innerFlak:2,outerFlak:0,flakCount:2,hitChance:1.00,flakDmg:1610,radius:41.25,hitRadius:24,reload:2.0,
  auras:[[5800,28],[2500,55]]
 }
};
function sampleFlakCount(prof){
 const base=prof.flakCount,hc=prof.hitChance??1;
 if(hc>=.999)return base;
 const mean=base*hc,half=base-mean;
 // Symmetric bell-shaped roll in [mean - half, base] matching WG DevBlog.
 const g=((Math.random()+Math.random()+Math.random())/3-.5)*2;
 return clamp(Math.round(mean+g*half),Math.max(1,Math.round(mean-half)),base);
}
function spawnFlakSalvo(prof,s,dist){
 const speed=G.speedKn*s.spdFactor;
 const spdNorm=clamp((G.speedKn-s.minSpd)/Math.max(1,s.maxSpd-s.minSpd),0,1);
 // Predict along current linear heading/speed; turning or changing throttle shifts the flight out of Zone A.
 const leadSec=1.75+.35*spdNorm;
 const aheadBase=Math.min(dist-850,speed*leadSec);
 if(aheadBase<=220)return 0;
 const count=sampleFlakCount(prof);
 const zoneA=Math.min(6,Math.max(1,Math.round(count*.8)));
 const zoneB=Math.max(0,count-zoneA);
 // WG DevBlog: Zone A widens at high speed (X1) and narrows at min speed (X2).
 const halfW=lerp(150,295,spdNorm);
 const depthA=lerp(155,320,spdNorm);
 const minSep=prof.radius*2.55;
 const dir=fwd(G.heading),right=lateral(G.heading);
 const flakAlt=s.altCruise;
 const life=leadSec+.80;
 const placed=[];
 const tryPlace=(latMin,latMax,zMin,zMax,altJitter)=>{
  for(let attempt=0;attempt<24;attempt++){
   const lat=lerp(latMin,latMax,Math.random());
   const dz=lerp(zMin,zMax,Math.random());
   const fp=G.planePos.clone().addScaledVector(dir,aheadBase+dz).addScaledVector(right,lat);
   fp.y=Math.max(45,flakAlt+(Math.random()-.5)*altJitter);
   if(placed.every(p=>p.distanceTo(fp)>=minSep)){
    const cl=spawnFlakCloud(fp,prof.radius);
    if(cl){cl.max=life;placed.push(fp);}
    return true;
   }
  }
  return false;
 };
 // First Zone A burst tracks the predicted centerline so straight un-dodged flight is punished;
 // remaining Zone A bursts scatter non-overlapping across the 2D Zone A box.
 tryPlace(-halfW*.22,halfW*.22,-depthA*.35,depthA*.35,14);
 for(let i=1;i<zoneA;i++)tryPlace(-halfW,halfW,-depthA*.5,depthA*.5,18);
 // Zone B: side flank bursts outside Zone A.
 for(let b=0;b<zoneB;b++){
  const side=(b%2?1:-1)*(Math.random()<.5?1:-1);
  const inner=halfW+prof.radius*1.4,outer=halfW+lerp(140,240,spdNorm);
  tryPlace(side>0?inner:-outer,side>0?outer:-inner,-depthA*.7,depthA*.7,24);
 }
 return placed.length;
}
function damagePlane(index,amount,fromFlak){
 if(!G.planeHp||G.planeHp[index]<=0)return;
 G.planeHp[index]=Math.max(0,G.planeHp[index]-amount);
 if(fromFlak){
  G.flakHitFlash=Math.max(G.flakHitFlash||0,.28);
  G.shake=Math.max(G.shake,reduced?0:.22);
  playFlakBoom();
 }
 if(G.planeHp[index]<=0){
  G.planesLost=(G.planesLost||0)+1;
  const plane=planeMeshes[index];
  if(plane&&plane.visible){
   const wp=plane.getWorldPosition(new THREE.Vector3());
   burst(wp,65,30,1.4,[1,.5,.18],22,1);
   burst(wp,40,18,1.9,[.16,.17,.19],-2,.4);
   fireball(wp,52);
  }
  // Real WoWS multi-flight squadron: a reserve plane steps in until reserves run out.
  if((G.reserves||0)>0&&!G.fired){
   G.reserves--;
   G.planeHp[index]=squad().hp;
   if(plane)plane.visible=true;
   showMsg('1 架被击落 · 替补机补位（余 '+G.reserves+' 架）',1.2);
   playVoice('plane_lost',3);
   return;
  }
  if(plane)plane.visible=false;
  const left=G.planeHp.filter(h=>h>0).length;
  if(left>0){
   showMsg('战机被防空击落 · 剩余 '+left+' 架',1.2);
   playVoice('plane_lost',3);
  }else if(G.phase!=='result'&&!G.fired){
   G.phase='result';G.phaseT=0;
   G.report={total:0,hits:0,damage:0,duds:0,fires:0,floods:0,citadels:0,lost:true,planesLost:G.planesLost,
    feedback:'整支中队在防空火网中全毁 · 3.5–5.8 km 区间蛇形机动避开黑云'};
   $('settle').innerHTML='<b>中队全毁</b>　防空击落 '+G.planesLost+' 架<br>'+G.report.feedback;
   $('settle').style.display='block';
   showMsg('中队全毁 · 按 Enter 重练',2.0);
   playVoice('wipeout',5);
   if(typeof recordSessionResult==='function')recordSessionResult(G.report);
  }
 }
}
function updateAA(dt){
 G.flakHitFlash=Math.max(0,(G.flakHitFlash||0)-dt);
 const s=squad();
 // Update 0.10.5: attack aircraft are immune to AA fire during the locked machine-gun strafe.
 const combatAA=G.flak&&!G.demo&&G.started&&!G.fired&&G.phase!=='strafe'&&G.phase!=='result'&&G.sinking===0;
 const worldPositions=combatAA?planeMeshes.map((p,i)=>G.planeHp[i]>0?p.getWorldPosition(new THREE.Vector3()):null):null;
 const prof=AA_PROFILES[G.shipKey]||AA_PROFILES.yamato;
 for(let i=0;i<flakPool.length;i++){
  const c=flakPool[i];
  if(!c.active)continue;
  c.age+=dt;
  if(c.age>=c.max){c.active=false;c.group.visible=false;c.hitSet.clear();continue;}
  const k=c.age/c.max;
  const bloom=1-Math.exp(-c.age*7.5);
  const fadeIn=Math.min(1,c.age/.10);
  const fadeOut=1-Math.max(0,(k-.48)/.52)**1.4;
  const spread=c.radius*(.55+bloom*.65+k*.35);
  c.pos.y+=dt*4.5;
  c.group.position.copy(c.pos);
  for(let j=0;j<c.puffs.length;j++){
   const pf=c.puffs[j];
   pf.s.position.copy(pf.off).multiplyScalar(spread);
   const sc=c.radius*pf.sc*(.62+bloom*.62+k*.42);
   pf.s.scale.set(sc*1.12,sc,1);
   pf.s.material.rotation=pf.rot0+c.age*pf.spin;
   pf.s.material.opacity=fadeIn*fadeOut*pf.op;
  }
  const coreFade=Math.max(0,1-c.age/.52)**1.5;
  c.core.scale.setScalar(c.radius*(.55+bloom*.85));
  c.core.material.opacity=coreFade*.95;
  if(combatAA&&c.age>=.30&&c.age<=c.max-.30){
   const hitR=prof.hitRadius||26;
   const dmgScale=G.phase==='aim'?.7:1;
   for(let pi=0;pi<worldPositions.length;pi++){
    const wp=worldPositions[pi];
    if(!wp||c.hitSet.has(pi))continue;
    if(wp.distanceTo(c.pos)<=hitR){
     c.hitSet.add(pi);
     const dealt=Math.round(prof.flakDmg*dmgScale);
     damagePlane(pi,dealt,true);
     if(G.planeHp[pi]>0)showMsg('黑云命中！−'+fmt(dealt)+' HP',.95);
    }
   }
  }
 }
 if(!G.started||G.sinking>0||G.following)return;
 var dist=G.planePos.distanceTo(G.shipPos);
 const maxRange=combatAA?prof.flakMax:2800;
 if(dist>maxRange||dist<100)return;
 aaTimer-=dt;
 if(!combatAA||dist>=prof.flakMin)flakTimer-=dt;
 var d=TARGETS[G.shipKey];
 if(aaTimer<=0&&dist>220){
  aaTimer=0.09+Math.random()*0.08;
  var side=Math.random()<0.5?-1:1;
  var c=Math.cos(G.shipHeading),sn=Math.sin(G.shipHeading);
  var lx=side*d.beam*0.42,lz=(Math.random()-0.5)*d.len*0.5;
  var from=new THREE.Vector3(G.shipPos.x+lx*c+lz*sn,22+Math.random()*14,G.shipPos.z-lx*sn+lz*c);
  var lead=G.planePos.clone().add(fwd(G.heading).multiplyScalar(dist*0.32));
  lead.x+=(Math.random()-0.5)*70;lead.y+=(Math.random()-0.5)*36;lead.z+=(Math.random()-0.5)*70;
  var vel=lead.sub(from);var tFly=vel.length()/620;vel.multiplyScalar(1/tFly);
  spawnP(from.x,from.y,from.z,vel.x,vel.y,vel.z,tFly,1,0.72,0.28,0);
  if(Math.random()<0.4)spawnP(from.x,from.y,from.z,vel.x*0.99,vel.y*0.99,vel.z*0.99,tFly,1,0.45,0.2,0);
 }
 // Overlapping continuous AA auras (0.1 km to max range) hit the trailing plane,
 // with WoWS-style attack-run damage reduction once committed to the drop.
 if(combatAA){
  let dps=0;
  for(const [auraRange,auraDps] of prof.auras)if(dist<=auraRange)dps+=auraDps;
  if(G.phase==='aim')dps*=.7;
  if(dps>0){
   let lastIdx=-1;
   for(let i=G.planeHp.length-1;i>=0;i--)if(G.planeHp[i]>0){lastIdx=i;break;}
   if(lastIdx>=0)damagePlane(lastIdx,dps*dt,false);
  }
 }
 if(flakTimer<=0){
  if(combatAA){
   // Trigger gate: new flak salvos only fire while squadron is in 3.5-5.8 km, every 2.0 s.
   // Bursts lead the squadron's path and may detonate past the inner gate (per field testing).
   if(dist>=prof.flakMin&&dist<=prof.flakMax){
    flakTimer=prof.reload;
    spawnFlakSalvo(prof,s,dist);
   }
  }else if(dist>260){
   flakTimer=0.55+Math.random()*0.7;
   var fp=G.planePos.clone();
   fp.x+=(Math.random()-0.5)*150;fp.y+=(Math.random()-0.5)*55;fp.z+=(Math.random()-0.5)*150;
   burst(fp,14,13,1.15,[0.18,0.18,0.19],-1.5,0.4);
   burst(fp,6,20,0.4,[1,0.62,0.25],0,0.5);
   if(fp.distanceTo(G.planePos)<85&&!reduced)G.shake=Math.max(G.shake,0.04);
  }
 }
}
