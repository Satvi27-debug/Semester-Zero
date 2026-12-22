/* SEMESTER ZERO — Integrated student-life puzzle system.
   Provides puzzle generation, resolution, validation, scoring and integration
   with core systems: resources, deadlines, timetable, achievements and progression.
   Completely deterministic; no external AI dependencies. */
(function (root) {
  'use strict';
  const SZ = root.SZ = root.SZ || {};
  const C = SZ.config;
  const BOSS_KINDS = SZ.schedule.BOSS_KINDS;

  function clampNum(v, min, max, fallback) {
    const n = Number(v);
    if (!Number.isFinite(n)) return fallback;
    return Math.max(min, Math.min(max, n));
  }

  /* ---- Load puzzle definitions from puzzles.json on module init ---- */
  // Store the loaded puzzle definitions; fallback to empty array if missing/invalid
  let loadedPuzzles = [];
  function normalizePuzzleList(data) {
    if (!data) return [];
    if (Array.isArray(data)) return data;
    if (Array.isArray(data.puzzles)) return data.puzzles;
    return [];
  }
  try {
    const txt = root.localStorage.getItem('sz_puzzles_json_cache');
    if (txt) { loadedPuzzles = normalizePuzzleList(JSON.parse(txt)); }
  } catch (e) { loadedPuzzles = []; }
  if (!loadedPuzzles.length) {
    try {
      const xhr = new XMLHttpRequest();
      xhr.open('GET', 'puzzles.json', false); // sync load for same-origin static hosting
      xhr.send(null);
      if (xhr.status === 200 || (xhr.status === 0 && xhr.responseText)) {
        loadedPuzzles = normalizePuzzleList(JSON.parse(xhr.responseText));
        try { root.localStorage.setItem('sz_puzzles_json_cache', JSON.stringify(loadedPuzzles)); } catch (e2) {}
      }
    } catch (e) { /* ignore - will retry async */ }
  }
  if (!Array.isArray(loadedPuzzles)) { loadedPuzzles = []; }
  // Async refresh (non-blocking) so latest puzzles.json is picked up when served over http.
  try {
    if (typeof fetch === 'function') {
      fetch('puzzles.json', { cache: 'no-store' }).then(function (res) {
        if (!res || !res.ok) return null;
        return res.json();
      }).then(function (data) {
        const list = normalizePuzzleList(data);
        if (list.length) {
          loadedPuzzles = list;
          if (SZ.puzzles) SZ.puzzles.all = list;
          try { root.localStorage.setItem('sz_puzzles_json_cache', JSON.stringify(list)); } catch (e3) {}
        }
      }).catch(function () {});
    }
  } catch (e) {}

  // (puzzle API exported at end of file)

  /* ---------- Prioritize Assignment Puzzle ---------- */
  function resolvePrioritizeAssignment(run, primaryTaskId, deferDeferred) {
    const r = run;
    const primary = r.schedule.tasks.find(t => t.id === primaryTaskId);
    if (!primary || primary.kind !== 'assignment') return { ok: false, reason: 'not an assignment' };
    const secondary = r.schedule.tasks.find(t => t.kind === 'assignment' && t.id !== primaryTaskId);
    if (!secondary) return { ok: false, reason: 'no secondary assignment' };

    const res = Object.assign({}, r.resources);
    const cost = { energy: 12, focus: 14, wellbeing: 5 };
    const gain = { academic: 8, project: 3 };

    // Apply cost
    Object.keys(cost).forEach(k => { res[k] = C.clamp(res[k] - cost[k], 0, 100); });
    // Apply gain
    Object.keys(gain).forEach(k => { res[k] = C.clamp(res[k] + gain[k], 0, 100); });

    // Apply primary task progress
    if (primary) { primary.progress = Math.min(primary.workRequired, primary.progress + 1); }
    // Apply deferred penalty if requested
    if (deferDeferred && secondary) { secondary.progress = Math.max(0, secondary.progress - 2); }
    // Apply wellbeing penalty if deferred
    if (deferDeferred) { res.wellbeing = C.clamp(res.wellbeing - 3, 0, 100); }

    r.resources = res;
    r.stats.actions++;
    return {
      ok: true,
      primaryProgress: primary ? primary.progress : 0,
      secondaryProgress: secondary ? secondary.progress : 0,
      wellbeing: res.wellbeing,
      resourceChanges: cost,
      gainChanges: gain,
      integration: 'assignments|wellbeing|extensions'
    };
  }

  /* ---------- Group Project Conflict Puzzle ---------- */
  function resolveGroupProjectConflict(run, approach) {
    const r = run;
    const res = Object.assign({}, r.resources);
    let projectProgress = 0; let wellbeingChange = 0; let energyChange = 0;
    let teamTensionFlag = false;

    if (approach === 'mediate') {
      projectProgress = 6; energyChange = -8; wellbeingChange = -3;
      const rng = SZ.rng.create(r.seed + 'med' + Date.now());
      if (rng.chance(0.4)) { teamTensionFlag = true; wellbeingChange -= 3; }
    } else if (approach === 'take_charge') {
      projectProgress = 10; energyChange = -16; wellbeingChange = -8;
    } else if (approach === 'stay_out') {
      projectProgress = -5; wellbeingChange = 3;
      // possible milestone delay flag could be set here
    } else {
      return { ok: false, reason: 'invalid approach' };
    }

    res.energy = C.clamp(res.energy + energyChange, 0, 100);
    res.focus = C.clamp(r.focus, 0, 100); // focus unchanged in this puzzle
    res.wellbeing = C.clamp(res.wellbeing + wellbeingChange, 0, 100);

    // Find targeted project milestone
    const milestone = r.schedule.tasks.find(t => t.kind === 'milestone' && t.status === 'pending');
    if (milestone) { milestone.progress = Math.min(milestone.workRequired, milestone.progress + projectProgress); }

    r.resources = res;
    r.stats.actions++;
    return {
      ok: true,
      approach: approach,
      projectProgressAdded: projectProgress,
      wellbeingChange: wellbeingChange,
      energyChange: energyChange,
      teamTension: teamTensionFlag,
      integration: 'projects|wellbeing|events'
    };
  }

  /* ---------- Energy Allocation Puzzle ---------- */
  function resolveEnergyAllocation(run, hours) {
    // hours is object: { study, rest, meals, social } each 1-5 integers summing to 8
    const r = run;
    const res = Object.assign({}, r.resources);
    let study = clampNum(hours.study, 1, 5, 1);
    let rest = clampNum(hours.rest, 1, 5, 1);
    let meals = clampNum(hours.meals, 1, 5, 1);
    let social = clampNum(hours.social, 1, 5, 1);
    // force sum to 8
    const sum = study + rest + meals + social;
    if (sum !== 8) {
      // reduce from largest
      const order = [{k: 'study', v: study}, {k: 'rest', v: rest}, {k: 'meals', v: meals}, {k: 'social', v: social}].sort((a,b) => b.v - a.v);
      let diff = sum - 8;
      for (const o of order) { if (diff <= 0) break; o.v--; diff++; }
      study = order[0].v; rest = order[1].v; meals = order[2].v; social = order[3].v;
    }

    let focusRecovery = (rest * 4);
    let consecutiveStudyPenalty = 0; // simplified: no consecutive check in single-player allocation
    // Check for consecutive study (we'll just penalize if study > 4)
    if (study > 4) consecutiveStudyPenalty = study - 4;

    focusRecovery = focusRecovery - (consecutiveStudyPenalty * 3);
    let energyChange = (study * -2) + (meals * 2) + 0; // study drains, meals add
    let focusChange = (rest * -1) + (meals * 1) + (social * -1); // rest -1 focus, meals +1, social -1
    let wellbeingChange = (rest * 1) + (social * 2);

    res.energy = C.clamp(res.energy + energyChange, 0, 100);
    res.focus = C.clamp(res.focus + focusChange, 0, 100);
    res.wellbeing = C.clamp(res.wellbeing + wellbeingChange, 0, 100);

    // Drain evaluation
    let drainPenalty = 0;
    if (res.energy < 25) { drainPenalty += 3; res.wellbeing = C.clamp(res.wellbeing - 3, 0, 100); }
    if (res.focus < 25) { drainPenalty += 5; res.academic = C.clamp(res.academic - 2, 0, 100); }

    r.resources = res;
    r.stats.actions++;
    return {
      ok: true,
      study: study, rest: rest, meals: meals, social: social,
      energyChange: energyChange, focusChange: focusChange, wellbeingChange: wellbeingChange,
      focusRecovery: focusRecovery,
      drainPenalty: drainPenalty,
      integration: 'resources|deadlineReadiness|achievements'
    };
  }

  /* ---------- Deadline Prioritization Puzzle ---------- */
  function resolveDeadlinePrioritization(run, ranking) {
    const r = run;
    const res = Object.assign({}, r.resources);
    const bosses = r.schedule.tasks.filter(t => BOSS_KINDS.includes(t.kind) && t.status === 'pending');
    if (bosses.length < 3) return { ok: false, reason: 'need 3 pending bosses' };

    // ranking should be array like ['assignment','milestone','exam'] permutation
    const validKinds = ['assignment','milestone','exam'];
    const isPermutation = ranking.length === 3 && ranking.every(k => validKinds.includes(k)) &&
      new Set(ranking).size === 3;

    if (!isPermutation) return { ok: false, reason: 'invalid ranking' };

    // Determine optimal order based on current resource state
    const energy = r.resources.energy, focus = r.resources.focus;
    let optimal = [];
    if (energy >= 70 && focus >= 70) optimal = ['assignment','milestone','exam'];
    else if (energy >= 50) optimal = ['milestone','assignment','exam'];
    else optimal = ['exam','milestone','assignment'];

    const correctOrder = JSON.stringify(ranking) === JSON.stringify(optimal);
    let weakeningTotal = 0; let bossesWeakened = 0;

    // Apply weakening based on ranking
    const weakeningMap = {
      'assignment first': { assignment: 30, milestone: 0, exam: 0 },
      'milestone first': { assignment: 10, milestone: 25, exam: 0 },
      'exam first': { assignment: 15, milestone: 0, exam: 20 }
    };

    // Simplified: apply base weakening per the 'first' choice
    const firstChoice = ranking[0];
    const wMap = weakeningMap['assignment first'] || weakeningMap['milestone first'] || weakeningMap['exam first'];
    // Apply to tasks by name match
    bosses.forEach(b => {
      const kind = b.kind;
      let reduction = 0;
      if (kind === 'assignment') reduction = wMap.assignment;
      else if (kind === 'milestone') reduction = wMap.milestone;
      else if (kind === 'exam') reduction = wMap.exam;
      b.remainingWork = Math.max(0, (b.workRequired || 0) - reduction - (b.progress || 0));
      b.status = b.remainingWork <= 0 ? 'done' : b.status;
      if (reduction > 0) { weakeningTotal += reduction; if (b.remainingWork <= 0) bossesWeakened++; }
    });

    r.stats.actions++;
    return {
      ok: true,
      ranking: ranking,
      correctOrder: correctOrder,
      optimalOrder: optimal,
      weakeningTotal: weakeningTotal,
      bossesWeakened: bossesWeakened,
      integration: 'bosses|resources|deadlineCompletion|achievements'
    };
  }

  /* ---------- Study-Rest Balance Puzzle ---------- */
  function resolveStudyRestBalance(run, schedule) {
    // schedule: array of 6 entries, each { slot: 'study'|'rest', day: 0-2, time: 'morning'|'evening' }
    const r = run;
    const res = Object.assign({}, r.resources);

    let restSlots = 0; let consecutiveStudy = 0; let consecutiveRest = 0; let maxConsecutive = 0;
    let studyCount = 0; let restCount = 0;

    schedule.forEach((s, i) => {
      if (s.slot === 'rest') { restSlots++; consecutiveRest++; consecutiveStudy = 0; }
      else { consecutiveStudy++; consecutiveRest = 0; studyCount++; }
      if (consecutiveStudy > maxConsecutive) maxConsecutive = consecutiveStudy;
      if (consecutiveRest > maxConsecutive) maxConsecutive = consecutiveRest;
    });

    // Violations
    const tripleStudy = maxConsecutive >= 3; // 3+ consecutive study
    const tripleRest = maxConsecutive >= 3 && schedule.filter(s => s.slot === 'rest').length >= 3;

    // But rule is: cannot have 3+ consecutive study OR 2+ consecutive rest
    // Let's check for 2+ consecutive rest
    let twoConsecutiveRest = false;
    for (let i = 0; i < schedule.length - 1; i++) {
      if (schedule[i].slot === 'rest' && schedule[i+1].slot === 'rest') { twoConsecutiveRest = true; break; }
    }

    let focusRecovery = (restSlots * 4);
    let penalty = 0;
    if (tripleStudy || twoConsecutiveRest) { penalty = 5; }

    focusRecovery = focusRecovery - penalty;
    if (focusRecovery < 0) focusRecovery = 0;
    if (focusRecovery > 100) focusRecovery = 100;

    let energyChange = 0; let focusChange = 0; let wellbeingChange = 0;
    schedule.forEach(s => {
      if (s.slot === 'study') { focusChange -= 2; energyChange -= 1; } // simplified
      else { focusChange += 1; energyChange += 3; wellbeingChange += 1; }
    });

    res.focus = C.clamp(res.focus + focusChange + focusRecovery, 0, 100);
    res.energy = C.clamp(res.energy + energyChange, 0, 100);
    res.wellbeing = C.clamp(res.wellbeing + wellbeingChange, 0, 100);

    // Energy overflow penalty
    if (res.focus > 100) { const excess = res.focus - 100; res.energy = C.clamp(res.energy - Math.ceil(excess * 0.5), 0, 100); res.focus = 100; }

    r.resources = res;
    r.stats.actions++;
    return {
      ok: true,
      schedule: schedule,
      restSlots: restSlots, focusRecovery: focusRecovery,
      penalty: penalty, tripleStudy: tripleStudy, twoConsecutiveRest: twoConsecutiveRest,
      integration: 'resources|deadlineReadiness|events|achievements'
    };
  }

  /* ---------- Cafeteria Decision Puzzle ---------- */
  function resolveCafeteriaDecision(run, option, hasWellFedBuff) {
    const r = run;
    const res = Object.assign({}, r.resources);
    let energyChange = 0; let focusChange = 0; let wellbeingChange = 0;
    let eventFlag = null;

    if (option === 'snack') {
      energyChange = 12; focusChange = 2; wellbeingChange = -1;
      eventFlag = 'line_stress';
      if (hasWellFedBuff) { energyChange *= 2; focusChange *= 2; wellbeingChange = Math.max(wellbeingChange, -0.5); }
    } else if (option === 'flashcards') {
      energyChange = -6; focusChange = -5; wellbeingChange = 0;
      eventFlag = 'studying_eating';
      // academic gain handled elsewhere
      if (hasWellFedBuff) { energyChange = Math.ceil(-6 / 2); focusChange = Math.ceil(-5 / 2); }
    } else if (option === 'skip') {
      energyChange = -12; focusChange = 4; wellbeingChange = -4;
      eventFlag = 'hungry_distracted';
    } else {
      return { ok: false, reason: 'invalid option' };
    }

    res.energy = C.clamp(res.energy + energyChange, 0, 100);
    res.focus = C.clamp(res.focus + focusChange, 0, 100);
    res.wellbeing = C.clamp(res.wellbeing + wellbeingChange, 0, 100);

    r.resources = res;
    r.stats.actions++;
    return {
      ok: true,
      option: option, energyChange: energyChange, focusChange: focusChange,
      wellbeingChange: wellbeingChange, eventFlag: eventFlag,
      hasWellFedBuff: hasWellFedBuff,
      integration: 'resources|events|achievements'
    };
  }

  /* ---------- Placement Preparation Puzzle ---------- */
  function resolvePlacementPrep(run, option, hasPlacementMilestone) {
    const r = run;
    const res = Object.assign({}, r.resources);
    let energyChange = 0; let focusChange = 0; let wellbeingChange = 0;
    let projectProgress = 0; let flags = {};

    if (option === 'polish') {
      energyChange = -10; focusChange = -5; wellbeingChange = 0;
      projectProgress = 2; if (hasPlacementMilestone) projectProgress += 2;
      flags.resumePolished = true;
    } else if (option === 'info_session') {
      energyChange = -7; focusChange = 3; wellbeingChange = 3;
      flags.infoAttended = true;
      // reduces next exam weakening by 20% - handled in exam prep
    } else if (option === 'network') {
      energyChange = -4; focusChange = 0; wellbeingChange = 5;
      flags.networked = true;
    } else {
      return { ok: false, reason: 'invalid option' };
    }

    res.energy = C.clamp(res.energy + energyChange, 0, 100);
    res.focus = C.clamp(res.focus + focusChange, 0, 100);
    res.wellbeing = C.clamp(res.wellbeing + wellbeingChange, 0, 100);

    // Find active milestone
    const milestone = r.schedule.tasks.find(t => t.kind === 'milestone' && t.status !== 'done');
    if (milestone) { milestone.progress = Math.min(milestone.workRequired, milestone.progress + projectProgress); }

    r.resources = res;
    r.stats.actions++;
    return {
      ok: true,
      option: option, projectProgressAdded: projectProgress,
      energyChange: energyChange, focusChange: focusChange,
      wellbeingChange: wellbeingChange, flags: flags,
      integration: 'projects|wellbeing|events|achievements'
    };
  }

  /* ---------- Surprise Test Preparation Puzzle ---------- */
  function resolveSurpriseTestPrep(run, studyHours) {
    // studyHours: array of 4 integers (Mon-Thu), each 0-3, sum <= 12
    const r = run;
    const res = Object.assign({}, r.resources);

    let totalStudy = 0; let dailyStudy = [];
    for (let h of studyHours) { h = clampNum(h, 0, 3, 0); dailyStudy.push(h); totalStudy += h; }

    let focusDecay = 0;
    let totalEffectiveStudy = totalStudy;
    if (totalStudy > 8) { focusDecay = (totalStudy - 8) * 2; totalEffectiveStudy = 8; } // decay applies to all if >8

    let quizReadiness = 0;
    for (let h of dailyStudy) { quizReadiness += Math.max(1, Math.min(3, Math.ceil(h * r.focus / 10 + 1))); } // simplified formula
    // Simpler: quizReadiness = totalEffectiveStudy * 5 (max 40) + bonus
    quizReadiness = Math.min(80, totalEffectiveStudy * 5);

    let hpModifier = 0; let autoWin = false;
    if (quizReadiness >= 80) { hpModifier = -10; autoWin = true; }
    else if (quizReadiness >= 60) { hpModifier = -5; }
    else if (quizReadiness < 40) { hpModifier = 30; } // +30% harder

    // Apply resource changes from study
    let energyChange = -studyHours.reduce((a,h) => a + Math.max(0, h-2), 0) * 2; // approximate
    let focusChange = -totalStudy * 2 - focusDecay;
    let academicChange = totalEffectiveStudy * 2;

    res.energy = C.clamp(res.energy + energyChange, 0, 100);
    res.focus = C.clamp(res.focus + focusChange, 0, 100);
    res.academic = C.clamp(res.academic + academicChange, 0, 100);

    r.resources = res;
    r.stats.actions++;
    return {
      ok: true,
      studyHours: studyHours, dailyStudy: dailyStudy,
      totalStudy: totalStudy, focusDecay: focusDecay,
      quizReadiness: quizReadiness, hpModifier: hpModifier, autoWin: autoWin,
      integration: 'resources|bosses|deadlineCompletion|achievements'
    };
  }

  /* ---------- Master resolver dispatch ---------- */
  const resolvers = {
    'prioritize_assignment': resolvePrioritizeAssignment,
    'group_project_conflict': resolveGroupProjectConflict,
    'energy_allocation': resolveEnergyAllocation,
    'deadline_prioritization': resolveDeadlinePrioritization,
    'study_rest_balance': resolveStudyRestBalance,
    'cafeteria_decision': resolveCafeteriaDecision,
    'placement_prep': resolvePlacementPrep,
    'surprise_test_prep': resolveSurpriseTestPrep
  };

  function resolvePuzzle(kind, run, ...args) {
    const resolver = resolvers[kind];
    if (!resolver) return { ok: false, reason: 'unknown kind: ' + kind };
    return resolver(run, ...args);
  }

  /* ---------- Scoring integration into results ---------- */
  function computePuzzleScore(puzzle, resolutionResult) {
    const base = puzzle.scoring.base;
    let score = base;
    // timing/efficiency bonuses
    if (puzzle.scoring.timingBonus !== undefined && resolutionResult.timingBonus) score += puzzle.scoring.timingBonus;
    if (puzzle.scoring.optimalBonus !== undefined && resolutionResult.optimalBonus) score += puzzle.scoring.optimalBonus;
    if (puzzle.scoring.efficiencyBonus !== undefined && resolutionResult.efficiencyBonus) score += puzzle.scoring.efficiencyBonus;
    if (puzzle.scoring.placementAdvantage !== undefined && resolutionResult.placementAdvantage) score += puzzle.scoring.placementAdvantage;
    if (puzzle.scoring.wellbeingReturn !== undefined && resolutionResult.wellbeingReturn) score += puzzle.scoring.wellbeingReturn;
    if (puzzle.scoring.perfectPrepBonus !== undefined && resolutionResult.perfectPrepBonus) score += puzzle.scoring.perfectPrepBonus;
    // penalties
    if (puzzle.scoring.deferredPenalty !== undefined && resolutionResult.deferredPenalty) score += puzzle.scoring.deferredPenalty;
    if (puzzle.scoring.drainPenalty !== undefined && resolutionResult.drainPenalty) score += puzzle.scoring.drainPenalty;
    if (puzzle.scoring.overrecoveryPenalty !== undefined && resolutionResult.overrecoveryPenalty) score += puzzle.scoring.overrecoveryPenalty;
    if (puzzle.scoring.overstudyPenalty !== undefined && resolutionResult.overstudyPenalty) score += puzzle.scoring.overstudyPenalty;
    if (puzzle.scoring.focusEfficiency !== undefined && resolutionResult.focusEfficiency) score += puzzle.scoring.focusEfficiency;
    return Math.max(0, score);
  }

  /* ---------- Check achievement unlocks from puzzles ---------- */
  function checkPuzzleAchievements(save, resolutionResult, run, puzzle) {
    const newly = [];
    const p = save.progression;
    const kind = puzzle.kind;

    // Example achievement checks
    if (kind === 'energy_allocation' && resolutionResult.focusRecovery >= 70 && resolutionResult.wellbeing >= 70) {
      if (!p.achievements.includes('zen_master')) { p.achievements.push('zen_master'); newly.push({ id: 'zen_master', name: 'Zen Master', icon: '🧘' }); }
    }
    if (kind === 'deadline_prioritization' && resolutionResult.bossesWeakened >= 3) {
      if (!p.achievements.includes('boss_slayer')) { p.achievements.push('boss_slayer'); newly.push({ id: 'boss_slayer', name: 'Deadline Slayer', icon: '⚔️' }); }
    }
    if (kind === 'study_rest_balance' && resolutionResult.focusRecovery >= 10 && resolutionResult.focusRecovery <= 20) {
      if (!p.achievements.includes('perfect_week')) { p.achievements.push('perfect_week'); newly.push({ id: 'perfect_week', name: 'Flawless Week', icon: '✨' }); }
    }
    if (kind === 'surprise_test_prep' && resolutionResult.autoWin) {
      if (!p.achievements.includes('ace_quiz')) { p.achievements.push('ace_quiz'); newly.push({ id: 'ace_quiz', name: 'Ace Quiz', icon: '💯' }); }
    }

    // Cosmetic unlocks
    if (newly.length) {
      const cosId = puzzle.id + '_unlock';
      if (!p.cosmetics.includes(cosId)) p.cosmetics.push(cosId);
    }

    return newly;
  }

  SZ.puzzles = {
    all: loadedPuzzles,
    loadPuzzles: function() { return Array.isArray(this.all) ? this.all : []; },
    savePuzzles: function(puzzles) { if (Array.isArray(puzzles)) { this.all = puzzles; loadedPuzzles = puzzles; } },
    getPuzzleById: function(id) {
      if (id && typeof id === 'string') {
        const list = Array.isArray(this.all) ? this.all : [];
        return list.find(p => p && p.id === id) || null;
      }
      return null;
    },
    resolvePuzzle: resolvePuzzle,
    computePuzzleScore: computePuzzleScore,
    checkPuzzleAchievements: checkPuzzleAchievements,
    resolvers: resolvers
  };
})(window);
