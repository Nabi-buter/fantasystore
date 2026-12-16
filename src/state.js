// ============================================================
//  STATE — save data, inventory, time, reputation
// ============================================================
'use strict';
G.SAVE_KEY = 'fantasystore_save_v1';

G.newState = function (name) {
  return {
    version: 1, name: name || '리오', day: 1, time: 6 * 60,
    gold: 60, hp: 10, maxHp: 10, stam: 100, maxStam: 100,
    inv: { herb: 1 }, tools: { axe: 1, pick: 0, sword: 1, rod: 0 }, event: null,
    flags: {}, upgrades: {}, decor: { owned: {}, placed: [] }, displays: new Array(8).fill(null),
    rep: { day: 0, night: 0 }, aff: {}, met: {},
    req: { active: {}, done: {} }, board: { day: [], night: [], refreshed: 0, done: 0 },
    ledger: {}, story: { step: 0 }, trend: 8, weather: 'clear',
    deepest: { mine: 0, ruins: 0 }, stats: { sold: 0, earned: 0, kills: 0, gathered: 0, crafted: 0, customers: 0 },
    today: { earned: 0, sold: 0, rep: 0 }, visits: 0, crafted: {}, location: 'shop', pos: null, playTime: 0,
  };
};

G.saveGame = function () {
  try {
    const S = G.state;
    S.location = G.world && G.world.map ? (G.world.map.type === 'shop' ? 'shop' : 'shop') : 'shop';
    localStorage.setItem(G.SAVE_KEY, JSON.stringify(S));
    return true;
  } catch (e) { console.error(e); return false; }
};
G.loadGame = function () {
  try {
    const raw = localStorage.getItem(G.SAVE_KEY);
    if (!raw) return null;
    const s = JSON.parse(raw);
    const base = G.newState(s.name);
    for (const k in base) if (s[k] === undefined) s[k] = base[k];
    if (s.tools.rod === undefined) s.tools.rod = 0;
    if (s.event === undefined) s.event = G.D.eventOf(s.day);
    return s;
  } catch (e) { return null; }
};
G.hasSave = () => { try { return !!localStorage.getItem(G.SAVE_KEY); } catch (e) { return false; } };

// ---------------- inventory ----------------
G.QMULT = [1, 1, 1.25, 1.6];
G.QNAME = ['', '', '★★', '★★★'];
G.inv = {
  parse(key) { const [id, q] = key.split('#'); return { id, q: q ? +q : 1 }; },
  key(id, q) { return q > 1 ? `${id}#${q}` : id; },
  add(id, n = 1, q = 1, notify = false) {
    const S = G.state, k = this.key(id, q);
    S.inv[k] = (S.inv[k] || 0) + n;
    if (notify) {
      G.audio.sfx('pickup');
      G.ui.pickupToast(id, n, q);
    }
    G.bus.emit('inv', id);
  },
  count(id) { let n = 0; for (const k in G.state.inv) if (this.parse(k).id === id) n += G.state.inv[k]; return n; },
  countKey(k) { return G.state.inv[k] || 0; },
  has(need) { for (const id in need) if (this.count(id) < need[id]) return false; return true; },
  take(id, n) {
    const S = G.state;
    for (const q of [1, 2, 3]) {
      const k = this.key(id, q);
      while (n > 0 && S.inv[k] > 0) { S.inv[k]--; n--; }
      if (S.inv[k] <= 0) delete S.inv[k];
    }
    G.bus.emit('inv', id);
  },
  takeKey(k, n = 1) { const S = G.state; S.inv[k] = (S.inv[k] || 0) - n; if (S.inv[k] <= 0) delete S.inv[k]; G.bus.emit('inv', this.parse(k).id); },
  takeAll(need) { for (const id in need) this.take(id, need[id]); },
  list(filter) {
    const out = [];
    for (const k in G.state.inv) {
      if (G.state.inv[k] <= 0) continue;
      const { id, q } = this.parse(k);
      const it = G.D.items[id];
      if (!it) continue;
      if (filter && !filter(it, q)) continue;
      out.push({ key: k, id, q, n: G.state.inv[k], it });
    }
    const order = ['potion', 'food', 'weapon', 'armor', 'goods', 'luxury', 'magic', 'mat', 'quest'];
    out.sort((a, b) => order.indexOf(a.it.cat) - order.indexOf(b.it.cat) || a.it.value - b.it.value || a.q - b.q);
    return out;
  },
};

// ---------------- time ----------------
G.time = {
  hour() { return Math.floor(G.state.time / 60) % 24; },
  abs() { return G.state.time; }, // minutes since 00:00 of current day (may exceed 1440)
  phase() {
    const t = G.state.time;
    if (t < 5 * 60 + 30) return 'night';
    if (t < 7 * 60) return 'dawn';
    if (t < 17 * 60) return 'day';
    if (t < 19 * 60) return 'dusk';
    return 'night';
  },
  isNightSide() { const t = G.state.time; return t >= 19 * 60 || t < 5 * 60; },
  shopWindow() {
    const t = G.state.time;
    if (t >= 8 * 60 && t < 18 * 60) return 'day';
    if (t >= 18 * 60 && t < 20 * 60 && G.state.flags.ending_done) return 'twilight';
    if (t >= 20 * 60 && t < 26 * 60) return 'night';
    return null;
  },
};

// ---------------- reputation ----------------
G.rep = {
  total() { return Math.floor(G.state.rep.day + G.state.rep.night); },
  rank() { let r = 0; G.D.ranks.forEach((k, i) => { if (G.rep.total() >= k.rep) r = i; }); return r; },
  add(faction, n) {
    if (faction === 'twilight') { this.add('day', n / 2); this.add('night', n / 2); return; }
    const before = this.rank();
    let mult = 1 + (G.state.upgrades.catbed ? 0.2 : 0) + (G.state.upgrades.fireplace ? 0.1 : 0);
    G.state.rep[faction] = Math.max(0, G.state.rep[faction] + n * (n > 0 ? mult : 1));
    G.state.today.rep += n;
    const after = this.rank();
    if (after > before) {
      G.audio.sfx('levelup');
      G.ui.banner(`상점 등급 상승!`, `「${G.D.ranks[after].name}」`);
      G.bus.emit('rankup', after);
    }
  },
};
