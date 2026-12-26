// Only the test iframe uses fixed ticks. Avoid scheduling thousands of
// overlapping sounds and audio parameter changes during accelerated runs.
(async function(){
 initAudio=()=>{};
 const log=parent.document.getElementById('output');
 let count=0;
 function check(ok,label){
  if(!ok)throw new Error(label);
  count++;
 }
 function advance(seconds){
  for(let i=0;i<Math.round(seconds*60);i++)step(1/60);
 }
 function key(key,down=true){window.dispatchEvent(new KeyboardEvent(down?'keydown':'keyup',{key}))}
 function move(x,dx){
  renderer.domElement.dispatchEvent(new PointerEvent('pointermove',{pointerType:'mouse',movementX:dx,clientX:x,bubbles:true}));
 }
 function click(button=0){
  renderer.domElement.dispatchEvent(new PointerEvent('pointerdown',{pointerType:'mouse',button}));
  window.dispatchEvent(new PointerEvent('pointerup',{pointerType:'mouse',button}));
 }
 function pass(mode='torp',target='yamato',speed='real',range=0){
  $('rangeSel').value=String(range);$('modeSel').value=mode;$('targetSel').value=target;$('speedSel').value=speed;
  startPass(false);
 }
 try{
  pass();
  for(let i=1;i<=30;i++){
   move(innerWidth*(.14+i*.012),innerWidth*.012);advance(1/60);
  }
  check(!G.mouseReady&&G.heading===0,'continuous menu travel ignored');
  advance(.6);
  check(G.heading===0,'menu travel');
  move(innerWidth*.55,50);advance(1);
  advance(2);const afterMove=G.heading;advance(1);
  check(afterMove<0&&Math.abs(afterMove-G.heading)<1e-6,'relative mouse');
  key('a');advance(.4);key('a',false);advance(.6);
  check(G.heading>0,'A turns screen-left');
  const heading=G.heading;
  key('d');advance(.4);key('d',false);advance(.6);
  check(G.heading<heading,'D turns screen-right');
  key('w');advance(3);key('w',false);
  check(G.speedKn>150&&G.boost<.9,'boost');
  advance(4);check(Math.abs(G.speedKn-120)<1,'return to cruise');
  key('s');advance(3);
  check(G.speedKn<96,'brake');
  window.dispatchEvent(new Event('blur'));advance(4);
  check(Math.abs(G.speedKn-120)<1,'focus loss');
  key('r');check(G.boost===1&&G.cooling>0,'cooling');
  key('enter');click();click();
  check(G.phase==='pre'&&!torps.length,'early release ignored');
  advance(4);check(G.phase==='aim','ready');
  advance(3);check(G.acc===1,'steady aim');
  key('d');advance(.5);key('d',false);
  check(G.acc<.9,'maneuver penalty');
  advance(7.5);check(G.phase==='cruise','timeout');
  key('enter');click();advance(8.4);
  const lanes=torpedoSolution().lines;
  check(predictContact()==='hit','release cue');
  click();check(torps.length===2,'stock spread');
  for(const [i,t] of torps.entries()){
   check(t.origin.distanceTo(lanes[i].origin)<.001,'preview matches release');
  }
  const armingTime=fallTime()+stock.arming/(stock.torpSpeed*KNOT);
  advance(armingTime-.07);
  check(torps.every(t=>!t.armed&&!t.tri.visible),'unarmed');
  advance(.14);
  check(torps.length===2&&torps.every(t=>t.armed&&t.tri.visible&&t.run>=376),'armed');
  advance(4);check(G.hits===2&&G.phase==='result','manual hit');
  click();check(!G.fired&&G.phase==='cruise'&&G.shipHp===97200,'retry');
  click();advance(8.4+310/(stock.cruise*stock.spdFactor));click();advance(6);
  check(G.report?.duds===2&&G.totalDamage===0,'early contact is harmless');
  key('f');check(!G.started,'recall');
  for(const mode of ['torp','practice','bomb']){
   for(const target of Object.keys(TARGETS)){
    for(const speed of ['real','35','45']){
     pass(mode,target,speed);
     setDemo(true);
     advance(8.5);
     check(G.fired===squad().count,'demo fires '+mode);
     advance(mode==='bomb'?2:8);
     check(G.phase==='result',mode+' '+target+' '+speed+' resolves');
     if(isTorp())check(G.hits===squad().count,mode+' '+target+' '+speed+' demo hits');
    }
   }
  }
  for(const range of [5000,9000]){
   pass('torp','yamato','real',range);
   check(Math.abs(Math.hypot(G.shipPos.x,G.planePos.z)-range)<.01,'range '+range);
   const release=G.demoRelease;
   advance(release-7.1);
   check(G.phase==='cruise'&&G.alt===stock.altCruise,'no auto dive '+range);
   click();advance(2);
   check(G.phase==='pre'&&G.alt<stock.altCruise&&G.alt>stock.altAttack,'manual descent');
   advance(2);
   check(G.phase==='aim'&&G.alt===stock.altAttack&&!torps.length,'level before release');
   advance(3.1);
   check(!G.fired&&predictContact()==='hit','manual release opportunity');
   click();advance(9.5);
   check(G.phase==='result'&&G.hits===2,'long run hits');
  }
  pass('torp','yamato','real',9000);click();advance(15);
  check(G.phase==='cruise'&&!G.fired&&G.alt>squad().altAttack,'early attack pulls up');
  advance(10);click();advance(4);
  check(G.phase==='aim'&&!G.fired,'player can retry after an early dive');
  const rates=[];
  for(const control of ['s',null,'w']){
   pass();if(control)key(control);advance(4);key('a');advance(2);
   rates.push(G.yawRate*180/Math.PI);
  }
  check(rates[0]>rates[1]&&rates[1]>rates[2],'turn tighter while braking');
  check(Math.abs(rates[1]-16)<.2,'cruise turn calibration');
  pass();click();key('d');advance(2);
  check(Math.abs(G.yawRate*180/Math.PI+5.5)<.1,'attack turn calibration');
  runDiveChecks({check,pass,advance,click,key,move});
  pass();key('escape');click();
  check(G.paused&&G.phase==='cruise','pause blocks fire');
  key('escape');check(airborne(),'resume');
  check(!$('err').textContent,'no runtime errors');
  const summary=new URLSearchParams(parent.location.search).has('full')?
   ' · '+await sweepScenarios(log):'';
  log.textContent='PASS · '+count+' checks'+summary;
 }catch(e){
  log.textContent='FAIL after '+count+' checks · '+e.stack;
  throw e;
 }finally{G.paused=true;}
})();
