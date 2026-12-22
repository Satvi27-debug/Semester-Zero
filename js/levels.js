/* SEMESTER ZERO — Data-driven level definitions and progression helpers. */
(function (root) {
  'use strict';
  const SZ = root.SZ = root.SZ || {};

  const LEVELS = [
    {
      id: 1,
      name: 'Freshman Survival',
      weeks: 5,
      difficulty: 'easy',
      focus: 'Learn the basics: attend class, study, rest, and finish your first tasks.',
      icon: '🌱',
      tag: 'START HERE',
      passNeeded: 3,
      settings: { weeks: 5, subjects: 3, assignmentsPerWeek: 1, projects: 1, clubDutiesPerWeek: 1, examFrequency: 1, weeklyWorkload: 'light', difficulty: 'easy' },
      extensions: 3,
      unlockText: 'Begin your campus journey.',
      goals: [
        { id: 'l1_class',  text: 'Attend a lecture (math check)',        location: 'classroom', activityId: 'attend_lecture', icon: '📘' },
        { id: 'l1_assign', text: 'Plan and write your assignment',       location: 'library',   activityId: 'write_assignment', icon: '📝' },
        { id: 'l1_study',  text: 'Do a quick study session',             location: 'library',   activityId: 'deep_study', icon: '📚' },
        { id: 'l1_rest',   text: 'Make a healthy sleep routine',         location: 'hostel',    activityId: 'sleep', icon: '😴' },
        { id: 'l1_club',   text: 'Plan a club practice',                 location: 'club',      activityId: 'club_practice', icon: '🎭' }
      ]
    },
    {
      id: 2,
      name: 'Academic Pressure',
      weeks: 6,
      difficulty: 'normal',
      focus: 'Balance class, assignments, and a healthy routine.',
      icon: '📚',
      tag: 'BALANCE',
      passNeeded: 4,
      settings: { weeks: 6, subjects: 4, assignmentsPerWeek: 1, projects: 1, clubDutiesPerWeek: 1, examFrequency: 1, weeklyWorkload: 'normal', difficulty: 'normal' },
      extensions: 2,
      unlockText: 'Clear Level 1 to unlock.',
      goals: [
        { id: 'l2_class',  text: 'Attend a lecture (math check)',        location: 'classroom', activityId: 'attend_lecture', icon: '📘' },
        { id: 'l2_notes',  text: 'Do a quick revision check',            location: 'classroom', activityId: 'review_notes', icon: '🗒️' },
        { id: 'l2_assign', text: 'Arrange assignment steps in order',    location: 'library',   activityId: 'write_assignment', icon: '📝' },
        { id: 'l2_rest',   text: 'Take a proper rest routine',           location: 'hostel',    activityId: 'sleep', icon: '😴' },
        { id: 'l2_project',text: 'Make a project plan',                  location: 'library',   activityId: 'project_work', icon: '💻' }
      ]
    },
    {
      id: 3,
      name: 'The Breaking Point',
      weeks: 7,
      difficulty: 'hard',
      focus: 'Harder choices. Keep your energy up while finishing tasks.',
      icon: '🔥',
      tag: 'PRESSURE',
      passNeeded: 5,
      settings: { weeks: 7, subjects: 4, assignmentsPerWeek: 2, projects: 1, clubDutiesPerWeek: 1, examFrequency: 2, weeklyWorkload: 'normal', difficulty: 'hard' },
      extensions: 2,
      unlockText: 'Clear Level 2 to unlock.',
      goals: [
        { id: 'l3_class',  text: 'Attend a lecture (math check)',        location: 'classroom', activityId: 'attend_lecture', icon: '📘' },
        { id: 'l3_exam',   text: 'Pass the exam warm-up math',           location: 'classroom', activityId: 'exam_prep', icon: '🎯' },
        { id: 'l3_assign', text: 'Arrange assignment steps in order',    location: 'library',   activityId: 'write_assignment', icon: '📝' },
        { id: 'l3_sync',   text: 'Plan a team sync',                     location: 'club',      activityId: 'team_sync', icon: '🤝' },
        { id: 'l3_rest',   text: 'Set a healthy sleep routine',          location: 'hostel',    activityId: 'sleep', icon: '😴' }
      ]
    },
    {
      id: 4,
      name: 'Final Year Chaos',
      weeks: 8,
      difficulty: 'hard',
      focus: 'Projects, placement prep, and exams — keep calm and finish.',
      icon: '⚡',
      tag: 'ENDGAME',
      passNeeded: 5,
      settings: { weeks: 8, subjects: 5, assignmentsPerWeek: 2, projects: 2, clubDutiesPerWeek: 1, examFrequency: 2, weeklyWorkload: 'heavy', difficulty: 'hard' },
      extensions: 1,
      unlockText: 'Clear Level 3 to unlock.',
      goals: [
        { id: 'l4_class',  text: 'Attend a lecture (math check)',        location: 'classroom', activityId: 'attend_lecture', icon: '📘' },
        { id: 'l4_project',text: 'Build a project plan in order',        location: 'library',   activityId: 'project_work', icon: '💻' },
        { id: 'l4_prep',   text: 'Pass the aptitude math test',          location: 'club',      activityId: 'placement_prep', icon: '💼' },
        { id: 'l4_exam',   text: 'Pass the exam warm-up math',           location: 'classroom', activityId: 'exam_prep', icon: '🎯' },
        { id: 'l4_rest',   text: 'Plan your sleep routine',              location: 'hostel',    activityId: 'sleep', icon: '😴' }
      ]
    },
    {
      id: 5,
      name: 'Ultimate Semester',
      weeks: 8,
      difficulty: 'expert',
      focus: 'The final challenge. Finish every task before you burn out.',
      icon: '👑',
      tag: 'FINAL BOSS',
      passNeeded: 5,
      settings: { weeks: 8, subjects: 5, assignmentsPerWeek: 3, projects: 2, clubDutiesPerWeek: 2, examFrequency: 2, weeklyWorkload: 'heavy', difficulty: 'expert' },
      extensions: 1,
      unlockText: 'Clear Level 4 to unlock.',
      goals: [
        { id: 'l5_class',  text: 'Attend a lecture (math check)',        location: 'classroom', activityId: 'attend_lecture', icon: '📘' },
        { id: 'l5_assign', text: 'Arrange assignment steps in order',    location: 'library',   activityId: 'write_assignment', icon: '📝' },
        { id: 'l5_project',text: 'Build a project plan in order',        location: 'library',   activityId: 'project_work', icon: '💻' },
        { id: 'l5_prep',   text: 'Pass the aptitude math test',          location: 'club',      activityId: 'placement_prep', icon: '💼' },
        { id: 'l5_rest',   text: 'Protect your sleep routine',           location: 'hostel',    activityId: 'sleep', icon: '😴' }
      ]
    }
  ];

  function all() { return LEVELS.slice(); }
  function get(id) { return LEVELS.find(l => l.id === Number(id)) || null; }
  function next(currentId) {
    const i = LEVELS.findIndex(l => l.id === Number(currentId));
    return (i >= 0 && i < LEVELS.length - 1) ? LEVELS[i + 1] : null;
  }
  function isUnlocked(progression, levelId) {
    const id = Number(levelId);
    if (id === 1) return true;
    if (progression && Array.isArray(progression.unlockedLevels) && progression.unlockedLevels.includes(id)) return true;
    if (progression && Array.isArray(progression.completedLevels) && progression.completedLevels.includes(id - 1)) return true;
    return false;
  }
  function requiredPass(levelId) {
    const lv = get(levelId);
    return lv && lv.passNeeded ? lv.passNeeded : 5;
  }

  SZ.levels = {
    all: LEVELS,
    get: get,
    next: next,
    isUnlocked: isUnlocked,
    requiredPass: requiredPass
  };
})(window);
