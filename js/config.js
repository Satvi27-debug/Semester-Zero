/* SEMESTER ZERO — Core configuration, constants and cosmetic/data tables.
   Classic script attaching to window.SZ so the game runs over file:// and HTTP. */
(function (root) {
  'use strict';
  const SZ = root.SZ = root.SZ || {};

  const CONFIG = {
    SAVE_KEY: 'semester_zero_save_v2',
    SAVE_VERSION: 2,
    DAYS: ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'],
    DAY_SHORT: ['MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT', 'SUN'],
    SLOTS: ['Morning', 'Evening'],
    SLOTS_PER_DAY: 2,
    RESOURCE_ORDER: ['energy', 'focus', 'wellbeing', 'academic', 'project'],
    RESOURCES: {
      energy:    { label: 'Energy',    icon: '⚡', color: '#ffcf5c', desc: 'Physical stamina. Sleep and snacks restore it.' },
      focus:     { label: 'Focus',     icon: '✦', color: '#68d8ff', desc: 'Mental clarity needed for study and assignments.' },
      wellbeing: { label: 'Wellbeing', icon: '♥', color: '#ff7fa8', desc: 'Mental health. Protect it with rest and friends.' },
      academic:  { label: 'Academic',  icon: '★', color: '#9cf27a', desc: 'Course mastery built through lectures and study.' },
      project:   { label: 'Project',   icon: '◆', color: '#c79bff', desc: 'Practical, team and placement experience.' }
    },
    START_RESOURCES: { energy: 82, focus: 78, wellbeing: 82, academic: 20, project: 10 },
    DIFFICULTIES: {
      easy:   { label: 'Easy',   color: '#8be07a', workloadMul: 0.85, windowMul: 1.25, eventRate: 0.22, bossMul: 0.85 },
      normal: { label: 'Normal', color: '#73d2ff', workloadMul: 1.00, windowMul: 1.00, eventRate: 0.30, bossMul: 1.00 },
      hard:   { label: 'Hard',   color: '#ffc266', workloadMul: 1.18, windowMul: 0.85, eventRate: 0.38, bossMul: 1.15 },
      expert: { label: 'Expert', color: '#ff8a6b', workloadMul: 1.32, windowMul: 0.75, eventRate: 0.44, bossMul: 1.28 },
      master: { label: 'Master', color: '#ff6ea8', workloadMul: 1.45, windowMul: 0.70, eventRate: 0.50, bossMul: 1.40 }
    },
    WORKLOADS: {
      light:  { label: 'Light',  classesPerWeek: 3, freeBlocks: 3 },
      normal: { label: 'Normal', classesPerWeek: 4, freeBlocks: 2 },
      heavy:  { label: 'Heavy',  classesPerWeek: 6, freeBlocks: 1 },
      insane: { label: 'Insane', classesPerWeek: 8, freeBlocks: 0 }
    },
    SUBJECT_POOL: [
      { id: 'math',    name: 'Calculus II',        short: 'CALC', color: '#63c8ff' },
      { id: 'cs',      name: 'Data Structures',    short: 'DSA',  color: '#a78bfa' },
      { id: 'physics', name: 'Applied Physics',    short: 'PHY',  color: '#ffcb6b' },
      { id: 'english', name: 'Technical Writing',  short: 'ENG',  color: '#ff93a8' },
      { id: 'econ',    name: 'Microeconomics',     short: 'ECO',  color: '#8ce99a' },
      { id: 'design',  name: 'UI & Design',        short: 'UI',   color: '#f8a5ff' },
      { id: 'history', name: 'Modern History',     short: 'HIS',  color: '#ffab76' },
      { id: 'biology', name: 'Life Sciences',      short: 'BIO',  color: '#7ee6c4' }
    ],
    PROJECT_TITLES: [
      'Campus Navigation App', 'Smart Study Planner', 'Sensor Data Dashboard',
      'Accessibility Audit', 'Mini Game Jam Entry', 'Peer Tutoring Portal',
      'Energy Monitor', 'Club Membership Site', 'Chip Simulation', 'Community Survey'
    ],
    CLUB_TITLES: [
      'Design a club poster', 'Organize practice session', 'Run workshop booth',
      'Help with recruitment', 'Prepare demo showcase', 'Coordinate team roster',
      'Set up event stage', 'Write club newsletter'
    ],
    ASSIGNMENT_TITLES: [
      'Problem Set', 'Lab Report', 'Essay Draft', 'Case Study', 'Code Review',
      'Reading Response', 'Presentation Slides', 'Workbook Exercises', 'Research Summary'
    ],
    APPEARANCES: [
      { id: 'scholar',  name: 'Scholar',  desc: 'Neat hair, round glasses',      hair: 'cap',  accessory: 'glasses' },
      { id: 'athlete',  name: 'Athlete',  desc: 'Sporty bandana, energetic',    hair: 'spiky', accessory: 'band' },
      { id: 'dreamer',  name: 'Dreamer',  desc: 'Long flowing hair, headphones', hair: 'long', accessory: 'phones' },
      { id: 'rebel',    name: 'Rebel',    desc: 'Messy fringe, hoodie up',      hair: 'messy', accessory: 'hood' }
    ],
    PALETTES: [
      { id: 'sunrise',  name: 'Sunrise',  skin: '#f2c49b', hair: '#4a3228', top: '#e86f5a', bottom: '#3d4f73', accent: '#ffd166', locked: false },
      { id: 'ocean',    name: 'Ocean',    skin: '#d99e73', hair: '#232c3d', top: '#4b96d4', bottom: '#2b3957', accent: '#8ce9ff', locked: false },
      { id: 'forest',   name: 'Forest',   skin: '#f6d3b3', hair: '#7a4a2b', top: '#5cb47b', bottom: '#35534a', accent: '#d6f58c', locked: false },
      { id: 'berry',    name: 'Berry',    skin: '#a86c4d', hair: '#241c2e', top: '#c267a8', bottom: '#42355d', accent: '#ffb3d9', locked: false },
      { id: 'gold',     name: 'Golden Hour', skin: '#e8b78c', hair: '#5b3a1e', top: '#e6b84c', bottom: '#51443b', accent: '#fff0a8', locked: true, unlockBy: 'first_clear' },
      { id: 'midnight', name: 'Midnight', skin: '#c68e68', hair: '#1b1b2b', top: '#5b5fd0', bottom: '#22243c', accent: '#b8c4ff', locked: true, unlockBy: 'boss_slayer' },
      { id: 'mint',     name: 'Mint Chip', skin: '#f1c9a5', hair: '#c26a3c', top: '#67d4c4', bottom: '#3d5566', accent: '#e6fff8', locked: true, unlockBy: 'zen_master' }
    ],
    ARCHETYPES: [
      { id: 'balanced',    name: 'Balanced',       desc: 'Steady start, no penalties.',                       bonus: {} },
      { id: 'overachiever',name: 'Overachiever',   desc: '+8 Academic, -6 Wellbeing at semester start.',     bonus: { academic: 8, wellbeing: -6 } },
      { id: 'social',      name: 'Social Butterfly',desc: '+10 Wellbeing, +5 Project, -4 Focus.',              bonus: { wellbeing: 10, project: 5, focus: -4 } },
      { id: 'nightowl',    name: 'Night Owl',      desc: '+10 Focus, -8 Energy at semester start.',           bonus: { focus: 10, energy: -8 } }
    ],
    MAJORS: ['Computer Science', 'Business', 'Design', 'Engineering', 'Psychology', 'economics', 'Literature', 'Undeclared'].map(
      m => m === 'economics' ? 'Economics' : m
    ),
    ACHIEVEMENTS: [
      { id: 'first_steps',    name: 'First Steps',        desc: 'Complete your first semester.',                    icon: '🎓' },
      { id: 'first_clear',    name: 'Campus Legend',      desc: 'Earn a B or better on any level.',                 icon: '🏆' },
      { id: 'boss_slayer',    name: 'Deadline Slayer',    desc: 'Defeat 10 deadline bosses.',                       icon: '⚔️' },
      { id: 'perfect_week',   name: 'Flawless Week',      desc: 'Finish a week with every deadline complete.',      icon: '✨' },
      { id: 'zen_master',     name: 'Zen Master',         desc: 'Finish a semester with Wellbeing 80 or higher.',   icon: '🧘' },
      { id: 'planner',        name: 'Master Planner',     desc: 'Design and start a custom semester schedule.',    icon: '🗓️' },
      { id: 'all_rounder',    name: 'All-Rounder',        desc: 'Score 70+ in Academic, Project and Wellbeing.',   icon: '🌟' },
      { id: 'ultimate',       name: 'Ultimate Survivor',  desc: 'Complete Level 5 — Ultimate Semester.',           icon: '👑' }
    ],
    COSMETIC_UNLOCKS: {
      first_clear: 'gold',
      boss_slayer: 'midnight',
      zen_master: 'mint'
    },
    GRADES: [
      { min: 90, grade: 'S', label: 'Semester Legend', color: '#ffd166' },
      { min: 80, grade: 'A', label: 'Excellent Work',  color: '#9cf27a' },
      { min: 70, grade: 'B', label: 'Solid Survival',  color: '#73d2ff' },
      { min: 60, grade: 'C', label: 'Barely Made It',  color: '#ffc266' },
      { min: 45, grade: 'D', label: 'Rough Ride',      color: '#ff8a6b' },
      { min: 0,  grade: 'F', label: 'Burnt Out',       color: '#ff6ea8' }
    ],
    PASS_REQUIREMENT: { overall: 60, wellbeing: 20, deadlineRate: 45 },
    BUILDINGS: [
      { id: 'classroom', name: 'Classroom', subtitle: 'Lectures & Prep', color: '#f0b65d', roof: '#c96a4b',
        x: 36, y: 30, w: 132, h: 96, doorX: 102, doorY: 126, icon: '★' },
      { id: 'library',   name: 'Library',   subtitle: 'Study & Research', color: '#e8d8b0', roof: '#4e6ea3',
        x: 312, y: 30, w: 132, h: 96, doorX: 378, doorY: 126, icon: '▤' },
      { id: 'club',      name: 'Club Room', subtitle: 'Team & Club', color: '#e8a2c0', roof: '#9d5288',
        x: 36, y: 182, w: 132, h: 86, doorX: 102, doorY: 182, icon: '◆' },
      { id: 'hostel',    name: 'Hostel',    subtitle: 'Rest & Recovery', color: '#c7ddb5', roof: '#4f8a70',
        x: 312, y: 182, w: 132, h: 86, doorX: 378, doorY: 182, icon: '♥' }
    ],
    WORLD: { width: 480, height: 300, playerSpeed: 92, interactDist: 34 }
  };

  CONFIG.clamp = function (v, min, max) {
    return Math.max(min, Math.min(max, Math.round(v)));
  };

  CONFIG.gradeFor = function (score) {
    return CONFIG.GRADES.find(g => score >= g.min) || CONFIG.GRADES[CONFIG.GRADES.length - 1];
  };

  CONFIG.getPalette = function (id) {
    return CONFIG.PALETTES.find(p => p.id === id) || CONFIG.PALETTES[0];
  };

  CONFIG.getAppearance = function (id) {
    return CONFIG.APPEARANCES.find(a => a.id === id) || CONFIG.APPEARANCES[0];
  };

  SZ.config = CONFIG;
})(window);
