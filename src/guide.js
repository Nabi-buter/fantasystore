// ============================================================
//  Early-game guide (초반 안내)
//  - a bouncing marker over where the current objective happens, or an
//    arrow at the screen edge when it is off-screen (story steps 0–6)
//  - a short "how to" line under the objective, shown only when it is
//    useful right now and dropped once the player has done it
//  Turned off in settings (목표 안내).
// ============================================================
'use strict';
G.guide = (function () {
  const S = () => G.state;
  let tipText = null, t = 0;

  // which way to walk to reach another map
  const ROUTE = { shop: { crossroads: 'crossroads', forest: 'crossroads' }, crossroads: { shop: 'shop', forest: 'forest' }, forest: { shop: 'crossroads', crossroads: 'crossroads' } };
  function exitTo(m, to) {
    const e = (m.exits || []).find((x) => x.to === to);
    return e ? { x: e.x + e.w / 2, y: e.y + e.h / 2, label: e.label || (to === 'crossroads' ? '갈림길로' : '') } : null;
  }
  function toMap(goal) {
    const m = G.world.map; if (!m) return null;
    if (m.type === goal) return null;
    const via = ROUTE[m.type] && ROUTE[m.type][goal];
    return via ? exitTo(m, via) : null;
  }
  function obj(kind, pick) {
    const m = G.world.map, p = G.world.player;
    const list = m.objects.filter((o) => o.interact === kind || o.kind === kind).filter(pick || (() => true));
    if (!list.length || !p) return null;
    list.sort((a, b) => Math.hypot(a.x - p.x, a.y - p.y) - Math.hypot(b.x - p.x, b.y - p.y));
    return { x: list[0].x, y: list[0].y - 18 };
  }
  function nearestNode(type) {
    const m = G.world.map, p = G.world.player;
    const list = m.objects.filter((o) => o.kind === 'node' && o.type === type && o.alive);
    if (!list.length) return null;
    list.sort((a, b) => Math.hypot(a.x - p.x, a.y - p.y) - Math.hypot(b.x - p.x, b.y - p.y));
    return { x: list[0].x, y: list[0].y - 16 };
  }
  function nearestEnemy(types) {
    const p = G.world.player;
    const list = G.world.enemies.filter((e) => e.alive && types.includes(e.type));
    if (!list.length) return null;
    list.sort((a, b) => Math.hypot(a.x - p.x, a.y - p.y) - Math.hypot(b.x - p.x, b.y - p.y));
    return { x: list[0].x, y: list[0].y - 14, live: list[0] };
  }

  // where the current objective happens (null = nothing to point at)
  function target() {
    const st = S(); if (!st || !G.world.map || !G.world.player) return null;
    const step = st.story.step, m = G.world.map, h = G.time.abs() / 60;
    if (step > 6) return null;
    if (step === 0) {
      if (m.type !== 'forest') return toMap('forest');
      if (G.inv.count('herb') < 4) return nearestNode('herb');
      if (G.inv.count('jelly') < 2) return nearestEnemy(['slime', 'slime_blue']);
      return null;
    }
    if (step === 1) {
      if (m.type !== 'shop') return toMap('shop');
      return obj('pot');
    }
    if (step === 2) {
      if (m.type !== 'shop') return toMap('shop');
      if (!st.displays.some(Boolean) && G.inv.count('potion')) return obj('pedestal', (o) => !st.displays[o.idx]);
      return h >= 8 && h < 18 ? obj('counter') : null;
    }
    if (step === 3) return h >= 18 && m.type !== 'shop' ? toMap('shop') : null;
    if (step === 4) {
      if (m.type !== 'shop') return h >= 19 ? toMap('shop') : null;
      if (!st.displays.some(Boolean)) return obj('pedestal', (o) => !st.displays[o.idx]);
      return h >= 20 || h < 2 ? obj('counter') : null;
    }
    if (step === 5) return m.type !== 'shop' ? toMap('shop') : obj('bed');
    if (step === 6) return m.type !== 'shop' ? toMap('shop') : obj('bench');
    return null;
  }

  // one short line of "how", only while it helps
  const TIPS = [
    ['gather', () => G.world.map.type === 'forest' && !(S().stats.gathered > 0), '약초 앞에서 <b>Space</b>를 누르면 뜯을 수 있어.'],
    ['fight', () => !(S().stats.kills > 0) && G.world.enemies.some((e) => e.alive && Math.hypot(e.x - G.world.player.x, e.y - G.world.player.y) < 110), '<b>Space</b> 공격(연타하면 3연격) · <b>Shift</b> 구르기(잠깐 무적).'],
    ['tell', () => !(S().stats.kills > 3) && G.world.enemies.some((e) => e.alive && G.ent.isTelling && G.ent.isTelling(e)), '머리 위 <b>!</b>와 바닥의 붉은 표시는 공격 예고야. 구르기로 피하자!'],
    ['pot', () => S().story.step === 1 && G.world.map.type === 'shop', '가마솥 앞에서 <b>E</b> → 물약 고르기 → 움직이는 표시를 가장 밝은 칸에서 멈추면 품질 ★이 올라.'],
    ['display', () => S().story.step === 2 && G.world.map.type === 'shop' && !S().displays.some(Boolean), '진열대 앞에서 <b>E</b> → 물건과 가격을 정하자. 처음엔 추천 가격이면 충분해.'],
    ['open', () => S().story.step === 2 && G.world.map.type === 'shop' && S().displays.some(Boolean) && !G.shop.isOpen(), '계산대 앞에서 <b>E</b>로 장사를 열자. 낮 장사는 8~18시.'],
    ['pitch', () => G.shop.isOpen() && G.shop.hesitating().length > 0 && !(S().stats.pitches > 2), '주황 <b>?</b> 말풍선 손님은 진열대 앞에서 망설이는 중이야. 다가가서 <b>E</b>로 설득해 보자!'],
    ['checkout', () => G.shop.isOpen() && !!G.shop.front() && !(S().stats.sold > 1), '손님이 계산대 앞에서 기다려. 계산대에서 <b>E</b>로 계산!'],
    ['react', () => G.shop.isOpen() && S().stats.sold >= 1 && S().stats.sold < 4, '손님 머리 위 표정: 💗 너무 싸다 · 😊 적당 · 😐 비싸다 · 💢 바가지. <b>L</b> 장부에 기록돼.'],
    ['wait', () => S().story.step === 3 && G.time.abs() < 18 * 60 && !G.shop.isOpen(), '18시까지 자유 시간. 숲에서 재료를 더 모아 두면 밤 장사가 편해져.'],
    ['night', () => S().story.step === 4 && !G.shop.isOpen(), '밤 손님은 잼·달빛 차 같은 달콤한 걸 좋아해. 20시에 계산대에서 장사 시작.'],
    ['heal', () => S().hp <= S().maxHp * 0.4 && G.inv.count('potion') > 0 && !S().flags.tip_heal_seen, '<b>R</b>로 회복 물약을 마실 수 있어.'],
  ];
  function tip() {
    if (!S() || !G.opts.guide || !G.world.player || G.cutscene.active) return null;
    for (const [id, cond, text] of TIPS) {
      let ok = false; try { ok = cond(); } catch (e) { ok = false; }
      if (ok) {
        if (id === 'heal') { setTimeout(() => { if (S()) S().flags.tip_heal_seen = true; }, 6000); }
        return text;
      }
    }
    return null;
  }
  function update(dt) {
    t += dt;
    const nt = tip();
    tipText = nt;
  }

  // drawn after lighting so it stays readable at night
  function draw(ctx, cx, cy, W, H) {
    if (!G.opts.guide || G.cutscene.active || G.ui.blocking()) return;
    const tg = target(); if (!tg) return;
    const x = tg.x - cx, y = tg.y - cy;
    const bob = Math.round(Math.sin(performance.now() / 200) * 2);
    const col = '#ffe070', ink = '#2a1e10';
    const chevron = (px, py) => { // ▼ pointing down at px,py
      ctx.fillStyle = ink; ctx.fillRect(px - 5, py - 7, 11, 3); ctx.fillRect(px - 4, py - 4, 9, 2); ctx.fillRect(px - 3, py - 2, 7, 2); ctx.fillRect(px - 1, py, 3, 2);
      ctx.fillStyle = col; ctx.fillRect(px - 4, py - 6, 9, 2); ctx.fillRect(px - 3, py - 4, 7, 2); ctx.fillRect(px - 2, py - 2, 5, 1); ctx.fillRect(px - 1, py - 1, 3, 1);
    };
    const m = 14;
    if (x > m && x < W - m && y > m + 8 && y < H - m) { chevron(Math.round(x), Math.round(y - 6 + bob)); return; }
    // off-screen: arrow on the edge, pointing toward the target
    const px = W / 2, py = H / 2, a = Math.atan2(y - py, x - px);
    const ex = Math.max(m, Math.min(W - m, px + Math.cos(a) * W)), ey = Math.max(m + 20, Math.min(H - m, py + Math.sin(a) * H));
    ctx.save(); ctx.translate(Math.round(ex), Math.round(ey)); ctx.rotate(a - Math.PI / 2);
    chevron(0, 4 + bob);
    ctx.restore();
  }
  return { target, tip, update, draw, get tipHTML() { return tipText; } };
})();
