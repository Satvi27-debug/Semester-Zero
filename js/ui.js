/* SEMESTER ZERO — All screens, HUD, modals and visual feedback. */
(function (root) {
  'use strict';
  const SZ = root.SZ = root.SZ || {};
  const C = SZ.config;
  const $ = id => document.getElementById(id);
  let currentScreen = 'title';
  let modalOpen = false;
  let activityTarget = null;
  let ttWeek = 1;

  function show(name) {
    currentScreen = name;
    document.querySelectorAll('.screen').forEach(s => s.classList.remove('active'));
    const el = $('screen-' + name);
    if (el) el.classList.add('active');
    if (name !== 'campus') closeModal();
  }

  function openModal(html, cls) {
    const box = $('modal-box');
    box.className = 'modal-box ' + (cls || '');
    box.innerHTML = html;
    $('modal-backdrop').classList.remove('hidden');
    modalOpen = true;
  }

  function closeModal() {
    $('modal-backdrop').classList.add('hidden');
    $('modal-box').innerHTML = '';
    modalOpen = false;
  }

  function isModalOpen() { return modalOpen; }

  function toast(text, tone) {
    const area = $('toast-area');
    const t = document.createElement('div');
    t.className = 'toast ' + (tone || '');
    t.textContent = text;
    area.appendChild(t);
    setTimeout(() => { t.remove(); }, 3400);
  }

  function chips(deltas, note) {
    let out = '<div class="effect-chips">';
    Object.keys(deltas || {}).forEach(k => {
      const v = deltas[k];
      if (typeof v !== 'number' || !C.RESOURCES[k]) return;
      const cls = v >= 0 ? 'pos' : 'neg';
      out += '<span class="eff-chip ' + cls + '">' + C.RESOURCES[k].icon + ' ' + (v > 0 ? '+' : '') + v + ' ' + C.RESOURCES[k].label + '</span>';
    });
    if (note) out += '<span class="eff-chip">' + note + '</span>';
    out += '</div>';
    return out;
  }

  function setSoundButton(on) {
    const label = on ? '🔊 SOUND ON' : '🔇 MUTED';
    const t = $('title-sound'); if (t) t.textContent = label;
    const h = $('hud-sound'); if (h) h.textContent = on ? '🔊' : '🔇';
  }

  /* ---------------- 1. TITLE ---------------- */
  function showTitle(save) {
    const acts = $('title-actions');
    const hasRun = save && save.run && !save.run.finished;
    acts.innerHTML =
      (hasRun ? '<button class="btn btn-primary" data-act="continue">▶ CONTINUE SEMESTER</button>' : '') +
      '<button class="btn ' + (hasRun ? '' : 'btn-primary') + '" data-act="new">✦ ' + (hasRun ? 'NEW CHARACTER / GAME' : 'NEW GAME') + '</button>' +
      '<button class="btn" data-act="levels">🎓 LEVEL SELECT</button>' +
      '<button class="btn" data-act="achievements">🏆 ACHIEVEMENTS</button>' +
      '<button class="btn btn-ghost" data-act="help">? HOW TO PLAY</button>';
    acts.querySelectorAll('button').forEach(b => {
      b.onclick = () => {
        SZ.audio.play('click');
        const a = b.dataset.act;
        if (a === 'continue') SZ.game.goCampus();
        else if (a === 'new') SZ.game.goCharacter();
        else if (a === 'levels') SZ.game.goLevels();
        else if (a === 'achievements') SZ.game.goAchievements();
        else if (a === 'help') showHelp();
      };
    });
    setSoundButton(save ? save.sound : true);
    show('title');
  }

  /* ---------------- 2. CHARACTER CREATION ---------------- */
  function drawCharacterPreview(canvas, player) {
    const ctx = canvas.getContext('2d');
    const pal = C.getPalette(player.palette);
    const app = C.getAppearance(player.appearance);
    ctx.imageSmoothingEnabled = false;
    ctx.fillStyle = '#2b3558'; ctx.fillRect(0, 0, 96, 96);
    ctx.fillStyle = '#3b486f';
    for (let y = 0; y < 96; y += 12) for (let x = 0; x < 96; x += 12)
      if ((x + y) % 24 === 0) ctx.fillRect(x, y, 4, 4);
    const s = 6, ox = 24, oy = 14;
    const p = (x, y, w, h, col) => { ctx.fillStyle = col; ctx.fillRect(ox + x * s, oy + y * s, w * s, h * s); };
    p(2, 10, 8, 4, '#1b2036'); /* shadow */
    p(2, 8, 8, 3, pal.bottom); /* legs */
    p(1, 4, 10, 5, pal.top);   /* body */
    p(2, 5, 8, 2, pal.accent);
    p(0, 5, 1, 4, pal.top);
    p(11, 5, 1, 4, pal.top);
    p(3, 0, 6, 5, pal.skin);   /* head */
    if (app.hair === 'long') { p(2, 0, 8, 2, pal.hair); p(2, 2, 1, 5, pal.hair); p(9, 2, 1, 5, pal.hair); }
    else if (app.hair === 'spiky') { p(2, 0, 8, 2, pal.hair); p(3, -1, 1, 1, pal.hair); p(6, -1, 1, 1, pal.hair); }
    else if (app.hair === 'messy') { p(2, 0, 8, 2, pal.hair); p(2, 2, 1, 2, pal.hair); p(9, 1, 2, 2, pal.hair); }
    else { p(2, 0, 8, 2, pal.hair); p(2, 1, 1, 1, pal.hair); }
    p(4, 3, 1, 1, '#2d2430'); p(7, 3, 1, 1, '#2d2430');
    if (app.accessory === 'glasses') { p(3, 2, 2, 2, 'rgba(50,60,80,.55)'); p(7, 2, 2, 2, 'rgba(50,60,80,.55)'); }
    if (app.accessory === 'band') p(2, 0, 8, 1, '#e05c5c');
    if (app.accessory === 'phones') { p(2, 2, 1, 3, '#4c5670'); p(9, 2, 1, 3, '#4c5670'); }
    if (app.accessory === 'hood') p(2, 2, 8, 1, pal.top);
  }

  function renderCharacter(player, progression) {
    $('char-name').value = player.name;
    $('char-preview-name').textContent = player.name || 'Student';
    $('char-preview-major').textContent = player.major;
    const majorSel = $('char-major');
    majorSel.innerHTML = C.MAJORS.map(m => '<option value="' + m + '">' + m + '</option>').join('');
    majorSel.value = player.major;
    const archSel = $('char-archetype');
    archSel.innerHTML = C.ARCHETYPES.map(a => '<option value="' + a.id + '">' + a.name + '</option>').join('');
    archSel.value = player.archetype;
    $('char-archetype-desc').textContent = (C.ARCHETYPES.find(a => a.id === player.archetype) || {}).desc || '';

    const appBox = $('char-appearances');
    appBox.innerHTML = C.APPEARANCES.map(a =>
      '<button class="option-card ' + (a.id === player.appearance ? 'selected' : '') + '" data-app="' + a.id + '" type="button">' +
      '<strong>' + a.name + '</strong><small>' + a.desc + '</small></button>').join('');
    appBox.querySelectorAll('button').forEach(b => b.onclick = () => {
      SZ.audio.play('click');
      SZ.game.updatePlayer({ appearance: b.dataset.app });
    });

    const palBox = $('char-palettes');
    palBox.innerHTML = C.PALETTES.map(p => {
      const unlocked = progression.cosmetics.includes(p.id);
      return '<button class="swatch ' + (p.id === player.palette ? 'selected' : '') + (unlocked ? '' : ' locked') + '" ' +
        'data-pal="' + p.id + '" title="' + p.name + (unlocked ? '' : ' (Locked: earn ' + (C.ACHIEVEMENTS.find(a => a.id === p.unlockBy) || {}).name + ')') +
        '" type="button" ' + (unlocked ? '' : 'disabled') + '>' +
        '<span style="background:' + p.top + '"></span><span style="background:' + p.hair + '"></span>' +
        (unlocked ? '' : '<span class="lock">🔒</span>') + '</button>';
    }).join('');
    palBox.querySelectorAll('button').forEach(b => b.onclick = () => {
      SZ.audio.play('click');
      SZ.game.updatePlayer({ palette: b.dataset.pal });
    });
    drawCharacterPreview($('char-preview'), player);
    show('character');
  }

  /* ---------------- 3. LEVEL SELECT ---------------- */
  function renderLevels(progression) {
    const box = $('level-list');
    box.innerHTML = SZ.levels.all.map(lv => {
      const unlocked = SZ.levels.isUnlocked(progression, lv.id);
      const done = progression.completedLevels.includes(lv.id);
      const best = progression.bestScores[lv.id];
      const diff = C.DIFFICULTIES[lv.settings.difficulty];
      return '<div class="level-card ' + (unlocked ? 'unlocked' : 'locked') + (done ? ' cleared' : '') + '">' +
        '<div class="lv-top"><span class="lv-icon">' + lv.icon + '</span><span class="lv-tag">LV ' + lv.id + ' · ' + lv.tag + '</span></div>' +
        '<h3>' + lv.name + '</h3>' +
        '<div class="lv-meta">' + lv.weeks + ' WEEKS · ' + diff.label.toUpperCase() + '</div>' +
        '<div class="lv-focus">' + lv.focus + '</div>' +
        (done ? '<div class="lv-best">✓ CLEARED · BEST ' + (best != null ? best + '% (' + (progression.bestGrades[lv.id] || '-') + ')' : '') + '</div>' : '') +
        (unlocked ? '<button class="btn btn-primary" data-level="' + lv.id + '" type="button">SELECT LEVEL ▶</button>'
                  : '<div class="lv-lock">🔒 ' + lv.unlockText + '</div>') +
        '</div>';
    }).join('');
    box.querySelectorAll('button[data-level]').forEach(b => b.onclick = () => {
      SZ.audio.play('click');
      SZ.game.goConfig(Number(b.dataset.level));
    });
    show('levels');
  }

  /* ---------------- 4. CONFIGURATION ---------------- */
  const PRESETS = [
    { id: 'default',   label: '📘 LEVEL DEFAULT' },
    { id: 'balanced',  label: '⚖️ BALANCED' },
    { id: 'exam',      label: '📝 EXAM CRUNCH' },
    { id: 'grind',     label: '🔥 HEAVY GRIND' },
    { id: 'random',    label: '🎲 RANDOMIZE' }
  ];

  function renderConfig(level, settings, seed, activePreset) {
    $('config-level-line').innerHTML = 'Configuring <b style="color:var(--gold)">LEVEL ' + level.id + ' — ' + level.name +
      '</b> · Level default: ' + level.weeks + ' weeks, ' + C.DIFFICULTIES[level.settings.difficulty].label + '. ' +
      'Every schedule includes classes, deadlines, milestones, rest blocks &amp; unexpected events.';
    const pr = $('config-presets');
    pr.innerHTML = PRESETS.map(p =>
      '<button class="mini-btn ' + (activePreset === p.id ? 'active' : '') + '" data-preset="' + p.id + '" type="button">' + p.label + '</button>').join('');
    pr.querySelectorAll('button').forEach(b => b.onclick = () => {
      SZ.audio.play('click');
      SZ.game.applyPreset(b.dataset.preset);
    });
    const sliders = [
      { key: 'weeks', label: 'Semester duration (weeks)', min: 3, max: 16 },
      { key: 'subjects', label: 'Subjects', min: 2, max: 6 },
      { key: 'assignmentsPerWeek', label: 'Assignments / week', min: 0, max: 4 },
      { key: 'projects', label: 'Total projects', min: 0, max: 5 },
      { key: 'clubDutiesPerWeek', label: 'Club duties / week', min: 0, max: 3 },
      { key: 'examFrequency', label: 'Exam frequency (per 3 weeks)', min: 0, max: 3 }
    ];
    const ctl = $('config-controls');
    ctl.innerHTML = sliders.map(s =>
      '<div class="ctrl"><label for="cfg-' + s.key + '">' + s.label + '</label>' +
      '<input id="cfg-' + s.key + '" type="range" min="' + s.min + '" max="' + s.max + '" value="' + settings[s.key] + '" data-key="' + s.key + '">' +
      '<output id="out-' + s.key + '">' + settings[s.key] + '</output></div>').join('') +
      '<div class="ctrl-wide"><label>WEEKLY WORKLOAD</label><div class="seg-row" data-group="weeklyWorkload">' +
      Object.keys(C.WORKLOADS).map(k => '<button class="seg-btn ' + (settings.weeklyWorkload === k ? 'selected' : '') +
        '" data-val="' + k + '" type="button">' + k + '</button>').join('') + '</div></div>' +
      '<div class="ctrl-wide"><label>DIFFICULTY</label><div class="seg-row" data-group="difficulty">' +
      Object.keys(C.DIFFICULTIES).map(k => '<button class="seg-btn ' + (settings.difficulty === k ? 'selected' : '') +
        '" data-val="' + k + '" style="' + (settings.difficulty === k ? 'background:' + C.DIFFICULTIES[k].color + ';color:#1c1a26;' : '') +
        '" type="button">' + k + '</button>').join('') + '</div></div>';
    ctl.querySelectorAll('input[type=range]').forEach(inp => inp.oninput = () => {
      const k = inp.dataset.key;
      $('out-' + k).textContent = inp.value;
      SZ.game.setConfigSetting(k, Number(inp.value));
    });
    ctl.querySelectorAll('.seg-btn').forEach(b => b.onclick = () => {
      SZ.audio.play('click');
      const group = b.parentElement.dataset.group;
      ctl.querySelectorAll('.seg-btn[data-val]').forEach(x => {
        if (x.parentElement.dataset.group !== group) return;
        x.classList.toggle('selected', x === b);
        if (group === 'difficulty') x.style.background = x === b ? C.DIFFICULTIES[x.dataset.val].color : '';
        if (group === 'difficulty') x.style.color = x === b ? '#1c1a26' : '';
      });
      SZ.game.setConfigSetting(group, b.dataset.val);
    });
    renderConfigPreview(level, settings, seed);
    show('config');
  }

  function renderConfigPreview(level, settings, seed) {
    const sch = SZ.schedule.generate(level, settings, seed);
    const counts = SZ.schedule.summary(sch);
    $('config-seed').textContent = 'SCHEDULE SEED: #' + seed + (settings.custom ? ' · CUSTOM CONFIGURATION' : '');
    $('config-summary').innerHTML =
      '<span class="chip">📚 ' + sch.subjectList.length + ' Subjects</span>' +
      '<span class="chip">📝 ' + counts.assignment + ' Assignments</span>' +
      '<span class="chip">🏗️ ' + counts.milestone + ' Milestones / ' + sch.projects.length + ' Projects</span>' +
      '<span class="chip">📋 ' + counts.exam + ' Exams</span>' +
      '<span class="chip">🎭 ' + counts.club + ' Club Duties</span>' +
      '<span class="chip">🌿 ' + sch.restSlots.length + ' Rest Blocks</span>';
    $('config-timetable').innerHTML = sch.weeklyTimetable.map(d =>
      '<div class="mini-day"><b>' + C.DAY_SHORT[d.day] + '</b>' +
      d.slots.map(b => '<span class="mini-block ' + b.type + '">' + b.label + '</span>').join('') + '</div>').join('');
    const bosses = sch.tasks.filter(t => SZ.schedule.BOSS_KINDS.includes(t.kind)).slice(0, 10);
    $('config-deadlines').innerHTML = '<b style="color:var(--gold)">FIRST DEADLINES</b>' +
      bosses.map(t => '<div class="dl-row"><span>' + (t.kind === 'exam' ? '📝 ' : t.kind === 'milestone' ? '🏗️ ' : '⏰ ') + t.title +
        '</span><span>W' + t.week + ' ' + C.DAY_SHORT[t.day] + ' ' + C.SLOTS[t.slot] + '</span></div>').join('') +
      (sch.tasks.filter(t => SZ.schedule.BOSS_KINDS.includes(t.kind)).length > 10 ? '<div class="dl-row"><span>+ more across the semester...</span></div>' : '');
  }

  /* ---------------- 5. CAMPUS HUD ---------------- */
  function hudResourcesHTML(res) {
    return C.RESOURCE_ORDER.map(k => {
      const def = C.RESOURCES[k], v = res[k];
      return '<div class="res-pill ' + (v < 25 ? 'low' : '') + '" title="' + def.desc + '">' +
        '<div class="res-top"><span>' + def.icon + ' ' + def.label + '</span><span>' + v + '</span></div>' +
        '<div class="res-bar"><div class="res-fill" style="width:' + v + '%;background:' + def.color + '"></div></div></div>';
    }).join('');
  }

  function renderCampusHUD(run) {
    const lv = SZ.levels.get(run.levelId);
    const goals = Array.isArray(run.goals) ? run.goals : [];
    const doneCount = goals.filter(g => g.done).length;
    const turnsLeft = Math.max(0, (run.maxTurns || 12) - (run.turnsUsed || 0));
    $('hud-week').textContent = 'TASKS ' + doneCount + '/' + goals.length + ' · TURNS LEFT ' + turnsLeft;
    $('hud-level').textContent = 'LEVEL ' + lv.id + ' — ' + lv.name;
    $('hud-resources').innerHTML = hudResourcesHTML(run.resources);

    // Goals panel (uses the deadlines container for a clean single checklist)
    $('side-deadlines').innerHTML = goals.length ? goals.map(g => {
      const loc = C.BUILDINGS.find(b => b.id === g.location);
      const locName = loc ? loc.name : g.location;
      return '<div class="dl-item ' + (g.done ? 'done' : '') + '">' +
        '<span class="dl-title">' + (g.done ? '✅' : '⬜') + ' ' + (g.icon || '•') + ' ' + g.text + '</span>' +
        '<span class="dl-meta">' + locName + (g.done ? ' · completed' : ' · tap the building') + '</span></div>';
    }).join('') : '<div class="dl-empty">No tasks for this level.</div>';

    const actionsTitle = document.querySelector('.side-actions h3');
    if (actionsTitle) actionsTitle.textContent = 'QUICK ACTIONS';
    const ft = $('btn-freetime'); if (ft) ft.textContent = '☕ TAKE A BREAK (+Energy)';
    const rd = $('btn-endday'); if (rd) rd.textContent = '⏭ SKIP TIME';

    $('side-log').innerHTML = (run.log || []).slice(0, 8).map(l =>
      '<div class="log-item ' + (l.tone || '') + '">' + l.text + '</div>').join('');
  }

  /* ---------------- 6. TIMETABLE ---------------- */
  function renderTimetable(run, week) {
    ttWeek = Math.max(1, Math.min(run.schedule.settings.weeks, week || ttWeek));
    $('tt-week-label').textContent = 'WEEK ' + ttWeek + ' / ' + run.schedule.settings.weeks;
    const tasks = run.schedule.tasks.filter(t => t.week === ttWeek);
    let html = '<div class="tt-cell tt-head">TIME</div>' +
      C.DAY_SHORT.map(d => '<div class="tt-cell tt-head">' + d + '</div>').join('');
    for (let slot = 0; slot < C.SLOTS_PER_DAY; slot++) {
      html += '<div class="tt-cell tt-slotlabel">' + C.SLOTS[slot].toUpperCase() + '</div>';
      for (let day = 0; day < 7; day++) {
        const block = run.schedule.weeklyTimetable[day].slots[slot];
        const due = tasks.filter(t => t.day === day && t.slot === slot);
        html += '<div class="tt-cell">' +
          '<div class="tt-block ' + block.type + '"><b>' + block.label + '</b></div>' +
          due.map(t => '<span class="tt-deadline" style="color:' +
            (t.status === 'done' ? 'var(--green)' : t.status === 'missed' ? 'var(--pink)' : 'var(--gold)') + '">' +
            (t.status === 'done' ? '✓' : t.status === 'missed' ? '✗' : '⚔') + ' ' + t.title + '</span>').join('') +
          '</div>';
      }
    }
    $('tt-grid').innerHTML = html;
    $('tt-legend').innerHTML = '<span><i style="background:var(--blue)"></i>Lecture</span>' +
      '<span><i style="background:var(--purple)"></i>Study Block</span>' +
      '<span><i style="background:var(--green)"></i>Rest</span>' +
      '<span><i style="background:var(--pink)"></i>Club</span>' +
      '<span>⚔ Deadline boss · ✓ Done · ✗ Missed</span>';
    $('tt-prev').disabled = ttWeek <= 1;
    $('tt-next').disabled = ttWeek >= run.schedule.settings.weeks;
    show('timetable');
  }

  /* ---------------- 10. ACHIEVEMENTS ---------------- */
  function renderAchievements(save, backScreen) {
    const p = save.progression;
    $('ach-stats').innerHTML =
      '<div class="stat-box"><b>' + p.totalSemesters + '</b><span>SEMESTERS SURVIVED</span></div>' +
      '<div class="stat-box"><b>' + p.totalBossesWon + '</b><span>DEADLINES CRUSHED</span></div>' +
      '<div class="stat-box"><b>' + p.totalEvents + '</b><span>EVENTS HANDLED</span></div>' +
      '<div class="stat-box"><b>' + p.achievements.length + '/' + C.ACHIEVEMENTS.length + '</b><span>ACHIEVEMENTS</span></div>' +
      '<div class="stat-box"><b>' + p.unlockedLevels.length + '/' + SZ.levels.all.length + '</b><span>LEVELS UNLOCKED</span></div>';
    $('ach-cosmetics').innerHTML = C.PALETTES.map(pal => {
      const owned = p.cosmetics.includes(pal.id);
      return '<button class="cosmetic-card ' + (save.player.palette === pal.id ? 'selected' : '') + '" data-equip="' + pal.id +
        '" type="button" ' + (owned ? '' : 'disabled') + '>' +
        '<span class="cosmetic-dot" style="background:' + pal.top + '"></span>' +
        '<span>' + pal.name + (owned ? (save.player.palette === pal.id ? ' ✓ EQUIPPED' : '') : ' 🔒') + '</span></button>';
    }).join('');
    $('ach-cosmetics').querySelectorAll('button').forEach(b => b.onclick = () => {
      SZ.audio.play('click');
      SZ.game.updatePlayer({ palette: b.dataset.equip });
      renderAchievements(save, backScreen);
      toast('Palette equipped: ' + C.getPalette(b.dataset.equip).name, 'good');
    });
    $('ach-list').innerHTML = C.ACHIEVEMENTS.map(a => {
      const got = p.achievements.includes(a.id);
      return '<div class="ach-card ' + (got ? 'unlocked' : '') + '"><span class="ach-icon">' + a.icon + '</span>' +
        '<div><b>' + a.name + (got ? ' ✓' : '') + '</b><small>' + a.desc + '</small></div></div>';
    }).join('');
    $('ach-back').onclick = () => { SZ.audio.play('click'); SZ.game.goBackFromAchievements(); };
    show('achievements');
  }

  /* ---------------- 7. ACTIVITY MENU ---------------- */
  function showActivity(locationId, run) {
    const b = C.BUILDINGS.find(x => x.id === locationId);
    if (!b) return;
    const acts = SZ.activities.forLocation(locationId);
    activityTarget = null;
    function draw() {
      const goals = Array.isArray(run.goals) ? run.goals : [];
      const goalHere = goals.find(g => !g.done && g.location === locationId);
      let html = '<div class="modal-head"><div><h2>' + b.icon + ' ' + b.name.toUpperCase() + '</h2>' +
        '<div style="font-size:10px;color:var(--muted)">' + b.subtitle + '</div></div>' +
        '<span class="modal-icon">' + b.icon + '</span></div>' +
        '<p class="modal-desc">' + (goalHere
          ? ('<b style="color:var(--good)">Goal here:</b> ' + goalHere.text + '. Pick it (or do any other action you want).')
          : 'Pick an action. Each action changes your stats. Complete your 5 goals before stats run out.') + '</p>';
      /* Target selector (hidden in simple goal mode) */
      const targeted = (!Array.isArray(run.goals) || run.goals.length === 0) ? acts.find(a => a.targetKinds) : null;
      if (targeted) {
        const pool = run.schedule.tasks.filter(t => targeted.targetKinds.includes(t.kind) && t.status === 'pending')
          .sort((a, b2) => SZ.schedule.slotIndex(a.week, a.day, a.slot) - SZ.schedule.slotIndex(b2.week, b2.day, b2.slot));
        if (pool.length) {
          if (!activityTarget || !pool.some(t => t.id === activityTarget)) activityTarget = pool[0].id;
          html += '<div class="target-select"><label>DEADLINE TARGET (' + targeted.targetLabel + ')</label><div class="target-options">' +
            pool.slice(0, 8).map(t => '<button class="target-opt ' + (t.id === activityTarget ? 'selected' : '') +
              '" data-target="' + t.id + '" type="button">' + t.title.slice(0, 34) + ' (' + t.progress + '/' + t.workRequired + ') · W' + t.week + ' ' + C.DAY_SHORT[t.day] +
              '</button>').join('') + '</div></div>';
        }
      }
      html += '<div class="act-list">' + acts.map(a => {
        const isGoal = !!(goalHere && goalHere.activityId === a.id);
        return '<button class="act-btn' + (isGoal ? ' goal-act' : '') + '" data-act="' + a.id + '" type="button">' +
          '<strong>' + a.icon + ' ' + a.name + (isGoal ? ' <span style="color:#7CFC9A;font-size:10px">★ GOAL</span>' : '') + '</strong>' +
          '<small>' + a.desc + '</small>' + chips(a.gain, null) + chips(a.cost, null) + '</button>';
      }).join('') + '</div><div class="modal-actions"><button class="btn btn-ghost" data-leave="1" type="button">LEAVE BUILDING</button></div>';
      openModal(html);
      $('modal-box').querySelectorAll('[data-target]').forEach(t => t.onclick = () => {
        activityTarget = t.dataset.target;
        SZ.audio.play('click');
        draw();
      });
      $('modal-box').querySelectorAll('[data-act]').forEach(btn => btn.onclick = () => {
        SZ.audio.play('action');
        SZ.game.performActivity(btn.dataset.act, activityTarget);
      });
      $('modal-box').querySelector('[data-leave]').onclick = () => { SZ.audio.play('click'); closeModal(); };
    }
    draw();
  }

  /* ---------------- 7. EVENT ENCOUNTER ---------------- */
  function showEvent(ev, run) {
    let html = '<div class="modal-head"><div><h2>' + ev.icon + ' ' + ev.title.toUpperCase() + '</h2>' +
      '<div style="font-size:10px;color:var(--blue)">' + ev.tag + ' · ' + C.DAYS[run.day] + ' ' + C.SLOTS[run.slot] + '</div></div>' +
      '<span class="modal-icon">' + ev.icon + '</span></div>' +
      '<p class="modal-desc">' + ev.text + '</p>';
    ev.choices.forEach((c, i) => {
      html += '<button class="choice-btn" data-choice="' + i + '" type="button"><strong>' + (i + 1) + '. ' + c.label + '</strong>' +
        chips(c.effects, c.note) + (c.note ? '<small>' + c.note + '</small>' : '') + '</button>';
    });
    html += '<p style="font-size:10px;color:var(--muted);margin:8px 0 0">Resolving this event uses the current time slot.</p>';
    openModal(html);
    $('modal-box').querySelectorAll('[data-choice]').forEach(b => b.onclick = () => {
      SZ.audio.play('event');
      SZ.game.onEventChoice(ev, Number(b.dataset.choice));
    });
    $('modal-box').querySelectorAll('[data-puzzle-opt]').forEach(b => b.onclick = () => {
      SZ.audio.play('click');
      const kind = window.__sz_puzzle_kind;
      if (!kind) return;
      // For deadline prioritization, collect all three ranking values
      if (kind === 'deadline_prioritization') {
        const r1 = document.querySelector('input[name="rank1"]:checked')?.value || '';
        const r2 = document.querySelector('input[name="rank2"]:checked')?.value || '';
        const r3 = document.querySelector('input[name="rank3"]:checked')?.value || '';
        SZ.game.onPuzzleChoice(kind, [r1, r2, r3]);
      } else {
        SZ.game.onPuzzleChoice(kind, b.dataset.puzzleOpt);
      }
    });
  }

  /* ---------------- 8. DEADLINE BOSS ---------------- */
  function showBoss(enc, task) {
    const hpPct = enc.hp;
    const readyPct = enc.readiness;
    let html = '<div class="modal-head"><div><h2>⚔ DEADLINE BOSS: ' + enc.name + '</h2>' +
      '<div style="font-size:10px;color:var(--pink)">' + enc.subtitle + ' · ' + SZ.schedule.formatDue(task, task.week) + '</div></div>' +
      '<span class="modal-icon">' + enc.icon + '</span></div>' +
      '<div class="boss-art">' + (task.kind === 'exam' ? '📝👹' : task.kind === 'milestone' ? '🏗️👹' : '⏰👹') + '</div>' +
      '<div class="bar-row"><div class="bar-label"><span>BOSS POWER</span><span>' + enc.hp + ' / 100</span></div>' +
      '<div class="bar-track"><div class="res-fill" style="width:' + hpPct + '%;background:linear-gradient(90deg,#ff8a6b,#ff4d6d)"></div></div></div>' +
      '<div class="bar-row"><div class="bar-label"><span>YOUR READINESS</span><span>' + enc.readiness + ' / 100</span></div>' +
      '<div class="bar-track"><div class="res-fill" style="width:' + readyPct + '%;background:linear-gradient(90deg,#68d8ff,#9cf27a)"></div></div></div>' +
      '<div class="boss-stats">' +
      '<div class="boss-stat">WORK DONE<b>' + enc.progress + ' / ' + enc.workRequired + '</b></div>' +
      '<div class="boss-stat">STILL TO DO<b>' + enc.remaining + '</b></div>' +
      '<div class="boss-stat">PREP BONUS<b>' + enc.prep + '</b></div></div>' +
      '<p class="modal-desc">Studying, writing and planning reduce remaining work and add prep, directly weakening this boss. ' +
      'A readiness of <b>68+</b> wins outright, <b>48+</b> earns partial credit. Missing a deadline hurts, but never ends the semester.</p>' +
      '<button class="choice-btn" data-boss="face" type="button"><strong>⚔ FACE THE DEADLINE</strong>' +
      '<small>' + (enc.autoWin ? 'Work complete — guaranteed victory!' : 'Submit what you have and resolve the encounter now.') + '</small></button>' +
      '<button class="choice-btn" data-boss="overdrive" type="button"><strong>⚡ OVERDRIVE &amp; SUBMIT</strong>' +
      chips({ energy: -12, focus: -8, wellbeing: -4 }, '+1 Work · +2 Prep, then face it') + '</button>' +
      '<button class="choice-btn" data-boss="extend" type="button" ' + (enc.extensionsLeft <= 0 ? 'disabled' : '') + '><strong>🕊 REQUEST EXTENSION (' + enc.extensionsLeft + ' left)</strong>' +
      chips({ wellbeing: -3 }, 'Move deadline forward +1 prep, earn breathing room') + '</button>';
    openModal(html, 'boss-modal');
    $('modal-box').querySelectorAll('[data-boss]').forEach(b => b.onclick = () => {
      SZ.audio.play('click');
      SZ.game.onBossAction(b.dataset.boss, task);
    });
  }

  function showBossOutcome(result, task, run) {
    const title = result.outcome === 'victory' ? 'VICTORY!' : result.outcome === 'partial' ? 'PARTIAL CREDIT' : 'DEADLINE MISSED';
    if (result.outcome === 'victory') SZ.audio.play('win'); else SZ.audio.play('lose');
    openModal('<div class="modal-head"><h2>' + (result.outcome === 'victory' ? '🏆 ' : result.outcome === 'partial' ? '⚖️ ' : '💥 ') + title + '</h2></div>' +
      '<div class="outcome-banner ' + result.outcome + '">' + result.text + '</div>' +
      chips(result.deltas) +
      '<p class="modal-desc">Extensions remaining: <b>' + run.extensionsLeft + '</b> · Wellbeing: <b>' + run.resources.wellbeing + '</b></p>' +
      '<div class="modal-actions"><button class="btn btn-primary" data-cont="1" type="button">CONTINUE →</button></div>', 'boss-modal');
    $('modal-box').querySelector('[data-cont]').onclick = () => { SZ.audio.play('click'); SZ.game.onBossOutcomeDone(); };
  }

  /* ---------------- 9. RESULTS ---------------- */
  function showResults(results, run, save, newlyUnlocked, nextLevel) {
    const bar = (label, val, color) =>
      '<div class="bar-row"><div class="bar-label"><span>' + label + '</span><span>' + val + '%</span></div>' +
      '<div class="bar-track"><div class="res-fill" style="width:' + val + '%;background:' + color + '"></div></div></div>';
    const goalsTotal = results.goalsTotal || (run.goals ? run.goals.length : 0);
    const goalsDone = results.goalsDone != null ? results.goalsDone : (run.goals ? run.goals.filter(g=>g.done).length : 0);
    const simple = !!(run && run.goals && run.goals.length);
    let html = '<div class="modal-head"><div><h2>' + (simple ? 'LEVEL RESULT' : 'SEMESTER RESULTS') + ' — LEVEL ' + run.levelId + '</h2>' +
      '<div style="font-size:10px;color:var(--muted)">' + (SZ.levels.get(run.levelId) || {}).name + (simple ? (' · Tasks ' + goalsDone + '/' + goalsTotal) : (' · ' + run.schedule.settings.weeks + ' weeks')) + '</div></div></div>' +
      '<div class="result-grade"><div class="grade-badge" style="color:' + results.gradeColor + '">' + results.grade + '</div>' +
      '<div><div style="font-size:16px;color:' + results.gradeColor + '">' + (results.passed ? 'LEVEL CLEARED' : 'TRY AGAIN') + '</div>' +
      '<div style="font-size:12px;color:var(--muted)">SCORE: <b style="color:var(--gold)">' + results.overall + '%</b></div>' +
      '<div style="font-size:11px;color:var(--muted);margin-top:4px">' + (simple
        ? (results.passed ? '✓ You finished all 5 tasks with stats left.' : '✗ Finish all 5 tasks before your stats run out.')
        : (results.passed ? '✓ Passed all completion requirements' : '✗ Need 60+ overall, 20+ wellbeing and 45%+ deadlines to pass')) + '</div></div></div>' +
      '<div class="result-bars">' +
      (simple ? bar('Tasks Completed', results.deadlineCompletion, C.RESOURCES.energy.color) : bar('Academic Score', results.academicScore, C.RESOURCES.academic.color)) +
      (simple ? bar('Energy & Focus', results.resourceManagement, '#73d2ff') : bar('Project Completion', results.projectCompletion, C.RESOURCES.project.color)) +
      bar('Wellbeing', results.wellbeing, C.RESOURCES.wellbeing.color) +
      (simple ? bar('Academic/Project Balance', C.clamp(Math.round((results.academicScore+results.projectCompletion)/2),0,100), C.RESOURCES.academic.color) : bar('Resource Management', results.resourceManagement, '#73d2ff')) +
      (simple ? '' : bar('Deadline Completion', results.deadlineCompletion, C.RESOURCES.energy.color)) +
      (simple ? '' : bar('Lecture Attendance', results.attendance, '#c79bff')) +
      '</div>';
    if (results.passed && nextLevel) {
      html += '<div class="unlock-note">🎉 UNLOCKED: LEVEL ' + nextLevel.id + ' — ' + nextLevel.name + ' (' + nextLevel.weeks + ' weeks, ' +
        C.DIFFICULTIES[nextLevel.difficulty].label + ')!</div>';
    }
    if (newlyUnlocked.length) {
      html += '<div class="unlock-note">🏆 NEW ACHIEVEMENTS: ' + newlyUnlocked.map(a => a.icon + ' ' + a.name).join(' · ') + '</div>';
    }
    html += '<div class="modal-actions">' +
      (results.passed && nextLevel ? '<button class="btn btn-primary" data-res="next" type="button">NEXT LEVEL ▶</button>' : '') +
      '<button class="btn" data-res="replay" type="button">🎲 REPLAY NEW SCHEDULE</button>' +
      '<button class="btn btn-ghost" data-res="levels" type="button">LEVEL SELECT</button>' +
      '<button class="btn btn-ghost" data-res="achievements" type="button">ACHIEVEMENTS</button>' +
      '<button class="btn btn-ghost" data-res="title" type="button">MAIN MENU</button></div>';
    openModal(html, 'results-modal');
    $('modal-box').querySelectorAll('[data-res]').forEach(b => b.onclick = () => {
      SZ.audio.play('click');
      const a = b.dataset.res;
      if (a === 'next') SZ.game.goConfig(nextLevel.id);
      else if (a === 'replay') SZ.game.replayLevel();
      else if (a === 'levels') SZ.game.goLevels();
      else if (a === 'achievements') SZ.game.goAchievements();
      else if (a === 'title') SZ.game.goTitle();
    });
  }

  /* ---------------- HELP & MENU ---------------- */
  function showHelp() {
    openModal('<div class="modal-head"><h2>? HOW TO PLAY</h2><span class="modal-icon">🎓</span></div>' +
      '<ul class="help-list">' +
      '<li><b>Goal:</b> Each level gives you <b>5 tasks</b>. Finish all 5 before your stats run out to clear the level.</li>' +
      '<li><b>Move:</b> WASD / Arrow Keys. <b>Interact:</b> press <b>E</b> near a building or click a building.</li>' +
      '<li><b>4 Buildings:</b> Classroom, Library, Hostel, Club Room. Each has actions (including the 5 goal tasks).</li>' +
      '<li><b>Stats:</b> Energy, Focus, Wellbeing, Academic, Project. Every action costs/gives stats. If a key stat hits 0, you fail and retry.</li>' +
      '<li><b>Your choice:</b> You can do goal tasks or other actions (like Sleep/Break) to recover stats.</li>' +
      '<li><b>Win:</b> Complete all 5 tasks → next level unlocks. <b>Lose:</b> stats drained or turns run out → retry.</li>' +
      '</ul><div class="modal-actions"><button class="btn btn-primary" data-close="1" type="button">GOT IT!</button></div>');
    $('modal-box').querySelector('[data-close]').onclick = () => { SZ.audio.play('click'); closeModal(); };
  }

  function showMenu(run) {
    let confirmErase = false;
    function draw() {
      openModal('<div class="modal-head"><h2>☰ SEMESTER MENU</h2></div>' +
        '<p class="modal-desc">LEVEL ' + run.levelId + ' · Week ' + run.week + '/' + run.schedule.settings.weeks +
        ' · ' + C.DAYS[run.day] + ' ' + C.SLOTS[run.slot] + ' · Seed #' + run.seed + '</p>' +
        '<button class="choice-btn" data-m="resume" type="button"><strong>▶ RESUME SEMESTER</strong></button>' +
        '<button class="choice-btn" data-m="save" type="button"><strong>💾 SAVE &amp; MAIN MENU</strong></button>' +
        '<button class="choice-btn" data-m="levels" type="button"><strong>🎓 LEVEL SELECT</strong><small>Abandons current run (saved progress stays)</small></button>' +
        '<button class="choice-btn" data-m="achievements" type="button"><strong>🏆 ACHIEVEMENTS</strong></button>' +
        '<button class="choice-btn" data-m="help" type="button"><strong>? HOW TO PLAY</strong></button>' +
        '<button class="choice-btn" data-m="restart" type="button"><strong>🎲 RESTART LEVEL (NEW SCHEDULE)</strong></button>' +
        '<button class="choice-btn" data-m="erase" type="button"><strong style="color:var(--pink)">' +
        (confirmErase ? '⚠ CLICK AGAIN TO ERASE ALL SAVE DATA' : '🗑 ERASE ALL SAVE DATA') + '</strong></button>');
      $('modal-box').querySelectorAll('[data-m]').forEach(b => b.onclick = () => {
        SZ.audio.play('click');
        const a = b.dataset.m;
        if (a === 'erase' && !confirmErase) { confirmErase = true; draw(); return; }
        SZ.game.menuAction(a);
      });
    }
    draw();
  }

  SZ.ui = {
    show: show, showTitle: showTitle, renderCharacter: renderCharacter, renderLevels: renderLevels,
    renderConfig: renderConfig, renderConfigPreview: renderConfigPreview, renderCampusHUD: renderCampusHUD,
    renderTimetable: renderTimetable, renderAchievements: renderAchievements,
    showActivity: showActivity, showEvent: showEvent, showBoss: showBoss, showBossOutcome: showBossOutcome,
    showResults: showResults, showHelp: showHelp, showMenu: showMenu,
    openModal: openModal, closeModal: closeModal, isModalOpen: isModalOpen,
    toast: toast, setSoundButton: setSoundButton, chips: chips, drawCharacterPreview: drawCharacterPreview
  };
})(window);
