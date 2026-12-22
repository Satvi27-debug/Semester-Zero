/* SEMESTER ZERO — Campus location activities, resource costs and benefits. */
(function (root) {
  'use strict';
  const SZ = root.SZ = root.SZ || {};
  const C = SZ.config;

  const ACTIVITIES = [
    /* CLASSROOM */
    { id: 'attend_lecture', location: 'classroom', name: 'Attend Lecture', icon: '★',
      desc: 'Show up for class, take notes and build course mastery.',
      cost: { energy: 9, focus: 7 }, gain: { academic: 6 },
      effect: function (run, ctx) {
        const sched = run.schedule;
        const todayBlock = sched.weeklyTimetable[run.day].slots[run.slot];
        let bonus = 0;
        if (todayBlock.type === 'class') {
          const key = run.week + ':' + run.day + ':' + run.slot;
          bonus = 4;
          run.attendance.attended++;
          if (!run.attendedSlots.includes(key)) run.attendedSlots.push(key);
          ctx.notes.push('Scheduled lecture attended! +4 Academic');
          const related = sched.tasks.find(t => t.kind === 'exam' && t.subjectId === todayBlock.subjectId && t.status === 'pending');
          if (related) { related.prep++; ctx.notes.push('+1 Exam prep for ' + related.title); }
        }
        run.resources.academic = C.clamp(run.resources.academic + bonus * ctx.efficacy, 0, 100);
      } },
    { id: 'review_notes', location: 'classroom', name: 'Review Lecture Notes', icon: '▤',
      desc: 'Consolidate what you learned without burning out.',
      cost: { energy: 5, focus: 7 }, gain: { academic: 5, focus: 2 } },
    { id: 'exam_prep', location: 'classroom', name: 'Exam & Quiz Prep', icon: '✎',
      desc: 'Practice papers and revision. Weakens your next exam boss.',
      cost: { energy: 10, focus: 13 }, gain: { academic: 3 },
      targetKinds: ['exam'], targetLabel: 'Choose exam to prep for',
      defaultTarget: 'exam',
      effect: function (run, ctx) {
        const target = ctx.target;
        const units = (ctx.efficacy < 1 ? 1 : (run.resources.focus >= 65 ? 2 : 1));
        if (target) {
          target.prep += units;
          ctx.notes.push('+' + units + ' prep on ' + target.title + ' (boss weakened!)');
        } else {
          run.resources.academic = C.clamp(run.resources.academic + 4, 0, 100);
          ctx.notes.push('No exams pending — general revision +4 Academic');
        }
      } },
    { id: 'ask_professor', location: 'classroom', name: 'Ask the Professor', icon: '💬',
      desc: 'Clarify tricky concepts and get valuable guidance.',
      cost: { energy: 4, focus: 4 }, gain: { academic: 5, wellbeing: 3 } },

    /* LIBRARY */
    { id: 'deep_study', location: 'library', name: 'Deep Study Session', icon: '📚',
      desc: 'Focused study in the quiet zone. Big academic gains.',
      cost: { energy: 13, focus: 15 }, gain: { academic: 10 } },
    { id: 'write_assignment', location: 'library', name: 'Write Assignment', icon: '✍️',
      desc: 'Work directly on an assignment deadline.',
      cost: { energy: 11, focus: 13 }, gain: { academic: 2 },
      targetKinds: ['assignment'], targetLabel: 'Choose assignment',
      defaultTarget: 'assignment',
      effect: function (run, ctx) {
        const target = ctx.target;
        const units = ctx.efficacy < 1 ? 1 : (run.resources.focus >= 65 ? 2 : 1);
        if (target) {
          target.progress = Math.min(target.workRequired, target.progress + units);
          ctx.notes.push('+' + units + ' work on "' + target.title + '" (' + target.progress + '/' + target.workRequired + ')');
        } else {
          run.resources.academic = C.clamp(run.resources.academic + 5, 0, 100);
          ctx.notes.push('No assignments due — independent study +5 Academic');
        }
      } },
    { id: 'project_work', location: 'library', name: 'Work on Project', icon: '🛠️',
      desc: 'Push forward a project milestone with focused research.',
      cost: { energy: 12, focus: 12 }, gain: { project: 3 },
      targetKinds: ['milestone'], targetLabel: 'Choose project milestone',
      defaultTarget: 'milestone',
      effect: function (run, ctx) {
        const target = ctx.target;
        const units = ctx.efficacy < 1 ? 1 : (run.resources.focus >= 60 ? 2 : 1);
        if (target) {
          target.progress = Math.min(target.workRequired, target.progress + units);
          ctx.notes.push('+' + units + ' work on "' + target.title + '" (' + target.progress + '/' + target.workRequired + ')');
        } else {
          run.resources.project = C.clamp(run.resources.project + 5, 0, 100);
          ctx.notes.push('No milestones due — portfolio work +5 Project');
        }
      } },
    { id: 'mindful_read', location: 'library', name: 'Quiet Reading & Reset', icon: '🌿',
      desc: 'A calm break that restores focus and wellbeing.',
      cost: {}, gain: { focus: 9, wellbeing: 7, energy: 3 } },

    /* HOSTEL */
    { id: 'sleep', location: 'hostel', name: 'Sleep / Power Nap', icon: '🛏️',
      desc: 'The most underrated student strategy. Restores energy and clears your head.',
      cost: {}, gain: { energy: 28, focus: 8, wellbeing: 10 } },
    { id: 'call_home', location: 'hostel', name: 'Video Call Home', icon: '📞',
      desc: 'Recharge emotionally with family.',
      cost: { energy: 4 }, gain: { wellbeing: 13, focus: 2 } },
    { id: 'plan_week', location: 'hostel', name: 'Organize & Plan', icon: '🗓️',
      desc: 'Tidy your desk and plan ahead. Prepares you for your nearest deadline.',
      cost: { focus: 4 }, gain: { focus: 10, wellbeing: 3 },
      effect: function (run, ctx) {
        const next = SZ.schedule.upcoming(run.schedule, run.week, run.day, run.slot, 1)[0];
        if (next) {
          next.prep++;
          ctx.notes.push('+1 preparation for "' + next.title + '"');
        }
      } },
    { id: 'snack_chat', location: 'hostel', name: 'Snack & Roommate Chat', icon: '🍕',
      desc: 'Food and low-stakes conversation do wonders.',
      cost: { focus: 2 }, gain: { energy: 10, wellbeing: 8 } },

    /* CLUB ROOM */
    { id: 'club_practice', location: 'club', name: 'Club Practice', icon: '🎭',
      desc: 'Work on a club responsibility and enjoy the team.',
      cost: { energy: 11, focus: 4 }, gain: { wellbeing: 5, project: 3 },
      targetKinds: ['club'], targetLabel: 'Choose club duty',
      defaultTarget: 'club',
      effect: function (run, ctx) {
        const target = ctx.target;
        const units = ctx.efficacy < 1 ? 1 : 2;
        if (target) {
          target.progress = Math.min(target.workRequired, target.progress + units);
          ctx.notes.push('+' + units + ' work on "' + target.title + '" (' + target.progress + '/' + target.workRequired + ')');
        } else {
          run.resources.project = C.clamp(run.resources.project + 5, 0, 100);
          ctx.notes.push('No club duties pending — +5 Project');
        }
      } },
    { id: 'team_sync', location: 'club', name: 'Team Project Sync', icon: '🤝',
      desc: 'Coordinate with teammates. Great for project milestones.',
      cost: { energy: 10, focus: 10 }, gain: { project: 5, wellbeing: 3 },
      targetKinds: ['milestone'], targetLabel: 'Choose milestone to sync on',
      defaultTarget: 'milestone',
      effect: function (run, ctx) {
        const target = ctx.target;
        if (target) {
          target.progress = Math.min(target.workRequired, target.progress + 1);
          ctx.notes.push('+1 work on "' + target.title + '" via teamwork');
        } else {
          ctx.notes.push('Team alignment: +5 Project');
        }
      } },
    { id: 'placement_prep', location: 'club', name: 'Placement & Portfolio Prep', icon: '💼',
      desc: 'Build your resume, portfolio and interview skills.',
      cost: { energy: 9, focus: 12 }, gain: { project: 8, academic: 2 } },
    { id: 'club_hangout', location: 'club', name: 'Club Hangout', icon: '🎶',
      desc: 'Unwind with friends between responsibilities.',
      cost: { energy: 4 }, gain: { wellbeing: 11, project: 2 } }
  ];

  const byId = {};
  ACTIVITIES.forEach(a => { byId[a.id] = a; });

  function forLocation(locationId) {
    return ACTIVITIES.filter(a => a.location === locationId);
  }

  function get(id) { return byId[id] || null; }

  function applyResources(resources, cost, gain) {
    let efficacy = 1;
    let burntOut = false;
    Object.keys(cost || {}).forEach(k => {
      if ((resources[k] || 0) < cost[k] * 0.5) { efficacy = 0.6; burntOut = true; }
    });
    Object.keys(cost || {}).forEach(k => {
      resources[k] = C.clamp(resources[k] - cost[k], 0, 100);
    });
    Object.keys(gain || {}).forEach(k => {
      resources[k] = C.clamp(resources[k] + gain[k] * efficacy, 0, 100);
    });
    if (burntOut) {
      resources.wellbeing = C.clamp(resources.wellbeing - 3, 0, 100);
    }
    return { efficacy: efficacy, burntOut: burntOut };
  }

  function runActivity(run, activityId, targetTaskId) {
    const act = get(activityId);
    if (!act) return null;
    const ctx = { notes: [], efficacy: 1, burntOut: false, target: null };

    if (act.targetKinds) {
      const pool = run.schedule.tasks.filter(t => act.targetKinds.includes(t.kind) && t.status === 'pending');
      ctx.target = targetTaskId ? pool.find(t => t.id === targetTaskId) : (pool[0] || null);
      if (!ctx.target && act.defaultTarget) {
        /* Fallback: prep/practice on the nearest boss if no exact kind is pending. */
        const fallback = SZ.schedule.upcoming(run.schedule, run.week, run.day, run.slot, 1)[0];
        if (fallback) ctx.target = null;
      }
    }

    const eff = applyResources(run.resources, act.cost, act.gain);
    ctx.efficacy = eff.efficacy;
    ctx.burntOut = eff.burntOut;
    if (eff.burntOut) ctx.notes.push('Low reserves — reduced effectiveness (-3 Wellbeing).');

    if (typeof act.effect === 'function') act.effect(run, ctx);

    run.stats.actions++;
    if (eff.burntOut) run.stats.burnoutActions++;
    return {
      title: act.name,
      icon: act.icon,
      notes: ctx.notes,
      cost: act.cost || {},
      gain: act.gain || {},
      efficacy: eff.efficacy
    };
  }

  SZ.activities = {
    all: ACTIVITIES,
    forLocation: forLocation,
    get: get,
    run: runActivity,
    applyResources: applyResources
  };
})(window);
