/* SEMESTER ZERO — Playable semester schedule generation & validation.
   Generates a weekly timetable, classes, assignment deadlines, project milestones,
   club duties, rest opportunities, unexpected events and examination dates. */
(function (root) {
  'use strict';
  const SZ = root.SZ = root.SZ || {};
  const C = SZ.config;

  const BOSS_KINDS = ['assignment', 'milestone', 'exam'];

  function clampInt(v, min, max, fallback) {
    const n = Number(v);
    if (!Number.isFinite(n)) return fallback;
    return Math.max(min, Math.min(max, Math.round(n)));
  }

  function normalizeSettings(raw, level) {
    const base = (level && level.settings) || SZ.levels.all[0].settings;
    const s = raw || {};
    const workload = C.WORKLOADS[s.weeklyWorkload] ? s.weeklyWorkload : base.weeklyWorkload;
    const difficulty = C.DIFFICULTIES[s.difficulty] ? s.difficulty : base.difficulty;
    return {
      weeks: clampInt(s.weeks != null ? s.weeks : base.weeks, 3, 16, base.weeks),
      subjects: clampInt(s.subjects != null ? s.subjects : base.subjects, 2, 6, base.subjects),
      assignmentsPerWeek: clampInt(s.assignmentsPerWeek != null ? s.assignmentsPerWeek : base.assignmentsPerWeek, 0, 4, base.assignmentsPerWeek),
      projects: clampInt(s.projects != null ? s.projects : base.projects, 0, 5, base.projects),
      clubDutiesPerWeek: clampInt(s.clubDutiesPerWeek != null ? s.clubDutiesPerWeek : base.clubDutiesPerWeek, 0, 3, base.clubDutiesPerWeek),
      examFrequency: clampInt(s.examFrequency != null ? s.examFrequency : base.examFrequency, 0, 3, base.examFrequency),
      weeklyWorkload: workload,
      difficulty: difficulty,
      custom: Boolean(s.custom)
    };
  }

  function slotIndex(week, day, slot) {
    return ((week - 1) * 7 + day) * C.SLOTS_PER_DAY + slot;
  }

  function generate(level, rawSettings, seed) {
    const settings = normalizeSettings(rawSettings, level);
    const actualSeed = seed || SZ.rng.randomSeed();
    const r = SZ.rng.create(actualSeed);
    const diff = C.DIFFICULTIES[settings.difficulty];
    const totalSlots = settings.weeks * 7 * C.SLOTS_PER_DAY;

    const subjects = r.shuffle(C.SUBJECT_POOL).slice(0, settings.subjects).map((s, i) => ({
      id: s.id + (i === 0 ? '' : ''), name: s.name, short: s.short, color: s.color
    }));
    const subjectIds = subjects.map(s => s.id);

    const tasks = [];
    const projects = [];
    let uid = 1;
    function nextId(prefix) { return prefix + '_' + (uid++); }

    /* 1. Weekly timetable pattern (7 days x 2 slots), repeated with light variation. */
    const wl = C.WORKLOADS[settings.weeklyWorkload];
    const weeklyTimetable = [];
    for (let day = 0; day < 7; day++) {
      const slots = [];
      for (let slot = 0; slot < C.SLOTS_PER_DAY; slot++) {
        slots.push({ type: 'free', label: 'Free Block', location: null, subjectId: null });
      }
      weeklyTimetable.push({ day: day, name: C.DAYS[day], slots: slots });
    }
    let classSlots = [];
    for (let day = 0; day < 5; day++) for (let slot = 0; slot < C.SLOTS_PER_DAY; slot++) classSlots.push([day, slot]);
    classSlots = r.shuffle(classSlots).slice(0, Math.min(wl.classesPerWeek, classSlots.length));
    classSlots.forEach(([day, slot], idx) => {
      const subj = subjects[idx % subjects.length];
      weeklyTimetable[day].slots[slot] = {
        type: 'class', label: subj.short + ' Lecture', location: 'classroom', subjectId: subj.id
      };
    });
    /* Saturday: optional club/study; Sunday: guaranteed rest opportunities. */
    if (settings.clubDutiesPerWeek > 0) {
      weeklyTimetable[5].slots[0] = { type: 'club', label: 'Club Meetup', location: 'club', subjectId: null };
    }
    weeklyTimetable[6].slots[0] = { type: 'rest', label: 'Rest & Recharge', location: 'hostel', subjectId: null };
    weeklyTimetable[6].slots[1] = { type: 'rest', label: 'Free Weekend', location: null, subjectId: null };
    /* Mark a few weekday free blocks as recommended study/rest for variety. */
    for (let day = 0; day < 5; day++) {
      for (let slot = 0; slot < C.SLOTS_PER_DAY; slot++) {
        const b = weeklyTimetable[day].slots[slot];
        if (b.type === 'free') {
          b.type = r.chance(0.35) ? 'study' : 'rest';
          b.label = b.type === 'study' ? 'Study Block' : 'Breather';
          b.location = b.type === 'study' ? 'library' : 'hostel';
        }
      }
    }

    /* Slot bookings: prevent two boss deadlines on same slot and keep spacing fair. */
    const bossBooked = new Set();
    const dayBossCount = {};
    const maxPerDay = settings.difficulty === 'easy' || settings.difficulty === 'normal' ? 2 : 3;
    function bookSlot(week, day, slot) {
      const key = week + ':' + day;
      if (bossBooked.has(week + ':' + day + ':' + slot)) return false;
      if ((dayBossCount[key] || 0) >= maxPerDay) return false;
      return true;
    }
    function claimSlot(week, day, slot) {
      bossBooked.add(week + ':' + day + ':' + slot);
      const key = week + ':' + day;
      dayBossCount[key] = (dayBossCount[key] || 0) + 1;
    }
    function findSlot(week, preferredDay, preferredSlot) {
      for (let dw = 0; dw < settings.weeks - week + 1; dw++) {
        const w = week + dw;
        const startDay = dw === 0 ? preferredDay : 0;
        for (let d = startDay; d < 7; d++) {
          const slots = dw === 0 && d === preferredDay ? [preferredSlot, 1 - preferredSlot] : r.shuffle([0, 1]);
          for (const s of slots) {
            if (s === 0 && w === 1 && d === 0) continue; /* never due on day 1 morning */
            if (bookSlot(w, d, s)) return { week: w, day: d, slot: s };
          }
        }
      }
      return null;
    }

    /* Feasibility: ensure enough lead slots before each deadline for its workload. */
    function leadSlots(week, day, slot) {
      return Math.max(0, slotIndex(week, day, slot) - slotIndex(1, 0, 0));
    }
    function workFor(base) {
      const mul = diff.workloadMul;
      return Math.max(1, Math.round(base * (0.85 + (mul - 0.85) * 0.55)));
    }

    /* 2. Assignments (boss encounters). */
    const assignmentCount = settings.assignmentsPerWeek * settings.weeks;
    for (let i = 0; i < assignmentCount; i++) {
      const week = 1 + Math.floor(i / Math.max(1, settings.assignmentsPerWeek));
      const day = diff.windowMul >= 1 ? r.int(3, 6) : (settings.difficulty === 'normal' ? r.int(2, 5) : r.int(1, 4));
      const slot = r.int(0, 1);
      const found = findSlot(week, day, slot);
      if (!found) continue;
      const work = workFor(r.int(2, 3));
      if (leadSlots(found.week, found.day, found.slot) < work * 2 + 2) continue;
      const subj = r.pick(subjects);
      claimSlot(found.week, found.day, found.slot);
      tasks.push({
        id: nextId('asg'), kind: 'assignment',
        title: r.pick(C.ASSIGNMENT_TITLES) + ' — ' + subj.short,
        subjectId: subj.id, week: found.week, day: found.day, slot: found.slot,
        workRequired: work, progress: 0, prep: 0, status: 'pending',
        projectId: null, type: 'assignment'
      });
    }

    /* 3. Projects + milestones (boss encounters). */
    for (let p = 0; p < settings.projects; p++) {
      const projectId = nextId('prj');
      const title = C.PROJECT_TITLES[(p + r.int(0, C.PROJECT_TITLES.length - 1)) % C.PROJECT_TITLES.length];
      const milestoneCount = settings.weeks >= 9 && r.chance(0.55) ? 3 : 2;
      const startWeek = 1 + Math.floor((p * Math.max(1, settings.weeks - 2)) / Math.max(1, settings.projects));
      const span = Math.max(2, settings.weeks - startWeek + 1);
      const milestones = [];
      for (let m = 0; m < milestoneCount; m++) {
        const targetWeek = Math.min(settings.weeks, startWeek + Math.round((m / milestoneCount) * span));
        const day = m === milestoneCount - 1 ? r.int(3, 6) : r.int(1, 5);
        const found = findSlot(targetWeek, day, r.int(0, 1));
        if (!found) continue;
        const work = workFor(m === milestoneCount - 1 ? r.int(4, 5) : r.int(3, 4));
        if (leadSlots(found.week, found.day, found.slot) < work * 2 + 2) continue;
        claimSlot(found.week, found.day, found.slot);
        const taskId = nextId('ms');
        tasks.push({
          id: taskId, kind: 'milestone',
          title: (m === milestoneCount - 1 ? 'Final Submission: ' : 'Milestone ' + (m + 1) + ': ') + title,
          subjectId: null, week: found.week, day: found.day, slot: found.slot,
          workRequired: work, progress: 0, prep: 0, status: 'pending',
          projectId: projectId, type: 'milestone'
        });
        milestones.push(taskId);
      }
      if (milestones.length) {
        projects.push({ id: projectId, title: title, milestones: milestones, status: 'active', score: 0 });
      }
    }

    /* 4. Examinations: periodic quizzes/midterms + guaranteed Final Exam in last week. */
    const regularExams = settings.examFrequency === 0 ? 0 : Math.max(1, Math.round(settings.weeks * settings.examFrequency / 3));
    for (let e = 0; e < regularExams; e++) {
      const week = Math.min(settings.weeks - 1, 1 + Math.round((e + 1) * (settings.weeks - 1) / (regularExams + 1)));
      const found = findSlot(week, r.int(2, 4), 1);
      if (!found) continue;
      const prep = workFor(r.int(2, 3));
      if (leadSlots(found.week, found.day, found.slot) < prep * 2 + 2) continue;
      claimSlot(found.week, found.day, found.slot);
      const subj = r.pick(subjects);
      tasks.push({
        id: nextId('ex'), kind: 'exam', type: e % 2 === 0 ? 'Quiz' : 'Midterm',
        title: (e % 2 === 0 ? 'Surprise Quiz' : 'Midterm Exam') + ' — ' + subj.short,
        subjectId: subj.id, week: found.week, day: found.day, slot: found.slot,
        workRequired: prep, progress: 0, prep: 0, status: 'pending', projectId: null
      });
    }
    const finalFound = findSlot(settings.weeks, 5, 1) || findSlot(settings.weeks, 4, 1);
    if (finalFound) {
      claimSlot(finalFound.week, finalFound.day, finalFound.slot);
      const subj = r.pick(subjects);
      tasks.push({
        id: nextId('ex'), kind: 'exam', type: 'Final',
        title: 'FINAL EXAMINATION — ' + subj.short,
        subjectId: subj.id, week: finalFound.week, day: finalFound.day, slot: finalFound.slot,
        workRequired: workFor(4), progress: 0, prep: 0, status: 'pending', projectId: null
      });
    }

    /* 5. Club duties (weekly obligations, not boss encounters). */
    for (let w = 1; w <= settings.weeks; w++) {
      for (let k = 0; k < settings.clubDutiesPerWeek; k++) {
        const day = r.int(0, 5);
        const slot = r.int(0, 1);
        tasks.push({
          id: nextId('club'), kind: 'club', type: 'club',
          title: r.pick(C.CLUB_TITLES), subjectId: null,
          week: w, day: day, slot: slot,
          workRequired: r.int(1, 2), progress: 0, prep: 0, status: 'pending',
          projectId: null
        });
      }
    }

    /* 6. Scheduled unexpected events (1-2 per week, distinct ids). */
    const eventCount = Math.max(1, Math.min(settings.weeks * 2, Math.round(settings.weeks * (0.8 + diff.eventRate))));
    const scheduledEvents = [];
    for (let e = 0; e < eventCount; e++) {
      const week = Math.min(settings.weeks, 1 + Math.floor(e * settings.weeks / eventCount));
      const day = r.int(0, 6);
      const slot = r.int(0, 1);
      if (week === 1 && day === 0 && slot === 0) continue;
      scheduledEvents.push({ id: nextId('ev'), week: week, day: day, slot: slot });
    }

    /* 7. Rest opportunities per week (derived from timetable + Sunday). */
    const restSlots = [];
    for (let w = 1; w <= settings.weeks; w++) {
      for (let d = 0; d < 7; d++) {
        weeklyTimetable[d].slots.forEach((b, s) => {
          if (b.type === 'rest') restSlots.push({ week: w, day: d, slot: s });
        });
      }
    }

    tasks.sort((a, b) => slotIndex(a.week, a.day, a.slot) - slotIndex(b.week, b.day, b.slot));
    scheduledEvents.sort((a, b) => slotIndex(a.week, a.day, a.slot) - slotIndex(b.week, b.day, b.slot));

    return {
      id: 'sch_' + actualSeed,
      seed: actualSeed,
      levelId: level ? level.id : 1,
      settings: settings,
      subjectList: subjects,
      weeklyTimetable: weeklyTimetable,
      tasks: tasks,
      projects: projects,
      scheduledEvents: scheduledEvents,
      restSlots: restSlots,
      generatedAt: Date.now(),
      version: 1
    };
  }

  function validate(schedule, level) {
    if (!schedule || typeof schedule !== 'object') return false;
    const s = schedule.settings;
    if (!s || !Array.isArray(schedule.tasks) || !Array.isArray(schedule.projects)) return false;
    if (!Array.isArray(schedule.weeklyTimetable) || schedule.weeklyTimetable.length !== 7) return false;
    if (!Array.isArray(schedule.subjectList) || schedule.subjectList.length < 2) return false;
    const weeks = level ? level.settings.weeks : 16;
    if (s.weeks < 1 || s.weeks > 16 || s.weeks > weeks + 8) return false;
    for (const t of schedule.tasks) {
      if (!t.id || !t.kind || !C.RESOURCE_ORDER) return false;
      if (t.week < 1 || t.week > s.weeks || t.day < 0 || t.day > 6 || t.slot < 0 || t.slot >= C.SLOTS_PER_DAY) return false;
      if (!Number.isFinite(Number(t.workRequired))) return false;
      t.progress = clampInt(t.progress || 0, 0, 999, 0);
      t.prep = clampInt(t.prep || 0, 0, 999, 0);
      if (t.status !== 'pending' && t.status !== 'done' && t.status !== 'missed' && t.status !== 'partial') {
        t.status = 'pending';
      }
    }
    if (!Array.isArray(schedule.scheduledEvents)) schedule.scheduledEvents = [];
    if (!Array.isArray(schedule.restSlots)) schedule.restSlots = [];
    return true;
  }

  function dueAt(schedule, week, day, slot, kinds) {
    const allowed = kinds || BOSS_KINDS;
    return schedule.tasks.filter(t => allowed.includes(t.kind) && t.status === 'pending' &&
      t.week === week && t.day === day && t.slot === slot);
  }

  function upcoming(schedule, week, day, slot, limit) {
    const now = slotIndex(week, day, slot);
    return schedule.tasks
      .filter(t => BOSS_KINDS.includes(t.kind) && t.status === 'pending' && slotIndex(t.week, t.day, t.slot) >= now)
      .sort((a, b) => slotIndex(a.week, a.day, a.slot) - slotIndex(b.week, b.day, b.slot))
      .slice(0, limit || 5);
  }

  function formatDue(task, currentWeek) {
    const w = task.week === currentWeek ? 'This week' : 'W' + task.week;
    return w + ', ' + C.DAY_SHORT[task.day] + ' ' + C.SLOTS[task.slot];
  }

  function summary(schedule) {
    const counts = { assignment: 0, milestone: 0, exam: 0, club: 0 };
    schedule.tasks.forEach(t => { counts[t.kind] = (counts[t.kind] || 0) + 1; });
    return counts;
  }

  SZ.schedule = {
    BOSS_KINDS: BOSS_KINDS,
    normalizeSettings: normalizeSettings,
    generate: generate,
    validate: validate,
    dueAt: dueAt,
    upcoming: upcoming,
    slotIndex: slotIndex,
    formatDue: formatDue,
    summary: summary
  };
})(window);
