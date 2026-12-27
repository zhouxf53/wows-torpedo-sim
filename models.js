'use strict';
/* ================= 模型工具 ================= */
function std(color,rough,metal){return new THREE.MeshStandardMaterial({color:color,roughness:rough==null?0.62:rough,metalness:metal==null?0.32:metal})}
function box(w,h,d,mat,x,y,z){var m=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),mat);m.position.set(x||0,y||0,z||0);m.castShadow=true;m.receiveShadow=true;return m}
function cyl(rt,rb,h,mat,x,y,z,seg){var m=new THREE.Mesh(new THREE.CylinderGeometry(rt,rb,h,seg||18),mat);m.position.set(x||0,y||0,z||0);m.castShadow=true;return m}
var MAT={
 hull:std(0x66757f,0.58,0.42),hullLow:std(0x4a5861,0.66,0.4),super:std(0x7a8a93,0.6,0.38),
 dark:std(0x2b3339,0.55,0.5),gun:std(0x46525a,0.45,0.62),rust:std(0x7a4a34,0.85,0.15),
 glass:new THREE.MeshPhongMaterial({color:0x14262e,shininess:160,specular:0xbfe6f2}),
 white:std(0xd9dee0,0.7,0.1),boat:std(0x9aa4a6,0.75,0.1)
};
function hullProfile(t){ /* t:0 艉 → 1 艏 */
 var w=1;
 if(t<0.14)w=0.55+0.45*Math.sin(t/0.14*Math.PI*0.5);
 if(t>0.68){var u=(t-0.68)/0.32;w*=Math.pow(1-u,0.62)*0.98+0.02;}
 return w;
}
// Hull plating with scuppers, seams, and waterline staining. Map by hull
// station rather than world position so paint follows the ship as it turns.
const plating=noiseCanvas(1024,(g,n)=>{
 const waterline=g.createLinearGradient(0,0,0,n);
 for(const [k,color] of [[0,'#9ca4aa'],[.14,'#798790'],[.44,'#63747f'],[.54,'#434d56'],[.58,'#31292a'],[1,'#793f35']]){
  waterline.addColorStop(k,color);
 }
 g.fillStyle=waterline;g.fillRect(0,0,n,n);
 for(let j=0;j<8;j++){
  for(let x=-40+j%2*26;x<n;x+=52){
   g.strokeStyle='rgba(4,12,17,.28)';g.lineWidth=1;g.strokeRect(x,j*75,52,75);
   g.fillStyle='rgba(198,208,214,'+(Math.random()*.15)+')';g.fillRect(x,j*75,52,75);
  }
 }
 for(let i=0;i<960;i++){
  g.fillStyle=i%4?'rgba(22,24,25,.065)':'rgba(129,71,38,.18)';
  g.fillRect(Math.random()*n,Math.random()*550,.8+Math.random()*2.6,Math.random()*144);
 }
 for(let i=10;i<n-10;i+=14){
  if(i>290&&i<730)continue;
  g.fillStyle='#253341';g.fillRect(i,84,4,20);
  g.fillStyle='#9fa5a9';g.fillRect(i,104,4,4);
 }
});
plating.colorSpace=THREE.SRGBColorSpace;
plating.anisotropy=4;
const broadside=new THREE.MeshStandardMaterial({map:plating,roughness:.71,metalness:.16});

function addFittings(g,d,deck){
 const lines=[],L=d.len,B=d.beam;
 const cable=(a,b)=>lines.push(new THREE.Vector3(...a),new THREE.Vector3(...b));
 for(const side of [-1,1]){
  let last;
  for(let i=0;i<=92;i++){
   const t=.01+.97*i/92,y=deck+.35+Math.max(0,t-.85)*B*.286;
   const x=side*B*.49*hullProfile(t),z=L*(t-.5);
   const top=[x,y+1.2,z];
   cable([x,y,z],top);
   if(last)cable(last,top);
   last=top;
  }
  // Angled tripod mast, crosstrees, and a lattice aircraft crane aft.
  cable([side*5,deck+5,-39],[0,deck+35,-27]);
  cable([side*5,deck+5,-27],[0,deck+35,-27]);
  cable([0,deck+34,-27],[side*8,deck+6,-68]);
  for(let i=0;i<11;i++){
   const z=-89-i*3.1;
   cable([side,deck+7,z],[side,deck+10,z-3.1]);
   cable([side,deck+10,z],[side,deck+7,z-3.1]);
  }
  for(const y of [7,10])cable([side,deck+y,-89],[side,deck+y,-123.1]);
  cable([0,deck+18,-90],[side,deck+10,-123.1]);
 }
 g.add(cyl(1,1.4,17,MAT.hullLow,0,deck+8.5,-89,10));
 for(const z of [-52,50]){
  const base=cyl(5.1,5.5,7.5,MAT.hullLow,0,deck+3.75,z,16);
  const gun=turret(.93,3);gun.position.set(0,deck+7.5,z);
  if(z<0)gun.rotation.y=Math.PI;
  g.add(base,gun);
 }
 g.add(new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(lines),
  new THREE.LineBasicMaterial({color:0x38434b,transparent:true,opacity:.78})));
}

const exhaustTexture=noiseCanvas(128,(ctx,n)=>{
 for(let i=0;i<140;i++){
  const a=Math.random()*Math.PI*2,r=Math.random()*40;
  const x=n*.5+r*Math.cos(a),y=n*.5+r*Math.sin(a);
  const gradient=ctx.createRadialGradient(x,y,0,x,y,10+Math.random()*16);
  gradient.addColorStop(0,'#ffffff3a');gradient.addColorStop(1,'#ffffff00');
  ctx.fillStyle=gradient;ctx.fillRect(0,0,n,n);
 }
});
function addExhaust(parent,funnel,scale=1,peak=.48){
 const puffs=[];
 for(let i=0;i<26;i++){
  const puff=new THREE.Sprite(new THREE.SpriteMaterial({
   map:exhaustTexture,color:0x323946,depthWrite:false,transparent:true,rotation:i*2.38
  }));
  puffs.push(puff);parent.add(puff);
 }
 return time=>{
  puffs.forEach((puff,i)=>{
   const t=(i/puffs.length+time*.19)%1;
   const size=(13+60*t)*scale;
   puff.position.copy(funnel);
   puff.position.z-=t*128*scale;
   puff.position.y+=(Math.sqrt(t)*34+Math.sin(i+time)*t*4)*scale;
   puff.position.x+=Math.sin(i*3.2+time)*t*7*scale;
   puff.scale.set(size*1.32,size,1);
   puff.material.opacity=peak*(1-t)**1.6;
  });
 };
}

// Consolidate fixed parts without sharing a transform with the moving turrets.
function batchShipParts(root,moving){
 root.updateMatrixWorld();
 const groups=new Map();
 function collect(obj){
  if(moving.includes(obj))return;
  if(obj.isMesh&&obj.material&&!obj.material.transparent&&!Array.isArray(obj.material)){
   if(!groups.has(obj.material))groups.set(obj.material,[]);
   groups.get(obj.material).push(obj);
  }
  obj.children.forEach(collect);
 }
 collect(root);
 for(const [material,objects] of groups){
  if(objects.length<3)continue;
  const parts=objects.map(m=>{
   const geo=m.geometry.index?m.geometry.toNonIndexed():m.geometry.clone();
   geo.clearGroups();
   return geo.applyMatrix4(m.matrixWorld);
  });
  const geometry=THREE.BufferGeometryUtils.mergeGeometries(parts);
  if(!geometry)continue;
  parts.forEach(g=>g.dispose());
  objects.forEach(m=>m.removeFromParent());
  const mesh=new THREE.Mesh(geometry,material);
  mesh.castShadow=true;mesh.receiveShadow=true;root.add(mesh);
 }
}

function buildHull(L,B,deckMat,key){
 var H=B*0.52,deckY=H*0.62,secs=30,ring=[[-1,deckY],[-0.99,deckY-H*0.42],[-0.78,-H*0.38],[-0.34,-H*0.52],[0,-H*0.55],[0.34,-H*0.52],[0.78,-H*0.38],[0.99,deckY-H*0.42],[1,deckY]];
 var pos=[],idx=[];
 for(var i=0;i<=secs;i++){
  var t=i/secs,z=(t-0.5)*L,w=B*0.5*hullProfile(t);
  var rise=t>0.85?(t-0.85)*H*0.55:0;
  for(var j=0;j<ring.length;j++)pos.push(ring[j][0]*w,ring[j][1]+rise*(j===0||j===ring.length-1?1:0.4),z);
 }
 var R=ring.length;
 for(var i2=0;i2<secs;i2++)for(var j2=0;j2<R-1;j2++){
  var a=i2*R+j2,b=a+R;idx.push(a,a+1,b,b,a+1,b+1);
 }
 var geo=new THREE.BufferGeometry();
 geo.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));geo.setIndex(idx);geo.computeVertexNormals();
 const uv=[];
 for(let i=0;i<pos.length;i+=3)uv.push(pos[i+2]/L+.5,clamp(.428+pos[i+1]/H*.89,.01,.99));
 geo.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));
 var hull=new THREE.Mesh(geo,broadside);hull.castShadow=true;hull.receiveShadow=true;
 var grp=new THREE.Group();grp.add(hull);
 /* 甲板 */
 var shape=new THREE.Shape();
 for(var k=0;k<=secs;k++){var t2=k/secs;var x=B*0.5*hullProfile(t2)*0.995,z2=(t2-0.5)*L;
  if(k===0)shape.moveTo(x,z2);else shape.lineTo(x,z2);}
 for(var k2=secs;k2>=0;k2--){var t3=k2/secs;shape.lineTo(-B*0.5*hullProfile(t3)*0.995,(t3-0.5)*L);}
 var deckMaterial=new THREE.MeshStandardMaterial({color:deckMat,roughness:0.9,metalness:0.05,side:THREE.DoubleSide});
 if(key==='yamato'){
  var woodTex=noiseCanvas(256,function(g,s){
   g.fillStyle='#8a7355';g.fillRect(0,0,s,s);
   for(var i=0;i<s;i+=16){g.fillStyle=i%32?'#937c5c':'#7f6a4e';g.fillRect(0,i,s,15);
    g.fillStyle='rgba(60,44,28,0.55)';g.fillRect(0,i+15,s,1);}
   for(var j=0;j<500;j++){g.strokeStyle='rgba(90,68,44,'+(0.08+Math.random()*0.16)+')';
    var y=Math.random()*s;g.beginPath();g.moveTo(Math.random()*s,y);g.lineTo(Math.random()*s,y+(Math.random()-0.5)*3);g.stroke();}
  });
  woodTex.repeat.set(.14,.085);woodTex.rotation=Math.PI/2;woodTex.anisotropy=4;woodTex.colorSpace=THREE.SRGBColorSpace;
  deckMaterial.map=woodTex;deckMaterial.color.setHex(0xbcc8d0);
 }
 var deck=new THREE.Mesh(new THREE.ShapeGeometry(shape,4),deckMaterial);
 deck.rotation.x=Math.PI/2;deck.position.y=deckY+0.12;deck.receiveShadow=true;grp.add(deck);
 /* 水线红漆带（沿船体型线） */
 [-1,1].forEach(function(side){
  var bp=[],bi=[];
  for(var i=0;i<=secs;i++){
   var t=i/secs,z=(t-0.5)*L,w=B*0.5*hullProfile(t)*0.995+0.14;
   bp.push(side*w,-H*0.10,z,side*w,-H*0.30,z);
   if(i<secs){var a=i*2;bi.push(a,a+2,a+1,a+1,a+2,a+3);}
  }
  var bg=new THREE.BufferGeometry();
  bg.setAttribute('position',new THREE.Float32BufferAttribute(bp,3));bg.setIndex(bi);bg.computeVertexNormals();
  var band=new THREE.Mesh(bg,new THREE.MeshStandardMaterial({color:0x74382a,roughness:0.82,metalness:0.12,side:THREE.DoubleSide}));
  grp.add(band);
 });
 grp.userData.deckY=deckY;grp.userData.H=H;
 return grp;
}
function turret(scale,barrels){
 var g=new THREE.Group();
 var base=cyl(4.6*scale,5.1*scale,1.7*scale,MAT.super,0,0.85*scale,0,20);g.add(base);
 const shell=new THREE.BoxGeometry(8*scale,3.2*scale,10*scale);
 const vertices=shell.attributes.position;
 for(let i=0;i<vertices.count;i++){
  const upper=vertices.getY(i)>0;
  vertices.setX(i,vertices.getX(i)*(upper?.84:1));
  if(upper&&vertices.getZ(i)>0)vertices.setZ(i,vertices.getZ(i)*.62);
 }
 shell.computeVertexNormals();
 const house=new THREE.Mesh(shell,MAT.super);
 house.position.set(0,2.94*scale,-.35*scale);g.add(house);
 g.add(box(9.8*scale,1.12*scale,1.54*scale,MAT.hullLow,0,3.4*scale,-3.1*scale));
 var roof=box(6.6*scale,0.7*scale,8.6*scale,MAT.hullLow,0,4.5*scale,-0.8*scale);g.add(roof);
 var pivot=new THREE.Group();pivot.position.set(0,3.5*scale,4.4*scale);g.add(pivot);
 for(var i=0;i<barrels;i++){
  var off=(i-(barrels-1)/2)*2.3*scale;
  var b=cyl(0.32*scale,0.52*scale,16.5*scale,MAT.gun,off,0,6.2*scale,10);
  b.rotation.x=Math.PI/2;pivot.add(b);
  var muzzle=cyl(0.4*scale,0.4*scale,1.1*scale,MAT.dark,off,0,14.2*scale,10);
  muzzle.rotation.x=Math.PI/2;pivot.add(muzzle);
  var mant=box(1.5*scale,1.7*scale,1.6*scale,MAT.dark,off,3.3*scale,4.4*scale);g.add(mant);
 }
 g.userData.barrelPivot=pivot;
 return g;
}
function mast(h,mat){
 var g=new THREE.Group();
 var pole=cyl(0.16,0.34,h,mat||MAT.dark,0,h/2,0,8);g.add(pole);
 var yard=box(h*0.42,0.18,0.18,mat||MAT.dark,0,h*0.82,0);g.add(yard);
 var yard2=box(h*0.3,0.15,0.15,mat||MAT.dark,0,h*0.62,0);g.add(yard2);
 var top=cyl(1.15,1.35,1.1,MAT.super,0,h*0.9,0,12);g.add(top);
 return g;
}
const wakeTex=noiseCanvas(256,(g,n)=>{
 // A ragged, widening trail, brightest at the torpedo and fading astern.
 for(let i=0;i<4600;i++){
  const u=Math.random(),y=n*u,x=n*.5+(Math.random()-.5)*(36+u*155);
  g.fillStyle='rgba(214,242,245,'+(.15*(1-u)**2)+')';
  g.fillRect(x,y,3+Math.random()*8,4+Math.random()*16);
 }
});
wakeTex.wrapS=wakeTex.wrapT=THREE.ClampToEdgeWrapping;
function buildProceduralShip(key){
 var d=TARGETS[key],L=d.len,B=d.beam;
 var g=buildHull(L,B,d.deck,key),deckY=g.userData.deckY;
 var S=B/23; /* 结构缩放 */
 /* 主炮塔：前二后一 */
 var tScale=key==='yamato'?1.85:(key==='salem'?1.25:0.72);
 var barrels=key==='shimakaze'?2:3;
 var t1=turret(tScale,barrels);t1.position.set(0,deckY,L*.295);g.add(t1);
 var t2=turret(tScale,barrels);t2.position.set(0,deckY+2.6*S,L*.206);g.add(t2);
 g.add(cyl(4.9*tScale,5.2*tScale,2.65*S,MAT.hullLow,0,deckY+1.3*S,L*.206));
 var t3=turret(tScale,barrels);t3.position.set(0,deckY,-L*.274);t3.rotation.y=Math.PI;g.add(t3);
 if(key==='salem'){var t4=turret(tScale*0.82,barrels);t4.position.set(0,deckY+2.2*S,-L*0.255);t4.rotation.y=Math.PI;g.add(t4);}
 /* 上层建筑 */
 var sup=new THREE.Group();sup.position.z=L*0.045;g.add(sup);
 sup.add(box(B*0.74,4.6*S,L*0.30,MAT.super,0,deckY+2.3*S,0));
 sup.add(box(B*0.62,4.0*S,L*0.20,MAT.super,0,deckY+6.4*S,L*0.02));
 if(key!=="yamato"){
 sup.add(box(B*0.52,3.8*S,L*0.115,MAT.super,0,deckY+10.2*S,L*0.045));
 var bridge=box(B*0.58,3.4*S,L*0.075,MAT.super,0,deckY+13.6*S,L*0.055);sup.add(bridge);
 var win=box(B*0.59,1.25*S,L*0.076,MAT.glass,0,deckY+14.15*S,L*0.055);win.castShadow=false;sup.add(win);
 sup.add(box(B*0.34,2.6*S,L*0.05,MAT.super,0,deckY+16.4*S,L*0.05));
 var director=cyl(2.2*S,2.5*S,1.8*S,MAT.hullLow,0,deckY+18.6*S,L*0.05,14);sup.add(director);
 }
 /* 烟囱 */
 var funnelPos=d.funnels===1?[-L*.072]:[L*0.005,-L*0.085];
 var funnelTops=[];
 funnelPos.forEach(function(fz){
  var f=cyl(B*0.115,B*0.135,13*S,MAT.super,0,deckY+11*S,fz,20);f.rotation.x=-.15;sup.add(f);
  var cap=cyl(B*0.12,B*0.12,1.7*S,MAT.dark,0,deckY+17.2*S,fz-1.4,20);sup.add(cap);
  funnelTops.push(new THREE.Vector3(0,deckY+18.2*S,fz+L*0.045));
 });
 /* 桅杆 */
 var m1=mast(30*S);m1.position.set(0,deckY+15*S,L*0.085);sup.add(m1);
 var m2=mast(24*S);m2.position.set(0,deckY+8*S,-L*0.155);sup.add(m2);
 /* 副炮 / 防空炮 */
 var aaCount=key==='shimakaze'?6:12;
 for(var i=0;i<aaCount;i++){
  var side=i%2?1:-1,zz=L*(0.16-0.032*Math.floor(i/2));
  var mount=new THREE.Group();mount.position.set(side*B*0.40,deckY+4.9*S,zz);
  mount.add(cyl(1.5*S,1.7*S,1.1*S,MAT.hullLow,0,0.5*S,0,12));
  for(var bI=0;bI<2;bI++){var bb=cyl(0.13*S,0.17*S,4.6*S,MAT.gun,(bI-0.5)*0.8*S,1.9*S,1.4*S,6);
   bb.rotation.x=Math.PI/2-0.72;mount.add(bb);}
  mount.rotation.y=side*0.5;g.add(mount);
 }
 /* 鱼雷发射管（岛风）/ 救生艇 / 吊车 */
 if(key==='shimakaze'){
  [-0.16,-0.235].forEach(function(fz){
   var tubes=new THREE.Group();tubes.position.set(0,deckY+1.6,fz*L);
   for(var ti=0;ti<5;ti++){var tube=cyl(0.42,0.42,8.5,MAT.gun,(ti-2)*1.05,0,0,10);tube.rotation.x=Math.PI/2;tubes.add(tube);}
   tubes.rotation.y=0.5;g.add(tubes);
  });
 }
 for(var bi=0;bi<4;bi++){
  var boat=box(2.1*S,1.2*S,8.5*S,MAT.boat,(bi%2?1:-1)*B*0.40,deckY+7.6*S,L*(0.055-0.07*Math.floor(bi/2)));
  g.add(boat);
 }
 var crane=cyl(0.22*S,0.3*S,15*S,MAT.dark,B*0.3,deckY+7*S,-L*0.19,8);crane.rotation.z=-0.5;g.add(crane);
 /* 艏楼细节、锚链、旗杆 */
 g.add(box(B*0.4,1.1*S,L*0.06,MAT.super,0,deckY+0.55*S,L*0.42));
 var jack=cyl(0.09,0.13,9*S,MAT.dark,0,deckY+4.5*S,L*0.485,6);jack.rotation.x=0.18;g.add(jack);
 var ensign=cyl(0.09,0.13,8*S,MAT.dark,0,deckY+4*S,-L*0.485,6);ensign.rotation.x=-0.22;g.add(ensign);
 if(key==='yamato'){
  /* 标志性舰桥塔楼（多层叠塔 + 测距仪） */
  var pagoda=new THREE.Group();pagoda.position.set(0,deckY,L*0.115);g.add(pagoda);
  var levels=[[14,5,17],[11,4.6,14.5],[10,4.4,12],[10.6,4.2,10],[8,4,8.4],[10,3.8,10],[7,3.6,8]];
  var py=7.2;
  addFittings(g,d,deckY);
  levels.forEach(function(lv,i){
   var tier=cyl(lv[0]*0.62,lv[0]*0.72,lv[1],MAT.super,0,py+lv[1]/2,0,10);
   tier.scale.z=lv[2]/(lv[0]*1.24);pagoda.add(tier);
   var plat=cyl(lv[0]*0.78,lv[0]*0.78,0.55,MAT.hullLow,0,py+lv[1],0,14);
   plat.scale.z=0.82;pagoda.add(plat);
   if(i>0){
    const ledge=cyl(lv[0]*.77,lv[0]*.75,.52,MAT.super,0,py+lv[1]+.45,0,14);
    ledge.scale.z=.85;pagoda.add(ledge);
   }
   if(i===3||i===5){var winBand=box(lv[0]*1.06,1.5,lv[2]*0.86,MAT.glass,0,py+lv[1]*0.62,0);winBand.castShadow=false;pagoda.add(winBand);}
   py+=lv[1]+0.4;
  });
  for(const side of [-1,1]){
   for(const y of [12,20,29]){
    const platform=cyl(2,1.6,1,MAT.hullLow,side*6,y,1,12);
    pagoda.add(platform,box(1.5,3,2.5,MAT.super,side*5,y+1,1));
   }
   pagoda.add(box(.36,17,.36,MAT.hullLow,side*5.8,20,-3));
   pagoda.add(box(5,1.5,2.4,MAT.super,side*6,py,-.3));
  }
  const directorDeck=cyl(4.2,4.5,2.1,MAT.super,0,py+.6,0,18);
  pagoda.add(directorDeck);
  var rangefinder=box(19,2.1,3.4,MAT.hullLow,0,py+1.6,0);pagoda.add(rangefinder);
  [-8.2,8.2].forEach(function(x){pagoda.add(cyl(1.05,1.05,1.7,MAT.dark,x,py+1.6,0,12));});
  var pagodaMast=mast(11);pagodaMast.position.set(0,py+2,-1);pagoda.add(pagodaMast);
  /* 155mm 三联装副炮塔（舷侧）+ 127mm 高平炮群 */
  [-1,1].forEach(function(side){
   [0.155,-0.145].forEach(function(fz){
    var sec=turret(0.78,3);sec.position.set(side*B*0.34,deckY+3.4,fz*L);
    sec.rotation.y=side*1.25;g.add(sec);
   });
   for(var ai=0;ai<7;ai++){
    var aa=new THREE.Group();
    aa.position.set(side*B*0.44,deckY+2.2,L*(0.10-ai*0.035));
    aa.add(box(3.4,1.5,4.4,MAT.super,0,0.75,0));
    [-0.8,0.8].forEach(function(off){
     var barrel=cyl(0.16,0.22,6.4,MAT.gun,off,2.5,1.8,7);
     barrel.rotation.x=Math.PI/2-0.85;aa.add(barrel);
    });
    aa.rotation.y=side*0.9;g.add(aa);
   }
  });
  /* 舰首菊纹 */
  var chrys=new THREE.Group();chrys.position.set(0,deckY+2.4,L*0.5+0.4);g.add(chrys);
  var gold=std(0xc9a227,0.38,0.85);
  var disc=cyl(1.55,1.55,0.35,gold,0,0,0,24);disc.rotation.x=Math.PI/2;chrys.add(disc);
  for(var pi=0;pi<16;pi++){
   var petal=new THREE.Mesh(new THREE.ConeGeometry(0.34,1.7,6),gold);
   var pa=pi/16*Math.PI*2;
   petal.position.set(Math.cos(pa)*2.15,Math.sin(pa)*2.15,0);
   petal.rotation.z=pa-Math.PI/2;chrys.add(petal);
  }
 }
 // Fine rigging between the bridge and aft mast.
 const cables=[];
 for(const side of [-1,1]){
  const a=new THREE.Vector3(0,deckY+S*43,L*.13);
  const b=new THREE.Vector3(0,deckY+S*31,-L*.11);
  cables.push(a,b,a,new THREE.Vector3(side*B*.44,deckY,L*.15),b,new THREE.Vector3(side*B*.42,deckY,-L*.19));
 }
 g.add(new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(cables),
  new THREE.LineBasicMaterial({color:0x253646,transparent:true,opacity:.55})));
 g.userData.exhaust=funnelTops.map(top=>addExhaust(g,top));
 g.userData.mainTurrets=[t1,t2,t3];
 batchShipParts(g,g.userData.mainTurrets);
 return g;
}
const SHIP_GLBS={
 yamato:{
  data:()=>typeof yamatoGLB==='string'?yamatoGLB:'',
  url:'assets/yamato.glb',
  waterline:-0.184,heightRatio:0.92,smokeScale:1.3,smokeAlpha:0.48,
  funnels:[[0,0.122,-0.065]]
 },
 salem:{
  data:()=>typeof salemGLB==='string'?salemGLB:'',
  url:'assets/salem.glb',
  waterline:-0.208,heightRatio:0.84,smokeScale:1.0,smokeAlpha:0.36,
  funnels:[[0,0.083,0.005],[0,0.074,-0.175]]
 },
 shimakaze:{
  data:()=>typeof shimakazeGLB==='string'?shimakazeGLB:'',
  url:'assets/shimakaze.glb',
  waterline:-0.166,heightRatio:0.82,smokeScale:0.75,smokeAlpha:0.36,
  funnels:[[0,0.070,0.105],[0,0.059,-0.100]]
 }
};
function decodeBase64(str){
 const raw=atob(str),bytes=new Uint8Array(raw.length);
 for(let i=0;i<raw.length;i++)bytes[i]=raw.charCodeAt(i);
 return bytes.buffer;
}
function mountShipGLB(key,spec,root,fallback,gltf){
 const model=gltf.scene,d=TARGETS[key];
 model.updateMatrixWorld(true);
 const bounds=new THREE.Box3().setFromObject(model);
 const size=bounds.getSize(new THREE.Vector3());
 const center=bounds.getCenter(new THREE.Vector3());
 if(!(size.x>0&&size.y>0&&size.z>0))return;
 const sx=d.beam/size.x,sz=d.len/size.z,sy=sz*spec.heightRatio;
 model.scale.set(sx,sy,sz);
 model.position.set(-center.x*sx,-spec.waterline*sy,-center.z*sz);
 model.traverse(node=>{
  if(!node.isMesh)return;
  node.castShadow=true;node.receiveShadow=true;
  const mats=Array.isArray(node.material)?node.material:[node.material];
  mats.forEach(m=>{
   if(!m)return;
   if('metalness' in m)m.metalness=0.28;
   if('roughness' in m)m.roughness=0.84;
   if(m.map)m.map.anisotropy=4;
   if(m.normalMap){
    m.normalMap.anisotropy=4;
    if(m.normalScale)m.normalScale.set(0.75,0.75);
   }
   m.needsUpdate=true;
  });
 });
 const exhaust=spec.funnels.map(([fx,fy,fz])=>addExhaust(root,new THREE.Vector3(
  (fx-center.x)*sx,(fy-spec.waterline)*sy,(fz-center.z)*sz
 ),spec.smokeScale,spec.smokeAlpha));
 fallback.removeFromParent();
 root.add(model);
 root.userData.mainTurrets=[];
 root.userData.exhaust=exhaust;
 root.userData.modelSource='glb';
 if(typeof renderer!=='undefined'&&typeof camera!=='undefined'&&typeof scene!=='undefined'){
  root.userData.exhaust.forEach(u=>u(water.time.value));
  renderer.render(scene,camera);
 }
}
function buildShip(key){
 const fallback=buildProceduralShip(key);
 const spec=SHIP_GLBS[key];
 if(!spec||typeof THREE.GLTFLoader!=='function')return fallback;
 const root=new THREE.Group();
 root.add(fallback);
 root.userData.mainTurrets=fallback.userData.mainTurrets;
 root.userData.exhaust=fallback.userData.exhaust;
 root.userData.deckY=fallback.userData.deckY;
 root.userData.H=fallback.userData.H;
 root.userData.modelSource='procedural';
 const onError=()=>{root.userData.modelSource='procedural';};
 try{
  const loader=new THREE.GLTFLoader();
  const data=spec.data();
  if(data){
   loader.parse(decodeBase64(data),'',gltf=>mountShipGLB(key,spec,root,fallback,gltf),onError);
  }else if(location.protocol!=='file:'){
   loader.load(spec.url,gltf=>mountShipGLB(key,spec,root,fallback,gltf),undefined,onError);
  }
 }catch(e){onError();}
 return root;
}
/* ---------- 飞机 ---------- */
var crossTex=noiseCanvas(128,function(g,s){
 g.clearRect(0,0,s,s);g.fillStyle='#1c2226';
 g.fillRect(s*0.42,s*0.06,s*0.16,s*0.88);g.fillRect(s*0.06,s*0.42,s*0.88,s*0.16);
 g.fillStyle='#e8ecec';g.fillRect(s*0.465,s*0.06,s*0.07,s*0.88);g.fillRect(s*0.06,s*0.465,s*0.88,s*0.07);
});
crossTex.wrapS=crossTex.wrapT=THREE.ClampToEdgeWrapping;
var starTex=noiseCanvas(256,function(g,s){
 g.clearRect(0,0,s,s);
 g.fillStyle='#1d3f7a';
 g.fillRect(6,s*0.36,s*0.30,s*0.28);g.fillRect(s*0.64,s*0.36,s*0.30,s*0.28);
 g.fillStyle='#f2f4f4';
 g.fillRect(6,s*0.36,s*0.30,s*0.07);g.fillRect(6,s*0.57,s*0.30,s*0.07);
 g.fillRect(s*0.64,s*0.36,s*0.30,s*0.07);g.fillRect(s*0.64,s*0.57,s*0.30,s*0.07);
 g.fillStyle='#1d3f7a';g.beginPath();g.arc(s/2,s/2,s*0.235,0,7);g.fill();
 g.fillStyle='#f2f4f4';g.beginPath();
 for(var i=0;i<10;i++){var a=-Math.PI/2+i*Math.PI/5,r=i%2?s*0.082:s*0.205;
  var x=s/2+Math.cos(a)*r,y=s/2+Math.sin(a)*r;
  if(i===0)g.moveTo(x,y);else g.lineTo(x,y);}
 g.closePath();g.fill();
 g.fillStyle='#c23b2e';g.beginPath();g.arc(s/2,s/2,s*0.045,0,7);g.fill();
});
starTex.wrapS=starTex.wrapT=THREE.ClampToEdgeWrapping;
// Rounded, tapered fuselage. Sections run tail to nose (z, width, height, y).
function fuselage(us,paint) {
 const sections=[[-6.4,.09,.12,.3],[-5.7,.28,.40,.28],[-4.1,.49,.68,.21],
  [-2.1,.82,1,.09],[-.9,1,1.15,0],[1.8,1.1,1.17,0],[3.45,1.04,1.1,0],[4.45,.94,1,0]];
 const pos=[],uv=[],idx=[],n=28;
 sections.forEach(([z,w,h,y],i)=>{
  for(let j=0;j<=n;j++){
   const t=j/n*Math.PI*2;
   pos.push(Math.sin(t)*w*(us?1:.83),y+Math.cos(t)*h,z);
   uv.push((z+6.4)/11,j/n);
   if(i&&j){
    const a=i*(n+1)+j;
    idx.push(a,a-n-1,a-1,a-1,a-n-1,a-n-2);
   }
  }
 });
 const geo=new THREE.BufferGeometry();
 geo.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));
 geo.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));
 geo.setIndex(idx);geo.computeVertexNormals();
 return new THREE.Mesh(geo,paint);
}

function skin(us,wing){
 const tex=noiseCanvas(512,(g,s)=>{
  g.fillStyle=us?'#254361':'#515d4d';g.fillRect(0,0,s,s);
  if(!wing){
   g.fillStyle=us?'#66869e':'#798578';g.fillRect(0,100,s,312);
   g.fillStyle='#cbd4d4';g.fillRect(0,159,s,194);
  }
  for(let i=0;i<s;i+=48){
   g.fillStyle='rgba(5,17,28,.4)';g.fillRect(i,0,2,s);
   g.fillStyle='rgba(220,237,243,.26)';g.fillRect(i+2,0,1,s);
   for(let j=0;j<s;j+=8)g.fillRect(i+5,j,2,2);
  }
  for(let i=0;i<20000;i++){
   g.fillStyle=Math.random()>.5?'rgba(255,255,255,.055)':'rgba(0,0,0,.08)';
   g.fillRect(Math.random()*s,Math.random()*s,1,4+Math.random()*8);
  }
  if(wing){
   g.fillStyle='#13293e';g.fillRect(0,105,s,7);g.fillRect(0,365,s,3);
   g.fillStyle='#172a3d';g.fillRect(207,32,98,382);
   g.fillStyle='#d4e1e3';g.fillRect(198,6,4,487);g.fillRect(310,6,4,487);
   for(const x of [40,466]){
    g.fillStyle='#dce8e8';g.fillRect(x,0,9,s);
    g.fillStyle='#da973e';g.fillRect(x-4,0,4,s);
   }
  }
 });
 tex.colorSpace=THREE.SRGBColorSpace;tex.anisotropy=8;
 return new THREE.MeshStandardMaterial({map:tex,roughness:.68,metalness:.12,side:THREE.DoubleSide});
}
const aircraftPaint=[false,true].map(us=>({body:skin(us,false),wing:skin(us,true)}));

function wingGeo(span,chord,taper,thick){
 const pos=[],uv=[],idx=[],slices=40,ring=24;
 for(let i=0;i<=slices;i++){
  const x=i/slices*2-1,u=Math.abs(x);
  const end=Math.sqrt(1-Math.pow(Math.max(0,(u-.88)/.12),2));
  const chordAt=chord*lerp(1,taper,u)*end;
  for(let j=0;j<=ring;j++){
   const a=j/ring*Math.PI*2;
   pos.push(span*.5*x,Math.sin(a)*thick*(1-u*.55)*end+u*span*.032,
    Math.cos(a)*chordAt*.5-u*.32);
   uv.push(i/slices,.5+.5*Math.cos(a));
   if(i&&j){
    const k=i*(ring+1)+j;
    idx.push(k,k-ring-2,k-1,k,k-ring-1,k-ring-2);
   }
  }
 }
 const geo=new THREE.BufferGeometry();
 geo.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));
 geo.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));
 geo.setIndex(idx);geo.computeVertexNormals();
 return geo;
}
function propeller(r){
 const g=new THREE.Group();
 const disc=new THREE.Mesh(new THREE.CircleGeometry(r,40),
  new THREE.MeshBasicMaterial({color:0x283240,transparent:true,opacity:.18,side:THREE.DoubleSide,depthWrite:false}));
 g.add(disc);
 const spin=new THREE.Mesh(new THREE.RingGeometry(r*.94,r,44),
  new THREE.MeshBasicMaterial({color:0xf6cf6a,transparent:true,opacity:.3,side:THREE.DoubleSide,depthWrite:false}));
 g.add(spin);
 const hub=cyl(.16,.42,.7,MAT.gun,0,0,.26,18);hub.rotation.x=Math.PI/2;g.add(hub);
 return g;
}
const roundelTex=noiseCanvas(128,(g,n)=>{
 g.fillStyle='#eee9d9';g.beginPath();g.arc(n/2,n/2,53,0,Math.PI*2);g.fill();
 g.fillStyle='#b8322e';g.beginPath();g.arc(n/2,n/2,46,0,Math.PI*2);g.fill();
});
function buildPlane(mode){
 const profile=SQUADS[mode],us=profile.nation!=='de',g=new THREE.Group(),paint=aircraftPaint[us?1:0];
 const camo=std(us?0x345675:0x4a5b47,.42,.24);
 const light=std(us?0x60859e:0x65745f,.55,.3);
 const span=us?16.8:15.6,fusR=1.08;
 g.add(fuselage(us,paint.body));
 const wing=new THREE.Mesh(wingGeo(span,4.15,.5,.26),paint.wing);
 wing.position.set(0,-.22,1);g.add(wing);
 const stab=new THREE.Mesh(wingGeo(6,2.16,.48,.14),paint.wing);
 stab.position.set(0,.46,-5.22);g.add(stab);
 const finShape=new THREE.Shape();
 finShape.moveTo(-6.31,.15);finShape.lineTo(-6.2,2.62);
 finShape.quadraticCurveTo(-5.6,3.34,-4.74,2.76);
 finShape.lineTo(-3.66,.3);
 const fin=new THREE.Mesh(new THREE.ExtrudeGeometry(finShape,{depth:.12,bevelThickness:.06,bevelSize:.06}),light);
 fin.rotation.y=-Math.PI/2;fin.position.x=.06;g.add(fin);
 const glass=new THREE.MeshPhongMaterial({color:0x193752,shininess:48,specular:0xf8ffff});
 const canopy=new THREE.Mesh(new THREE.SphereGeometry(1,26,16),glass);
 canopy.position.set(0,1,.91);canopy.scale.set(.73,.86,2.18);g.add(canopy);
 for(const z of [-.9,-.2,.68,1.53,2.35,2.86]){
  const rr=Math.sqrt(1-((z-.91)/2.18)**2);
  const rib=new THREE.Mesh(new THREE.TorusGeometry(.75,.047,6,20,Math.PI),light);
  rib.scale.set(rr,rr*1.18,1);rib.position.set(0,1,z);g.add(rib);
 }
 g.add(box(.65,.11,1.3,camo,0,1.81,.43));
 if(us){
  const rear=new THREE.Mesh(new THREE.SphereGeometry(.75,18,12),glass);
  rear.position.set(0,1,-1.48);g.add(rear);
  const gun=cyl(.05,.066,2.1,MAT.gun,0,1.51,-2.46,8);
  gun.rotation.x=Math.PI/2-.18;g.add(gun);
 }
 const cowling=cyl(1.04,1.16,1.43,camo,0,0,4.35,24);
 cowling.rotation.x=Math.PI/2;g.add(cowling);
 const ring=cyl(1.04,1.04,.18,MAT.dark,0,0,5.11,24);ring.rotation.x=Math.PI/2;g.add(ring);
 const prop=propeller(1.96);prop.position.set(0,0,5.4);g.add(prop);g.userData.props=[prop];
 for(const side of [-1,1]){
  const mark=new THREE.Mesh(new THREE.PlaneGeometry(profile.nation==='jp'?1.78:3.24,1.78),new THREE.MeshBasicMaterial({
   map:profile.nation==='jp'?roundelTex:us?starTex:crossTex,transparent:true,opacity:.87,depthWrite:false}));
  mark.rotation.set(-Math.PI/2,side*.05,0,'YXZ');
  mark.position.set(side*span*.333,.36,.95);g.add(mark);
  const nav=new THREE.Mesh(new THREE.SphereGeometry(.117,8,6),new THREE.MeshBasicMaterial({color:side>0?0xff4738:0x37ffb8}));
  nav.position.set(side*span*.495,.32,.84);g.add(nav);
  const stripe=box(.025,.31,1.32,MAT.white,side*.13,2.41,-5.47);g.add(stripe);
  const flap=box(2.45,.06,.1,MAT.hullLow,side*2.35,-.071,-.96);flap.rotation.y=-side*.08;g.add(flap);
 }
 g.traverse(m=>{if(m.isMesh&&!m.material.transparent){m.castShadow=true;m.receiveShadow=true;}});

 /* 挂载 */
 var payload=new THREE.Group();payload.position.set(0,-fusR-0.41,0.4);g.add(payload);
 if(profile.type==='rocket'){
  var rails=Math.min(6,Math.max(2,Math.ceil(profile.payload/2)*2));
  for(var ri=0;ri<rails;ri++){
   var rSide=ri%2===0?-1:1,rSlot=Math.floor(ri/2);
   var rkt=new THREE.Group();
   rkt.position.set(rSide*(2.3+rSlot*.75),fusR*.72,.35);
   var rb=cyl(.13,.15,2.4,std(profile.ammo==='AP'?0x586875:0x4a5748,.45,.55),0,0,0,8);
   rb.rotation.x=Math.PI/2;rkt.add(rb);
   var tip=new THREE.Mesh(new THREE.ConeGeometry(.15,.48,8),std(profile.ammo==='AP'?0xd2a858:0xb84030,.4,.5));
   tip.rotation.x=Math.PI/2;tip.position.z=1.42;rkt.add(tip);
   payload.add(rkt);
  }
 }else if(profile.type!=='dive'){
  var torpBody=cyl(0.52,0.52,7.6,std(0x707c80,0.4,0.7),0,0,0,14);torpBody.rotation.x=Math.PI/2;payload.add(torpBody);
  var torpNose=new THREE.Mesh(new THREE.SphereGeometry(0.52,14,10),std(0x9aa4a6,0.35,0.75));
  torpNose.position.z=3.8;payload.add(torpNose);
  var band=cyl(0.55,0.55,0.7,std(0xc23b2e,0.5,0.3),0,0,2.6,14);band.rotation.x=Math.PI/2;payload.add(band);
  for(var fi=0;fi<4;fi++){var finB=box(fi%2?1.7:0.14,fi%2?0.14:1.7,1.1,MAT.dark,0,0,-3.6);payload.add(finB);}
 }else{
  for(let i=0;i<profile.payload;i++){
   const bomb=new THREE.Group();
   bomb.position.x=profile.payload===1?0:(i?2.35:-2.35);
   const body=new THREE.Mesh(new THREE.CapsuleGeometry(.49,2.15,5,14),std(0x4a5548,.5,.5));
   body.rotation.x=Math.PI/2;body.castShadow=true;bomb.add(body);
   for(let j=0;j<2;j++)bomb.add(box(j?1.35:.11,j?.11:1.35,.74,MAT.dark,0,0,-1.35));
   payload.add(bomb);
  }
 }
 g.userData.payload=payload;
 g.scale.setScalar(1.28);
 return g;
}
