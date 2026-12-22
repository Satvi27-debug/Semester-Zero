
const fs=require('fs'), vm=require('vm');
const files=['js/config.js','js/levels.js','js/rng.js','js/schedule.js','js/events.js','js/activities.js','js/puzzles.js','js/boss.js','js/state.js'];
const sandbox={console, setTimeout, clearTimeout, setInterval, clearInterval};
sandbox.window=sandbox; sandbox.self=sandbox; sandbox.globalThis=sandbox;
sandbox.localStorage=(()=>{let s={}; return {getItem:k=>Object.prototype.hasOwnProperty.call(s,k)?s[k]:null,setItem:(k,v)=>{s[k]=String(v);},removeItem:k=>{delete s[k];},clear:()=>{s={};}};})();
sandbox.document={getElementById:()=>null,querySelectorAll:()=>[],querySelector:()=>null,body:{appendChild:()=>{}},createElement:()=>({style:{},classList:{add:()=>{},remove:()=>{}},appendChild:()=>{},setAttribute:()=>{},addEventListener:()=>{}}),addEventListener:()=>{},readyState:'complete'};
vm.createContext(sandbox);
for(const f of files) vm.runInContext(fs.readFileSync(f,'utf8'),sandbox,{filename:f});
const SZ=sandbox.SZ;
function assert(c,m){ if(!c) throw new Error(m); }
const out=[];

// Check each level's passNeeded, 5 goals, puzzle generation & solvability
for (const lv of SZ.levels.all){
  const expected = lv.id===1?3:(lv.id===2?4:5);
  assert(lv.passNeeded===expected, 'passNeeded L'+lv.id);
  const run = SZ.state.createRun(SZ.state.defaultPlayer(), lv, lv.settings, 123+lv.id);
  assert(run.goals.length===5, '5 goals');
  assert(run.passNeeded===expected, 'run passNeeded');
  assert(run.maxTurns===18 && run.turnsUsed===0, 'turns');
  for(const g of run.goals){
    const p = SZ.puzzles.createForGoal(g, lv.id, 1);
    assert(p && p.timeLimit>0 && p.total>=1, 'puzzle '+g.id);
    assert(p.kind==='math_quiz' || p.kind==='order' || p.kind==='choice','puzzle kind '+g.id);
    if (p.kind==='math_quiz'){
      assert(p.questions.length===4 && p.passScore===3 && p.timeLimit>0 && p.timeLimit<=30,'math spec');
      for(const q of p.questions) assert(/^-?\d+$/.test(q.answer),'int answer '+q.prompt+'='+q.answer);
    } else if (p.kind==='order'){
      assert(p.items.length===p.answer.length && p.items.slice().sort().join('|')===p.answer.slice().sort().join('|'),'order items match');
      assert(p.items.join('|')!==p.answer.join('|'),'order shuffled');
    } else if (p.kind==='choice'){
      assert(p.options.includes(p.answer),'choice answer exists');
    }
  }
  out.push({level:lv.id,passNeeded:expected,goals:run.goals.length,puzzles:'ok'});
}
// Difficulty increases: level 5 math numbers > level 1
{
  const a=SZ.puzzles.createForGoal({id:'x',activityId:'attend_lecture'},1,1);
  const b=SZ.puzzles.createForGoal({id:'x',activityId:'attend_lecture'},5,1);
  const maxA=Math.max(...a.questions.map(q=>Number(q.prompt.split(' ')[0])));
  const maxB=Math.max(...b.questions.map(q=>Number(q.prompt.split(' ')[0])));
  assert(maxB>maxA,'difficulty scale');
  out.push({test:'difficulty-scaling',level1Max:maxA,level5Max:maxB});
}
// Win at L1 with only 3/5 goals; fail with 2/5
{
  const lv=SZ.levels.get(1);
  const run=SZ.state.createRun(SZ.state.defaultPlayer(),lv,lv.settings,1);
  run.goals[0].done=true; run.goals[1].done=true; run.goals[2].done=true;
  assert(SZ.state.computeResults(run).passed===true,'L1 3/5 passes');
  run.goals[2].done=false;
  assert(SZ.state.computeResults(run).passed===false,'L1 2/5 fails');
  out.push({test:'L1 pass threshold',ok:true});
}
// L2 requires 4/5, L3 requires 5/5
{
  for (const [id,need] of [[2,4],[3,5],[4,5],[5,5]]){
    const lv=SZ.levels.get(id);
    const run=SZ.state.createRun(SZ.state.defaultPlayer(),lv,lv.settings,1);
    for(let i=0;i<need-1;i++) run.goals[i].done=true;
    assert(SZ.state.computeResults(run).passed===false,'L'+id+' '+(need-1)+'/5 fails');
    run.goals[need-1].done=true;
    assert(SZ.state.computeResults(run).passed===true,'L'+id+' '+need+'/5 passes');
  }
  out.push({test:'L2-L5 pass thresholds',ok:true});
}
// Drain and failed-goal impossibility
{
  const lv=SZ.levels.get(1);
  const run=SZ.state.createRun(SZ.state.defaultPlayer(),lv,lv.settings,2);
  run.goals[0].done=true;run.goals[1].done=true;run.goals[2].done=true;
  run.resources.focus=0;
  assert(SZ.state.computeResults(run).passed===false,'drain fails');
  const r2=SZ.state.createRun(SZ.state.defaultPlayer(),lv,lv.settings,3);
  r2.goals[0].failed=true;r2.goals[1].failed=true;r2.goals[2].failed=true;
  assert(SZ.state.computeResults(r2).impossible===true,'impossible detected');
  out.push({test:'drain + impossible',ok:true});
}
// Save/load sanitize preserves goals/attempts/failed/turns/passNeeded
{
  const lv=SZ.levels.get(2);
  const save=SZ.state.defaultSave();
  save.run=SZ.state.createRun(save.player,lv,lv.settings,99);
  save.run.goals[0].done=true;save.run.goals[1].attemptsUsed=2;save.run.goals[2].failed=true;
  save.run.turnsUsed=5;save.run.resources.energy=61;
  assert(SZ.state.save(save),'save');
  const loaded=SZ.state.load();
  assert(loaded.run.goals.length===5,'goals');
  assert(loaded.run.goals[0].done===true,'done');
  assert(loaded.run.goals[1].attemptsUsed===2,'attempts');
  assert(loaded.run.goals[2].failed===true,'failed');
  assert(loaded.run.turnsUsed===5 && loaded.run.passNeeded===4 && loaded.run.resources.energy===61,'fields');
  out.push({test:'save/load',ok:true});
}
console.log(JSON.stringify({ok:true,out}));
