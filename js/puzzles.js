/* SEMESTER ZERO — Timed task puzzles (deterministic per level/goal/attempt). */
(function (root) {
  'use strict';
  const SZ = root.SZ = root.SZ || {};

  function makeRng(levelId, goalId, attempt) {
    let seed = (Number(levelId) || 1) * 10007 + (Number(attempt) || 1) * 97;
    const s = String(goalId || 'g');
    for (let i = 0; i < s.length; i++) seed += s.charCodeAt(i) * (i + 3);
    return SZ.rng.create(seed >>> 0);
  }
  function rnd(rng, min, max) { return rng.next() * (max - min) + min; }
  function int(rng, min, max) { return Math.floor(rnd(rng, min, max + 1)); }
  function pick(rng, arr) { return arr[Math.floor(rng.next() * arr.length)]; }
  function shuffle(rng, arr) { return rng.shuffle(arr); }

  function mathQuiz(levelId, goalId, attempt, opts) {
    opts = opts || {};
    const rng = makeRng(levelId, goalId, attempt);
    const hard = Math.min(5, Math.max(1, levelId || 1));
    const maxN = 8 + hard * 8;
    const maxMul = 3 + hard * 2;
    const ops = ['+', '-', '*', '/'];
    const qs = [];
    for (let i = 0; i < 4; i++) {
      const op = ops[i % 4];
      let a, b, ans, display;
      if (op === '+') {
        a = int(rng, 2, maxN); b = int(rng, 2, maxN); ans = a + b;
        display = a + ' + ' + b;
      } else if (op === '-') {
        a = int(rng, 8, maxN + 12); b = int(rng, 1, a); ans = a - b;
        display = a + ' - ' + b;
      } else if (op === '*') {
        a = int(rng, 2, maxMul); b = int(rng, 2, maxMul); ans = a * b;
        display = a + ' × ' + b;
      } else {
        b = int(rng, 2, maxMul); ans = int(rng, 2, maxMul); a = b * ans;
        display = a + ' ÷ ' + b;
      }
      qs.push({ prompt: display + ' = ?', answer: String(ans) });
    }
    return {
      kind: 'math_quiz',
      title: opts.title || 'Quick Math Check',
      description: opts.description || 'Solve 4 quick questions before time runs out. Get at least 3 correct to pass.',
      timeLimit: opts.timeLimit || 30,
      passScore: 3,
      total: 4,
      questions: shuffle(rng, qs)
    };
  }

  function orderPuzzle(levelId, goalId, attempt, spec) {
    const rng = makeRng(levelId, goalId, attempt);
    const sourceItems = (spec.levelItems && spec.levelItems[Math.min(5, Math.max(1, Number(levelId) || 1)) - 1]) || spec.items;
    const items = sourceItems.slice();
    const shuffled = shuffle(rng, items);
    if (shuffled.every((v, i) => v === items[i]) && shuffled.length > 1) {
      const t = shuffled[0]; shuffled[0] = shuffled[1]; shuffled[1] = t;
    }
    return {
      kind: 'order',
      title: spec.title,
      description: spec.description || 'Arrange the steps in the correct order using the arrows.',
      timeLimit: spec.timeLimit || 30,
      passScore: items.length,
      total: items.length,
      items: shuffled,
      answer: items
    };
  }

  function choicePuzzle(levelId, goalId, attempt, spec) {
    const rng = makeRng(levelId, goalId, attempt);
    return {
      kind: 'choice',
      title: spec.title,
      description: spec.description || 'Pick the best answer.',
      timeLimit: spec.timeLimit || 25,
      passScore: 1,
      total: 1,
      prompt: spec.prompt,
      options: shuffle(rng, spec.options),
      answer: spec.answer
    };
  }


  function levelTime(levelId) {
    return Number(levelId) === 1 ? 60 : Number(levelId) === 2 ? 45 : 30;
  }

  function scramblePuzzle(levelId, goalId, attempt) {
    const rng = makeRng(levelId, goalId, attempt);
    const bank = [
      ['CAMPUS', 'A place where students learn and meet.'],
      ['FOCUS', 'Pay attention to one important task.'],
      ['PROJECT', 'A planned piece of work built to solve a problem.'],
      ['DEADLINE', 'The final time to submit work.'],
      ['TEAMWORK', 'People working together toward a shared goal.'],
      ['REVISION', 'Studying material again to remember it.'],
      ['RESEARCH', 'Finding and checking information.'],
      ['ROUTINE', 'A repeated set of helpful actions.']
    ];
    const item = pick(rng, bank);
    const letters = item[0].split('');
    let scrambled = letters.slice();
    for (let i=0;i<8;i++) {
      const a=int(rng,0,scrambled.length-1), b=int(rng,0,scrambled.length-1);
      [scrambled[a],scrambled[b]]=[scrambled[b],scrambled[a]];
    }
    if (scrambled.join('') === item[0]) scrambled.reverse();
    return { kind:'scramble', title:'Word Jumble', description:'Unscramble the letters to find the campus word.', timeLimit:levelTime(levelId), prompt:item[1], letters:scrambled, answer:item[0] };
  }

  function sequencePuzzle(levelId, goalId, attempt) {
    const rng=makeRng(levelId,goalId,attempt);
    const icons=['🍀','⭐','📘','🎯','🔔','💎'];
    const length=Math.min(7,3+Number(levelId));
    const answer=Array.from({length},()=>pick(rng,icons));
    return { kind:'sequence', title:'Memory Flash', description:'Memorise the symbol sequence, then enter it in the same order.', timeLimit:levelTime(levelId), sequence:answer, options:shuffle(rng,icons.slice()) };
  }

  function patternPuzzle(levelId, goalId, attempt) {
    const rng = makeRng(levelId, goalId, attempt);
    const banks = [
      [
        { prompt: 'What comes next? 2, 4, 6, 8, ?', answer: '10', options: ['9','10','12','14'] },
        { prompt: 'What comes next? 5, 10, 15, 20, ?', answer: '25', options: ['22','25','30','35'] },
        { prompt: 'Complete the pattern: A, C, E, G, ?', answer: 'I', options: ['H','I','J','K'] },
        { prompt: 'What comes next? 1, 3, 5, 7, ?', answer: '9', options: ['8','9','10','11'] }
      ],
      [
        { prompt: 'What comes next? 3, 6, 12, 24, ?', answer: '48', options: ['30','36','48','42'] },
        { prompt: 'What comes next? 4, 9, 16, 25, ?', answer: '36', options: ['30','32','36','49'] },
        { prompt: 'Complete the pattern: B, E, H, K, ?', answer: 'N', options: ['M','N','O','P'] },
        { prompt: 'What comes next? 2, 5, 11, 23, ?', answer: '47', options: ['35','45','47','49'] }
      ],
      [
        { prompt: 'What comes next? 1, 4, 9, 16, 25, ?', answer: '36', options: ['30','35','36','49'] },
        { prompt: 'What comes next? 2, 6, 12, 20, 30, ?', answer: '42', options: ['36','40','42','44'] },
        { prompt: 'Complete the pattern: Z, W, T, Q, ?', answer: 'N', options: ['O','N','M','L'] },
        { prompt: 'What comes next? 7, 14, 28, 56, ?', answer: '112', options: ['98','108','112','116'] }
      ]
    ];
    const bank = banks[Math.min(2, Math.max(0, Number(levelId || 1) - 1))];
    const item = pick(rng, bank);
    const options = shuffle(rng, item.options.slice());
    // Guard against malformed banks: the correct answer must occur exactly once.
    if (options.filter(v => v === item.answer).length !== 1) throw new Error('Invalid pattern puzzle answer/options');
    return {
      kind: 'pattern', title: 'Pattern Detective',
      description: 'Find the rule, then select the one correct answer before time runs out.',
      timeLimit: levelTime(levelId), prompt: item.prompt,
      options: options, answer: item.answer, total: 1, passScore: 1
    };
  }

  function quickChoicePuzzle(levelId, goalId, attempt) {
    const rng=makeRng(levelId,goalId,attempt);
    const specs=[
      {prompt:'Your project demo is tomorrow. What should you do first?',options:['Test the core flow and fix blockers','Add unrelated features','Ignore the demo','Delete the documentation'],answer:'Test the core flow and fix blockers'},
      {prompt:'You have two deadlines today. What is the smartest move?',options:['Prioritise by urgency and impact','Do the easiest task only','Wait until night','Skip both'],answer:'Prioritise by urgency and impact'},
      {prompt:'A teammate is stuck. What helps the team most?',options:['Ask what is blocking them and agree on help','Blame them','Hide the issue','Do nothing'],answer:'Ask what is blocking them and agree on help'}
    ];
    const item=pick(rng,specs);
    return {kind:'choice',title:'Quick Decision',description:'Choose the strongest response before time runs out.',timeLimit:levelTime(levelId),prompt:item.prompt,options:shuffle(rng,item.options.slice()),answer:item.answer};
  }

  const SPECS = {
    attend_lecture: (L, g, a) => mathQuiz(L, g, a, { title: 'Class Math Check' }),
    deep_study: (L, g, a) => mathQuiz(L, g, a, { title: 'Study Math Check' }),
    exam_prep: (L, g, a) => mathQuiz(L + 1, g, a, {
      title: 'Exam Warm-up Math',
      description: 'Solve 4 quick math questions. Get at least 3 correct to pass.',
      timeLimit: 30
    }),
    placement_prep: (L, g, a) => mathQuiz(L + 1, g, a, {
      title: 'Aptitude Quick Test',
      description: 'Placement warm-up: solve 4 basic math questions. Get at least 3 correct.',
      timeLimit: 30
    }),
    review_notes: (L, g, a) => orderPuzzle(L, g, a, {
      title: 'Quick Revision Plan',
      description: 'Arrange an effective revision session from start to finish.',
      timeLimit: 30,
      items: ['Review the lecture topic', 'Recall key ideas', 'Check gaps in understanding', 'Summarise the notes'],
      levelItems: [
        ['Review the lecture topic', 'Recall key ideas', 'Check gaps in understanding', 'Summarise the notes'],
        ['Choose the topic', 'Recall key ideas', 'Check the notes', 'Practise questions', 'Summarise mistakes'],
        ['Set a revision target', 'Recall concepts without notes', 'Check gaps', 'Practise questions', 'Correct mistakes', 'Write a short summary'],
        ['Set measurable revision goals', 'Recall concepts from memory', 'Compare recall with notes', 'Practise mixed questions', 'Analyse errors', 'Revisit weak concepts', 'Create a summary sheet'],
        ['Define learning objectives', 'Attempt active recall', 'Audit gaps against notes', 'Solve mixed and timed questions', 'Classify errors by cause', 'Relearn weak concepts', 'Retest without notes', 'Create a concise revision guide']
      ]
    }),
    call_home: (L, g, a) => choicePuzzle(L, g, a, {
      title: 'Healthy Check-in',
      description: 'Pick the best balanced response.',
      prompt: 'Your family asks how college is going. What is the best response?',
      options: ['Be honest: share one win and one challenge', 'Say nothing and hang up', 'Pretend everything is perfect', 'Only complain nonstop'],
      answer: 'Be honest: share one win and one challenge',
      timeLimit: 25
    }),
    write_assignment: (L, g, a) => orderPuzzle(L, g, a, {
      title: "Assignment Plan",
      description: "Arrange the steps in the correct order to finish your assignment.",
      timeLimit: 30,
      items: ["Read the assignment question", "Research and collect key points", "Write the first draft", "Check and submit"],
      levelItems: [
        ["Read the assignment question", "Research and collect key points", "Write the first draft", "Check and submit"],
        ["Read the brief", "Research reliable sources", "Create an outline", "Write the draft", "Proofread and submit"],
        ["Analyse requirements", "Research sources", "Create a detailed outline", "Write the main sections", "Review against the rubric", "Submit the final work"],
        ["Break down the rubric", "Research and verify sources", "Build a structured outline", "Draft each section", "Edit for clarity and accuracy", "Run a final compliance check", "Submit before the deadline"],
        ["Interpret the brief", "Define evaluation criteria", "Research and validate evidence", "Build a detailed outline", "Draft and support every claim", "Peer review and revise", "Proofread and verify citations", "Submit the final version"]
      ]
    }),
    project_work: (L, g, a) => orderPuzzle(L, g, a, {
      title: "Project Plan",
      description: "Arrange the project steps in the right order.",
      timeLimit: 30,
      items: ["Define the project goal", "List required tasks", "Build the main feature", "Test and improve"],
      levelItems: [
        ["Define the project goal", "List required tasks", "Build the main feature", "Test and improve"],
        ["Identify the problem", "Define project goals", "Plan the features", "Build a prototype", "Test and improve"],
        ["Identify the problem", "Gather user requirements", "Set measurable goals", "Plan milestones", "Build the solution", "Test and refine"],
        ["Validate the problem", "Gather requirements", "Prioritise features", "Design the architecture", "Plan milestones and owners", "Implement the solution", "Test and document"],
        ["Validate the problem with users", "Define measurable success criteria", "Prioritise scope and risks", "Design the architecture", "Break work into milestones", "Assign owners and dependencies", "Implement and integrate", "Test, review and document"]
      ]
    }),
    club_practice: (L, g, a) => orderPuzzle(L, g, a, {
      title: "Club Practice Plan",
      description: "Put the practice steps in the best order.",
      timeLimit: 30,
      items: ["Warm up", "Learn the main skill", "Practice with the team", "Cool down and review"],
      levelItems: [
        ["Warm up", "Learn the main skill", "Practice with the team", "Cool down and review"],
        ["Set a practice goal", "Warm up", "Learn the skill", "Practice together", "Review progress"],
        ["Set a measurable goal", "Warm up and prepare equipment", "Demonstrate the skill", "Practise individual drills", "Practise as a team", "Review and cool down"],
        ["Set session objectives", "Prepare space and equipment", "Complete a dynamic warm-up", "Demonstrate technique", "Run focused drills", "Practise in team scenarios", "Give feedback", "Cool down and review"],
        ["Define performance targets", "Prepare equipment and roles", "Complete a structured warm-up", "Demonstrate advanced technique", "Run progressive drills", "Practise coordinated team scenarios", "Assess performance", "Give feedback and plan next session"]
      ]
    }),
    sleep: (L, g, a) => orderPuzzle(L, g, a, {
      title: "Good Night Routine",
      description: "Arrange a healthy bedtime routine in order.",
      timeLimit: 30,
      items: ["Finish pending work", "Put phone away", "Brush and get ready for bed", "Sleep on time"],
      levelItems: [
        ["Finish pending work", "Put phone away", "Brush and get ready for bed", "Sleep on time"],
        ["Set tomorrow's priorities", "Finish urgent work", "Put phone away", "Get ready for bed", "Sleep on time"],
        ["Review tomorrow's schedule", "Finish essential work", "Prepare clothes and materials", "Put devices away", "Complete hygiene routine", "Sleep at a consistent time"],
        ["Check tomorrow's priorities", "Pack study materials", "Finish essential tasks", "Dim lights and put devices away", "Complete hygiene routine", "Wind down quietly", "Sleep on schedule"],
        ["Review deadlines and plan tomorrow", "Prepare clothes and study materials", "Finish essential work", "Set devices to silent and put them away", "Dim lights and reduce stimulation", "Complete hygiene routine", "Practise a short wind-down", "Sleep at the planned time"]
      ]
    }),
    team_sync: (L, g, a) => orderPuzzle(L, g, a, {
      title: "Team Sync Plan",
      description: "Arrange the team sync steps in the right order.",
      timeLimit: 30,
      items: ["Share progress updates", "Discuss blockers", "Assign next tasks", "Confirm deadlines"],
      levelItems: [
        ["Share progress updates", "Discuss blockers", "Assign next tasks", "Confirm deadlines"],
        ["Review the goal", "Share progress updates", "Discuss blockers", "Assign next tasks", "Confirm deadlines"],
        ["Review milestones", "Share individual progress", "Identify blockers", "Agree on solutions", "Assign owners and deadlines"],
        ["Confirm meeting goal", "Review milestone status", "Share evidence of progress", "Prioritise blockers", "Agree on solutions", "Assign owners", "Confirm deadlines and next check-in"],
        ["Set meeting outcomes", "Review milestone evidence", "Share progress and risks", "Prioritise critical blockers", "Evaluate solution options", "Assign owners and dependencies", "Set measurable next actions", "Confirm deadlines and follow-up"]
      ]
    }),
    plan_week: (L, g, a) => orderPuzzle(L, g, a, {
      title: 'Plan Your Week',
      description: 'Arrange the planning steps in a smart order.',
      timeLimit: 30,
      items: ['List all tasks', 'Set priorities', 'Block time for each task', 'Start with the most important one']
    })
  };

  function createForGoal(goal, levelId, attempt) {
    const aid = goal && goal.activityId;
    const maker = SPECS[aid];
    const base = maker ? maker(levelId || 1, (goal && goal.id) || aid, attempt || 1) :
      mathQuiz(levelId || 1, (goal && goal.id) || 'goal', attempt || 1);
    const rng = makeRng(levelId || 1, (goal && goal.id) || aid || 'goal', attempt || 1);
    const pool = [
      () => base,
      () => scramblePuzzle(levelId || 1, goal && goal.id, attempt || 1),
      () => sequencePuzzle(levelId || 1, goal && goal.id, attempt || 1),
      () => patternPuzzle(levelId || 1, goal && goal.id, attempt || 1),
      () => quickChoicePuzzle(levelId || 1, goal && goal.id, attempt || 1)
    ];
    // Different challenge families across retries; seeded so a retry gets a fresh puzzle.
    const goalKey = String((goal && goal.id) || aid || 'goal');
    let goalHash = 0;
    for (let i=0;i<goalKey.length;i++) goalHash = (goalHash + goalKey.charCodeAt(i) * (i + 1)) % pool.length;
    const selectedIndex = (goalHash + Number(levelId || 1) + Number(attempt || 1) - 1) % pool.length;
    const selected = pool[selectedIndex]();
    selected.timeLimit = levelTime(levelId);
    return selected;
  }

  SZ.puzzles = { createForGoal: createForGoal };
})(window);
