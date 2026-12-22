/* SEMESTER ZERO — Puzzle system integration with gameplay flow.
   Triggers puzzles after certain activities, handles resolution,
   applies outcomes, and integrates with resources, deadlines and achievements.
   Completely deterministic; no external AI dependencies. */
(function (root) {
  'use strict';
  const SZ = root.SZ = root.SZ || {};
  const C = SZ.config;

  /* ---- Mapping of activity IDs to puzzle kinds ---
     Maps actual game activity IDs to puzzle kind strings.
     Only valid puzzle kinds are accepted. This is the ONE authoritative mapping. */
  const PUZZLE_KIND_MAP = {
    'write_assignment': 'prioritize_assignment',
    'project_work': 'prioritize_assignment',
    'club_practice': 'group_project_conflict',
    'attend_lecture': 'study_rest_balance'
  };

  /* ---- Puzzle trigger chance after activities ---- */
  function shouldTriggerPuzzle(activityId, run) {
    if (!run || run.finished) return false;
    const rng = SZ.rng.create(run.seed + activityId + run.slot);
    const puzzleKind = PUZZLE_KIND_MAP[activityId];
    if (!puzzleKind) return false;
    // Different triggers per puzzle kind
    if (puzzleKind === 'prioritize_assignment') return rng.chance(0.25);
    if (puzzleKind === 'group_project_conflict') return rng.chance(0.15);
    if (puzzleKind === 'study_rest_balance') return rng.chance(0.1);
    return false;
  }

  /* ---- Resolve a puzzle kind with an option ---- */
  /* NOTE: This uses the game-adapted resolver implementations in this module,
     since the parameter signatures (e.g. primaryFirst boolean vs primaryTaskId string)
     differ from the generic puzzles.js resolvers. The resolver functions below
     are the authoritative implementation for this game's puzzle flow. */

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

    if (res.focus > 100) { const excess = res.focus - 100; res.energy = C.clamp(res.energy - Math.ceil(excess * 0.5), 0, 100); res.focus = 100; }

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

  function resolveDeadlinePrioritization(run, ranking) {
    const r = run;
    const res = Object.assign({}, r.resources);
    const bosses = r.schedule.tasks.filter(t => SZ.schedule.BOSS_KINDS.includes(t.kind) && t.status === 'pending');
    if (bosses.length < 3) return { ok: false, reason: 'need 3 pending bosses' };

    const validKinds = ['assignment','milestone','exam'];
    const isPermutation = ranking.length === 3 && ranking.every(k => validKinds.includes(k)) &&
      new Set(ranking).size === 3;

    if (!isPermutation) return { ok: false, reason: 'invalid ranking' };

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
  /* Uses the game-adapted resolver implementations above. */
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

    const puzzleKind = PUZZLE_KIND_MAP[activityId];
    if (!puzzleKind) { SZ.ui.toast('No puzzle for this activity.', 'warn'); return; }

    // Check probability exactly once here
    if (!shouldTriggerPuzzle(activityId, r)) return;

    // Create puzzle context
    r.puzzleContext = { kind: puzzleKind, startedAt: Date.now() };

    // Load the puzzle definition from puzzles.json
    const puzzleDef = SZ.puzzles.getPuzzleById(puzzleKind);
    if (!puzzleDef) { SZ.ui.toast('Puzzle definition not found.', 'warn'); r.puzzleContext = null; return; }

    SZ.state.addLog(r, '🧩 PUZZLE TRIGGERED: ' + puzzleDef.title, 'warn');

    /* Show puzzle modal with options based on kind */
    let html = '<div class="modal-head"><h2>🧩 PUZZLE: ' + puzzleDef.title + '</h2>' +
      '<div style="font-size:10px;color:var(--muted)">' + puzzleDef.description + '</div></div>' +
      '<p class="modal-desc">Resources at start: Energy ' + r.resources.energy + ', Focus ' + r.resources.focus +
      ', Wellbeing ' + r.resources.wellbeing + '</p>' +
      '<div class="act-list">';

    /* Generate puzzle-specific options */
    if (puzzleKind === 'prioritize_assignment') {
      html += '<button class="act-btn" data-puzzle-opt="primary_first" type="button">Complete primary assignment first, defer secondary</button>' +
        '<button class="act-btn" data-puzzle-opt="secondary_first" type="button">Complete secondary assignment first, defer primary</button>';
    } else if (puzzleKind === 'group_project_conflict') {
      html += '<button class="act-btn" data-puzzle-opt="mediate" type="button">Mediate the conflict</button>' +
        '<button class="act-btn" data-puzzle-opt="take_charge" type="button">Take charge and do the work</button>' +
        '<button class="act-btn" data-puzzle-opt="stay_out" type="button">Stay out of it</button>';
    } else if (puzzleKind === 'study_rest_balance') {
      html += '<button class="act-btn" data-puzzle-opt="day1_study_day2_rest_day3_rest" type="button">Day1:Study Day2:Rest Day3:Rest</button>' +
        '<button class="act-btn" data-puzzle-opt="day1_rest_day2_study_day3_rest" type="button">Day1:Rest Day2:Study Day3:Rest</button>' +
        '<button class="act-btn" data-puzzle-opt="day1_rest_day2_rest_day3_study" type="button">Day1:Rest Day2:Rest Day3:Study</button>';
    }

    html += '</div><div class="modal-actions"><button class="btn btn-primary" data-puzzle-submit="1" type="button">SOLVE →</button>' +
      '<button class="btn btn-ghost" data-puzzle-cancel="1" type="button">SKIP</button></div>';
    openModal(html, 'puzzle-modal');

    // Store puzzle kind on global for UI handler
    window.__sz_puzzle_kind = puzzleKind;
  }

  /* ---- Handle puzzle choice from UI ---- */
  function onPuzzleChoice(kind, option) {
    const r = run();
    if (!r || !r.puzzleContext || r.puzzleContext.kind !== kind) { SZ.ui.closeModal(); return; }
    const resolution = masterResolve(kind, r, option || null);
    const score = SZ.puzzles.computePuzzleScore(r.puzzleContext.puzzleDef, resolution);
    const newly = SZ.puzzles.checkPuzzleAchievements(save, resolution, r, r.puzzleContext.puzzleDef);

    SZ.state.addLog(r, '🧩 ' + r.puzzleContext.puzzleDef.title + ' → ' + (option || 'resolved'), 'good');
    SZ.ui.toast('Puzzle resolved: +' + score + ' points' + (newly.length ? ' · ' + newly.map(a => a.icon + ' ' + a.name).join(', ') : ''), 'good');

    if (resolution.ok) {
      Object.assign(r.resources, resolution);
      if (kind === 'deadline_prioritization' && resolution.ok) {
        const bosses = SZ.schedule.dueAt(r.schedule, r.week, r.day, r.slot);
        if (bosses.length) {
          bosses[0].progress = Math.min(bosses[0].workRequired, bosses[0].progress + 1);
        }
      }
    }

    r.puzzleContext = null;
    window.__sz_puzzle_kind = null;
    SZ.ui.closeModal();
    autosave();
    updateHUD();
  }

  /* ---- Public API ---- */
  SZ.puzzles_integration = {
    shouldTriggerPuzzle: shouldTriggerPuzzle,
    resolvePuzzle: resolvePuzzle,
    computePuzzleScore: computePuzzleScore,
    checkPuzzleAchievements: checkPuzzleAchievements,
    masterResolve: masterResolve,
    onPuzzleTrigger: onPuzzleTrigger,
    PUZZLE_KIND_MAP: PUZZLE_KIND_MAP,
    resolvers: resolvers
  };

  /* ---- Legacy resolvePuzzle function (kept for compatibility) ---- */
  function resolvePuzzle(kind, run, option) {
    const resolver = resolvers[kind];
    if (!resolver) return { ok: false, reason: 'unknown kind: ' + kind };
    return resolver(run, option || null);
  }

  /* ---- Legacy computePuzzleScore function (delegates to SZ.puzzles) ---- */
  function computePuzzleScore(puzzleDef, resolution) {
    return SZ.puzzles.computePuzzleScore(puzzleDef, resolution);
  }

  /* ---- Legacy checkPuzzleAchievements function (delegates to SZ.puzzles) ---- */
  function checkPuzzleAchievements(save, resolution, run, puzzle) {
    return SZ.puzzles.checkPuzzleAchievements(save, resolution, run, puzzle);
  }

})(window);