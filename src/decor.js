// ============================================================
//  DECOR — craftable furniture, free placement inside the shop,
//  and day / night "ambience" that changes how customers feel.
//  Day pieces charm humans, night pieces charm the demon folk,
//  twilight (both) pieces please everyone a little.
// ============================================================
'use strict';
G.decor = (function () {
  const U = G.U;
  const TS = 16;
  // style: day | night | both ; slot: floor | wall
  const PIECES = [
    { id: 'fern', name: '고사리 화분', style: 'both', amb: 2, slot: 'floor', need: { herb: 3, stone: 2 }, gold: 20, desc: '어느 손님이든 싫어하지 않는 무난한 초록.' },
    { id: 'bookcase', name: '작은 책장', style: 'both', amb: 3, slot: 'floor', need: { wood: 6 }, gold: 40, desc: '미라 할머니가 모아 둔 장부와 동화책.' },
    { id: 'cattower', name: '모카의 캣타워', style: 'both', amb: 2, slot: 'floor', need: { wood: 4, leather: 1 }, gold: 60, desc: '모카 전용. 본인은 관심 없는 척한다.' },
    { id: 'sunvase', name: '해바라기 꽃병', style: 'day', amb: 3, slot: 'floor', need: { sunflower: 2, stone: 2 }, gold: 30, desc: '햇살을 닮은 꽃. 낮 손님이 좋아한다.' },
    { id: 'banner_day', name: '왕국 깃발', style: 'day', amb: 4, slot: 'wall', need: { leather: 2, wood: 2 }, gold: 60, desc: '푸른 바탕에 금빛 사자. 용사들의 어깨가 펴진다.' },
    { id: 'armor', name: '기사 갑옷 장식', style: 'day', amb: 6, slot: 'floor', need: { iron: 4, leather: 2 }, gold: 120, unlock: 'mine_open', desc: '반짝반짝 닦인 의장용 갑옷. 마족 손님은 조금 움찔한다.' },
    { id: 'hero_art', name: '용사 초상화', style: 'day', amb: 5, slot: 'wall', need: { wood: 2, sunflower: 1, crystal: 1 }, gold: 150, unlock: 'mine_open', desc: '30년 전 전설의 용사. …어딘가 브람을 닮았다?' },
    { id: 'moonvase', name: '달빛꽃 화병', style: 'night', amb: 3, slot: 'floor', need: { moonflower: 2, stone: 2 }, gold: 30, desc: '어둠 속에서 은은하게 빛난다. 밤 손님이 좋아한다.' },
    { id: 'banner_night', name: '마왕령 깃발', style: 'night', amb: 4, slot: 'wall', need: { bat_wing: 2, wood: 2 }, gold: 60, desc: '보랏빛 바탕에 은빛 뿔. 고향 생각이 나게 한다.' },
    { id: 'skullcandle', name: '해골 촛대', style: 'night', amb: 4, slot: 'floor', need: { stone: 3, bat_wing: 2 }, gold: 50, desc: '진짜 해골은 아니다(아마도). 낮 손님은 조금 움찔한다.', light: '#c070ff' },
    { id: 'orb', name: '점술 수정구', style: 'night', amb: 6, slot: 'floor', need: { crystal: 2, shadow: 1 }, gold: 140, unlock: 'mine_open', desc: '뱀파이어 귀족들이 미래를 비춰 본다는 수정구.', light: '#a080ff' },
    { id: 'reedscreen', name: '갈대 칸막이', style: 'both', amb: 3, slot: 'floor', need: { reed: 4, willow: 2 }, gold: 40, unlock: 'marsh_open', desc: '늪의 갈대로 엮은 칸막이. 바람 소리가 난다.' },
    { id: 'aquarium', name: '늪 물고기 수조', style: 'both', amb: 5, slot: 'floor', need: { minnow: 2, crab: 1, crystal: 1 }, gold: 120, unlock: 'marsh_open', desc: '붕어와 진흙게가 사는 작은 늪. 아이들도 마족도 넋을 놓고 본다.', light: '#70c8ff' },
    { id: 'mira_art', name: '미라 할머니의 초상', style: 'both', amb: 6, slot: 'wall', need: { oldwood: 2, gold: 1 }, gold: 200, unlock: 'letters_done', desc: '낮과 밤 모두의 단골이었던 선대 주인. 손님들이 인사를 건넨다.' },
    { id: 'letters', name: '단골들의 편지 게시판', style: 'both', amb: 5, slot: 'wall', need: {}, gold: 0, gift: true, desc: '낮 손님과 밤 손님이 보낸 감사 편지가 빼곡히 꽂혀 있다. 하피 배달부가 매주 새 편지를 가져온다.' },
    { id: 'garland', name: '황혼 시장 등불 줄', style: 'both', amb: 6, slot: 'wall', need: {}, gold: 0, gift: true, desc: '낮의 해바라기색과 밤의 보랏빛 등불이 번갈아 달린 줄. 단골 열네 명이 하나씩 달았다.' },
    { id: 'nyx_art', name: '닉스의 해바라기 그림', style: 'both', amb: 5, slot: 'wall', need: {}, gold: 0, gift: true, desc: '서툴지만 따뜻한 그림. 해바라기 옆에서 뱀파이어와 상점 주인이 손을 잡고 있다.' },
    { id: 'twilamp', name: '황혼 등롱 기둥', style: 'both', amb: 8, slot: 'floor', need: { wisp_ember: 2, iron: 2, star_shard: 1 }, gold: 250, unlock: 'raid_done', desc: '해와 달이 함께 새겨진 등롱. 황혼상점의 상징.', light: '#ffc890' },
  ];
  const byId = {};
  for (const p of PIECES) byId[p.id] = p;
  const STARS = [3, 8, 14, 22, 32];
  // wall columns that are free of windows, shelves, fireplace and tall furniture
  const WALL_COLS = [1, 2, 8, 9, 13, 14, 15];

  const st = () => {
    const S = G.state;
    if (!S.decor) S.decor = { owned: {}, placed: [] };
    return S.decor;
  };

  // ---------------- sprites ----------------
  const spr = {};
  function sprite(id) {
    if (spr[id]) return spr[id];
    let c, x, P;
    const start = (w, h) => { [c, x] = G.gfx.mk(w, h); P = (col, X, Y, w = 1, h = 1) => { x.fillStyle = col; x.fillRect(X, Y, w, h); }; };
    switch (id) {
      case 'fern': start(16, 20); P('#b0603a', 4, 12, 8, 7); P('#d07a4a', 4, 12, 8, 1); P('#8a4a2a', 4, 17, 8, 2);
        for (const [X, Y, w, h] of [[7, 2, 2, 10], [3, 5, 4, 2], [9, 4, 4, 2], [2, 8, 4, 2], [10, 7, 4, 2], [5, 3, 2, 3], [9, 2, 2, 3]]) P('#4aa040', X, Y, w, h);
        P('#7ad060', 7, 2, 1, 6); break;
      case 'bookcase': start(18, 26); P('#6e4428', 1, 1, 16, 24); P('#8a5a36', 2, 2, 14, 22);
        [8, 15, 22].forEach((Y) => P('#5a3820', 2, Y, 14, 2));
        { const cols = ['#c84a4a', '#4a7ac8', '#e8c040', '#5ab05a', '#9a5ad0', '#e89040']; let k = 0; [2, 9, 16].forEach((Y) => { for (let X = 3; X < 15; X += 2) { P(cols[k++ % 6], X, Y + 1 + (k % 2), 2, 5 - (k % 2)); } }); }
        break;
      case 'cattower': start(18, 28); P('#8a5a36', 8, 4, 3, 22); P('#c8a070', 2, 2, 14, 3); P('#e8c8a0', 2, 2, 14, 1); P('#c8a070', 3, 14, 12, 3); P('#e8c8a0', 3, 14, 12, 1); P('#6e4428', 1, 25, 16, 2); P('#d05a7a', 12, 17, 2, 3); P('#f0c840', 12, 20, 2, 2); break;
      case 'sunvase': start(14, 22); P('#4a7ac8', 3, 13, 8, 8); P('#7aa0e8', 4, 13, 2, 6); P('#3a5a9a', 3, 20, 8, 1);
        P('#4a9a40', 6, 6, 1, 8); P('#4a9a40', 9, 8, 1, 6); P('#f0c840', 3, 2, 6, 5); P('#8a5a20', 5, 4, 2, 2); P('#f0c840', 8, 5, 5, 4); P('#8a5a20', 10, 6, 1, 2); break;
      case 'moonvase': start(14, 22); P('#3a3050', 3, 13, 8, 8); P('#5a4a78', 4, 13, 2, 6); P('#2a2040', 3, 20, 8, 1);
        P('#4a7a8a', 6, 6, 1, 8); P('#4a7a8a', 9, 8, 1, 6); P('#a8c0ff', 3, 2, 6, 5); P('#e8f0ff', 5, 4, 2, 2); P('#a8c0ff', 8, 5, 5, 4); P('#e8f0ff', 10, 6, 1, 2); break;
      case 'armor': start(18, 30); P('#6e4428', 4, 27, 10, 2); P('#5a3820', 8, 20, 2, 8);
        P('#c8d0dc', 5, 9, 8, 11); P('#e8f0f8', 6, 10, 2, 8); P('#8a94a4', 5, 19, 8, 1); P('#c8d0dc', 2, 9, 3, 7); P('#c8d0dc', 13, 9, 3, 7);
        P('#c8d0dc', 6, 2, 6, 7); P('#2a2a3a', 7, 5, 4, 1); P('#e84a4a', 8, 0, 2, 3); P('#4a6ac8', 7, 11, 4, 4); P('#f0c840', 8, 12, 2, 2); break;
      case 'skullcandle': start(14, 24); P('#5a5266', 4, 20, 6, 3); P('#6a6276', 6, 12, 2, 9);
        P('#e8e0d0', 3, 6, 8, 7); P('#e8e0d0', 4, 12, 6, 2); P('#2a2030', 4, 8, 2, 2); P('#2a2030', 8, 8, 2, 2); P('#2a2030', 6, 11, 2, 1);
        P('#f4f0e6', 6, 3, 2, 3); P('#c070ff', 6, 0, 2, 3); P('#f0d0ff', 6, 1, 1, 1); break;
      case 'orb': start(16, 24); P('#3a2a4a', 3, 18, 10, 5); P('#5a4070', 4, 18, 8, 1); P('#f0c840', 2, 17, 12, 1);
        P('#7a5ae0', 3, 5, 10, 11); P('#5a3ab0', 2, 7, 12, 7); P('#c8b0ff', 5, 7, 3, 3); P('#ffffff', 5, 7, 1, 1); P('#9a7af0', 8, 11, 3, 2); break;
      case 'reedscreen': start(26, 28);
        for (let X = 1; X < 25; X += 3) { P('#c8b070', X, 3, 2, 23); P('#a08850', X + 1, 3, 1, 23); }
        P('#6e5a30', 1, 8, 24, 1); P('#6e5a30', 1, 20, 24, 1); P('#5a4a28', 1, 26, 24, 2); break;
      case 'aquarium': start(26, 24); P('#6e4428', 2, 18, 22, 5); P('#8a5a36', 2, 18, 22, 1); P('#5a3820', 3, 22, 2, 2); P('#5a3820', 21, 22, 2, 2);
        P('#a8d8f0', 2, 3, 22, 15); P('#4a8ac0', 3, 6, 20, 11); P('#7ab8e0', 3, 6, 20, 1); P('#8a6a3a', 3, 15, 20, 2);
        P('#f08a40', 7, 9, 4, 2); P('#f08a40', 6, 10, 1, 1); P('#c84a3a', 16, 13, 4, 2); P('#4aa040', 19, 8, 1, 7); P('#4aa040', 5, 11, 1, 4); break;
      case 'twilamp': start(14, 36); P('#3a3440', 6, 10, 2, 24); P('#3a3440', 3, 33, 8, 2);
        P('#2a2430', 2, 2, 10, 9); P('#ffc890', 3, 3, 8, 7); P('#fff0c0', 4, 4, 2, 3); P('#a080ff', 8, 6, 2, 3); P('#f0c840', 3, 3, 3, 1); P('#2a2430', 4, 0, 6, 2); break;
      case 'banner_day': start(16, 26); P('#5a3820', 1, 1, 14, 2); P('#3a5aa8', 2, 3, 12, 18); P('#4a6ac8', 3, 3, 3, 17);
        P('#3a5aa8', 2, 21, 4, 3); P('#3a5aa8', 10, 21, 4, 3); P('#f0c840', 5, 8, 6, 6); P('#3a5aa8', 7, 10, 2, 2); P('#f0c840', 4, 15, 8, 1); break;
      case 'banner_night': start(16, 26); P('#2a2430', 1, 1, 14, 2); P('#5a2a78', 2, 3, 12, 18); P('#7a3a9a', 3, 3, 3, 17);
        P('#5a2a78', 2, 21, 4, 3); P('#5a2a78', 10, 21, 4, 3); P('#d8d8e8', 4, 8, 2, 5); P('#d8d8e8', 10, 8, 2, 5); P('#d8d8e8', 5, 12, 6, 3); P('#c040e0', 7, 13, 2, 1); break;
      case 'hero_art': start(20, 22); P('#c89a40', 1, 1, 18, 20); P('#f0c840', 1, 1, 18, 1); P('#7ab0e0', 3, 3, 14, 16);
        P('#4a8a40', 3, 15, 14, 4); P('#e8c0a0', 8, 6, 4, 4); P('#6a4428', 8, 5, 4, 2); P('#4a6ac8', 7, 10, 6, 6); P('#d8e0ec', 13, 5, 1, 9); break;
      case 'nyx_art': start(20, 22); P('#6e4428', 1, 1, 18, 20); P('#9a6a42', 1, 1, 18, 1); P('#f4f0e6', 3, 3, 14, 16);
        P('#4a9a40', 6, 10, 1, 8); P('#f0c840', 4, 5, 5, 5); P('#8a5a20', 5, 6, 3, 3); P('#3a2a4a', 11, 11, 3, 4); P('#e8e0f0', 11, 9, 3, 2); P('#c84a4a', 12, 10, 1, 1); P('#4a7a3a', 14, 12, 3, 4); P('#e8c0a0', 14, 10, 3, 2); P('#e8c0a0', 13, 13, 2, 1); break;
      case 'letters': start(22, 18); P('#6e4428', 0, 0, 22, 18); P('#c8a070', 1, 1, 20, 16);
        P('#f4f0e6', 2, 2, 6, 5); P('#ffe0a0', 9, 2, 5, 6); P('#d8c8f0', 15, 3, 5, 5); P('#f4f0e6', 3, 9, 5, 6); P('#c8e8d0', 9, 10, 6, 5); P('#ffd0e0', 16, 10, 4, 5);
        P('#c84a4a', 4, 2, 1, 1); P('#3a5aa8', 11, 2, 1, 1); P('#7a3a9a', 17, 3, 1, 1); P('#c84a4a', 5, 9, 1, 1); P('#f0c840', 12, 10, 1, 1); P('#7a3a9a', 17, 10, 1, 1);
        P('#8a7a6a', 3, 4, 4, 1); P('#8a7a6a', 10, 5, 3, 1); P('#8a7a6a', 16, 5, 3, 1); P('#8a7a6a', 4, 11, 3, 1); P('#8a7a6a', 10, 12, 4, 1); P('#ff6a8a', 17, 12, 2, 1); break;
      case 'garland': start(24, 14); P('#5a3820', 0, 2, 24, 1); P('#5a3820', 2, 3, 20, 1);
        for (let i = 0; i < 5; i++) { const x = 1 + i * 5, y = 4 + (i % 2); P('#3a2a20', x + 1, y - 1, 1, 1); P(i % 2 ? '#a070e0' : '#f0b040', x, y, 3, 5); P(i % 2 ? '#d0b0ff' : '#ffe090', x + 1, y + 1, 1, 2); P('#3a2a20', x, y + 5, 3, 1); } break;
      case 'mira_art': start(20, 22); P('#8a5a36', 1, 1, 18, 20); P('#c08a5a', 1, 1, 18, 1); P('#3a2a4a', 3, 3, 14, 16);
        P('#f0c840', 3, 3, 7, 16); P('#e8c0a0', 7, 6, 6, 5); P('#d8d8e0', 6, 4, 8, 3); P('#d8d8e0', 6, 6, 2, 4); P('#8a3a5a', 6, 11, 8, 8); P('#2a2430', 8, 8, 1, 1); P('#2a2430', 11, 8, 1, 1); break;
      default: start(12, 12); P('#ff00ff', 1, 1, 10, 10);
    }
    spr[id] = G.gfx.outline(c);
    return spr[id];
  }

  // ---------------- ambience ----------------
  function score(faction) {
    let s = 0;
    const seen = {};
    for (const pl of st().placed) {
      const p = byId[pl.id]; if (!p) continue;
      seen[p.id] = (seen[p.id] || 0) + 1;
      const rep = seen[p.id] === 1 ? 1 : seen[p.id] === 2 ? 0.5 : 0.25; // variety beats repetition
      const k = p.style === 'both' ? 0.7 : p.style === faction ? 1 : -0.4;
      s += p.amb * k * rep;
    }
    return Math.round(s * 10) / 10;
  }
  function stars(faction) {
    if (faction === 'twilight') return Math.min(stars('day'), stars('night'));
    const s = score(faction);
    let n = 0; for (const t of STARS) if (s >= t) n++;
    return n;
  }
  function uneasy(faction) { return faction !== 'twilight' && score(faction) < -2; }
  function priceMult(faction) { return (1 + stars(faction) * 0.025) * (uneasy(faction) ? 0.94 : 1); }
  function rateMult(faction) { return 1 + stars(faction) * 0.05; }
  function patienceBonus(faction) { return stars(faction) * 3; }
  function starStr(n) { return '★'.repeat(n) + '☆'.repeat(5 - n); }

  // ---------------- shop build hook ----------------
  function addToShop(m) {
    for (const pl of st().placed) {
      const p = byId[pl.id]; if (!p) continue;
      if (p.slot === 'wall') {
        if (!WALL_COLS.includes(pl.tx)) continue;
        G.maps.addProp(m, 'decor', pl.tx * TS + 8, 46, { wall: true, sprite: sprite(p.id), decor: pl });
      } else {
        if (pl.ty < 3 || pl.ty > 11 || pl.tx < 1 || pl.tx > 20) continue; // never on walls
        const s = sprite(p.id);
        G.maps.addProp(m, 'decor', pl.tx * TS + 8, pl.ty * TS + 15, { sprite: s, solid: [12, 7], decor: pl });
        if (p.light) m.lights.push({ x: pl.tx * TS + 8, y: pl.ty * TS + 15 - s.height + 4, r: 34, col: p.light, flick: 1 });
      }
    }
  }

  // ---------------- placement rules ----------------
  function reserved() {
    const r = new Set();
    const add = (x, y) => r.add(x + ',' + y);
    const SH = G.maps.SHOP;
    for (const [px, py] of SH.pedestals) { add(px, py); add(px, py + 1); }
    for (let i = 0; i < 7; i++) add(3 + i, 10);              // checkout queue
    add(3, 7); add(2, 7); add(4, 7);                          // cashier
    for (let y = 9; y <= 11; y++) { add(10, y); add(11, y); } // doorway
    add(2, 6); add(1, 7);                                     // bed / wake-up spot
    add(1, 11); add(20, 11);                                  // 「화분」 upgrade spots
    add(3, 4); add(3, 5);                                     // storage chest front
    add(16, 5); add(16, 4); add(19, 5); add(20, 5); add(18, 5); // cauldron & workbench fronts
    return r;
  }
  function mustReach() {
    const out = [[10, 11], [3, 7], [2, 6], [3, 5], [16, 5], [19, 5]];
    for (let i = 0; i < 6; i++) out.push([3 + i, 10]);
    for (const [px, py] of G.maps.SHOP.pedestals) out.push([px, py + 1]);
    return out;
  }
  function gridWith(m, extraTx, extraTy) {
    const g = G.maps.blockGrid(m);
    if (extraTx != null) g[extraTy * m.w + extraTx] = 1;
    return g;
  }
  function reachableAll(m, g) {
    const W = m.w, H = m.h;
    const seen = new Uint8Array(W * H);
    const q = [11 * W + 10]; seen[q[0]] = 1;
    while (q.length) {
      const c = q.pop(), cx = c % W, cy = (c / W) | 0;
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const nx = cx + dx, ny = cy + dy;
        if (nx < 0 || ny < 0 || nx >= W || ny >= H) continue;
        const n = ny * W + nx;
        if (seen[n] || g[n]) continue;
        seen[n] = 1; q.push(n);
      }
    }
    return mustReach().every(([x, y]) => seen[y * W + x]);
  }
  function placedAt(tx, ty, slot) {
    return st().placed.find((pl) => { const p = byId[pl.id]; return p && p.slot === slot && pl.tx === tx && (slot === 'wall' || pl.ty === ty); });
  }
  // returns null when ok, or a reason string
  function why(p, tx, ty) {
    const m = G.world.map;
    if (p.slot === 'wall') {
      if (!WALL_COLS.includes(tx)) return '여기는 창문이나 가구가 있어 걸 수 없다.';
      if (placedAt(tx, 0, 'wall')) return '이미 장식이 걸려 있다.';
      return null;
    }
    if (tx < 1 || tx > 20 || ty < 3 || ty > 11) return '가게 안쪽 바닥에만 둘 수 있다.';
    if (reserved().has(tx + ',' + ty)) return '손님이나 내가 다녀야 하는 자리다.';
    const g = G.maps.blockGrid(m);
    if (g[ty * m.w + tx]) return '이미 다른 물건이 있다.';
    const pp = G.world.player;
    if (Math.floor(pp.x / TS) === tx && Math.floor(pp.y / TS) === ty) return '내가 서 있는 자리다.';
    if (!reachableAll(m, gridWith(m, tx, ty))) return '이걸 두면 손님이 지나갈 길이 막힌다.';
    return null;
  }

  // ---------------- placement mode ----------------
  let mode = null; // { tx, ty, sel, msg, t }
  let panel = null;
  function palette() {
    const d = st();
    const used = {};
    for (const pl of d.placed) used[pl.id] = (used[pl.id] || 0) + 1;
    return PIECES.filter((p) => (d.owned[p.id] || 0) - (used[p.id] || 0) > 0).map((p) => ({ p, left: d.owned[p.id] - (used[p.id] || 0) }));
  }
  function canEnter() {
    return G.world.map && G.world.map.type === 'shop' && !G.shop.isOpen() && !G.cutscene.active;
  }
  function enter() {
    if (!canEnter()) { G.ui.toast(G.shop.isOpen() ? '영업 중에는 가구를 옮길 수 없다. 장사를 마친 뒤에 하자.' : '가게 안에서만 꾸밀 수 있다.', 'warn'); return; }
    G.ui.closeAll();
    const pp = G.world.player;
    mode = { tx: Math.floor(pp.x / TS), ty: Math.max(3, Math.floor(pp.y / TS) - 1), sel: 0, msg: '', t: 0 };
    G.input.clear();
    panel = document.createElement('div');
    panel.className = 'decorbar';
    document.getElementById('ui').appendChild(panel);
    window.addEventListener('keydown', onKey, true);
    const cv = document.getElementById('game');
    cv.addEventListener('mousemove', onMouse);
    cv.addEventListener('mousedown', onClick);
    cv.addEventListener('contextmenu', noCtx);
    G.audio.sfx('uiOpen');
    if (!G.state.flags.decor_tut) {
      G.state.flags.decor_tut = true;
      mode.msg = '방향키로 자리를 고르고 Enter로 놓기. X로 회수, Q/E로 가구 바꾸기.';
    }
    refresh();
  }
  function exit() {
    if (!mode) return;
    mode = null; pickMode = false;
    window.removeEventListener('keydown', onKey, true);
    const cv = document.getElementById('game');
    cv.removeEventListener('mousemove', onMouse);
    cv.removeEventListener('mousedown', onClick);
    cv.removeEventListener('contextmenu', noCtx);
    if (panel) panel.remove(); panel = null;
    G.input.clear();
    G.audio.sfx('uiClose');
    G.saveGame();
  }
  function current() { const pal = palette(); if (!pal.length) return null; mode.sel = ((mode.sel % pal.length) + pal.length) % pal.length; return pal[mode.sel]; }
  function cursorTile() {
    const cur = current();
    if (cur && cur.p.slot === 'wall') return { tx: mode.tx, ty: 2 };
    return { tx: mode.tx, ty: mode.ty };
  }
  function rebuild() {
    G.game.rebuildShop();
  }
  function place() {
    const cur = current();
    if (!cur) { mode.msg = '놓을 가구가 없다. 작업대 「꾸미기」 탭에서 만들자.'; G.audio.sfx('fail'); refresh(); return; }
    const { tx, ty } = cursorTile();
    const r = why(cur.p, tx, ty);
    if (r) { mode.msg = r; G.audio.sfx('fail'); refresh(); return; }
    st().placed.push({ id: cur.p.id, tx, ty: cur.p.slot === 'wall' ? 0 : ty });
    rebuild();
    G.audio.sfx('craft');
    mode.msg = `${G.josa(cur.p.name, '을/를')} 두었다.`;
    reactMoka(cur.p);
    refresh();
  }
  function pickUp() {
    const { tx, ty } = cursorTile();
    const d = st();
    let i = d.placed.findIndex((pl) => byId[pl.id] && byId[pl.id].slot === 'floor' && pl.tx === tx && pl.ty === ty);
    if (i < 0) i = d.placed.findIndex((pl) => byId[pl.id] && byId[pl.id].slot === 'wall' && pl.tx === tx && ty <= 3);
    if (i < 0) { mode.msg = '여기엔 회수할 가구가 없다.'; refresh(); return; }
    const p = byId[d.placed[i].id];
    d.placed.splice(i, 1);
    rebuild();
    G.audio.sfx('pickup');
    mode.msg = `${G.josa(p.name, '을/를')} 회수했다.`;
    const pal = palette(); const k = pal.findIndex((e) => e.p.id === p.id); if (k >= 0) mode.sel = k;
    refresh();
  }
  const MOKA = {
    cattower: '…흥. 고양이를 이런 걸로 매수할 수 있을 거라 생각하는 거야? …자리는 좋네.',
    mira_art: '…미라. 잘 지켜보고 있어? 이 녀석, 제법 하고 있다고.',
    armor: '갑옷이라. 마족 손님들이 보면 움찔하겠는데. 균형을 생각해.',
    skullcandle: '으스스하네. 낮 손님들이 겁먹지 않게 조심해.',
    twilamp: '해와 달이 같이 새겨진 등롱… 이 가게에 딱 맞는 상징이야.',
  };
  function reactMoka(p) {
    const f = st();
    f.said = f.said || {};
    if (MOKA[p.id] && !f.said[p.id]) { f.said[p.id] = true; mode.msg = '모카: ' + MOKA[p.id]; }
  }
  function snapWall(dx) {
    // walk along the usable wall columns only
    let i = WALL_COLS.findIndex((c) => c >= mode.tx);
    if (i < 0) i = WALL_COLS.length - 1;
    if (WALL_COLS[i] !== mode.tx && dx < 0) i--;
    else if (dx) i += dx;
    mode.tx = WALL_COLS[U.clamp(i, 0, WALL_COLS.length - 1)];
  }
  function move(dx, dy) {
    const cur = current();
    if (cur && cur.p.slot === 'wall') { snapWall(dx); mode.msg = ''; refresh(); return; }
    mode.tx = U.clamp(mode.tx + dx, 1, 20);
    if (!cur || cur.p.slot !== 'wall') mode.ty = U.clamp(mode.ty + dy, 3, 11);
    mode.msg = '';
    refresh();
  }
  function onKey(e) {
    if (!mode) return;
    e.preventDefault(); e.stopPropagation();
    const k = e.code;
    if (k === 'Escape' || k === 'KeyB' || k === 'Tab') return exit();
    if (k === 'ArrowLeft' || k === 'KeyA') return move(-1, 0);
    if (k === 'ArrowRight' || k === 'KeyD') return move(1, 0);
    if (k === 'ArrowUp' || k === 'KeyW') return move(0, -1);
    if (k === 'ArrowDown' || k === 'KeyS') return move(0, 1);
    if (k === 'KeyQ' || k === 'BracketLeft' || k === 'KeyE' || k === 'BracketRight') {
      mode.sel += k === 'KeyQ' || k === 'BracketLeft' ? -1 : 1; mode.msg = ''; G.audio.sfx('ui');
      const cur = current(); if (cur && cur.p.slot === 'wall' && !WALL_COLS.includes(mode.tx)) snapWall(0);
      return refresh();
    }
    if (k === 'Enter' || k === 'Space' || k === 'KeyZ' || k === 'KeyJ') return place();
    if (k === 'KeyX' || k === 'Delete' || k === 'Backspace' || k === 'KeyK') return pickUp();
  }
  function tileFromMouse(e) {
    const cv = e.currentTarget, r = cv.getBoundingClientRect();
    const wx = (e.clientX - r.left) / r.width * cv.width + G.game.cam.x;
    const wy = (e.clientY - r.top) / r.height * cv.height + G.game.cam.y;
    return { tx: Math.floor(wx / TS), ty: Math.floor(wy / TS) };
  }
  function onMouse(e) {
    if (!mode) return;
    const t = tileFromMouse(e);
    let nx = U.clamp(t.tx, 1, 20); const ny = U.clamp(t.ty, 3, 11);
    const cur = current();
    if (cur && cur.p.slot === 'wall') nx = WALL_COLS.reduce((a, c) => (Math.abs(c - t.tx) < Math.abs(a - t.tx) ? c : a), WALL_COLS[0]);
    if (nx !== mode.tx || ny !== mode.ty) { mode.tx = nx; mode.ty = ny; refresh(); }
  }
  function onClick(e) {
    if (!mode) return;
    e.preventDefault();
    onMouse(e);
    if (e.button === 2 || pickMode) pickUp(); else place();
  }
  function noCtx(e) { e.preventDefault(); }
  function refresh() {
    if (!panel || !mode) return;
    const cur = current();
    const pal = palette();
    const list = pal.map((e, i) => `<span class="dc ${i === mode.sel ? 'on' : ''}"><img src="${thumb(e.p.id)}"><i>${e.left}</i></span>`).join('') || '<span class="dim">가진 가구가 없다</span>';
    const sd = stars('day'), sn = stars('night');
    let valid = '';
    if (cur) { const { tx, ty } = cursorTile(); const r = why(cur.p, tx, ty); mode.ok = !r; valid = r ? `<span class="bad">✕ ${U.esc(r)}</span>` : '<span class="ok">○ 놓을 수 있음</span>'; } else mode.ok = false;
    panel.classList.toggle('top', cursorTile().ty >= 7);
    panel.innerHTML = `<div class="dtop"><b>꾸미기</b>
      <span class="amb day">☀ ${starStr(sd)}</span><span class="amb night">☾ ${starStr(sn)}</span>
      <span class="keys">방향키 이동 · Enter 놓기 · X 회수 · Q/E 선택 · Esc 끝내기</span></div>
      <div class="dbtns"><button data-dk="prev">◀ 가구</button><button data-dk="next">가구 ▶</button><button data-dk="pick">회수 모드${pickMode ? ' ON' : ''}</button><button data-dk="exit">끝내기</button></div>
      <div class="dlist">${list}</div>
      <div class="dinfo">${cur ? `<b>${U.esc(cur.p.name)}</b> <em class="${cur.p.style}">${STYLE[cur.p.style]}</em> 분위기 ${cur.p.amb} — ${U.esc(cur.p.desc)}<br>${valid}` : ''}${mode.msg ? `<div class="msg">${U.esc(mode.msg)}</div>` : ''}</div>`;
    wireButtons();
  }
  let pickMode = false; // touch: next tap picks furniture up instead of placing
  function wireButtons() {
    if (!panel) return;
    panel.querySelectorAll('[data-dk]').forEach((b) => (b.onpointerdown = (e) => {
      e.preventDefault(); e.stopPropagation();
      const k = b.dataset.dk;
      if (k === 'exit') return exit();
      if (k === 'pick') { pickMode = !pickMode; return refresh(); }
      mode.sel += k === 'prev' ? -1 : 1; mode.msg = ''; G.audio.sfx('ui');
      const cur = current(); if (cur && cur.p.slot === 'wall' && !WALL_COLS.includes(mode.tx)) snapWall(0);
      refresh();
    }));
  }
  const STYLE = { day: '낮 취향', night: '밤 취향', both: '황혼 (모두)' };
  const thumbs = {};
  function thumb(id) {
    if (thumbs[id]) return thumbs[id];
    const s = sprite(id);
    const k = Math.max(1, Math.floor(28 / Math.max(s.width, s.height) * 2) / 2);
    return (thumbs[id] = G.gfx.scaled(s, Math.max(1, Math.round(k))).toDataURL());
  }
  // drawn inside the world transform, above lighting
  function render(ctx) {
    if (!mode) return;
    const cur = current();
    const { tx, ty } = cursorTile();
    const t = performance.now() / 1000;
    // reserved tiles hint
    ctx.globalAlpha = 0.12; ctx.fillStyle = '#ffd070';
    if (cur && cur.p.slot === 'wall') for (const c of WALL_COLS) ctx.fillRect(c * TS, 2 * TS, TS, TS);
    else for (const k of reserved()) { const [x, y] = k.split(',').map(Number); ctx.fillRect(x * TS, y * TS, TS, TS); }
    ctx.globalAlpha = 1;
    if (cur) {
      const s = sprite(cur.p.id);
      const bx = tx * TS + 8, by = cur.p.slot === 'wall' ? 46 : ty * TS + 15;
      ctx.globalAlpha = 0.6 + Math.sin(t * 6) * 0.15;
      ctx.drawImage(s, Math.round(bx - s.width / 2), Math.round(by - s.height));
      ctx.globalAlpha = 1;
    }
    ctx.strokeStyle = mode.ok ? '#8aff8a' : '#ff6a6a';
    ctx.lineWidth = 1;
    ctx.strokeRect(tx * TS + 0.5, ty * TS + 0.5, TS - 1, TS - 1);
  }

  // ---------------- workbench tab ----------------
  function unlocked(p) { return !p.unlock || G.state.flags[p.unlock]; }
  function renderTab(p, tabs, setTab) {
    const S = G.state, d = st();
    const icon = (k) => G.ui.icon(k);
    const rows = PIECES.filter((x) => unlocked(x) && !x.gift).map((pc) => {
      const ok = G.inv.has(pc.need) && S.gold >= pc.gold;
      const needs = Object.entries(pc.need).map(([k, n]) => `<span class="need-s ${G.inv.count(k) >= n ? 'ok' : 'no'}">${icon(k)}${G.inv.count(k)}/${n}</span>`).join('');
      return `<div class="up"><img class="dthumb" src="${thumb(pc.id)}"><div><b>${U.esc(pc.name)}</b> <em class="dstyle ${pc.style}">${STYLE[pc.style]} · 분위기 ${pc.amb}${pc.slot === 'wall' ? ' · 벽걸이' : ''}</em><p>${U.esc(pc.desc)}</p><div class="needs-s">${needs}<span class="need-s ${S.gold >= pc.gold ? 'ok' : 'no'}">${pc.gold}G</span>${d.owned[pc.id] ? `<span class="need-s ok">보유 ${d.owned[pc.id]}</span>` : ''}</div></div>
        <button class="btn ${ok ? 'primary' : ''}" data-dc="${pc.id}" ${ok ? '' : 'disabled'}>만들기</button></div>`;
    }).join('');
    const locked = PIECES.filter((x) => !unlocked(x) && !x.gift).length;
    const sd = stars('day'), sn = stars('night');
    G.ui.refreshPanel(p, `${tabs}<div class="decorhead"><div>가게 분위기 <span class="amb day">☀ 낮 ${starStr(sd)}</span> <span class="amb night">☾ 밤 ${starStr(sn)}</span></div>
      <p>분위기 ★마다 그 시간 손님의 지갑이 2.5% 너그러워지고, 손님이 5% 늘고, 더 오래 기다린다. 낮 취향 가구는 마족 손님을, 밤 취향 가구는 사람 손님을 조금 불편하게 한다.</p>
      <button class="btn primary" data-place="1">배치 모드 (B)</button></div>
      <div class="ups">${rows}${locked ? `<div class="up dim"><div><p>아직 모르는 가구가 ${locked}종 있다. 이야기가 진행되면 떠오를지도.</p></div></div>` : ''}</div>`);
    p.querySelectorAll('[data-tab]').forEach((b) => (b.onclick = () => setTab(b.dataset.tab)));
    p.querySelector('[data-place]').onclick = () => enter();
    p.querySelectorAll('[data-dc]').forEach((b) => (b.onclick = () => {
      const pc = byId[b.dataset.dc];
      if (!G.inv.has(pc.need) || S.gold < pc.gold) return;
      G.inv.takeAll(pc.need); S.gold -= pc.gold;
      d.owned[pc.id] = (d.owned[pc.id] || 0) + 1;
      G.audio.sfx('craft');
      G.ui.toast(`${pc.name} 완성! 「배치 모드」에서 가게에 놓아 보자.`, 'good');
      setTab('decor');
    }));
  }

  async function morning() {
    const S = G.state;
    if (S.flags.decor_intro || S.day < 3 || S.stats.sold < 3) return;
    S.flags.decor_intro = true;
    await G.cutscene.run(async (cs) => {
      await cs.say('moka', '저기, 이 가게… 좀 휑하지 않아? 미라가 있을 땐 낮 손님 물건, 밤 손님 물건이 사이좋게 놓여 있었는데.');
      await cs.say('moka', '작업대에 「꾸미기」 탭이 있어. 가구를 만들어서 B키로 가게 안에 놓아 봐.');
      await cs.say('moka', '해바라기나 왕국 깃발 같은 건 사람들이, 달빛꽃이나 해골 촛대 같은 건 밤손님들이 좋아해. 한쪽으로만 치우치면 반대쪽 손님이 불편해하고.');
      await cs.say('moka', '양쪽 모두를 위한 가게. …그게 여기 「황혼상점」이잖아?');
    });
  }

  return {
    morning, PIECES, byId, sprite, score, stars, starStr, uneasy, priceMult, rateMult, patienceBonus,
    addToShop, enter, exit, render, renderTab, why, canEnter,
    get active() { return !!mode; },
  };
})();
