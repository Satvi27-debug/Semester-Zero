/* SEMESTER ZERO — Puzzle system integration with gameplay flow.
   Triggers puzzles after certain activities, handles resolution,
   applies outcomes, and integrates with resources, deadlines and achievements.
   Completely deterministic; no external AI dependencies. */
(function (root) {
  'use strict';
  const SZ = root.SZ = root.SZ || {};
  const C = SZ.config;

  /* ---- Puzzle trigger chance after activities ---- */
  function shouldTriggerPuzzle(activityId, run) {
    if (!run || run.finished) return false;
    const rng = SZ.rng.create(r.seed + activityId + r.slot);
    // Different triggers per activity type
    if (activityId === 'write_assignment') return rng.chance(0.25);
    if (activityId === 'project_work') return rng.chance(0.15);
    if (activityId === 'attend_lecture') return rng.chance(0.1);
    if (activityId === 'club_practice') return rng.chance(0.1);
    if (activityId === 'freeTime') return rng.chance(0.1);
    return false;
  }

  /* ---- Resolve a puzzle kind with an option ---- */
  function resolvePuzzle(kind, run, option) {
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
    const resolver = resolvers[kind];
    if (!resolver) return { ok: false, reason: 'unknown kind' };
    return resolver(run, option || null);
  }

  /* ---- Score a puzzle resolution ---- */
  function computePuzzleScore(puzzleDef, resolution) {
    const base = puzzleDef.scoring.base;
    let score = base;
    if (puzzleDef.scoring.timingBonus !== undefined && resolution.timingBonus) score += puzzleDef.scoring.timingBonus;
    if (puzzleDef.scoring.optimalBonus !== undefined && resolution.optimalBonus) score += puzzleDef.scoring.optimalBonus;
    if (puzzleDef.scoring.efficiencyBonus !== undefined && resolution.efficiencyBonus) score += puzzleDef.scoring.efficiencyBonus;
    if (puzzleDef.scoring.placementAdvantage !== undefined && resolution.placementAdvantage) score += puzzleDef.scoring.placementAdvantage;
    if (puzzleDef.scoring.wellbeingReturn !== undefined && resolution.wellbeingReturn) score += puzzleDef.scoring.wellbeingReturn;
    if (puzzleDef.scoring.perfectPrepBonus !== undefined && resolution.perfectPrepBonus) score += puzzleDef.scoring.perfectPrepBonus;
    if (puzzleDef.scoring.deferredPenalty !== undefined && resolution.deferredPenalty) score += puzzleDef.scoring.deferredPenalty;
    if (puzzleDef.scoring.drainPenalty !== undefined && resolution.drainPenalty) score += puzzleDef.scoring.drainPenalty;
    if (puzzleDef.scoring.overrecoveryPenalty !== undefined && resolution.overrecoveryPenalty) score += puzzleDef.scoring.overrecoveryPenalty;
    if (puzzleDef.scoring.overstudyPenalty !== undefined && resolution.overstudyPenalty) score += puzzleDef.scoring.overstudyPenalty;
    if (puzzleDef.scoring.focusEfficiency !== undefined && resolution.focusEfficiency) score += puzzleDef.scoring.focusEfficiency;
    return Math.max(0, score);
  }

  /* ---- Check achievement unlocks from puzzles ---- */
  function checkPuzzleAchievements(save, resolution, run, puzzle) {
    const newly = [];
    const p = save.progression;
    const kind = puzzle.kind;

    if (kind === 'energy_allocation' && resolution.focusRecovery >= 70 && resolution.wellbeing >= 70) {
      if (!p.achievements.includes('zen_master')) { p.achievements.push('zen_master'); newly.push({ id: 'zen_master', name: 'Zen Master', icon: '🧘' }); }
    }
    if (kind === 'deadline_prioritization' && resolution.bossesWeakened >= 3) {
      if (!p.achievements.includes('boss_slayer')) { p.achievements.push('boss_slayer'); newly.push({ id: 'boss_slayer', name: 'Deadline Slayer', icon: '⚔️' }); }
    }
    if (kind === 'study_rest_balance' && resolution.focusRecovery >= 10 && resolution.focusRecovery <= 20) {
      if (!p.achievements.includes('perfect_week')) { p.achievements.push('perfect_week'); newly.push({ id: 'perfect_week', name: 'Flawless Week', icon: '✨' }); }
    }
    if (kind === 'surprise_test_prep' && resolution.autoWin) {
      if (!p.achievements.includes('ace_quiz')) { p.achievements.push('ace_quiz'); newly.push({ id: 'ace_quiz', name: 'Ace Quiz', icon: '💯' }); }
    }

    if (newly.length) {
      const cosId = puzzle.id + '_unlock';
      if (!p.cosmetics.includes(cosId)) p.cosmetics.push(cosId);
    }
    return newly;
  }

  /* ---- Prioritize Assignment ---- */
  function resolvePrioritizeAssignment(run, primaryFirst) {
    const r = run;
    const primaryId = primaryFirst ? 'primary' : 'secondary';
    const secondaryId = primaryFirst ? 'secondary' : 'primary';
    const primary = r.schedule.tasks.find(t => t.kind === 'assignment' && t.id === primaryId);
    const secondary = r.schedule.tasks.find(t => t.kind === 'assignment' && t.id === secondaryId);
    if (!primary || !secondary) return { ok: false, reason: 'no assignments' };

    const res = Object.assign({}, r.resources);
    const cost = { energy: 12, focus: 14, wellbeing: 5 };
    const gain = { academic: 8, project: 3 };

    Object.keys(cost).forEach(k => { res[k] = C.clamp(res[k] - cost[k], 0, 100); });
    Object.keys(gain).forEach(k => { res[k] = C.clamp(res[k] + gain[k], 0, 100); });

    if (primary) primary.progress = Math.min(primary.workRequired, primary.progress + 1);
    if (secondary) { secondary.progress = Math.max(0, secondary.progress - 2); res.wellbeing = C.clamp(res.wellbeing - 3, 0, 100); }

    r.resources = res;
    r.stats.actions++;
    return {
      ok: true, primaryProgress: primary ? primary.progress : 0,
      secondaryProgress: secondary ? secondary.progress : 0,
      wellbeing: res.wellbeing, resourceChanges: cost, gainChanges: gain,
      integration: 'assignments|wellbeing|extensions'
    };
  }

  /* ---- Group Project Conflict ---- */
  function resolveGroupProjectConflict(run, approach) {
    const r = run;
    const res = Object.assign({}, r.resources);
    let projectProgress = 0; let wellbeingChange = 0; let energyChange = 0; let teamTension = false;

    if (approach === 'mediate') {
      projectProgress = 6; energyChange = -8; wellbeingChange = -3;
      const rng = SZ.rng.create(r.seed + 'med');
      if (rng.chance(0.4)) { teamTension = true; wellbeingChange -= 3; }
    } else if (approach === 'take_charge') {
      projectProgress = 10; energyChange = -16; wellbeingChange = -8;
    } else if (approach === 'stay_out') {
      projectProgress = -5; wellbeingChange = 3;
    } else {
      return { ok: false, reason: 'invalid approach' };
    }

    res.energy = C.clamp(res.energy + energyChange, 0, 100);
    res.focus = C.clamp(r.focus, 0, 100);
    res.wellbeing = C.clamp(res.wellbeing + wellbeingChange, 0, 100);

    const milestone = r.schedule.tasks.find(t => t.kind === 'milestone' && t.status === 'pending');
    if (milestone) { milestone.progress = Math.min(milestone.workRequired, milestone.progress + projectProgress); }

    r.resources = res;
    r.stats.actions++;
    return {
      ok: true, approach: approach, projectProgressAdded: projectProgress,
      wellbeingChange: wellbeingChange, energyChange: energyChange,
      teamTension: teamTension, integration: 'projects|wellbeing|events'
    };
  }

  /* ---- Energy Allocation ---- */
  function resolveEnergyAllocation(run, hours) {
    const r = run;
    const res = Object.assign({}, r.resources);
    let study = Math.max(1, Math.min(5, hours.study));
    let rest = Math.max(1, Math.min(5, hours.rest));
    let meals = Math.max(1, Math.min(5, hours.meals));
    let social = Math.max(1, Math.min(5, hours.social));
    const sum = study + rest + meals + social;
    if (sum !== 8) {
      const order = [{k: 'study', v: study}, {k: 'rest', v: rest}, {k: 'meals', v: meals}, {k: 'social', v: social}].sort((a,b) => b.v - a.v);
      let diff = sum - 8;
      for (const o of order) { if (diff <= 0) break; o.v--; diff++; }
      study = order[0].v; rest = order[1].v; meals = order[2].v; social = order[3].v;
    }

    let focusRecovery = rest * 4;
    let penalty = 0;
    // simplified: no consecutive check in single-player allocation
    if (study > 4) penalty = 5;

    focusRecovery = focusRecovery - penalty;
    if (focusRecovery < 0) focusRecovery = 0;
    if (focusRecovery > 100) focusRecovery = 100;

    let energyChange = study * -2 + meals * 2;
    let focusChange = rest * -1 + meals * 1 + social * -1;
    let wellbeingChange = rest * 1 + social * 2;

    res.energy = C.clamp(res.energy + energyChange, 0, 100);
    res.focus = C.clamp(res.focus + focusChange, 0, 100);
    res.wellbeing = C.clamp(res.wellbeing + wellbeingChange, 0, 100);

    let drainPenalty = 0;
    if (res.energy < 25) { drainPenalty += 3; res.wellbeing = C.clamp(res.wellbeing - 3, 0, 100); }
    if (res.focus < 25) { drainPenalty += 5; }

    r.resources = res;
    r.stats.actions++;
    return {
      ok: true, study: study, rest: rest, meals: meals, social: social,
      energyChange: energyChange, focusChange: focusChange, wellbeingChange: wellbeingChange,
      focusRecovery: focusRecovery, drainPenalty: drainPenalty,
      integration: 'resources|deadlineReadiness|achievements'
    };
  }

  /* ---- Deadline Prioritization ---- */
  function resolveDeadlinePrioritization(run, ranking) {
    const r = run;
    const res = Object.assign({}, r.resources);
    const bosses = r.schedule.tasks.filter(t => SZ.schedule.BOSS_KINDS.includes(t.kind) && t.status === 'pending');
    if (bosses.length < 3) return { ok: false, reason: 'need 3 pending bosses' };

    const validKinds = ['assignment','milestone','exam'];
    const isPermutation = ranking.length === 3 && ranking.every(k => validKinds.includes(k)) &&
      new Set(ranking).size === 3;

    if (!isPermutation) return { ok: false, reason: 'invalid ranking' };

    const validKinds2 = ['assignment','milestone','exam'];
    const optimal = [];
    if (r.resources.energy >= 70 && r.resources.focus >= 70) optimal = ['assignment','milestone','exam'];
    else if (r.resources.energy >= 50) optimal = ['milestone','assignment','exam'];
    else optimal = ['exam','milestone','assignment'];

    const correctOrder = JSON.stringify(ranking) === JSON.stringify(optimal);
    let weakeningTotal = 0; let bossesWeakened = 0;

    const weakeningMap = {
      'assignment first': { assignment: 30, milestone: 0, exam: 0 },
      'milestone first': { assignment: 10, milestone: 25, exam: 0 },
      'exam first': { assignment: 15, milestone: 0, exam: 20 }
    };

    const firstChoice = ranking[0];
    const wMap = weakeningMap['assignment first'] || weakeningMap['milestone first'] || weakeningMap['exam first'];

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
      ok: true, ranking: ranking, correctOrder: correctOrder,
      optimalOrder: optimal, weakeningTotal: weakeningTotal,
      bossesWeakened: bossesWeakened, integration: 'bosses|resources|deadlineCompletion|achievements'
    };
  }

  /* ---- Study-Rest Balance ---- */
  function resolveStudyRestBalance(run, schedule) {
    const r = run;
    const res = Object.assign({}, r.resources);

    let restSlots = 0; let restCount = 0; let studyCount = 0;
    let maxConsecutiveStudy = 0; let maxConsecutiveRest = 0;
    let consecutiveStudy = 0; let consecutiveRest = 0;

    schedule.forEach((s, i) => {
      if (s.slot === 'rest') { restSlots++; restCount++; consecutiveStudy = 0; }
      else { consecutiveStudy++; consecutiveRest = 0; studyCount++; }
      if (consecutiveStudy > maxConsecutiveStudy) maxConsecutiveStudy = consecutiveStudy;
      if (consecutiveRest > maxConsecutiveRest) maxConsecutiveRest = consecutiveRest;
    });

    // Check for 2+ consecutive rest (violation of "no 2+ consecutive rest")
    let twoConsecutiveRest = false;
    for (let i = 0; i < schedule.length - 1; i++) {
      if (schedule[i].slot === 'rest' && schedule[i+1].slot === 'rest') { twoConsecutiveRest = true; break; }
    }

    let focusRecovery = restSlots * 4;
    let penalty = 0;
    if (maxConsecutiveStudy >= 3 || twoConsecutiveRest) penalty = 5;
    focusRecovery = focusRecovery - penalty;
    if (focusRecovery < 0) focusRecovery = 0;
    if (focusRecovery > 100) focusRecovery = 100;

    let energyChange = 0; let focusChange = 0; let wellbeingChange = 0;
    schedule.forEach(s => {
      if (s.slot === 'study') { focusChange -= 2; energyChange -= 1; }
      else { focusChange += 1; energyChange += 3; wellbeingChange += 1; }
    });

    res.focus = C.clamp(res.focus + focusChange + focusRecovery, 0, 100);
    res.energy = C.clamp(res.energy + energyChange, 0, 100);
    res.wellbeing = C.clamp(res.wellbeing + wellbeingChange, 0, 100);

    if (res.focus > 100) { const excess = res.focus - 100; res.energy = C.clamp(res.energy - Math.ceil(excess * 0.5), 0, 100); res.focus = 100; }

    r.resources = res;
    r.stats.actions++;
    return {
      ok: true, schedule: schedule, restSlots: restSlots,
      focusRecovery: focusRecovery, penalty: penalty,
      integration: 'resources|deadlineReadiness|events|achievements'
    };
  }

  /* ---- Cafeteria Decision ---- */
  function resolveCafeteriaDecision(run, option, hasWellFedBuff) {
    const r = run;
    const res = Object.assign({}, r.resources);
    let energyChange = 0; let focusChange = 0; let wellbeingChange = 0; let eventFlag = null;

    if (option === 'snack') {
      energyChange = 12; focusChange = 2; wellbeingChange = -1;
      eventFlag = 'line_stress';
      if (hasWellFedBuff) { energyChange *= 2; focusChange *= 2; wellbeingChange = Math.max(wellbeingChange, -0.5); }
    } else if (option === 'flashcards') {
      energyChange = -6; focusChange = -5; wellbeingChange = 0;
      eventFlag = 'studying_eating';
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
      ok: true, option: option, energyChange: energyChange, focusChange: focusChange,
      wellbeingChange: wellbeingChange, eventFlag: eventFlag, hasWellFedBuff: hasWellFedBuff,
      integration: 'resources|events|achievements'
    };
  }

  /* ---- Placement Preparation ---- */
  function resolvePlacementPrep(run, option, hasPlacementMilestone) {
    const r = run;
    const res = Object.assign({}, r.resources);
    let energyChange = 0; let focusChange = 0; let wellbeingChange = 0; let projectProgress = 0; let flags = {};

    if (option === 'polish') {
      energyChange = -10; focusChange = -5; wellbeingChange = 0;
      projectProgress = 2; if (hasPlacementMilestone) projectProgress += 2;
      flags.resumePolished = true;
    } else if (option === 'info_session') {
      energyChange = -7; focusChange = 3; wellbeingChange = 3;
      flags.infoAttended = true;
    } else if (option === 'network') {
      energyChange = -4; focusChange = 0; wellbeingChange = 5;
      flags.networked = true;
    } else {
      return { ok: false, reason: 'invalid option' };
    }

    res.energy = C.clamp(res.energy + energyChange, 0, 100);
    res.focus = C.clamp(res.focus + focusChange, 0, 100);
    res.wellbeing = C.clamp(res.wellbeing + wellbeingChange, 0, 100);

    const milestone = r.schedule.tasks.find(t => t.kind === 'milestone' && t.status !== 'done');
    if (milestone) { milestone.progress = Math.min(milestone.workRequired, milestone.progress + projectProgress); }

    r.resources = res;
    r.stats.actions++;
    return {
      ok: true, option: option, projectProgressAdded: projectProgress,
      energyChange: energyChange, focusChange: focusChange,
      wellbeingChange: wellbeingChange, flags: flags,
      integration: 'projects|wellbeing|events|achievements'
    };
  }

  /* ---- Surprise Test Prep ---- */
  function resolveSurpriseTestPrep(run, studyHours) {
    const r = run;
    const res = Object.assign({}, r.resources);

    let totalStudy = 0; let dailyStudy = [];
    for (let h of studyHours) { h = Math.max(0, Math.min(3, h)); dailyStudy.push(h); totalStudy += h; }

    let focusDecay = 0;
    let totalEffectiveStudy = totalStudy;
    if (totalStudy > 8) { focusDecay = (totalStudy - 8) * 2; totalEffectiveStudy = 8; }

    let quizReadiness = Math.min(80, totalEffectiveStudy * 5);

    let hpModifier = 0; let autoWin = false;
    if (quizReadiness >= 80) { hpModifier = -10; autoWin = true; }
    else if (quizReadiness >= 60) { hpModifier = -5; }
    else if (quizReadiness < 40) { hpModifier = 30; }

    let energyChange = -totalStudy * 2;
    let focusChange = -totalStudy * 2 - focusDecay;
    let academicChange = totalEffectiveStudy * 2;

    res.energy = C.clamp(res.energy + energyChange, 0, 100);
    res.focus = C.clamp(res.focus + focusChange, 0, 100);
    res.academic = C.clamp(res.academic + academicChange, 0, 100);

    r.resources = res;
    r.stats.actions++;
    return {
      ok: true, studyHours: studyHours, dailyStudy: dailyStudy,
      totalStudy: totalStudy, focusDecay: focusDecay,
      quizReadiness: quizReadiness, hpModifier: hpModifier, autoWin: autoWin,
      integration: 'resources|bosses|deadlineCompletion|achievements'
    };
  }

  /* ---- Master resolver dispatch ---- */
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

  function masterResolve(kind, run, ...args) {
    const resolver = resolvers[kind];
    if (!resolver) return { ok: false, reason: 'unknown kind: ' + kind };
    return resolver(run, ...args);
  }

  /* ---- Integration with game flow ---- */
  function onPuzzleTrigger(activityId) {
    const r = run();
    if (!r || r.finished || r.puzzleContext) return;
    if (!shouldTriggerPuzzle(activityId, r)) return;

    const puzzleDef = SZ.puzzles.getPuzzleById(activityId); // this won't work - need to map by kind
    // Instead, create a puzzle context
    r.puzzleContext = { kind: activityId, startedAt: Date.now() };
    SZ.state.addLog(r, '🧩 PUZZLE TRIGGERED: ' + activityId, 'warn');
    // Show puzzle modal would be handled by UI
    SZ.ui.toast('Puzzle triggered: ' + activityId, 'warn');
    autosave();
  }

  /* ---- Public API ---- */
  SZ.puzzles_integration = {
    shouldTriggerPuzzle: shouldTriggerPuzzle,
    resolvePuzzle: resolvePuzzle,
    computePuzzleScore: computePuzzleScore,
    checkPuzzleAchievements: checkPuzzleAchievements,
    masterResolve: masterResolve,
    onPuzzleTrigger: onPuzzleTrigger,
    resolvers: resolvers
  };

})(window);