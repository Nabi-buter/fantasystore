// ============================================================
//  Fantasy Store — core utilities & shared namespace
// ============================================================
'use strict';
const G = (window.G = {});

G.W = 384; // internal resolution (pixels)
G.H = 216;
G.TS = 16; // tile size

G.U = {
  clamp: (v, a, b) => (v < a ? a : v > b ? b : v),
  lerp: (a, b, t) => a + (b - a) * t,
  dist: (ax, ay, bx, by) => Math.hypot(ax - bx, ay - by),
  sign: (v) => (v > 0 ? 1 : v < 0 ? -1 : 0),
  approach(v, target, step) {
    if (v < target) return Math.min(v + step, target);
    return Math.max(v - step, target);
  },
  // seeded RNG (mulberry32)
  rng(seed) {
    let a = seed >>> 0;
    const f = () => {
      a |= 0;
      a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
    f.int = (lo, hi) => lo + Math.floor(f() * (hi - lo + 1));
    f.pick = (arr) => arr[Math.floor(f() * arr.length)];
    f.chance = (p) => f() < p;
    return f;
  },
  hash(str) {
    let h = 2166136261;
    for (let i = 0; i < str.length; i++) {
      h ^= str.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return h >>> 0;
  },
  shuffle(arr, r = Math.random) {
    for (let i = arr.length - 1; i > 0; i--) {
      const j = Math.floor(r() * (i + 1));
      [arr[i], arr[j]] = [arr[j], arr[i]];
    }
    return arr;
  },
  fmtTime(min) {
    const m = Math.floor(min) % 60;
    let h = Math.floor(min / 60);
    const hh = h % 24;
    return `${String(hh).padStart(2, '0')}:${String(m - (m % 10)).padStart(2, '0')}`;
  },
  // colors
  hexToRgb(hex) {
    const n = parseInt(hex.slice(1), 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  },
  rgbToHex(r, g, b) {
    const c = (v) => G.U.clamp(Math.round(v), 0, 255).toString(16).padStart(2, '0');
    return '#' + c(r) + c(g) + c(b);
  },
  shade(hex, amt) {
    // amt -1..1 : darken / lighten, with a slight hue shift for nicer pixel-art ramps
    const [r, g, b] = G.U.hexToRgb(hex);
    if (amt < 0) {
      const k = 1 + amt;
      return G.U.rgbToHex(r * k, g * k * 0.97, b * k + (1 - k) * 30);
    }
    return G.U.rgbToHex(r + (255 - r) * amt, g + (255 - g) * amt, b + (255 - b) * amt * 0.85);
  },
  mix(h1, h2, t) {
    const a = G.U.hexToRgb(h1), b = G.U.hexToRgb(h2);
    return G.U.rgbToHex(a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t);
  },
  esc(s) {
    return String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  },
};

// simple event bus
G.bus = {
  h: {},
  on(ev, fn) { (this.h[ev] = this.h[ev] || []).push(fn); },
  emit(ev, ...a) { (this.h[ev] || []).forEach((f) => f(...a)); },
};

// Korean particle helper: 을/를, 이/가, 은/는 depending on batchim
G.josa = function (word, pair) {
  const ch = word.charCodeAt(word.length - 1);
  const has = ch >= 0xac00 && ch <= 0xd7a3 ? (ch - 0xac00) % 28 !== 0 : false;
  const [a, b] = pair.split('/');
  return word + (has ? a : b);
};

// player options (accessibility / comfort), kept per browser, not in the save
G.opts = (function () {
  const o = { shake: true, aim: true, bigText: false, tellSound: true, guide: true };
  try { const s = JSON.parse(localStorage.getItem('fantasystore_opts') || 'null'); if (s && typeof s === 'object') for (const k in o) if (typeof s[k] === 'boolean') o[k] = s[k]; } catch (e) {}
  o.save = function () { try { localStorage.setItem('fantasystore_opts', JSON.stringify({ shake: o.shake, aim: o.aim, bigText: o.bigText, tellSound: o.tellSound, guide: o.guide })); } catch (e) {} };
  o.apply = function () { if (document.body) document.body.classList.toggle('bigtext', o.bigText); };
  return o;
})();
