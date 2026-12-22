/* SEMESTER ZERO — Game state, LocalStorage persistence, validation,
   semester results, achievements and cosmetic rewards. */
(function (root) {
  'use strict';
  const SZ = root.SZ = root.SZ || {};
  const C = SZ.config;

  function cleanString(v, max, fallback) {
    if (typeof v !== 'string') return fallback;
    const s = v.replace(/[<>&"']/g, '').trim().slice(0, max);
    return s || fallback;
  }

  function clampNum(v, min, max, fallback) {
    const n = Number(v);
    if (!Number.isFinite(n)) return fallback;
    return Math.max(min, Math.min(max, n));
  }

  function defaultPlayer() {
    return { name: 'Alex', appearance: 'scholar', palette: 'sunrise', major: 'Computer Science', archetype: 'balanced' };
  }

  function defaultProgression() {
    return {
      unlockedLevels: [1],
      completedLevels: [],
      bestScores: {},
      bestGrades: {},
      points: 500,
      achievements: [],
      cosmetics: ['sunrise', 'ocean', 'forest', 'berry'],
      totalBossesWon: 0,
      totalEvents: 0,
      totalSemesters: 0
    };
  }

  function defaultSave() {
    return {
      version: C.SAVE_VERSION,
      player: defaultPlayer(),
      progression: defaultProgression(),
      run: null,
      lastLevel: 1,
      lastSettings: null,
      sound: true
    };
  }

  function createRun(player, level, customSettings, seed) {
    const settings = SZ.schedule.normalizeSettings(customSettings || level.settings, level);
    const actualSeed = seed || SZ.rng.randomSeed();
    const schedule = SZ.schedule.generate(level, settings, actualSeed);
    const res = Object.assign({}, C.START_RESOURCES);
    const arch = C.ARCHETYPES.find(a => a.id === player.archetype) || C.ARCHETYPES[0];
    Object.keys(arch.bonus).forEach(k => { res[k] = C.clamp(res[k] + arch.bonus[k], 0, 100); });
    const goals = (level.goals || []).map(g => ({
      id: g.id, text: g.text, location: g.location, activityId: g.activityId, icon: g.icon || '✅',
      done: false, attemptsUsed: 0, failed: false
    }));
    return {
      levelId: level.id,
      seed: actualSeed,
      schedule: schedule,
      week: 1,
      day: 0,
      slot: 0,
      resources: res,
      attendance: { attended: 0, total: 0 },
      attendedSlots: [],
      extensionsLeft: level.extensions + (settings.difficulty === 'easy' ? 1 : 0),
      seenEventIds: [],
      scheduledEventCursor: 0,
      stats: {
        actions: 0, healthySlots: 0, totalSlots: 0, burnoutActions: 0,
        bossesWon: 0, bossesPartial: 0, bossesMissed: 0,
        extensions: 0, overdrives: 0, events: 0
      },
      goals: goals,
      mode: 'simple',
      maxTurns: 18,
      turnsUsed: 0,
      passNeeded: level.passNeeded || 5,
      puzzleMaxAttempts: 3,
      log: [],
      startedAt: Date.now(),
      finished: false,
      results: null
    };
  }

  function addLog(run, text, tone) {
    if (!run) return;
    run.log.unshift({ text: text, tone: tone || 'info', week: run.week, day: run.day, slot: run.slot });
    if (run.log.length > 40) run.log.length = 40;
  }

  function addDynamicTask(run, kind) {
    const weeks = run.schedule.settings.weeks;
    const startIdx = SZ.schedule.slotIndex(run.week, run.day, run.slot) + (kind === 'quiz' ? 5 : 4);
    const maxIdx = weeks * 7 * C.SLOTS_PER_DAY - 1;
    if (startIdx > maxIdx) return null;
    for (let idx = startIdx; idx <= maxIdx; idx++) {
      const s = idx % C.SLOTS_PER_DAY;
      const d = Math.floor(idx / C.SLOTS_PER_DAY) % 7;
      const w = Math.floor(idx / (7 * C.SLOTS_PER_DAY)) + 1;
      const taken = run.schedule.tasks.some(t => t.week === w && t.day === d && t.slot === s &&
        SZ.schedule.BOSS_KINDS.includes(t.kind) && t.status === 'pending');
      if (taken) continue;
      const subj = run.schedule.subjectList[0];
      const task = {
        id: 'dyn_' + Date.now() + '_' + Math.floor(Math.random() * 999),
        kind: kind === 'quiz' ? 'exam' : 'assignment',
        type: kind === 'quiz' ? 'Quiz' : 'assignment',
        title: (kind === 'quiz' ? 'POP QUIZ — ' : 'Pop-up Assignment — ') + subj.short,
        subjectId: subj.id,
        week: w, day: d, slot: s,
        workRequired: kind === 'quiz' ? 2 : 2,
        progress: 0, prep: 0, status: 'pending', projectId: null,
        dynamic: true
      };
      run.schedule.tasks.push(task);
      run.schedule.tasks.sort((a, b) => SZ.schedule.slotIndex(a.week, a.day, a.slot) - SZ.schedule.slotIndex(b.week, b.day, b.slot));
      return task;
    }
    return null;
  }

  function applyEventEffects(run, choice) {
    const deltas = {};
    Object.keys(choice.effects || {}).forEach(k => {
      if (!C.RESOURCES[k]) return;
      const amt = choice.effects[k];
      deltas[k] = amt;
      run.resources[k] = C.clamp(run.resources[k] + amt, 0, 100);
    });
    if (choice.taskProgress) {
      const pool = run.schedule.tasks.filter(t => t.status === 'pending' &&
        (choice.taskProgress.kind === 'anyBoss' ? SZ.schedule.BOSS_KINDS.includes(t.kind) : t.kind === choice.taskProgress.kind));
      pool.sort((a, b) => SZ.schedule.slotIndex(a.week, a.day, a.slot) - SZ.schedule.slotIndex(b.week, b.day, b.slot));
      if (pool.length) {
        const target = pool[0];
        target.progress = Math.min(target.workRequired, target.progress + choice.taskProgress.amount);
        deltas.note = '+' + choice.taskProgress.amount + ' progress on "' + target.title + '"';
      }
    }
    if (choice.dynamicTask) {
      const added = addDynamicTask(run, choice.dynamicTask);
      if (added) {
        if (choice.dynamicStart) added.progress = Math.min(added.workRequired, choice.dynamicStart);
        deltas.note = 'New deadline: "' + added.title + '" (' + SZ.schedule.formatDue(added, run.week) + ')';
      }
    }
    run.stats.events++;
    return deltas;
  }

  function sanitizePlayer(p) {
    const d = defaultPlayer();
    if (!p || typeof p !== 'object') return d;
    const name = cleanString(p.name, 20, d.name);
    const appearance = C.APPEARANCES.some(a => a.id === p.appearance) ? p.appearance : d.appearance;
    const palette = C.PALETTES.some(pa => pa.id === p.palette) ? p.palette : d.palette;
    const major = C.MAJORS.includes(p.major) ? p.major : d.major;
    const archetype = C.ARCHETYPES.some(a => a.id === p.archetype) ? p.archetype : d.archetype;
    return { name: name, appearance: appearance, palette: palette, major: major, archetype: archetype };
  }

  function sanitizeProgression(pr) {
    const d = defaultProgression();
    if (!pr || typeof pr !== 'object') return d;
    const validAch = new Set(C.ACHIEVEMENTS.map(a => a.id));
    const validPal = new Set(C.PALETTES.map(p => p.id));
    const unlocked = Array.isArray(pr.unlockedLevels)
      ? pr.unlockedLevels.map(Number).filter(n => SZ.levels.get(n)).concat([1]) : [1];
    const completed = Array.isArray(pr.completedLevels)
      ? pr.completedLevels.map(Number).filter(n => SZ.levels.get(n)) : [];
    const achievements = Array.isArray(pr.achievements) ? pr.achievements.filter(id => validAch.has(id)) : [];
    const cosmetics = Array.isArray(pr.cosmetics) ? pr.cosmetics.filter(id => validPal.has(id)) : d.cosmetics.slice();
    cosmetics.forEach(id => { if (!cosmetics.includes(id)) cosmetics.push(id); });
    d.cosmetics.slice().forEach(id => { if (!cosmetics.includes(id)) cosmetics.push(id); });
    return {
      unlockedLevels: Array.from(new Set(unlocked)),
      completedLevels: Array.from(new Set(completed)),
      bestScores: (pr.bestScores && typeof pr.bestScores === 'object') ? pr.bestScores : {},
      bestGrades: (pr.bestGrades && typeof pr.bestGrades === 'object') ? pr.bestGrades : {},
      points: clampNum(pr.points, 0, 99999999, 500),
      achievements: Array.from(new Set(achievements)),
      cosmetics: cosmetics,
      totalBossesWon: clampNum(pr.totalBossesWon, 0, 99999, 0),
      totalEvents: clampNum(pr.totalEvents, 0, 99999, 0),
      totalSemesters: clampNum(pr.totalSemesters, 0, 99999, 0)
    };
  }

  function sanitizeRun(run) {
    if (!run || typeof run !== 'object') return null;
    const level = SZ.levels.get(run.levelId);
    if (!level || !SZ.schedule.validate(run.schedule, level)) return null;
    const weeks = run.schedule.settings.weeks;
    const week = clampNum(run.week, 1, weeks, 1);
    const day = clampNum(run.day, 0, 6, 0);
    const slot = clampNum(run.slot, 0, C.SLOTS_PER_DAY - 1, 0);
    const res = {};
    C.RESOURCE_ORDER.forEach(k => {
      res[k] = clampNum(run.resources && run.resources[k], 0, 100, C.START_RESOURCES[k]);
    });
    const stats = Object.assign({
      actions: 0, healthySlots: 0, totalSlots: 0, burnoutActions: 0,
      bossesWon: 0, bossesPartial: 0, bossesMissed: 0, extensions: 0, overdrives: 0, events: 0
    }, run.stats && typeof run.stats === 'object' ? run.stats : {});
    Object.keys(stats).forEach(k => {
      if (typeof stats[k] !== 'number' || !Number.isFinite(stats[k])) stats[k] = 0;
    });
    // sanitize goals (objective mode)
    let goals = [];
    if (Array.isArray(run.goals)) {
      const base = Array.isArray(level.goals) ? level.goals : [];
      goals = run.goals.map((g, i) => {
        const fallback = base.find(b => b.id === g.id) || base[i] || {};
        const act = (typeof g.activityId === 'string' ? g.activityId : fallback.activityId) || '';
        const loc = (typeof g.location === 'string' ? g.location : fallback.location) || '';
        return {
          id: typeof g.id === 'string' ? g.id : (fallback.id || ('goal_' + i)),
          text: typeof g.text === 'string' ? g.text : (fallback.text || 'Task'),
          location: loc,
          activityId: act,
          icon: typeof g.icon === 'string' ? g.icon : (fallback.icon || '✅'),
          done: Boolean(g.done),
          attemptsUsed: clampNum(g.attemptsUsed, 0, 10, 0),
          failed: Boolean(g.failed)
        };
      }).filter(g => g.activityId && g.location);
    } else if (Array.isArray(level.goals)) {
      goals = level.goals.map(g => ({ id: g.id, text: g.text, location: g.location, activityId: g.activityId, icon: g.icon || '✅', done: false, attemptsUsed: 0, failed: false }));
    }

    return Object.assign({}, run, {
      week: week, day: day, slot: slot, resources: res,
      levelId: level.id, seed: Number(run.seed) || SZ.rng.randomSeed(),
      attendance: {
        attended: clampNum(run.attendance && run.attendance.attended, 0, 9999, 0),
        total: clampNum(run.attendance && run.attendance.total, 0, 9999, 0)
      },
      attendedSlots: Array.isArray(run.attendedSlots) ? run.attendedSlots.filter(x => typeof x === 'string').slice(0, 300) : [],
      extensionsLeft: clampNum(run.extensionsLeft, 0, 20, level.extensions),
      seenEventIds: Array.isArray(run.seenEventIds) ? run.seenEventIds.filter(x => typeof x === 'string') : [],
      scheduledEventCursor: clampNum(run.scheduledEventCursor, 0, 200, 0),
      stats: stats,
      goals: goals,
      mode: (Array.isArray(goals) && goals.length) ? 'simple' : (run.mode || 'simple'),
      maxTurns: clampNum(run.maxTurns, 5, 99, 18),
      turnsUsed: clampNum(run.turnsUsed, 0, 999, 0),
      passNeeded: clampNum(run.passNeeded, 1, 5, (level.passNeeded || 5)),
      puzzleMaxAttempts: clampNum(run.puzzleMaxAttempts, 1, 10, 3),
      log: Array.isArray(run.log) ? run.log.slice(0, 40) : [],
      finished: Boolean(run.finished),
      results: run.results && typeof run.results === 'object' ? run.results : null
    });
  }

  function load() {
    try {
      const raw = root.localStorage.getItem(C.SAVE_KEY);
      if (!raw) return null;
      const data = JSON.parse(raw);
      if (!data || typeof data !== 'object' || data.version !== C.SAVE_VERSION) return null;
      const save = {
        version: C.SAVE_VERSION,
        player: sanitizePlayer(data.player),
        progression: sanitizeProgression(data.progression),
        run: sanitizeRun(data.run),
        lastLevel: SZ.levels.get(data.lastLevel) ? Number(data.lastLevel) : 1,
        lastSettings: (data.lastSettings && typeof data.lastSettings === 'object') ? data.lastSettings : null,
        sound: data.sound !== false
      };
      if (save.run && !save.progression.unlockedLevels.includes(save.run.levelId)) {
        save.progression.unlockedLevels.push(save.run.levelId);
      }
      return save;
    } catch (err) {
      console.warn('Semester Zero: invalid save data discarded.', err);
      return null;
    }
  }

  function save(data) {
    try {
      root.localStorage.setItem(C.SAVE_KEY, JSON.stringify(data));
      return true;
    } catch (err) {
      console.warn('Semester Zero: could not save.', err);
      return false;
    }
  }

  function hasSave() {
    try { return Boolean(root.localStorage.getItem(C.SAVE_KEY)); } catch (e) { return false; }
  }

  function computeResults(run) {
    // Simple objective mode: pass when enough tasks are completed (per level) and stats not drained.
    if (run && Array.isArray(run.goals) && run.goals.length) {
      const goals = run.goals;
      const doneCount = goals.filter(g => g.done).length;
      const total = goals.length || 5;
      const passNeeded = Math.min(total, Math.max(1, Number(run.passNeeded) || total));
      const completion = Math.round((doneCount / total) * 100);
      const res = run.resources || { energy: 0, focus: 0, wellbeing: 0, academic: 0, project: 0 };
      const drained = (res.energy <= 0) || (res.focus <= 0) || (res.wellbeing <= 0);
      const failedCount = goals.filter(g => g.failed && !g.done).length;
      const remainingPossible = total - failedCount - doneCount;
      const impossible = (doneCount + remainingPossible) < passNeeded;
      const passed = doneCount >= passNeeded;
      const avg = Math.round(((res.energy||0)+(res.focus||0)+(res.wellbeing||0)+(res.academic||0)+(res.project||0)) / 5);
      const overall = C.clamp(Math.round(completion * 0.75 + avg * 0.25), 0, 100);
      const gradeInfo = C.gradeFor(overall);
      return {
        academicScore: C.clamp(res.academic || 0, 0, 100),
        projectCompletion: C.clamp(Math.round((res.project || 0) * 0.6 + completion * 0.4), 0, 100),
        wellbeing: C.clamp(res.wellbeing || 0, 0, 100),
        resourceManagement: C.clamp(Math.round(((res.energy||0)+(res.focus||0))/2), 0, 100),
        deadlineCompletion: completion,
        overall: overall,
        grade: gradeInfo.grade,
        gradeLabel: gradeInfo.label,
        gradeColor: gradeInfo.color,
        passed: passed,
        attendance: 100,
        bossesWon: run.stats.bossesWon || 0,
        bossesPartial: run.stats.bossesPartial || 0,
        bossesMissed: run.stats.bossesMissed || 0,
        eventsHandled: run.stats.events || 0,
        goalsDone: doneCount,
        goalsTotal: total,
        passNeeded: passNeeded,
        impossible: impossible
      };
    }

    const tasks = run.schedule.tasks;
    const boss = tasks.filter(t => SZ.schedule.BOSS_KINDS.includes(t.kind));
    const done = t => t.status === 'done' ? 1 : (t.status === 'partial' ? 0.6 : 0);
    const scoreRate = (arr) => arr.length ? arr.reduce((a, t) => a + done(t), 0) / arr.length : 1;

    const assignmentsExams = boss.filter(t => t.kind !== 'milestone');
    const milestones = boss.filter(t => t.kind === 'milestone');
    const clubDuties = tasks.filter(t => t.kind === 'club');

    const assignmentRate = scoreRate(assignmentsExams);
    const milestoneRate = scoreRate(milestones);
    const clubRate = scoreRate(clubDuties);

    const academicScore = C.clamp(Math.round(run.resources.academic * 0.5 + assignmentRate * 50), 0, 100);
    const projectCompletion = C.clamp(Math.round(run.resources.project * 0.4 + (milestoneRate * 0.7 + clubRate * 0.3) * 60), 0, 100);
    const burnoutRatio = run.stats.actions > 0 ? run.stats.burnoutActions / run.stats.actions : 0;
    const wellbeing = C.clamp(Math.round(run.resources.wellbeing * 0.75 + (1 - burnoutRatio) * 25), 0, 100);
    const healthyRatio = run.stats.totalSlots > 0 ? run.stats.healthySlots / run.stats.totalSlots : 0.75;
    const resourceManagement = C.clamp(Math.round(healthyRatio * 82 + (1 - burnoutRatio) * 18), 0, 100);
    const deadlineCompletion = C.clamp(Math.round(scoreRate(boss) * 100), 0, 100);

    const overall = C.clamp(Math.round(
      academicScore * 0.26 + projectCompletion * 0.22 + wellbeing * 0.20 +
      resourceManagement * 0.12 + deadlineCompletion * 0.20
    ), 0, 100);
    const gradeInfo = C.gradeFor(overall);
    const passed = overall >= C.PASS_REQUIREMENT.overall &&
      run.resources.wellbeing >= C.PASS_REQUIREMENT.wellbeing &&
      deadlineCompletion >= C.PASS_REQUIREMENT.deadlineRate;

    return {
      academicScore: academicScore,
      projectCompletion: projectCompletion,
      wellbeing: wellbeing,
      resourceManagement: resourceManagement,
      deadlineCompletion: deadlineCompletion,
      overall: overall,
      grade: gradeInfo.grade,
      gradeLabel: gradeInfo.label,
      gradeColor: gradeInfo.color,
      passed: passed,
      attendance: run.attendance.total ? Math.round(run.attendance.attended / run.attendance.total * 100) : 100,
      bossesWon: run.stats.bossesWon,
      bossesPartial: run.stats.bossesPartial,
      bossesMissed: run.stats.bossesMissed,
      eventsHandled: run.stats.events,
      counts: {
        bossTotal: boss.length,
        bossDone: boss.filter(t => t.status === 'done').length,
        assignments: assignmentsExams.length,
        milestones: milestones.length,
        club: clubDuties.length
      }
    };
  }

  function checkAchievements(save, results, run, flag) {
    const p = save.progression;
    const newly = [];
    function unlock(id) {
      if (p.achievements.includes(id)) return;
      p.achievements.push(id);
      const ach = C.ACHIEVEMENTS.find(a => a.id === id);
      if (ach) newly.push(ach);
      const cos = C.COSMETIC_UNLOCKS[id];
      if (cos && !p.cosmetics.includes(cos)) p.cosmetics.push(cos);
    }
    if (results) {
      unlock('first_steps');
      if (results.overall >= 70) unlock('first_clear');
      if (p.totalBossesWon >= 10) unlock('boss_slayer');
      if (run.resources.wellbeing >= 80) unlock('zen_master');
      if (results.academicScore >= 70 && results.projectCompletion >= 70 && results.wellbeing >= 70) unlock('all_rounder');
      if (run.levelId === 5 && results.passed) unlock('ultimate');
    }
    if (flag === 'perfect_week') unlock('perfect_week');
    if (flag === 'planner') unlock('planner');
    if (p.totalBossesWon >= 10) unlock('boss_slayer');
    return newly;
  }

  SZ.state = {
    defaultPlayer: defaultPlayer,
    defaultProgression: defaultProgression,
    defaultSave: defaultSave,
    createRun: createRun,
    load: load,
    save: save,
    hasSave: hasSave,
    sanitizePlayer: sanitizePlayer,
    sanitizeProgression: sanitizeProgression,
    sanitizeRun: sanitizeRun,
    computeResults: computeResults,
    checkAchievements: checkAchievements,
    applyEventEffects: applyEventEffects,
    addLog: addLog,
    addDynamicTask: addDynamicTask,
    cleanString: cleanString
  };
})(window);
