'use strict';

function runDiveChecks({check,pass,advance,click,key,move}){
 const modes=Object.keys(SQUADS).filter(id=>SQUADS[id].type==='dive');
 check(modes.length>=5,'available dive profiles');
 const approach=$('approachSel');
 function setup(mode='db-midway',direction='bow',range=0,ship='yamato',speed='real'){
  approach.value=direction;
  pass(mode,ship,speed,range);
 }
 function snapshot(){return {alt:G.alt,acc:G.acc,size:diveSolution().width};}
 setup();
 click();click();
 check(G.phase==='pre'&&G.fired===0,'yellow blocks release');
 advance(1.5);
 check(G.alt>430&&G.pitch<0&&G.acc>0,'HE flight climbs and begins aiming');
 advance(1.6);
 check(G.phase==='aim'&&G.pitch>0,'pitch down before release');
 const wide=snapshot();
 advance(2);
 const narrowed=snapshot();
 check(wide.size>narrowed.size&&wide.alt>narrowed.alt,'ellipse shrinks while diving');
 key('d');advance(.7);key('d',false);
 check(G.acc<narrowed.acc&&G.heading<0,'turning widens the ellipse');
 advance(3.1);
 check(G.phase==='cruise'&&!G.fired,'missed attack window');
 setup('db-richthofen');
 click();advance(.8);
 check(G.pitch>0&&G.alt<squad().altCruise,'German AP dives immediately');
 setup('db-hakuryu','cross');
 advance(1.5);click();advance(3.2);
 check(bombGuidance(diveSolution(),true,'左键').includes('保持航向'),'no false turn before crossing');
 const steep=diveSolution();
 advance(5.1);
 const shallow=diveSolution();
 check(shallow.impactAngle<30&&steep.impactAngle>65&&shallow.fall<steep.fall,'changing AP impact angle');
 setup('db-midway','bow',9000);
 click();advance(3.1);
 check(tooEarlyToBomb()&&bombGuidance(diveSolution(),true,'左键').includes('过早'),'out of range warning');
 check(!bombGuidance(diveSolution(),false,'左键').includes('过早'),'assist disabled');
 setup('db-richthofen');
 advance(2.1);
 check(!bombGuidance(diveSolution(),true,'左键').includes('现在'),'late approach not recommended');
 const center={long:0,lat:0};
 const ap=SQUADS['db-richthofen'],he=SQUADS['db-lexington'];
 check(classifyBomb(ap,'yamato',center,80)==='citadel','steep AP');
 check(classifyBomb(ap,'yamato',center,20)==='bounce','glancing AP');
 check(classifyBomb(ap,'shimakaze',center,80)==='over','AP overpenetration');
 check(classifyBomb(he,'yamato',center,80)==='shatter','HE deck armor');
 check(classifyBomb(he,'yamato',{long:200,lat:0},80)==='pen','HE extremities');
 check(classifyBomb(ap,'yamato',{long:0,lat:60},80)==='miss','miss off beam');
 setup('bomb');click();advance(6.5);
 const min=snapshot();advance(2);
 check(min.size<snapshot().size,'legacy Hildebrand reopens');
 check(SQUADS.bomb.minRadius[0]*SQUADS.bomb.minRadius[1]<SQUADS['db-midway'].minRadius[0]*SQUADS['db-midway'].minRadius[1]*.35,'Hildebrand reticle area is under a third of Midway DB');
 check(SQUADS.bomb.innerRadius[0]*2<TARGETS.shimakaze.beam&&SQUADS.bomb.minRadius[0]*2<TARGETS.salem.beam,'Hildebrand inner circle fits DD beam and outer fits cruiser beam');
 for(const mode of modes){
  for(const direction of ['bow','stern','cross']){
   setup(mode,direction);
   const s=squad();
   advance(G.demoDive);
   check(!G.fired&&G.phase==='cruise',mode+' waits for dive');
   click();advance(s.releaseAt);
   const solution=diveSolution();
   check(Math.hypot(solution.cross,solution.along)<1,mode+' nominal lead '+direction);
   check(solution.width<=solution.length&&G.acc>.98,mode+' converged');
   check(G.phase==='aim'&&!G.fired,'no automatic drop');
   click();
   check(bombs.length===s.count*s.payload&&G.fired===bombs.length,mode+' rack count');
   check(bombs.every(({end})=>{
    const delta=end.clone().sub(solution.center);
    return (delta.dot(solution.dir)/solution.length)**2+(delta.dot(solution.right)/solution.width)**2<=1.000001;
   }),mode+' impacts inside sight');
   const fixed=bombs[0].end.clone();
   key('w');key('a');advance(.3);
   check(fixed.distanceTo(bombs[0].end)<1e-8,'released bomb cannot be steered');
   advance(solution.fall);
   check(G.phase==='result'&&!bombs.length&&G.report.impacts.length===G.fired,mode+' report');
   check(G.hits===G.report.impacts.filter(p=>p.kind!=='miss').length,mode+' score');
   check(G.report.damage<=G.totalDamage&&Math.abs(G.shipMaxHp-G.shipHp-G.totalDamage)<.01,mode+' HP conservation');
   check(s.ammo!=='AP'||G.report.fires===0,'AP cannot ignite');
  }
 }
 for(const direction of ['bow','stern','cross']){
  for(const range of [5000,9000]){
   setup('db-midway',direction,range,'salem','45');
   check(Math.abs(G.initialDistance-range)<.01,'requested range '+direction);
   setDemo(true);advance(G.demoRelease+3);
   check(G.phase==='result'&&G.fired===6,'demonstration resolves '+direction);
  }
 }
 setup();advance(1.5);click();advance(5.65);click();advance(.1);
 key('enter');
 check(!G.fired&&!G.hits&&!bombs.length&&$('bombReport').hidden,'mid-fall retry clears score and bombs');
 // Spiral bombing (螺旋投弹): mouse-only curving keeps shrinking the ellipse,
 // while braked climb + dive allows a large spiral heading change.
 setup('db-midway','bow',0,'shimakaze','real');
 click();G.mouseReady=true;
 for(let i=0;i<240;i++){move(innerWidth*.5,12);step(1/60);}
 check(G.heading*180/Math.PI<-22&&G.acc>.68,'mouse spiral curves while converging');
 setup('db-midway','bow',0,'shimakaze','real');
 key('s');key('a');click();advance(5.5);key('a',false);key('s',false);
 check(G.heading*180/Math.PI>65,'braked spiral dive turn authority');
 // Human-like evasion: reacts soon after detection, turns broadside vs bombers
 // and turns bow/stern to comb vs torpedo bombers, with speed bleed/braking.
 $('evade').checked=true;
 setup('db-midway','bow',5000,'shimakaze','real');
 advance(7);
 check(G.evadeAI.detected,'evade detects incoming dive bombers');
 check(Math.abs(Math.sin(G.shipHeading-G.heading))>.72,'evade turns broadside against dive bombers');
 check(G.shipSpeedKn<shipSpeedKn()*.95,'evading ship bleeds speed in turns');
 pass('torp','salem','real',5000);
 advance(7);
 check(G.evadeAI.detected,'evade detects incoming torpedo bombers');
 check(Math.abs(Math.cos(G.shipHeading-Math.atan2(G.planePos.x-G.shipPos.x,G.planePos.z-G.shipPos.z)))>.55,'evade turns to comb torpedo bombers');
 $('evade').checked=false;
 // Random approach angle respects requested range.
 setup('db-midway','random',5000,'yamato','real');
 check(Math.abs(G.initialDistance-5000)<.5,'random approach honors range');
 // Hit ribbons & rolling session stats accumulate manual strikes and ignore demo.
 const prevPasses=sessionStats.passes;
 setup('db-richthofen','bow',0,'yamato','real');
 advance(G.demoDive);click();advance(squad().releaseAt);click();advance(3);
 check($('ribbons').children.length>0,'hit ribbons appear on impact');
 check(sessionStats.passes===prevPasses+1,'session stats record manual run');
 setup('db-richthofen','bow',0,'yamato','real');
 check($('ribbons').children.length===0,'ribbons clear on retry');
 setDemo(true);advance(G.demoRelease+3);
 check(sessionStats.passes===prevPasses+1,'demo runs do not alter session stats');
 // Active AA flak follows WG DevBlog & PC rules: 3.5-5.8 km trigger gate every 2.0 s,
 // hit-chance burst count (Salem 4-5, Yamato 3-6, Shimakaze 2), non-overlapping 2D Zone A/B.
 $('flak').checked=true;
 setup('db-midway','bow',5000,'salem','real');
 advance(.6);
 const salemClouds=flakPool.filter(c=>c.active);
 check(salemClouds.length>=4&&salemClouds.length<=5,'Salem spawns 4-5 flak clouds (90% hit chance)');
 let nonOverlap=true;
 for(let i=0;i<salemClouds.length;i++)for(let j=i+1;j<salemClouds.length;j++){
  if(salemClouds[i].pos.distanceTo(salemClouds[j].pos)<AA_PROFILES.salem.radius*2.4)nonOverlap=false;
 }
 check(nonOverlap,'flak bursts do not overlap');
 setup('db-midway','bow',5000,'yamato','real');
 advance(.6);
 const yamatoN=flakPool.filter(c=>c.active).length;
 check(yamatoN>=3&&yamatoN<=6,'Yamato spawns 3-6 flak clouds (75% hit chance)');
 setup('db-midway','bow',5000,'shimakaze','real');
 advance(.6);
 check(flakPool.filter(c=>c.active).length===2,'Shimakaze spawns 2 flak clouds (100% hit chance)');
 setup('db-midway','bow',0,'salem','real');
 advance(1.0);
 check(flakPool.filter(c=>c.active).length===0,'no flak spawns inside 3.5 km');
 check(G.planeHp[G.planeHp.length-1]<squad().hp&&G.planeHp[0]===squad().hp,'continuous AA hits trailing plane');
 // Diving below cruise altitude passes safely underneath the flak layer.
 pass('torp','yamato','real',9000);
 advance(6);click();
 let diveFlakHits=0;
 for(let i=0;i<600;i++){const prev=G.flakHitFlash;step(1/60);if(G.flakHitFlash>.25&&prev<=.25)diveFlakHits++;}
 check(diveFlakHits===0,'diving torpedo planes pass underneath cruise-altitude flak');
 $('flak').checked=false;
 setup('db-midway','bow',0,'salem','real');
 check(G.reserves===9,'Midway DB carries 9 reserve planes (12/3 GameParams)');
 const startRes=G.reserves;
 damagePlane(0,99999,false);
 check(G.reserves===startRes-1&&G.planeHp[0]===squad().hp,'reserve plane replaces downed aircraft');
 setup('bomb','bow',0,'salem','real');
 check(G.reserves===0,'Hildebrand tactical DB carries 0 reserves (6/6 GameParams)');
 setup('rk-nakhimov','cross',0,'salem','real');
 check(G.reserves===0,'Nakhimov single-strike rockets carry 0 reserves (8/8 GameParams)');
 check(SQUADS['tb-malta-fixed'].cruise===136,'Malta TB cruise speed matches GameParams 136 kn');
 setup('db-midway','bow',0,'salem','real');
 G.reserves=0;
 damagePlane(0,99999,false);
 click();advance(squad().releaseAt);click();
 check(G.fired===4,'downed plane after reserves depleted reduces released bomb count');
 setup('db-midway','bow',0,'salem','real');
 G.reserves=0;
 for(let i=0;i<G.planeHp.length;i++)damagePlane(i,99999,false);
 check(G.phase==='result'&&G.report?.lost,'squadron wipeout resolves cleanly');
 $('muteBtn').click();check(audioMuted,'mute toggles audio off');
 $('muteBtn').click();check(!audioMuted,'mute toggles audio back on');
 key('f');$('diveTab').click();
 check(!approach.hidden&&!$('approachRow').hidden&&$('diveTab').getAttribute('aria-pressed')==='true','dive menu');
 $('torpTab').click();
 check($('approachRow').hidden&&$('diveGroup').hidden,'torpedo menu');
 // Attack aircraft (rocket planes): Update 0.10.5 machine-gun strafe delay,
 // steering lock, AA immunity during strafe, national reticle shapes & AP/HE armor.
 $('rocketTab').click();
 check($('rocketTab').getAttribute('aria-pressed')==='true'&&!$('rocketGroup').hidden&&!$('approachRow').hidden,'rocket menu');
 const hvarS=SQUADS['rk-midway-hvar'],hakS=SQUADS['rk-hakuryu'],audS=SQUADS['rk-audacious'],mvrS=SQUADS['rk-richthofen'];
 check(hvarS.minRadius[0]>hvarS.minRadius[1],'USN rocket base reticle is horizontal');
 check(audS.minRadius[1]+audS.salvoTrail*.5>audS.minRadius[0],'Audacious 12-rocket salvo length exceeds width');
 check(hakS.minRadius[1]+hakS.salvoTrail*.5>hakS.minRadius[0],'Hakuryu rocket salvo length exceeds width');
 setup('rk-richthofen','cross',0,'salem','real');
 click();advance(mvrS.preTime+.4);
 const headBefore=G.heading;
 click();
 check(G.phase==='strafe'&&!!G.rocketLock,'rocket second click enters machine-gun strafe lock');
 key('a',true);advance(.6);key('a',false);
 check(Math.abs(G.heading-headBefore)<1e-6,'steering stays locked during machine-gun strafe');
 $('flak').checked=true;
 setup('rk-midway-hvar','cross',5000,'salem','real');
 click();advance(hvarS.preTime+.2);click();
 const hpAtStrafe=G.planeHp.slice();
 advance(1.5);
 check(G.planeHp.every((h,i)=>h===hpAtStrafe[i]),'planes are immune to AA during machine-gun strafe');
 $('flak').checked=false;
 setup('rk-richthofen','cross',0,'salem','real');
 check(classifyRocket(mvrS,'salem',{long:0,lat:0},0,()=>.9)==='citadel','Richthofen AP rocket citadels broadside Salem');
 setup('rk-richthofen','bow',0,'salem','real');
 check(classifyRocket(mvrS,'salem',{long:0,lat:0},0,()=>.9)==='bounce','Richthofen AP rocket ricochets off bow-on Salem');
 setup('rk-richthofen','cross',0,'shimakaze','real');
 check(classifyRocket(mvrS,'shimakaze',{long:0,lat:0},0,()=>.9)==='over','Richthofen AP rocket overpens Shimakaze');
 setup('rk-midway-hvar','cross',5000,'salem','real');setDemo(true);
 for(let i=0;i<1800&&G.phase!=='result';i++)step(1/60);
 check(G.phase==='result'&&G.fired===30&&G.hits>0&&G.totalDamage>0,'Midway HVAR rocket salvo resolves with hits');
 $('evade').checked=true;
 setup('rk-richthofen','cross',5000,'salem','real');
 click();advance(mvrS.preTime+.2);click();advance(1.2);
 check(liveShipSpeedKn()<TARGETS.salem.speed-4,'evading ship brakes hard during machine-gun strafe');
 $('evade').checked=false;
 // Per-carrier torpedo spiral bloom & converging cones (UK < US < IJN bloom under turns).
 pass('tb-audacious-researchable','yamato','real',0);
 click();advance(6.5);
 check(torpedoSolution().spread<0,'Audacious fully shrunk torpedo cone converges inward');
 const ukBefore=G.acc;key('d');advance(.8);key('d',false);const ukDrop=ukBefore-G.acc;
 pass('tb-hakury-researchable','yamato','real',0);
 click();advance(6.5);
 const jpBefore=G.acc;key('d');advance(.8);key('d',false);const jpDrop=jpBefore-G.acc;
 check(jpDrop>ukDrop*2.5,'Hakuryu torpedo cone blooms much harder than Audacious when turning');
 // Smooth mouse spiral on Midway still converges while Hakuryu stalls/blooms.
 pass('tb-midway-researchable','yamato','real',0);
 click();advance(4.2);const usStart=G.acc;
 for(let i=0;i<90;i++){move(innerWidth*.5,18);advance(1/60);}
 check(G.acc>usStart+.12,'Midway torpedo cone keeps converging under gentle mouse spiral');
 pass('tb-hakury-researchable','yamato','real',0);
 click();advance(4.2);const jpStart=G.acc;
 for(let i=0;i<90;i++){move(innerWidth*.5,36);advance(1/60);}
 check(G.acc<jpStart+.08,'Hakuryu torpedo cone resists convergence under mouse spiral');
 // Mouse camera controls: scroll wheel zoom + 360° RMB free-look orbit + cruise vertical tilt.
 pass('torp','yamato','real',5000);
 const zoom0=G.camZoomTarget;
 renderer.domElement.dispatchEvent(new WheelEvent('wheel',{deltaY:240,bubbles:true,cancelable:true}));
 check(G.camZoomTarget>zoom0,'scroll wheel down zooms camera out');
 renderer.domElement.dispatchEvent(new WheelEvent('wheel',{deltaY:-480,bubbles:true,cancelable:true}));
 check(G.camZoomTarget<zoom0,'scroll wheel up zooms camera in');
 G.camZoomTarget=1;G.camZoom=1;
 const hLook=G.heading;
 renderer.domElement.dispatchEvent(new PointerEvent('pointerdown',{pointerType:'mouse',button:2,clientX:400,clientY:300,bubbles:true}));
 renderer.domElement.dispatchEvent(new PointerEvent('pointermove',{pointerType:'mouse',movementX:180,movementY:90,clientX:580,clientY:390,bubbles:true}));
 advance(.1);
 check(G.freeLook&&Math.abs(G.look)>.5&&G.lookPitch>.2&&Math.abs(G.heading-hLook)<1e-6,'RMB free-look orbits camera without turning planes');
 window.dispatchEvent(new PointerEvent('pointerup',{pointerType:'mouse',button:2}));
 for(let i=0;i<48;i++)cameraPose(1/60);
 check(!G.freeLook&&Math.abs(G.look)<.05,'releasing RMB returns camera smoothly behind flight');
 // Offline Chinese radio voice pack & toggle check.
 check(window.VOICE_CLIPS&&Object.keys(window.VOICE_CLIPS).length>=15,'all 15 Chinese radio voice lines loaded');
 if($('voiceBtn')){
  $('voiceBtn').click();check(!voiceEnabled,'voice toggle disables radio voice');
  $('voiceBtn').click();check(voiceEnabled,'voice toggle re-enables radio voice');
 }
 approach.value='bow';
}
