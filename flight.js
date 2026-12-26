'use strict';

// Positive world heading points left in this chase camera (+Z is forward).
// Mouse movement changes the requested heading once. A/D command a turn rate.
const canvas=renderer.domElement;
let drag=null;
function clearInput(){
 G.keys={};G.keyTurn=0;G.mouseReady=false;G.mouseTurn=0;G.turnInput=0;G.freeLook=false;
 G.look=0;G.lookPitch=0;
 drag=null;
}
function setDemo(on){
 G.demo=on;
 $('demoBtn').textContent=on?'接管飞行':'自动演示';
 $('demoBtn').classList.toggle('on',on);
}
function takeControl(){
 if(G.demo)setDemo(false);
}
function updateLoadout(){
 const s=SQUADS[$('modeSel').value];
 $('loadout').textContent=s.weapon+' ×'+s.count+(s.arming?'　'+s.torpSpeed+' 节　'+s.arming+' m 解锁　'+(s.torpRange/1000)+' km':'　'+s.preTime+' s 准备　'+s.shrinkTime+' s 缩圈');
 $('speedSel').options[0].textContent='极速 · '+TARGETS[$('targetSel').value].speed+' 节';
 if(G.paused)$('startBtn').textContent=setupChanged()?'重新进场':'继续训练';
}
function setupChanged(){
 return ['modeSel','targetSel','speedSel'].some(id=>$(id).value!==G.settings[id])||G.evade!==$('evade').checked;
}
function startPass(demo=false){
 initAudio();
 $('options').open=false;
 document.body.classList.remove('briefing');
 G.started=true;
 G.settings=Object.fromEntries(['modeSel','targetSel','speedSel'].map(id=>[id,$(id).value]));
 G.evade=$('evade').checked;
 resetGame();
 setDemo(demo);
 if(engineGain)engineGain.gain.value=.021;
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
 $('overlay').scrollTop=0;
}
$('startBtn').onclick=resume;
$('demoStartBtn').onclick=()=>startPass(true);
$('demoBtn').onclick=()=>G.demo?takeControl():startPass(true);
$('helpBtn').onclick=()=>openMenu();
$('resetBtn').onclick=()=>startPass();
$('sense').oninput=()=>$('senseValue').value=$('sense').value+'%';
for(const id of ['targetSel','speedSel','modeSel','evade'])$(id).onchange=updateLoadout;
function fire(){
 if(!airborne())return;
 takeControl();
 if(G.phase==='result')startPass();
 else tryAttackAction();
}
$('attackBtn').onclick=fire;
canvas.addEventListener('contextmenu',e=>e.preventDefault());
canvas.addEventListener('pointerdown',e=>{
 if(!airborne())return;
 if(e.pointerType==='mouse'){
  if(e.button===0&&!G.freeLook){G.mouseReady=true;fire();}
  if(e.button===2){G.freeLook=true;G.mouseTurn=0;}
 }else{
  drag={id:e.pointerId,x:e.clientX};
  canvas.setPointerCapture(e.pointerId);
 }
});
canvas.addEventListener('pointermove',e=>{
 if(!airborne()||e.ctrlKey)return;
 let dx=e.movementX;
 if(e.pointerType!=='mouse'){
  if(!drag||drag.id!==e.pointerId)return;
  dx=(e.clientX-drag.x)*2.4;
  drag.x=e.clientX;
 }
 const gain=Number($('sense').value)*.01;
 if(G.freeLook){
  G.look=clamp(G.look-dx*.006*gain,-Math.PI,Math.PI);
  G.lookPitch=clamp(G.lookPitch+e.movementY*.003,-.14,.5);
 }else if(dx&&G.phase!=='result'){
  // Ignore travel from a menu button to the sight. The first centered
  // event arms relative steering without applying the entry displacement.
  if(G.demo)return;
  if(e.pointerType==='mouse'&&!document.pointerLockElement&&!G.mouseReady){
   if(Math.abs(e.clientX-innerWidth*.5)<innerWidth*.085)G.mouseReady=true;
   return;
  }
  takeControl();
  const rate=attacking()?.00064:.00155;
  const limit=attacking()?.13:.39;
  G.mouseTurn=clamp(G.mouseTurn-dx*gain*rate,-limit,limit);
 }
});
function releasePointer(e){
 if(e.button===2||e.type==='pointercancel')G.freeLook=false;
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
holdButton('btnLeft','a');holdButton('btnRight','d');
holdButton('btnFast','w');holdButton('btnSlow','s');
window.addEventListener('keydown',e=>{
 if(e.altKey||e.metaKey||e.ctrlKey)return;
 const key=e.key.toLowerCase();
 if(key==='escape'&&!e.repeat){
  if(G.paused)resume();
  else if(G.started)openMenu();
  return;
 }
 if(!airborne()){
  if(e.target.matches('select,input,button,summary'))return;
  if(!e.repeat&&key==='enter')resume();
  if(!e.repeat&&['2','3'].includes(key)){
   const mode=key==='2'?'torp':'bomb';
   if($('modeSel').value===mode)startPass();
   else{$('modeSel').value=mode;updateLoadout();}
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
 if(key==='r'){
  if(G.boostUsed){showMsg('本次进场已使用冷却');return;}
  G.boost=1;G.exhausted=false;G.cooling=5;G.boostUsed=true;
  showMsg('发动机已冷却 · 5 s');
 }
 if(key==='c'&&G.fired){
  G.following=!G.following;
  $('follow').checked=G.following;
 }
 if(key==='m'){
  if(document.pointerLockElement)document.exitPointerLock();
  else if(canvas.requestPointerLock)canvas.requestPointerLock()?.catch(()=>showMsg('浏览器未允许锁定鼠标'));
 }
});
window.addEventListener('keyup',e=>{G.keys[e.key.toLowerCase()]=false});

function updatePlane(dt){
 const s=squad(),k=G.keys;
 const intent=Number(!!(k.a||k.arrowleft))-Number(!!(k.d||k.arrowright));
 const maxRate=attacking()?.24:.63;
 const steering=intent*(attacking()?.75:1);
 const response=intent?8:20;
 G.keyTurn=lerp(G.keyTurn||0,steering,1-Math.exp(-response*dt));
 const mouseStep=clamp(G.mouseTurn*(1-Math.exp(-16*dt)),-maxRate*dt,maxRate*dt);
 G.mouseTurn-=mouseStep;
 G.turnInput=clamp(G.keyTurn+mouseStep/(maxRate*dt),-1,1);
 G.heading+=G.turnInput*maxRate*dt;
 G.bank=lerp(G.bank,-G.turnInput*(attacking()?.36:.64),1-Math.exp(-dt*6));
 G.cooling=Math.max(0,G.cooling-dt);
 const throttle=Number(!!(k.w||k.arrowup))-Number(!!(k.s||k.arrowdown));
 if(G.exhausted&&!throttle&&G.boost>.08)G.exhausted=false;
 const use=G.exhausted?0:throttle;
 if(G.cooling<=0)G.boost=clamp(G.boost+dt*(use?-1/10:1/18),0,1);
 if(G.boost===0)G.exhausted=true;
 const speed=use>0?s.maxSpd:use<0?s.minSpd:s.cruise;
 G.speedKn=lerp(G.speedKn,speed,1-Math.exp(-dt*1.65));
 const goal=attacking()?s.altAttack:s.altCruise;
 G.alt=lerp(G.alt,goal,1-Math.exp(-dt*(attacking()?.95:.62)));
 G.planePos.addScaledVector(fwd(G.heading),G.speedKn*s.spdFactor*dt);
 G.planePos.y=G.alt;
 if(Math.hypot(G.planePos.x,G.planePos.z)>3900&&G.phase==='cruise'){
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
 const pitch=clamp((G.alt-(attacking()?squad().altAttack:squad().altCruise))*.003,-.21,.2);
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
 if(G.phase==='cruise'&&G.time>=1.3)tryAttackAction();
 if(G.phase==='aim'&&G.time>=(isTorp()?8.4:8))tryAttackAction();
 if(G.phase==='result'&&G.phaseT>=5)startPass(true);
}


let framing=0,blend=0,followPoint=new THREE.Vector3(),menuTime=0;
function resetView(){
 framing=0;blend=0;G.keyTurn=0;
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
  shipMesh.position.set(-145,0,725);
  camera.fov=portrait?62:46;
  camera.position.set(28+Math.sin(t*.34)*1.8,125+Math.sin(t*.38)*1.4,-31);
  camera.lookAt(portrait?2:13,117,1);
 }else{
  if(!G.freeLook){G.look*=Math.exp(-dt*11);G.lookPitch*=Math.exp(-dt*11);}
  const desiredBlend=G.following?1:0;
  blend=lerp(blend,desiredBlend,1-Math.exp(-dt*3.5));
  const dir=fwd(G.heading+G.look);
  const distance=(portrait?174:108)*(G.mode==='bomb'?1.27:1);
  const up=distance*((portrait?.485:.405)+G.lookPitch);
  const pos=G.planePos.clone().addScaledVector(dir,-distance);
  pos.y+=up;
  const aim=pos.clone().addScaledVector(dir,420);
  aim.y-=420*(.193+G.lookPitch);
  // Preserve enough horizontal room to see the broadside on narrow displays.
  const width=1.31+Math.max(0,shipSpeedKn()-27)*.022;
  let fov=Math.max(attacking()?49:54,Math.min(108,2*Math.atan(width/(2*camera.aspect))*180/Math.PI));
  fov+=(G.speedKn-squad().cruise)*.036;
  if(blend>.001&&G.releaseCenter){
   const forward=fwd(G.releaseHeading);
   if(G.phase==='run'){
    const travel=isTorp()?Math.max(0,G.phaseT-G.releaseTime)*squad().torpSpeed*KNOT:0;
    followPoint.copy(G.releaseCenter).addScaledVector(forward,travel);
   }
   const range=followPoint.distanceTo(G.shipPos);
   const near=clamp(1-range/480,0,1);
   const offset=(isTorp()?188:255)+near*85;
   const eye=followPoint.clone().addScaledVector(forward,-offset*(portrait?1.5:1));
   eye.y=isTorp()?86+near*21:210;
   const action=followPoint.clone().addScaledVector(forward,isTorp()?95:0);
   action.lerp(G.shipPos,G.phase==='result'?.9:.32);
   pos.lerp(eye,blend);aim.lerp(action,blend);
   fov=lerp(fov,portrait?65:52,blend);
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
  const offset=target.z<1&&!G.freeLook&&!G.fired?
   clamp(-Math.sign(target.x)*Math.max(0,Math.abs(target.x)*.5-.27),-.26,.26):0;
  framing=lerp(framing,offset,dt?1-Math.exp(-dt*5):1);
  camera.setViewOffset(innerWidth,innerHeight,-framing*innerWidth,0,innerWidth,innerHeight);
 }

 sky.position.copy(camera.position);
 sea.position.set(camera.position.x,0,camera.position.z);
 water.boat.value.set(shipMesh.position.x,shipMesh.position.z,Math.sin(G.shipHeading),Math.cos(G.shipHeading));
 water.time.value=G.started?G.time:menuTime;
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
 visible('shipTag',inside);visible('edge',!inside);
 if(inside){
  const x=clamp(target.x,70,innerWidth-70);
  place($('shipTag'),x,clamp(target.y-6,122,innerHeight-120));
  $('shipTagName').textContent=d.name+'　'+shipSpeedKn()+' kn';
  $('shipTagFill').style.width=G.shipHp/G.shipMaxHp*100+'%';
  $('shipTagDist').textContent=(G.phase==='result'?'':(distance/1000).toFixed(2)+' km　')+fmt(G.shipHp)+' HP';
 }else{
  const dx=G.shipPos.clone().sub(camera.position).dot(new THREE.Vector3(1,0,0).applyQuaternion(camera.quaternion));
  place($('edge'),dx>0?innerWidth-59:59,innerHeight*.38);
  const label=d.name+' '+(distance/1000).toFixed(1)+' km';
  $('edge').textContent=dx>0?label+' ▶':'◀ '+label;
 }
 const hint=solution&&$('assist').checked&&attacking()&&!G.freeLook;
 visible('lead',false);
 if(hint){
  const p=project(solution.target);
  if(p.front&&p.y>70&&p.y<innerHeight*.76&&p.x>18&&p.x<innerWidth-18){
   visible('lead',true);place($('lead'),p.x,p.y);
  }
 }
 visible('reticle',!G.freeLook&&!G.fired);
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
 const ctx=$('minimap').getContext('2d'),r=180,scale=r/3800;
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
 icon(G.planePos,G.heading,'#a0ffec',true);
 if(attacking()){
  ctx.strokeStyle='#a6ffde';ctx.beginPath();ctx.moveTo(...px(entryPoint()));
  ctx.lineTo(...px(entryPoint().addScaledVector(fwd(G.heading),squad().torpRange||360)));ctx.stroke();
 }
 torps.forEach(t=>{ctx.fillStyle=t.armed?'white':'#ffd36a';ctx.beginPath();ctx.arc(...px(t.pos),4,0,6.29);ctx.fill()});
 ctx.fillStyle='white';ctx.font='bold 21px system-ui';ctx.textAlign='center';ctx.fillText('N',r,31);
 ctx.restore();
}


function updateHud(){
 const s=squad(),pre=G.phase==='pre';
 const assisted=$('assist').checked;
 const solution=attacking()?intercept():null;
 markers(solution);drawCompass();drawMinimap();
 $('speedVal').textContent=Math.round(G.speedKn);
 $('altVal').textContent='高度 '+fmt(G.alt)+' m';
 $('boostFill').style.strokeDasharray=(100*G.boost)+' 100';
 $('boostLabel').textContent=G.cooling?'冷却 '+G.cooling.toFixed(1)+' s':G.exhausted?'松开 W / S 恢复':'引擎 '+Math.round(G.boost*100)+'%';
 $('scoreLine').textContent='伤害 '+fmt(G.totalDamage)+'　命中 '+G.hits+'/'+G.fired;
 $('msg').textContent=G.message;$('msg').style.opacity=G.messageTime>0?'1':'0';
 visible('aimBarWrap',attacking());
 const touch=matchMedia('(pointer:coarse)').matches;
 const click=touch?'点击':'左键';
 let title='',timer='',cue='',button='',tone='#e7f7ff';
 if(G.phase==='cruise'){
  title=click+'开始攻击';button='开始攻击';
  cue='A / D 转向 · 鼠标左右微调航向';
  if(touch)cue='拖动微调 · 按住方向键转弯';
  if(assisted&&isTorp()){
   const ahead=G.shipPos.clone().sub(G.planePos).dot(fwd(G.heading));
   if(ahead<(s.preTime+1)*G.speedKn*s.spdFactor+s.arming)cue='距离过近 · 建议重新进场';
   else if(G.time<4)cue='现在进入俯冲 · 保持直飞收窄散布';
  }
 }else if(attacking()){
  const duration=pre?s.preTime:s.aimTime;
  tone=pre?'#ffda79':'#79ffbc';
  timer=Math.max(0,duration-G.phaseT).toFixed(1)+' s';
  title=pre?'准备攻击':click+(isTorp()?'投放鱼雷':'投弹');
  button=pre?'准备中':isTorp()?'投放鱼雷':'投弹';
  $('timerFill').style.width=clamp(1-G.phaseT/duration,0,1)*100+'%';
  $('aimFill').style.width=G.acc*100+'%';
  cue=Math.abs(G.turnInput)>.35?'转向中 · 散布增大':G.acc<.99?'保持直飞 · 瞄准 '+Math.round(G.acc*100)+'%':'散布最小';
  if(!pre&&assisted){
   const contact=isTorp()?predictContact():null;
   if(contact==='hit'&&G.acc>.65)cue='现在投放 · 已留足解锁距离';
   else if(contact==='dud'){
    tone='#ff9566';cue='距离过近 · 鱼雷无法解锁';
   }else if(!solution)cue='目标偏离 · 调整航向或重新进场';
   else if(isTorp()&&solution.run<s.arming+TARGETS[G.shipKey].beam/2){
    tone='#ff9566';cue='距离过近 · 鱼雷可能无法解锁';
   }else if(Math.abs(solution.angle)>.046){
    cue=(solution.angle>0?'向左':'向右')+'微调 '+(Math.abs(solution.angle)*180/Math.PI).toFixed(1)+'° · 对准提前点';
   }else if(isTorp()&&G.acc>.9)cue='航向合适 · 预计 '+(solution.travel+solution.fall).toFixed(1)+' s 抵达';
   else if(!isTorp())cue=solution.along>45?'接近投弹点':solution.along< -45?'已越过投弹点':'现在投弹';
  }
 }else if(G.phase==='run'){
  button='已投放';
  const t=torps[0];
  title=!t?'炸弹下落':t.state==='fall'?'鱼雷离机':t.armed?'鱼雷已解锁':'鱼雷入水';
  tone=t&&!t.armed?'#ffda79':'#9fffe1';
  cue=t&&!t.armed?'距解锁 '+fmt(s.arming-t.run)+' m':G.following?'投放跟随视角':'编队视角';
  if(t&&t.armed)cue=fmt(t.run)+' m · '+s.torpSpeed+' 节';
 }else{
  title=G.demo?'即将重复演示':touch?'再练一次':'左键或 Enter 重新进场';
  button='再练一次';cue=G.sinking?'目标击沉':'';
 }
 $('hud').style.setProperty('--tone',tone);
 $('phaseText').textContent=title;$('timerText').textContent=timer;
 $('cue').textContent=cue;$('attackBtn').textContent=button;
 $('attackBtn').disabled=pre||G.phase==='run';
 if(G.demo&&G.phase!=='result')$('phaseText').textContent='直航演示 · '+title;
}
function step(dt){
 G.time+=dt;
 demoLogic();
 updatePlane(dt);updateShip(dt);updatePhase(dt);
 updateTorps(dt);updateBombs(dt);updateDoT(dt);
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
 document.querySelector('.quick').textContent='拖动转向 · 点击攻击 · 变绿后投放　建议横屏';
}
updateLoadout();resetGame();paint(0);
requestAnimationFrame(animate);
