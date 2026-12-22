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
      settings: {
        weeks: 5, subjects: 3, assignmentsPerWeek: 1, projects: 1,
        clubDutiesPerWeek: 1, examFrequency: 1, weeklyWorkload: 'light', difficulty: 'easy'
      },
      extensions: 3,
      unlockText: 'Begin your campus journey.',
      goals: [
        { id: 'l1_class',  text: 'Attend a lecture',        location: 'classroom', activityId: 'attend_lecture', icon: '🎓' },
        { id: 'l1_assign', text: 'Write your assignment',   location: 'library',   activityId: 'write_assignment', icon: '✍️' },
        { id: 'l1_study',  text: 'Do a study session',      location: 'library',   activityId: 'deep_study', icon: '📚' },
        { id: 'l1_rest',   text: 'Take a good rest',        location: 'hostel',    activityId: 'sleep', icon: '🛏️' },
        { id: 'l1_club',   text: 'Join club practice',      location: 'club',      activityId: 'club_practice', icon: '🎭' }
      ]
    },
    {
      id: 2,
      name: 'Academic Pressure',
      weeks: 7,
      difficulty: 'normal',
      focus: 'Balance classes, assignments, and a bit of project work.',
      icon: '📘',
      tag: 'BALANCE',
      settings: {
        weeks: 7, subjects: 4, assignmentsPerWeek: 2, projects: 2,
        clubDutiesPerWeek: 1, examFrequency: 1, weeklyWorkload: 'normal', difficulty: 'normal'
      },
      extensions: 2,
      unlockText: 'Pass Level 1 to unlock.',
      goals: [
        { id: 'l2_class',  text: 'Attend a lecture',        location: 'classroom', activityId: 'attend_lecture', icon: '🎓' },
        { id: 'l2_assign', text: 'Finish an assignment',    location: 'library',   activityId: 'write_assignment', icon: '✍️' },
        { id: 'l2_plan',   text: 'Plan your week at hostel',location: 'hostel',    activityId: 'plan_week', icon: '🗓️' },
        { id: 'l2_team',   text: 'Do a team sync',          location: 'club',      activityId: 'team_sync', icon: '🤝' },
        { id: 'l2_exam',   text: 'Prepare for exam',        location: 'classroom', activityId: 'exam_prep', icon: '📝' }
      ]
    },
    {
      id: 3,
      name: 'The Breaking Point',
      weeks: 9,
      difficulty: 'hard',
      focus: 'Deadlines get tighter. Keep your energy up while finishing tasks.',
      icon: '⚡',
      tag: 'FOCUS',
      settings: {
        weeks: 9, subjects: 5, assignmentsPerWeek: 2, projects: 3,
        clubDutiesPerWeek: 2, examFrequency: 2, weeklyWorkload: 'heavy', difficulty: 'hard'
      },
      extensions: 2,
      unlockText: 'Pass Level 2 to unlock.',
      goals: [
        { id: 'l3_notes',  text: 'Review class notes',      location: 'classroom', activityId: 'review_notes', icon: '📖' },
        { id: 'l3_assign', text: 'Complete an assignment',  location: 'library',   activityId: 'write_assignment', icon: '✍️' },
        { id: 'l3_project',text: 'Work on project',         location: 'library',   activityId: 'project_work', icon: '🛠️' },
        { id: 'l3_rest',   text: 'Recharge at hostel',      location: 'hostel',    activityId: 'sleep', icon: '🛏️' },
        { id: 'l3_club',   text: 'Handle club duty',        location: 'club',      activityId: 'club_practice', icon: '🎭' }
      ]
    },
    {
      id: 4,
      name: 'Final Year Chaos',
      weeks: 12,
      difficulty: 'expert',
      focus: 'Projects, placement prep, and exams. Choose actions wisely.',
      icon: '🔥',
      tag: 'PRESSURE',
      settings: {
        weeks: 12, subjects: 5, assignmentsPerWeek: 2, projects: 4,
        clubDutiesPerWeek: 2, examFrequency: 2, weeklyWorkload: 'heavy', difficulty: 'expert'
      },
      extensions: 1,
      unlockText: 'Pass Level 3 to unlock.',
      goals: [
        { id: 'l4_exam',   text: 'Prep for an exam',        location: 'classroom', activityId: 'exam_prep', icon: '📝' },
        { id: 'l4_project',text: 'Push project work',       location: 'library',   activityId: 'project_work', icon: '🛠️' },
        { id: 'l4_study',  text: 'Deep study session',      location: 'library',   activityId: 'deep_study', icon: '📚' },
        { id: 'l4_rest',   text: 'Recover your energy',     location: 'hostel',    activityId: 'call_home', icon: '📞' },
        { id: 'l4_place',  text: 'Do placement prep',       location: 'club',      activityId: 'placement_prep', icon: '💼' }
      ]
    },
    {
      id: 5,
      name: 'Ultimate Semester',
      weeks: 15,
      difficulty: 'master',
      focus: 'The final challenge. Complete all 5 tasks before you burn out.',
      icon: '👑',
      tag: 'FINAL',
      settings: {
        weeks: 15, subjects: 6, assignmentsPerWeek: 3, projects: 5,
        clubDutiesPerWeek: 3, examFrequency: 2, weeklyWorkload: 'insane', difficulty: 'master'
      },
      extensions: 2,
      unlockText: 'Pass Level 4 to unlock.',
      goals: [
        { id: 'l5_class',  text: 'Attend a lecture',        location: 'classroom', activityId: 'attend_lecture', icon: '🎓' },
        { id: 'l5_assign', text: 'Finish an assignment',    location: 'library',   activityId: 'write_assignment', icon: '✍️' },
        { id: 'l5_project',text: 'Complete project work',   location: 'library',   activityId: 'project_work', icon: '🛠️' },
        { id: 'l5_rest',   text: 'Sleep and recover',       location: 'hostel',    activityId: 'sleep', icon: '🛏️' },
        { id: 'l5_club',   text: 'Lead club/team work',     location: 'club',      activityId: 'team_sync', icon: '🤝' }
      ]
    }
  ];

  SZ.levels = {
    all: LEVELS,
    get: function (id) { return LEVELS.find(l => l.id === Number(id)) || null; },
    next: function (id) { return LEVELS.find(l => l.id === Number(id) + 1) || null; },
    isUnlocked: function (progression, id) {
      return Number(id) === 1 || (progression && progression.unlockedLevels.includes(Number(id)));
    }
  };
})(window);
