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
  //  session control
  // ------------------------------------------------------------
  function isOpen() { return !!session; }
  function open(faction) {
    const S = G.state;
    session = { faction, spawnT: 1.5, customers: [], queue: [], sold: 0, earned: 0, rep: 0, npcQueue: [], npcT: 6, served: 0 };
    S.shopOpen = faction;
    // decide named NPC visits
    const cands = G.story.npcVisitCandidates(faction);
    session.npcQueue = cands.slice(0, 2);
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
    const reg = pickRegular(s.faction);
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
      const wishPool = Object.values(G.D.items).filter((it) => it.cat !== 'mat' && it.cat !== 'quest' && type.likes.includes(it.cat) && tasteOf(it, s.faction) >= 0.9);
      if (wishPool.length) { c.wish = wishPool[Math.floor(Math.random() * wishPool.length)].id; }
    }
    if (c.wish) goToQueue(c);
    else chooseShelf(c);
    s.customers.push(c); G.world.actors.push(c);
    if (S.upgrades.bell) G.audio.sfx('bell');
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
      const rate = (1 + rank * 0.18 + (S.upgrades.sign ? 0.2 : 0) + (S.upgrades.bell ? 0.1 : 0) - (S.weather === 'rain' ? 0.25 : 0)) * eventRate(s.faction) * G.decor.rateMult(s.faction);
      s.spawnT = (5 + Math.random() * 5) / rate;
      if (active < maxC && (displayedSlots().length > 0 || Math.random() < 0.3)) spawnCustomer();
    }
    // named visitors
    if (s.npcQueue.length) {
      s.npcT -= dt;
      if (s.npcT <= 0) { spawnNamed(s.npcQueue.shift()); s.npcT = 14 + Math.random() * 10; }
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
          c.carry = { slot: c.slot, key: disp.key, price: disp.price, react: rx, id, q };
          G.state.displays[c.slot] = null;
          goToQueue(c);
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
    if (c.named) { G.ui.npcDialog(c.named, () => { leave(c, 'happy'); }); return true; }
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
    if (!list.length || Math.random() > Math.min(0.28, 0.08 + list.length * 0.03)) return null;
    const here = new Set(session.customers.filter((c) => c.regular).map((c) => c.regular));
    const free = list.filter((r) => !here.has(r));
    if (!free.length) return null;
    const r = free[Math.floor(Math.random() * free.length)];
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

  function finishSale(c, price, rx, id, bonusRep = 0) {
    const s = session, S = G.state;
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

  return { regulars, isOpen, open, close, update, checkout, front, fairValue, suggestPrice, react, tasteOf, get session() { return session; }, say, makeActor, walk, remove };
})();
