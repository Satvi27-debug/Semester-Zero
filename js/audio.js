/* SEMESTER ZERO — Lightweight Web Audio chiptune feedback (no external assets). */
(function (root) {
  'use strict';
  const SZ = root.SZ = root.SZ || {};
  let ctx = null;
  let enabled = true;

  function ensure() {
    if (!enabled) return null;
    try {
      if (!ctx) {
        const AC = root.AudioContext || root.webkitAudioContext;
        if (!AC) return null;
        ctx = new AC();
      }
      if (ctx.state === 'suspended') ctx.resume();
      return ctx;
    } catch (e) { return null; }
  }

  function tone(freq, duration, type, volume, delay) {
    const ac = ensure();
    if (!ac) return;
    const t0 = ac.currentTime + (delay || 0);
    const osc = ac.createOscillator();
    const gain = ac.createGain();
    osc.type = type || 'square';
    osc.frequency.setValueAtTime(freq, t0);
    gain.gain.setValueAtTime(0.0001, t0);
    gain.gain.exponentialRampToValueAtTime(volume || 0.06, t0 + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + duration);
    osc.connect(gain);
    gain.connect(ac.destination);
    osc.start(t0);
    osc.stop(t0 + duration + 0.02);
  }

  const SOUNDS = {
    click:  () => tone(440, 0.06, 'square', 0.04),
    step:   () => tone(180, 0.03, 'triangle', 0.02),
    door:   () => { tone(392, 0.07, 'square', 0.04); tone(587, 0.09, 'square', 0.04, 0.07); },
    action: () => { tone(523, 0.07, 'square', 0.05); tone(659, 0.09, 'square', 0.05, 0.07); },
    win:    () => { [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.11, 'square', 0.05, i * 0.09)); },
    lose:   () => { [330, 277, 220].forEach((f, i) => tone(f, 0.13, 'sawtooth', 0.04, i * 0.1)); },
    event:  () => { tone(660, 0.06, 'triangle', 0.05); tone(880, 0.08, 'triangle', 0.05, 0.08); },
    unlock: () => { [440, 554, 659, 880, 1109].forEach((f, i) => tone(f, 0.12, 'square', 0.05, i * 0.08)); }
  };

  SZ.audio = {
    setEnabled: function (v) { enabled = Boolean(v); },
    isEnabled: function () { return enabled; },
    play: function (name) { if (SOUNDS[name]) SOUNDS[name](); }
  };
})(window);
