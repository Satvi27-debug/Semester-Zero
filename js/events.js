/* SEMESTER ZERO — Student-life random events with meaningful, visible choices.
   Event selection avoids repeats within a single run. */
(function (root) {
  'use strict';
  const SZ = root.SZ = root.SZ || {};

  const EVENTS = [
    {
      id: 'friends_notes', icon: '📝', tag: 'FRIENDS',
      title: 'Friends Need Your Notes',
      text: 'Your study group missed today\'s lecture and begs for your notes before dinner.',
      choices: [
        { label: 'Share your notes generously', effects: { focus: -6, wellbeing: +9, academic: +3 }, note: 'Good karma, less private study time.' },
        { label: 'Study together for an hour', effects: { energy: -10, focus: -5, academic: +7, wellbeing: +5 }, note: 'Everyone learns, you spend stamina.' },
        { label: 'Politely say no', effects: { focus: +4, wellbeing: -5 }, note: 'Protect your focus, strain the friendship a little.' }
      ]
    },
    {
      id: 'group_conflict', icon: '💥', tag: 'TEAMWORK',
      title: 'Group Project Conflict',
      text: 'Two teammates are arguing over the design and the deadline is creeping closer.',
      choices: [
        { label: 'Mediate calmly', effects: { energy: -8, wellbeing: -4, project: +6 }, taskProgress: { kind: 'milestone', amount: 1 }, note: 'Advances your next project milestone.' },
        { label: 'Take charge and do the work', effects: { energy: -16, focus: -8, wellbeing: -8, project: +10 }, taskProgress: { kind: 'milestone', amount: 2 }, note: 'Big progress, heavy personal cost.' },
        { label: 'Stay out of it', effects: { wellbeing: +5, project: -5 }, note: 'Keep the peace, risk the deliverable.' }
      ]
    },
    {
      id: 'surprise_assignment', icon: '📩', tag: 'ACADEMIC',
      title: 'Unexpected Assignment',
      text: 'A professor just dropped a surprise assignment with a deadline in two days.',
      choices: [
        { label: 'Add it to the planner', effects: { focus: -3, wellbeing: -3 }, dynamicTask: 'assignment', note: 'New deadline added in 2 days.' },
        { label: 'Start it right now', effects: { energy: -12, focus: -12, academic: +5 }, dynamicTask: 'assignment', dynamicStart: 1, note: 'New deadline added, with 1 unit already done.' },
        { label: 'Ask to opt out', effects: { academic: -6, wellbeing: +4 }, note: 'No new task, small academic hit.' }
      ]
    },
    {
      id: 'club_invite', icon: '🎪', tag: 'CLUB',
      title: 'Club Event Invitation',
      text: 'The club is putting on an event tonight and needs a hand with setup.',
      choices: [
        { label: 'Show up and help', effects: { energy: -12, wellbeing: +10, project: +7 }, taskProgress: { kind: 'club', amount: 1 }, note: 'Progress on a club duty.' },
        { label: 'Help remotely with design', effects: { focus: -6, project: +5, wellbeing: +3 }, note: 'Lighter cost, smaller reward.' },
        { label: 'Skip and recharge', effects: { energy: +8, wellbeing: +3, project: -4 }, note: 'Rest wins this round.' }
      ]
    },
    {
      id: 'phone_distract', icon: '📱', tag: 'DISTRACTION',
      title: 'Twenty Notifications at Once',
      text: 'Group chats, campus alerts and endless reels are fighting for your attention.',
      choices: [
        { label: 'Doomscroll for a bit', effects: { focus: -12, energy: -5, wellbeing: +7 }, note: 'Relaxing, but your brain feels foggy.' },
        { label: 'Enable Do Not Disturb', effects: { focus: +10, wellbeing: +4 }, note: 'A rare moment of silence.' },
        { label: 'Reply to the important ones', effects: { focus: -5, wellbeing: +5 }, note: 'Stay connected without spiralling.' }
      ]
    },
    {
      id: 'poor_sleep', icon: '😴', tag: 'RECOVERY',
      title: 'Roommate Partied All Night',
      text: 'You barely slept and today feels like walking through wet cement.',
      choices: [
        { label: 'Take a power nap', effects: { energy: +16, wellbeing: +6, focus: +5 }, note: 'Recover before the day gets worse.' },
        { label: 'Power through anyway', effects: { energy: -12, focus: -8, academic: +6, wellbeing: -8 }, note: 'Grit it out for extra progress.' },
        { label: 'Talk to your roommate', effects: { energy: -4, wellbeing: +9, focus: +3 }, note: 'Set a boundary, feel better.' }
      ]
    },
    {
      id: 'surprise_test', icon: '❓', tag: 'EXAM',
      title: 'Surprise Quiz Announced',
      text: 'The professor announces a quiz for the end of the week. No one saw it coming.',
      choices: [
        { label: 'Cram right away', effects: { energy: -12, focus: -12, academic: +6 }, dynamicTask: 'quiz', dynamicStart: 1, note: 'New exam in 3 days, with 1 prep done.' },
        { label: 'Make a quick study plan', effects: { focus: -4, wellbeing: +3 }, dynamicTask: 'quiz', note: 'New exam in 3 days. Plan calmly.' },
        { label: 'Hope for the best', effects: { academic: -7, wellbeing: +3 }, note: 'No prep, no panic.' }
      ]
    },
    {
      id: 'family_call', icon: '📞', tag: 'FAMILY',
      title: 'Family Responsibilities',
      text: 'Home needs a favour and a long call. Campus life suddenly feels far away.',
      choices: [
        { label: 'Call home properly', effects: { wellbeing: +14, energy: -7, focus: -5 }, note: 'Worth it for the connection.' },
        { label: 'Send a quick message', effects: { wellbeing: +5, focus: -2 }, note: 'A small gesture that helps.' },
        { label: 'Stay focused on deadlines', effects: { focus: +5, academic: +4, wellbeing: -8 }, note: 'Duty over family time.' }
      ]
    },
    {
      id: 'roommate_dishes', icon: '🍽️', tag: 'HOSTEL',
      title: 'The Dish Mountain',
      text: 'The sink has become an archaeological site and everyone is pretending not to see it.',
      choices: [
        { label: 'Wash the dishes', effects: { energy: -8, wellbeing: +9 }, note: 'A cleaner room, calmer mind.' },
        { label: 'Make a chore rota', effects: { focus: -3, wellbeing: +8 }, note: 'Solve it once and for all.' },
        { label: 'Step over it', effects: { energy: +4, wellbeing: -7 }, note: 'Save energy, live with the smell.' }
      ]
    },
    {
      id: 'cafeteria', icon: '🍜', tag: 'DAILY LIFE',
      title: 'Cafeteria Chaos',
      text: 'The lunch queue is out the door and your next deadline is looming.',
      choices: [
        { label: 'Grab a quick snack', effects: { energy: +12, focus: +2 }, note: 'Fast fuel for the afternoon.' },
        { label: 'Review flashcards in line', effects: { academic: +6, energy: -6, focus: -5 }, note: 'Multitasking at a cost.' },
        { label: 'Skip the meal', effects: { energy: -12, focus: +4, wellbeing: -4 }, note: 'Save time, run on empty.' }
      ]
    },
    {
      id: 'lost_notes', icon: '🗂️', tag: 'ACADEMIC',
      title: 'Lost Lecture Notes',
      text: 'Your notebook has vanished. You have a vague memory of where you left it.',
      choices: [
        { label: 'Rewrite from memory', effects: { energy: -9, focus: -10, academic: +8 }, note: 'Reconstructing actually helps retention.' },
        { label: 'Borrow from a classmate', effects: { wellbeing: -4, academic: +5 }, note: 'Quick fix, small social awkwardness.' },
        { label: 'Let it go', effects: { wellbeing: +4, academic: -5 }, note: 'Not worth the stress today.' }
      ]
    },
    {
      id: 'motivation', icon: '🔥', tag: 'MOMENTUM',
      title: 'Unexpected Motivation Surge',
      text: 'You suddenly feel unstoppable. What do you pour this energy into?',
      choices: [
        { label: 'Deep focus study sprint', effects: { energy: -10, academic: +12, focus: +4 }, note: 'Ride the wave on coursework.' },
        { label: 'Attack an upcoming deadline', effects: { energy: -10, focus: -6 }, taskProgress: { kind: 'anyBoss', amount: 2 }, note: 'Big progress on your nearest deadline.' },
        { label: 'Spread the good mood', effects: { wellbeing: +12, project: +4 }, note: 'Boost morale across the floor.' }
      ]
    },
    {
      id: 'rainy_day', icon: '🌧️', tag: 'WEATHER',
      title: 'Monsoon Downpour',
      text: 'Rain hammers the campus roofs. The paths are puddles and the quad is empty.',
      choices: [
        { label: 'Stay cozy and read', effects: { energy: +9, focus: +9, wellbeing: +7 }, note: 'A gentle, restorative block.' },
        { label: 'Brave the rain for the library', effects: { energy: -11, academic: +9, focus: +3 }, note: 'Dedication pays off.' },
        { label: 'Sketch by the window', effects: { wellbeing: +11, focus: +4, project: +3 }, note: 'Creativity needs rainy days.' }
      ]
    },
    {
      id: 'placement_mail', icon: '💼', tag: 'CAREER',
      title: 'Placement Drive Announcement',
      text: 'Recruiters are coming to campus. Your resume is... technically a file on your desktop.',
      choices: [
        { label: 'Polish your resume now', effects: { focus: -10, energy: -7, project: +9 }, note: 'Invest in your future self.' },
        { label: 'Attend the info session', effects: { energy: -7, project: +6, academic: +3 }, note: 'Learn what recruiters want.' },
        { label: 'Deal with it next week', effects: { wellbeing: +5, project: -3 }, note: 'Tomorrow\'s problem.' }
      ]
    },
    {
      id: 'peer_tutoring', icon: '🧑‍🏫', tag: 'FRIENDS',
      title: 'Freshman Asks for Tutoring',
      text: 'A first-year student is stuck on the basics and asks if you can spare some time.',
      choices: [
        { label: 'Help them out', effects: { energy: -9, focus: -5, wellbeing: +11, academic: +6 }, note: 'Teaching is the best revision.' },
        { label: 'Point them to the study group', effects: { wellbeing: +4, focus: +2 }, note: 'A kind pointer, low cost.' },
        { label: 'Decline politely', effects: { focus: +6, wellbeing: -5 }, note: 'Protect your own workload.' }
      ]
    },
    {
      id: 'club_crunch', icon: '🎨', tag: 'CLUB',
      title: 'Club Needs a Last-Minute Hero',
      text: 'The showcase is nearly here and the club is short one pair of hands.',
      choices: [
        { label: 'Jump in', effects: { energy: -13, wellbeing: +7, project: +8 }, taskProgress: { kind: 'club', amount: 1 }, note: 'Progress on a club duty.' },
        { label: 'Delegate to the team', effects: { wellbeing: +2, project: +3 }, taskProgress: { kind: 'club', amount: 1 }, note: 'Teamwork gets it done.' },
        { label: 'Take the night off', effects: { energy: +10, wellbeing: +6, project: -5 }, note: 'Burnout is real.' }
      ]
    },
    {
      id: 'late_night_idea', icon: '💡', tag: 'CREATIVITY',
      title: 'A Brilliant Late-Night Idea',
      text: 'A project idea hits you out of nowhere. It might actually be genius.',
      choices: [
        { label: 'Prototype it immediately', effects: { energy: -12, focus: -10, project: +12 }, taskProgress: { kind: 'milestone', amount: 1 }, note: 'Progress on a project milestone.' },
        { label: 'Write it down for later', effects: { focus: +4, project: +4, wellbeing: +3 }, note: 'Capture the spark without the cost.' },
        { label: 'Sleep on it', effects: { energy: +14, wellbeing: +8 }, note: 'Rest is often the best idea.' }
      ]
    },
    {
      id: 'campus_fest', icon: '🎶', tag: 'CAMPUS',
      title: 'Campus Fest Day',
      text: 'Music, food stalls and games fill the quad. Deadlines are also filling your planner.',
      choices: [
        { label: 'Enjoy the fest', effects: { energy: -8, wellbeing: +15, project: +3 }, note: 'Memories matter too.' },
        { label: 'Volunteer at the booth', effects: { energy: -11, wellbeing: +9, project: +9 }, taskProgress: { kind: 'club', amount: 1 }, note: 'Fun and productive.' },
        { label: 'Study in a quiet corner', effects: { focus: -6, academic: +9, wellbeing: -6 }, note: 'Miss out, get ahead.' }
      ]
    },
    {
      id: 'imposter', icon: '🌫️', tag: 'WELLBEING',
      title: 'Imposter Syndrome Hits',
      text: 'Everyone else seems to have it figured out. Your brain disagrees.',
      choices: [
        { label: 'Talk to a mentor', effects: { wellbeing: +13, focus: +6 }, note: 'Perspective helps more than you expect.' },
        { label: 'Double down on studying', effects: { energy: -10, focus: -8, academic: +9, wellbeing: -5 }, note: 'Work through the doubt.' },
        { label: 'Take a proper break', effects: { energy: +10, wellbeing: +9 }, note: 'Rest is not quitting.' }
      ]
    }
  ];

  const byId = {};
  EVENTS.forEach(e => { byId[e.id] = e; });

  function pickUnseen(seenIds, rng) {
    const seen = new Set(seenIds || []);
    let pool = EVENTS.filter(e => !seen.has(e.id));
    if (!pool.length) pool = EVENTS.slice();
    return rng ? rng.pick(pool) : pool[Math.floor(Math.random() * pool.length)];
  }

  function get(id) { return byId[id] || null; }

  SZ.events = {
    all: EVENTS,
    get: get,
    pickUnseen: pickUnseen
  };
})(window);
