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
    SZ.ui.toast('Level ' + lv.id + ' started! Finish 5 tasks before stats drain.', 'good');
    SZ.state.addLog(save.run, 'Goal: complete 5 tasks. Visit the 4 buildings and choose actions.', 'good');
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
  function markGoalComplete(r, activityId) {
    if (!r || !Array.isArray(r.goals)) return null;
    const g = r.goals.find(x => !x.done && x.activityId === activityId);
    if (g) { g.done = true; return g; }
    return null;
  }

  function isGoalMode(r) { return r && Array.isArray(r.goals) && r.goals.length > 0; }

  function failIfDrained(r) {
    if (!r || r.finished) return false;
    const res = r.resources || {};
    const drained = (res.energy <= 0) || (res.focus <= 0) || (res.wellbeing <= 0);
    if (drained) {
      SZ.state.addLog(r, 'Your stats ran out! Retry the level.', 'bad');
      SZ.ui.toast('Stats drained — retry the level.', 'bad');
      finishSemester();
      return true;
    }
    return false;
  }

  function performActivity(activityId, targetId) {
    const r = run();
    if (!r || r.finished) return;
    const actRes = SZ.activities.run(r, activityId, targetId);
    if (!actRes) return;
    SZ.ui.closeModal();

    // Mark matching goal (simple mode)
    const goal = markGoalComplete(r, activityId);
    const goalMsg = goal ? (' ✅ Task done: ' + goal.text) : '';
    const actNoteText = actRes.notes.length ? ' — ' + actRes.notes.join('; ') : '';
    SZ.state.addLog(r, actRes.title + actNoteText + goalMsg, actRes.burntOut ? 'warn' : 'good');
    SZ.ui.toast(actRes.icon + ' ' + actRes.title + (goal ? ' · Task complete!' : ''), goal ? 'good' : (actRes.burntOut ? 'bad' : 'good'));

    r.turnsUsed = (r.turnsUsed || 0) + 1;

    // Win check (simple mode): all 5 tasks done
    if (isGoalMode(r)) {
      const allDone = r.goals.every(g => g.done);
      if (allDone) { autosave(); finishSemester(); return; }
      // Lose if turns exceeded
      if ((r.turnsUsed || 0) >= (r.maxTurns || 12)) {
        SZ.state.addLog(r, 'Out of time! You did not finish all 5 tasks.', 'bad');
        autosave(); finishSemester(); return;
      }
      if (failIfDrained(r)) return;
      autosave();
      updateHUD();
      return; // no slot/boss/event/puzzle clutter in simple mode
    }

    autosave();
    /* --- Puzzle integration: after certain activities, trigger a puzzle encounter --- */
    let puzzleTriggered = false;
    if (activityId === 'write_assignment' || activityId === 'project_work'
        || activityId === 'club_practice' || activityId === 'attend_lecture') {
      SZ.puzzles_integration.onPuzzleTrigger(activityId);
      puzzleTriggered = true;
    }
    if (!puzzleTriggered) {
      advanceSlot();
    }
  }

  function triggerPuzzle(kind) {
    const r = run();
    if (!r || r.finished || SZ.ui.isModalOpen()) return;
    const puzzleDef = SZ.puzzles.getPuzzleById(kind);
    if (!puzzleDef) { SZ.ui.toast('Unknown puzzle type.', 'bad'); return; }

    /* Store puzzle context for resolution later */
    r.puzzleContext = { kind: kind, puzzleDef: puzzleDef, startedAt: Date.now() };
    SZ.state.addLog(r, '🧩 PUZZLE: ' + puzzleDef.title, 'warn');

    /* Show puzzle modal with options based on kind */
    window.__sz_puzzle_kind = kind; /* global for ui handler */
    let html = '<div class="modal-head"><h2>🧩 PUZZLE: ' + puzzleDef.title + '</h2>' +
      '<div style="font-size:10px;color:var(--muted)">' + puzzleDef.description + '</div></div>' +
      '<p class="modal-desc">Resources at start: Energy ' + r.resources.energy + ', Focus ' + r.resources.focus +
      ', Wellbeing ' + r.resources.wellbeing + '</p>' +
      '<div class="act-list">';

    /* Generate puzzle-specific options */
    if (kind === 'prioritize_assignment') {
      html += '<button class="act-btn" data-puzzle-opt="primary_first" type="button">Complete primary assignment first, defer secondary</button>' +
        '<button class="act-btn" data-puzzle-opt="secondary_first" type="button">Complete secondary assignment first, defer primary</button>';
    } else if (kind === 'group_project_conflict') {
      html += '<button class="act-btn" data-puzzle-opt="mediate" type="button">Mediate the conflict</button>' +
        '<button class="act-btn" data-puzzle-opt="take_charge" type="button">Take charge and do the work</button>' +
        '<button class="act-btn" data-puzzle-opt="stay_out" type="button">Stay out of it</button>';
    } else if (kind === 'energy_allocation') {
      html += '<button class="act-btn" data-puzzle-opt="study_4_rest_4" type="button">Study 4h / Rest 4h</button>' +
        '<button class="act-btn" data-puzzle-opt="study_3_rest_5" type="button">Study 3h / Rest 5h</button>' +
        '<button class="act-btn" data-puzzle-opt="study_2_rest_6" type="button">Study 2h / Rest 6h</button>';
    } else if (kind === 'deadline_prioritization') {
      const bosses = SZ.schedule.dueAt(r.schedule, r.week, r.day, r.slot);
      html += '<span style="color:var(--gold)">Rank the three upcoming bosses:</span>' +
        '<div style="font-size:11px;color:var(--muted);margin:4px 0">' +
        '1. <input type="radio" name="rank1" value="assignment"> Assignment<br>' +
        '2. <input type="radio" name="rank1" value="milestone"> Milestone<br>' +
        '3. <input type="radio" name="rank1" value="exam"> Exam<br>' +
        '</div>' +
        '<div style="font-size:11px;color:var(--muted);margin:4px 0">' +
        '1. <input type="radio" name="rank2" value="assignment"> Assignment<br>' +
        '2. <input type="radio" name="rank2" value="milestone"> Milestone<br>' +
        '3. <input type="radio" name="rank2" value="exam"> Exam<br>' +
        '</div>' +
        '<div style="font-size:11px;color:var(--muted);margin:4px 0">' +
        '1. <input type="radio" name="rank3" value="assignment"> Assignment<br>' +
        '2. <input type="radio" name="rank3" value="milestone"> Milestone<br>' +
        '3. <input type="radio" name="rank3" value="exam"> Exam<br>' +
        '</div>';
    } else if (kind === 'study_rest_balance') {
      html += '<button class="act-btn" data-puzzle-opt="day1_study_day2_rest_day3_rest" type="button">Day1:Study Day2:Rest Day3:Rest</button>' +
        '<button class="act-btn" data-puzzle-opt="day1_rest_day2_study_day3_rest" type="button">Day1:Rest Day2:Study Day3:Rest</button>' +
        '<button class="act-btn" data-puzzle-opt="day1_rest_day2_rest_day3_study" type="button">Day1:Rest Day2:Rest Day3:Study</button>';
    } else if (kind === 'cafeteria_decision') {
      html += '<button class="act-btn" data-puzzle-opt="snack" type="button">Grab a quick snack</button>' +
        '<button class="act-btn" data-puzzle-opt="flashcards" type="button">Review flashcards while eating</button>' +
        '<button class="act-btn" data-puzzle-opt="skip" type="button">Skip the meal</button>';
    } else if (kind === 'placement_prep') {
      html += '<button class="act-btn" data-puzzle-opt="polish" type="button">Polish your resume</button>' +
        '<button class="act-btn" data-puzzle-opt="info_session" type="button">Attend info session</button>' +
        '<button class="act-btn" data-puzzle-opt="network" type="button">Network with alumni</button>';
    } else if (kind === 'surprise_test_prep') {
      html += '<button class="act-btn" data-puzzle-opt="study_8h" type="button">Study 8 hours across 4 days</button>' +
        '<button class="act-btn" data-puzzle-opt="study_6h" type="button">Study 6 hours across 4 days</button>' +
        '<button class="act-btn" data-puzzle-opt="study_4h" type="button">Study 4 hours across 4 days</button>';
    }

    html += '</div><div class="modal-actions"><button class="btn btn-primary" data-puzzle-submit="1" type="button">SOLVE →</button>' +
      '<button class="btn btn-ghost" data-puzzle-cancel="1" type="button">SKIP</button></div>';
    SZ.ui.openModal(html, 'puzzle-modal');
  }

  /* ---- Convert UI puzzle options to resolver argument format ---- */
  function convertPuzzleOption(kind, option) {
    if (!option) return option;
    // prioritize_assignment: "primary_first" → "primary", "secondary_first" → "secondary"
    if (kind === 'prioritize_assignment') {
      if (option === 'primary_first') return 'primary';
      if (option === 'secondary_first') return 'secondary';
      return option;
    }
    // energy_allocation: "study_4_rest_4" → {study:4, rest:4, meals:1, social:1} etc.
    if (kind === 'energy_allocation') {
      const match = option.match(/study_(\d+)_rest_(\d+)/i);
      if (match) {
        const study = parseInt(match[1]), rest = parseInt(match[2]);
        // min 1, max 5, force sum to 8
        let meals = 1, social = 8 - study - rest - 1; // 1 minimum for each
        meals = Math.max(1, Math.min(5, meals));
        social = Math.max(1, Math.min(5, social));
        // rebalance if sum > 8
        const total = study + rest + meals + social;
        if (total > 8) {
          const excess = total - 8;
          if (study > rest && study > meals && study > social) study -= excess;
          else if (rest > study && rest > meals && rest > social) rest -= excess;
          else if (meals > study && meals > rest && meals > social) meals -= excess;
          else if (social > study && social > rest && social > meals) social -= excess;
        }
        return {study: Math.max(1, Math.min(5, study)), rest: Math.max(1, Math.min(5, rest)),
                meals: Math.max(1, Math.min(5, meals)), social: Math.max(1, Math.min(5, social))};
      }
      return option;
    }
    // deadline_prioritization: collect ranking from radio buttons
    if (kind === 'deadline_prioritization') {
      // This will be handled by collecting all three rank selections
      return option; // placeholder - actual handling below
    }
    // study_rest_balance: convert day options to schedule array
    if (kind === 'study_rest_balance') {
      // Map day options to 6-slot schedule (3 days × 2 slots)
      const scheduleMap = {
        'day1_study_day2_rest_day3_rest': [{slot: 'study'}, {slot: 'study'}, {slot: 'rest'}, {slot: 'rest'}, {slot: 'rest'}, {slot: 'study'}],
        'day1_rest_day2_study_day3_rest': [{slot: 'rest'}, {slot: 'study'}, {slot: 'rest'}, {slot: 'study'}, {slot: 'rest'}, {slot: 'study'}],
        'day1_rest_day2_rest_day3_study': [{slot: 'rest'}, {slot: 'rest'}, {slot: 'study'}, {slot: 'rest'}, {slot: 'study'}, {slot: 'rest'}]
      };
      if (scheduleMap[option]) return scheduleMap[option];
      return option;
    }
    // surprise_test_prep: "study_8h" → [2,2,2,2] etc.
    if (kind === 'surprise_test_prep') {
      const map = {
        'study_8h': [2,2,2,2],
        'study_6h': [2,2,1,1],
        'study_4h': [1,1,1,1]
      };
      if (map[option]) return map[option];
      return option;
    }
    return option;
  }

  function onPuzzleChoice(kind, option) {
    const r = run();
    if (!r || !r.puzzleContext || r.puzzleContext.kind !== kind) { SZ.ui.closeModal(); return; }
    // Convert UI option to resolver argument format
    const convertedOption = convertPuzzleOption(kind, option);
    const resolution = SZ.puzzles.resolvePuzzle(kind, r, convertedOption || null);
    const score = SZ.puzzles.computePuzzleScore(r.puzzleContext.puzzleDef, resolution);
    const newly = SZ.puzzles.checkPuzzleAchievements(save, resolution, r, r.puzzleContext.puzzleDef);

    SZ.state.addLog(r, '🧩 ' + r.puzzleContext.puzzleDef.title + ' → ' + (option || 'resolved'), 'good');
    SZ.ui.toast('Puzzle resolved: +' + score + ' points' + (newly.length ? ' · ' + newly.map(a => a.icon + ' ' + a.name).join(', ') : ''), 'good');

    /* Apply resource changes from resolution */
    if (resolution.ok) {
      Object.assign(r.resources, resolution);
      /* Special case: apply deadline weakening for deadline_prioritization */
      if (kind === 'deadline_prioritization' && resolution.ok) {
        const bosses = SZ.schedule.dueAt(r.schedule, r.week, r.day, r.slot);
        if (bosses.length) {
          // Apply weakening based on resolution.weakeningTotal etc.
          // Simplified: just mark some progress
          bosses[0].progress = Math.min(bosses[0].workRequired, bosses[0].progress + 1);
        }
      }
    }

    /* Clear puzzle context and global */
    r.puzzleContext = null;
    window.__sz_puzzle_kind = null;
    SZ.ui.closeModal();
    autosave();
    advanceSlot();
    updateHUD();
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
      if ((r.turnsUsed || 0) >= (r.maxTurns || 12)) {
        SZ.state.addLog(r, 'Out of time! You did not finish all 5 tasks.', 'bad');
        autosave(); finishSemester(); return;
      }
      if (failIfDrained(r)) return;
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
    onEventChoice: onEventChoice, onBossAction: onBossAction, onBossOutcomeDone: onBossOutcomeDone,
    onPuzzleChoice: onPuzzleChoice,
    menuAction: menuAction,
    getSave: function () { return save; }
  };

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})(window);
