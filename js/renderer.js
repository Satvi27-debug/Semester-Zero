/* SEMESTER ZERO — Pixel-art HTML Canvas campus renderer.
   Draws a 480x300 retro campus scaled up with nearest-neighbour pixels. */
(function (root) {
  'use strict';
  const SZ = root.SZ = root.SZ || {};
  const C = SZ.config;
  const W = C.WORLD.width, H = C.WORLD.height;

  let canvas = null, ctx = null;
  let view = { player: { x: 240, y: 208, dir: 'down', frame: 0, moving: false },
    palette: C.PALETTES[0], appearance: C.APPEARANCES[0],
    near: null, hover: null, target: null, evening: false, run: null };
  let sparkles = [];
  let npcs = [
    { x: 190, y: 136, dir: 'right', t: 0, speed: 14, top: '#5cb47b', hair: '#4a3228', skin: '#e8b78c' },
    { x: 290, y: 166, dir: 'left', t: 1.4, speed: 12, top: '#c267a8', hair: '#232c3d', skin: '#d99e73' },
    { x: 150, y: 264, dir: 'right', t: 2.7, speed: 10, top: '#4b96d4', hair: '#7a4a2b', skin: '#f2c49b' },
    { x: 336, y: 146, dir: 'down', t: 0.8, speed: 11, top: '#e6b84c', hair: '#241c2e', skin: '#a86c4d' }
  ];

  const SOLIDS = [];
  C.BUILDINGS.forEach(b => SOLIDS.push({ x: b.x + 2, y: b.y + 2, w: b.w - 4, h: b.h - 4 }));
  SOLIDS.push({ x: 220, y: 132, w: 40, h: 36 }); /* fountain */
  const TREES = [
    [16, 148], [464, 148], [184, 52], [296, 52], [184, 244], [296, 244],
    [208, 18], [272, 18], [208, 282], [272, 282], [14, 34], [466, 34],
    [14, 266], [466, 266]
  ];
  TREES.forEach(([x, y]) => SOLIDS.push({ x: x - 7, y: y - 7, w: 14, h: 14 }));

  function px(x, y, w, h, col) {
    ctx.fillStyle = col;
    ctx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
  }

  function init(el) {
    canvas = el;
    canvas.width = W;
    canvas.height = H;
    ctx = canvas.getContext('2d');
    ctx.imageSmoothingEnabled = false;
  }

  function setView(next) { Object.assign(view, next); }

  function spawnSparkle(x, y, color) {
    for (let i = 0; i < 10; i++) {
      sparkles.push({ x: x, y: y, vx: (Math.random() - 0.5) * 34, vy: -Math.random() * 30 - 8,
        life: 0.6 + Math.random() * 0.4, max: 1, color: color || '#ffd166', size: Math.random() > 0.5 ? 2 : 1 });
    }
  }

  function screenToWorld(clientX, clientY) {
    if (!canvas) return { x: 0, y: 0 };
    const rect = canvas.getBoundingClientRect();
    return {
      x: (clientX - rect.left) / rect.width * W,
      y: (clientY - rect.top) / rect.height * H
    };
  }

  function collides(x, y) {
    const r = 5;
    if (x < 8 + r || x > W - 8 - r || y < 8 + r || y > H - 8 - r) return true;
    for (const s of SOLIDS) {
      if (x + r > s.x && x - r < s.x + s.w && y + r > s.y && y - r < s.y + s.h) return true;
    }
    return false;
  }

  /* Move with axis-separated sliding collision. Returns true if position changed. */
  function moveEntity(ent, dx, dy) {
    let moved = false;
    if (dx && !collides(ent.x + dx, ent.y)) { ent.x += dx; moved = true; }
    if (dy && !collides(ent.x, ent.y + dy)) { ent.y += dy; moved = true; }
    return moved;
  }

  function drawGrass(time) {
    px(0, 0, W, H, '#5b9d63');
    /* subtle pixel texture patches */
    for (let y = 4; y < H; y += 12) {
      for (let x = 4; x < W; x += 12) {
        const hash = ((x * 13 + y * 7) % 11);
        if (hash === 0) px(x, y, 3, 2, '#69ab6f');
        else if (hash === 1) px(x + 4, y + 3, 2, 2, '#4f8c59');
        else if (hash === 2) px(x + 1, y + 6, 2, 1, '#78b87a');
      }
    }
    /* Stone walkways */
    const stone = '#cbbfa3', edge = '#a89c82';
    px(0, 140, W, 26, edge); px(0, 143, W, 20, stone);
    px(226, 0, 28, H, edge); px(229, 0, 22, H, stone);
    px(160, 0, 12, H, edge); px(162, 0, 8, H, stone);
    px(308, 0, 12, H, edge); px(310, 0, 8, H, stone);
    px(0, 126, W, 8, edge); px(0, 127, W, 5, stone);
    px(0, 180, W, 8, edge); px(0, 181, W, 5, stone);
    /* Stone tile seams */
    for (let x = 8; x < W; x += 16) { px(x, 143, 1, 20, '#bdb094'); px(x + 8, 181, 1, 5, '#bdb094'); }
    for (let y = 8; y < H; y += 16) { px(229, y, 22, 1, '#bdb094'); }
    /* Flower beds near the quad */
    [[176, 138], [282, 138], [176, 172], [282, 172]].forEach(([x, y]) => {
      px(x - 10, y - 5, 20, 10, '#4a7d4f');
      px(x - 9, y - 4, 18, 8, '#6ba765');
      ['#ff8fa3', '#ffd166', '#d7a8ff', '#ffffff'].forEach((c, i) => {
        px(x - 7 + i * 5, y - 2 + (i % 2) * 3, 2, 2, c);
      });
    });
    /* Animated drifting leaves */
    for (let i = 0; i < 6; i++) {
      const lx = ((time * (7 + i * 2) + i * 83) % (W + 20)) - 10;
      const ly = 40 + i * 38 + Math.sin(time * 1.6 + i) * 6;
      px(lx, ly, 2, 2, i % 2 ? '#d9b45b' : '#e68c5b');
    }
  }

  function drawFountain(time) {
    px(218, 130, 44, 40, '#8f8b7b');
    px(220, 132, 40, 36, '#b7b2a0');
    px(224, 136, 32, 28, '#4b9ec9');
    px(226, 138, 28, 24, '#6fc6e8');
    px(236, 142, 8, 16, '#9c9a8e');
    px(234, 140, 12, 5, '#c2bfb2');
    const shimmer = Math.sin(time * 4) * 2;
    px(228 + shimmer, 144, 4, 2, '#d8f6ff');
    px(246 - shimmer, 154, 4, 2, '#d8f6ff');
    px(239, 137 + Math.abs(Math.sin(time * 6)) * -4, 2, 4, '#dcf8ff');
  }

  function drawTree(x, y, time) {
    px(x - 2, y + 4, 4, 9, '#6e4a30');
    px(x - 8, y - 7, 16, 14, '#2f6b46');
    px(x - 6, y - 10, 12, 14, '#3c8655');
    px(x - 4, y - 12, 8, 8, '#4fa265');
    px(x - 3, y - 9, 3, 3, '#79c47c');
    if (Math.sin(time * 2 + x) > 0.6) px(x + 5, y - 4, 2, 2, '#ffd166');
  }

  function drawBench(x, y) {
    px(x - 9, y - 3, 18, 3, '#a97342');
    px(x - 9, y + 1, 18, 3, '#8f5f36');
    px(x - 8, y + 4, 2, 4, '#5a4430');
    px(x + 6, y + 4, 2, 4, '#5a4430');
  }

  function drawLamp(x, y, evening) {
    px(x - 1, y - 14, 2, 18, '#4e5663');
    px(x - 3, y - 17, 6, 4, evening ? '#ffe9a8' : '#aeb6c2');
    if (evening) {
      ctx.globalAlpha = 0.16 + Math.sin(Date.now() * 0.004) * 0.03;
      px(x - 12, y - 24, 24, 24, '#ffe9a8');
      ctx.globalAlpha = 1;
    }
  }

  function drawBuilding(b, time, highlighted, evening) {
    const x = b.x, y = b.y, w = b.w, h = b.h;
    /* Shadow */
    px(x + 4, y + 5, w, h, 'rgba(24,42,34,0.28)');
    /* Walls */
    px(x, y + 10, w, h - 10, '#6a5a4b');
    px(x + 3, y + 12, w - 6, h - 15, b.color);
    /* Roof */
    px(x - 3, y, w + 6, 14, b.roof);
    px(x - 1, y + 2, w + 2, 9, b.roof);
    for (let rx = x + 2; rx < x + w - 2; rx += 10) px(rx, y + 2, 1, 10, 'rgba(0,0,0,0.14)');
    /* Roof trim */
    px(x - 3, y + 13, w + 6, 2, 'rgba(0,0,0,0.22)');
    /* Windows */
    for (let wx = x + 12; wx < x + w - 18; wx += 26) {
      const lit = evening || ((wx + y) % 3 === 0);
      px(wx, y + 24, 14, 14, '#3a4454');
      px(wx + 2, y + 26, 10, 10, lit ? '#ffe29a' : '#8fc4d9');
      px(wx + 7, y + 26, 1, 10, '#3a4454');
      px(wx + 2, y + 30, 10, 1, '#3a4454');
    }
    /* High-contrast building sign. Bottom-row buildings place the sign below
       the upper doorway so the door can never cover the building name. */
    const label = b.name.toUpperCase();
    const signW = Math.min(w - 8, Math.max(92, label.length * 7 + 24));
    const signX = x + Math.round((w - signW) / 2);
    const signY = (b.doorY <= y + h / 2) ? y + 39 : y + 14;
    px(signX - 3, signY - 2, signW + 6, 23, '#0b1424');
    px(signX, signY, signW, 19, '#fff4d6');
    px(signX + 2, signY + 2, signW - 4, 15, '#172b45');
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 9px monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, x + w / 2, signY + 9.5, signW - 10);
    /* Pending-task indicator for this building */
    const pending = view.run && Array.isArray(view.run.goals)
      ? view.run.goals.filter(g => g.location === b.id && !g.done && !g.failed).length : 0;
    if (pending > 0) {
      px(x + w - 18, y - 8, 16, 13, '#1b2036');
      px(x + w - 17, y - 7, 14, 11, '#ffd166');
      ctx.fillStyle = '#1b2036';
      ctx.font = 'bold 9px monospace';
      ctx.fillText('!' + pending, x + w - 10, y - 1);
    }
    /* Door */
    const dx = b.doorX - 9;
    const dy = (b.doorY > y + h / 2) ? y + h - 15 : y + 15;
    px(dx - 2, dy - 2, 22, 18, '#3d312b');
    px(dx, dy, 18, 16, '#7a4f35');
    px(dx + 2, dy + 2, 14, 12, '#aa7450');
    px(dx + 12, dy + 8, 2, 2, '#ffd166');
    /* Awning over door */
    px(dx - 4, dy - 5, 26, 4, b.roof);
    /* Highlight glow when near or hovered */
    if (highlighted) {
      const pulse = 0.3 + Math.sin(time * 5) * 0.12;
      ctx.strokeStyle = '#ffe27a';
      ctx.lineWidth = 2;
      ctx.globalAlpha = pulse + 0.45;
      ctx.strokeRect(x - 3.5, y - 3.5, w + 7, h + 7);
      ctx.globalAlpha = 1;
      /* Floating E badge above door */
      const bx = b.doorX - 7, by = b.doorY + (b.doorY > y + h / 2 ? 8 : -22);
      px(bx, by, 14, 13, '#222638');
      px(bx + 1, by + 1, 12, 11, '#ffd166');
      ctx.fillStyle = '#222638';
      ctx.font = 'bold 9px monospace';
      ctx.fillText('E', b.doorX, by + 7);
    }
  }

  function drawStudent(ent, palette, appearance, time, isPlayer) {
    const x = Math.round(ent.x), y = Math.round(ent.y);
    const bob = ent.moving ? (Math.floor(time * 9) % 2) : 0;
    const dir = ent.dir || 'down';
    /* Shadow */
    ctx.fillStyle = 'rgba(0,0,0,0.25)';
    ctx.fillRect(x - 5, y + 4, 10, 3);
    /* Legs */
    px(x - 4, y + 2 + bob, 3, 4, palette.bottom);
    px(x + 1, y + 2 - bob, 3, 4, palette.bottom);
    /* Body / hoodie */
    px(x - 5, y - 5 + bob * 0.5, 10, 8, palette.top);
    px(x - 4, y - 4 + bob * 0.5, 8, 4, palette.accent);
    /* Backpack if facing away */
    if (isPlayer && dir === 'up') px(x - 4, y - 4, 8, 6, '#5b4636');
    /* Arms */
    px(x - 7, y - 4 + bob, 2, 6, palette.top);
    px(x + 5, y - 4 - bob, 2, 6, palette.top);
    /* Head */
    px(x - 4, y - 13 + bob * 0.5, 8, 8, palette.skin);
    /* Hair by appearance */
    if (appearance === 'long') {
      px(x - 5, y - 14, 10, 4, palette.hair);
      px(x - 5, y - 11, 2, 8, palette.hair);
      px(x + 3, y - 11, 2, 8, palette.hair);
    } else if (appearance === 'spiky') {
      px(x - 5, y - 14, 10, 3, palette.hair);
      px(x - 4, y - 16, 2, 3, palette.hair);
      px(x, y - 17, 2, 4, palette.hair);
      px(x + 3, y - 15, 2, 3, palette.hair);
    } else if (appearance === 'messy') {
      px(x - 5, y - 14, 10, 4, palette.hair);
      px(x - 5, y - 12, 2, 4, palette.hair);
      px(x + 3, y - 13, 3, 3, palette.hair);
    } else {
      px(x - 5, y - 14, 10, 4, palette.hair);
      px(x - 5, y - 12, 2, 2, palette.hair);
    }
    /* Face / accessories for front-facing */
    if (dir === 'down' || dir === 'left' || dir === 'right') {
      const ex = dir === 'left' ? -2 : (dir === 'right' ? 1 : -2);
      px(x + ex, y - 9, 1, 1, '#2d2430');
      if (dir === 'down') px(x + 2, y - 9, 1, 1, '#2d2430');
      if (appearance === 'scholar') {
        px(x - 3, y - 10, 3, 2, 'rgba(50,60,80,0.55)');
        px(x + 1, y - 10, 3, 2, 'rgba(50,60,80,0.55)');
      } else if (appearance === 'dreamer') {
        px(x - 6, y - 12, 2, 5, '#4c5670');
        px(x + 4, y - 12, 2, 5, '#4c5670');
      } else if (appearance === 'athlete') {
        px(x - 5, y - 14, 10, 2, '#e05c5c');
      } else if (appearance === 'rebel') {
        px(x - 5, y - 12, 10, 2, palette.top);
      }
    }
  }

  function render(time) {
    if (!ctx) return;
    ctx.imageSmoothingEnabled = false;
    const evening = view.evening;
    drawGrass(time);
    /* Benches & lamps */
    [[206, 112], [274, 112], [206, 198], [274, 198]].forEach(([x, y]) => drawBench(x, y));
    [[168, 140], [312, 140], [168, 186], [312, 186], [240, 46], [240, 258]].forEach(([x, y]) => drawLamp(x, y, evening));
    drawFountain(time);
    TREES.forEach(([x, y]) => drawTree(x, y, time));
    C.BUILDINGS.forEach(b => {
      const hi = (view.near && view.near.id === b.id) || (view.hover && view.hover.id === b.id);
      drawBuilding(b, time, hi, evening);
    });
    /* NPCs */
    npcs.forEach(n => {
      const t = time * 0.5 + n.t;
      n.x += Math.sin(t) * n.speed * 0.012;
      n.y += Math.cos(t * 0.8) * n.speed * 0.008;
      n.x = Math.max(20, Math.min(W - 20, n.x));
      n.y = Math.max(20, Math.min(H - 20, n.y));
      n.dir = Math.sin(t) > 0 ? 'right' : 'left';
      drawStudent(n, { skin: n.skin, hair: n.hair, top: n.top, bottom: '#3b4356', accent: '#ffe29a' }, 'scholar', time, false);
    });
    /* Auto-walk target marker */
    if (view.target) {
      ctx.strokeStyle = '#ffd166';
      ctx.lineWidth = 1;
      const r = 4 + Math.sin(time * 8) * 2;
      ctx.strokeRect(Math.round(view.target.x - r), Math.round(view.target.y - r), r * 2, r * 2);
    }
    /* Player */
    drawStudent(view.player, view.palette, view.appearance, time, true);
    /* Time-of-day tint */
    if (evening) {
      ctx.fillStyle = 'rgba(52, 40, 90, 0.16)';
      ctx.fillRect(0, 0, W, H);
    }
    /* Sparkles */
    for (let i = sparkles.length - 1; i >= 0; i--) {
      const s = sparkles[i];
      s.life -= 0.016;
      s.x += s.vx * 0.016;
      s.y += s.vy * 0.016;
      s.vy += 30 * 0.016;
      if (s.life <= 0) { sparkles.splice(i, 1); continue; }
      ctx.globalAlpha = Math.min(1, s.life * 2);
      px(s.x, s.y, s.size, s.size, s.color);
      ctx.globalAlpha = 1;
    }
  }

  SZ.renderer = {
    init: init,
    setView: setView,
    render: render,
    screenToWorld: screenToWorld,
    collides: collides,
    moveEntity: moveEntity,
    spawnSparkle: spawnSparkle
  };
})(window);
