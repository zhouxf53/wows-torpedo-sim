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
var AC=null,engineOsc=null,engineGain=null;
function initAudio(){
 if(AC){if(AC.state==='suspended')AC.resume();return;}
 try{
  AC=new (window.AudioContext||window.webkitAudioContext)();
  engineOsc=AC.createOscillator();engineOsc.type='sawtooth';engineOsc.frequency.value=72;
  var lp=AC.createBiquadFilter();lp.type='lowpass';lp.frequency.value=420;
  engineGain=AC.createGain();engineGain.gain.value=0.0;
  engineOsc.connect(lp);lp.connect(engineGain);engineGain.connect(AC.destination);engineOsc.start();
 }catch(e){AC=null;}
}
function beep(freq,dur,type,vol){
 if(!AC)return;var o=AC.createOscillator(),g=AC.createGain();
 o.type=type||'sine';o.frequency.value=freq;
 g.gain.setValueAtTime(vol||0.08,AC.currentTime);
 g.gain.exponentialRampToValueAtTime(0.0001,AC.currentTime+dur);
 o.connect(g);g.connect(AC.destination);o.start();o.stop(AC.currentTime+dur);
}
function noiseBurst(dur,vol,lowFreq){
 if(!AC)return;
 var len=AC.sampleRate*dur,buf=AC.createBuffer(1,len,AC.sampleRate),d=buf.getChannelData(0);
 for(var i=0;i<len;i++)d[i]=(Math.random()*2-1)*(1-i/len);
 var src=AC.createBufferSource();src.buffer=buf;
 var f=AC.createBiquadFilter();f.type='lowpass';f.frequency.value=lowFreq||900;
 var g=AC.createGain();g.gain.value=vol;
 src.connect(f);f.connect(g);g.connect(AC.destination);src.start();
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
