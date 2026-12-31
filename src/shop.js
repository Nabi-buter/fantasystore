// ============================================================
//  SHOP — customers, pricing reactions, queue, thieves, NPC visits
// ============================================================
'use strict';
G.shop = (function () {
  const U = G.U;
  const SH = () => G.maps.SHOP;
  let session = null;

  // ------------------------------------------------------------
  //  pricing
  // ------------------------------------------------------------
  function tolerance(ctype) {
    const up = G.state.upgrades;
    return 1 + (up.plant ? 0.03 : 0) + (up.rug ? 0.05 : 0) + (up.chandelier ? 0.07 : 0) + ((ctype ? ctype.budget : 1) - 1) * 0.18;
  }
  function trendMult(it, faction) {
    const tr = G.D.trends[G.state.trend];
    if (!tr || !tr.faction) return 1;
    if ((tr.faction === faction || faction === 'twilight') && tr.cat === it.cat) return tr.mult;
    return 1;
  }
  // calendar event bonus
  function eventMult(it, faction) {
    const ev = G.D.events[G.state.event];
    if (!ev || !ev.faction || (ev.faction !== faction && faction !== 'twilight')) return 1;
    if (ev.cats && !ev.cats.includes(it.cat)) return 1;
    return ev.mult;
  }
  function eventRate(faction) {
    const ev = G.D.events[G.state.event];
    return ev && ev.faction === faction ? ev.rate : 1;
  }
  function tasteOf(it, faction) {
    if (faction === 'twilight') return Math.max(it.taste.day, it.taste.night) * 1.1;
    return it.taste[faction];
  }
  // fair value a customer of this faction/type would pay
  function fairValue(id, q, faction, ctype) {
    const it = G.D.items[id];
    let v = it.value * tasteOf(it, faction) * G.QMULT[q] * trendMult(it, faction) * eventMult(it, faction);
    if (ctype && ctype.likes.includes(it.cat)) v *= 1.12;
    if (it.cat === 'food' && G.state.upgrades.fireplace) v *= 1.1;
    if ((it.cat === 'luxury' || it.cat === 'magic') && G.state.upgrades.vitrine) v *= 1.1;
    v *= satMult(id, faction);
    v *= G.decor.priceMult(faction);
    return v;
  }
  function suggestPrice(id, q) { const it = G.D.items[id]; return Math.max(1, Math.round(it.value * G.QMULT[q])); }

  function react(price, id, q, faction, ctype) {
    const it = G.D.items[id];
    if (tasteOf(it, faction) <= 0.35) return 'meh-no';
    const fv = fairValue(id, q, faction, ctype);
    const r = price / fv, tol = tolerance(ctype);
    if (r <= 0.8) return 'heart';
    if (r <= 1.0 * tol) return 'happy';
    if (r <= 1.18 * tol) return Math.random() < 0.55 ? 'meh' : 'meh-no';
    return 'angry';
  }
  function ledgerNote(id, q, faction, price, reaction) {
    const L = (G.state.ledger[id] = G.state.ledger[id] || { day: [], night: [] });
    const f = faction === 'twilight' ? 'day' : faction;
    const norm = Math.round(price / G.QMULT[q]);
    const arr = L[f];
    const i = arr.findIndex((e) => e[0] === norm);
    if (i >= 0) arr.splice(i, 1);
    arr.push([norm, reaction]);
    arr.sort((a, b) => a[0] - b[0]);
    while (arr.length > 6) arr.splice(arr.length > 6 && Math.random() < 0.5 ? 0 : arr.length - 1, 1);
  }

  // ------------------------------------------------------------
  //  today's market: the same thing sold over and over loses its shine,
  //  so a varied shelf beats a wall of potions
  // ------------------------------------------------------------
  function soldToday(id, faction) {
    const t = G.state.today; if (!t.by || typeof t.by !== 'object') t.by = { day: {}, night: {} }; for (const f of ['day', 'night']) if (!t.by[f] || typeof t.by[f] !== 'object') t.by[f] = {};
    return (t.by[faction === 'night' ? 'night' : 'day'] || {})[id] || 0;
  }
  function satMult(id, faction) { const n = soldToday(id, faction); return n <= 2 ? 1 : Math.max(0.7, 1 - 0.06 * (n - 2)); }
  function noteSold(id, faction) { soldToday(id, faction); const b = G.state.today.by[faction === 'night' ? 'night' : 'day']; b[id] = (b[id] || 0) + 1; }
  // set displays: complementary things on neighbouring shelves sell together
  const SETS = [
    { a: 'weapon', b: 'armor', name: '무장 세트' },
    { a: 'potion', b: 'food', name: '여행 보급 세트' },
    { a: 'luxury', b: 'goods', name: '선물 세트' },
    { a: 'magic', b: 'potion', name: '마법사 세트' },
  ];
  function setOf(ca, cb) { return SETS.find((s) => (s.a === ca && s.b === cb) || (s.a === cb && s.b === ca)) || null; }
  function neighbors(i) {
    const P = SH().pedestals, n = G.world.map.pedestals ? G.world.map.pedestals.length : 4;
    return [i - 1, i + 1].filter((j) => j >= 0 && j < n && P[j][1] === P[i][1] && Math.abs(P[j][0] - P[i][0]) === 2);
  }
  function catAt(i) { const d = G.state.displays[i]; return d && !d.reserved && G.D.items[G.inv.parse(d.key).id] ? G.D.items[G.inv.parse(d.key).id].cat : null; }
  function partnerFor(i) {
    const ca = catAt(i); if (!ca) return null;
    for (const j of neighbors(i)) { const st = setOf(ca, catAt(j)); if (st) return { slot: j, set: st }; }
    return null;
  }
  // for the display panel: which sets this shelf is part of right now
  function setsAt(i) { const ca = catAt(i); return ca ? neighbors(i).map((j) => setOf(ca, catAt(j))).filter(Boolean).map((s) => s.name) : []; }

  // ------------------------------------------------------------
  //  session control
  // ------------------------------------------------------------
  function isOpen() { return !!session; }
  function open(faction) {
    const S = G.state;
    session = { faction, spawnT: 1.5, customers: [], queue: [], sold: 0, earned: 0, rep: 0, npcQueue: [], npcT: 6, served: 0, meetT: faction === 'twilight' ? 10 + Math.random() * 15 : -1 };
    S.shopOpen = faction;
    // decide named NPC visits
    const cands = G.story.npcVisitCandidates(faction);
    session.npcQueue = cands.slice(0, 3);
    G.audio.sfx('bell');
    G.ui.banner(faction === 'day' ? '낮 장사 시작!' : faction === 'night' ? '밤 장사 시작!' : '황혼 시장 개장!', faction === 'day' ? '용사와 사람들이 찾아옵니다' : faction === 'night' ? '마왕의 백성들이 찾아옵니다' : '낮과 밤의 손님이 함께 찾아옵니다');
    G.game.updateMusic();
    G.bus.emit('shopOpen', faction);
  }
  function close(reason) {
    if (!session) return;
    const s = session;
    // return reserved items
    for (const c of s.customers) if (c.carry) returnToShelf(c);
    session = null;
    G.state.shopOpen = null;
    G.world.actors = G.world.actors.filter((a) => !a.customer);
    G.game.updateMusic();
    G.ui.shopSummary(s, reason);
    G.bus.emit('shopClose', s);
  }
  function returnToShelf(c) {
    const bd = c.carry && c.carry.bundle;
    if (bd) { if (!G.state.displays[bd.slot]) G.state.displays[bd.slot] = { key: bd.key, price: bd.price }; else G.inv.add(bd.id, 1, bd.q); c.carry.bundle = null; }
    const d = G.state.displays[c.carry.slot];
    if (!d) { G.state.displays[c.carry.slot] = { key: c.carry.key, price: c.carry.price }; }
    else G.inv.add(G.inv.parse(c.carry.key).id, 1, G.inv.parse(c.carry.key).q);
    c.carry = null;
  }

  // ------------------------------------------------------------
  //  customers
  // ------------------------------------------------------------
  function viewSpot(i) { const [tx, ty] = SH().pedestals[i]; return { x: tx * 16 + 8, y: ty * 16 + 30 }; }
  function displayedSlots() {
    const out = [];
    const n = G.world.map.pedestals ? G.world.map.pedestals.length : 4;
    for (let i = 0; i < n; i++) if (G.state.displays[i] && !G.state.displays[i].reserved) out.push(i);
    return out;
  }
  function pickType(faction) {
    const pool = faction === 'twilight' ? G.D.customerTypes.day.concat(G.D.customerTypes.night) : G.D.customerTypes[faction];
    let tot = 0;
    const rank = G.rep.rank();
    const w = pool.map((t) => { let x = t.w; if (t.budget >= 1.4) x *= 1 + rank * 0.35 + (G.state.upgrades.chandelier ? 0.6 : 0); tot += x; return x; });
    let r = Math.random() * tot;
    for (let i = 0; i < pool.length; i++) { r -= w[i]; if (r <= 0) return pool[i]; }
    return pool[0];
  }
  function makeActor(spec, x, y) {
    return { x, y, dir: 'up', anim: 0, frames: G.gfx.charFrames(spec), spec, path: [], speed: 40, bubble: null, bubbleT: 0 };
  }
  function spawnCustomer() {
    const s = session, S = G.state;
    const nightThief = (s.faction === 'night' || s.faction === 'twilight') && Math.random() < 0.08 && displayedSlots().length > 1;
    const d = SH().door;
    if (nightThief) {
      const c = makeActor(G.D.thiefSpec, d.x, d.y + 6);
      Object.assign(c, { customer: true, thief: true, state: 'enter', speed: 46, name: '장난꾸러기 임프' });
      const slots = displayedSlots();
      c.slot = slots[Math.floor(Math.random() * slots.length)];
      c.path = G.maps.findPath(G.world.map, c.x, c.y, viewSpot(c.slot).x, viewSpot(c.slot).y);
      s.customers.push(c); G.world.actors.push(c);
      return;
    }
    // a regular (단골) drops by now and then: same face, same habits
    makeCustomer(pickRegular(s.faction));
  }
  // a specific regular walks in (twilight meetings); null if already inside
  function spawnFor(r) {
    if (!session || session.customers.some((c) => c.regular === r)) return null;
    const type = typeOf(r);
    return type ? makeCustomer({ r, type }, true) : null;
  }
  function resume(c) {
    if (c.regular && (c.regular.req || G.regTales.next(c.regular) >= 0)) goToQueue(c); else chooseShelf(c);
  }
  function makeCustomer(reg, hold) {
    const s = session, S = G.state, d = SH().door;
    const type = reg ? reg.type : pickType(s.faction);
    const seed = reg ? reg.r.seed : (Math.random() * 1e9) | 0;
    const r = G.U.rng(seed);
    const spec = type.gen(r);
    const c = makeActor(spec, d.x, d.y + 6);
    c.faction = s.faction === 'twilight' ? (G.D.customerTypes.day.includes(type) ? 'day' : 'night') : s.faction;
    Object.assign(c, { customer: true, type, seed, name: type.name, state: 'enter', looks: 0, patience: (S.upgrades.bell ? 45 : 30) + G.decor.patienceBonus(c.faction), speed: 34 + Math.random() * 10 });
    if (reg) {
      c.regular = reg.r; c.name = `단골 ${reg.r.n}`; c.patience += 12; reg.r.v = Math.min(9999, (reg.r.v || 1) + 1);
      session.regularsToday = (session.regularsToday || 0) + 1;
      setTimeout(() => { if (c.state !== 'gone') { say(c, 'heart', 2); G.ent.floatNum(c.x, c.y - 30, '또 왔어요!', '#ffd0e0'); } }, 600);
    }
    S.stats.customers++;
    // wish (special order) customers
    if (Math.random() < 0.14) {
      // only ask for things this shop could actually make (a known recipe) or already has
      const makeable = (id) => G.inv.count(id) > 0 || G.D.recipes.some((r) => r.out === id && (!r.unlock || G.state.flags[r.unlock]));
      const wishPool = Object.entries(G.D.items).filter(([id, it]) => it.cat !== 'mat' && it.cat !== 'quest' && type.likes.includes(it.cat) && tasteOf(it, s.faction) >= 0.9 && makeable(id)).map(([id, it]) => Object.assign({ id }, it));
      if (wishPool.length) { c.wish = wishPool[Math.floor(Math.random() * wishPool.length)].id; }
    }
    s.customers.push(c); G.world.actors.push(c);
    if (S.upgrades.bell) G.audio.sfx('bell');
    if (hold) { c.wish = null; return c; }
    if (c.wish) goToQueue(c); else resume(c);
    if (G.decor.uneasy(c.faction)) say(c, 'meh', 1.6);
    else if (G.decor.stars(c.faction) >= 3 && Math.random() < 0.3) say(c, 'heart', 1.6);
  }
  function chooseShelf(c) {
    const slots = displayedSlots().filter((i) => !c.seen || !c.seen.includes(i));
    if (!slots.length) { leave(c, c.looks ? 'meh' : 'think'); return; }
    // weight by liking; a regular heads straight for their usual
    const w = slots.map((i) => { const id = G.inv.parse(G.state.displays[i].key).id; const it = G.D.items[id]; return c.regular && c.regular.fav === id ? 12 : c.type.likes.includes(it.cat) ? 3 : 1; });
    let tot = w.reduce((a, b) => a + b, 0), r = Math.random() * tot, pick = slots[0];
    for (let k = 0; k < slots.length; k++) { r -= w[k]; if (r <= 0) { pick = slots[k]; break; } }
    c.slot = pick; c.seen = (c.seen || []).concat(pick);
    const v = viewSpot(pick);
    c.path = G.maps.findPath(G.world.map, c.x, c.y, v.x + (Math.random() * 4 - 2), v.y);
    c.state = 'toShelf';
  }
  function goToQueue(c) {
    const s = session;
    if (!s.queue.includes(c)) s.queue.push(c);
    const q = SH().queue(s.queue.indexOf(c));
    c.path = G.maps.findPath(G.world.map, c.x, c.y, q.x, q.y);
    c.state = 'toCounter';
  }
  function relayoutQueue() {
    session.queue.forEach((c, i) => {
      const q = SH().queue(i);
      if (c.state === 'queue' || c.state === 'toCounter' || c.state === 'npcWait') { c.path = [{ x: q.x, y: q.y }]; if (c.state === 'queue') c.state = 'toCounter'; }
    });
  }
  function leave(c, bubble) {
    if (session) { const i = session.queue.indexOf(c); if (i >= 0) { session.queue.splice(i, 1); relayoutQueue(); } }
    if (bubble) say(c, bubble, 1.6);
    const d = SH().door;
    c.path = G.maps.findPath(G.world.map, c.x, c.y, d.x, d.y + 10);
    c.state = 'leave';
  }
  function say(c, kind, t = 1.8) { c.bubble = kind; c.bubbleT = t; }

  function walk(c, dt) {
    if (!c.path.length) return true;
    const tgt = c.path[0];
    const dx = tgt.x - c.x, dy = tgt.y - c.y, d = Math.hypot(dx, dy);
    const step = c.speed * dt;
    if (d <= step) { c.x = tgt.x; c.y = tgt.y; c.path.shift(); }
    else { c.x += (dx / d) * step; c.y += (dy / d) * step; }
    if (Math.abs(dx) > Math.abs(dy)) c.dir = dx < 0 ? 'left' : 'right'; else if (d > 0.5) c.dir = dy < 0 ? 'up' : 'down';
    c.anim += dt * 7;
    return !c.path.length;
  }

  function update(dt) {
    const s = session, S = G.state;
    if (!s) return;
    // closing time
    const win = G.time.shopWindow();
    if (win !== s.faction) { close(s.faction === 'day' ? '해가 기울어 낮 손님들이 돌아갔습니다.' : s.faction === 'night' ? '밤이 깊어 마족 손님들이 돌아갔습니다.' : '황혼이 끝났습니다.'); return; }
    // spawn
    s.spawnT -= dt;
    const rank = G.rep.rank();
    const maxC = 3 + Math.min(4, rank) + (S.upgrades.sign ? 1 : 0);
    const active = s.customers.filter((c) => !c.named).length;
    if (s.spawnT <= 0) {
      const rate = (1 + rank * 0.18 + (S.upgrades.sign ? 0.2 : 0) + (S.upgrades.bell ? 0.1 : 0) - (S.weather === 'rain' ? 0.25 : 0)) * eventRate(s.faction) * G.decor.rateMult(s.faction) * (s.faction === 'twilight' && S.upgrades.tw_sign ? 1.3 : 1);
      s.spawnT = (5 + Math.random() * 5) / rate;
      if (active < maxC && (displayedSlots().length > 0 || Math.random() < 0.3)) spawnCustomer();
    }
    // named visitors
    if (s.npcQueue.length) {
      s.npcT -= dt;
      if (s.npcT <= 0) { spawnNamed(s.npcQueue.shift()); s.npcT = 14 + Math.random() * 10; }
    }
    // twilight market: a day regular and a night regular may walk in together
    if (s.meetT > 0 && !G.ui.blocking()) {
      s.meetT -= dt;
      if (s.meetT <= 0) { const m = G.meet.pick(); if (m) G.meet.play(m); }
    }
    for (const c of s.customers.slice()) updateCustomer(c, dt);
  }

  function spawnNamed(id) {
    const n = G.D.npcs[id];
    const d = SH().door;
    const c = makeActor(n.spec, d.x, d.y + 6);
    Object.assign(c, { customer: true, named: id, name: n.name, state: 'toCounter', speed: 36 });
    session.customers.push(c); G.world.actors.push(c);
    goToQueue(c);
    say(c, G.story.hasBusiness(id) ? 'excl' : 'music', 4);
  }

  function updateCustomer(c, dt) {
    const s = session;
    if (c.bubbleT > 0) { c.bubbleT -= dt; if (c.bubbleT <= 0) c.bubble = null; }
    const p = G.world.player;
    if (c.thief) return updateThief(c, dt);
    switch (c.state) {
      case 'toShelf':
        if (walk(c, dt)) {
          if (!G.state.displays[c.slot] || G.state.displays[c.slot].reserved) { chooseShelf(c); break; }
          c.state = 'browse'; c.t = 1.4 + Math.random() * 1.6; c.dir = 'up'; say(c, 'think', c.t);
        }
        break;
      case 'browse': {
        c.t -= dt;
        if (c.t > 0) break;
        const disp = G.state.displays[c.slot];
        c.looks++;
        if (!disp || disp.reserved) { chooseShelf(c); break; }
        const { id, q } = G.inv.parse(disp.key);
        const rx = react(disp.price, id, q, c.faction, c.type);
        ledgerNote(id, q, c.faction, disp.price, rx);
        if (rx === 'heart' || rx === 'happy' || rx === 'meh') {
          say(c, rx === 'meh' ? 'meh' : rx, 2);
          G.audio.sfx(rx === 'heart' ? 'heart' : 'blip');
          const pt = partnerFor(c.slot);
          c.carry = { slot: c.slot, key: disp.key, price: disp.price, react: rx, id, q };
          remember(c.slot, disp);
          G.state.displays[c.slot] = null;
          if (pt && Math.random() < 0.55) {
            const e = G.state.displays[pt.slot], p2 = G.inv.parse(e.key);
            const rx2 = react(e.price, p2.id, p2.q, c.faction, c.type);
            if (rx2 === 'heart' || rx2 === 'happy' || rx2 === 'meh') {
              c.carry.bundle = { slot: pt.slot, key: e.key, price: e.price, id: p2.id, q: p2.q, set: pt.set.name };
              remember(pt.slot, e);
              G.state.displays[pt.slot] = null;
              setTimeout(() => G.ent.floatNum(c.x, c.y - 34, pt.set.name + '!', '#ffd890'), 300);
            }
          }
          goToQueue(c);
        } else if (rx === 'meh-no' && !c.pitched && G.world.map.type === 'shop') {
          // on the fence: the shopkeeper can walk over and talk them round
          c.state = 'hesitate'; c.t = 5; c.pitched = true; say(c, 'unsure', 5);
          c.hes = { slot: c.slot, key: disp.key, price: disp.price, id, q };
        } else {
          say(c, rx === 'angry' ? 'angry' : 'meh', 2);
          if (rx === 'angry') { G.audio.sfx('angry'); G.rep.add(c.faction, -0.4); s.rep -= 0.4; }
          if (c.looks < 3 && Math.random() < 0.6) { c.t = 0.8; c.state = 'pause'; }
          else leave(c);
        }
        break;
      }
      case 'pause': c.t -= dt; if (c.t <= 0) chooseShelf(c); break;
      case 'toCounter':
        if (walk(c, dt)) {
          c.state = c.named ? 'npcWait' : 'queue'; c.dir = 'up';
          if (!c.named) say(c, c.wish ? 'quest' : 'coin', 999);
        }
        break;
      case 'queue':
        c.patience -= dt;
        if (c.patience < 8 && !c.warned) { c.warned = true; say(c, 'meh', 999); }
        if (c.patience <= 0) {
          say(c, 'angry', 2); G.audio.sfx('angry');
          if (c.carry) returnToShelf(c);
          G.rep.add(c.faction, -0.6); s.rep -= 0.6;
          leave(c);
        }
        break;
      case 'npcWait': break;
      case 'meet': walk(c, dt); break;
      case 'hesitate':
        c.t -= dt;
        if (c.t <= 0) { c.hes = null; say(c, 'meh', 1.6); if (c.looks < 3 && Math.random() < 0.6) { c.t = 0.8; c.state = 'pause'; } else leave(c); }
        break;
      case 'pitch': break;
      case 'leave':
        if (walk(c, dt)) { remove(c); }
        break;
    }
  }
  function remove(c) {
    const s = session;
    if (s) { s.customers = s.customers.filter((o) => o !== c); const i = s.queue.indexOf(c); if (i >= 0) { s.queue.splice(i, 1); relayoutQueue(); } }
    G.world.actors = G.world.actors.filter((o) => o !== c);
  }

  // ---- thief imp ----
  function updateThief(c, dt) {
    const p = G.world.player;
    if (c.bubbleT > 0) { c.bubbleT -= dt; if (c.bubbleT <= 0) c.bubble = null; }
    if (c.state === 'enter') {
      if (walk(c, dt)) {
        const disp = G.state.displays[c.slot];
        if (!disp || disp.reserved) { leave(c, 'meh'); return; }
        c.carry = { slot: c.slot, key: disp.key, price: disp.price };
        G.state.displays[c.slot] = null;
        say(c, 'excl', 3); G.audio.sfx('angry');
        G.ui.toast('앗! 임프가 진열품을 훔쳐 달아난다! 쫓아가서 잡자! (공격/접촉)', 'warn');
        c.state = 'flee'; c.speed = 52;
        const d = SH().door;
        c.path = G.maps.findPath(G.world.map, c.x, c.y, d.x, d.y + 14);
      }
    } else if (c.state === 'flee') {
      if (U.dist(c.x, c.y, p.x, p.y) < 13 || (p.state === 'attack' && G.ent.overlap(G.ent.attackRect(p), { x: c.x - 6, y: c.y - 16, w: 12, h: 16 }))) {
        // caught!
        const { id, q } = G.inv.parse(c.carry.key);
        if (!G.state.displays[c.carry.slot]) G.state.displays[c.carry.slot] = { key: c.carry.key, price: c.carry.price };
        else G.inv.add(id, 1, q);
        c.carry = null;
        G.audio.sfx('hit'); G.ent.burst(c.x, c.y - 10, ['#ffe040', '#ffffff'], 10);
        const tip = 5 + Math.floor(Math.random() * 15);
        G.state.gold += tip;
        G.ui.toast(`임프를 붙잡았다! "히잉… 잘못했어요." 사과의 뜻으로 ${tip}G를 받았다.`, 'good');
        G.rep.add('night', 0.5);
        c.state = 'leave'; c.thief = false; c.speed = 30; say(c, 'meh', 3);
        const d = SH().door; c.path = G.maps.findPath(G.world.map, c.x, c.y, d.x, d.y + 10);
        c.customerless = true;
        return;
      }
      if (walk(c, dt)) {
        const it = G.D.items[G.inv.parse(c.carry.key).id];
        G.ui.toast(`${G.josa(it.name, '을/를')} 도둑맞았다…`, 'bad');
        remove(c);
      }
    } else if (c.state === 'leave') {
      if (walk(c, dt)) remove(c);
    }
  }

  // ------------------------------------------------------------
  //  checkout (called when player interacts with the counter)
  // ------------------------------------------------------------
  function front() { return session && session.queue.find((c) => c.state === 'queue' || c.state === 'npcWait'); }
  function checkout() {
    const c = front();
    if (!c) return false;
    // one conversation at a time: a second press (or a stray touch) while the customer
    // is already being served must not start the same dialogue again
    if (G.cutscene.active || G.ui.dialogOpen || (c.serving && performance.now() - c.serving < 800)) return true;
    c.serving = performance.now();
    if (c.named) { G.ui.npcDialog(c.named, () => { leave(c, 'happy'); }); return true; }
    // a regular close enough to the shop tells the next chapter of their story first
    if (c.regular && !c.storyTalked && G.regTales.next(c.regular) >= 0) {
      c.storyTalked = true;
      G.regTales.play(c, () => { if (!(c.regular.req && favorTalk(c))) checkoutRest(c); });
      return true;
    }
    if (c.regular && !c.favorTalked && favorTalk(c)) return true;
    return checkoutRest(c);
  }
  function checkoutRest(c) {
    if (c.wish) {
      const it = G.D.items[c.wish];
      const stock = G.inv.list((x) => x.id === c.wish);
      const offer = Math.round(fairValue(c.wish, stock.length ? stock[stock.length - 1].q : 1, c.faction, c.type) * 1.3);
      G.ui.choice(`${c.name}: "혹시 ${G.josa(it.name, '이/가')} 있나요? ${offer}G 드릴게요!"`, [
        { label: stock.length ? `판매한다 (+${offer}G)` : '재고가 없다…', disabled: !stock.length, fn: () => { const st = stock[stock.length - 1]; G.inv.takeKey(st.key); finishSale(c, offer, 'heart', st.id); } },
        { label: '죄송합니다, 지금은 없어요', fn: () => { say(c, 'meh', 2); leave(c); } },
      ]);
      return true;
    }
    if (!c.carry) { leave(c); return true; }
    // haggling
    const fv = fairValue(c.carry.id, c.carry.q, c.faction, c.type);
    if (c.carry.price > fv * 0.95 && Math.random() < 0.28 && !c.haggled) {
      c.haggled = true;
      const pct = [10, 15, 20][Math.floor(Math.random() * 3)];
      const np = Math.round(c.carry.price * (1 - pct / 100));
      const it = G.D.items[c.carry.id];
      G.ui.choice(`${c.name}: "${it.name}, ${c.carry.price}G는 좀 비싼데… ${np}G에 안 될까요?"`, [
        { label: `깎아 준다 (${np}G)`, fn: () => finishSale(c, np, 'happy', c.carry.id, 0.8) },
        { label: '정가대로 받는다', fn: () => {
          if (Math.random() < 0.6) finishSale(c, c.carry.price, 'meh', c.carry.id);
          else { say(c, 'angry', 2); G.audio.sfx('angry'); returnToShelf(c); leave(c); }
        } },
      ]);
      return true;
    }
    finishSale(c, c.carry.price, c.carry.react, c.carry.id);
    return true;
  }
  // ---------- regulars (단골) ----------
  const REG_NAMES = {
    day: ['한나', '도윤', '미르', '세라', '루크', '아린', '토마', '벨라', '하준', '엘라', '노아', '소피'],
    night: ['그룩', '비비', '쿠루', '자자', '모르', '키키', '바스', '루루', '고고', '네네', '프룸', '샤샤'],
  };
  const MAX_REG = 10;
  function regulars() { const S = G.state; if (!Array.isArray(S.regulars)) S.regulars = []; return S.regulars; }
  function typeOf(r) { return (G.D.customerTypes[r.f] || []).find((t) => t.id === r.t); }
  function pickRegular(faction) {
    const list = regulars().filter((r) => (faction === 'twilight' || r.f === faction) && typeOf(r));
    const want = list.some((r) => r.req) ? 0.12 : 0;
    if (!list.length || Math.random() > Math.min(0.34, 0.08 + list.length * 0.03 + want)) return null;
    const here = new Set(session.customers.filter((c) => c.regular).map((c) => c.regular));
    const free = list.filter((r) => !here.has(r));
    if (!free.length) return null;
    const asking = free.filter((r) => r.req);
    const r = asking.length && Math.random() < 0.6 ? asking[Math.floor(Math.random() * asking.length)] : free[Math.floor(Math.random() * free.length)];
    return { r, type: typeOf(r) };
  }
  function makeRegular(c, id) {
    const list = regulars();
    if (list.length >= MAX_REG || !c.type || !c.type.id) return;
    const pool = REG_NAMES[c.faction] || REG_NAMES.day, used = new Set(list.map((r) => r.n));
    const n = pool.find((x) => !used.has(x)); if (!n) return;
    const r = { seed: c.seed, f: c.faction, t: c.type.id, n, v: 1, fav: id };
    list.push(r); c.regular = r;
    setTimeout(() => { G.ent.floatNum(c.x, c.y - 38, '♥ 단골!', '#ff9ac0'); G.ui.toast(`${c.type.name} 「${n}」 님이 단골이 되었다. 가끔 다시 들를 것이다.`, 'good'); }, 400);
  }

  // ---------- regulars' personal favors (단골 부탁) ----------
  const FAVOR_DAYS = 6;
  const MAT_POOL = {
    day: ['herb', 'berry', 'mushroom', 'sunflower', 'wood', 'meat', 'leather'],
    night: ['moonflower', 'mushroom', 'jelly', 'meat', 'berry', 'leather', 'bat_wing'],
  };
  const ASK = {
    day: [
      (it, n) => `실은 부탁이 하나 있어요. ${it} ${n}개만 구해 주실 수 있을까요? 동생 생일이라서요.`,
      (it, n) => `다음 원정 전에 ${it} ${n}개가 꼭 필요해요. 사장님 솜씨라면 믿을 수 있거든요.`,
      (it, n) => `우리 할머니가 예전부터 이 가게 ${G.josa(it, '을/를')} 좋아하셨대요. ${n}개 부탁드려도 될까요?`,
    ],
    night: [
      (it, n) => `저기… 부탁 좀 해도 되나? ${it} ${n}개. 우리 동네 꼬맹이들이 기다리거든.`,
      (it, n) => `${it} ${n}개만 구해 줘. 다른 데선 우릴 손님으로 안 받아 줘서 말이야.`,
      (it, n) => `달이 차기 전에 ${it} ${n}개가 필요해. 너라면 해 줄 것 같아서.`,
    ],
  };
  const THANKS = {
    day: ['정말 고마워요! 역시 단골 하길 잘했어요.', '와, 딱 이거예요! 이건 수고비예요.', '덕분에 살았어요. 다음에 또 올게요!'],
    night: ['…고마워. 이 은혜는 잊지 않아.', '역시 너야. 동네에 소문 좀 내 둘게.', '크흠, 받아. 인간 동전이지만 괜찮지?'],
  };
  const pickOne = (a) => a[Math.floor(Math.random() * a.length)];
  function makeFavor(c) {
    const S = G.state, f = c.faction === 'night' ? 'night' : 'day';
    const made = Object.keys(S.crafted || {}).filter((id) => { const it = G.D.items[id]; return it && S.crafted[id] > 0 && c.type.likes.includes(it.cat) && it.value <= 70 + G.rep.rank() * 45; });
    let id, n;
    if (made.length && Math.random() < 0.55) { id = pickOne(made); n = G.D.items[id].value > 60 ? 1 : 2; }
    else {
      const pool = MAT_POOL[f].filter((k) => G.D.items[k] && (k !== 'bat_wing' || S.deepest.mine > 0));
      id = pickOne(pool); n = Math.max(2, Math.min(8, Math.round(40 / G.D.items[id].value)));
    }
    const reward = Math.round(G.D.items[id].value * n * 1.6) + 10;
    return { id, n, due: S.day + FAVOR_DAYS, reward };
  }
  function haveFor(req) { return G.inv.count(req.id); }
  function favorTalk(c) {
    const S = G.state, r = c.regular, f = c.faction === 'night' ? 'night' : 'day';
    c.favorTalked = true;
    if (r.req) {
      const it = G.D.items[r.req.id], have = haveFor(r.req), ok = have >= r.req.n;
      G.ui.choice(`${G.josa(c.name, "이/가")} 부탁했던 ${it.name} ×${r.req.n}. 가진 수: ${have}`, [
        { label: ok ? `건네준다 (+${r.req.reward}G)` : `아직 부족하다 (${have}/${r.req.n})`, disabled: !ok, fn: () => { deliverFavor(c); } },
        { label: '조금만 더 기다려 주세요', fn: () => { say(c, 'think', 1.6); checkoutRest(c); } },
      ]);
      return true;
    }
    const cool = (r.nextAsk || 0) <= S.day;
    if ((r.v || 1) < 2 || !cool || Math.random() > 0.4) return false;
    const req = makeFavor(c), it = G.D.items[req.id];
    G.ui.choice(`${c.name}: "${pickOne(ASK[f])(it.name, req.n)}" (보수 ${req.reward}G · ${FAVOR_DAYS}일 안에)`, [
      { label: '맡겨 주세요!', fn: () => { r.req = req; r.nextAsk = S.day + 1; say(c, 'heart', 1.6); G.ui.toast(`단골 부탁: ${r.n} — ${it.name} ${req.n}개 (${req.due}일까지, 일지 Q)`, 'quest'); checkoutRest(c); } },
      { label: '이번엔 어려워요', fn: () => { r.nextAsk = S.day + 2; say(c, 'meh', 1.4); checkoutRest(c); } },
    ]);
    return true;
  }
  function deliverFavor(c) {
    const S = G.state, r = c.regular, req = r.req, f = c.faction === 'night' ? 'night' : 'day';
    // hand over the lowest-quality copies first
    const stock = G.inv.list((x) => x.id === req.id).sort((a, b) => a.q - b.q);
    let need = req.n;
    for (const st of stock) while (need > 0 && (S.inv[st.key] || 0) > 0) { G.inv.takeKey(st.key); need--; }
    S.gold += req.reward; S.stats.earned += req.reward; S.today.earned += req.reward;
    S.stats.favors = (S.stats.favors || 0) + 1; r.done = (r.done || 0) + 1;
    G.rep.add(c.faction, 2);
    r.req = null; r.nextAsk = S.day + 2;
    G.audio.sfx('levelup');
    G.ent.floatNum(c.x, c.y - 30, `+${req.reward}G`, '#ffe060');
    // every third favor: a keepsake from their side of the world
    if (r.done % 3 === 0) { const gift = f === 'night' ? pickOne(['shadow', 'moonflower', 'wisp_ember']) : pickOne(['crystal', 'sunflower', 'gold']); if (G.D.items[gift]) { G.inv.add(gift, 1, 1); G.ui.toast(`${r.n}의 감사 선물: ${G.D.items[gift].name}`, 'good'); } }
    G.ui.choice(`${c.name}: "${pickOne(THANKS[f])}"`, [{ label: '또 오세요!', fn: () => { say(c, 'heart', 2); checkoutRest(c); } }]);
    G.bus.emit('favorDone', r);
  }
  // called each morning: favors past their day quietly lapse
  function expireFavors() {
    const S = G.state;
    for (const r of regulars()) if (r.req && r.req.due < S.day) { G.ui.toast(`${r.n}의 부탁(${G.D.items[r.req.id] ? G.D.items[r.req.id].name : '?'}) 기한이 지났다…`, 'warn'); r.req = null; r.nextAsk = S.day + 1; }
  }

  function finishSale(c, price, rx, id, bonusRep = 0) {
    const s = session, S = G.state;
    const bd = c.carry && c.carry.bundle;
    if (bd) { // the matching piece from the next shelf, +5% for the set
      const p2 = Math.round(bd.price * 1.05);
      S.gold += p2; S.stats.earned += p2; S.stats.sold++; S.today.earned += p2; S.today.sold++; S.stats.sets = (S.stats.sets || 0) + 1;
      if (s) { s.sold++; s.earned += p2; }
      noteSold(bd.id, c.faction); ledgerNote(bd.id, bd.q, c.faction, bd.price, 'happy');
      G.rep.add(c.faction, 0.6); if (s) s.rep += 0.6;
      setTimeout(() => G.ent.floatNum(c.x, c.y - 40, `${bd.set} +${p2}G`, '#ffd890'), 250);
      G.bus.emit('sale', { id: bd.id, price: p2, faction: c.faction });
    }
    noteSold(id, c.faction);
    S.gold += price; S.stats.earned += price; S.stats.sold++; S.today.earned += price; S.today.sold++;
    if (s) { s.sold++; s.earned += price; }
    const repGain = (rx === 'heart' ? 1.5 : rx === 'happy' ? 1 : 0.4) + bonusRep;
    G.rep.add(c.faction, repGain); if (s) s.rep += repGain;
    G.audio.sfx('buy');
    G.ent.floatNum(c.x, c.y - 28, '+' + price + 'G', '#ffe060');
    G.ent.burst(c.x, c.y - 20, ['#ffe060', '#fff4c0'], 8, { speed: 40, grav: 60 });
    c.carry = null; c.wish = null;
    // regulars leave a small tip when pleased; delighted strangers may become regulars
    if (c.regular && (rx === 'heart' || rx === 'happy')) {
      const tip = Math.max(1, Math.round(price * (rx === 'heart' ? 0.15 : 0.08)));
      S.gold += tip; S.stats.earned += tip; S.today.earned += tip; if (s) s.earned += tip;
      setTimeout(() => G.ent.floatNum(c.x, c.y - 38, `팁 +${tip}G`, '#ffd0e0'), 350);
      if (!c.regular.fav || Math.random() < 0.3) c.regular.fav = id;
    } else if (!c.named && !c.regular && c.seed != null && (rx === 'heart' || (rx === 'happy' && Math.random() < 0.35)) && Math.random() < 0.3) makeRegular(c, id);
    say(c, rx === 'heart' ? 'heart' : 'happy', 2);
    leave(c);
    G.bus.emit('sale', { id, price, faction: c.faction });
  }

  // ---------- talking a hesitant customer round (설득) ----------
  function pitch(c) {
    const S = G.state, h = c.hes;
    if (!session || c.state !== 'hesitate' || !h) return;
    const d = S.displays[h.slot];
    if (!d || d.key !== h.key) { c.hes = null; chooseShelf(c); return; }
    c.state = 'pitch';
    const it = G.D.items[h.id];
    const likes = c.type.likes.map((k) => G.D.catName[k]).join('·');
    const done = (ok, price, label) => {
      if (!ok) { say(c, 'meh', 2); G.audio.sfx('fail'); G.rep.add(c.faction, -0.2); G.ent.floatNum(c.x, c.y - 30, '…글쎄요', '#c8c0d0'); c.hes = null; leave(c); return; }
      if (!S.displays[h.slot] || S.displays[h.slot].key !== h.key) { c.hes = null; chooseShelf(c); return; }
      remember(h.slot, S.displays[h.slot]);
      S.displays[h.slot] = null;
      c.carry = { slot: h.slot, key: h.key, price, react: 'happy', id: h.id, q: h.q }; c.hes = null; c.haggled = true;
      S.stats.pitches = (S.stats.pitches || 0) + 1;
      G.audio.sfx('good'); say(c, 'happy', 2); G.ent.floatNum(c.x, c.y - 30, label, '#a0f0a0');
      goToQueue(c);
    };
    G.ui.choice(`${c.name}: "${G.josa(it.name, '이/가')} ${h.price}G라… 고민되네요." (${c.type.name} · 좋아하는 것: ${likes} · 품질 ${'★'.repeat(h.q)})`, [
      { label: '품질은 제가 보증해요', fn: () => done(h.q >= 2, h.price, '설득 성공!') },
      { label: '손님 취향에 딱 맞는 물건이에요', fn: () => done(c.type.likes.includes(it.cat), h.price, '설득 성공!') },
      { label: `조금 깎아 드릴게요 (${Math.round(h.price * 0.9)}G)`, fn: () => done(true, Math.round(h.price * 0.9), '좋아요!') },
      { label: '천천히 둘러보세요', fn: () => { c.state = 'hesitate'; c.t = 0.01; } },
    ]);
  }
  function hesitating() { return session ? session.customers.filter((c) => c.state === 'hesitate') : []; }

  // ---- restocking: each shelf remembers what it last sold and at what price ----
  function remember(slot, d) {
    if (!d) return;
    const S = G.state, { id, q } = G.inv.parse(d.key);
    if (!Array.isArray(S.lastDisp)) S.lastDisp = new Array(8).fill(null);
    S.lastDisp[slot] = { id, q, price: d.price };
  }
  // plan (without changing anything) which empty shelves can be refilled from the bag
  function restockPlan() {
    const S = G.state, m = G.world.map, n = m && m.pedestals ? m.pedestals.length : 0;
    const left = {}; for (const k in S.inv) left[k] = S.inv[k];
    const plan = [];
    for (let i = 0; i < n; i++) {
      const L = S.lastDisp && S.lastDisp[i];
      if (S.displays[i] || !L) continue;
      const keys = [L.q, 3, 2, 1].map((q) => (q > 1 ? L.id + '#' + q : L.id));
      const key = keys.find((k) => left[k] > 0);
      if (!key) continue;
      left[key]--;
      const q = G.inv.parse(key).q;
      plan.push({ slot: i, key, price: Math.max(1, Math.round(L.price * G.QMULT[q] / G.QMULT[L.q])) });
    }
    return plan;
  }
  function restock() {
    const S = G.state, plan = restockPlan();
    for (const r of plan) { if (!(S.inv[r.key] > 0)) continue; G.inv.takeKey(r.key); S.displays[r.slot] = { key: r.key, price: r.price }; }
    if (plan.length) { G.audio.sfx('coin'); G.ui.toast(`빈 진열대 ${plan.length}칸을 다시 채웠다.`, 'good'); }
    return plan.length;
  }

  return { restockPlan, restock, pitch, hesitating, satMult, soldToday, setsAt, SETS, regulars, expireFavors, spawnFor, resume, viewSpot, isOpen, open, close, update, checkout, front, fairValue, suggestPrice, react, tasteOf, get session() { return session; }, say, makeActor, walk, remove };
})();
