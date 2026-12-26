'use strict';
/* ================= 粒子 ================= */
var PMAX=2600,pGeo=new THREE.BufferGeometry();
var pPos=new Float32Array(PMAX*3),pCol=new Float32Array(PMAX*3),pVel=new Float32Array(PMAX*3),pLife=new Float32Array(PMAX),pGrav=new Float32Array(PMAX);
pGeo.setAttribute('position',new THREE.BufferAttribute(pPos,3));
pGeo.setAttribute('color',new THREE.BufferAttribute(pCol,3));
var softTex=noiseCanvas(64,function(g,s){
 var gr=g.createRadialGradient(s/2,s/2,0,s/2,s/2,s/2);
 gr.addColorStop(0,'rgba(255,255,255,1)');gr.addColorStop(0.55,'rgba(255,255,255,0.55)');gr.addColorStop(1,'rgba(255,255,255,0)');
 g.fillStyle=gr;g.fillRect(0,0,s,s);
});
softTex.wrapS=softTex.wrapT=THREE.ClampToEdgeWrapping;
var points=new THREE.Points(pGeo,new THREE.PointsMaterial({size:4.6,map:softTex,vertexColors:true,transparent:true,opacity:0.92,depthWrite:false,sizeAttenuation:true}));
points.frustumCulled=false;points.renderOrder=7;scene.add(points);
var pCursor=0;
function spawnP(x,y,z,vx,vy,vz,life,r,g,b,grav){
 var i=pCursor;pCursor=(pCursor+1)%PMAX;
 pPos[i*3]=x;pPos[i*3+1]=y;pPos[i*3+2]=z;
 pVel[i*3]=vx;pVel[i*3+1]=vy;pVel[i*3+2]=vz;
 pCol[i*3]=r;pCol[i*3+1]=g;pCol[i*3+2]=b;pLife[i]=life;pGrav[i]=grav||0;
}
function burst(pos,n,speed,life,col,grav,up){
 for(var i=0;i<n;i++){
  var a=Math.random()*Math.PI*2,e=(Math.random()-0.25)*Math.PI;
  var sp=speed*(0.35+Math.random()*0.85);
  spawnP(pos.x,pos.y,pos.z,Math.cos(a)*Math.cos(e)*sp,Math.abs(Math.sin(e))*sp*(up||0.7)+speed*0.25,Math.sin(a)*Math.cos(e)*sp,
   life*(0.6+Math.random()*0.8),col[0],col[1],col[2],grav);
 }
}
function updateParticles(dt){
 for(var i=0;i<PMAX;i++){
  if(pLife[i]<=0){pPos[i*3+1]=-500;continue;}
  pLife[i]-=dt;
  pVel[i*3+1]-=pGrav[i]*dt;
  pVel[i*3]*=(1-0.55*dt);pVel[i*3+2]*=(1-0.55*dt);
  pPos[i*3]+=pVel[i*3]*dt;pPos[i*3+1]+=pVel[i*3+1]*dt;pPos[i*3+2]+=pVel[i*3+2]*dt;
  if(pPos[i*3+1]<0.4&&pGrav[i]>0){pPos[i*3+1]=0.4;pVel[i*3+1]*=-0.25;}
 }
 pGeo.attributes.position.needsUpdate=true;pGeo.attributes.color.needsUpdate=true;
}
/* 火球 sprite 池 */
var fireballs=[];
for(var fb=0;fb<10;fb++){
 var fs=new THREE.Sprite(new THREE.SpriteMaterial({map:softTex,color:0xffa63d,transparent:true,opacity:0,depthWrite:false}));
 fs.renderOrder=8;scene.add(fs);fireballs.push({s:fs,t:0,max:1,size:60});
}
function fireball(pos,size){
 for(var i=0;i<fireballs.length;i++)if(fireballs[i].t<=0){
  var f=fireballs[i];f.t=f.max=0.85;f.size=size;f.s.position.copy(pos);return;
 }
}
/* ================= 音效（合成） ================= */
var AC=null,masterGain=null,engineOsc=null,engineGain=null,audioMuted=false;
function setMuted(muted){
 audioMuted=!!muted;
 if(masterGain&&AC)masterGain.gain.setValueAtTime(audioMuted?0:1,AC.currentTime);
}
function initAudio(){
 if(AC){if(AC.state==='suspended')AC.resume();return;}
 try{
  AC=new (window.AudioContext||window.webkitAudioContext)();
  masterGain=AC.createGain();masterGain.gain.value=audioMuted?0:1;
  masterGain.connect(AC.destination);
  engineOsc=AC.createOscillator();engineOsc.type='sawtooth';engineOsc.frequency.value=72;
  var lp=AC.createBiquadFilter();lp.type='lowpass';lp.frequency.value=420;
  engineGain=AC.createGain();engineGain.gain.value=0.0;
  engineOsc.connect(lp);lp.connect(engineGain);engineGain.connect(masterGain);engineOsc.start();
 }catch(e){AC=null;}
}
function beep(freq,dur,type,vol){
 if(!AC||audioMuted)return;var o=AC.createOscillator(),g=AC.createGain();
 o.type=type||'sine';o.frequency.value=freq;
 g.gain.setValueAtTime(vol||0.08,AC.currentTime);
 g.gain.exponentialRampToValueAtTime(0.0001,AC.currentTime+dur);
 o.connect(g);g.connect(masterGain);o.start();o.stop(AC.currentTime+dur);
}
function noiseBurst(dur,vol,lowFreq){
 if(!AC||audioMuted)return;
 var len=Math.max(1,Math.floor(AC.sampleRate*dur)),buf=AC.createBuffer(1,len,AC.sampleRate),d=buf.getChannelData(0);
 for(var i=0;i<len;i++)d[i]=(Math.random()*2-1)*(1-i/len);
 var src=AC.createBufferSource();src.buffer=buf;
 var f=AC.createBiquadFilter();f.type='lowpass';f.frequency.value=lowFreq||900;
 var g=AC.createGain();g.gain.value=vol;
 src.connect(f);f.connect(g);g.connect(masterGain);src.start();
}
function playBombWhistle(dur){
 if(!AC||audioMuted)return;
 var t=AC.currentTime,d=clamp(dur||1.2,0.5,1.8);
 var o=AC.createOscillator(),g=AC.createGain();
 o.type='sine';o.frequency.setValueAtTime(920,t);o.frequency.exponentialRampToValueAtTime(240,t+d);
 g.gain.setValueAtTime(0.002,t);g.gain.linearRampToValueAtTime(0.032,t+0.15);
 g.gain.exponentialRampToValueAtTime(0.0001,t+d);
 o.connect(g);g.connect(masterGain);o.start(t);o.stop(t+d);
}
function playTorpArmSound(){
 if(!AC||audioMuted)return;
 var t=AC.currentTime;
 [[1320,0,0.09,0.045],[1760,0.085,0.14,0.045]].forEach(function(n){
  var o=AC.createOscillator(),g=AC.createGain();
  o.type='sine';o.frequency.value=n[0];
  g.gain.setValueAtTime(n[3],t+n[1]);g.gain.exponentialRampToValueAtTime(0.0001,t+n[1]+n[2]);
  o.connect(g);g.connect(masterGain);o.start(t+n[1]);o.stop(t+n[1]+n[2]);
 });
}
function playCitadelSound(){
 if(!AC||audioMuted)return;
 noiseBurst(0.55,0.22,380);
 var t=AC.currentTime;
 [[110,0.45,'triangle',0.14],[580,0.34,'sine',0.065],[870,0.28,'sine',0.045]].forEach(function(n){
  var o=AC.createOscillator(),g=AC.createGain();
  o.type=n[2];o.frequency.setValueAtTime(n[0],t);
  if(n[0]<200)o.frequency.exponentialRampToValueAtTime(48,t+n[1]);
  g.gain.setValueAtTime(n[3],t);g.gain.exponentialRampToValueAtTime(0.0001,t+n[1]);
  o.connect(g);g.connect(masterGain);o.start(t);o.stop(t+n[1]);
 });
}
function playFlakBoom(){
 if(!AC||audioMuted)return;
 noiseBurst(0.24,0.16,620);beep(155,0.18,'triangle',0.09);
}
function playSunkHorn(){
 if(!AC||audioMuted)return;
 var t=AC.currentTime;
 [146.8,220,293.7].forEach(function(f){
  var o=AC.createOscillator(),g=AC.createGain();
  o.type='sawtooth';o.frequency.value=f;
  var lp=AC.createBiquadFilter();lp.type='lowpass';lp.frequency.value=480;
  g.gain.setValueAtTime(0.001,t);g.gain.linearRampToValueAtTime(0.036,t+0.12);
  g.gain.exponentialRampToValueAtTime(0.0001,t+1.35);
  o.connect(lp);lp.connect(g);g.connect(masterGain);o.start(t);o.stop(t+1.35);
 });
}
/* ================= WoWS 风格命中勋带 ================= */
var RIBBON_META={
 citadel:{label:'核心区',cls:'rb-cit',glyph:'◆'},
 torp:{label:'鱼雷命中',cls:'rb-torp',glyph:'▲'},
 pen:{label:'命中击穿',cls:'rb-pen',glyph:'●'},
 over:{label:'过穿',cls:'rb-over',glyph:'◎'},
 shatter:{label:'未击穿',cls:'rb-shat',glyph:'✕'},
 bounce:{label:'跳弹',cls:'rb-bnc',glyph:'↗'},
 fire:{label:'起火',cls:'rb-fire',glyph:'▲'},
 flood:{label:'进水',cls:'rb-flood',glyph:'≈'},
 dud:{label:'未解锁',cls:'rb-dud',glyph:'−'},
 sunk:{label:'击毁目标',cls:'rb-sunk',glyph:'★'}
};
var ribbonCounts={};
function clearRibbons(){
 ribbonCounts={};
 var el=$('ribbons');if(el)el.innerHTML='';
}
function addRibbon(kind,n){
 var meta=RIBBON_META[kind];if(!meta)return;
 ribbonCounts[kind]=(ribbonCounts[kind]||0)+(n||1);
 var box=$('ribbons');if(!box)return;
 var item=box.querySelector('[data-rb="'+kind+'"]');
 if(!item){
  item=document.createElement('div');
  item.className='ribbon '+meta.cls;
  item.setAttribute('data-rb',kind);
  item.innerHTML='<i>'+meta.glyph+'</i><span>'+meta.label+'</span><b></b>';
  box.appendChild(item);
 }
 item.querySelector('b').textContent='×'+ribbonCounts[kind];
 item.classList.remove('pop');void item.offsetWidth;item.classList.add('pop');
}
/* ================= 防空黑云 Sprite 池 ================= */
var flakTex=noiseCanvas(128,function(g,s){
 g.clearRect(0,0,s,s);
 for(var i=0;i<36;i++){
  var a=Math.random()*Math.PI*2,r=Math.pow(Math.random(),.7)*s*0.26;
  var x=s*0.5+Math.cos(a)*r,y=s*0.5+Math.sin(a)*r,rad=s*(0.08+Math.random()*0.15);
  var gr=g.createRadialGradient(x,y,0,x,y,rad);
  var v=6+Math.floor(Math.random()*14);
  gr.addColorStop(0,'rgba('+v+','+(v+1)+','+(v+3)+',0.95)');
  gr.addColorStop(0.55,'rgba('+(v+4)+','+(v+5)+','+(v+8)+',0.58)');
  gr.addColorStop(1,'rgba(8,10,12,0)');
  g.fillStyle=gr;g.fillRect(0,0,s,s);
 }
});
flakTex.wrapS=flakTex.wrapT=THREE.ClampToEdgeWrapping;
var flakPool=[];
for(var fk=0;fk<28;fk++){
 var fCloud=new THREE.Sprite(new THREE.SpriteMaterial({map:flakTex,color:0x1b2026,transparent:true,opacity:0,depthWrite:false,fog:false}));
 var fCore=new THREE.Sprite(new THREE.SpriteMaterial({map:softTex,color:0xff7b29,transparent:true,opacity:0,depthWrite:false,fog:false}));
 fCloud.renderOrder=7;fCore.renderOrder=8;
 fCloud.visible=false;fCore.visible=false;
 scene.add(fCloud);scene.add(fCore);
 flakPool.push({cloud:fCloud,core:fCore,pos:new THREE.Vector3(),age:0,max:2.6,radius:44,active:false,hitSet:new Set()});
}
function clearFlakClouds(){
 flakPool.forEach(function(c){c.active=false;c.cloud.visible=false;c.core.visible=false;c.hitSet.clear();});
}
function spawnFlakCloud(pos,radius){
 for(var i=0;i<flakPool.length;i++){
  var c=flakPool[i];
  if(!c.active){
   c.active=true;c.age=0;c.max=2.45;c.radius=radius||44;c.pos.copy(pos);c.hitSet.clear();
   c.cloud.position.copy(pos);c.core.position.copy(pos);
   c.cloud.visible=true;c.core.visible=true;
   c.cloud.scale.setScalar(c.radius*1.4);c.core.scale.setScalar(c.radius*0.85);
   return c;
  }
 }
 return null;
}
var triTex=noiseCanvas(128,function(g,s){
 g.clearRect(0,0,s,s);
 g.beginPath();g.moveTo(s*0.5,s*0.82);g.lineTo(s*0.14,s*0.22);g.lineTo(s*0.86,s*0.22);g.closePath();
 g.fillStyle='rgba(255,255,255,0.95)';g.fill();
 g.lineWidth=7;g.strokeStyle='rgba(20,40,50,0.85)';g.stroke();
});
triTex.wrapS=triTex.wrapT=THREE.ClampToEdgeWrapping;
/* 伤害数字 */
var dmgEls=[];
function spawnDmg(worldPos,text,cls){
 var el=document.createElement('div');el.className='dmg '+(cls||'');el.textContent=text;
 document.body.appendChild(el);
 dmgEls.push({el:el,pos:worldPos.clone(),t:0});
}
function updateDmg(dt){
 for(var i=dmgEls.length-1;i>=0;i--){
  var d=dmgEls[i];d.t+=dt;d.pos.y+=dt*15;
  var v=d.pos.clone().project(camera);
  if(v.z>1||d.t>1.9){d.el.remove();dmgEls.splice(i,1);continue;}
  d.el.style.left=((v.x*0.5+0.5)*innerWidth)+'px';
  d.el.style.top=((-v.y*0.5+0.5)*innerHeight)+'px';
  d.el.style.opacity=String(clamp(1.9-d.t,0,1));
 }
}
var msgTimer=null;
