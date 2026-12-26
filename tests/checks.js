// Runs synchronously inside the test iframe. No simulated clock leaks to the game.
(function(){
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
 function pass(mode='torp',target='yamato',speed='real'){
  $('modeSel').value=mode;$('targetSel').value=target;$('speedSel').value=speed;
  startPass(false);
 }
 try{
  pass();
  move(innerWidth*.5,480);advance(.6);
  check(G.heading===0,'menu travel');
  move(innerWidth*.55,50);advance(1);
  const afterMove=G.heading;advance(1);
  check(afterMove<0&&Math.abs(afterMove-G.heading)<1e-6,'relative mouse');
  key('a');advance(.4);key('a',false);advance(.6);
  check(G.heading>0,'A turns screen-left');
  const heading=G.heading;
  key('d');advance(.4);key('d',false);advance(.6);
  check(G.heading<heading,'D turns screen-right');
  key('w');advance(2);key('w',false);
  check(G.speedKn>150&&G.boost<.9,'boost');
  advance(3);check(Math.abs(G.speedKn-120)<1,'return to cruise');
  key('s');advance(2);
  check(G.speedKn<96,'brake');
  window.dispatchEvent(new Event('blur'));advance(3);
  check(Math.abs(G.speedKn-120)<1,'focus loss');
  key('r');check(G.boost===1&&G.cooling>0,'cooling');
  key('enter');click();click();
  check(G.phase==='pre'&&!torps.length,'early release ignored');
  advance(4);check(G.phase==='aim','ready');
  advance(2);check(G.acc===1,'steady aim');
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
  advance(5.7);
  check(torps.every(t=>!t.armed&&!t.tri.visible),'unarmed');
  advance(.2);
  check(torps.length===2&&torps.every(t=>t.armed&&t.tri.visible&&t.run>=376),'armed');
  advance(4);check(G.hits===2&&G.phase==='result','manual hit');
  click();check(!G.fired&&G.phase==='cruise'&&G.shipHp===97200,'retry');
  click();advance(10);click();advance(6);
  check(G.report?.duds===2&&G.totalDamage===0,'early contact is harmless');
  key('f');check(!G.started,'recall');
  for(const mode of ['torp','practice','bomb']){
   for(const target of Object.keys(TARGETS)){
    for(const speed of ['real','35','45']){
     pass(mode,target,speed);
     setDemo(true);
     advance(8.5);
     check(G.fired===squad().count,'demo fires '+mode);
     advance(mode==='bomb'?2:9);
     check(G.phase==='result',mode+' '+target+' '+speed+' resolves');
     if(isTorp())check(G.hits===squad().count,mode+' '+target+' '+speed+' demo hits');
    }
   }
  }
  pass();key('escape');click();
  check(G.paused&&G.phase==='cruise','pause blocks fire');
  key('escape');check(airborne(),'resume');
  check(!$('err').textContent,'no runtime errors');
  log.textContent='PASS · '+count+' checks';
 }catch(e){
  log.textContent='FAIL after '+count+' checks · '+e.stack;
  throw e;
 }finally{G.paused=true;}
})();
