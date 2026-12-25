/* FTC Manager — core: namespace, RNG, helpers, save system */
(function (root) {
  'use strict';
  const G = (root.FTC = { VERSION: '0.33.0' });
  const SAVE_KEY = 'ftc-manager-save-v4';

  /** Small seeded PRNG (mulberry32). Returns a function producing floats in [0,1). */
  G.Rng = function (seed) {
    let s = seed >>> 0;
    return function () {
      s = (s + 0x6d2b79f5) >>> 0;
      let t = s;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  };

  /** Career RNG: its seed lives in the save so reloading doesn't reroll the world. */
  G.rand = function () {
    const st = G.state;
    st.seed = (st.seed + 0x6d2b79f5) >>> 0;
    let t = st.seed;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };

  const U = (G.U = {});
  U.clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  /** 1 → '1st', 2 → '2nd', 11 → '11th'. */
  U.ordinal = (n) => n + ((n % 100 >= 11 && n % 100 <= 13) ? 'th' : ['th', 'st', 'nd', 'rd'][n % 10] || 'th');
  U.rint = (a, b, r) => a + Math.floor((r || G.rand)() * (b - a + 1));
  U.pick = (arr, r) => arr[Math.floor((r || G.rand)() * arr.length)];
  /** Roughly normal value in [-1,1]. */
  U.bell = (r) => { r = r || G.rand; return (r() + r() + r()) / 1.5 - 1; };
  U.shuffle = (arr, r) => {
    const a = arr.slice();
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor((r || G.rand)() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  };
  U.money = (n) => (n < 0 ? '-$' : '$') + Math.abs(Math.round(n)).toLocaleString('en-US');
  U.avg = (arr) => (arr.length ? arr.reduce((a, b) => a + b, 0) / arr.length : 0);
  U.esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  const store = () => { try { return root.localStorage || null; } catch (e) { return null; } };
  /* Careers are kept in numbered slots. Slot 1 uses the key from before there were several. */
  G.SLOTS = 3;
  G.slot = 1;
  const slotKey = (n) => SAVE_KEY + (n > 1 ? '-' + n : '');
  const readSlot = function (n) {
    const s = store();
    try {
      const st = JSON.parse((s && s.getItem(slotKey(n))) || 'null');
      return st && st.v === 4 ? st : null;
    } catch (e) { return null; }
  };
  G.save = function () {
    const s = store();
    if (!s || !G.state) return false;
    try { s.setItem(slotKey(G.slot), JSON.stringify(G.state)); return true; } catch (e) { return false; }
  };
  /** Load a slot and make it the one being played. */
  G.load = function (n) {
    const st = readSlot(n || G.slot);
    if (!st) return false;
    G.slot = n || G.slot;
    G.state = st;
    return true;
  };
  /** What is in each slot: [{ slot, st }], st null when it is empty. */
  G.careers = () => Array.from({ length: G.SLOTS }, (_, i) => ({ slot: i + 1, st: readSlot(i + 1) }));
  /** The first empty slot, or 0 when they are all taken. */
  G.freeSlot = () => (G.careers().find((x) => !x.st) || { slot: 0 }).slot;
  /** The career as a file: the save wrapped with a marker so a stray JSON file is not mistaken for one. */
  G.exportSave = function () {
    if (!G.state) return null;
    return JSON.stringify({ game: 'ftc-manager', version: G.VERSION, saved: new Date().toISOString(), state: G.state });
  };
  /** Load a career from an exported file's text. Returns '' on success, otherwise why it failed. */
  G.importSave = function (text) {
    let data;
    try { data = JSON.parse(text); } catch (e) { return 'That file is not an FTC Manager save.'; }
    const st = data && data.game === 'ftc-manager' ? data.state : data;
    if (!st || typeof st !== 'object' || !st.team || !st.robot) return 'That file is not an FTC Manager save.';
    if (st.v !== 4) return 'That save is from an older version of the game and cannot be loaded.';
    G.state = st;
    G.save();
    return '';
  };
  G.wipe = function (n) { const s = store(); if (s) s.removeItem(slotKey(n || G.slot)); };
})(typeof window !== 'undefined' ? window : globalThis);
