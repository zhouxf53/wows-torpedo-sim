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
var AC=null,masterGain=null,engineOsc=null,engineGain=null,audioMuted=false,voiceEnabled=true;
var voiceBuffers={},voiceLoading={},voiceSrc=null,voicePrio=0,voiceUntil=0;
function stopVoice(){
 if(voiceSrc){try{voiceSrc.stop();}catch(e){}voiceSrc=null;}
 voicePrio=0;voiceUntil=0;
}
function setMuted(muted){
 audioMuted=!!muted;
 if(audioMuted)stopVoice();
 if(masterGain&&AC)masterGain.gain.setValueAtTime(audioMuted?0:1,AC.currentTime);
}
function setVoiceEnabled(on){
 voiceEnabled=!!on;
 if(!voiceEnabled)stopVoice();
}
function playRadioClick(){
 if(!AC||audioMuted)return;
 noiseBurst(0.022,0.045,2600);
}
function playVoice(key,prio){
 prio=prio||1;
 if(!voiceEnabled||audioMuted||!AC||!masterGain)return;
 if(typeof G!=='undefined'&&G.demo)return;
 var clips=window.VOICE_CLIPS;
 if(!clips||!clips[key])return;
 var clip=clips[key];
 if(Array.isArray(clip))clip=clip[Math.floor(Math.random()*clip.length)];
 if(window.VOICE_FILES&&window.VOICE_FILES[clip]){key=clip;clip=window.VOICE_FILES[clip];}
 var now=AC.currentTime;
 if(voiceSrc&&now<voiceUntil){
  if(prio<=voicePrio)return;
  stopVoice();
 }else if(now<voiceUntil+0.25&&prio<=voicePrio){
  return;
 }
 function startBuf(buf){
  if(!AC||audioMuted||!voiceEnabled)return;
  var t=AC.currentTime;
  if(voiceSrc&&t<voiceUntil&&prio<=voicePrio)return;
  stopVoice();
  playRadioClick();
  var src=AC.createBufferSource();
  src.buffer=buf;
  var g=AC.createGain();g.gain.value=0.82;
  src.connect(g);g.connect(masterGain);
  voiceSrc=src;voicePrio=prio;voiceUntil=t+buf.duration;
  src.onended=function(){if(voiceSrc===src){voiceSrc=null;voicePrio=0;}};
  src.start(t+0.02);
 }
 if(voiceBuffers[key]){startBuf(voiceBuffers[key]);return;}
 if(voiceLoading[key])return;
 voiceLoading[key]=true;
 try{
  var bin=atob(clip),bytes=new Uint8Array(bin.length);
  for(var i=0;i<bin.length;i++)bytes[i]=bin.charCodeAt(i);
  AC.decodeAudioData(bytes.buffer.slice(0),function(buf){
   voiceBuffers[key]=buf;voiceLoading[key]=false;startBuf(buf);
  },function(){voiceLoading[key]=false;});
 }catch(e){voiceLoading[key]=false;}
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
function playMgBurst(){
 if(!AC||audioMuted)return;
 var t=AC.currentTime;
 var o=AC.createOscillator(),g=AC.createGain();
 o.type='square';o.frequency.setValueAtTime(185+Math.random()*55,t);
 o.frequency.exponentialRampToValueAtTime(82,t+0.032);
 g.gain.setValueAtTime(0.028,t);g.gain.exponentialRampToValueAtTime(0.0001,t+0.036);
 o.connect(g);g.connect(masterGain);o.start(t);o.stop(t+0.04);
}
function playRocketSalvo(){
 if(!AC||audioMuted)return;
 noiseBurst(0.55,0.14,1900);
 var t=AC.currentTime;
 var o=AC.createOscillator(),g=AC.createGain();
 o.type='sawtooth';o.frequency.setValueAtTime(340,t);
 o.frequency.exponentialRampToValueAtTime(95,t+0.48);
 g.gain.setValueAtTime(0.065,t);g.gain.exponentialRampToValueAtTime(0.0001,t+0.50);
 o.connect(g);g.connect(masterGain);o.start(t);o.stop(t+0.52);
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
/* ================= 防空黑云 Sprite 池（多层体积烟团 + 爆闪） ================= */
function makeFlakSmokeTex(seed,dark){
 var t=noiseCanvas(256,function(g,s){
  g.clearRect(0,0,s,s);
  var rng=function(){seed=(seed*1664525+1013904223)>>>0;return seed/4294967296;};
  // Build an irregular, torn WWII flak silhouette with subtle sun-lit upper ridges.
  for(var i=0;i<58;i++){
   var a=rng()*Math.PI*2;
   var lobe=0.72+0.34*Math.sin(a*3+seed)+0.2*Math.cos(a*5-seed);
   var dist=Math.pow(rng(),.68)*s*0.29*lobe;
   var x=s*0.5+Math.cos(a)*dist,y=s*0.5+Math.sin(a)*dist;
   var rad=s*(0.065+rng()*0.135);
   var topLight=Math.max(0,(s*0.55-y)/(s*0.55));
   var base=dark?(16+Math.floor(topLight*28+rng()*14)):(34+Math.floor(topLight*42+rng()*20));
   var gr=g.createRadialGradient(x-rad*0.18,y-rad*0.22,rad*0.08,x,y,rad);
   var a0=(dark?0.62:0.42)*(0.65+rng()*0.55);
   gr.addColorStop(0,'rgba('+(base+12)+','+(base+14)+','+(base+18)+','+a0.toFixed(2)+')');
   gr.addColorStop(0.55,'rgba('+base+','+(base+2)+','+(base+5)+','+(a0*0.58).toFixed(2)+')');
   gr.addColorStop(1,'rgba('+base+','+base+','+(base+3)+',0)');
   g.fillStyle=gr;g.fillRect(0,0,s,s);
  }
  // Dark soot pockets in the center for depth
  for(var j=0;j<18;j++){
   var a2=rng()*Math.PI*2,d2=rng()*s*0.16;
   var x2=s*0.5+Math.cos(a2)*d2,y2=s*0.5+Math.sin(a2)*d2,r2=s*(0.04+rng()*0.08);
   var gr2=g.createRadialGradient(x2,y2,0,x2,y2,r2);
   gr2.addColorStop(0,'rgba(10,11,14,'+(dark?0.58:0.32)+')');
   gr2.addColorStop(1,'rgba(10,11,14,0)');
   g.fillStyle=gr2;g.fillRect(0,0,s,s);
  }
 });
 t.wrapS=t.wrapT=THREE.ClampToEdgeWrapping;
 return t;
}
var flakDarkTex=makeFlakSmokeTex(1337,true);
var flakWispTex=makeFlakSmokeTex(7919,false);
var flakFlashTex=noiseCanvas(128,function(g,s){
 g.clearRect(0,0,s,s);
 var cx=s*0.5,cy=s*0.5;
 var gr=g.createRadialGradient(cx,cy,0,cx,cy,s*0.48);
 gr.addColorStop(0,'rgba(255,250,210,1)');
 gr.addColorStop(0.22,'rgba(255,172,64,0.92)');
 gr.addColorStop(0.55,'rgba(235,84,22,0.45)');
 gr.addColorStop(1,'rgba(180,40,10,0)');
 g.fillStyle=gr;g.fillRect(0,0,s,s);
 // Jagged detonation spikes
 g.save();g.translate(cx,cy);
 for(var i=0;i<11;i++){
  g.rotate(Math.PI*2/11+(i%2?0.12:-0.08));
  var len=s*(0.24+(i%3)*0.09);
  var sg=g.createLinearGradient(0,0,len,0);
  sg.addColorStop(0,'rgba(255,240,180,0.9)');sg.addColorStop(0.5,'rgba(255,120,30,0.5)');sg.addColorStop(1,'rgba(255,80,10,0)');
  g.fillStyle=sg;g.beginPath();g.moveTo(0,-2.5);g.lineTo(len,0);g.lineTo(0,2.5);g.closePath();g.fill();
 }
 g.restore();
});
flakFlashTex.wrapS=flakFlashTex.wrapT=THREE.ClampToEdgeWrapping;
var flakPool=[];
for(var fk=0;fk<24;fk++){
 var fGrp=new THREE.Group();fGrp.visible=false;scene.add(fGrp);
 var puffs=[];
 // 3 offset 3D smoke lobes (2 dark soot cores + 1 wide wispy outer cloud) for real parallax
 var defs=[
  {tex:flakDarkTex,off:[-0.22,0.06,0.14],sc:0.95,spin:0.22,op:0.90},
  {tex:flakDarkTex,off:[0.24,-0.08,-0.16],sc:0.88,spin:-0.18,op:0.86},
  {tex:flakWispTex,off:[0.03,0.16,0.05],sc:1.32,spin:0.12,op:0.64}
 ];
 defs.forEach(function(df,idx){
  var sp=new THREE.Sprite(new THREE.SpriteMaterial({map:df.tex,transparent:true,opacity:0,depthWrite:false,rotation:fk*1.7+idx*2.1}));
  sp.renderOrder=7;fGrp.add(sp);
  puffs.push({s:sp,off:new THREE.Vector3(df.off[0],df.off[1],df.off[2]),sc:df.sc,spin:df.spin,op:df.op,rot0:fk*1.7+idx*2.1});
 });
 var fCore=new THREE.Sprite(new THREE.SpriteMaterial({map:flakFlashTex,transparent:true,opacity:0,depthWrite:false,blending:THREE.AdditiveBlending}));
 fCore.renderOrder=8;fGrp.add(fCore);
 flakPool.push({group:fGrp,puffs:puffs,core:fCore,pos:new THREE.Vector3(),age:0,max:2.0,radius:46,active:false,hitSet:new Set()});
}
function clearFlakClouds(){
 flakPool.forEach(function(c){c.active=false;c.group.visible=false;c.hitSet.clear();});
}
function spawnFlakCloud(pos,radius){
 for(var i=0;i<flakPool.length;i++){
  var c=flakPool[i];
  if(!c.active){
   c.active=true;c.age=0;c.max=2.0;c.radius=radius||46;c.pos.copy(pos);c.hitSet.clear();
   c.group.position.copy(pos);
   c.group.visible=true;
   c.core.material.rotation=Math.random()*Math.PI*2;
   // Hot shrapnel sparks & smoke wisps on detonation
   burst(pos,9,34,0.42,[1,0.72,0.32],6,0.2);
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
