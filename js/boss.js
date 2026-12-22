/* SEMESTER ZERO — Deadline Boss System.
   Boss strength scales with remaining work and preparation; activities weaken bosses. */
(function (root) {
  'use strict';
  const SZ = root.SZ = root.SZ || {};
  const C = SZ.config;

  function bossName(task) {
    if (task.kind === 'assignment') return 'ASSIGNMENT DEADLINE';
    if (task.kind === 'milestone') return task.week === task.scheduleWeeks ? 'FINAL PROJECT SUBMISSION' : 'PROJECT MILESTONE';
    if (task.kind === 'exam') {
      if (task.type === 'Final') return 'FINAL EXAMINATION';
      if (task.type === 'Midterm') return 'MIDTERM EXAMINATION';
      return 'SURPRISE QUIZ';
    }
    return 'DEADLINE';
  }

  function strength(run, task) {
    const diff = C.DIFFICULTIES[run.schedule.settings.difficulty] || C.DIFFICULTIES.normal;
    const remaining = Math.max(0, task.workRequired - task.progress);
    const prep = Math.min(task.workRequired, task.prep || 0);
    const raw = (18 + remaining * 15 - prep * 8) * diff.bossMul;
    return {
      hp: C.clamp(raw, 8, 100),
      remaining: remaining,
      prep: prep
    };
  }

  function readiness(run, task) {
    const completion = task.workRequired > 0 ? Math.min(1, task.progress / task.workRequired) : 1;
    const prep = Math.min(task.workRequired, task.prep || 0);
    const res = run.resources;
    const resAvg = (res.energy + res.focus + res.wellbeing) / 3;
    return C.clamp(Math.round(completion * 62 + prep * 9 + resAvg * 0.18), 0, 100);
  }

  function createEncounter(run, task) {
    const s = strength(run, task);
    const ready = readiness(run, task);
    return {
      taskId: task.id,
      name: bossName(task),
      kind: task.kind,
      icon: task.kind === 'exam' ? '📝' : (task.kind === 'milestone' ? '🏗️' : '⏰'),
      subtitle: task.title,
      hp: s.hp,
      remaining: s.remaining,
      prep: s.prep,
      workRequired: task.workRequired,
      progress: task.progress,
      readiness: ready,
      autoWin: task.progress >= task.workRequired,
      extensionsLeft: run.extensionsLeft
    };
  }

  function applyOutcome(run, task, outcome) {
    let text = '';
    const deltas = {};
    const bonus = (v, key) => { deltas[key] = (deltas[key] || 0) + v; run.resources[key] = C.clamp(run.resources[key] + v, 0, 100); };

    if (outcome === 'victory') {
      task.status = 'done';
      const ac = task.kind === 'exam' ? 8 : (task.kind === 'assignment' ? 6 : 3);
      const pr = task.kind === 'milestone' ? 8 : 0;
      bonus(ac, 'academic');
      if (pr) bonus(pr, 'project');
      bonus(4, 'wellbeing');
      bonus(2, 'focus');
      run.stats.bossesWon++;
      text = 'VICTORY! "' + task.title + '" crushed ahead of the clock.';
      if (task.kind === 'milestone' && task.projectId) {
        const prj = run.schedule.projects.find(p => p.id === task.projectId);
        if (prj) prj.status = 'done';
      }
    } else if (outcome === 'partial') {
      task.status = 'partial';
      bonus(task.kind === 'exam' ? 3 : 2, 'academic');
      if (task.kind === 'milestone') bonus(3, 'project');
      bonus(-4, 'wellbeing');
      run.stats.bossesPartial++;
      text = 'NARROW ESCAPE. Partial credit for "' + task.title + '", but it cost you sleep and peace of mind.';
    } else {
      task.status = 'missed';
      bonus(-5, 'academic');
      bonus(-8, 'wellbeing');
      bonus(-3, 'energy');
      run.stats.bossesMissed++;
      text = 'DEADLINE MISSED. "' + task.title + '" slipped through — you can still recover the semester.';
    }
    return { outcome: outcome, text: text, deltas: deltas };
  }

  function resolve(run, task, mode) {
    if (mode === 'overdrive') {
      run.resources.energy = C.clamp(run.resources.energy - 12, 0, 100);
      run.resources.focus = C.clamp(run.resources.focus - 8, 0, 100);
      run.resources.wellbeing = C.clamp(run.resources.wellbeing - 4, 0, 100);
      task.progress = Math.min(task.workRequired, task.progress + 1);
      task.prep = (task.prep || 0) + 2;
      run.stats.overdrives++;
    }
    if (mode === 'overdrive' || task.progress >= task.workRequired) {
      return applyOutcome(run, task, 'victory');
    }
    const score = readiness(run, task) + SZ.rng.create(run.seed + task.id.length + run.stats.actions).int(-3, 3);
    let outcome = 'missed';
    if (score >= 68) outcome = 'victory';
    else if (score >= 48) outcome = 'partial';
    return applyOutcome(run, task, outcome);
  }

  function nextFreeSlot(run, week, day, slot, taskId) {
    const weeks = run.schedule.settings.weeks;
    for (let step = 1; step <= 14; step++) {
      const idx = ((week - 1) * 7 + day) * C.SLOTS_PER_DAY + slot + step;
      const maxIdx = weeks * 7 * C.SLOTS_PER_DAY - 1;
      if (idx > maxIdx) return null;
      const s = idx % C.SLOTS_PER_DAY;
      const d = Math.floor(idx / C.SLOTS_PER_DAY) % 7;
      const w = Math.floor(idx / (7 * C.SLOTS_PER_DAY)) + 1;
      const occupied = run.schedule.tasks.some(t =>
        SZ.schedule.BOSS_KINDS.includes(t.kind) && t.status === 'pending' &&
        t.week === w && t.day === d && t.slot === s && t.id !== taskId
      );
      if (!occupied) return { week: w, day: d, slot: s };
    }
    return null;
  }

  function extend(run, task) {
    if (run.extensionsLeft <= 0) return false;
    const free = nextFreeSlot(run, task.week, task.day, task.slot, task.id);
    if (!free) return false;
    run.extensionsLeft--;
    task.week = free.week;
    task.day = free.day;
    task.slot = free.slot;
    task.prep = (task.prep || 0) + 1;
    run.resources.wellbeing = C.clamp(run.resources.wellbeing - 3, 0, 100);
    run.stats.extensions++;
    return true;
  }

  SZ.boss = {
    bossName: bossName,
    strength: strength,
    readiness: readiness,
    createEncounter: createEncounter,
    resolve: resolve,
    extend: extend
  };
})(window);
