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
      focus: 'Basic student responsibilities, simple assignments and introductory examinations.',
      icon: '🌱',
      tag: 'START HERE',
      settings: {
        weeks: 5, subjects: 3, assignmentsPerWeek: 1, projects: 1,
        clubDutiesPerWeek: 1, examFrequency: 1, weeklyWorkload: 'light', difficulty: 'easy'
      },
      extensions: 3,
      unlockText: 'Begin your campus journey.'
    },
    {
      id: 2,
      name: 'Academic Pressure',
      weeks: 7,
      difficulty: 'normal',
      focus: 'Overlapping deadlines, multiple subjects and group projects.',
      icon: '📘',
      tag: 'OVERLAP',
      settings: {
        weeks: 7, subjects: 4, assignmentsPerWeek: 2, projects: 2,
        clubDutiesPerWeek: 1, examFrequency: 1, weeklyWorkload: 'normal', difficulty: 'normal'
      },
      extensions: 2,
      unlockText: 'Pass Level 1 with an Overall Score of 60+.'
    },
    {
      id: 3,
      name: 'The Breaking Point',
      weeks: 9,
      difficulty: 'hard',
      focus: 'Multiple projects, extracurricular responsibilities and tighter deadlines.',
      icon: '⚡',
      tag: 'TIGHT DEADLINES',
      settings: {
        weeks: 9, subjects: 5, assignmentsPerWeek: 2, projects: 3,
        clubDutiesPerWeek: 2, examFrequency: 2, weeklyWorkload: 'heavy', difficulty: 'hard'
      },
      extensions: 2,
      unlockText: 'Pass Level 2 with an Overall Score of 60+.'
    },
    {
      id: 4,
      name: 'Final Year Chaos',
      weeks: 12,
      difficulty: 'expert',
      focus: 'Major projects, placement preparation, examinations and personal responsibilities.',
      icon: '🔥',
      tag: 'PLACEMENT SEASON',
      settings: {
        weeks: 12, subjects: 5, assignmentsPerWeek: 2, projects: 4,
        clubDutiesPerWeek: 2, examFrequency: 2, weeklyWorkload: 'heavy', difficulty: 'expert'
      },
      extensions: 1,
      unlockText: 'Pass Level 3 with an Overall Score of 60+.'
    },
    {
      id: 5,
      name: 'Ultimate Semester',
      weeks: 15,
      difficulty: 'master',
      focus: 'A demanding but fair combination of all previous mechanics.',
      icon: '👑',
      tag: 'FINAL BOSS',
      settings: {
        weeks: 15, subjects: 6, assignmentsPerWeek: 3, projects: 5,
        clubDutiesPerWeek: 3, examFrequency: 2, weeklyWorkload: 'insane', difficulty: 'master'
      },
      extensions: 2,
      unlockText: 'Pass Level 4 with an Overall Score of 60+.'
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
