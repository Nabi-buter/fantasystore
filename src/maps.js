// ============================================================
//  MAPS — handcrafted hub/shop + procedural forest, mine, ruins
// ============================================================
'use strict';
G.maps = (function () {
  const TS = G.TS;
  const SOLID = { water: 1, mwater: 1, wall: 1, wallF: 1, caveWall: 1, ruinWall: 1, void: 1, cliff: 1, treeWall: 1 };

  function newMap(id, w, h, fill) {
    return {
      id, w, h, tiles: new Array(w * h).fill(fill), objects: [], exits: [], lights: [], spawns: [],
      enemiesInit: [], indoor: false, dark: 0, name: '', music: 'day', seed: 0,
    };
  }
  const T = (m, x, y) => (x < 0 || y < 0 || x >= m.w || y >= m.h ? 'void' : m.tiles[y * m.w + x]);
  const setT = (m, x, y, t) => { if (x >= 0 && y >= 0 && x < m.w && y < m.h) m.tiles[y * m.w + x] = t; };
  const rect = (m, x, y, w, h, t) => { for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) setT(m, i, j, t); };

  // ---------- object helpers ----------
  function addProp(m, name, x, y, opts = {}) {
    // x,y = bottom-centre (feet) in world px
    const spr = opts.sprite || G.gfx.prop(name);
    const o = Object.assign({ kind: 'prop', name, x, y, spr, w: spr.width, h: spr.height }, opts);
    if (opts.solid) o.box = opts.box || { x: x - opts.solid[0] / 2, y: y - opts.solid[1], w: opts.solid[0], h: opts.solid[1] };
    // border trees on the top row: the camera never shows y<0, so their crowns were cut off and only trunks showed.
    // Lower the sprite (not the collision box) so the whole tree stays on screen.
    if (name === 'tree' && y - spr.height < 0) o.y = spr.height - 1 + (x % 3);
    m.objects.push(o);
    return o;
  }
  function addNode(m, type, x, y, r) {
    const N = NODE[type];
    const o = { kind: 'node', type, x, y, hp: N.hp, maxHp: N.hp, alive: true, shake: 0, seed: r ? r.int(0, 999) : 0 };
    o.sprite = () => N.sprite(o);
    if (N.solid) o.box = { x: x - N.solid[0] / 2, y: y - N.solid[1], w: N.solid[0], h: N.solid[1] };
    m.objects.push(o);
    return o;
  }
  const isNight = () => { const t = G.state ? G.state.time % 1440 : 600; return t >= 19 * 60 || t < 5 * 60; };
  const isDay = () => { const t = G.state ? G.state.time % 1440 : 600; return t >= 6 * 60 && t < 18 * 60; };
  // resource nodes
  const NODE = {
    tree: { hp: 3, tool: 'axe', lvl: 1, solid: [10, 6], drops: [['wood', 2, 3, 1], ['berry', 1, 1, 0.1]], sprite: (o) => (o.alive ? G.gfx.tree(o.variant || 'normal', o.seed % 5) : G.gfx.stump(false)), sfx: 'chop', name: '나무' },
    bigtree: { hp: 7, tool: 'axe', lvl: 2, solid: [14, 7], drops: [['oldwood', 2, 3, 1], ['wood', 1, 2, 1]], sprite: (o) => (o.alive ? G.gfx.tree('big', o.seed % 5) : G.gfx.stump(true)), sfx: 'chop', name: '고목' },
    rock: { hp: 3, tool: 'pick', lvl: 0, solid: [14, 8], drops: [['stone', 2, 3, 1]], sprite: () => G.gfx.rock('stone'), sfx: 'mine', name: '바위', remove: true },
    iron: { hp: 4, tool: 'pick', lvl: 1, solid: [14, 8], drops: [['iron', 1, 2, 1], ['stone', 0, 1, 1]], sprite: () => G.gfx.rock('iron'), sfx: 'mine', name: '철광석 바위', remove: true },
    crystal: { hp: 5, tool: 'pick', lvl: 2, solid: [14, 8], drops: [['crystal', 1, 2, 1]], sprite: () => G.gfx.rock('crystal'), sfx: 'mine', name: '수정 바위', remove: true },
    gold: { hp: 6, tool: 'pick', lvl: 2, solid: [14, 8], drops: [['gold', 1, 1, 1], ['stone', 0, 1, 1]], sprite: () => G.gfx.rock('gold'), sfx: 'mine', name: '금광석 바위', remove: true },
    rift: { hp: 7, tool: 'pick', lvl: 2, solid: [14, 8], drops: [['rift_shard', 1, 1, 1], ['shadow', 0, 1, 0.5]], sprite: () => G.gfx.rock('rift'), sfx: 'mine', name: '균열 결정', remove: true, glow: '#c070ff' },
    herb: { hp: 1, tool: 'hand', drops: [['herb', 1, 2, 1]], sprite: (o) => G.gfx.bush('herb'), sfx: 'rustle', name: '약초 덤불', remove: true },
    berry: { hp: 1, tool: 'hand', solid: [12, 5], drops: [['berry', 2, 3, 1]], sprite: (o) => G.gfx.bush('berry', o.alive), sfx: 'rustle', name: '산딸기 덤불' },
    mushroom: { hp: 1, tool: 'hand', drops: [['mushroom', 1, 2, 1]], sprite: () => G.gfx.bush('mushroom'), sfx: 'rustle', name: '버섯', remove: true },
    sunflower: { hp: 1, tool: 'hand', drops: [['sunflower', 1, 1, 1]], sprite: (o) => G.gfx.bush('sunflower', isDay()), sfx: 'rustle', name: '해바라기', remove: true, when: 'day' },
    reed: { hp: 1, tool: 'hand', drops: [['reed', 2, 3, 1]], sprite: () => G.gfx.bush('reed', true), sfx: 'rustle', name: '갈대', remove: true },
    lotus: { hp: 1, tool: 'hand', drops: [['lotus', 1, 1, 1]], sprite: () => G.gfx.bush('lotus', isNight()), sfx: 'rustle', name: '달그늘 연꽃', remove: true, when: 'night', glow: '#f0b0e0' },
    willow: { hp: 4, tool: 'axe', lvl: 1, solid: [10, 6], drops: [['willow', 2, 3, 1], ['wood', 1, 1, 1]], sprite: (o) => (o.alive ? G.gfx.tree('willow', o.seed % 5) : G.gfx.stump(false)), sfx: 'chop', name: '버드나무' },
    star: { hp: 1, tool: 'hand', drops: [['star_shard', 1, 1, 1]], sprite: () => G.gfx.bush('star', true), sfx: 'rustle', name: '별조각', remove: true, glow: '#fff0a0' },
    moonflower: { hp: 1, tool: 'hand', drops: [['moonflower', 1, 1, 1]], sprite: (o) => G.gfx.bush('moonflower', isNight()), sfx: 'rustle', name: '달빛꽃', remove: true, when: 'night', glow: '#a8c0ff' },
  };

  // ---------- render cache: ground canvas ----------
  function tileVariant(x, y, n) { return (G.U.hash(x + ',' + y) % n); }
  function renderGround(m) {
    const [c, x] = G.gfx.mk(m.w * TS, m.h * TS);
    const TL = G.gfx.TILES;
    m.water = [];
    for (let j = 0; j < m.h; j++)
      for (let i = 0; i < m.w; i++) {
        const t = T(m, i, j);
        const px = i * TS, py = j * TS;
        const v = tileVariant(i, j, 4);
        let img;
        switch (t) {
          case 'grass': img = TL['grass' + (G.U.hash('g' + i + '_' + j) % 9 === 0 ? 3 : v % 3)]; break;
          case 'dirt': img = TL['dirt' + v]; break;
          case 'floor': img = TL['floor' + (j % 4)]; break;
          case 'cave': img = TL['cave' + v]; break;
          case 'ruin': img = TL['ruin' + v]; break;
          case 'water': img = TL.water0; m.water.push([i, j]); break;
          case 'mwater': img = TL.marshwater; m.water.push([i, j]); break;
          case 'mud': img = TL['mud' + v]; break;
          case 'bog': img = TL['bog' + (v % 3)]; break;
          case 'bridge': img = TL.bridge; break;
          case 'wall': img = T(m, i, j + 1) === 'wall' || T(m, i, j + 1) === 'wallF' || j === m.h - 1 ? TL.wallTop : TL.wallFront; break;
          case 'wallF': img = TL.wallFront; break;
          case 'caveWall': img = SOLID[T(m, i, j + 1)] ? TL.caveTop : TL.caveFront; break;
          case 'ruinWall': img = SOLID[T(m, i, j + 1)] ? TL.ruinTop : TL.ruinFront; break;
          case 'cliff': img = SOLID[T(m, i, j + 1)] ? TL.cliffTop : TL.cliffFront; break;
          case 'treeWall': img = TL['grass' + (v % 3)]; break;
          default: img = TL.void;
        }
        x.drawImage(img, px, py);
      }
    // soft edges: grass overhang onto dirt, shoreline on water
    const r = G.U.rng(m.seed + 99);
    for (let j = 0; j < m.h; j++)
      for (let i = 0; i < m.w; i++) {
        const t = T(m, i, j);
        const px = i * TS, py = j * TS;
        if (t === 'dirt') {
          const edge = (dx, dy, fn) => { const n = T(m, i + dx, j + dy); if (n === 'grass' || n === 'treeWall') fn(); };
          x.fillStyle = '#5c9a3e';
          edge(0, -1, () => { for (let k = 0; k < 16; k++) x.fillRect(px + k, py, 1, 1 + (r() < 0.5 ? 1 : 0) + (r() < 0.2 ? 1 : 0)); });
          edge(0, 1, () => { for (let k = 0; k < 16; k++) { const hh = 1 + (r() < 0.5 ? 1 : 0); x.fillRect(px + k, py + 16 - hh, 1, hh); } });
          edge(-1, 0, () => { for (let k = 0; k < 16; k++) x.fillRect(px, py + k, 1 + (r() < 0.5 ? 1 : 0), 1); });
          edge(1, 0, () => { for (let k = 0; k < 16; k++) { const ww = 1 + (r() < 0.5 ? 1 : 0); x.fillRect(px + 16 - ww, py + k, ww, 1); } });
        }
        if (t === 'water' || t === 'mwater') {
          const wet = (q) => q === 'water' || q === 'mwater' || q === 'bridge';
          if (!wet(T(m, i, j - 1))) { x.fillStyle = '#7a6a54'; x.fillRect(px, py, 16, 3); x.fillStyle = '#9a8a6e'; x.fillRect(px, py, 16, 1); }
          if (!wet(T(m, i, j + 1))) { x.fillStyle = '#a8d8f0'; x.fillRect(px, py + 14, 16, 1); }
          if (!wet(T(m, i - 1, j))) { x.fillStyle = '#7a6a54'; x.fillRect(px, py, 2, 16); }
          if (!wet(T(m, i + 1, j))) { x.fillStyle = '#7a6a54'; x.fillRect(px + 14, py, 2, 16); }
        }
        if (t === 'cave' && SOLID[T(m, i, j - 1)]) { x.fillStyle = 'rgba(0,0,0,0.35)'; x.fillRect(px, py, 16, 4); }
        if (t === 'ruin' && SOLID[T(m, i, j - 1)]) { x.fillStyle = 'rgba(0,0,0,0.35)'; x.fillRect(px, py, 16, 4); }
        if (t === 'floor' && SOLID[T(m, i, j - 1)]) { x.fillStyle = 'rgba(40,20,10,0.35)'; x.fillRect(px, py, 16, 5); }
      }
    // decorative ground scatter
    if (m.type === 'forest' || m.type === 'crossroads' || m.type === 'marsh') {
      for (let k = 0; k < m.w * m.h * 0.04; k++) {
        const i = r.int(0, m.w - 1), j = r.int(0, m.h - 1);
        if (T(m, i, j) !== 'grass' && T(m, i, j) !== 'bog') continue;
        const px = i * TS + r.int(2, 12), py = j * TS + r.int(2, 12);
        const col = r.pick(['#f4e8a0', '#e8a0c0', '#ffffff', '#a0c0f0']);
        x.fillStyle = col; x.fillRect(px, py, 1, 1); x.fillRect(px + 2, py + 1, 1, 1); x.fillStyle = '#3e7230'; x.fillRect(px + 1, py + 2, 1, 1);
      }
    }
    m.ground = c;
  }

  // ---------- collision ----------
  function tileSolid(m, tx, ty) { return !!SOLID[T(m, tx, ty)]; }
  function boxHits(m, bx, by, bw, bh, ignore) {
    const x0 = Math.floor(bx / TS), x1 = Math.floor((bx + bw - 0.01) / TS);
    const y0 = Math.floor(by / TS), y1 = Math.floor((by + bh - 0.01) / TS);
    for (let j = y0; j <= y1; j++) for (let i = x0; i <= x1; i++) if (tileSolid(m, i, j)) return true;
    for (const o of m.objects) {
      if (!o.box || o === ignore) continue;
      if (o.kind === 'node' && !o.alive && NODE[o.type].remove) continue;
      if (o.kind === 'node' && !o.alive && o.type === 'berry') { /* bush still solid */ }
      const b = o.box;
      if (bx < b.x + b.w && bx + bw > b.x && by < b.y + b.h && by + bh > b.y) return true;
    }
    return false;
  }
  // grid of blocked tiles for path finding
  function blockGrid(m) {
    const g = new Uint8Array(m.w * m.h);
    for (let j = 0; j < m.h; j++) for (let i = 0; i < m.w; i++) {
      if (tileSolid(m, i, j)) { g[j * m.w + i] = 1; continue; }
      const cx = i * TS + 8, cy = j * TS + 8;
      for (const o of m.objects) {
        if (!o.box) continue;
        const b = o.box;
        if (cx + 5 > b.x && cx - 5 < b.x + b.w && cy + 4 > b.y && cy - 4 < b.y + b.h) { g[j * m.w + i] = 1; break; }
      }
    }
    return g;
  }
  function findPath(m, sx, sy, tx, ty) {
    // BFS on tiles; returns list of world points (tile centres) ending at exact target
    if (!m._block) m._block = blockGrid(m);
    const g = m._block, W = m.w, H = m.h;
    const s = Math.floor(sy / TS) * W + Math.floor(sx / TS);
    const t = Math.floor(ty / TS) * W + Math.floor(tx / TS);
    const prev = new Int32Array(W * H).fill(-1);
    const q = [s]; prev[s] = s;
    let found = false;
    while (q.length) {
      const cur = q.shift();
      if (cur === t) { found = true; break; }
      const cx = cur % W, cy = (cur / W) | 0;
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const nx = cx + dx, ny = cy + dy;
        if (nx < 0 || ny < 0 || nx >= W || ny >= H) continue;
        const n = ny * W + nx;
        if (prev[n] !== -1) continue;
        if (g[n] && n !== t) continue;
        prev[n] = cur; q.push(n);
      }
    }
    if (!found) return [{ x: tx, y: ty }];
    const path = [];
    let c = t;
    while (c !== s) { path.push({ x: (c % W) * TS + 8, y: ((c / W) | 0) * TS + 8 }); c = prev[c]; }
    path.reverse();
    if (path.length) path[path.length - 1] = { x: tx, y: ty };
    else path.push({ x: tx, y: ty });
    return path;
  }

  // ============================================================
  //  SHOP INTERIOR
  // ============================================================
  const SHOP = {
    pedestals: [[9, 5], [11, 5], [13, 5], [15, 5], [9, 8], [11, 8], [13, 8], [15, 8]],
    counter: { x: 56, y: 144 }, cashier: { x: 56, y: 118 }, door: { x: 176, y: 198 },
    queue: (i) => ({ x: 56 + i * 16, y: 162 }),
  };
  function buildShop() {
    const m = newMap('shop', 22, 13, 'floor');
    m.type = 'shop'; m.indoor = true; m.name = '황혼상점'; m.seed = 5;
    rect(m, 0, 0, 22, 1, 'wall'); rect(m, 0, 1, 22, 2, 'wallF');
    rect(m, 0, 0, 1, 13, 'wall'); rect(m, 21, 0, 1, 13, 'wall'); rect(m, 0, 12, 22, 1, 'wall');
    setT(m, 10, 12, 'floor'); setT(m, 11, 12, 'floor');
    const up = G.state.upgrades;
    // furniture
    addProp(m, 'counter', 57, 144, { solid: [50, 16], interact: 'counter', label: '계산대' });
    addProp(m, 'bed', 24, 80, { solid: [20, 30], interact: 'bed', label: '침대' });
    addProp(m, 'chest', 52, 62, { solid: [16, 10], interact: 'chest', label: '창고 (가방)' });
    addProp(m, 'cauldron', 264, 64, { solid: [20, 12], interact: 'pot', label: '가마솥 (요리·물약)' });
    addProp(m, 'workbench', 312, 68, { solid: [32, 12], interact: 'bench', label: '작업대 (제작·개선)' });
    addProp(m, 'shelf', 104, 46, { wall: true });
    if (up.fireplace) { addProp(m, 'fireplace', 184, 46, { wall: true }); m.lights.push({ x: 184, y: 36, r: 60, col: '#ff9a40', flick: 1 }); }
    if (up.rug) addProp(m, 'rug', 192, 148, { flat: true });
    if (up.plant) { addProp(m, 'plant', 330, 186, { solid: [10, 6] }); addProp(m, 'plant', 24, 186, { solid: [10, 6] }); }
    if (up.chandelier) m.lights.push({ x: 192, y: 90, r: 110, col: '#c8f0ff', flick: 0 });
    m.chandelier = !!up.chandelier;
    // pedestals
    const n = 4 + (up.shelf1 ? 2 : 0) + (up.shelf2 ? 2 : 0);
    m.pedestals = [];
    for (let i = 0; i < n; i++) {
      const [tx, ty] = SHOP.pedestals[i];
      const o = addProp(m, 'pedestal', tx * 16 + 8, ty * 16 + 14, { solid: [14, 8], interact: 'pedestal', idx: i, label: '진열대' });
      m.pedestals.push(o);
    }
    // windows (drawn dynamically), candles light
    m.windows = [[4 * 16, 18], [17 * 16, 18]];
    m.lights.push({ x: 56, y: 120, r: 50, col: '#ffc070', flick: 1 }, { x: 290, y: 60, r: 44, col: '#ffb060', flick: 1 }, { x: 264, y: 58, r: 30, col: '#80ff80', flick: 1 });
    m.exits.push({ x: 160, y: 200, w: 32, h: 12, to: 'crossroads', tx: 280, ty: 216, dir: 'down' });
    if (G.decor) G.decor.addToShop(m);
    m.spawnDefault = { x: 176, y: 186 };
    m.music = null; // decided by time
    renderGround(m);
    return m;
  }

  // ============================================================
  //  CROSSROADS (hub)
  // ============================================================
  function buildCrossroads() {
    const m = newMap('crossroads', 44, 30, 'grass');
    m.type = 'crossroads'; m.name = '황혼의 갈림길'; m.seed = 77;
    const r = G.U.rng(77);
    // roads
    rect(m, 0, 14, 44, 2, 'dirt');
    rect(m, 17, 13, 1, 1, 'dirt'); rect(m, 16, 13, 3, 1, 'dirt');
    rect(m, 30, 0, 2, 14, 'dirt'); rect(m, 32, 7, 6, 2, 'dirt');
    rect(m, 8, 16, 2, 14, 'dirt');
    // river with bridge
    rect(m, 0, 22, 44, 2, 'water'); rect(m, 8, 22, 2, 2, 'bridge');
    // border of trees (solid)
    const tree = (tx, ty, v) => addNode(m, 'tree', tx * 16 + 8, ty * 16 + 14, r).variant = v || r.pick(['normal', 'normal', 'dark']);
    const deco = [];
    for (let i = 0; i < 44; i++) {
      if (i < 29 || i > 32) { deco.push([i, 0]); if (r() < 0.6) deco.push([i, 1]); }
      if (i < 7 || i > 10) { deco.push([i, 28]); deco.push([i, 26]); }
    }
    for (let j = 2; j < 22; j++) { if (j < 13 || j > 16) { deco.push([0, j]); deco.push([43, j]); } }
    for (const [tx, ty] of deco) {
      const o = addProp(m, 'tree', tx * 16 + 8, ty * 16 + 14, { sprite: G.gfx.tree(r.pick(['normal', 'dark', 'normal']), r.int(0, 4)), solid: [12, 8] });
    }
    for (let i = 0; i < 44; i++) for (const j of [27, 29]) if (i < 7 || i > 10) setT(m, i, j, 'treeWall');
    for (let i = 0; i < 44; i++) if (i < 29 || i > 32) setT(m, i, 0, 'treeWall');
    // shop building
    const sb = G.gfx.shopBuilding();
    addProp(m, 'shop', 280, 208, { sprite: sb, box: { x: 232, y: 150, w: 96, h: 50 }, solid: [96, 50] });
    m.objects[m.objects.length - 1].box = { x: 232, y: 152, w: 96, h: 46 };
    // night glow: [x, y, w, h] of every pane in world px (sprite top-left is 224,108)
    m.shopWindows = [[224 + 20, 108 + 60, 14, 12], [224 + 78, 108 + 60, 14, 12]];
    for (const lx of [224 + 39, 224 + 72]) m.lights.push({ x: lx, y: 108 + 70, r: 22, col: '#ffd070', flick: 1, night: true }); // door lanterns
    m.exits.push({ x: 268, y: 196, w: 24, h: 14, to: 'shop', tx: 176, ty: 184, dir: 'up', label: '가게로 들어가기' });
    // board, lamps, deco
    addProp(m, 'board', 352, 206, { solid: [26, 6], interact: 'board', label: '의뢰 게시판' });
    addProp(m, 'well', 120, 190, { solid: [24, 10], interact: 'well', label: '우물' });
    for (const [lx, ly] of [[240, 222], [322, 222], [120, 256], [440, 256], [528, 130]]) { addProp(m, 'lamppost', lx, ly, { solid: [4, 4] }); m.lights.push({ x: lx, y: ly - 28, r: 56, col: '#ffd080', flick: 1, night: true }); }
    addProp(m, 'banner', 222, 210, { solid: [4, 4] }); addProp(m, 'banner', 338, 210, { solid: [4, 4] });
    addProp(m, 'barrel', 214, 204, { solid: [12, 6] }); addProp(m, 'crate', 200, 204, { solid: [14, 6] }); addProp(m, 'barrel', 372, 230, { solid: [12, 6] });
    addProp(m, 'sign', 488, 24, { solid: [6, 4], interact: 'signN', label: '표지판' });
    addProp(m, 'sign', 120, 300, { solid: [6, 4], interact: 'signS', label: '표지판' });
    addProp(m, 'sign', 40, 216, { solid: [6, 4], interact: 'signW', label: '표지판' });
    for (let i = 0; i < 5; i++) addProp(m, 'fence', 400 + i * 16, 186, { solid: [16, 4] });
    addProp(m, 'stall', 448, 172, { solid: [44, 10], interact: 'stall', label: '빈 노점' });
    addProp(m, 'campfire', 60, 190, { solid: [14, 6] }); m.lights.push({ x: 60, y: 182, r: 44, col: '#ff8a30', flick: 2 });
    // mine entrance (NE)
    addProp(m, 'mineEntrance', 616, 120, { box: { x: 592, y: 84, w: 48, h: 28 }, solid: [48, 28] });
    m.exits.push({ x: 604, y: 110, w: 24, h: 14, to: 'mine', dir: 'up', gate: 'mine', label: '광산으로' });
    // ruins gate (E)
    addProp(m, 'ruinGate', 664, 223, { box: { x: 641, y: 170, w: 10, h: 52 } });
    m.objects.push({ kind: 'prop', name: 'gateR', x: 682, y: 223, w: 0, h: 0, box: { x: 677, y: 170, w: 10, h: 52 } });
    m.objects.push({ kind: 'prop', name: 'gateBack', x: 664, y: 180, w: 0, h: 0, box: { x: 651, y: 170, w: 26, h: 26 } });
    m.exits.push({ x: 652, y: 198, w: 24, h: 22, to: 'ruins', dir: 'up', gate: 'ruins', label: '균열 유적으로' });
    m.lights.push({ x: 664, y: 200, r: 54, col: '#b070ff', flick: 1 });
    rect(m, 40, 12, 3, 2, 'dirt');
    // marsh exit (N) — opened by Gor
    m.exits.push({ x: 476, y: 0, w: 40, h: 10, to: 'marsh', tx: 400, ty: 600, dir: 'up', gate: 'marsh', label: '달그늘 늪' });
    // forest exit (W)
    m.exits.push({ x: 0, y: 224, w: 8, h: 32, to: 'forest', dir: 'left', label: '경계의 숲' });
    // decorative flowers / bushes near the shop
    for (let k = 0; k < 18; k++) {
      const tx = r.int(2, 41), ty = r.int(3, 20);
      if (T(m, tx, ty) !== 'grass' || (tx > 12 && tx < 23 && ty > 6 && ty < 14)) continue;
      addProp(m, 'deco', tx * 16 + 8, ty * 16 + 12, { sprite: G.gfx.bush(r.pick(['berry', 'herb']), false) });
    }
    m.spawnDefault = { x: 280, y: 222 };
    renderGround(m);
    return m;
  }

  // ============================================================
  //  FOREST (procedural, regenerates daily)
  // ============================================================
  function buildForest(day) {
    const W = 54, H = 40;
    const m = newMap('forest', W, H, 'grass');
    m.type = 'forest'; m.name = '경계의 숲'; m.seed = day * 31 + 7;
    const r = G.U.rng(m.seed);
    // border
    for (let i = 0; i < W; i++) { setT(m, i, 0, 'treeWall'); setT(m, i, H - 1, 'treeWall'); setT(m, i, 1, 'treeWall'); }
    for (let j = 0; j < H; j++) { setT(m, 0, j, 'treeWall'); setT(m, W - 1, j, 'treeWall'); setT(m, 1, j, 'treeWall'); }
    // winding path from east entry
    let py = 19;
    for (let x = W - 1; x > 4; x--) {
      rect(m, x, py, 1, 2, 'dirt');
      if (x % 4 === 0) py = G.U.clamp(py + r.int(-1, 1), 6, H - 8);
    }
    rect(m, W - 2, 19, 2, 2, 'dirt');
    // branch paths
    for (let b = 0; b < 2; b++) {
      let bx = r.int(10, W - 14), by = 19;
      const dir = b ? 1 : -1;
      for (let k = 0; k < 14; k++) { rect(m, bx, by, 2, 1, 'dirt'); by += dir; if (by < 3 || by > H - 4) break; if (r() < 0.3) bx += r.int(-1, 1); }
    }
    // ponds
    for (let p = 0; p < 2; p++) {
      const cx = r.int(8, W - 12), cy = r.pick([r.int(5, 12), r.int(27, 33)]), rx = r.int(2, 4), ry = r.int(2, 3);
      for (let j = -ry; j <= ry; j++) for (let i = -rx; i <= rx; i++) if ((i * i) / (rx * rx) + (j * j) / (ry * ry) <= 1 && T(m, cx + i, cy + j) === 'grass') setT(m, cx + i, cy + j, 'water');
    }
    const free = (tx, ty, rad = 1) => {
      for (let j = -rad; j <= rad; j++) for (let i = -rad; i <= rad; i++) if (T(m, tx + i, ty + j) !== 'grass') return false;
      return !m.objects.some((o) => Math.abs(o.x - (tx * 16 + 8)) < 20 && Math.abs(o.y - (ty * 16 + 14)) < 18);
    };
    // edge trees (visual)
    for (let i = 0; i < W; i += 1) for (const j of [1, H - 1]) addProp(m, 'tree', i * 16 + 8 + r.int(-3, 3), j * 16 + 14, { sprite: G.gfx.tree(r.pick(['normal', 'dark']), r.int(0, 4)) });
    for (let j = 2; j < H - 1; j += 1) for (const i of [0, 1]) if (!(j >= 18 && j <= 21 && i === W - 1)) addProp(m, 'tree', i * 16 + 8, j * 16 + 14, { sprite: G.gfx.tree(r.pick(['normal', 'dark']), r.int(0, 4)) });
    for (let j = 2; j < H - 1; j += 1) if (j < 18 || j > 21) addProp(m, 'tree', (W - 1) * 16 + 8, j * 16 + 14, { sprite: G.gfx.tree(r.pick(['normal', 'dark']), r.int(0, 4)) });
    for (let j = 2; j < H - 1; j++) if (j < 18 || j > 21) setT(m, W - 1, j, 'treeWall');
    // choppable trees
    let tries = 0, trees = 0;
    while (trees < 46 && tries++ < 3000) {
      const tx = r.int(3, W - 4), ty = r.int(3, H - 3);
      if (!free(tx, ty)) continue;
      const big = tx < W * 0.45 && r() < 0.18;
      const o = addNode(m, big ? 'bigtree' : 'tree', tx * 16 + 8, ty * 16 + 14, r);
      o.variant = r.pick(['normal', 'normal', 'dark', tx < 20 ? 'dark' : 'normal']);
      if (r() < 0.07) o.variant = 'pink';
      trees++;
    }
    const scatter = (type, n, filt) => {
      let k = 0, t = 0;
      while (k < n && t++ < 2000) {
        const tx = r.int(3, W - 4), ty = r.int(3, H - 3);
        if (!free(tx, ty, 0) || (filt && !filt(tx, ty))) continue;
        addNode(m, type, tx * 16 + 8, ty * 16 + 12, r); k++;
      }
    };
    scatter('herb', 15); scatter('berry', 8); scatter('mushroom', 9, (tx) => tx < W * 0.7);
    scatter('sunflower', 7); scatter('moonflower', 8); scatter('rock', 9);
    // enemies
    m.enemiesInit = [];
    const night = isNight();
    const spawnN = (type, n, filt) => {
      let k = 0, t = 0;
      while (k < n && t++ < 500) {
        const tx = r.int(3, W - 6), ty = r.int(3, H - 4);
        if (tileSolid(m, tx, ty) || (filt && !filt(tx, ty))) continue;
        if (tx > W - 10 && Math.abs(ty - 19) < 4) continue;
        m.enemiesInit.push({ type, x: tx * 16 + 8, y: ty * 16 + 8 }); k++;
      }
    };
    spawnN('slime', night ? 7 : 6); spawnN('slime_blue', 3, (tx) => tx < W * 0.5); spawnN('boar', night ? 2 : 4, (tx) => tx < W * 0.75);
    if (G.state.flags.ruins_open && night) spawnN('shade', 2, (tx) => tx < W * 0.5);
    m.exits.push({ x: W * 16 - 8, y: 18 * 16, w: 8, h: 64, to: 'crossroads', tx: 20, ty: 238, dir: 'right', label: '갈림길로' });
    m.spawnDefault = { x: W * 16 - 28, y: 20 * 16 };
    renderGround(m);
    return m;
  }


  // ============================================================
  //  MOONSHADE MARSH (procedural, regenerates daily) — north of the crossroads
  // ============================================================
  function buildMarsh(day) {
    const W = 50, H = 40;
    const m = newMap('marsh', W, H, 'bog');
    m.type = 'marsh'; m.name = '달그늘 늪'; m.seed = day * 53 + 11; m.music = null;
    const r = G.U.rng(m.seed);
    // value-noise pools
    const grid = (sc) => { const gw = Math.ceil(W / sc) + 2, gh = Math.ceil(H / sc) + 2, g = []; for (let i = 0; i < gw * gh; i++) g.push(r()); return (x, y) => { const fx = x / sc, fy = y / sc, ix = Math.floor(fx), iy = Math.floor(fy), tx = fx - ix, ty = fy - iy; const at = (a, b) => g[b * gw + a]; const sm = (t) => t * t * (3 - 2 * t); const a = at(ix, iy) + (at(ix + 1, iy) - at(ix, iy)) * sm(tx), b = at(ix, iy + 1) + (at(ix + 1, iy + 1) - at(ix, iy + 1)) * sm(tx); return a + (b - a) * sm(ty); }; };
    const n1 = grid(7), n2 = grid(3);
    for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
      const v = n1(i, j) * 0.75 + n2(i, j) * 0.25;
      setT(m, i, j, v > 0.6 ? 'mwater' : v < 0.3 ? 'mud' : 'bog');
    }
    // border
    for (let i = 0; i < W; i++) for (const j of [0, 1, H - 1]) setT(m, i, j, 'treeWall');
    for (let j = 0; j < H; j++) for (const i of [0, 1, W - 1, W - 2]) setT(m, i, j, 'treeWall');
    // boardwalk from the south entry winding north, with side branches
    let px = 25;
    for (let y = H - 2; y > 4; y--) {
      for (let k = 0; k < 2; k++) { const t = T(m, px + k, y); setT(m, px + k, y, t === 'mwater' ? 'bridge' : 'mud'); }
      if (y % 3 === 0) { const nx = G.U.clamp(px + r.int(-2, 2), 6, W - 9); const a = Math.min(px, nx), b = Math.max(px, nx); for (let x = a; x <= b + 1; x++) setT(m, x, y, T(m, x, y) === 'mwater' ? 'bridge' : 'mud'); px = nx; }
    }
    for (let b = 0; b < 3; b++) {
      let bx = 25, by = r.int(8, H - 10); const dir = b % 2 ? 1 : -1;
      for (let k = 0; k < 18; k++) { setT(m, bx, by, T(m, bx, by) === 'mwater' ? 'bridge' : 'mud'); bx += dir; if (bx < 4 || bx > W - 5) break; if (r() < 0.25) by = G.U.clamp(by + r.int(-1, 1), 4, H - 4); }
    }
    // the old lily pond (north clearing): toad king's nest
    const pc = { x: 25, y: 6 };
    for (let j = -3; j <= 3; j++) for (let i = -7; i <= 7; i++) setT(m, pc.x + i, pc.y + j, (i * i) / 49 + (j * j) / 9 < 0.85 ? 'bog' : T(m, pc.x + i, pc.y + j));
    for (let i = -9; i <= 9; i++) for (const j of [-4, 4]) if (T(m, pc.x + i, pc.y + j) !== 'treeWall' && Math.abs(i) > 2) setT(m, pc.x + i, pc.y + j, 'mwater');
    // entry clearing
    for (let j = H - 4; j < H - 1; j++) for (let i = 22; i < 30; i++) setT(m, i, j, 'mud');
    setT(m, 25, H - 1, 'mud'); setT(m, 26, H - 1, 'mud');
    // reachable land from the entry
    const reach = new Uint8Array(W * H); const q = [(H - 2) * W + 25]; reach[q[0]] = 1;
    while (q.length) { const c = q.pop(); const cx = c % W, cy = (c / W) | 0; for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const nx = cx + dx, ny = cy + dy, n = ny * W + nx; if (nx < 0 || ny < 0 || nx >= W || ny >= H || reach[n] || tileSolid(m, nx, ny)) continue; reach[n] = 1; q.push(n); } }
    const land = (tx, ty) => reach[ty * W + tx] && T(m, tx, ty) !== 'bridge';
    const free = (tx, ty, rad = 0) => {
      for (let j = -rad; j <= rad; j++) for (let i = -rad; i <= rad; i++) if (!land(tx + i, ty + j)) return false;
      if (Math.abs(tx - 25.5) < 2 && ty > H - 6) return false;
      return !m.objects.some((o) => Math.abs(o.x - (tx * 16 + 8)) < 18 && Math.abs(o.y - (ty * 16 + 14)) < 16);
    };
    // edge trees (visual)
    for (let i = 0; i < W; i++) for (const j of [1, H - 1]) if (!(j === H - 1 && (i === 25 || i === 26))) addProp(m, 'tree', i * 16 + 8 + r.int(-3, 3), j * 16 + 14, { sprite: G.gfx.tree(r.pick(['willow', 'dark']), r.int(0, 4)) });
    for (let j = 2; j < H - 1; j++) for (const i of [0, 1, W - 2, W - 1]) addProp(m, 'tree', i * 16 + 8, j * 16 + 14, { sprite: G.gfx.tree(r.pick(['willow', 'dark']), r.int(0, 4)) });
    const scatter = (type, n, rad = 0, filt) => { let k = 0, t = 0; while (k < n && t++ < 3000) { const tx = r.int(3, W - 4), ty = r.int(3, H - 4); if (!free(tx, ty, rad) || (filt && !filt(tx, ty))) continue; const o = addNode(m, type, tx * 16 + 8, ty * 16 + (type === 'willow' ? 14 : 12), r); if (type === 'lotus') m.lights.push({ x: o.x, y: o.y - 6, r: 18, col: '#f0b0e0', flick: 0, node: o, night: true }); k++; } };
    scatter('willow', 22, 1); scatter('reed', 22, 0, (tx, ty) => T(m, tx + 1, ty) === 'mwater' || T(m, tx - 1, ty) === 'mwater' || T(m, tx, ty + 1) === 'mwater');
    scatter('reed', 8); scatter('herb', 6); scatter('mushroom', 8); scatter('lotus', 9, 0, (tx, ty) => T(m, tx, ty - 1) === 'mwater' || T(m, tx, ty + 1) === 'mwater');
    scatter('rock', 5); scatter('moonflower', 4);
    // decorative lily pads on water
    for (let k = 0; k < 40; k++) { const tx = r.int(2, W - 3), ty = r.int(2, H - 3); if (T(m, tx, ty) !== 'mwater') continue; addProp(m, 'lily', tx * 16 + r.int(4, 12), ty * 16 + r.int(8, 14), { flat: true, sprite: G.gfx.prop('lily') }); }
    // fireflies / wisps light
    for (let k = 0; k < 6; k++) m.lights.push({ x: r.int(60, W * 16 - 60), y: r.int(60, H * 16 - 60), r: 26, col: '#9af0a0', flick: 2, night: true });
    // enemies
    m.enemiesInit = [];
    const night = isNight(), ev = G.state.event;
    const spawnN = (type, n) => { let k = 0, t = 0; while (k < n && t++ < 600) { const tx = r.int(3, W - 4), ty = r.int(4, H - 8); if (!land(tx, ty) || (Math.abs(tx - 25) < 4 && ty > H - 10)) continue; m.enemiesInit.push({ type, x: tx * 16 + 8, y: ty * 16 + 8 }); k++; } };
    spawnN('bogfrog', night ? 5 : 7); spawnN('slime_blue', 2);
    if (night) spawnN('wisp', ev === 'bloodmoon' ? 7 : 4);
    if (ev === 'bloodmoon' && night) spawnN('bogfrog', 3);
    if (!G.state.flags.toad_down || (ev === 'bloodmoon' && night)) m.enemiesInit.push({ type: 'toadking', x: pc.x * 16 + 8, y: pc.y * 16 + 8, elite: !!G.state.flags.toad_down });
    m.lights.push({ x: pc.x * 16 + 8, y: pc.y * 16, r: 70, col: '#9af0a0', flick: 1, night: true });
    m.exits.push({ x: 25 * 16 - 8, y: H * 16 - 6, w: 48, h: 6, to: 'crossroads', tx: 496, ty: 30, dir: 'down', label: '갈림길로' });
    m.spawnDefault = { x: 25 * 16 + 16, y: (H - 2) * 16 };
    renderGround(m);
    return m;
  }

  // ============================================================
  //  CAVE (mine) — cellular automata
  // ============================================================
  function caveLayout(m, r, wallT, floorT) {
    const W = m.w, H = m.h;
    let g = new Uint8Array(W * H);
    for (let i = 0; i < W * H; i++) g[i] = r() < 0.44 ? 1 : 0;
    for (let it = 0; it < 5; it++) {
      const ng = new Uint8Array(W * H);
      for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
        if (x < 2 || y < 2 || x >= W - 2 || y >= H - 2) { ng[y * W + x] = 1; continue; }
        let n = 0;
        for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) n += g[(y + j) * W + x + i];
        ng[y * W + x] = n >= 5 ? 1 : 0;
      }
      g = ng;
    }
    // keep largest region
    const lab = new Int32Array(W * H).fill(-1);
    let best = -1, bestN = 0, id = 0;
    for (let s = 0; s < W * H; s++) {
      if (g[s] || lab[s] >= 0) continue;
      const q = [s]; lab[s] = id; let n = 0;
      while (q.length) { const c = q.pop(); n++; const cx = c % W, cy = (c / W) | 0; for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const nn = (cy + dy) * W + cx + dx; if (!g[nn] && lab[nn] < 0) { lab[nn] = id; q.push(nn); } } }
      if (n > bestN) { bestN = n; best = id; }
      id++;
    }
    for (let i = 0; i < W * H; i++) m.tiles[i] = !g[i] && lab[i] === best ? floorT : wallT;
  }
  function farthest(m, sx, sy) {
    const W = m.w, H = m.h;
    const d = new Int32Array(W * H).fill(-1);
    const s = sy * W + sx; d[s] = 0; const q = [s]; let last = s;
    while (q.length) { const c = q.shift(); last = c; const cx = c % W, cy = (c / W) | 0; for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const n = (cy + dy) * W + cx + dx; if (d[n] < 0 && !tileSolid(m, cx + dx, cy + dy)) { d[n] = d[c] + 1; q.push(n); } } }
    return { x: last % W, y: (last / W) | 0, dist: d };
  }
  function floorTiles(m, floorT) {
    const out = [];
    for (let j = 1; j < m.h - 1; j++) for (let i = 1; i < m.w - 1; i++) if (T(m, i, j) === floorT && T(m, i, j - 1) === floorT && T(m, i - 1, j) === floorT && T(m, i + 1, j) === floorT && T(m, i, j + 1) === floorT) out.push([i, j]);
    return out;
  }

  function buildMine(floor) {
    const m = newMap('mine', 44, 34, 'caveWall');
    m.type = 'mine'; m.floor = floor; m.name = `수정 광산 ${floor}층`; m.seed = G.U.hash('mine' + floor + ':' + G.state.day + ':' + G.state.visits);
    m.dark = 0.86; m.music = 'dungeon'; m.indoor = true;
    const r = G.U.rng(m.seed);
    caveLayout(m, r, 'caveWall', 'cave');
    const tiles = floorTiles(m, 'cave');
    const start = r.pick(tiles);
    const far = farthest(m, start[0], start[1]);
    m.spawnDefault = { x: start[0] * 16 + 8, y: start[1] * 16 + 12 };
    addProp(m, 'stairsUp', start[0] * 16 + 8, start[1] * 16 + 16, { flat: true, interact: 'upstairs', label: '지상으로 돌아가기' });
    m.spawnDefault.y += 14;
    if (floor < 6) addProp(m, 'ladder', far.x * 16 + 8, far.y * 16 + 16, { flat: true, interact: 'downstairs', label: `${floor + 1}층으로 내려가기` });
    const used = new Set([start.join(), far.x + ',' + far.y]);
    const near = (a, b, d) => Math.abs(a[0] - b[0]) + Math.abs(a[1] - b[1]) < d;
    const pickSpot = () => { for (let t = 0; t < 200; t++) { const s = r.pick(tiles); if (!used.has(s.join()) && !near(s, start, 4)) { used.add(s.join()); return s; } } return null; };
    const table = floor <= 2 ? [['rock', 6], ['iron', 4]] : floor <= 4 ? [['rock', 3], ['iron', 4], ['crystal', 2], ['gold', 1]] : [['rock', 2], ['iron', 3], ['crystal', 3], ['gold', 2]];
    const tot = table.reduce((a, b) => a + b[1], 0);
    for (let k = 0; k < 26 + floor * 2; k++) {
      const s = pickSpot(); if (!s) break;
      let roll = r() * tot, type = 'rock';
      for (const [t, w] of table) { roll -= w; if (roll <= 0) { type = t; break; } }
      const o = addNode(m, type, s[0] * 16 + 8, s[1] * 16 + 13, r);
      if (type === 'crystal') m.lights.push({ x: o.x, y: o.y - 6, r: 22, col: '#7ae8ff', flick: 0, node: o });
    }
    if (r() < 0.5 + floor * 0.05) { const s = pickSpot(); if (s) addProp(m, 'chest', s[0] * 16 + 8, s[1] * 16 + 12, { solid: [14, 8], interact: 'lootchest', label: '낡은 상자', loot: 'mine' + floor }); }
    m.enemiesInit = [];
    const add = (type, n) => { for (let k = 0; k < n; k++) { const s = pickSpot(); if (s) m.enemiesInit.push({ type, x: s[0] * 16 + 8, y: s[1] * 16 + 8 }); } };
    add('bat', 2 + floor); if (floor >= 3) add('golem', floor - 2); if (floor >= 4) add('shade', floor - 2);
    if (floor >= 3) add('crystal_crab', floor >= 5 ? 2 : 1);
    if (floor <= 2) add('slime_blue', 2);
    renderGround(m);
    return m;
  }

  // ============================================================
  //  RIFT RUINS — rooms & corridors
  // ============================================================
  function buildRuins(floor) {
    const echo = floor > 10;
    const sealed = floor === 10 && G.state.flags.boss2;
    const boss = (floor === 5 || floor === 10 || floor === 15 || floor === 20) && !sealed;
    const m = newMap('ruins', 48, 36, 'ruinWall');
    m.type = 'ruins'; m.floor = floor; m.name = echo ? `균열의 잔향 ${floor}층` : `균열 유적 ${floor}층`; m.seed = G.U.hash('ruin' + floor + ':' + G.state.day + ':' + G.state.visits);
    m.dark = 0.93; m.music = boss ? 'boss' : 'dungeon'; m.indoor = true;
    const r = G.U.rng(m.seed);
    const rooms = [];
    if (boss) {
      rooms.push({ x: 20, y: 27, w: 8, h: 6 });
      rooms.push({ x: 10, y: 4, w: 28, h: 17 });
      rect(m, 22, 20, 4, 8, 'ruin');
    } else {
      for (let t = 0; t < 300 && rooms.length < 9; t++) {
        const w = r.int(6, 11), h = r.int(5, 8), x = r.int(2, 48 - w - 3), y = r.int(3, 36 - h - 3);
        if (rooms.some((o) => x < o.x + o.w + 2 && x + w + 2 > o.x && y < o.y + o.h + 2 && y + h + 2 > o.y)) continue;
        rooms.push({ x, y, w, h });
      }
      rooms.sort((a, b) => a.x + a.y * 0.5 - (b.x + b.y * 0.5));
      for (let i = 1; i < rooms.length; i++) {
        const a = rooms[i - 1], b = rooms[i];
        const ax = a.x + (a.w >> 1), ay = a.y + (a.h >> 1), bx = b.x + (b.w >> 1), by = b.y + (b.h >> 1);
        if (r() < 0.5) { rect(m, Math.min(ax, bx), ay, Math.abs(ax - bx) + 2, 2, 'ruin'); rect(m, bx, Math.min(ay, by), 2, Math.abs(ay - by) + 2, 'ruin'); }
        else { rect(m, ax, Math.min(ay, by), 2, Math.abs(ay - by) + 2, 'ruin'); rect(m, Math.min(ax, bx), by, Math.abs(ax - bx) + 2, 2, 'ruin'); }
      }
    }
    for (const o of rooms) rect(m, o.x, o.y, o.w, o.h, 'ruin');
    const first = rooms[0], last = rooms[rooms.length - 1];
    const sx = first.x + (first.w >> 1), sy = first.y + (first.h >> 1);
    addProp(m, 'stairsUp', sx * 16 + 8, sy * 16 + 16, { flat: true, interact: 'upstairs', label: '지상으로 돌아가기' });
    m.spawnDefault = { x: sx * 16 + 8, y: sy * 16 + 30 };
    m.enemiesInit = [];
    const roomSpot = (rm) => [r.int(rm.x + 1, rm.x + rm.w - 2), r.int(rm.y + 1, rm.y + rm.h - 2)];
    if (boss) {
      const cx = last.x + (last.w >> 1), cy = last.y + (last.h >> 1);
      m.enemiesInit.push({ type: floor === 10 ? 'rift_heart' : 'shade_knight', x: cx * 16, y: cy * 16, scale: echo ? 1 + (floor - 10) * 0.15 : 1, dmgBonus: echo ? Math.floor((floor - 10) / 5) : 0 });
      m.bossFloor = true;
      m.ladderAt = { x: cx * 16 + 8, y: (cy - 4) * 16 + 16 };
      for (const [px, py] of [[last.x + 1, last.y + 1], [last.x + last.w - 2, last.y + 1], [last.x + 1, last.y + last.h - 2], [last.x + last.w - 2, last.y + last.h - 2]]) m.lights.push({ x: px * 16 + 8, y: py * 16 + 8, r: 60, col: '#b070ff', flick: 1 });
      if (floor === 10) addProp(m, 'riftCrack', cx * 16 + 8, cy * 16 + 20, { flat: true });
    } else {
      if (floor < 10 || (floor >= 10 && floor < 20 && G.state.flags.ending_done)) addProp(m, 'ladder', (last.x + (last.w >> 1)) * 16 + 8, (last.y + (last.h >> 1)) * 16 + 16, { flat: true, interact: 'downstairs', label: `${floor + 1}층으로 내려가기` });
      for (const rm of rooms.slice(1)) {
        const n = r.int(1, 2) + (floor > 6 ? 1 : 0);
        const sc = echo ? { scale: 1 + (floor - 10) * 0.12, dmgBonus: floor >= 18 ? 2 : floor >= 14 ? 1 : 0 } : {};
        for (let k = 0; k < n + (echo ? 1 : 0); k++) { const [x, y] = roomSpot(rm); m.enemiesInit.push(Object.assign({ type: echo ? r.pick(['shade', 'shade', 'wisp', 'golem', 'shade_guard', 'crystal_crab']) : floor >= 4 && r() < 0.22 ? 'shade_guard' : r() < 0.75 ? 'shade' : 'bat', x: x * 16 + 8, y: y * 16 + 8 }, sc)); }
        if (floor >= 3 && r() < 0.25) { const [x, y] = roomSpot(rm); m.enemiesInit.push({ type: 'golem', x: x * 16 + 8, y: y * 16 + 8 }); }
        // rift crystals / rocks
        for (let k = 0; k < r.int(1, 2); k++) {
          const [x, y] = roomSpot(rm);
          if (m.objects.some((o) => Math.abs(o.x - (x * 16 + 8)) < 18 && Math.abs(o.y - (y * 16 + 13)) < 18)) continue;
          const type = r() < 0.45 ? 'rift' : r.pick(['crystal', 'iron', 'gold']);
          const o = addNode(m, type, x * 16 + 8, y * 16 + 13, r);
          if (o.type === 'rift' || o.type === 'crystal') m.lights.push({ x: o.x, y: o.y - 6, r: 24, col: type === 'rift' ? '#c070ff' : '#7ae8ff', flick: 0, node: o });
        }
        // braziers
        if (r() < 0.6) { const [x, y] = [rm.x, rm.y]; m.lights.push({ x: x * 16 + 8, y: y * 16 + 4, r: 40, col: '#9a6aff', flick: 1 }); }
      }
      const cr = rooms[r.int(1, rooms.length - 1)];
      if (cr) { const [x, y] = roomSpot(cr); addProp(m, 'chest', x * 16 + 8, y * 16 + 12, { solid: [14, 8], interact: 'lootchest', label: '고대의 상자', loot: 'ruin' + floor }); }
    }
    renderGround(m);
    return m;
  }

  return { NODE, SHOP, T, blockGrid, tileSolid, boxHits, findPath, buildShop, buildCrossroads, buildForest, buildMarsh, buildMine, buildRuins, addProp, renderGround, isNight, isDay };
})();
