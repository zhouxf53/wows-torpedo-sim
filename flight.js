'use strict';

// Positive world heading points left in this chase camera (+Z is forward).
// Mouse movement changes the requested heading once. A/D command a turn rate.
const canvas=renderer.domElement;
let drag=null,lookLast=null;
function clearInput(){
 G.keys={};G.roll=0;G.keyRoll=0;G.mouseRoll=0;G.yawRate=0;G.mouseReady=false;G.mouseReadyAt=Infinity;G.mouseTurn=0;G.turnInput=0;G.freeLook=false;G.altLook=false;
 G.look=0;G.lookPitch=0;G.cruisePitch=0;
 if(G.camZoomTarget==null)G.camZoomTarget=1;
 if(G.camZoom==null)G.camZoom=1;
 drag=null;lookLast=null;
}
function setDemo(on){
 G.demo=on;
 $('demoBtn').textContent=on?'接管飞行':'自动演示';
 $('demoBtn').classList.toggle('on',on);
}
function takeControl(){
 if(G.demo)setDemo(false);
}
const lastLoadout={rocket:'rk-midway-hvar',torp:'torp',dive:'db-midway'};
const setupFields=['modeSel','targetSel','speedSel','rangeSel','approachSel'];
function selectFamily(family){
 const mode=lastLoadout[family];
 const s=SQUADS[mode];
 if(family==='rocket'&&$('approachSel').value==='bow'&&s.horizontal)$('approachSel').value='cross';
 $('modeSel').value=mode;updateLoadout();
}
$('rocketTab').onclick=()=>selectFamily('rocket');
$('diveTab').onclick=()=>selectFamily('dive');
$('torpTab').onclick=()=>selectFamily('torp');
function updateLoadout(){
 const mode=$('modeSel').value,s=SQUADS[mode];
 const dive=s.type==='dive',rocket=s.type==='rocket',torp=!dive&&!rocket;
 $('exerciseLabel').textContent=rocket?'ATTACK AIRCRAFT':dive?'DIVE BOMBER':'TORPEDO RUN';
 lastLoadout[rocket?'rocket':dive?'dive':'torp']=mode;
 for(const group of $('modeSel').querySelectorAll('optgroup')){
  if(group.id==='diveGroup')group.hidden=!dive;
  else if(group.id==='rocketGroup')group.hidden=!rocket;
  else group.hidden=!torp;
 }
 $('rocketTab').setAttribute('aria-pressed',String(rocket));
 $('torpTab').setAttribute('aria-pressed',String(torp));
 $('diveTab').setAttribute('aria-pressed',String(dive));
 $('approachRow').hidden=torp;
 $('diveQuick').hidden=$('bombHelp').hidden=!dive;
 $('rocketQuick').hidden=$('rocketHelp').hidden=!rocket;
 $('torpQuick').hidden=$('torpHelp').hidden=!torp;
 if(G.paused&&G.started){
  $('cardSub').textContent='更换编队、目标、航速或进场设置后，将重新进场。';
 }else{
  $('title').textContent=rocket?'攻击机训练场':dive?'俯冲轰炸训练':'鱼雷机训练场';
  $('cardSub').textContent=rocket?
   (s.horizontal?'横向准星优先侧舷进场，拉足提前量应对机枪扫射延迟。':'纵向准星优先舰艏/舰艉进场，注意扫射锁定延迟。'):
   dive?(s.direct?'从高空直接俯冲，压住舰体中段。':'沿舰体进场，掌握爬升、俯冲和投弹时机。'):
   '控制进场航线，选择俯冲和投放时机。';
 }
 $('loadout').textContent=rocket?
  s.weapon+' · '+s.ammo+'　'+s.count+' 架 × '+s.payload+' 弹　延迟 '+s.firingDelay.toFixed(1)+' s　单发 '+fmt(s.damage):
  dive?s.weapon+' · '+s.ammo+'　'+s.count+' 架 × '+s.payload+' 弹　单发 '+fmt(s.damage):
  s.weapon+' ×'+s.count+'　'+s.torpSpeed+' 节　'+s.arming+' m 解锁　'+(s.torpRange/1000)+' km'+(s.torpAim?' · '+s.torpAim.label:'');
 if(!G.started&&planeMeshes.length){
  if(G.mode!==mode){G.mode=mode;rebuildFormation();}
  if(G.shipKey!==$('targetSel').value){
   G.shipKey=$('targetSel').value;
   rebuildShip();
   shipMesh.rotation.y=G.shipHeading;
  }
 }
 const armor=deckArmor[$('targetSel').value];
 if(dive&&s.ammo==='HE'&&s.penetration<armor.deck){
  $('cardSub').textContent='HE 穿深 '+s.penetration+' mm · 中段甲板 '+armor.deck+' mm，优先瞄准两端。';
 }else if(dive&&s.ammo==='AP'&&!armor.inner){
  $('cardSub').textContent='驱逐舰装甲很薄，穿甲弹容易过穿。';
 }else if(rocket&&s.ammo==='AP'){
  const ba=beltArmor[$('targetSel').value];
  if(!ba.citadel)$('cardSub').textContent='AP 火箭对驱逐舰易过穿，建议切换巡洋舰练习垂直侧舷核心区。';
  else if(ba.belt>s.penetration)$('cardSub').textContent='AP 穿深 '+s.penetration+' mm 低于战列舰主装甲带（'+ba.belt+' mm），适合打上层建筑或巡洋舰。';
  else $('cardSub').textContent='AP 穿深 '+s.penetration+' mm 可击穿巡洋舰 '+ba.belt+' mm 侧舷核心区，保持 90° 侧舷入射。';
 }
 $('speedSel').options[0].textContent='极速 · '+TARGETS[$('targetSel').value].speed+' 节';
 if(G.paused&&G.started)$('startBtn').textContent=setupChanged()?'重新进场':'继续训练';
}
function setupChanged(){
 return setupFields.some(id=>$(id).value!==G.settings[id])||G.evade!==$('evade').checked||G.flak!==$('flak').checked;
}
function lockMouse(){
 if(matchMedia('(pointer:coarse)').matches||document.pointerLockElement)return;
 try{canvas.requestPointerLock()?.catch(()=>{})}catch(e){}
}
const sessionStats={passes:0,hits:0,fired:0,damage:0,citadels:0,fires:0,floods:0,sunk:0,streak:0,bestDamage:0};
function renderSessionStats(){
 const s=sessionStats;
 const rate=s.fired?Math.round(s.hits/s.fired*100):0;
 const line=s.passes?'累计 '+s.passes+' 轮 · 命中 '+rate+'%'+(s.citadels?' · 核心 '+s.citadels:'')+(s.streak>1?' · 连中 '+s.streak:''):'';
 if($('sessionLine'))$('sessionLine').textContent=line;
 const brief=$('briefStats');
 if(brief){
  brief.hidden=!s.passes;
  if(s.passes){
   const avg=Math.round(s.damage/s.passes);
   brief.textContent='本次训练 '+s.passes+' 轮 · 命中率 '+rate+'% · 场均伤害 '+fmt(avg)+' · 最高 '+fmt(s.bestDamage)+(s.citadels?' · 核心 '+s.citadels:'')+(s.sunk?' · 击沉 '+s.sunk:'');
  }
 }
}
function recordSessionResult(report){
 if(G.demo||!report)return;
 sessionStats.passes++;
 sessionStats.hits+=report.hits||0;
 sessionStats.fired+=report.total||0;
 sessionStats.damage+=report.damage||0;
 sessionStats.citadels+=report.citadels||0;
 sessionStats.fires+=report.fires||0;
 sessionStats.floods+=report.floods||0;
 if(G.sinking>0)sessionStats.sunk++;
 sessionStats.streak=(report.hits||0)>0?sessionStats.streak+1:0;
 if((report.damage||0)>sessionStats.bestDamage)sessionStats.bestDamage=report.damage;
 renderSessionStats();
}
function startPass(demo=false){
 initAudio();
 if(!demo)lockMouse();
 $('options').open=false;
 document.body.classList.remove('briefing');
 G.started=true;
 G.settings=Object.fromEntries(setupFields.map(id=>[id,$(id).value]));
 G.evade=$('evade').checked;
 G.flak=$('flak').checked;
 resetGame();
 setDemo(demo);
 if(engineGain)engineGain.gain.value=.021;
 if(!demo)playVoice('launch',1);
 paint(0);
}
function resume(){
 if(!G.paused||setupChanged()){startPass();return;}
 G.paused=false;
 G.following=!!G.fired&&$('follow').checked;
 document.body.classList.remove('briefing');
 $('options').open=false;
 if(engineGain)engineGain.gain.value=.021;
}
function openMenu(recall=false){
 clearInput();
 stopVoice();
 if(document.pointerLockElement)document.exitPointerLock();
 if(engineGain)engineGain.gain.value=0;
 G.paused=!recall;
 if(recall){
  G.started=false;setDemo(false);resetGame();
 }
 $('title').textContent=recall?'鱼雷机训练场':'训练暂停';
 $('cardSub').textContent=recall?'中队已返航，可选择新的训练任务。':'更换编队、目标或航速后，将重新进场。';
 $('startBtn').textContent=recall?'开始训练':'继续训练';
 document.body.classList.add('briefing');
 $('overlay').scrollTop=0;updateLoadout();
}
$('startBtn').onclick=resume;
$('combatBtn').onclick=()=>{
 $('evade').checked=true;$('flak').checked=true;
 if($('rangeSel').value==='0')$('rangeSel').value='5000';
 if(SQUADS[$('modeSel').value].type!=='torp'&&SQUADS[$('modeSel').value].type)$('approachSel').value='random';
 updateLoadout();
 startPass(false);
};
$('demoStartBtn').onclick=()=>startPass(true);
$('demoBtn').onclick=()=>G.demo?takeControl():startPass(true);
$('helpBtn').onclick=()=>openMenu();
$('resetBtn').onclick=()=>startPass();
$('muteBtn').onclick=()=>{
 setMuted(!audioMuted);
 $('muteBtn').textContent=audioMuted?'🔇':'🔊';
 $('muteBtn').classList.toggle('on',!audioMuted);
};
if($('voiceBtn'))$('voiceBtn').onclick=()=>{
 setVoiceEnabled(!voiceEnabled);
 $('voiceBtn').classList.toggle('on',voiceEnabled);
 $('voiceBtn').style.opacity=voiceEnabled?'1':'.48';
};
$('sense').oninput=()=>$('senseValue').value=$('sense').value+'%';
for(const id of [...setupFields,'evade','flak'])$(id).onchange=updateLoadout;
function fire(){
 if(!airborne())return;
 takeControl();
 if(G.phase==='result')startPass();
 else tryAttackAction();
}
$('attackBtn').onclick=fire;
canvas.addEventListener('contextmenu',e=>e.preventDefault());
canvas.addEventListener('wheel',e=>{
 if(!airborne())return;
 e.preventDefault();
 const delta=clamp(e.deltaY*.0012,-.22,.22);
 G.camZoomTarget=clamp((G.camZoomTarget||1)*(1+delta),.55,2.25);
},{passive:false});
canvas.addEventListener('pointerdown',e=>{
 if(!airborne())return;
 if(e.pointerType==='mouse'){
  lockMouse();
  if(e.button===0&&!G.freeLook){G.mouseReady=true;fire();}
  if(e.button===2||e.button===1){G.freeLook=true;G.mouseTurn=0;lookLast={x:e.clientX,y:e.clientY};}
 }else{
  drag={id:e.pointerId,x:e.clientX};
  canvas.setPointerCapture(e.pointerId);
 }
});
canvas.addEventListener('pointermove',e=>{
 if(!airborne()||e.ctrlKey)return;
 const freeLooking=G.freeLook||G.altLook||e.altKey;
 let dx=e.movementX,dy=e.movementY;
 if(e.pointerType!=='mouse'){
  if(!drag||drag.id!==e.pointerId)return;
  dx=(e.clientX-drag.x)*2.4;
  drag.x=e.clientX;
 }else if(freeLooking&&!dx&&!dy&&lookLast){
  // Trackpad / unlocked fallback when browser omits movementX/Y during RMB drag.
  dx=e.clientX-lookLast.x;dy=e.clientY-lookLast.y;
 }
 if(freeLooking)lookLast={x:e.clientX,y:e.clientY};
 const gain=Number($('sense').value)*.01;
 if(freeLooking){
  G.look=angDiff(G.look-dx*.006*gain,0);
  G.lookPitch=clamp(G.lookPitch+dy*.0045*gain,-.38,1.15);
 }else if((dx||dy)&&G.phase!=='result'){
  // Ignore the whole motion from a menu button, including a gradual
  // approach. Arm once the pointer rests near center or the offset sight.
  if(G.demo)return;
  if(e.pointerType==='mouse'&&!document.pointerLockElement&&!G.mouseReady){
   const x=e.clientX/innerWidth-.5;
   G.mouseReadyAt=Math.min(Math.abs(x),Math.abs(x-framing))<.09?G.time+.18:Infinity;
   return;
  }
  takeControl();
  if(dx){
   const diveAttack=!isTorp()&&attacking();
   const rate=diveAttack?handling.mouseAttack*1.55:attacking()?handling.mouseAttack:handling.mouseCruise;
   const limit=maxYawRate()*(diveAttack?.28:.22);
   G.mouseTurn=clamp(G.mouseTurn-dx*gain*rate,-limit,limit);
  }
  if(dy&&G.phase==='cruise'&&!G.following){
   G.cruisePitch=clamp((G.cruisePitch||0)+dy*.0022*gain,-.16,.48);
  }
 }
});
function releasePointer(e){
 if(e.button===2||e.button===1||e.type==='pointercancel'){G.freeLook=false;lookLast=null;}
 if(drag&&drag.id===e.pointerId)drag=null;
}
window.addEventListener('pointerup',releasePointer);
window.addEventListener('pointercancel',releasePointer);
window.addEventListener('blur',clearInput);
document.addEventListener('visibilitychange',()=>{
 if(document.hidden&&airborne())openMenu();
});
function holdButton(id,key){
 const button=$(id);
 button.onpointerdown=e=>{
  e.preventDefault();takeControl();button.setPointerCapture(e.pointerId);
  G.keys[key]=true;
 };
 button.onlostpointercapture=button.onpointercancel=button.onpointerup=()=>{G.keys[key]=false};
}
function triggerCooling(){
 if(!airborne()||G.phase==='result')return;
 takeControl();
 if(G.boostUsed){showMsg('本次进场已使用冷却');return;}
 G.boost=1;G.exhausted=false;G.cooling=5;G.boostUsed=true;
 showMsg('发动机已冷却 · 5 s');
 playVoice('cool',2);
}
function toggleFollowView(){
 if(!airborne()||!G.fired)return;
 G.following=!G.following;
 $('follow').checked=G.following;
}
$('btnCool').onclick=triggerCooling;
$('btnFollow').onclick=toggleFollowView;
holdButton('btnLeft','a');holdButton('btnRight','d');
holdButton('btnFast','w');holdButton('btnSlow','s');
window.addEventListener('keydown',e=>{
 if(e.key==='Alt'){G.altLook=true;return;}
 if(e.altKey||e.metaKey||e.ctrlKey)return;
 const key=e.key.toLowerCase();
 if(key==='escape'&&!e.repeat){
  if(G.paused)resume();
  else if(G.started)openMenu();
  return;
 }
 if(!airborne()){
  if(e.target.matches?.('select,input,button,summary'))return;
  if(!e.repeat&&key==='enter')resume();
  if(!e.repeat&&['1','2','3'].includes(key)){
   const fam=key==='1'?'rocket':key==='2'?'torp':'dive';
   const mode=lastLoadout[fam];
   if($('modeSel').value===mode)startPass();
   else selectFamily(fam);
  }
  return;
 }
 if(!['a','d','w','s','arrowleft','arrowright','arrowup','arrowdown',' ','f','r','enter','c','m'].includes(key))return;
 e.preventDefault();
 if(e.repeat)return;
 G.keys[key]=true;
 if(key!=='c'&&key!=='m')takeControl();
 if(key===' ')fire();
 if(key==='enter')startPass();
 if(key==='f')openMenu(true);
 if(key==='r')triggerCooling();
 if(key==='c')toggleFollowView();
 if(key==='m'){
  if(document.pointerLockElement)document.exitPointerLock();
  else if(canvas.requestPointerLock)canvas.requestPointerLock()?.catch(()=>showMsg('浏览器未允许锁定鼠标'));
 }
});
window.addEventListener('keyup',e=>{if(e.key==='Alt')G.altLook=false;G.keys[e.key.toLowerCase()]=false});

// The turn limit is a lateral acceleration budget. At high speed the
// same bank gives less heading change and a wider circle.
function maxYawRate(){
 const s=squad();
 if(!isTorp()&&attacking()){
  const base=(G.phase==='pre'?(s.climbTurnRate||s.turnRate):s.turnRate)*Math.PI/180;
  const brakeBonus=G.speedKn<s.cruise-2?1+(s.cruise-G.speedKn)/(s.cruise-s.minSpd)*.22:1;
  return base*(s.cruise/G.speedKn)*brakeBonus;
 }
 const attack=isTorp()?handling.attackRate:s.turnRate*Math.PI/180;
 return (attacking()?attack:handling.cruiseRate)*s.cruise/G.speedKn;
}
function updatePlane(dt){
 const s=squad(),k=G.keys;
 const strafing=G.phase==='strafe';
 const intent=strafing?0:Number(!!(k.a||k.arrowleft))-Number(!!(k.d||k.arrowright));
 const maxRate=maxYawRate();
 const mouseCap=!isTorp()&&attacking()?.68:1;
 const mouseStep=strafing?0:clamp(G.mouseTurn*(1-Math.exp(-12*dt)),-maxRate*mouseCap*dt,maxRate*mouseCap*dt);
 G.mouseTurn=strafing?0:G.mouseTurn-mouseStep;
 if(Math.abs(G.mouseTurn)<1e-6)G.mouseTurn=0;
 const mouseCmd=strafing?0:clamp(mouseStep/(maxRate*dt),-mouseCap,mouseCap);
 G.keyRoll=lerp(G.keyRoll||0,intent,1-Math.exp(-dt/(intent?handling.rollIn:handling.rollOut)));
 G.mouseRoll=lerp(G.mouseRoll||0,mouseCmd,1-Math.exp(-dt/(Math.abs(mouseCmd)>.01?handling.rollIn*.85:handling.rollOut*.75)));
 const command=strafing?0:clamp(intent+mouseCmd,-1,1);
 const tau=command?handling.rollIn:handling.rollOut;
 G.roll=lerp(G.roll,command,1-Math.exp(-dt/tau));
 G.turnInput=G.roll;
 G.yawRate=strafing?0:maxRate*G.roll;
 G.heading+=G.yawRate*dt;
 G.bank=lerp(G.bank,-G.roll*(attacking()?.34:.63),1-Math.exp(-dt*10));
 G.cooling=Math.max(0,G.cooling-dt);
 const throttle=strafing?0:Number(!!(k.w||k.arrowup))-Number(!!(k.s||k.arrowdown));
 if(G.exhausted&&!throttle&&G.boost>.08)G.exhausted=false;
 const use=G.exhausted?0:throttle;
 if(G.cooling<=0)G.boost=clamp(G.boost+dt*(use?-1/handling.boostSeconds:1/handling.rechargeSeconds),0,1);
 if(G.boost===0)G.exhausted=true;
 const speed=strafing?s.cruise:use>0?s.maxSpd:use<0?s.minSpd:s.cruise;
 const tauSpeed=use>0?handling.acceleration:use<0?handling.braking:handling.returnToCruise;
 G.speedKn=lerp(G.speedKn,speed,1-Math.exp(-dt/tauSpeed));
 const velocity=G.speedKn*s.spdFactor;
 let distance=velocity*dt;
 if(isDive()&&attacking()){
  distance=flyDive(dt,velocity);
 }else if(isRocket()&&(attacking()||strafing)){
  distance=flyRocket(dt,velocity);
 }else if(G.phase==='pre'){
  const u=clamp((G.phaseT+dt)/s.preTime,0,1);
  G.alt=lerp(G.diveStart,s.altAttack,smooth01(u));
 }else if(G.phase==='aim')G.alt=s.altAttack;
 else{
  if(!isTorp()){
   const recovery=clamp((G.phaseT+dt)/1.4,0,1);
   if(G.phase==='run'||G.phase==='result')distance*=lerp(isRocket()?.55:.4,1,smooth01(recovery));
   G.pitch=lerp(G.pitch,clamp((G.alt-s.altCruise)*.001,-.32,.2),1-Math.exp(-dt*3.4));
  }
  G.alt=lerp(G.alt,s.altCruise,1-Math.exp(-dt*.62));
 }
 G.planePos.addScaledVector(fwd(G.heading),distance);
 G.planePos.y=G.alt;
 if(Math.hypot(G.planePos.x,G.planePos.z)>G.boundary&&G.phase==='cruise'){
  const center=Math.atan2(-G.planePos.x,-G.planePos.z);
  G.heading+=clamp(angDiff(center,G.heading),-1,1)*.85*dt;
  showMsg('训练区边界 · 自动转向',.4);
 }
 updateFormation(dt);
 if(engineOsc)engineOsc.frequency.value=47+G.speedKn*.35;
}
function updateFormation(dt){
 formation.position.copy(G.planePos);
 formation.rotation.set(0,G.heading,0);
 const pitch=isTorp()?clamp((G.alt-(attacking()?squad().altAttack:squad().altCruise))*.003,-.21,.2):G.pitch;
 planeMeshes.forEach((plane,i)=>{
  const off=plane.userData.offset;
  plane.position.copy(off);
  plane.position.y+=Math.sin(G.time*2.1+i)*.38;
  plane.rotation.set(pitch,0,G.bank);
  plane.userData.props.forEach(p=>p.rotation.z+=dt*46);
 });
}
function demoLogic(){
 if(!G.demo)return;
 if(G.phase==='cruise'&&G.time>=G.demoDive)tryAttackAction();
 if(G.phase==='aim'&&G.time>=G.demoRelease)tryAttackAction();
 if(G.phase==='result'&&G.phaseT>=5)startPass(true);
}


let framing=0,blend=0,followPoint=new THREE.Vector3(),menuTime=0;
function resetView(){
 framing=0;blend=0;G.diveView=0;G.diveEye=null;G.diveAim=null;
 camera.fov=53;
 camera.updateProjectionMatrix();
}
function cameraPose(dt){
 const portrait=camera.aspect<.94;
 if(!G.started){
  const t=menuTime;
  // Flight-line view from the starboard quarter, separate from the playable spawn.
  formation.position.set(0,112,0);formation.rotation.set(0,0,0);
  planeMeshes.forEach((plane,i)=>{
   plane.position.set(-i*23,Math.sin(t*.67+i)*1.1+i*3,i*27);
   plane.rotation.set(.025,-.07,-.21+Math.sin(t*.48+i)*.055);
  });
  shipMesh.position.set(-362,0,676);
  shipMesh.rotation.y=-Math.PI/2;
  camera.fov=portrait?62:46;
  camera.position.set(25+Math.sin(t*.34)*1.8,127+Math.sin(t*.38)*1.4,-28);
  camera.lookAt(portrait?2:13,117,1);
 }else{
  const looking=G.freeLook||G.altLook;
  if(!looking){G.look*=Math.exp(-dt*10);G.lookPitch*=Math.exp(-dt*10);}
  if(attacking()||G.phase==='strafe')G.cruisePitch=(G.cruisePitch||0)*Math.exp(-dt*8);
  G.camZoom=lerp(G.camZoom||1,G.camZoomTarget||1,dt?1-Math.exp(-dt*10):1);
  const zoom=G.camZoom;
  const desiredBlend=G.following?1:0;
  blend=lerp(blend,desiredBlend,1-Math.exp(-dt*3.5));
  const dir=fwd(G.heading+G.look);
  // Real WoWS PC cruise framing + scroll zoom + 360° spherical RMB orbit.
  const distance=(portrait?156:94)*(isTorp()?1:1.18)*zoom;
  const baseUp=isTorp()?(portrait?.34:.26):(portrait?.30:.21);
  const basePitch=isTorp()?.145:.105;
  const cruiseTilt=looking?0:(G.cruisePitch||0);
  const orbitFrac=looking?1:clamp((Math.abs(G.look)+Math.abs(G.lookPitch))*2.2,0,1);
  let pos,aim;
  if(orbitFrac>.001){
   const elev=clamp(Math.atan(baseUp)+G.lookPitch,-.32,1.25);
   const oDist=distance*(1+orbitFrac*.22);
   pos=G.planePos.clone().addScaledVector(dir,-oDist*Math.cos(elev));
   pos.y=Math.max(8,G.planePos.y+oDist*Math.sin(elev));
   const chaseAim=pos.clone().addScaledVector(dir,420);
   chaseAim.y-=420*(basePitch+cruiseTilt);
   aim=chaseAim.lerp(G.planePos,orbitFrac*.88);
  }else{
   const up=distance*(baseUp+cruiseTilt*.65);
   pos=G.planePos.clone().addScaledVector(dir,-distance);
   pos.y=Math.max(8,pos.y+up);
   aim=pos.clone().addScaledVector(dir,420);
   aim.y-=420*(basePitch+cruiseTilt);
  }
  // Preserve enough horizontal room to see the broadside on narrow displays.
  const width=1.31+Math.max(0,shipSpeedKn()-27)*.022;
  let fov=Math.max(attacking()?49:54,Math.min(108,2*Math.atan(width/(2*camera.aspect))*180/Math.PI));
  fov+=(G.speedKn-squad().cruise)*.036;
  fov=clamp(fov+(zoom-1)*12,32,84);
  if(isDive()){
   diveCamera(pos,aim,dir,dt,portrait);
   fov=lerp(fov,clamp((portrait?66:58)*lerp(1,zoom,.35),34,82),G.diveView);
  }else if(isRocket()){
   rocketCamera(pos,aim,dir,dt,portrait);
   const rFov=portrait?56:clamp(49-(rocketSolution().distance-850)*.0075,38,48);
   fov=lerp(fov,clamp(rFov*lerp(1,zoom,.35),30,76),G.diveView);
  }
  if(blend>.001&&G.releaseCenter){
   const forward=fwd(G.releaseHeading+(G.freeLook?G.look:0));
   if(G.phase==='run'||!isTorp()){
    const travel=isTorp()?Math.max(0,G.phaseT-G.releaseTime)*squad().torpSpeed*KNOT:0;
    followPoint.copy(G.releaseCenter).addScaledVector(forward,travel);
   }
   const range=followPoint.distanceTo(G.shipPos);
   const near=clamp(1-range/480,0,1);
   const offset=((isTorp()?188:255)+near*85)*zoom;
   const eye=followPoint.clone().addScaledVector(forward,-offset*(portrait?1.5:1));
   eye.y=Math.max(16,(isTorp()?86+near*21:210)*(1+(G.freeLook?G.lookPitch*.6:0))*lerp(1,zoom,.5));
   const action=followPoint.clone().addScaledVector(forward,isTorp()?95:0);
   action.lerp(G.shipPos,G.phase==='result'?.9:.32);
   if(isDive()){
    // Hold a steep 3/4 overhead strike view aligned with the dive approach.
    // Recenter gradually on the ship on impact, even on a wide miss.
    const progress=G.phase==='result'?1:clamp(G.phaseT/G.releaseTime,0,1);
    const back=(235+115*progress)*(portrait?1.35:1)*zoom;
    action.copy(G.releaseCenter).lerp(G.shipPos,.2+.8*progress);
    eye.copy(action).addScaledVector(forward,-back);
    eye.y=Math.max(24,lerp(Math.max(340,TARGETS[G.shipKey].len*.72),Math.max(275,TARGETS[G.shipKey].len*.64),progress)*lerp(1,zoom,.5));
   }else if(isRocket()){
    const progress=G.phase==='result'?1:clamp(G.phaseT/Math.max(.1,G.releaseTime),0,1);
    const back=(260+80*progress)*(portrait?1.35:1)*zoom;
    action.copy(G.releaseCenter).lerp(G.shipPos,.25+.75*progress);
    eye.copy(action).addScaledVector(forward,-back);
    eye.y=Math.max(20,lerp(135,165,progress)*lerp(1,zoom,.5));
   }
   if(G.freeLook){
    const oR=eye.distanceTo(action);
    const fElev=clamp(.36+G.lookPitch,.08,1.28);
    eye.copy(action).addScaledVector(forward,-oR*Math.cos(fElev));
    eye.y=Math.max(16,action.y+oR*Math.sin(fElev));
   }
   pos.lerp(eye,blend);aim.lerp(action,blend);
   fov=lerp(fov,clamp((portrait?65:52)*lerp(1,zoom,.28),34,78),blend);
  }
  if(!reduced&&G.shake>.01){
   pos.y+=Math.sin(G.time*44)*G.shake*1.8;
   pos.x+=Math.cos(G.time*55)*G.shake*1.8;
  }
  camera.position.copy(pos);
  camera.lookAt(aim);
  camera.fov=dt?lerp(camera.fov,fov,1-Math.exp(-dt*3.5)):fov;
 }
 camera.clearViewOffset();
 camera.updateMatrixWorld();
 if(G.started){
  const target=G.shipPos.clone().project(camera);
  const offset=target.z<1&&!G.freeLook&&!G.fired&&isTorp()?
   clamp(-Math.sign(target.x)*Math.max(0,Math.abs(target.x)*.5-.27),-.26,.26):0;
  framing=lerp(framing,offset,dt?1-Math.exp(-dt*5):1);
  camera.setViewOffset(innerWidth,innerHeight,-framing*innerWidth,0,innerWidth,innerHeight);
 }

 sky.position.copy(camera.position);
 sea.position.set(camera.position.x,0,camera.position.z);
 water.boat.value.set(shipMesh.position.x,shipMesh.position.z,Math.sin(G.shipHeading),Math.cos(G.shipHeading));
 water.time.value=G.started?G.time:menuTime;
 shipMesh.userData.exhaust.forEach(update=>update(water.time.value));
 sun.target.position.copy(shipMesh.position);
 sun.position.copy(shipMesh.position).add(new THREE.Vector3(-800,1470,1850));
}
function project(point){
 const v=point.clone().project(camera);
 return {x:(1+v.x)*innerWidth*.5,y:(1-v.y)*innerHeight*.5,front:v.z<=1&&v.z>=-1};
}
function place(el,x,y){
 el.style.left=Math.round(x)+'px';el.style.top=Math.round(y)+'px';
}
function visible(id,on){$(id).style.display=on?'block':'none'}
function markers(solution){
 const d=TARGETS[G.shipKey],distance=(G.following&&torps.length?torps[0].pos:G.planePos).distanceTo(G.shipPos);
 const target=project(G.shipPos.clone().setY(d.beam*1.9));
 const inside=target.front&&target.x>48&&target.x<innerWidth-48&&target.y>0&&target.y<innerHeight;
 const hideTag=!isTorp()&&G.following&&G.phase==='result';
 visible('shipTag',inside&&!hideTag);visible('edge',!inside&&!hideTag);
 if(inside){
  const x=clamp(target.x,70,innerWidth-70);
  const minY=innerWidth>950?156:104;
  place($('shipTag'),x,clamp(target.y-6,minY,innerHeight-120));
  $('shipTagName').textContent=d.name+'　'+Math.round(liveShipSpeedKn())+' kn';
  $('shipTagFill').style.width=G.shipHp/G.shipMaxHp*100+'%';
  $('shipTagDist').textContent=(G.phase==='result'?'':(distance/1000).toFixed(2)+' km　')+fmt(G.shipHp)+' HP';
 }else{
  const dx=G.shipPos.clone().sub(camera.position).dot(new THREE.Vector3(1,0,0).applyQuaternion(camera.quaternion));
  place($('edge'),dx>0?innerWidth-59:59,innerHeight*.38);
  const label=d.name+' '+(distance/1000).toFixed(1)+' km';
  $('edge').textContent=dx>0?label+' ▶':'◀ '+label;
 }
 const hint=solution&&$('assist').checked&&(attacking()||G.phase==='strafe')&&!G.freeLook;
 visible('lead',false);
 if(hint){
  const p=project(solution.target);
  if(p.front&&p.y>70&&p.y<innerHeight*.76&&p.x>18&&p.x<innerWidth-18){
   visible('lead',true);place($('lead'),p.x,p.y);
  }
 }
 visible('reticle',isTorp()&&!G.freeLook&&!G.fired);
 const anchor=attacking()&&isTorp()?project(entryPoint()).y:innerHeight*.49;
 place($('reticle'),innerWidth*(.5+framing),anchor);
 $('retCircle').setAttribute('r',String(19-8*G.acc));
}
function drawCompass(){
 const ctx=$('tape').getContext('2d'),angle=((180-G.heading*180/Math.PI)%360+360)%360;
 ctx.clearRect(0,0,840,88);
 ctx.save();ctx.translate(420,0);
 ctx.strokeStyle='#f0fbff';ctx.fillStyle='white';ctx.font='bold 23px system-ui';ctx.textAlign='center';
 for(let i=Math.floor(angle/5)*5-55;i<=angle+55;i+=5){
  const x=(i-angle)*7.6;
  ctx.globalAlpha=clamp((420-Math.abs(x))/100,0,1);
  ctx.fillRect(x-1,0,2,i%15===0?18:9);
  const deg=(i+360)%360;
  if(i%15===0)ctx.fillText(({0:'N',90:'E',180:'S',270:'W'})[deg]||String(deg),x,46);
 }
 ctx.globalAlpha=1;ctx.fillStyle='#a2ffeb';ctx.beginPath();
 ctx.moveTo(-9,67);ctx.lineTo(0,54);ctx.lineTo(9,67);ctx.fill();ctx.restore();
 $('bearing').textContent=String(Math.round(angle)%360).padStart(3,'0')+'°';
}
function drawMinimap(){
 const ctx=$('minimap').getContext('2d'),r=180,scale=r/Math.max(3800,G.initialDistance*1.07);
 const px=p=>[r+p.x*scale,r+p.z*scale];
 ctx.clearRect(0,0,360,360);
 ctx.save();
 ctx.beginPath();ctx.arc(r,r,175,0,Math.PI*2);ctx.fillStyle='#02172488';ctx.fill();
 ctx.strokeStyle='#e4ffff99';ctx.lineWidth=2;ctx.stroke();ctx.clip();
 ctx.strokeStyle='#a4d4db63';
 for(let d=60;d<=120;d+=60){
  ctx.beginPath();ctx.arc(r,r,d,0,Math.PI*2);ctx.stroke();
 }
 ctx.fillStyle='#a4d4db50';ctx.fillRect(0,r,360,1);ctx.fillRect(r,0,1,360);
 function icon(point,heading,color,plane){
  ctx.save();ctx.translate(...px(point));ctx.rotate(Math.PI-heading);ctx.fillStyle=color;
  if(plane){
   ctx.fillStyle='#96fceb40';ctx.beginPath();ctx.moveTo(0,0);ctx.lineTo(-72,-190);ctx.lineTo(72,-190);ctx.fill();
   ctx.fillStyle=color;
  }
  ctx.beginPath();ctx.moveTo(0,-16);ctx.lineTo(plane?11:6,10);
  ctx.lineTo(0,plane?5:10);ctx.lineTo(plane?-11:-6,10);ctx.fill();ctx.restore();
 }
 icon(G.shipPos,G.shipHeading,'#ff9360',false);
 if(G.flak&&!G.demo&&typeof AA_PROFILES!=='undefined'){
  const prof=AA_PROFILES[G.shipKey]||AA_PROFILES.yamato,[sx,sy]=px(G.shipPos);
  ctx.save();ctx.setLineDash([6,5]);ctx.lineWidth=1.5;
  ctx.strokeStyle='#ff8a6588';ctx.beginPath();ctx.arc(sx,sy,prof.flakMax*scale,0,Math.PI*2);ctx.stroke();
  ctx.strokeStyle='#97f2e266';ctx.beginPath();ctx.arc(sx,sy,prof.flakMin*scale,0,Math.PI*2);ctx.stroke();
  ctx.restore();
 }
 icon(G.planePos,G.heading,'#a0ffec',true);
 if(attacking()&&isTorp()){
  ctx.strokeStyle='#a6ffde';ctx.beginPath();ctx.moveTo(...px(entryPoint()));
  ctx.lineTo(...px(entryPoint().addScaledVector(fwd(G.heading),squad().torpRange||360)));ctx.stroke();
 }
 if(!isTorp()&&!G.fired){
  const shot=diveSolution(),[x,y]=px(shot.center);
  ctx.strokeStyle='#a6ffde';ctx.beginPath();
  ctx.ellipse(x,y,Math.max(3,shot.width*scale),Math.max(5,shot.length*scale),-G.heading,0,Math.PI*2);
  ctx.stroke();
 }
 torps.forEach(t=>{ctx.fillStyle=t.armed?'white':'#ffd36a';ctx.beginPath();ctx.arc(...px(t.pos),4,0,6.29);ctx.fill()});
 ctx.fillStyle='white';ctx.font='bold 21px system-ui';ctx.textAlign='center';ctx.fillText('N',r,31);
 ctx.restore();
}


function renderSquadHp(){
 const wrap=$('squadHp');if(!wrap)return;
 const show=G.flak&&!G.demo&&G.planeHp&&G.planeHp.length>0;
 wrap.hidden=!show;
 if(!show)return;
 const maxHp=squad().hp;
 const bars=wrap.querySelectorAll('.planeBar');
 if(bars.length!==G.planeHp.length){
  wrap.innerHTML=G.planeHp.map(()=>'<span class="planeBar"><i></i></span>').join('')+'<em class="resTag"></em>';
 }
 const list=wrap.querySelectorAll('.planeBar');
 for(let i=0;i<G.planeHp.length;i++){
  const pct=clamp(G.planeHp[i]/maxHp,0,1);
  const bar=list[i],fill=bar.firstChild;
  bar.classList.toggle('dead',pct<=0);
  fill.style.width=(pct*100).toFixed(1)+'%';
  fill.style.background=pct>.6?'#66f5a8':pct>.25?'#ffd269':'#ff5e4d';
 }
 const tag=wrap.querySelector('.resTag');
 if(tag)tag.textContent='替补 ×'+(G.reserves||0);
}
function updateHud(){
 const s=squad(),pre=G.phase==='pre',strafing=G.phase==='strafe';
 const assisted=$('assist').checked;
 const shot=isDive()&&!G.fired?diveSolution():isRocket()&&!G.fired?rocketSolution():null;
 const solution=shot||(isTorp()&&attacking()?intercept():null);
 drawBombSight(shot);
 markers(solution);drawCompass();drawMinimap();renderSquadHp();
 $('hud').classList.toggle('flakHit',(G.flakHitFlash||0)>0);
 if($('lockBadge'))$('lockBadge').textContent=document.pointerLockElement?'· 已锁鼠标':'· M 锁鼠标';
 const shownKn=isDive()&&attacking()?G.speedKn*lerp(.76,1,divePath(s,diveTime(),G.diveStart).speed):G.speedKn;
 $('speedVal').textContent=Math.round(shownKn);
 $('altVal').textContent='高度 '+fmt(G.alt)+' m';
 $('boostFill').style.strokeDasharray=(100*G.boost)+' 100';
 $('boostLabel').textContent=G.cooling?'冷却 '+G.cooling.toFixed(1)+' s':G.exhausted?'松开 W / S 恢复':'引擎 '+Math.round(G.boost*100)+'%';
 $('scoreLine').textContent='伤害 '+fmt(G.totalDamage)+'　命中 '+G.hits+'/'+G.fired;
 $('msg').textContent=G.message;$('msg').style.opacity=G.messageTime>0?'1':'0';
 visible('aimBarWrap',attacking()||strafing);
 const touch=matchMedia('(pointer:coarse)').matches;
 const click=touch?'点击':'左键';
 let title='',timer='',cue='',button='',tone='#e7f7ff';
 if(G.phase==='cruise'){
  title=click+'开始攻击';button='开始攻击';
  cue='A / D 转向 · 鼠标左右微调航向';
  if(touch)cue='拖动微调 · 按住方向键转弯';
  if(isRocket()){
   title=click+'进入低空攻击';button='进入攻击';
   cue=rocketGuidance(shot,assisted,click);
   if(assisted&&rocketCountdown().seconds>.25)title='巡航 · 调整火箭进场';
  }else if(isDive()){
   title=s.direct?click+'开始俯冲':click+'开始爬升';
   button=s.direct?'开始俯冲':'开始爬升';
   cue=bombGuidance(shot,assisted,click);
   if(assisted&&diveCountdown().seconds>.27)title='巡航 · 调整进场航线';
  }else if(assisted){
   const ahead=G.shipPos.clone().sub(G.planePos).dot(fwd(G.heading));
   const v=G.speedKn*s.spdFactor;
   const prepDistance=(s.preTime+Math.sqrt(2*s.altAttack/55))*v;
   const untilDive=(ahead-prepDistance-s.arming-225)/v-3.1;
   if(ahead<prepDistance+s.arming)cue='距离过近 · 建议重新进场';
   else if(untilDive>0){
    title='巡航 · 调整进场航向';
    cue='约 '+Math.ceil(untilDive)+' s 后建议俯冲 · '+click+'可随时开始';
   }else cue='现在进入俯冲 · 保持直飞收窄散布';
  }
 }else if(strafing){
  tone='#ff9057';
  const rem=Math.max(0,s.firingDelay-G.phaseT);
  title='机枪扫射 · 锁定落点';button='扫射中';
  timer=rem.toFixed(1)+' s';
  $('timerFill').style.width=clamp(1-G.phaseT/s.firingDelay,0,1)*100+'%';
  $('aimFill').style.width='100%';
  cue=rocketGuidance(shot,assisted,click);
 }else if(attacking()){
  const duration=pre?s.preTime:s.aimTime;
  tone=pre?'#ffda79':'#79ffbc';
  timer=Math.max(0,duration-G.phaseT).toFixed(1)+' s';
  title=pre?'准备攻击':click+(isTorp()?'投放鱼雷':isRocket()?'锁定扫射':'投弹');
  button=pre?'准备中':isTorp()?'投放鱼雷':isRocket()?'锁定扫射':'投弹';
  $('timerFill').style.width=clamp(1-G.phaseT/duration,0,1)*100+'%';
  $('aimFill').style.width=G.acc*100+'%';
  cue=Math.abs(G.turnInput)>.35?'转向中 · 散布增大':G.acc<.99?'保持直飞 · 瞄准 '+Math.round(G.acc*100)+'%':'散布最小';
  if(isRocket()){
   title=pre?'切入扫射航线':click+'扫射齐射 · '+s.ammo;
   cue=rocketGuidance(shot,assisted,click);
  }else if(isDive()){
   title=pre?(G.pitch<0?'爬升准备':'进入俯冲'):click+'投弹 · '+s.ammo;
   if(assisted&&tooEarlyToBomb()){
    title='目标仍在攻击区外';tone='#ffce83';
   }
   cue=bombGuidance(shot,assisted,click);
  }else if(!pre&&assisted){
   const contact=predictContact();
   if(G.shipPos.clone().sub(entryPoint()).dot(fwd(G.heading))>s.torpRange)cue='目标在射程外 · 继续接近';
   else if(G.acc<.66&&Math.abs(G.turnInput)<.15&&predictContact(1.5)==='hit'){
    cue='保持航向 · 等待提前点进入投放区';
   }else if(contact==='hit'&&G.acc>.65)cue='现在投放 · 已留足解锁距离';
   else if(contact==='dud'){
    tone='#ff9566';cue='距离过近 · 鱼雷无法解锁';
   }else if(!solution)cue='目标偏离 · 调整航向或重新进场';
   else if(solution.run<s.arming+TARGETS[G.shipKey].beam/2){
    tone='#ff9566';cue='距离过近 · 鱼雷可能无法解锁';
   }else if(Math.abs(solution.angle)>.046){
    cue=(solution.angle>0?'向左':'向右')+'微调 '+(Math.abs(solution.angle)*180/Math.PI).toFixed(1)+'° · 对准提前点';
   }else if(isTorp()&&G.acc>.9)cue='航向合适 · 预计 '+(solution.travel+solution.fall).toFixed(1)+' s 抵达';

  }
 }else if(G.phase==='run'){
  button='已投放';
  const t=torps[0];
  title=!t?(isRocket()?'火箭齐射':'炸弹下落'):t.state==='fall'?'鱼雷离机':t.armed?'鱼雷已解锁':'鱼雷入水';
  tone=t&&!t.armed?'#ffda79':'#9fffe1';
  cue=t&&!t.armed?'距解锁 '+fmt(s.arming-t.run)+' m':G.following?'投放跟随视角':'编队视角';
  if(t&&t.armed)cue=fmt(t.run)+' m · '+s.torpSpeed+' 节';
  if(isRocket()){
   title='火箭齐射';timer=Math.max(0,G.releaseTime-G.phaseT).toFixed(1)+' s';
   cue=s.weapon+' · '+s.ammo+' ×'+G.fired;
  }else if(isDive()){
   title='炸弹下落';timer=Math.max(0,G.releaseTime-G.phaseT).toFixed(1)+' s';
   cue=s.weapon+' · '+s.ammo+' ×'+G.fired;
  }
 }else{
  title=G.demo?'即将重复演示':touch?'再练一次':'左键或 Enter 重新进场';
  button='再练一次';cue=G.report?.lost?'中队全毁 · 蛇形机动避开黑云':G.sinking?'目标击沉':'';
  if(!isTorp()&&!G.sinking&&!G.report?.lost)cue=G.fires.filter(Boolean).length?'目标起火 · 持续伤害中':'落点图 · 舰艏向右';
 }
 $('hud').style.setProperty('--tone',tone);
 $('phaseText').textContent=title;$('timerText').textContent=timer;
 $('cue').textContent=cue;$('attackBtn').textContent=button;
 $('attackBtn').disabled=pre||strafing||G.phase==='run';
 if($('btnCool'))$('btnCool').disabled=G.boostUsed||G.phase==='result';
 if($('btnFollow'))$('btnFollow').disabled=!G.fired;
 if(G.demo&&G.phase!=='result')$('phaseText').textContent='直航演示 · '+title;
}
function step(dt){
 G.time+=dt;
 if(G.time>=G.mouseReadyAt)G.mouseReady=true;
 demoLogic();
 updatePlane(dt);updateShip(dt);updatePhase(dt);
 updateTorps(dt);updateBombs(dt);updateRockets(dt);updateDoT(dt);
 updateAA(dt);updateParticles(dt);
 G.shake*=Math.exp(-dt*3.2);
 fireballs.forEach(f=>{
  if(f.t<=0){f.s.material.opacity=0;return;}
  f.t=Math.max(0,f.t-dt);
  const k=1-f.t/f.max;
  f.s.scale.setScalar(f.size*(.4+k*1.15));
  f.s.material.opacity=.88*(1-k);f.s.position.y+=dt*17;
 });
}
function paint(dt){
 cameraPose(dt);
 updateAimVisuals();
 if(G.started){updateHud();updateDmg(dt);}
 renderer.render(scene,camera);
}
let lastT=performance.now(),accum=0,frameEma=16,frames=0;
function animate(now){
 const dt=clamp((now-lastT)*.001,0,.16);
 lastT=now;
 if(!G.paused){
  if(G.started){
   accum+=dt;
   while(accum>=1/60){step(1/60);accum-=1/60;}
  }else if(!reduced)menuTime+=dt;
  paint(dt);
  frameEma=frameEma*.95+dt*50;
  if(++frames%100===0&&frameEma>36&&pixelRatioNow>.78){
   pixelRatioNow=Math.max(.78,pixelRatioNow-.2);
   renderer.setPixelRatio(pixelRatioNow);
   if(pixelRatioNow<1)sun.castShadow=false;
  }
 }
 requestAnimationFrame(animate);
}
window.addEventListener('resize',()=>{
 camera.aspect=innerWidth/innerHeight;
 renderer.setSize(innerWidth,innerHeight);
 paint(0);
});
if(matchMedia('(pointer:coarse)').matches){
 $('rocketQuick').textContent='拖动转向 · 点击锁定扫射 · 延迟后齐射　建议横屏';
 $('diveQuick').textContent='拖动转向 · 点击攻击 · 绿框时投弹　建议横屏';
 $('torpQuick').textContent='拖动转向 · 点击攻击 · 变绿后投放　建议横屏';
}
// Direct links open the requested briefing without starting the clock.
const launchOptions=new URLSearchParams(location.search);
if(launchOptions.get('mode')==='dive'||launchOptions.get('mode')==='rocket'){
 $('modeSel').value=lastLoadout[launchOptions.get('mode')];
 if(launchOptions.get('range')==='short')$('rangeSel').value='0';
}
updateLoadout();resetGame();paint(0);
requestAnimationFrame(animate);
