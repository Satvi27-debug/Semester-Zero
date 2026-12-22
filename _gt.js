
const fs=require('fs'), vm=require('vm');
const files=['js/config.js','js/levels.js','js/rng.js','js/schedule.js','js/events.js','js/activities.js','js/puzzles.js','js/boss.js','js/state.js','js/audio.js','js/renderer.js','js/ui.js','js/game.js'];
function el(id){
  const o={id, innerHTML:'', textContent:'', value:'', className:'', dataset:{}, disabled:false,
    style:{}, classList:{add(){},remove(){},contains(){return id==='screen-campus';},toggle(){}},
    querySelector(){return el('q');}, querySelectorAll(){return [];},
    addEventListener(){}, appendChild(){}, remove(){}, setAttribute(){}, getContext(){return {fillRect(){},fillText(){},imageSmoothingEnabled:false};}};
  return o;
}
const elements={};
const document={
  readyState:'complete',
  getElementById(id){ if(!elements[id]) elements[id]=el(id); return elements[id]; },
  querySelector(){return el('q');},
  querySelectorAll(){return [];},
  createElement(){return el('c');},
  addEventListener(){}
};
const sandbox={console, setTimeout, clearTimeout, setInterval, clearInterval, performance:{now:()=>Date.now()}, requestAnimationFrame:()=>0, cancelAnimationFrame:()=>{}};
sandbox.window=sandbox; sandbox.self=sandbox; sandbox.globalThis=sandbox; sandbox.addEventListener=()=>{}; sandbox.document=document;
sandbox.localStorage=(()=>{let s={}; return {getItem:k=>Object.prototype.hasOwnProperty.call(s,k)?s[k]:null,setItem:(k,v)=>{s[k]=String(v);},removeItem:k=>{delete s[k];},clear:()=>{s={};}};})();
vm.createContext(sandbox);
let lastPuzzle=null, lastResults=null;
for(const f of files){
  vm.runInContext(fs.readFileSync(f,'utf8'),sandbox,{filename:f});
}
const SZ=sandbox.SZ;
// override UI functions for test capture (after game.js init already ran)
SZ.ui.showPuzzle = (p,g,r,cb) => { lastPuzzle={p,g,r,cb}; };
SZ.ui.closeModal = () => {};
SZ.ui.toast = () => {};
SZ.ui.showResults = (res,r,save,newly,next) => { lastResults={res,r,save,newly,next}; };
SZ.state.addLog = () => {};
function solve(p){
  if(p.kind==='math_quiz') return {answers:p.questions.map(q=>q.answer)};
  if(p.kind==='order') return {order:p.answer.slice()};
  if(p.kind==='choice') return {choice:p.answer};
  return {};
}
function assert(c,m){ if(!c) throw new Error(m); }
const out=[];

// Start Level 1
SZ.game.goConfig(1);
let save=SZ.game.getSave();
assert(save.run.levelId===1 && save.run.goals.length===5,'L1 started');
assert(save.run.passNeeded===3,'L1 passNeeded 3');
// Do unrelated activity: should NOT complete any goal
SZ.game.performActivity('snack_chat', null, 'hostel');
assert(save.run.goals.every(g=>!g.done),'unrelated action did not complete goal');
assert(save.run.turnsUsed===1,'unrelated consumed turn');
// Complete 3 goals via puzzles
for(const g of save.run.goals.slice(0,3)){
  SZ.game.performActivity(g.activityId, null, g.location);
  assert(lastPuzzle && lastPuzzle.g.id===g.id,'puzzle opened for '+g.id);
  assert(!g.done,'goal not done before puzzle');
  lastPuzzle.cb(solve(lastPuzzle.p));
}
assert(save.run.finished===true,'L1 finished after 3/5');
assert(lastResults && lastResults.res.passed===true,'L1 passed');
assert(save.progression.unlockedLevels.includes(2),'L2 unlocked');
assert(!save.progression.unlockedLevels.includes(3),'L3 not unlocked');
out.push({test:'L1 via timed puzzles',passed:true,turns:save.run.turnsUsed,unlocked:save.progression.unlockedLevels.slice()});

// Start Level 2 -> 4/5 needed
SZ.game.goConfig(2);
save=SZ.game.getSave();
assert(save.run.passNeeded===4,'L2 passNeeded 4');
for(const g of save.run.goals.slice(0,4)){
  SZ.game.performActivity(g.activityId, null, g.location);
  lastPuzzle.cb(solve(lastPuzzle.p));
}
assert(lastResults.res.passed===true,'L2 passed');
assert(save.progression.unlockedLevels.includes(3),'L3 unlocked');
out.push({test:'L2 via timed puzzles',passed:true,turns:save.run.turnsUsed});

// Start Level 3 -> fail via 3 failed attempts on one goal, then verify impossible defeat
SZ.game.goConfig(3);
save=SZ.game.getSave();
const g0=save.run.goals[0];
for(let i=0;i<3;i++){
  SZ.game.performActivity(g0.activityId, null, g0.location);
  lastPuzzle.cb({ timedOut:true });
}
assert(g0.failed===true,'goal failed after 3 timed-out attempts');
assert(g0.attemptsUsed===3,'3 attempts used');
assert(save.run.finished===true,'defeat after impossible pass');
assert(lastResults.res.passed===false,'L3 failed');
assert(!save.progression.unlockedLevels.includes(4),'L4 not unlocked');
out.push({test:'3-attempt limit & impossible defeat',passed:false,attempts:g0.attemptsUsed});

// Restart fresh run of L3
SZ.game.menuAction('restart');
save=SZ.game.getSave();
assert(save.run.goals.every(g=>!g.done && !g.failed && g.attemptsUsed===0),'fresh goals');
assert(save.run.turnsUsed===0,'fresh turns');
out.push({test:'restart fresh run',ok:true});

// Save/load preservation across refresh: complete 1 goal + 1 break, reload state
SZ.game.performActivity(save.run.goals[0].activityId, null, save.run.goals[0].location);
lastPuzzle.cb(solve(lastPuzzle.p));
SZ.game.freeTime();
sandbox.localStorage.setItem(sandbox.SZ.config.SAVE_KEY, JSON.stringify(SZ.game.getSave()));
const loaded=SZ.state.load();
assert(loaded.run.goals[0].done===true,'loaded goal done');
assert(loaded.run.turnsUsed===2,'loaded turns');
assert(loaded.run.levelId===3,'loaded level');
out.push({test:'refresh/save-load',ok:true,turns:loaded.run.turnsUsed});

console.log(JSON.stringify({ok:true,out}));
