/* SEMESTER ZERO — Main game controller: flow, time, input, floor loop. */
(function (root) {
  'use strict';
  const SZ = root.SZ = root.SZ || {};
  const C = SZ.config;
  const $ = id => document.getElementById(id);

  let save = null;
  let charDraft = null;
  let selectedLevel = null;
  let configSettings = null;
  let configSeed = 0;
  let configPreset = 'default';
  let configRandomMode = false;
  let achBackScreen = 'title';

  const player = { x: 240, y: 208, dir: 'down', moving: false, frame: 0 };
  const keys = new Set();
  let autoTarget = null;
  let nearBuilding = null;
  let hoverBuilding = null;
  let lastTime = 0;
  let stepSoundCooldown = 0;
  let pendingBossTask = null;

  function run() { return save && save.run; }
  function autosave() { if (save) SZ.state.save(save); }

  function updateHUD() {
    if (run()) SZ.ui.renderCampusHUD(run());
  }

  /* ---------------- SCREEN FLOW ---------------- */
  function init() {
    save = SZ.state.load();
    if (!save) {
      save = SZ.state.defaultSave();
      if (SZ.state.hasSave()) SZ.ui.toast('Saved game was invalid — started fresh.', 'bad');
    } else {
      SZ.ui.toast('Save loaded. Welcome back, ' + save.player.name + '!', 'good');
    }
    charDraft = Object.assign({}, save.player);
    SZ.audio.setEnabled(save.sound);
    SZ.renderer.init($('campus-canvas'));
    bindStatic();
    bindInput();
    lastTime = performance.now();
    requestAnimationFrame(loop);
    goTitle();
  }

  function goTitle() {
    autoTarget = null;
    SZ.ui.showTitle(save);
  }

  function goCharacter() {
    charDraft = Object.assign({}, save.player);
    SZ.ui.renderCharacter(charDraft, save.progression);
  }

  function updatePlayer(changes) {
    Object.assign(charDraft, changes);
    save.player = SZ.state.sanitizePlayer(charDraft);
    charDraft = Object.assign({}, save.player);
    autosave();
    SZ.ui.renderCharacter(charDraft, save.progression);
  }

  function goLevels() {
    autoTarget = null;
    SZ.ui.renderLevels(save.progression);
  }

  function goConfig(levelId) {
    const lv = SZ.levels.get(levelId) || SZ.levels.all[0];
    if (!SZ.levels.isUnlocked(save.progression, lv.id)) { goLevels(); return; }
    selectedLevel = lv;
    save.lastLevel = lv.id;
    // Simple flow: start immediately with level defaults (no cluttered config screen)
    startSemester(lv.settings, SZ.rng.randomSeed());
  }

  function applyPreset(preset) {
    const lv = selectedLevel;
    configPreset = preset;
    configRandomMode = false;
    if (preset === 'default') {
      configSettings = SZ.schedule.normalizeSettings(lv.settings, lv);
    } else if (preset === 'balanced') {
      configSettings = SZ.schedule.normalizeSettings({
        weeks: Math.min(12, lv.settings.weeks), subjects: 3, assignmentsPerWeek: 1,
        projects: Math.max(1, Math.min(2, lv.settings.projects)), clubDutiesPerWeek: 1,
        examFrequency: 1, weeklyWorkload: 'normal', difficulty: 'normal', custom: true
      }, lv);
    } else if (preset === 'exam') {
      configSettings = SZ.schedule.normalizeSettings({
        weeks: lv.settings.weeks, subjects: 4, assignmentsPerWeek: 1,
        projects: 1, clubDutiesPerWeek: 1, examFrequency: 3,
        weeklyWorkload: 'normal', difficulty: lv.settings.difficulty, custom: true
      }, lv);
    } else if (preset === 'grind') {
      configSettings = SZ.schedule.normalizeSettings({
        weeks: lv.settings.weeks, subjects: 5, assignmentsPerWeek: 3,
        projects: Math.min(5, lv.settings.projects + 2), clubDutiesPerWeek: 2,
        examFrequency: 2, weeklyWorkload: 'heavy', difficulty: 'hard', custom: true
      }, lv);
    } else if (preset === 'random') {
      configRandomMode = true;
      const r = SZ.rng.create(SZ.rng.randomSeed());
      const diffKeys = Object.keys(C.DIFFICULTIES);
      const wlKeys = Object.keys(C.WORKLOADS);
      configSettings = SZ.schedule.normalizeSettings({
        weeks: r.int(Math.max(3, lv.settings.weeks - 1), Math.min(16, lv.settings.weeks + 2)),
        subjects: r.int(2, 5), assignmentsPerWeek: r.int(1, 3), projects: r.int(1, 3),
        clubDutiesPerWeek: r.int(0, 2), examFrequency: r.int(1, 2),
        weeklyWorkload: r.pick(wlKeys.slice(0, 3)), difficulty: r.pick(diffKeys.slice(0, 4)), custom: true
      }, lv);
    }
    configSeed = SZ.rng.randomSeed();
    SZ.ui.renderConfig(lv, configSettings, configSeed, configPreset);
  }

  function setConfigSetting(key, val) {
    configSettings[key] = val;
    configSettings.custom = true;
    configPreset = null;
    configRandomMode = false;
    SZ.ui.renderConfigPreview(selectedLevel, configSettings, configSeed);
  }

  function rerollConfig() {
    configSeed = SZ.rng.randomSeed();
    configRandomMode = true;
    SZ.ui.renderConfigPreview(selectedLevel, configSettings, configSeed);
    SZ.ui.toast('Fresh schedule generated (seed #' + configSeed + ').', 'good');
  }

  function startSemester(customSettings, seed) {
    const lv = selectedLevel || SZ.levels.get(save.lastLevel) || SZ.levels.all[0];
    if (!SZ.levels.isUnlocked(save.progression, lv.id)) { goLevels(); return; }
    const settings = customSettings || configSettings || lv.settings;
    const actualSeed = seed || (configRandomMode ? SZ.rng.randomSeed() : configSeed) || SZ.rng.randomSeed();
    save.run = SZ.state.createRun(save.player, lv, settings, actualSeed);
    save.lastLevel = lv.id;
    save.lastSettings = Object.assign({}, save.run.schedule.settings);
    if (settings.custom) {
      const newAch = SZ.state.checkAchievements(save, null, save.run, 'planner');
      if (newAch.length) SZ.ui.toast('Achievement unlocked: ' + newAch[0].icon + ' ' + newAch[0].name, 'good');
    }
    autosave();
    goCampus();
    const needed = (save.run.passNeeded || 5);
    SZ.ui.toast('Level ' + lv.id + ' started! Pass ' + needed + '/5 tasks using timed puzzles.', 'good');
    SZ.state.addLog(save.run, 'Goal: pass ' + needed + '/5 tasks. Visit buildings and solve timed puzzles (3 attempts each).', 'good');
    updateHUD();
    SZ.ui.showLevelBriefing(save.run, function () { updateHUD(); });
  }

  function goCampus() {
    if (!run() || run().finished) { goLevels(); return; }
    player.x = 240; player.y = 208; player.dir = 'down';
    autoTarget = null;
    SZ.ui.closeModal();
    SZ.ui.show('campus');
    updateHUD();
    checkSlotTriggers(false);
  }

  function goTimetable() {
    SZ.ui.renderTimetable(run(), run().week);
  }

  function goAchievements(from) {
    achBackScreen = from || (SZ.ui && document.getElementById('screen-campus').classList.contains('active') ? 'campus' : 'title');
    SZ.ui.renderAchievements(save, achBackScreen);
  }

  function goBackFromAchievements() {
    if (achBackScreen === 'campus' && run() && !run().finished) goCampus();
    else goTitle();
  }

  function replayLevel() {
    const old = run();
    const lv = SZ.levels.get(old ? old.levelId : save.lastLevel) || SZ.levels.all[0];
    selectedLevel = lv;
    const settings = Object.assign({}, old ? old.schedule.settings : lv.settings, { custom: true });
    startSemester(settings, SZ.rng.randomSeed());
    SZ.ui.toast('New schedule rolled for Level ' + lv.id + '!', 'good');
  }

  function saveGame() {
    const ok = autosave();
    SZ.ui.toast(ok ? 'Game saved!' : 'Could not save to LocalStorage.', ok ? 'good' : 'bad');
    SZ.audio.play('click');
  }

  function toggleSound() {
    save.sound = !save.sound;
    SZ.audio.setEnabled(save.sound);
    SZ.ui.setSoundButton(save.sound);
    autosave();
    if (save.sound) SZ.audio.play('click');
  }

  /* ---------------- INPUT & MOVEMENT ---------------- */
  function bindStatic() {
    $('title-sound').onclick = toggleSound;
    $('hud-sound').onclick = toggleSound;
    $('char-name').oninput = e => {
      charDraft.name = SZ.state.cleanString(e.target.value, 20, 'Student');
      $('char-preview-name').textContent = charDraft.name || 'Student';
      save.player = Object.assign({}, charDraft);
    };
    $('char-major').onchange = e => updatePlayer({ major: e.target.value });
    $('char-archetype').onchange = e => updatePlayer({ archetype: e.target.value });
    $('char-back').onclick = () => { SZ.audio.play('click'); goTitle(); };
    $('char-next').onclick = () => {
      SZ.audio.play('action');
      save.player = SZ.state.sanitizePlayer(charDraft);
      autosave();
      goLevels();
    };
    $('levels-back').onclick = () => { SZ.audio.play('click'); goTitle(); };
    $('config-back').onclick = () => { SZ.audio.play('click'); goLevels(); };
    $('config-reroll').onclick = () => { SZ.audio.play('click'); rerollConfig(); };
    $('config-start').onclick = () => { SZ.audio.play('action'); startSemester(); };
    $('hud-timetable').onclick = () => { SZ.audio.play('click'); goTimetable(); };
    $('hud-save').onclick = saveGame;
    $('hud-menu').onclick = () => { SZ.audio.play('click'); SZ.ui.showMenu(run()); };
    $('btn-freetime').onclick = () => { SZ.audio.play('click'); freeTime(); };
    $('btn-endday').onclick = () => { SZ.audio.play('click'); restOfDay(); };
    $('tt-back').onclick = () => { SZ.audio.play('click'); goCampus(); };
    $('tt-prev').onclick = () => { SZ.audio.play('click'); SZ.ui.renderTimetable(run(), run().week === 1 ? 1 : currentTtWeek() - 1); };
    $('tt-next').onclick = () => { SZ.audio.play('click'); SZ.ui.renderTimetable(run(), currentTtWeek() + 1); };

    $('campus-canvas').addEventListener('mousemove', e => {
      const w = SZ.renderer.screenToWorld(e.clientX, e.clientY);
      hoverBuilding = findBuildingAt(w.x, w.y);
    });
    $('campus-canvas').addEventListener('mouseleave', () => { hoverBuilding = null; });
    $('campus-canvas').addEventListener('click', e => {
      if (!run() || SZ.ui.isModalOpen()) return;
      const w = SZ.renderer.screenToWorld(e.clientX, e.clientY);
      const b = findBuildingAt(w.x, w.y);
      if (b) {
        SZ.audio.play('click');
        const outsideY = b.doorY > b.y + b.h / 2 ? b.doorY + 16 : b.doorY - 16;
        autoTarget = { x: b.doorX, y: Math.max(14, Math.min(C.WORLD.height - 14, outsideY)), building: b.id };
      }
    });
    document.querySelectorAll('.dpad button').forEach(b => {
      const dir = b.dataset.dir;
      const down = e => { e.preventDefault(); keys.add(dir); };
      const up = e => { e.preventDefault(); keys.delete(dir); };
      b.addEventListener('pointerdown', down);
      b.addEventListener('pointerup', up);
      b.addEventListener('pointercancel', up);
      b.addEventListener('pointerleave', up);
    });
    $('touch-interact').onclick = () => interactNear();
  }

  function currentTtWeek() {
    const m = $('tt-week-label').textContent.match(/WEEK (\d+)/);
    return m ? Number(m[1]) : (run() ? run().week : 1);
  }

  function bindInput() {
    root.addEventListener('keydown', e => {
      const tag = (e.target && e.target.tagName) || '';
      if (tag === 'INPUT' || tag === 'SELECT' || tag === 'TEXTAREA') return;
      const k = e.key.toLowerCase();
      if (['w', 'a', 's', 'd', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright'].includes(k)) {
        keys.add(k); e.preventDefault();
      } else if (k === 'e' || k === 'enter') {
        if (document.getElementById('screen-campus').classList.contains('active') && !SZ.ui.isModalOpen()) {
          interactNear(); e.preventDefault();
        }
      } else if (k === 'escape') {
        if (SZ.ui.isModalOpen() && run() && !run().finished) SZ.ui.closeModal();
      } else if (k === 't' && document.getElementById('screen-campus').classList.contains('active') && !SZ.ui.isModalOpen()) {
        goTimetable();
      }
    });
    root.addEventListener('keyup', e => keys.delete(e.key.toLowerCase()));
    root.addEventListener('blur', () => keys.clear());
  }

  function findBuildingAt(x, y) {
    for (const b of C.BUILDINGS) {
      if (x >= b.x - 6 && x <= b.x + b.w + 6 && y >= b.y - 6 && y <= b.y + b.h + 6) return b;
      if (Math.hypot(x - b.doorX, y - b.doorY) < 20) return b;
    }
    return null;
  }

  function nearestDoor() {
    let best = null, bestD = C.WORLD.interactDist + 8;
    for (const b of C.BUILDINGS) {
      const d = Math.hypot(player.x - b.doorX, player.y - b.doorY);
      if (d < bestD) { bestD = d; best = b; }
    }
    return best;
  }

  function interactNear() {
    if (!run() || SZ.ui.isModalOpen()) return;
    const b = nearBuilding || nearestDoor();
    if (b) {
      autoTarget = null;
      SZ.audio.play('door');
      SZ.renderer.spawnSparkle(b.doorX, b.doorY, C.RESOURCES.energy.color);
      SZ.ui.showActivity(b.id, run());
    } else {
      SZ.ui.toast('Walk to a building door and press E, or click a building.', '');
    }
  }

  function loop(now) {
    const dt = Math.min(0.05, (now - lastTime) / 1000);
    lastTime = now;
    const campusActive = document.getElementById('screen-campus').classList.contains('active');
    if (campusActive && run() && !SZ.ui.isModalOpen()) {
      let dx = 0, dy = 0;
      if (keys.has('w') || keys.has('arrowup')) dy -= 1;
      if (keys.has('s') || keys.has('arrowdown')) dy += 1;
      if (keys.has('a') || keys.has('arrowleft')) dx -= 1;
      if (keys.has('d') || keys.has('arrowright')) dx += 1;
      if (autoTarget && !dx && !dy) {
        const ax = autoTarget.x - player.x, ay = autoTarget.y - player.y;
        const dist = Math.hypot(ax, ay);
        if (dist < 10) {
          const bid = autoTarget.building;
          autoTarget = null;
          const b = C.BUILDINGS.find(x => x.id === bid);
          if (b) {
            SZ.audio.play('door');
            SZ.renderer.spawnSparkle(b.doorX, b.doorY, C.RESOURCES.energy.color);
            SZ.ui.showActivity(bid, run());
          }
        } else {
          dx = ax / dist; dy = ay / dist;
        }
      }
      if (dx || dy) {
        const len = Math.hypot(dx, dy) || 1;
        dx /= len; dy /= len;
        const speed = C.WORLD.playerSpeed * dt;
        const moved = SZ.renderer.moveEntity(player, dx * speed, dy * speed);
        player.moving = moved;
        if (Math.abs(dx) > Math.abs(dy)) player.dir = dx > 0 ? 'right' : 'left';
        else player.dir = dy > 0 ? 'down' : 'up';
        if (moved) {
          stepSoundCooldown -= dt;
          if (stepSoundCooldown <= 0) { SZ.audio.play('step'); stepSoundCooldown = 0.42; }
        }
      } else {
        player.moving = false;
      }
      nearBuilding = nearestDoor();
      SZ.renderer.setView({
        player: player,
        palette: C.getPalette(save.player.palette),
        appearance: C.getAppearance(save.player.appearance),
        near: nearBuilding, hover: hoverBuilding, target: autoTarget,
        evening: run().slot === 1, run: run()
      });
    }
    if (campusActive) SZ.renderer.render(now / 1000);
    requestAnimationFrame(loop);
  }

  /* ---------------- CORE GAMEPLAY LOOP ---------------- */
  function isGoalMode(r) { return r && Array.isArray(r.goals) && r.goals.length > 0; }

  function passNeededForRun(r) {
    if (!r) return 5;
    if (r.passNeeded) return r.passNeeded;
    const lv = SZ.levels.get(r.levelId);
    return (lv && lv.passNeeded) ? lv.passNeeded : 5;
  }

  function failIfDrained(r) {
    if (!r || r.finished) return false;
    const res = r.resources || {};
    const drained = (res.energy <= 0) || (res.focus <= 0) || (res.wellbeing <= 0);
    if (drained) {
      SZ.state.addLog(r, 'A key stat hit zero. Level failed — retry.', 'bad');
      SZ.ui.toast('A stat reached 0 — retry the level.', 'bad');
      finishSemester();
      return true;
    }
    return false;
  }

  function checkEndConditions(r) {
    if (!r || r.finished) return true;
    const goals = r.goals || [];
    const doneCount = goals.filter(g => g.done).length;
    const passNeeded = passNeededForRun(r);
    // Let the player attempt every task in the level, even after reaching the pass target.
    // End only when all five are resolved, or when the target becomes mathematically impossible.
    const failedCount = goals.filter(g => g.failed && !g.done).length;
    const remainingPossible = goals.length - failedCount - doneCount;
    if (doneCount + remainingPossible < passNeeded) {
      SZ.state.addLog(r, 'The passing target is no longer possible. Restart this level.', 'bad');
      finishSemester(); return true;
    }
    if (doneCount + failedCount >= goals.length) { finishSemester(); return true; }
    return false;
  }

  function performActivity(activityId, targetId, locationId) {
    const r = run();
    if (!r || r.finished) return;

    // In the five-task game, only the matching task action is playable.
    // Every task must be cleared through its timed puzzle.
    if (isGoalMode(r)) {
      const goal = (r.goals || []).find(g => !g.done && !g.failed && g.activityId === activityId && g.location === locationId);
      if (goal) openGoalPuzzle(goal, targetId);
      else SZ.ui.toast('Choose an available task in this building.', 'warn');
      return;
    }

    const actRes = SZ.activities.run(r, activityId, targetId);
    if (!actRes) return;
    SZ.ui.closeModal();

    const actNoteText = actRes.notes.length ? ' — ' + actRes.notes.join('; ') : '';
    SZ.state.addLog(r, actRes.title + actNoteText, actRes.burntOut ? 'warn' : 'good');
    SZ.ui.toast(actRes.icon + ' ' + actRes.title, actRes.burntOut ? 'bad' : 'good');

    r.turnsUsed = (r.turnsUsed || 0) + 1;
    if (isGoalMode(r)) {
      if (checkEndConditions(r)) { autosave(); return; }
      autosave(); updateHUD(); return;
    }
    autosave();
    advanceSlot();
  }

  function openGoalPuzzle(goal, targetId) {
    const r = run();
    if (!r || !goal) return;
    const maxAttempts = r.puzzleMaxAttempts || 3;
    if (goal.attemptsUsed >= maxAttempts && !goal.done) {
      SZ.ui.toast('No attempts left for this task.', 'bad');
      return;
    }
    const puzzle = SZ.puzzles.createForGoal(goal, r.levelId, (goal.attemptsUsed || 0) + 1);
    SZ.ui.showPuzzle(puzzle, goal, r, function onSubmit(payload) {
      resolveGoalPuzzle(goal, puzzle, payload, targetId);
    });
  }

  function resolveGoalPuzzle(goal, puzzle, payload, targetId) {
    const r = run();
    if (!r || r.finished || !goal || goal.done) { SZ.ui.closeModal(); return; }
    const maxAttempts = r.puzzleMaxAttempts || 3;
    const timedOut = payload && payload.timedOut;
    let correct = 0;
    let total = puzzle.total || 1;
    let passed = false;

    if (!timedOut) {
      if (puzzle.kind === 'math_quiz') {
        const answers = (payload && payload.answers) || [];
        total = puzzle.questions.length;
        for (let i=0;i<puzzle.questions.length;i++) {
          const a = String(answers[i] == null ? '' : answers[i]).trim();
          const b = String(puzzle.questions[i].answer).trim();
          if (a === b) correct++;
        }
        passed = correct >= (puzzle.passScore || 3);
      } else if (puzzle.kind === 'order') {
        const order = (payload && payload.order) || [];
        total = puzzle.answer.length;
        for (let i=0;i<puzzle.answer.length;i++) if (order[i] === puzzle.answer[i]) correct++;
        passed = correct === total;
      } else if (puzzle.kind === 'choice' || puzzle.kind === 'pattern') {
        total = 1;
        correct = (payload && payload.choice === puzzle.answer) ? 1 : 0;
        passed = correct === 1;
      } else if (puzzle.kind === 'scramble') {
        total = 1;
        correct = (payload && payload.word === puzzle.answer) ? 1 : 0;
        passed = correct === 1;
      } else if (puzzle.kind === 'sequence') {
        total = puzzle.sequence.length;
        const entered = (payload && payload.sequence) || [];
        for (let i=0;i<total;i++) if (entered[i] === puzzle.sequence[i]) correct++;
        passed = correct === total;
      }
    }

    goal.attemptsUsed = (goal.attemptsUsed || 0) + 1;
    r.turnsUsed = (r.turnsUsed || 0) + 1;

    if (passed) {
      const actRes = SZ.activities.run(r, goal.activityId, targetId);
      goal.done = true;
      goal.failed = false;
      SZ.ui.closeModal();
      const scoreMsg = (total > 1) ? (' (' + correct + '/' + total + ' correct)') : '';
      SZ.state.addLog(r, '✅ Task completed: ' + goal.text + scoreMsg + (actRes && actRes.notes && actRes.notes.length ? ' — ' + actRes.notes.join('; ') : ''), 'good');
      SZ.ui.toast('✅ Task complete!' + scoreMsg, 'good');
    } else {
      const attemptsLeft = Math.max(0, maxAttempts - goal.attemptsUsed);
      r.resources.energy = C.clamp(r.resources.energy - 3, 0, 100);
      r.resources.focus = C.clamp(r.resources.focus - 2, 0, 100);
      if (goal.attemptsUsed >= maxAttempts) {
        goal.failed = true;
        SZ.state.addLog(r, '❌ Task failed (no attempts left): ' + goal.text + (timedOut ? ' (time up)' : ' (' + correct + '/' + total + ' correct)'), 'bad');
        SZ.ui.toast('❌ No attempts left for this task.', 'bad');
        SZ.ui.closeModal();
      } else {
        SZ.state.addLog(r, 'Try again: ' + goal.text + (timedOut ? ' (time up)' : ' (' + correct + '/' + total + ' correct)') + '. Attempts left: ' + attemptsLeft, 'warn');
        SZ.ui.toast((timedOut ? '⏰ Time up! ' : 'Not quite. ') + correct + '/' + total + ' correct. Attempts left: ' + attemptsLeft, 'bad');
        SZ.ui.closeModal();
        if (checkEndConditions(r)) { autosave(); return; }
        const nextPuzzle = SZ.puzzles.createForGoal(goal, r.levelId, (goal.attemptsUsed || 0) + 1);
        SZ.ui.showPuzzle(nextPuzzle, goal, r, function onSubmit(payload2) {
          resolveGoalPuzzle(goal, nextPuzzle, payload2, targetId);
        });
        autosave(); updateHUD();
        return;
      }
    }

    if (checkEndConditions(r)) { autosave(); return; }
    autosave(); updateHUD();
  }

  function freeTime() {
    const r = run();
    if (!r || r.finished || SZ.ui.isModalOpen()) return;
    r.resources.energy = C.clamp(r.resources.energy + 6, 0, 100);
    r.resources.wellbeing = C.clamp(r.resources.wellbeing + 4, 0, 100);
    r.resources.focus = C.clamp(r.resources.focus + 2, 0, 100);
    r.stats.actions++;
    r.turnsUsed = (r.turnsUsed || 0) + 1;
    SZ.state.addLog(r, 'Took a break: +6 Energy, +4 Wellbeing, +2 Focus.', 'good');
    SZ.ui.toast('☕ Break: +6 Energy, +4 Wellbeing, +2 Focus', 'good');
    if (isGoalMode(r)) {
      if (checkEndConditions(r)) { autosave(); return; }
      autosave(); updateHUD(); return;
    }
    autosave();
    advanceSlot();
  }

  function restOfDay() {
    const r = run();
    if (!r || r.finished || SZ.ui.isModalOpen()) return;
    // In simple mode this is just a small time skip (costs 1 turn) to keep it easy/clear.
    if (isGoalMode(r)) { freeTime(); return; }
    const startDay = r.day;
    for (let i = 0; i < 4; i++) {
      if (r.finished || SZ.ui.isModalOpen() || r.day !== startDay) break;
      freeTime();
    }
  }

  function advanceSlot() {
    const r = run();
    if (!r || r.finished) return;
    r.stats.totalSlots++;
    if (r.resources.energy >= 25 && r.resources.focus >= 25 && r.resources.wellbeing >= 25) r.stats.healthySlots++;
    /* Attendance bookkeeping for scheduled lectures that pass without attending. */
    const block = r.schedule.weeklyTimetable[r.day].slots[r.slot];
    const key = r.week + ':' + r.day + ':' + r.slot;
    if (block.type === 'class' && !r.attendedSlots.includes(key)) r.attendance.total++;
    r.slot++;
    if (r.slot >= C.SLOTS_PER_DAY) endDay();
    else checkSlotTriggers(true);
  }

  function endDay() {
    const r = run();
    if (!r || r.finished) return;
    r.resources.energy = C.clamp(r.resources.energy + 6, 0, 100);
    r.resources.focus = C.clamp(r.resources.focus + 3, 0, 100);
    r.resources.wellbeing = C.clamp(r.resources.wellbeing + 2, 0, 100);
    SZ.state.addLog(r, 'Overnight rest: +6 Energy, +3 Focus, +2 Wellbeing.', '');
    r.slot = 0;
    r.day++;
    if (r.day >= 7) endWeek();
    if (!r.finished) {
      autosave();
      checkSlotTriggers(true);
    }
  }

  function endWeek() {
    const r = run();
    if (!r || r.finished) return;
    const weekBosses = r.schedule.tasks.filter(t => t.week === r.week && SZ.schedule.BOSS_KINDS.includes(t.kind));
    if (weekBosses.length && weekBosses.every(t => t.status === 'done')) {
      const newly = SZ.state.checkAchievements(save, null, r, 'perfect_week');
      if (newly.length) SZ.ui.toast('Achievement unlocked: ' + newly[0].icon + ' ' + newly[0].name, 'good');
    }
    r.day = 0;
    r.week++;
    if (r.week > r.schedule.settings.weeks) finishSemester();
    else SZ.ui.toast('📅 WEEK ' + r.week + ' BEGINS — check your timetable!', '');
  }

  function checkSlotTriggers(showToasts) {
    const r = run();
    if (!r || r.finished) return;
    updateHUD();
    // Simple mode: no boss/event popups. Just play.
    if (isGoalMode(r)) { autosave(); return; }

    const due = SZ.schedule.dueAt(r.schedule, r.week, r.day, r.slot);
    if (due.length) {
      const task = due[0];
      const enc = SZ.boss.createEncounter(r, task);
      SZ.state.addLog(r, '⚔ BOSS ENCOUNTER: ' + enc.name + ' — ' + task.title, 'warn');
      SZ.ui.showBoss(enc, task);
      autosave();
      return;
    }
    /* Scheduled unexpected events for this slot (unseen only). */
    while (r.scheduledEventCursor < r.schedule.scheduledEvents.length) {
      const se = r.schedule.scheduledEvents[r.scheduledEventCursor];
      if (se.week < r.week || (se.week === r.week && se.day < r.day) ||
          (se.week === r.week && se.day === r.day && se.slot < r.slot)) {
        r.scheduledEventCursor++;
        continue;
      }
      if (se.week === r.week && se.day === r.day && se.slot === r.slot) {
        r.scheduledEventCursor++;
        const ev = SZ.events.get(r.schedule.scheduledEvents[r.scheduledEventCursor - 1].eventId);
        if (ev && !r.seenEventIds.includes(ev.id)) { showRandomEvent(ev); return; }
        continue;
      }
      break;
    }
    /* Chance of an organic student-life event. */
    const slotIdx = SZ.schedule.slotIndex(r.week, r.day, r.slot);
    const chanceRng = SZ.rng.create(r.seed + slotIdx * 7919 + 31);
    const diff = C.DIFFICULTIES[r.schedule.settings.difficulty];
    if (chanceRng.chance(diff.eventRate * 0.38)) {
      const ev = SZ.events.pickUnseen(r.seenEventIds, chanceRng);
      if (ev) { showRandomEvent(ev); return; }
    }
    updateHUD();
    autosave();
  }

  function showRandomEvent(ev) {
    const r = run();
    r.seenEventIds.push(ev.id);
    SZ.state.addLog(r, '📌 Event: ' + ev.title, 'warn');
    SZ.ui.showEvent(ev, r);
    autosave();
  }

  function onEventChoice(ev, index) {
    const r = run();
    if (!r || !ev.choices[index]) return;
    const choice = ev.choices[index];
    const deltas = SZ.state.applyEventEffects(r, choice);
    SZ.ui.closeModal();
    SZ.state.addLog(r, ev.title + ' → ' + choice.label + (deltas.note ? ' (' + deltas.note + ')' : ''), 'warn');
    SZ.ui.toast('📌 ' + choice.label + (deltas.note ? ' — ' + deltas.note : ''), '');
    autosave();
    advanceSlot();
  }

  function onBossAction(action, task) {
    const r = run();
    if (!r) return;
    if (action === 'extend') {
      if (SZ.boss.extend(r, task)) {
        SZ.ui.closeModal();
        SZ.state.addLog(r, '🕊 Extension granted for "' + task.title + '" (' + r.extensionsLeft + ' left).', 'warn');
        SZ.ui.toast('Extension granted! New due: ' + SZ.schedule.formatDue(task, r.week), 'good');
        autosave();
        checkSlotTriggers(false);
      } else {
        SZ.ui.toast('No extension passes left or no free slot available.', 'bad');
      }
      return;
    }
    pendingBossTask = task;
    const result = SZ.boss.resolve(r, task, action === 'overdrive' ? 'overdrive' : 'face');
    SZ.state.addLog(r, result.text, result.outcome === 'victory' ? 'good' : result.outcome === 'partial' ? 'warn' : 'bad');
    SZ.ui.showBossOutcome(result, task, r);
    autosave();
  }

  function onBossOutcomeDone() {
    SZ.ui.closeModal();
    pendingBossTask = null;
    advanceSlot();
  }

  function finishSemester() {
    const r = run();
    if (!r || r.finished) return;
    const results = SZ.state.computeResults(r);
    r.results = results;
    r.finished = true;
    const p = save.progression;
    const passedTasks = (r.goals || []).filter(g => g.done).length;
    const attemptsSpent = (r.goals || []).reduce((sum,g) => sum + (g.attemptsUsed || 0), 0);
    const pointsDelta = results.passed
      ? (r.levelId * 100 + passedTasks * 25 + Math.max(0, 15 - attemptsSpent) * 5)
      : -(r.levelId * 50 + Math.max(0, (r.goals || []).length - passedTasks) * 10);
    p.points = Math.max(0, (Number(p.points) || 0) + pointsDelta);
    results.pointsDelta = pointsDelta;
    results.pointsTotal = p.points;
    p.totalSemesters++;
    p.totalBossesWon += r.stats.bossesWon;
    p.totalEvents += r.stats.events;
    let nextLevel = SZ.levels.next(r.levelId);
    if (results.passed) {
      if (!p.completedLevels.includes(r.levelId)) p.completedLevels.push(r.levelId);
      if (!p.unlockedLevels.includes(r.levelId)) p.unlockedLevels.push(r.levelId);
      if (nextLevel && !p.unlockedLevels.includes(nextLevel.id)) p.unlockedLevels.push(nextLevel.id);
      if (p.bestScores[r.levelId] == null || results.overall > p.bestScores[r.levelId]) {
        p.bestScores[r.levelId] = results.overall;
        p.bestGrades[r.levelId] = results.grade;
      }
    } else {
      // No unlock on failure.
      nextLevel = SZ.levels.next(r.levelId); // keep for display logic only
    }
    const newly = SZ.state.checkAchievements(save, results, r);
    autosave();
    if (results.passed && newly.length) SZ.audio.play('unlock');
    else if (results.passed) SZ.audio.play('win');
    else SZ.audio.play('lose');
    SZ.ui.showResults(results, r, save, newly, results.passed ? nextLevel : null);
  }

  function menuAction(action) {
    const r = run();
    if (action === 'resume') { SZ.ui.closeModal(); return; }
    if (action === 'save') { autosave(); SZ.ui.closeModal(); goTitle(); return; }
    if (action === 'levels') { SZ.ui.closeModal(); goLevels(); return; }
    if (action === 'achievements') { SZ.ui.closeModal(); goAchievements('campus'); return; }
    if (action === 'help') { SZ.ui.showHelp(); return; }
    if (action === 'restart') { SZ.ui.closeModal(); startSemester((SZ.levels.get(r.levelId)||{}).settings || r.schedule.settings, SZ.rng.randomSeed()); return; }
    if (action === 'erase') {
      try { root.localStorage.removeItem(C.SAVE_KEY); } catch (e) {}
      save = SZ.state.defaultSave();
      charDraft = Object.assign({}, save.player);
      SZ.ui.closeModal();
      SZ.ui.toast('All save data erased.', 'bad');
      goTitle();
    }
  }

  SZ.game = {
    init: init,
    goTitle: goTitle, goCharacter: goCharacter, updatePlayer: updatePlayer,
    goLevels: goLevels, goConfig: goConfig, applyPreset: applyPreset,
    setConfigSetting: setConfigSetting, rerollConfig: rerollConfig, startSemester: startSemester,
    goCampus: goCampus, goTimetable: goTimetable, goAchievements: goAchievements,
    goBackFromAchievements: goBackFromAchievements, replayLevel: replayLevel,
    saveGame: saveGame, toggleSound: toggleSound,
    performActivity: performActivity, freeTime: freeTime, restOfDay: restOfDay,
    openGoalPuzzle: openGoalPuzzle, resolveGoalPuzzle: resolveGoalPuzzle,
    onEventChoice: onEventChoice, onBossAction: onBossAction, onBossOutcomeDone: onBossOutcomeDone,
    menuAction: menuAction,
    getSave: function () { return save; }
  };

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})(window);
