'use strict';
/* ================= 训练参数，数据来源与近似值见 README ================= */
var KNOT=2.6854; /* 游戏内 1 节 = 2.6854 m/s（5.22×真实节速，ShipTool/GameParams 与 Midway replay 实测统一换算：船、鱼雷、飞机共用，见 docs/calibration-audit.md G1/G2） */
// Training calibration. The guide specifies the speed/turn relationship,
// but does not publish the TBF's angular rates or roll time constants.
const handling={
 cruiseRate:THREE.MathUtils.degToRad(20),attackRate:THREE.MathUtils.degToRad(13), /* replay 实测攻击编队航向变化 p90 20-29°/s（sample_data 轨迹），Wiki 称英航可满缩转180°；旧值5.5°/s为手感估算、转90°需13.9s吃满整个攻击窗口，与游戏不符 */
 rollIn:.38,rollOut:.23,acceleration:1.18,braking:1.04,returnToCruise:.98,
 mouseCruise:.0010,mouseAttack:.00042,boostSeconds:10,rechargeSeconds:18
};
// Per-carrier torpedo aiming & spiral turn-bloom profiles (nation traits from
// Update 0.8.0.1/0.8.1.1 & CV guides; exact numeric rates tracked in docs/calibration-audit.md).
const torpAimProfiles={
 us:{preRate:.115,preBloom:.38,aimRate:.24,keyBloom:1.15,mouseBloom:.13,minSpread:.004,maxSpread:.095,label:'均衡平行 · 鼠标微弯低扩圈'},
 fdr:{preRate:.09,preBloom:.55,aimRate:.17,keyBloom:1.45,mouseBloom:.48,minSpread:.010,maxSpread:.122,label:'重型宽扇 · 转向强扩圈'},
 jp:{preRate:.10,preBloom:.95,aimRate:.29,keyBloom:1.85,mouseBloom:.68,minSpread:.003,maxSpread:.108,label:'直飞快缩 · 转向极易扩圈'},
 de:{preRate:.14,preBloom:.30,aimRate:.32,keyBloom:.88,mouseBloom:.10,minSpread:.004,maxSpread:.088,label:'极速缩圈 · 轻度扩圈'},
 uk:{preRate:.16,preBloom:.02,aimRate:.34,keyBloom:.05,mouseBloom:0, /* Wiki: 英航鱼雷机满缩转向无/极小散布惩罚，可转180° */minSpread:-.011,maxSpread:.072,label:'内汇聚扇 · 极抗螺旋扩圈'},
 ukDiverging:{preRate:.15,preBloom:.02,aimRate:.31,keyBloom:.05,mouseBloom:0, /* Wiki Malta: 攻击阶段调整无惩罚；满缩发散锥见 docs/calibration-audit.md 七 */minSpread:.008,maxSpread:.102,label:'宽幅发散 · 抗螺旋扩圈'},
 su:{preRate:.08,preBloom:.65,aimRate:.16,keyBloom:1.55,mouseBloom:.58,minSpread:.005,maxSpread:.118,label:'七雷巨墙 · 慢缩强扩圈'}
};
var stock={name:'TBF 复仇者',count:2,flightSize:2,squadSize:8,hp:1800,cruise:120,minSpd:94,maxSpd:155,spdFactor:KNOT,
 preTime:4,aimTime:10,cooldown:5,altCruise:165,altAttack:30,torpAim:torpAimProfiles.us,
 weapon:'Torpedo Mk.13-2',torpSpeed:35,torpRange:3500,arming:376,damage:6467,flood:52};
var SQUADS={
 torp:stock,
 practice:{...stock,name:'TBF · 自定义',count:3,flightSize:3,squadSize:3,torpAim:torpAimProfiles.de,weapon:'BT 1000',torpSpeed:55,torpRange:3000,arming:591,damage:4533,flood:39},
 /* 十级航母鱼雷机：全部速度/血量/中队规模/解锁距离/进水率核对自 ShipTool GameParams */
 'tb-essex-stock':{...stock,name:'AD-1 天袭者',carrier:'埃塞克斯',count:4,flightSize:2,squadSize:8,hp:2040,cruise:126,minSpd:100,maxSpd:161,torpAim:torpAimProfiles.us,weapon:'Torpedo Mk.13-2 Mod 1',torpSpeed:43,torpRange:3500,arming:577,damage:5067,flood:42},
 'tb-essex-researchable':{...stock,name:'BTD 毁灭者',carrier:'埃塞克斯',count:4,flightSize:2,squadSize:8,hp:2120,cruise:131,minSpd:105,maxSpd:166,torpAim:torpAimProfiles.us,weapon:'Torpedo Mk.13-2 Mod 2',torpSpeed:43,torpRange:3500,arming:577,damage:6433,flood:53},
 'tb-midway-stock':{...stock,name:'AD-1 天袭者',carrier:'中途岛',count:4,flightSize:2,squadSize:8,hp:1960,cruise:128,minSpd:102,maxSpd:163,torpAim:torpAimProfiles.us,weapon:'Torpedo Mk.7 mod. 1',torpSpeed:35,torpRange:4000,arming:470,damage:5067,flood:42},
 'tb-midway-researchable':{...stock,name:'BTD 毁灭者',carrier:'中途岛',count:6,flightSize:3,squadSize:9,hp:2040,cruise:131,minSpd:105,maxSpd:166,torpAim:torpAimProfiles.us,weapon:'Torpedo Mk.7 mod. 1',torpSpeed:35,torpRange:4000,arming:517,damage:5067,flood:42},
 'tb-franklin-d-roosevelt-fixed':{...stock,name:'TB2D 天空海盗',carrier:'富兰克林·罗斯福',count:8,flightSize:2,squadSize:14,hp:3505,cruise:119,minSpd:93,maxSpd:154,torpAim:torpAimProfiles.fdr,weapon:'Torpedo Mk.7D',torpSpeed:35,torpRange:4000,arming:545,damage:4233,flood:33},
 'tb-manfred-von-richthofen-stock':{...stock,name:'Fw 190 G8',carrier:'曼弗雷德·冯·里希特霍芬',count:3,flightSize:3,squadSize:9,hp:1640,cruise:154,minSpd:124,maxSpd:194,torpAim:torpAimProfiles.de,weapon:'BT 1000',torpSpeed:55,torpRange:3000,arming:591,damage:4533,flood:39},
 'tb-manfred-von-richthofen-researchable':{...stock,name:'Ta 152C-1/R14',carrier:'曼弗雷德·冯·里希特霍芬',count:3,flightSize:3,squadSize:9,hp:1710,cruise:174,minSpd:144,maxSpd:214,torpAim:torpAimProfiles.de,weapon:'BT 1000',torpSpeed:55,torpRange:3000,arming:591,damage:4533,flood:39},
 'tb-max-immelmann-fixed':{...stock,name:'Fw 190 G8',carrier:'马克斯·伊梅尔曼',count:4,flightSize:4,squadSize:12,hp:1640,cruise:154,minSpd:124,maxSpd:194,torpAim:torpAimProfiles.de,weapon:'F5f',torpSpeed:35,torpRange:6000,arming:470,damage:4767,flood:27},
 'tb-hakury-stock':{...stock,name:'C6N 彩云',carrier:'白龙',count:2,flightSize:2,squadSize:10,hp:1750,cruise:141,minSpd:111,maxSpd:181,torpAim:torpAimProfiles.jp,weapon:'Type 91 mod. 7',torpSpeed:50,torpRange:6000,arming:671,damage:9333,flood:40},
 'tb-hakury-researchable':{...stock,name:'J5N 天雷',carrier:'白龙',count:2,flightSize:2,squadSize:12,hp:1820,cruise:145,minSpd:115,maxSpd:185,torpAim:torpAimProfiles.jp,weapon:'Type 91 mod. 7',torpSpeed:50,torpRange:6000,arming:671,damage:9333,flood:40},
 'tb-shinano-fixed':{...stock,name:'B7A 流星',carrier:'信浓',count:3,flightSize:3,squadSize:9,hp:1670,cruise:137,minSpd:107,maxSpd:177,torpAim:torpAimProfiles.jp,weapon:'Type 91 mod. 5',torpSpeed:50,torpRange:5000,arming:537,damage:6533,flood:36},
 'tb-al-shinano-fixed':{...stock,name:'B7A 流星',carrier:'AL 信浓',count:3,flightSize:3,squadSize:9,hp:1670,cruise:137,minSpd:107,maxSpd:177,torpAim:torpAimProfiles.jp,weapon:'Type 91 mod. 5',torpSpeed:50,torpRange:5000,arming:537,damage:6533,flood:36},
 'tb-admiral-nakhimov-stock':{...stock,name:'切特维里科夫 PT-1',carrier:'纳希莫夫海军上将',count:7,flightSize:7,squadSize:7,hp:1410,cruise:122,minSpd:93,maxSpd:160,torpAim:torpAimProfiles.su,weapon:'45-36AN-A',torpSpeed:41,torpRange:6000,arming:826,damage:4533,flood:39},
 'tb-admiral-nakhimov-researchable':{...stock,name:'波利卡尔波夫 VIT-2',carrier:'纳希莫夫海军上将',count:7,flightSize:7,squadSize:7,hp:1470,cruise:124,minSpd:96,maxSpd:162,torpAim:torpAimProfiles.su,weapon:'45-36AN-B',torpSpeed:41,torpRange:6000,arming:826,damage:5200,flood:45},
 'tb-audacious-stock':{...stock,name:'火把',carrier:'大胆',count:3,flightSize:3,squadSize:9,hp:2250,cruise:136,minSpd:110,maxSpd:171,torpAim:torpAimProfiles.uk,weapon:'Mark XVII',torpSpeed:35,torpRange:2400,arming:470,damage:5933,flood:51},
 'tb-audacious-researchable':{...stock,name:'飞龙',carrier:'大胆',count:3,flightSize:3,squadSize:9,hp:2340,cruise:142,minSpd:116,maxSpd:177,torpAim:torpAimProfiles.uk,weapon:'Mark XVII',torpSpeed:35,torpRange:2400,arming:493,damage:5933,flood:51},
 'tb-malta-fixed':{...stock,name:'Blackburn 火把',carrier:'马耳他',count:4,flightSize:4,squadSize:12,aimTime:15, /* 马耳他鱼雷机模块 attack time +5s（wowsdb/GameParams） */hp:2250,cruise:136,minSpd:110,maxSpd:171,torpAim:torpAimProfiles.ukDiverging,weapon:'Mark XIX',torpSpeed:35,torpRange:2400,arming:470,damage:6533,flood:56},
 'tb-ocean-fixed':{...stock,name:'Westland 飞龙',carrier:'海洋',count:3,flightSize:3,squadSize:9,hp:2340,cruise:142,minSpd:116,maxSpd:177,torpAim:torpAimProfiles.ukDiverging,weapon:'Mark XIV',torpSpeed:41,torpRange:2400,arming:468,damage:5567,flood:47},
 'tb-independencia-fixed':{...stock,name:'BTD 毁灭者',carrier:'独立',count:8,flightSize:4,squadSize:12,hp:2720,cruise:119,minSpd:95,maxSpd:154,torpAim:torpAimProfiles.fdr,weapon:'Torpedo Mk.7 mod. 1*',torpSpeed:35,torpRange:4000,arming:517,damage:4533,flood:39},
 /* 莱服（Lesta）航母鱼雷机：count/flightSize/hp/cruise/weapon/torpSpeed/torpRange/arming/damage
    核对自浩舰 iwarship.net/wowsdb，Lesta 服 0.26.12.0（法国线为莱服公测服 0.27.1.1），基础值无模块/舰长，
    torps/drop = flight size（每架 1 雷）。minSpd/maxSpd 为推导值（现有条目惯例 cruise−26~30 / +35~40），
    flood 为推导值（≈damage/117，与现有条目进水率量级一致）；squadSize 浩舰/公开源未查到（2026-12-28 复查仍无），显式设为 =count 暂按无后备计，不继承 stock 的 8。
    来源链接见 docs/calibration-audit.md 莱服一节。 */
 'tb-lesta-ulyanovsk':{...stock,name:'Tu-91 图波列夫',carrier:'乌里扬诺夫斯克',count:5,flightSize:5,squadSize:5,hp:3800,cruise:140,minSpd:114,maxSpd:175,torpAim:torpAimProfiles.su,weapon:'45-36 MAN',torpSpeed:41,torpRange:6000,arming:661,damage:6006,flood:51},
 'tb-lesta-lazio':{...stock,name:'Fiat G.55S',carrier:'拉齐奥',count:6,flightSize:6,squadSize:6,hp:1230,cruise:161,minSpd:133,maxSpd:199,torpAim:torpAimProfiles.us,weapon:'450mm F200',torpSpeed:30,torpRange:3500,arming:403,damage:5328,flood:46},
 'tb-lesta-xiandeng':{...stock,name:'Ta 152C-1/R14',carrier:'先登',count:3,flightSize:3,squadSize:3,hp:1710,cruise:181,minSpd:151,maxSpd:221,torpAim:torpAimProfiles.de,weapon:'LT F5b',torpSpeed:42,torpRange:3000,arming:564,damage:4026,flood:34},
 'tb-lesta-joffre':{...stock,name:'Breguet Br.810',carrier:'霞飞',count:2,flightSize:2,squadSize:2,hp:1650,cruise:129,minSpd:103,maxSpd:164,torpAim:torpAimProfiles.us,weapon:'400mm M26DA',torpSpeed:44,torpRange:2000,arming:354,damage:3993,flood:34},
 'tb-lesta-leidian-fr':{...stock,name:'Bloch MB.175T',carrier:'雷电（法）',count:3,flightSize:3,squadSize:3,hp:1950,cruise:139,minSpd:113,maxSpd:174,torpAim:torpAimProfiles.us,weapon:'400mm M26DAC',torpSpeed:44,torpRange:2000,arming:354,damage:4125,flood:35},
 'tb-lesta-shandian-fr':{...stock,name:'S.O.8000 Narval',carrier:'闪电（法）',count:3,flightSize:3,squadSize:3,hp:2120,cruise:160,minSpd:132,maxSpd:198,torpAim:torpAimProfiles.us,weapon:'400mm M26DAC',torpSpeed:44,torpRange:2000,arming:354,damage:4125,flood:35},
};
/* 船体尺寸为游戏内米数：WoWS 船模按 2:1 放大绘制（官方 0.7.4 说明），故 len/beam = 历史尺寸×2。
   此前误用历史尺寸，靶舰只有游戏里一半大：船显得跑得快、贴脸雷散布宽于船宽而全闪。 */
var TARGETS={
 shimakaze:{name:'岛风',cls:'X 级驱逐舰',len:259.6,beam:22.4,hp:17900,speed:39,tds:0,rudder:3.0,turnR:690,turrets:3,funnels:2,deck:0x6e6250},
 salem:{name:'塞勒姆',cls:'X 级巡洋舰',len:436.8,beam:46.0,hp:49700,speed:33,tds:0.07,rudder:8.64,turnR:770,turrets:3,funnels:2,deck:0x77694f},
 yamato:{name:'大和',cls:'X 级战列舰',len:526.0,beam:77.8,hp:97200,speed:27,tds:0.55,rudder:22.16,turnR:900,turrets:3,funnels:1,deck:0x8a7355}
};
/* ================= 基础 ================= */
var $=function(id){return document.getElementById(id)};
var clamp=function(v,a,b){return Math.max(a,Math.min(b,v))};
var lerp=function(a,b,t){return a+(b-a)*t};
var angDiff=function(a,b){var d=(a-b)%(Math.PI*2);if(d>Math.PI)d-=Math.PI*2;if(d<-Math.PI)d+=Math.PI*2;return d};
var fmt=function(n){return Math.round(n).toLocaleString('en-US')};
var reduced=window.matchMedia&&window.matchMedia('(prefers-reduced-motion: reduce)').matches;

var softwareGL=false;
try{
 var probeCanvas=document.createElement('canvas');
 var probeGl=probeCanvas.getContext('webgl2')||probeCanvas.getContext('webgl');
 var dbgExt=probeGl&&probeGl.getExtension('WEBGL_debug_renderer_info');
 var rendererName=dbgExt?String(probeGl.getParameter(dbgExt.UNMASKED_RENDERER_WEBGL)):'';
 softwareGL=/swiftshader|software|llvmpipe|basic render/i.test(rendererName);
}catch(e){softwareGL=false;}
var pixelRatioNow=softwareGL?1:Math.min(window.devicePixelRatio||1,1.75);
var renderer=new THREE.WebGLRenderer({antialias:!softwareGL,powerPreference:'high-performance'});
renderer.setPixelRatio(pixelRatioNow);
renderer.setSize(innerWidth,innerHeight);
renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFShadowMap;
renderer.outputColorSpace=THREE.SRGBColorSpace;
renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=1.28;
$('game').appendChild(renderer.domElement);

var scene=new THREE.Scene();
scene.fog=new THREE.Fog(0xabc6dc,1600,13500);
var camera=new THREE.PerspectiveCamera(58,innerWidth/innerHeight,0.5,20000);
camera.position.set(-440,160,-2200);

var sun=new THREE.DirectionalLight(0xffe5bc,3.6);
sun.position.set(1400,1900,-900);sun.castShadow=!softwareGL;
sun.shadow.mapSize.set(2048,2048);
sun.shadow.camera.left=-420;sun.shadow.camera.right=420;sun.shadow.camera.top=420;sun.shadow.camera.bottom=-420;
sun.shadow.camera.near=200;sun.shadow.camera.far=5200;sun.shadow.bias=-0.0006;
scene.add(sun);scene.add(sun.target);
scene.add(new THREE.HemisphereLight(0xe5f1ff,0x6191ae,1.75));
var fill=new THREE.DirectionalLight(0xc2d9f3,1.18);fill.position.set(950,780,-1500);scene.add(fill);

function noiseCanvas(size,fn){var c=document.createElement('canvas');c.width=c.height=size;var g=c.getContext('2d');fn(g,size);var t=new THREE.CanvasTexture(c);t.wrapS=t.wrapT=THREE.RepeatWrapping;return t}

// The sky and its reflection use the same panorama and azimuth.
const panorama = new THREE.TextureLoader().load(skyURL);
panorama.wrapS = THREE.RepeatWrapping;
const atmosphere = `
uniform sampler2D panorama;
const vec3 sunlight=vec3(-.316,.425,.848);
vec3 skyColor(vec3 ray) {
  float h = max(0.,ray.y);
  vec2 uv=vec2(atan(ray.x,ray.z)*.159155+.648,asin(min(1.,h))*.63662);
  vec3 clouds=texture2D(panorama,uv).rgb;
  vec3 sky=mix(vec3(.73,.825,.89),clouds,smoothstep(-.025,.095,h));
  float glare=pow(max(dot(ray,sunlight),0.),28.);
  return sky*vec3(.97,1.,1.02)+vec3(.29,.22,.135)*glare;
}`;
const sky = new THREE.Mesh(new THREE.SphereGeometry(15000,48,32),new THREE.ShaderMaterial({
 side:THREE.BackSide,depthWrite:false,uniforms:{panorama:{value:panorama}},
 vertexShader:`varying vec3 ray;
 void main(){ray=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
 fragmentShader:atmosphere+`
 varying vec3 ray;
 void main(){gl_FragColor=vec4(skyColor(normalize(ray)),1.);}`
}));
scene.add(sky);

// Tileable height field. Tangents are precomputed once, with mipmaps for the horizon.
function oceanNoise(){
 const n=512, field=new Float32Array(n*n), pixels=new Uint8Array(n*n*4);
 for(let k=4;k<=128;k*=2){
  const lattice=Float32Array.from({length:k*k},()=>Math.random()-.5);
  const sample=(x,y)=>lattice[(x%k)+(y%k)*k];
  const smooth=t=>t*t*(3-2*t);
  for(let i=0;i<n*n;i++){
   const u=(i%n)*k/n,v=Math.floor(i/n)*k/n,x=Math.floor(u),y=Math.floor(v);
   field[i]+=lerp(lerp(sample(x,y),sample(x+1,y),smooth(u-x)),
    lerp(sample(x,y+1),sample(x+1,y+1),smooth(u-x)),smooth(v-y))*Math.pow(4/k,.88);
  }
 }
 for(let i=0;i<n*n;i++){
  const x=i%n;
  pixels[i*4]=clamp(128+(field[i-x+(x+1)%n]-field[i-x+(x+n-1)%n])*2600,0,255);
  pixels[i*4+1]=clamp(128+(field[(i+n)%(n*n)]-field[(i+n*n-n)%(n*n)])*2600,0,255);
  pixels[i*4+2]=clamp(128+field[i]*150,0,255);
  pixels[i*4+3]=255;
 }
 const tex=new THREE.DataTexture(pixels,n,n);
 tex.repeat.set(19,11);
 tex.wrapS=tex.wrapT=THREE.RepeatWrapping;
 tex.generateMipmaps=true;
 tex.minFilter=THREE.LinearMipmapLinearFilter;
 tex.magFilter=THREE.LinearFilter;
 tex.needsUpdate=true;
 return tex;
}
const water={
 panorama:{value:panorama}, waves:{value:oceanNoise()}, time:{value:0},
 boat:{value:new THREE.Vector4()}, dimensions:{value:new THREE.Vector2()}
};
const sea=new THREE.Mesh(new THREE.PlaneGeometry(27000,27000),new THREE.ShaderMaterial({
 uniforms:water,
 vertexShader:`varying vec3 wp;
 void main(){
   vec4 p=modelMatrix*vec4(position,1.);
   wp=p.xyz;
   gl_Position=projectionMatrix*viewMatrix*p;
 }`,
 fragmentShader:atmosphere+`
 uniform sampler2D waves;
 uniform float time;
 uniform vec4 boat;
 uniform vec2 dimensions;
 varying vec3 wp;
 void main(){
  vec3 v=cameraPosition-wp;
  float dist=length(v);
  v/=dist;
  mat2 rot=mat2(.80,-.60,.60,.80);
  vec2 p=wp.xz;
  vec3 a=texture2D(waves,p*vec2(.003,.005)+time*vec2(.001,.009)).rgb-.5;
  vec3 b=texture2D(waves,rot*p*vec2(.008,.015)+time*vec2(-.012,.003)).rgb-.5;
  vec3 c=texture2D(waves,p*vec2(.032,.057)+time*vec2(-.006,.026)).rgb-.5;
  vec3 d=texture2D(waves,rot*p*.097-time*.038).rgb-.5;
  vec2 warp=(a.xy+rot*b.xy*.76+c.xy*.54+d.xy*.33)*vec2(.19,.29);
  vec3 n=normalize(vec3(warp.x,1.,warp.y));
  vec3 refl=reflect(-v,n);
  vec3 env=skyColor(normalize(vec3(refl.x,abs(refl.y),refl.z)));
  float fre=pow(clamp(1.-dot(n,v),0.,1.),4.);
  float swell=a.b*.68+b.b*.4+c.b*.15;
  vec3 deep=mix(vec3(.016,.094,.162),vec3(.052,.315,.383),clamp(.36+swell+warp.y,0.,1.));
  vec3 col=mix(deep,env*vec3(.7,.875,.97),.12+fre*.56);
  vec3 halfV=normalize(v+sunlight);
  float shine=max(dot(n,halfV),0.);
  float rough=clamp(240./dist,.08,1.);
  float spec=pow(shine,1000.*rough)*rough*1.6+pow(shine,95.)*.16;
  col+=vec3(1.,.91,.77)*spec;
  col+=smoothstep(.39,.65,swell+c.b*.35+d.b*.45)*.28;
  // A soft hull shadow, V-shaped bow wave and turbulent stern wash.
  vec2 dp=p-boat.xy;
  float z=dot(dp,boat.zw), x=abs(dot(dp,vec2(boat.w,-boat.z)));
  float len=dimensions.x, w=dimensions.y;
  float stern=-z-len*.5, bow=len*.48-z;
  float foam=clamp(.54+b.b+c.b+d.b,0.,1.);
  float line=abs(x-w*.36-max(0.,bow)*.184+2.*b.b);
  float spray=(1.-smoothstep(1.,5.+bow*.065,line))*smoothstep(0.,18.,bow)*(1.-smoothstep(.1,2.8,bow/len));
  float wash=(1.-smoothstep(0.,w*.8+max(0.,stern)*.1,x))*smoothstep(-.06,.06,stern/len)*(1.-smoothstep(.1,2.6,stern/len));
  float hull=1.-smoothstep(.4,.51,abs(z)/len);
  float shadow=(1.-smoothstep(.3,.89,x/w))*hull;
  float reflected=(1.-smoothstep(.4,1.75,x/w+warp.x+warp.y))*hull;
  col=mix(col,vec3(.12,.17,.215),reflected*.62);
  col*=1.-.65*shadow;
  col=mix(col,vec3(.81,.94,.98),min(1.,(spray+wash)*(.26+.73*foam)));
  col=mix(col,vec3(.68,.79,.86),smoothstep(1600.,11000.,dist)*.93);
  gl_FragColor=vec4(col,1.);
 }`
}));
sea.rotation.x=-Math.PI/2;
scene.add(sea);

function ridge(x,z,width,height,angle,seed){
 const geo=new THREE.PlaneGeometry(width,width*.53,180,78);
 geo.rotateX(-Math.PI/2);
 const pos=geo.attributes.position, colors=[];
 for(let i=0;i<pos.count;i++){
  const u=pos.getX(i)/width,v=pos.getZ(i)/width;
  const edge=1-Math.hypot(u*2.12,v*4.45);
  let h=.65+.27*Math.sin(17*u+seed)+.15*Math.sin(28*v-33*u+seed);
  for(let k=1;k<=16;k*=2) h+=.13/Math.pow(k,.6)*Math.sin((48*u+29*v)*k+seed+Math.sin(v*14))*Math.cos(46*v*k+seed+Math.sin(u*51));
  h=height*(h*Math.pow(Math.max(0,edge),1.16)-.075)+Math.random()*16;
  pos.setY(i,h);
  const tone=clamp(.32+h/height+.18*Math.sin(u*80)+Math.random()*.22,.1,1);
  const cliff=Math.max(0,h/height-.4);
  colors.push(.046+.025*tone+cliff*.13,.085+.076*tone+cliff*.084,.11+.067*tone+cliff*.068);
 }
 geo.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));
 geo.computeVertexNormals();
 const island=new THREE.Mesh(geo,new THREE.MeshStandardMaterial({
  vertexColors:true,roughness:1,bumpMap:water.waves.value,bumpScale:1.45
 }));
 island.position.set(x,-6,z);
 island.rotation.y=angle;
 scene.add(island);
}
ridge(3000,3900,4000,710,.28,3);
ridge(-3500,4500,5000,840,-.14,8);
ridge(350,6150,4700,365,0,7);
ridge(-5300,-1400,5600,900,1.2,18);
ridge(5000,-1700,5200,770,1.6,24);
ridge(360,-11800,6400,805,0,1);
