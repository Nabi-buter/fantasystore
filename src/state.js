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
    flags: {}, upgrades: {}, decor: { owned: {}, placed: [] }, dex: { gather: {}, hunt: {} }, equip: { armor: null }, ach: {}, regulars: [], meets: {}, displays: new Array(8).fill(null),
    rep: { day: 0, night: 0 }, aff: {}, met: {},
    req: { active: {}, done: {} }, board: { day: [], night: [], refreshed: 0, done: 0 },
    ledger: {}, story: { step: 0 }, trend: 8, weather: 'clear',
    deepest: { mine: 0, ruins: 0 }, stats: { sold: 0, earned: 0, kills: 0, gathered: 0, crafted: 0, customers: 0 },
    today: { earned: 0, sold: 0, rep: 0, by: { day: {}, night: {} } }, visits: 0, crafted: {}, location: 'shop', pos: null, playTime: 0,
  };
};

// ---------------- save slots, validation, import / export ----------------
G.SLOTS = 3;
G.slot = 1;
G.slotKey = (n) => (n === 1 ? G.SAVE_KEY : G.SAVE_KEY + '_s' + n); // slot 1 keeps the legacy key
G.cleanName = function (v) {
  const s = String(v == null ? '' : v).replace(/[\u0000-\u001f\u007f-\u009f<>"'`&\\/{}\[\]]/g, '').replace(/\s+/g, ' ').trim();
  return Array.from(s).slice(0, 8).join('') || '리오';
};
(function () {
  const BAD = /[\u0000-\u001f\u007f<>"'`\\]/;
  const BADG = /[\u0000-\u001f\u007f<>"'`\\]/g;
  const FORBID = { __proto__: 1, constructor: 1, prototype: 1 };
  // generic deep clean: plain data only, no markup characters, bounded size
  function deep(v, depth) {
    if (v === null) return null;
    const t = typeof v;
    if (t === 'number') return Number.isFinite(v) ? Math.max(-1e12, Math.min(1e12, v)) : 0;
    if (t === 'boolean') return v;
    if (t === 'string') return v.replace(BADG, '').slice(0, 80);
    if (t !== 'object' || depth > 6) return undefined;
    if (Array.isArray(v)) return v.slice(0, 500).map((x) => { const d = deep(x, depth + 1); return d === undefined ? null : d; });
    const o = {};
    let n = 0;
    for (const k of Object.keys(v)) {
      if (++n > 3000) break;
      if (FORBID[k] || BAD.test(k) || k.length > 60) continue;
      const d = deep(v[k], depth + 1);
      if (d !== undefined) o[k] = d;
    }
    return o;
  }
  const isObj = (x) => x && typeof x === 'object' && !Array.isArray(x);
  const sameShape = (a, b) => (Array.isArray(b) ? Array.isArray(a) : isObj(b) ? isObj(a) : typeof a === typeof b && a !== null);
  const int = (v, a, b) => Math.max(a, Math.min(b, Math.round(+v || 0)));
  const num = (v, a, b) => Math.max(a, Math.min(b, Number.isFinite(+v) ? +v : a));
  G.sanitizeState = function (raw) {
    if (!isObj(raw)) return null;
    const s = deep(raw, 0);
    const base = G.newState();
    for (const k in base) if (base[k] !== null && !sameShape(s[k], base[k])) s[k] = base[k];
    for (const k of ['tools', 'rep', 'req', 'board', 'story', 'deepest', 'stats', 'today', 'decor', 'dex'])
      for (const kk in base[k]) if (!sameShape(s[k][kk], base[k][kk])) s[k][kk] = base[k][kk];
    const D = G.D;
    s.name = G.cleanName(s.name);
    s.day = int(s.day, 1, 99999);
    s.time = num(s.time, 5 * 60, 26 * 60 - 1);
    s.gold = int(s.gold, 0, 999999999);
    s.maxHp = int(s.maxHp, 10, 99); s.hp = num(s.hp, 1, s.maxHp);
    s.maxStam = int(s.maxStam, 50, 999); s.stam = num(s.stam, 0, s.maxStam);
    s.playTime = num(s.playTime, 0, 1e9);
    s.tools = { axe: int(s.tools.axe, 1, 3), pick: int(s.tools.pick, 0, 3), sword: int(s.tools.sword, 1, 3), rod: int(s.tools.rod, 0, 3) };
    const inv = {};
    for (const k in s.inv) {
      const [id, q] = k.split('#');
      if (!D.items[id] || (q !== undefined && !/^[23]$/.test(q))) continue;
      const n = int(s.inv[k], 0, 99999);
      if (n > 0) inv[k] = n;
    }
    s.inv = inv;
    const disp = new Array(8).fill(null);
    for (let i = 0; i < 8; i++) {
      const d = s.displays[i];
      if (!isObj(d) || typeof d.key !== 'string') continue;
      const [id, q] = d.key.split('#');
      if (!D.items[id] || (q !== undefined && !/^[23]$/.test(q))) continue;
      disp[i] = { key: d.key, price: int(d.price, 1, 9999999) };
    }
    s.displays = disp;
    // what each shelf last sold, for one-click restocking
    const last = new Array(8).fill(null);
    if (Array.isArray(s.lastDisp)) for (let i = 0; i < 8; i++) {
      const d = s.lastDisp[i];
      if (isObj(d) && typeof d.id === 'string' && D.items[d.id] && D.items[d.id].cat !== 'quest') last[i] = { id: d.id, q: int(d.q, 1, 3), price: int(d.price, 1, 9999999) };
    }
    s.lastDisp = last;
    s.rep = { day: num(s.rep.day, 0, 1e7), night: num(s.rep.night, 0, 1e7) };
    s.story.step = int(s.story.step, 0, 14);
    s.deepest = { mine: int(s.deepest.mine, 0, 6), ruins: int(s.deepest.ruins, 0, 20) };
    for (const k in s.stats) s.stats[k] = num(s.stats[k], 0, 1e12);
    // today's per-item sale counts (market saturation) live in today.by; everything else is a number
    const by = isObj(s.today.by) ? s.today.by : {};
    for (const k in s.today) if (k !== 'by') s.today[k] = num(s.today[k], -1e9, 1e12);
    s.today.by = { day: {}, night: {} };
    for (const f of ['day', 'night']) if (isObj(by[f])) for (const id in by[f]) if (D.items[id]) s.today.by[f][id] = int(by[f][id], 0, 9999);
    for (const k in s.aff) s.aff[k] = num(s.aff[k], 0, 10);
    for (const k in s.crafted) s.crafted[k] = int(s.crafted[k], 0, 1e9);
    for (const k in s.flags) if (s.flags[k] !== null && typeof s.flags[k] === 'object') delete s.flags[k];
    for (const k in s.upgrades) s.upgrades[k] = !!s.upgrades[k];
    s.trend = int(s.trend, 0, D.trends.length - 1);
    if (s.weather !== 'rain') s.weather = 'clear';
    if (!D.events[s.event]) s.event = D.eventOf ? D.eventOf(s.day) : null;
    if (!D.events[s.event]) s.event = null;
    // decor (G.decor loads after this file; validate lazily)
    const okDecor = (id) => !G.decor || !!G.decor.byId[id];
    const owned = {};
    for (const k in s.decor.owned) if (okDecor(k)) { const n = int(s.decor.owned[k], 0, 99); if (n) owned[k] = n; }
    const used = {};
    const inRange = (pl) => Number.isInteger(pl.tx) && Number.isInteger(pl.ty) && pl.tx >= 1 && pl.tx <= 20 && pl.ty >= 0 && pl.ty <= 11;
    s.decor.placed = s.decor.placed.filter((pl) => isObj(pl) && okDecor(pl.id) && inRange(pl)).slice(0, 60).map((pl) => ({ id: pl.id, tx: pl.tx, ty: pl.ty }))
      .filter((pl) => { used[pl.id] = (used[pl.id] || 0) + 1; return used[pl.id] <= (owned[pl.id] || 0); });
    s.decor.owned = owned;
    // equip: a single armour item key (id or id#q) whose item has a defence value
    { const k = s.equip.armor; const id = typeof k === 'string' ? k.split('#')[0] : null, q = typeof k === 'string' ? +(k.split('#')[1] || 1) : 1;
      s.equip = { armor: id && D.items[id] && D.items[id].def && [1, 2, 3].includes(q) ? k : null }; }
    // dex: only known ids, counts as bounded integers
    for (const k of ['gather', 'hunt']) if (!isObj(s.dex[k])) s.dex[k] = {};
    const NODES = G.maps && G.maps.NODE;
    for (const k in s.dex.gather) if (NODES && !NODES[k]) delete s.dex.gather[k]; else s.dex.gather[k] = int(s.dex.gather[k], 0, 1e9);
    for (const k in s.dex.hunt) if (!D.enemies[k]) delete s.dex.hunt[k]; else s.dex.hunt[k] = int(s.dex.hunt[k], 0, 1e9);
    delete s.dex.items;
    // regulars: a short list of plain records
    if (!Array.isArray(s.regulars)) s.regulars = [];
    s.regulars = s.regulars.filter((r) => isObj(r) && (r.f === 'day' || r.f === 'night') && typeof r.t === 'string' && (D.customerTypes[r.f] || []).some((t) => t.id === r.t)).slice(0, 10)
      .map((r) => ({ seed: int(r.seed, 0, 2e9), f: r.f, t: r.t, n: G.cleanName(r.n), v: int(r.v, 1, 9999), fav: typeof r.fav === 'string' && D.items[r.fav] ? r.fav : null, done: int(r.done, 0, 9999), nextAsk: int(r.nextAsk, 0, 99999), story: int(r.story, 0, 3), storyDay: int(r.storyDay, 0, 99999),
        req: isObj(r.req) && typeof r.req.id === 'string' && D.items[r.req.id] ? { id: r.req.id, n: int(r.req.n, 1, 20), due: int(r.req.due, 1, 99999), reward: Math.min(int(r.req.reward, 1, 5000), Math.round(D.items[r.req.id].value * int(r.req.n, 1, 20) * 1.6) + 10) } : null }));
    // twilight meetings: known pair ids only
    if (!isObj(s.meets)) s.meets = {};
    for (const k in s.meets) if (!G.meet || !G.meet.PAIRS.some((p) => p.id === k)) delete s.meets[k]; else s.meets[k] = int(s.meets[k], 1, 99999);
    // achievements: only known ids, day numbers
    if (!isObj(s.ach)) s.ach = {};
    for (const k in s.ach) if (!G.ach || !G.ach.LIST.some((a) => a[0] === k)) delete s.ach[k]; else s.ach[k] = int(s.ach[k], 1, 99999);
    s.shopOpen = null;
    s.location = 'shop';
    s.version = 1;
    return s;
  };
  G.saveGame = function () {
    try {
      const S = G.state;
      S.location = 'shop';
      localStorage.setItem(G.slotKey(G.slot), JSON.stringify(S));
      return true;
    } catch (e) { console.error(e); return false; }
  };
  G.loadGame = function (slot) {
    try {
      const raw = localStorage.getItem(G.slotKey(slot || G.slot));
      if (!raw) return null;
      return G.sanitizeState(JSON.parse(raw));
    } catch (e) { console.warn('save could not be read:', e.message); return null; }
  };
  G.hasSave = (slot) => {
    try {
      if (slot) return !!localStorage.getItem(G.slotKey(slot));
      for (let i = 1; i <= G.SLOTS; i++) if (localStorage.getItem(G.slotKey(i))) return true;
    } catch (e) { /* storage blocked */ }
    return false;
  };
  G.slotInfo = (slot) => {
    const s = G.loadGame(slot);
    if (!s) return G.hasSave(slot) ? { broken: true } : null;
    return { name: s.name, day: s.day, gold: s.gold, step: s.story.step, playTime: s.playTime, ending: !!s.flags.ending_done };
  };
  G.deleteSlot = (slot) => { try { localStorage.removeItem(G.slotKey(slot)); } catch (e) { /* ignore */ } };
  // portable text code: "FS1:" + base64(utf-8 JSON)
  G.exportSave = function () {
    const json = JSON.stringify(G.state);
    const bytes = new TextEncoder().encode(json);
    let bin = '';
    for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
    return 'FS1:' + btoa(bin);
  };
  G.importSave = function (text) {
    try {
      const t = String(text || '').trim().replace(/\s+/g, '');
      if (!t.startsWith('FS1:') || t.length > 2000000) return null;
      const bin = atob(t.slice(4));
      const bytes = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
      return G.sanitizeState(JSON.parse(new TextDecoder().decode(bytes)));
    } catch (e) { return null; }
  };
})();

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

// ---------- worn armour ----------
G.equip = {
  key() { return (G.state && G.state.equip && G.state.equip.armor) || null; },
  def() { const k = this.key(); if (!k) return 0; const { id, q } = G.inv.parse(k); const it = G.D.items[id]; return it && it.def ? it.def + (q >= 3 ? 1 : 0) : 0; },
  wear(key) {
    const S = G.state; const { id } = G.inv.parse(key);
    if (!G.D.items[id] || !G.D.items[id].def || !S.inv[key]) return false;
    G.inv.takeKey(key);
    if (S.equip.armor) { const o = G.inv.parse(S.equip.armor); G.inv.add(o.id, 1, o.q); }
    S.equip.armor = key; G.bus.emit('equip', key); return true;
  },
  // first armour ever obtained: explain that it can be worn
  init() {
    G.bus.on('inv', (id) => {
      const S = G.state; if (!S || !S.flags || S.flags.tip_armor || !G.D.items[id] || !G.D.items[id].def) return;
      S.flags.tip_armor = true;
      setTimeout(() => G.ui.toast('방어구는 팔 수도, 직접 입을 수도 있다. 가방(I)에서 「착용하기」 — 받는 피해가 줄어든다.', 'quest'), 600);
    });
  },
  remove() { const S = G.state; if (!S.equip.armor) return; const o = G.inv.parse(S.equip.armor); G.inv.add(o.id, 1, o.q); S.equip.armor = null; G.bus.emit('equip', null); },
};
