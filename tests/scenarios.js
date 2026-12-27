'use strict';

// Optional integration sweep. Run fixed simulation ticks in batches to keep
// the results page responsive, without paying for a rendered frame per tick.
async function sweepScenarios(log){
 let runs=0,maximumError=0;
 const modes=Object.keys(SQUADS);
 for(const mode of modes){
  const oriented=SQUADS[mode].type==='dive'||SQUADS[mode].type==='rocket';
  const directions=oriented?['bow','stern','cross']:['cross'];
  for(const approach of directions){
   for(const target of Object.keys(TARGETS)){
    for(const speed of ['real','35','45']){
     for(const range of [0,5000,9000]){
      const label=[mode,approach,target,speed,range].join(' / ');
      const expect=(condition,what)=>{if(!condition)throw new Error(label+' · '+what)};
      $('modeSel').value=mode;
      $('approachSel').value=approach;
      $('targetSel').value=target;
      $('speedSel').value=speed;
      $('rangeSel').value=String(range);
      G.started=true;resetGame();setDemo(true);
      if(range)expect(Math.abs(G.initialDistance-range)<.5,'range');
      for(let i=0;i<3600&&G.phase!=='result';i++)step(1/60);
      expect(G.phase==='result'&&G.report,'pass did not resolve');
      expect(G.fired===squad().count*(squad().payload||1),'weapon count');
      expect(G.report.total===G.fired&&G.report.hits===G.hits,'report');
      expect(Math.abs(G.shipHp+G.totalDamage-G.shipMaxHp)<.01,'damage accounting');
      if(oriented){
       const shot=G.report.shot;
       const error=Math.hypot(shot.along||0,shot.cross||0);
       // A demo click is quantized to the next 60 Hz simulation tick.
       expect(error<18,'nominal release offset');
       maximumError=Math.max(maximumError,error);
      }
      runs++;
     }
    }
    G.paused=true;
    log.textContent='Running · '+runs+' scenarios';
    await new Promise(resolve=>setTimeout(resolve,0));
   }
  }
 }
 return runs+' scenarios · maximum dive offset '+maximumError.toFixed(1)+' m';
}
