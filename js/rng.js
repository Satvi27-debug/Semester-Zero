/* SEMESTER ZERO — Deterministic seeded RNG utilities. */
(function (root) {
  'use strict';
  const SZ = root.SZ = root.SZ || {};

  function hashString(str) {
    let h = 2166136261 >>> 0;
    const s = String(str);
    for (let i = 0; i < s.length; i++) {
      h ^= s.charCodeAt(i);
      h = Math.imul(h, 16777619) >>> 0;
    }
    return h >>> 0;
  }

  function mulberry32(seed) {
    let a = seed >>> 0;
    return function () {
      a = (a + 0x6D2B79F5) >>> 0;
      let t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function create(seed) {
    const next = mulberry32(typeof seed === 'number' ? seed : hashString(seed));
    return {
      seed: seed,
      next: next,
      int: function (min, max) { return Math.floor(next() * (max - min + 1)) + min; },
      pick: function (arr) { return arr[Math.floor(next() * arr.length)]; },
      shuffle: function (arr) {
        const a = arr.slice();
        for (let i = a.length - 1; i > 0; i--) {
          const j = Math.floor(next() * (i + 1));
          const tmp = a[i]; a[i] = a[j]; a[j] = tmp;
        }
        return a;
      },
      chance: function (p) { return next() < p; }
    };
  }

  SZ.rng = { hashString: hashString, create: create, randomSeed: function () {
    return Math.floor(Math.random() * 0x7fffffff) + 1;
  }};
})(window);
