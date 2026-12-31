// ============================================================
//  GAME — main loop, rendering, lighting, maps, time, interactions
// ============================================================
'use strict';
G.game = (function () {
  const U = G.U, H = G.H;
  let W = G.W; // view width: widened to the screen's aspect ratio in resize()
  let cv, ctx, lightCv, lctx;
  let mode = 'boot'; // boot | title | play
  let camX = 0, camY = 0, shakeA = 0, shakeT = 0;
  let hudT = 0, ambientT = 3, regenT = 0, time = 0;
  const cache = {};
  const TIME_RATE = 2; // game minutes per real second

  G.world = { map: null, player: null, enemies: [], drops: [], particles: [], projectiles: [], actors: [], floaters: [], moka: null };

  // ------------------------------------------------------------
  //  boot
  // ------------------------------------------------------------
  function boot() {
    cv = document.getElementById('game');
    cv.width = W; cv.height = H;
    ctx = cv.getContext('2d'); ctx.imageSmoothingEnabled = false;
    [lightCv, lctx] = G.gfx.mk(W, H);
    resize();
    window.addEventListener('resize', resize);
    window.addEventListener('orientationchange', () => setTimeout(resize, 120));
    if (window.visualViewport) window.visualViewport.addEventListener('resize', resize);
    G.gfx.buildTiles();
    G.ui.init();
    G.dex.init();
    G.equip.init();
    G.ach.init();
    G.opts.apply();
    toTitle();
    requestAnimationFrame(loop);
  }
  function resize() {
    const vv = window.visualViewport;
    // keep the picture inside the safe area (notch / home indicator); the edges show the dark page
    const sf = document.getElementById('safe'), cs = sf ? getComputedStyle(sf) : null;
    const inset = (k) => (cs ? parseFloat(cs['padding' + k]) || 0 : 0);
    const iL = inset('Left'), iR = inset('Right'), iT = inset('Top'), iB = inset('Bottom');
    const ww = (vv ? vv.width : window.innerWidth) - iL - iR, wh = (vv ? vv.height : window.innerHeight) - iT - iB;
    const touch = document.body.classList.contains('touch') || (window.matchMedia && matchMedia('(pointer: coarse)').matches);
    // widen the internal view to the screen's aspect ratio (phones are ~19.5:9), so the
    // picture fills the screen edge to edge instead of leaving bars at the sides
    const nw = Math.max(G.W, Math.min(560, Math.round((H * ww) / wh / 2) * 2));
    if (nw !== W || cv.width !== W) {
      W = nw; G.viewW = W;
      cv.width = W; cv.height = H; ctx.imageSmoothingEnabled = false;
      [lightCv, lctx] = G.gfx.mk(W, H);
    }
    let s = Math.min(ww / W, wh / H);
    if (!touch && s >= 2) s = Math.floor(s); // crisp integer scaling on desktop only
    cv.style.width = Math.round(W * s) + 'px';
    cv.style.height = Math.round(H * s) + 'px';
    cv.style.transform = (iL || iR || iT || iB) ? `translate(${(iL - iR) / 2}px, ${(iT - iB) / 2}px)` : '';
    G.ui && G.ui.layout && setTimeout(G.ui.layout, 0);
  }

  // ------------------------------------------------------------
  //  game flow
  // ------------------------------------------------------------
  function toTitle() {
    mode = 'title';
    document.body.classList.add('at-title'); // hides the touch controls behind the title menu
    G.shop.isOpen() && G.shop.close();
    // leave nothing of the old game on top of the title (day summary, dialog, cutscene)
    G.ui.closeAll(); G.ui.hideDialog(); G.cutscene.active = false; G.cutscene.clearActors && G.cutscene.clearActors();
    G.ui.fade(false, 0.01);
    G.state = G.newState('');
    G.state.time = 17.5 * 60;
    Object.keys(cache).forEach((k) => delete cache[k]);
    setMap(getMap('crossroads'), 280, 236);
    G.world.player = null;
    G.audio.playMusic('title');
    G.ui.title();
  }
  async function newGame(name, slot) {
    document.body.classList.remove('at-title');
    G.slot = slot || G.slot || 1;
    G.deleteSlot(G.slot);
    G.state = G.newState(G.cleanName(name));
    Object.keys(cache).forEach((k) => delete cache[k]);
    mode = 'play';
    G.state.trend = 8;
    G.story.refreshBoard(true);
    G.ui.showHUD(true);
    setMap(getMap('shop'), 120, 100);
    G.world.player.dir = 'down';
    G.ui.fade(true, 0.01);
    updateMusic();
    await G.story.intro();
    G.saveGame();
  }
  function continueGame(slot, imported) {
    document.body.classList.remove('at-title');
    if (slot) G.slot = slot;
    const s = imported || G.loadGame();
    if (!s) { toTitle(); return; }
    G.state = s;
    Object.keys(cache).forEach((k) => delete cache[k]);
    mode = 'play';
    G.ui.showHUD(true);
    setMap(getMap('shop'), 120, 100);
    G.ui.fade(true, 0.01); G.ui.fade(false, 0.8);
    updateMusic();
    G.ui.toast(`${s.day}일차 아침. 다시 영업을 시작하자!`, 'info');
    G.ui.questUpdate(G.story.objective());
  }

  // ------------------------------------------------------------
  //  maps
  // ------------------------------------------------------------
  function getMap(id) {
    const S = G.state;
    if (id === 'shop') { if (!cache.shop) cache.shop = G.maps.buildShop(); return cache.shop; }
    if (id === 'crossroads') { if (!cache.crossroads) cache.crossroads = G.maps.buildCrossroads(); return cache.crossroads; }
    if (id === 'forest') {
      const key = S.day + (G.time.isNightSide() ? 'n' : 'd');
      if (!cache.forest || cache.forestKey !== key) {
        // keep harvest state within the same day when switching day/night spawns
        const old = cache.forest && cache.forestKey && cache.forestKey.slice(0, -1) === String(S.day) ? cache.forest : null;
        cache.forest = G.maps.buildForest(S.day);
        if (old) { cache.forest.objects = old.objects; cache.forest.ground = old.ground; cache.forest.tiles = old.tiles; }
        cache.forestKey = key;
      }
      return cache.forest;
    }
    if (id === 'marsh') {
      const key = S.day + (G.time.isNightSide() ? 'n' : 'd');
      if (!cache.marsh || cache.marshKey !== key) {
        const old = cache.marsh && cache.marshKey && cache.marshKey.slice(0, -1) === String(S.day) ? cache.marsh : null;
        cache.marsh = G.maps.buildMarsh(S.day);
        if (old) { cache.marsh.objects = old.objects; cache.marsh.ground = old.ground; cache.marsh.tiles = old.tiles; cache.marsh.water = old.water; cache.marsh.lights = old.lights; }
        cache.marshKey = key;
      }
      return cache.marsh;
    }
    return null;
  }
  function rebuildShop() {
    const was = G.world.map === cache.shop;
    cache.shop = G.maps.buildShop();
    if (was) { const p = G.world.player; const actors = G.world.actors; setMap(cache.shop, p.x, p.y, true); G.world.actors = actors; }
  }
  function setMap(m, x, y, keepPlayer) {
    const Wd = G.world;
    Wd.map = m;
    if (!m.enemies) m.enemies = (m.enemiesInit || []).map((e) => {
      const o = G.ent.makeEnemy(e.type, e.x, e.y);
      const k = (e.elite ? 1.5 : 1) * (e.scale || 1);
      if (k !== 1) { o.maxHp = o.hp = Math.round(o.maxHp * k); o.elite = !!e.elite; o.dmgBonus = e.dmgBonus || 0; }
      return o;
    });
    Wd.enemies = m.enemies;
    Wd.drops = []; Wd.particles = []; Wd.projectiles = []; Wd.floaters = []; Wd.corpses = [];
    Wd.actors = Wd.actors.filter((a) => a.customer && m.type === 'shop');
    if (!keepPlayer || !Wd.player) Wd.player = G.ent.makePlayer(x, y);
    else { Wd.player.x = x; Wd.player.y = y; }
    Wd.moka = m.type === 'shop' ? { x: 104, y: 152, frame: 0, t: 0, bubble: null, bubbleT: 0 } : null;
    m._block = null;
    snapCamera();
  }
  let transitioning = false;
  async function changeMap(target, x, y, instant) {
    if (transitioning) return;
    transitioning = true;
    if (!instant) { G.audio.sfx('door'); await G.ui.fade(true, 0.35); }
    let m = typeof target === 'string' ? getMap(target) : target;
    if (G.shop.isOpen() && m.type !== 'shop') G.shop.close('가게를 비우는 바람에 영업이 종료되었습니다.');
    const sp = m.spawnDefault || { x: 100, y: 100 };
    setMap(m, x != null ? x : sp.x, y != null ? y : sp.y, true);
    G.world.player.state = 'idle';
    updateMusic();
    G.ui.updateHUD();
    G.bus.emit('mapEnter', m);
    if (!instant) await G.ui.fade(false, 0.35);
    transitioning = false;
  }
  function enterDungeon(kind, floor) {
    const S = G.state;
    if (kind === 'ruins' && floor === 10 && !G.inv.count('twilight_lantern') && !S.flags.boss2) {
      G.ui.toast('균열의 장막이 너무 짙다… 「황혼의 등불」이 있어야 나아갈 수 있다.', 'warn'); return;
    }
    S.visits++;
    const m = kind === 'mine' ? G.maps.buildMine(floor) : G.maps.buildRuins(floor);
    S.deepest[kind] = Math.max(S.deepest[kind], floor);
    changeMap(m);
    if (m.bossFloor) setTimeout(() => G.ui.banner(floor === 5 ? '그림자 기사' : floor === 10 ? '균열의 심장' : '잔향의 기사', floor === 5 ? '30년 전의 망령' : floor === 10 ? '모든 그림자의 근원' : `균열의 잔향 ${floor}층`), 800);
  }
  function revealLadder() {
    const m = G.world.map;
    if (m.ladderAt && (m.floor < 10 || (m.floor > 10 && m.floor < 20))) {
      G.maps.addProp(m, 'ladder', m.ladderAt.x, m.ladderAt.y, { flat: true, interact: 'downstairs', label: `${m.floor + 1}층으로 내려가기` });
      G.ent.burst(m.ladderAt.x, m.ladderAt.y - 8, ['#c070ff', '#ffffff'], 20);
    }
  }

  function updateMusic() {
    if (mode !== 'play') return;
    const m = G.world.map;
    if (G.world.festival) return G.audio.playMusic('festival');
    if (m.music) return G.audio.playMusic(m.music);
    const night = G.time.isNightSide() || G.time.abs() >= 18 * 60;
    G.audio.playMusic(night ? 'night' : 'day');
  }

  // ------------------------------------------------------------
  //  time & day cycle
  // ------------------------------------------------------------
  function advanceTime(min) {
    const S = G.state;
    const before = S.time;
    S.time += min;
    if (before < 18 * 60 && S.time >= 18 * 60) updateMusic();
    if (before < 5 * 60 + 1440 && S.time >= 26 * 60) passOut();
  }
  let sleeping = false;
  async function sleep(late) {
    if (sleeping) return;
    sleeping = true;
    try {
      const S = G.state;
      if (G.shop.isOpen()) G.shop.close();
      G.audio.sfx('sleep');
      await G.ui.fade(true, 1);
      if (mode !== 'play' || G.state !== S) return; // went back to the title during the fade
      const today = Object.assign({ day: S.day }, S.today);
      S.day++;
      const lateMin = S.time - 24 * 60;
      S.time = 6 * 60;
      S.hp = S.maxHp;
      S.stam = late ? Math.round(S.maxStam * 0.6) : lateMin > 0 ? Math.round(S.maxStam * 0.85) : S.maxStam;
      S.today = { earned: 0, sold: 0, rep: 0, by: { day: {}, night: {} } };
      const r = U.rng(S.day * 7919);
      S.trend = r.int(0, G.D.trends.length - 1);
      S.weather = r() < 0.22 ? 'rain' : 'clear';
      S.event = G.D.eventOf(S.day);
      if (S.event === 'meteor') S.weather = 'clear';
      delete cache.forest; delete cache.marsh;
      G.story.refreshBoard();
      G.shop.expireFavors();
      G.world.actors = [];
      setMap(getMap('shop'), 32, 104);
      G.world.player.dir = 'down';
      try { await G.ui.daySummary(today); } catch (e) { console.error(e); }
      if (mode !== 'play') return; // went back to the title meanwhile
      G.saveGame();
      updateMusic();
      await G.ui.fade(false, 1);
    } catch (e) {
      console.error(e);
    } finally {
      if (mode === 'play') G.ui.closeAll();
      G.ui.fade(false, 0.4); sleeping = false;
    }
    if (mode !== 'play') return;
    if (late) await G.cutscene.run(async (cs) => { await cs.say('moka', '새벽 2시까지 밖에 있다니, 제정신이야? 쓰러진 걸 내가 끌고 왔다고. 오늘은 기력이 좀 부족할 거야.'); });
    await G.story.morningEvents();
    G.ui.updateHUD();
  }
  function passOut() {
    if (sleeping) return;
    G.ui.closeAll();
    G.ui.toast('너무 늦었다… 눈꺼풀이 무거워진다…', 'warn');
    sleep(true);
  }
  async function playerFaint() {
    if (sleeping) return;
    sleeping = true;
    const S = G.state;
    G.bus.emit('playerFaint');
    G.ui.closeAll();
    G.cutscene.active = true;
    G.audio.sfx('enemyDie');
    await G.cutscene.wait(0.6);
    await G.ui.fade(true, 1.2);
    // a dropped purse, not a tax: 10% of what's on hand, but never more than 300G late in the game
    const lost = Math.min(300, Math.floor(S.gold * 0.1));
    S.gold -= lost;
    for (const e of G.world.enemies) if (e.d.boss) e.hp = e.maxHp;
    if (S.time < 20 * 60) S.time += 180; else S.time = Math.min(S.time + 120, 25 * 60 + 50);
    S.hp = Math.ceil(S.maxHp / 2);
    S.stam = Math.max(S.stam, 30);
    if (G.shop.isOpen()) G.shop.close();
    setMap(getMap('shop'), 40, 104);
    updateMusic();
    await G.ui.fade(false, 1);
    G.cutscene.active = false;
    sleeping = false;
    await G.cutscene.run(async (cs) => {
      await cs.say('moka', `정신이 들어? 쓰러진 너를 겨우 끌고 왔어. ${lost > 0 ? `오는 길에 ${lost}G를 흘린 것 같지만…` : ''}`);
      await cs.say('moka', '무리하지 마. 위험할 땐 구르기(Shift)로 피하고, R키로 회복 아이템을 쓰라고.');
    });
  }

  // ------------------------------------------------------------
  //  interactions
  // ------------------------------------------------------------
  let focus = null;
  function findFocus() {
    const p = G.world.player, m = G.world.map;
    if (!p) return null;
    const v = { down: [0, 10], up: [0, -14], left: [-12, -4], right: [12, -4] }[p.dir];
    const fx = p.x + v[0], fy = p.y + v[1];
    let best = null, bd = 26;
    for (const o of m.objects) {
      if (!o.interact && !(o.kind === 'node' && o.alive && G.maps.NODE[o.type].tool === 'hand')) continue;
      if (o.opened) continue;
      let cx = o.x, cy = o.y - Math.min(10, (o.h || 16) / 3);
      if (o.interact === 'counter') { cx = U.clamp(fx, o.x - 24, o.x + 24); cy = o.y - 10; }
      if (o.flat) cy = o.y - 8;
      const d = U.dist(fx, fy, cx, cy);
      if (d < bd) { bd = d; best = o; }
    }
    // a customer on the fence over a shelf can be talked to
    if (m.type === 'shop' && G.shop.isOpen()) for (const c of G.shop.hesitating()) { const d = U.dist(fx, fy, c.x, c.y - 8); if (d < 24 && d < bd) { bd = d; best = { interact: 'pitch', label: `${c.name} 설득하기`, c }; } }
    if (!best && G.ext) { const f = G.ext.fishFocus(fx, fy); if (f) best = f; }
    if (G.world.moka) { const k = G.world.moka; const d = U.dist(fx, fy, k.x, k.y - 6); if (d < 18 && d < bd) best = { interact: 'moka', label: '모카' }; }
    return best;
  }
  function interact(o) {
    const S = G.state;
    if (o.kind === 'node') {
      const p = G.world.player; p.state = 'attack'; p.t = p.atkDur = 0.2; p.atkHit = true; p.tool = 'hand';
      const N = G.maps.NODE[o.type];
      if (N.when === 'day' && !G.maps.isDay()) { G.ui.toast('꽃잎을 닫고 잠들어 있다. 낮에 피어난다.', 'info'); return; }
      if (N.when === 'night' && !G.maps.isNight()) { G.ui.toast('봉오리가 닫혀 있다. 밤이 되면 피어난다.', 'info'); return; }
      o.alive = false; o.hp = 0;
      G.audio.sfx('rustle');
      G.ent.burst(o.x, o.y - 6, ['#5ab84a', '#9ae070'], 6, { speed: 30 });
      G.ent.rollDrops(N.drops, o.x, o.y - 6);
      S.stats.gathered++;
      G.world.map._block = null;
      return;
    }
    switch (o.interact) {
      case 'counter': return counterAction();
      case 'pitch': return G.shop.pitch(o.c);
      case 'pedestal': return G.ui.openDisplay(o.idx);
      case 'bed': {
        const t = G.time.abs();
        if (t < 17 * 60) G.ui.choice('아직 해가 떠 있다. 그래도 하루를 마치고 잘까요?', [{ label: '잔다 (다음 날로)', fn: () => sleep() }, { label: '아직 안 잔다', fn: () => {} }]);
        else G.ui.choice('오늘 하루를 마치고 잠자리에 들까요? (자동 저장)', [{ label: '잔다', fn: () => sleep() }, { label: '조금 더 일한다', fn: () => {} }]);
        return;
      }
      case 'chest': return G.ui.openBag();
      case 'pot': return G.ui.openCraft('pot');
      case 'bench': return G.ui.openCraft('bench');
      case 'board': return G.ui.openBoard();
      case 'well': {
        if (S.flags.wellDay === S.day) { G.ui.toast('우물물이 시원하다. 오늘은 이미 충분히 마셨다.', 'info'); return; }
        S.flags.wellDay = S.day; S.stam = Math.min(S.maxStam, S.stam + 15); G.audio.sfx('splash');
        G.ui.toast('시원한 우물물을 마셨다. 기력 +15', 'good'); return;
      }
      case 'signN': return G.ui.toast('↑ 녹턴 방면 — 밤의 장막 너머. 인간은 길을 잃는다.', 'info');
      case 'signS': return G.ui.toast('↓ 루멘 왕국 방면 — 낮의 결계 너머. 마족은 지나갈 수 없다.', 'info');
      case 'signW': return G.ui.toast('← 경계의 숲 — 약초, 열매, 슬라임 주의!', 'info');
      case 'stall': return G.ui.toast(S.flags.ending_done ? '축제 때 고르가 호박 수프를 나눠 주던 노점이다.' : '주인 없는 빈 노점. 언젠가 이 거리도 북적이겠지.', 'info');
      case 'moka': return petMoka();
      case 'upstairs': return G.ui.choice('지상(갈림길)으로 돌아갈까요?', [{ label: '돌아간다', fn: () => { const m = G.world.map; changeMap('crossroads', m.type === 'mine' ? 616 : 664, m.type === 'mine' ? 134 : 232); } }, { label: '더 탐험한다', fn: () => {} }]);
      case 'downstairs': {
        const m = G.world.map;
        const kind = m.type;
        if (kind === 'ruins' && m.floor + 1 === 10 && !G.inv.count('twilight_lantern') && !S.flags.boss2) { G.ui.toast('아래에서 거대한 기운이 느껴진다… 「황혼의 등불」 없이는 갈 수 없다.', 'warn'); return; }
        return enterDungeon(kind, m.floor + 1);
      }
      case 'lootchest': return openChest(o);
      case 'fish': return G.ext.fish();
      case 'toto': return G.ext.talkToto();
    }
  }
  function counterAction() {
    const S = G.state;
    if (G.shop.isOpen()) {
      if (G.shop.checkout()) return;
      const rs = G.shop.restockPlan().length;
      G.ui.choice('기다리는 손님이 없다.', [
        ...(rs ? [{ label: `빈 진열대 다시 채우기 (${rs}칸)`, fn: () => G.shop.restock() }] : []),
        { label: '계속 영업한다', fn: () => {} }, { label: '영업을 종료한다', fn: () => G.shop.close() }]);
      return;
    }
    const win = G.time.shopWindow();
    if (!win) {
      const t = G.time.abs();
      G.ui.toast(t < 8 * 60 ? '아직 이른 아침이다. 낮 장사는 8시부터!' : t < 20 * 60 ? (S.flags.ending_done ? '황혼 시장은 18~20시, 밤 장사는 20시부터.' : '해 질 녘엔 장막이 내려앉는 중이다. 밤 장사는 20시부터!') : '너무 늦었다. 이제 잘 시간이다.', 'info');
      return;
    }
    const filled = S.displays.slice(0, G.world.map.pedestals.length).filter(Boolean).length;
    const label = win === 'day' ? '☀ 낮 장사를 시작할까요?' : win === 'night' ? '☾ 밤 장사를 시작할까요?' : '✦ 황혼 시장을 열까요?';
    const rs = G.shop.restockPlan().length;
    G.ui.choice(`${label} (진열 ${filled}/${G.world.map.pedestals.length})${filled || rs ? '' : ' — 진열대가 비어 있다!'}`, [
      { label: '가게 문을 연다', fn: () => G.shop.open(win) },
      ...(rs ? [{ label: `빈 진열대를 어제처럼 채우고 연다 (${rs}칸)`, fn: () => { G.shop.restock(); G.shop.open(win); } }] : []),
      { label: '아직 준비 중', fn: () => {} }]);
  }
  const MOKA_TIPS = [
    '…쓰다듬어도 된다고는 안 했어. (골골골)',
    '같은 물약이라도 인간은 비싸게, 마족은 싸게 쳐 줘. 반대로 뿔 광택제는 인간한텐 쓰레기지.',
    '★★★ 품질은 1.6배 값어치야. 시간이 있으면 정성껏 만들어.',
    '손님이 하트를 띄우면 너무 싸게 판 거야. 조금 올려 봐.',
    '임프 녀석들은 밤에만 와. 진열품을 들고 튀면 쫓아가서 붙잡아.',
    '게시판 의뢰는 보상이 짭짤해. 특히 밤의 의뢰는 사치품을 원하는 귀족이 많지.',
    '고목은 강철 도끼가 있어야 벨 수 있어. 고목 목재는 고급 재료야.',
    '광산 깊은 곳 골렘은 느리지만 한 방이 아파. 내려찍기 전에 피해.',
    '상점 등급이 오르면 부유한 손님이 늘어. 명성을 꾸준히 쌓아.',
    '…미라도 이 자리에서 날 자주 쓰다듬었지.',
  ];
  function petMoka() {
    const k = G.world.moka;
    k.bubble = 'heart'; k.bubbleT = 1.5;
    G.audio.sfx('heart');
    G.ui.toast('모카: ' + MOKA_TIPS[Math.floor(Math.random() * MOKA_TIPS.length)], 'info');
  }
  function openChest(o) {
    o.opened = true;
    G.audio.sfx('coin');
    const r = U.rng((Math.random() * 1e9) | 0);
    const lv = o.loot.startsWith('mine') ? +o.loot.slice(4) : +o.loot.slice(4) + 3;
    const gold = 20 + lv * r.int(8, 18);
    G.state.gold += gold;
    G.ent.floatNum(o.x, o.y - 20, '+' + gold + 'G', '#ffe060');
    const pool = lv < 3 ? ['herb', 'jelly', 'iron', 'mushroom', 'potion'] : lv < 6 ? ['iron', 'crystal', 'gold', 'potion', 'manapotion'] : lv < 14 ? ['crystal', 'gold', 'rift_shard', 'shadow', 'golem_core', 'manapotion'] : ['rift_shard', 'golem_core', 'star_shard', 'gold', 'lotus_elixir', 'wisp_ember'];
    G.ent.spawnDrop(r.pick(pool), r.int(1, 2), o.x, o.y - 8);
    G.ent.spawnDrop(r.pick(pool), 1, o.x, o.y - 8);
    G.ent.burst(o.x, o.y - 10, ['#f0c840', '#ffffff'], 12);
  }
  function checkExits() {
    const p = G.world.player, m = G.world.map;
    if (transitioning || G.cutscene.active) return;
    for (const e of m.exits) {
      if (p.x < e.x || p.x > e.x + e.w || p.y < e.y || p.y > e.y + e.h) continue;
      const push = () => { const d = { up: [0, 8], down: [0, -8], left: [8, 0], right: [-8, 0] }[e.dir] || [0, 8]; p.x += d[0]; p.y += d[1]; };
      if (G.story.raidActive && G.story.raidActive()) { push(); G.ui.toast('그림자들이 가게를 노리고 있다! 지금은 자리를 비울 수 없다.', 'warn'); return; }
      if (e.gate === 'marsh') {
        if (!G.state.flags.marsh_open) { push(); G.ui.toast('↑ 녹턴 방면 — 짙은 안개와 늪. 길을 아는 이가 없으면 위험하다.', 'warn'); return; }
        changeMap(e.to, e.tx, e.ty);
        return;
      }
      if (e.gate === 'mine') {
        push();
        if (!G.state.flags.mine_open) { G.ui.toast('낙석이 입구를 막고 있다. 곡괭이가 있으면 치울 수 있을 것 같다.', 'warn'); return; }
        G.ui.floorSelect('mine', (f) => enterDungeon('mine', f));
        return;
      }
      if (e.gate === 'ruins') {
        push();
        if (!G.state.flags.ruins_open) { G.ui.toast('보랏빛 장막이 길을 막고 있다. 「정화의 횃불」이 있다면…', 'warn'); return; }
        G.ui.floorSelect('ruins', (f) => enterDungeon('ruins', f));
        return;
      }
      changeMap(e.to, e.tx, e.ty);
      return;
    }
  }

  // ------------------------------------------------------------
  //  update
  // ------------------------------------------------------------
  function update(dt) {
    const S = G.state, Wd = G.world, I = G.input;
    I.update();
    time += dt;
    shakeT = Math.max(0, shakeT - dt);
    if (mode === 'title') { updateAmbient(dt); updateActors(dt); S.time += dt * 6; if (S.time > 27 * 60) S.time = 5 * 60; updateTitleCam(dt); G.ent.updateParticles(dt); return; }
    if (mode !== 'play' || !Wd.player) return;
    const paused = G.ui.blocking() || G.decor.active;
    // global hotkeys
    if (!paused && !G.cutscene.active && !transitioning) {
      if (I.hit('menu')) G.ui.pauseMenu();
      else if (I.hit('bag')) G.ui.openBag();
      else if (I.hit('quest')) G.ui.openQuest();
      else if (I.hit('ledger')) G.ui.openLedger();
      else if (I.hit('dex')) G.dex.open();
      else if (I.hit('heal')) G.ui.quickHeal();
      else if (I.hit('decor') && Wd.map.type === 'shop') G.decor.enter();
      else if (I.hit('interact')) { if (focus) interact(focus); }
    }
    if (!paused) {
      S.playTime += dt;
      if (!G.cutscene.active && !transitioning && !sleeping) {
        const before = S.time;
        S.time += dt * TIME_RATE;
        if (Math.floor(before / 60) !== Math.floor(S.time / 60)) onHour();
        if (S.time >= 26 * 60) passOut();
      }
      // hit-stop: a few frames of freeze on a connecting blow sells the impact
      const edt = stopT > 0 ? 0 : dt; stopT = Math.max(0, stopT - dt);
      G.ent.updatePlayer(Wd.player, edt); // dt 0 while frozen: inputs still get buffered
      if (!G.cutscene.active && edt) for (const e of Wd.enemies) if (e.alive) G.ent.updateEnemy(e, dt);
      Wd.enemies = Wd.map.enemies = Wd.enemies.filter((e) => e.alive);
      if (Wd.corpses && Wd.corpses.length) { for (const c of Wd.corpses) c.t -= dt; Wd.corpses = Wd.corpses.filter((c) => c.t > 0); }
      // in a fight, notifications fade back so they never cover the action
      const fighting = Wd.enemies.some((e) => U.dist(e.x, e.y, Wd.player.x, Wd.player.y) < 130);
      if (fighting !== inFight) { inFight = fighting; document.body.classList.toggle('combat', fighting); }
      G.ent.updateProjectiles(dt);
      G.ent.updateDrops(dt);
      G.shop.update(dt);
      updateActors(dt);
      updateAmbient(dt);
      if (Wd.moka) { const k = Wd.moka; k.t += dt; if (k.bubbleT > 0) { k.bubbleT -= dt; if (k.bubbleT <= 0) k.bubble = null; } }
      for (const o of Wd.map.objects) if (o.shake > 0) o.shake -= dt;
      checkExits();
      G.story.tick(dt);
      G.ext.tick(dt);
      // safe-zone regen
      regenT += dt;
      if (regenT > 8) { regenT = 0; if ((Wd.map.type === 'shop' || Wd.map.type === 'crossroads') && S.hp < S.maxHp) S.hp = Math.min(S.maxHp, S.hp + 1); }
    }
    else if (G.cutscene.active) updateActors(dt); // cutscene actors keep walking while a line is on screen
    G.ent.updateParticles(dt);
    focus = paused || G.cutscene.active ? null : findFocus();
    G.ui.hint(focus ? `<b>E</b> ${focus.kind === 'node' ? G.maps.NODE[focus.type].name + ' 채집' : U.esc(focus.label || '')}` : null);
    hudT -= dt;
    if (hudT <= 0) { hudT = 0.2; G.guide.update(0.2); G.ui.updateHUD(); }
    updateCamera(dt);
  }
  function onHour() {
    const h = G.time.hour();
    if (h === 18 || h === 19 || h === 6 || h === 20) updateMusic();
    if (h === 17 && G.shop.isOpen()) G.ui.toast('곧 해가 진다. 낮 손님들이 슬슬 돌아갈 시간이다.', 'info');
    if (h === 1) G.ui.toast('새벽 1시. 2시 전에는 침대에 눕자!', 'warn');
  }
  function updateActors(dt) {
    for (const a of G.world.actors) {
      if (a.customer) continue;
      if (a.bubbleT > 0) { a.bubbleT -= dt; if (a.bubbleT <= 0) a.bubble = null; }
      if (a.path && a.path.length) { G.shop.walk(a, dt); if (!a.path.length && a.ambient) a.dead = true; }
      else a.anim = 0;
    }
    G.world.actors = G.world.actors.filter((a) => !a.dead);
  }
  // passers-by on the crossroads: humans by day, monsterkind by night
  function updateAmbient(dt) {
    const m = G.world.map;
    if (m.type !== 'crossroads' || G.world.festival) return;
    ambientT -= dt;
    if (ambientT > 0) return;
    ambientT = 5 + Math.random() * 7;
    const t = G.state.time;
    let pool = null;
    if (t >= 7 * 60 && t < 18 * 60) pool = G.D.customerTypes.day;
    else if (t >= 20 * 60 || t < 4 * 60) pool = G.D.customerTypes.night;
    if (!pool) return;
    if (G.world.actors.filter((a) => a.ambient).length > 4) return;
    const r = U.rng((Math.random() * 1e9) | 0);
    const type = r.pick(pool);
    const routes = pool === G.D.customerTypes.day
      ? [[[136, 470], [136, 244], [-10, 244]], [[136, 470], [136, 240], [272, 240], [272, 224]], [[-10, 240], [700, 240]]]
      : [[[496, -10], [496, 238], [-10, 238]], [[496, -10], [496, 242], [288, 242], [288, 224]], [[700, 246], [-10, 246]]];
    const route = r.pick(routes);
    const a = G.shop.makeActor(type.gen(r), route[0][0], route[0][1]);
    a.ambient = true; a.speed = 26 + r() * 12;
    a.path = route.slice(1).map(([x, y]) => ({ x: x + r.int(-4, 4), y: y + r.int(-4, 4) }));
    if (r() < 0.25) { a.bubble = r.pick(['music', 'happy', 'think']); a.bubbleT = 3; }
    G.world.actors.push(a);
  }

  // ------------------------------------------------------------
  //  camera
  // ------------------------------------------------------------
  function camTarget() {
    const m = G.world.map, p = G.world.player;
    const mw = m.w * 16, mh = m.h * 16;
    let tx = p ? p.x - W / 2 : camX, ty = p ? p.y - 8 - H / 2 : camY;
    tx = mw <= W ? (mw - W) / 2 : U.clamp(tx, 0, mw - W);
    ty = mh <= H ? (mh - H) / 2 : U.clamp(ty, 0, mh - H);
    return [tx, ty];
  }
  function snapCamera() { const [x, y] = camTarget(); camX = x; camY = y; }
  function updateCamera(dt) { const [x, y] = camTarget(); camX += (x - camX) * Math.min(1, dt * 8); camY += (y - camY) * Math.min(1, dt * 8); }
  function updateTitleCam() { camX = 120 + Math.sin(time * 0.05) * 80; camY = 90 + Math.sin(time * 0.03) * 10; }
  let stopT = 0, inFight = false;
  function hitStop(t) { if (G.opts.shake) stopT = Math.max(stopT, t); }
  function shake(a, t) {
    if (!G.opts.shake) return; shakeA = Math.max(a, shakeT > 0 ? shakeA : 0); shakeT = Math.max(shakeT, t); }

  // ------------------------------------------------------------
  //  render
  // ------------------------------------------------------------
  function render() {
    const Wd = G.world, m = Wd.map;
    if (!m) return;
    ctx.fillStyle = '#120e18';
    ctx.fillRect(0, 0, W, H);
    let sx = 0, sy = 0;
    if (shakeT > 0) { sx = Math.round((Math.random() - 0.5) * shakeA * 2); sy = Math.round((Math.random() - 0.5) * shakeA * 2); }
    const cx = Math.round(camX) - sx, cy = Math.round(camY) - sy;
    ctx.save();
    ctx.translate(-cx, -cy);
    // ground
    ctx.drawImage(m.ground, Math.max(0, cx), Math.max(0, cy), W, H, Math.max(0, cx), Math.max(0, cy), W, H);
    drawWater(m, cx, cy);
    // wall decor & windows (shop)
    if (m.type === 'shop') drawShopWindows(m);
    for (const o of m.objects) if (o.spr && (o.flat || o.wall)) ctx.drawImage(o.spr, Math.round(o.x - o.spr.width / 2), Math.round(o.y - o.spr.height));
    if (m.type === 'shop' && G.state.upgrades.catbed && Wd.moka) { ctx.fillStyle = '#8a3a5a'; ctx.fillRect(Wd.moka.x - 9, Wd.moka.y - 4, 18, 5); ctx.fillStyle = '#b05a7a'; ctx.fillRect(Wd.moka.x - 8, Wd.moka.y - 4, 16, 2); }
    // sortable list
    const list = [];
    for (const o of m.objects) {
      if (o.flat || o.wall) continue;
      if (o.kind === 'node') { if (!o.alive && G.maps.NODE[o.type].remove) continue; list.push({ y: o.y, o, t: 'node' }); }
      else if (o.spr) list.push({ y: o.y, o, t: 'prop' });
    }
    for (const e of Wd.enemies) list.push({ y: e.y, o: e, t: 'enemy' });
    for (const a of Wd.actors) list.push({ y: a.y, o: a, t: 'actor' });
    for (const d of Wd.drops) list.push({ y: d.y, o: d, t: 'drop' });
    if (Wd.player) list.push({ y: Wd.player.y, o: Wd.player, t: 'player' });
    if (Wd.moka) list.push({ y: Wd.moka.y, o: Wd.moka, t: 'moka' });
    list.sort((a, b) => a.y - b.y);
    drawCorpses();
    for (const it of list) drawThing(it);
    // projectiles & particles
    for (const b of Wd.projectiles) { ctx.fillStyle = b.col; ctx.fillRect(Math.round(b.x - b.r), Math.round(b.y - b.r), b.r * 2, b.r * 2); ctx.fillStyle = '#ffffff'; ctx.fillRect(Math.round(b.x - 1), Math.round(b.y - 1), 1, 1); }
    for (const q of Wd.particles) { ctx.globalAlpha = Math.min(1, q.life / (q.max * 0.5)); ctx.fillStyle = q.col; ctx.fillRect(Math.round(q.x), Math.round(q.y), q.size, q.size); }
    ctx.globalAlpha = 1;
    ctx.restore();
    // lighting
    drawLighting(m, cx, cy);
    // overlays (not darkened)
    ctx.save();
    ctx.translate(-cx, -cy);
    for (const it of list) drawBubble(it.o);
    if (focus && Wd.player) drawFocus(focus);
    G.decor.render(ctx);
    for (const f of Wd.floaters) { ctx.globalAlpha = Math.min(1, f.life * 2); G.gfx.drawNum(ctx, f.txt, f.x, f.y, f.col); }
    ctx.globalAlpha = 1;
    // boss bar
    ctx.restore();
    if (mode === 'play') G.guide.draw(ctx, cx, cy, W, H);
    drawWeather(m);
    const boss = Wd.enemies.find((e) => e.d.boss && e.alive && (e.d.ai !== 'toad' || e.state !== 'idle'));
    if (boss && mode === 'play') {
      ctx.fillStyle = '#1b1424'; ctx.fillRect(W / 2 - 81, H - 14, 162, 7);
      ctx.fillStyle = '#4a1a3e'; ctx.fillRect(W / 2 - 80, H - 13, 160, 5);
      ctx.fillStyle = '#c040e0'; ctx.fillRect(W / 2 - 80, H - 13, Math.round(160 * boss.hp / boss.maxHp), 5);
      ctx.fillStyle = '#ff9af0'; ctx.fillRect(W / 2 - 80, H - 13, Math.round(160 * boss.hp / boss.maxHp), 1);
    }
    // low hp vignette
    if (G.state && G.state.hp <= 3 && mode === 'play' && G.state.hp > 0) {
      ctx.globalAlpha = 0.25 + Math.sin(time * 6) * 0.1; ctx.fillStyle = '#a01020';
      ctx.fillRect(0, 0, W, 4); ctx.fillRect(0, H - 4, W, 4); ctx.fillRect(0, 0, 4, H); ctx.fillRect(W - 4, 0, 4, H); ctx.globalAlpha = 1;
    }
  }

  function drawWater(m, cx, cy) {
    if (!m.water || !m.water.length) return;
    const ph = time * 1.5;
    for (const [i, j] of m.water) {
      const px = i * 16, py = j * 16;
      if (px + 16 < cx || px > cx + W || py + 16 < cy || py > cy + H) continue;
      const k = (i * 7 + j * 13) % 16;
      const o = Math.floor((ph * 4 + k) % 16);
      ctx.fillStyle = 'rgba(160,210,250,0.55)';
      ctx.fillRect(px + o, py + 5 + (k % 5), 3, 1);
      ctx.fillRect(px + ((o + 8) % 14), py + 11 - (k % 3), 2, 1);
    }
  }
  function skyColor() {
    const t = G.state.time % 1440;
    if (t < 5 * 60 || t >= 20 * 60) return '#1a2050';
    if (t < 7 * 60) return '#f0a080';
    if (t < 17 * 60) return '#a8d8f0';
    if (t < 19 * 60) return '#f08850';
    return '#5a3a80';
  }
  function drawShopWindows(m) {
    for (const [wx, wy] of m.windows) {
      ctx.fillStyle = '#5e3a24'; ctx.fillRect(wx - 1, wy - 1, 18, 16);
      ctx.fillStyle = skyColor(); ctx.fillRect(wx + 1, wy + 1, 14, 12);
      if (G.time.isNightSide()) { ctx.fillStyle = '#f0f0ff'; ctx.fillRect(wx + 4, wy + 3, 1, 1); ctx.fillRect(wx + 11, wy + 6, 1, 1); }
      ctx.fillStyle = '#5e3a24'; ctx.fillRect(wx + 7, wy + 1, 2, 12); ctx.fillRect(wx + 1, wy + 6, 14, 2);
      ctx.fillStyle = 'rgba(255,255,255,0.35)'; ctx.fillRect(wx + 2, wy + 2, 2, 2);
    }
  }
  function shadow(x, y, w) { ctx.fillStyle = 'rgba(20,10,30,0.28)'; ctx.fillRect(Math.round(x - w / 2), Math.round(y - 1), w, 2); ctx.fillRect(Math.round(x - w / 2 + 1), Math.round(y - 2), w - 2, 4); }
  function frameOf(a) {
    const f = a.anim ? (Math.floor(a.anim) % 4 === 0 ? 1 : Math.floor(a.anim) % 4 === 2 ? 2 : 0) : 0;
    return a.frames[a.dir][f];
  }
  function drawThing(it) {
    const o = it.o;
    switch (it.t) {
      case 'prop': {
        let dx = 0;
        ctx.drawImage(o.spr, Math.round(o.x - o.spr.width / 2 + dx), Math.round(o.y - o.spr.height));
        if (o.interact === 'pedestal') drawPedestalItem(o);
        if (o.name === 'shop' && (G.time.isNightSide() || G.time.abs() >= 18 * 60)) { ctx.globalAlpha = 0.55; ctx.fillStyle = '#ffc860'; for (const [wx, wy, ww, wh] of G.world.map.shopWindows) ctx.fillRect(wx, wy, ww, wh); ctx.globalAlpha = 1; }
        if (o.opened) { ctx.fillStyle = '#2a1a10'; ctx.fillRect(o.x - 7, o.y - 13, 14, 3); }
        break;
      }
      case 'node': {
        const spr = o.sprite();
        const sh = o.shake > 0 ? Math.round(Math.sin(time * 60) * 1.5) : 0;
        ctx.drawImage(spr, Math.round(o.x - spr.width / 2 + sh), Math.round(o.y - spr.height + (o.type === 'tree' || o.type === 'bigtree' ? 2 : 0)));
        break;
      }
      case 'enemy': {
        const e = o;
        const tell = e.telling;
        if (tell) drawTellGround(e);
        shadow(e.x, e.y, e.d.w);
        let spr;
        if (e.type === 'rift_heart') spr = G.gfx.riftHeart(time);
        else {
          const fr = G.gfx.enemyFrames(e.d.sprite, e.d.pal);
          const k = Math.floor(e.anim * (e.d.fly ? 10 : 4)) % 2;
          spr = (fr[e.dir] || fr.right)[k];
        }
        let yy = e.y - spr.height + 1 - (e.z || 0) - (e.d.fly ? 8 + Math.sin(e.anim * 5) * 2 : 0);
        if (e.d.ai === 'blink') ctx.globalAlpha = e.state === 'fade' ? Math.max(0, e.t / 0.4) : e.state === 'appear' ? 1 - e.t / 0.35 : 0.92;
        // body language: breathe when idle, crouch before striking, stretch in the air,
        // squash on landing, flinch away when hit
        const m = enemyPose(e);
        const feet = yy + spr.height - 1;
        blitSprite(spr, e.x + m.ox, feet + m.oy, m.sx, m.sy, m.rot);
        if (e.flash > 0) { ctx.globalAlpha = 0.8; blitSprite(tintOf(spr, '#ffffff'), e.x + m.ox, feet + m.oy, m.sx, m.sy, m.rot); }
        ctx.globalAlpha = 1;
        if (tell) {
          // red pulse over the body + a bouncing "!" — readable at a glance
          if (Math.floor(time * 12) % 2) { ctx.globalAlpha = 0.45; blitSprite(tintOf(spr, '#ff3030'), e.x + m.ox, feet + m.oy, m.sx, m.sy, m.rot); ctx.globalAlpha = 1; }
          const bx = Math.round(e.x), by = Math.round(yy - 9 - Math.abs(Math.sin(time * 10)) * 2);
          ctx.fillStyle = '#1b1424'; ctx.fillRect(bx - 2, by - 1, 5, 9);
          ctx.fillStyle = '#ffd040'; ctx.fillRect(bx - 1, by, 3, 5); ctx.fillRect(bx - 1, by + 6, 3, 1);
        }
        if (!e.d.boss && e.hp < e.maxHp) { ctx.fillStyle = '#1b1424'; ctx.fillRect(e.x - 8, yy - 4, 16, 3); ctx.fillStyle = '#e84a5a'; ctx.fillRect(e.x - 7, yy - 3, Math.round(14 * e.hp / e.maxHp), 1); }
        break;
      }
      case 'actor': {
        shadow(o.x, o.y, 10);
        const fr = frameOf(o);
        ctx.drawImage(fr, Math.round(o.x - 8), Math.round(o.y - 24));
        if (o.carry && !o.thief) { const ic = G.gfx.icon(...G.D.items[o.carry.id].icon); ctx.drawImage(ic, 0, 0, 18, 18, Math.round(o.x + 3), Math.round(o.y - 16), 9, 9); }
        if (o.thief && o.carry) { const ic = G.gfx.icon(...G.D.items[G.inv.parse(o.carry.key).id].icon); ctx.drawImage(ic, Math.round(o.x - 9), Math.round(o.y - 38)); }
        break;
      }
      case 'drop': {
        shadow(o.x, o.y, 6);
        const ic = G.gfx.icon(...G.D.items[o.item].icon);
        const bob = o.z > 0 ? o.z : Math.sin(time * 4 + o.x) * 1;
        ctx.drawImage(ic, 0, 0, 18, 18, Math.round(o.x - 5), Math.round(o.y - 11 - bob), 11, 11);
        break;
      }
      case 'player': drawPlayer(o); break;
      case 'moka': {
        const k = o;
        const f = Math.floor(k.t * 0.7) % 5 === 0 ? 1 : 0;
        if (!cache.cat) cache.cat = [G.gfx.cat(0), G.gfx.cat(1)];
        ctx.drawImage(cache.cat[f], Math.round(k.x - 7), Math.round(k.y - 14));
        break;
      }
    }
  }
  function drawPedestalItem(o) {
    const d = G.state.displays[o.idx];
    if (!d) return;
    const { id, q } = G.inv.parse(d.key);
    const ic = G.gfx.icon(...G.D.items[id].icon);
    const bob = Math.round(Math.sin(time * 2 + o.idx) * 1);
    ctx.drawImage(ic, Math.round(o.x - 9), Math.round(o.y - 27 + bob));
    if (q > 1) { ctx.fillStyle = q === 3 ? '#ffd040' : '#c0e0ff'; ctx.fillRect(o.x + 5, o.y - 26 + bob, 2, 2); }
    const p = G.world.player;
    if (p && U.dist(p.x, p.y, o.x, o.y) < 44) G.gfx.drawNum(ctx, d.price + 'G', o.x, o.y + 3, '#ffe060');
  }
  const DV = { down: [0, 1], up: [0, -1], left: [-1, 0], right: [1, 0] };
  const easeOut = (x) => 1 - Math.pow(1 - x, 3);
  // swing progress: most of the arc happens before the blow lands (snappy),
  // the rest settles; 0 → 1
  function swingProg(p) {
    const dur = p.atkDur || 0.3, k = Math.min(1, 1 - p.t / dur);
    const h = Math.min(0.6, (p.tool === 'sword' ? 0.06 : 0.1) / dur);
    return k < h ? 0.78 * Math.pow(k / h, 1.6) : 0.78 + 0.22 * easeOut(Math.min(1, (k - h) / Math.max(0.05, 0.55 - h)));
  }
  function drawPlayer(p) {
    const S = G.state;
    if (!cache.pf) cache.pf = G.gfx.charFrames(G.D.playerSpec);
    let f = 0, ox = 0, oy = 0, rot = 0, sx = 1, sy = 1;
    if (p.state === 'idle' && p.moving) f = Math.floor(p.anim) % 4 === 0 ? 1 : Math.floor(p.anim) % 4 === 2 ? 2 : 0;
    // roll: a real tumble (sideways) or a tucked squash (up/down), with afterimages
    if (p.state === 'roll') {
      const k = Math.min(1, 1 - p.t / 0.24), arc = Math.sin(k * Math.PI);
      oy = -Math.round(arc * 4);
      if (p.dir === 'left' || p.dir === 'right') { rot = (p.dir === 'right' ? 1 : -1) * k * Math.PI * 2; sy = 1 - arc * 0.18; }
      else { sy = 1 - arc * 0.32; sx = 1 + arc * 0.14; f = [1, 0, 2, 0][Math.floor(k * 8) % 4]; }
      p.trail = p.trail || [];
      if (!p.trailT || time - p.trailT > 0.03) { p.trailT = time; p.trail.push({ x: p.x, y: p.y + oy, rot, sx, sy, f, t: time }); }
    } else if (p.landT > 0) { const k = p.landT / 0.12; sy = 1 - 0.12 * k; sx = 1 + 0.1 * k; }
    else if (p.state === 'idle' && !p.moving) { const b = Math.sin(time * 2.4) * 0.025; sy += b; sx -= b * 0.5; } // breathing
    else if (p.state === 'idle' && p.moving && f !== 0) oy -= 1; // a little bounce in the step
    if (p.flash > 0 && p.state !== 'roll') { const k = p.flash / 0.3; sx += 0.12 * k; sy -= 0.1 * k; rot += (p.kbx < 0 ? -1 : 1) * 0.15 * k; } // flinch
    // attack: lean back, snap forward on the blow, settle
    const swing = p.state === 'attack' && p.tool !== 'hand';
    if (p.state === 'attack') {
      const dur = p.atkDur || 0.3, k = Math.min(1, 1 - p.t / dur), h = Math.min(0.6, (p.tool === 'sword' ? 0.06 : 0.1) / dur);
      const big = p.combo === 2 ? 1.6 : 1;
      const l = k < h ? -1.5 * (k / h) : 2.6 * big * Math.pow(1 - Math.min(1, (k - h) / (1 - h)), 2);
      ox = DV[p.dir][0] * l; oy += DV[p.dir][1] * l;
      if (k >= h) f = 1;
      if (k < h) { sy = 1 + 0.05; sx = 0.96; } else if (k < h + 0.15) { sx = 1.06; sy = 0.95; }
    }
    // afterimages
    if (p.trail && p.trail.length) {
      p.trail = p.trail.filter((g) => time - g.t < 0.16);
      for (const g of p.trail) {
        ctx.globalAlpha = 0.35 * (1 - (time - g.t) / 0.16);
        blitBody(tintOf(cache.pf[p.dir][g.f], '#b8a8ff'), g.x, g.y, g.rot, g.sx, g.sy);
      }
      ctx.globalAlpha = 1;
    }
    shadow(p.x, p.y, p.state === 'roll' ? 8 : 10);
    const spr = cache.pf[p.dir][f];
    if (p.inv > 0 && p.state !== 'roll' && Math.floor(time * 20) % 2) ctx.globalAlpha = 0.4;
    if (swing && p.dir === 'up') drawTool(p, ox, oy);
    blitBody(spr, p.x + ox, p.y + oy, rot, sx, sy);
    if (p.flash > 0) { ctx.globalAlpha = 0.7; blitBody(tintOf(spr, '#ff6060'), p.x + ox, p.y + oy, rot, sx, sy); }
    ctx.globalAlpha = 1;
    if (swing && p.dir !== 'up') drawTool(p, ox, oy);
    // held light in darkness
    if (p.state !== 'roll' && (G.world.map.dark || (G.time.isNightSide() && !G.world.map.indoor))) {
      const lx = p.dir === 'left' ? p.x - 7 : p.x + 6, ly = p.y - 11;
      ctx.fillStyle = '#3a3440'; ctx.fillRect(lx - 1, ly - 1, 3, 4); ctx.fillStyle = G.world.map.type === 'ruins' && G.inv.count('purify_torch') ? '#e0a0ff' : '#ffe080'; ctx.fillRect(lx, ly, 1, 2);
    }
  }
  // the body sprite, feet at (x, y), rotated/squashed around its middle
  // a sprite standing on (x, feetY), scaled from its feet and tilted around its middle
  function blitSprite(spr, x, feetY, sx = 1, sy = 1, rot = 0) {
    if (sx === 1 && sy === 1 && !rot) { ctx.drawImage(spr, Math.round(x - spr.width / 2), Math.round(feetY - spr.height + 1)); return; }
    ctx.save();
    ctx.translate(Math.round(x), Math.round(feetY + 1));
    if (rot) { ctx.translate(0, -spr.height / 2); ctx.rotate(rot); ctx.translate(0, spr.height / 2); }
    ctx.scale(sx, sy);
    ctx.drawImage(spr, -spr.width / 2, -spr.height);
    ctx.restore();
  }
  function enemyPose(e) {
    let sx = 1, sy = 1, ox = 0, oy = 0, rot = 0;
    const st = e.state, boss = e.d.boss;
    if (!e.d.fly && (st === 'idle' || st === 'rest' || st === 'chase')) { const b = Math.sin(e.anim * (st === 'chase' ? 9 : 3)) * (st === 'chase' ? 0.05 : 0.03); sy += b; sx -= b * 0.6; }
    if (e.telling || st === 'wind' || st === 'croak') { const k = 0.1 + 0.04 * Math.sin(time * 30); sy -= k; sx += k * 0.8; } // crouch, coiled
    if ((e.z || 0) > 0.5) { sy += 0.12; sx -= 0.08; }            // stretched in the air
    if (e.landT > 0) { const k = e.landT / 0.14 * 0.22; sy -= k; sx += k; }
    if (st === 'dash' || st === 'lunge') { sx += 0.1; sy -= 0.06; rot = (e.dir === 'left' ? -1 : 1) * 0.12; }
    if (e.hitT > 0) { const k = e.hitT / 0.18; sx += 0.16 * k; sy -= 0.14 * k; rot += (e.kbx < 0 ? -1 : 1) * 0.18 * k; ox = Math.sign(e.kbx || 0) * k; }
    if (boss) { sx = 1 + (sx - 1) * 0.5; sy = 1 + (sy - 1) * 0.5; rot *= 0.5; }
    return { sx, sy, ox, oy, rot };
  }
  function drawCorpses() {
    const Wd = G.world; if (!Wd.corpses || !Wd.corpses.length) return;
    for (const c of Wd.corpses) {
      const fr = G.gfx.enemyFrames(c.sprite, c.pal), spr = (fr[c.dir] || fr.right)[0];
      const k = 1 - c.t / 0.32; // 0 → 1
      ctx.globalAlpha = Math.max(0, 1 - k * k);
      blitSprite(k < 0.25 ? tintOf(spr, '#ffffff') : spr, c.x, c.y, 1 + k * 0.5, Math.max(0.1, 1 - k * 0.9), 0);
    }
    ctx.globalAlpha = 1;
  }
  const tintCache = new Map();
  function tintOf(spr, col) { const key = spr; let m = tintCache.get(key); if (!m) { m = {}; tintCache.set(key, m); } return m[col] || (m[col] = G.gfx.tinted(spr, col)); }
  function blitBody(spr, x, y, rot, sx, sy) {
    if (!rot && sx === 1 && sy === 1) { ctx.drawImage(spr, Math.round(x - 8), Math.round(y - 24)); return; }
    ctx.save();
    ctx.translate(Math.round(x), Math.round(y));
    if (rot) { ctx.translate(0, -11); ctx.rotate(rot); ctx.translate(0, 11); }
    ctx.scale(sx, sy);
    ctx.drawImage(spr, -8, -24);
    ctx.restore();
  }
  function drawTool(p, ox = 0, oy = 0) {
    const S = G.state;
    const prog = swingProg(p);
    const k = Math.min(1, 1 - p.t / (p.atkDur || 0.3));
    const base = { down: Math.PI / 2, up: -Math.PI / 2, left: Math.PI, right: 0 }[p.dir];
    const isSword = p.tool === 'sword';
    // swords sweep side to side (alternating on combos, wide on the finisher);
    // axes and picks come down in an overhead chop
    const sgn = (p.dir === 'left' ? -1 : 1) * (isSword && p.combo % 2 ? -1 : 1);
    const span = isSword ? (p.combo === 2 ? 3.2 : 2.6) : 2.2;
    const a0 = base - (span / 2) * sgn, a = a0 + prog * span * sgn;
    const tpl = p.tool === 'axe' ? ['axe', { m: ['#a8b0bc', '#a8b0bc', '#d8e0ec', '#f0c840'][S.tools.axe] }] : p.tool === 'pick' ? ['pick', { m: ['#a8b0bc', '#a8b0bc', '#d8e0ec', '#7ae8ff'][S.tools.pick] }] : S.tools.sword === 3 ? ['blade', { m: '#ffd0a0', a: '#f8a040', d: '#c070ff' }] : ['sword', { m: ['#c8d0dc', '#c8d0dc', '#e8f0ff'][S.tools.sword] || '#c8d0dc', c: '#ffffff' }];
    const ic = G.gfx.icon(tpl[0], tpl[1]);
    const cx = p.x + ox, cy = p.y - 10 + oy;
    const r = isSword ? 9 + (p.combo === 2 ? 2 : 0) : 8;
    // smear: a crescent of light behind the blade while it is moving fast
    if (k < 0.5) {
      const fade = 1 - k / 0.5, R = isSword ? (p.combo === 2 ? 19 : 16) : 13;
      const col = isSword ? (S.tools.sword === 3 ? [255, 200, 140] : p.combo === 2 ? [255, 236, 170] : [255, 255, 255]) : [230, 220, 200];
      const tail = Math.min(prog, isSword ? 0.75 : 0.45);
      for (let s = 0; s <= 22; s++) {
        const u = prog - (s / 22) * tail; if (u < 0) break;
        const aa = a0 + u * span * sgn, w = 1 - s / 22;
        ctx.fillStyle = `rgba(${col[0]},${col[1]},${col[2]},${(0.95 * w * fade).toFixed(3)})`;
        for (let rr = R - (isSword ? 6 : 3) * w; rr <= R; rr += 1) ctx.fillRect(Math.round(cx + Math.cos(aa) * rr), Math.round(cy + Math.sin(aa) * rr), 2, 2);
      }
    }
    const hx = cx + Math.cos(a) * r, hy = cy + Math.sin(a) * r;
    ctx.save();
    if (k > 0.75) ctx.globalAlpha = Math.max(0, 1 - (k - 0.75) / 0.25);
    ctx.translate(Math.round(hx), Math.round(hy));
    ctx.rotate(a + Math.PI / 4);
    ctx.drawImage(ic, -9, -9);
    ctx.restore();
  }
  // where the coming attack will land: a lane for dashes/leaps, a ring for slams
  function drawTellGround(e) {
    const pulse = 0.18 + 0.12 * Math.abs(Math.sin(time * 12));
    ctx.save(); ctx.globalAlpha = pulse; ctx.fillStyle = '#ff3030';
    const ai = e.d.ai;
    const lane = (len, wdt) => {
      const a = Math.atan2(e.cy || 0, e.cx || 1);
      ctx.translate(Math.round(e.x), Math.round(e.y - 3)); ctx.rotate(a); ctx.fillRect(0, -wdt / 2, len, wdt);
    };
    const ring = (r) => { const ry = Math.round(r * 0.6); for (let py = -ry; py <= ry; py++) { const w = Math.round(r * Math.sqrt(1 - (py / ry) * (py / ry))); ctx.fillRect(Math.round(e.x - w), Math.round(e.y + py), w * 2, 1); } };
    if (e.state === 'wind' && (ai === 'charge')) lane(135 * 0.55, e.d.w);
    else if (e.state === 'wind' && ai === 'knight') lane((e.hp < e.maxHp * 0.5 ? 230 : 190) * 0.45, 16);
    else if (e.state === 'wind' && ai === 'leap') lane(150 * 0.42, 10);
    else if (e.state === 'wind' && ai === 'toad') { const sp = e.hp < e.maxHp * 0.5 ? 130 : 105; const lx = e.x + (e.cx || 0) * sp * 0.6, ly = e.y + (e.cy || 0) * sp * 0.6; ctx.translate(lx - e.x, ly - e.y); ring(36); }
    else if (e.state === 'wind' && ai === 'slam') ring(30);
    else if (e.state === 'wind' && ai === 'guard') lane(150 * 0.22 + 10, 12);
    else if (e.state === 'wind' && ai === 'spit') { const a0 = Math.atan2(e.cy || 0, e.cx || 1); ctx.translate(Math.round(e.x), Math.round(e.y - 6)); for (const off of [-0.28, 0, 0.28]) { ctx.save(); ctx.rotate(a0 + off); ctx.fillRect(4, -1, 56, 2); ctx.restore(); } }
    ctx.restore();
  }
  function drawBubble(o) {
    if (!o || !o.bubble) return;
    const b = G.gfx.bubble(o.bubble);
    let y = o.y - 40;
    if (o === G.world.moka) y = o.y - 28;
    ctx.drawImage(b, Math.round(o.x - 7), Math.round(y + Math.sin(time * 4) * 1));
    if (o.wish && o.state === 'queue') { const ic = G.gfx.icon(...G.D.items[o.wish].icon); ctx.drawImage(ic, Math.round(o.x - 9), Math.round(y - 16)); }
  }
  function drawFocus(f) {
    let x, y;
    if (f.interact === 'moka') { x = G.world.moka.x; y = G.world.moka.y - 22; }
    else if (f.interact === 'counter') { x = G.world.player.x; y = f.y - 34; }
    else if (f.interact === 'pitch') { x = f.c.x; y = f.c.y - 36; }
    else { x = f.x; y = f.y - (f.kind === 'node' ? 22 : f.flat ? 18 : (f.h || 16) + 2); }
    const b = Math.round(Math.sin(time * 6) * 1.5);
    ctx.fillStyle = '#1b1424'; ctx.fillRect(x - 3, y - 4 + b, 7, 4); ctx.fillRect(x - 2, y + b, 5, 1); ctx.fillRect(x - 1, y + 1 + b, 3, 1);
    ctx.fillStyle = '#ffe060'; ctx.fillRect(x - 2, y - 3 + b, 5, 2); ctx.fillRect(x - 1, y - 1 + b, 3, 1); ctx.fillRect(x, y + b, 1, 1);
  }

  // ---- lighting ----
  function ambient(m) {
    // returns [darkness alpha, color rgb, tint]
    if (m.dark) return [m.dark, '8,4,18', null];
    const t = G.state.time % 1440;
    let a = 0, col = '12,14,48', tint = null;
    if (t < 5 * 60 || t >= 20 * 60) a = 0.62;
    else if (t < 7 * 60) { const k = (t - 5 * 60) / 120; a = 0.62 * (1 - k); tint = `rgba(255,140,90,${0.18 * (1 - Math.abs(k - 0.6))})`; }
    else if (t < 17 * 60) a = 0;
    else if (t < 20 * 60) { const k = (t - 17 * 60) / 180; a = 0.62 * k * k; tint = `rgba(255,120,60,${0.2 * Math.sin(Math.min(1, k * 1.3) * Math.PI)})`; col = '30,14,60'; }
    if (m.indoor && m.type === 'shop') { a *= 0.45; }
    if (G.state.weather === 'rain' && !m.indoor) a = Math.max(a, 0.18);
    return [a, col, tint];
  }
  function drawLighting(m, cx, cy) {
    const [a, col, tint] = ambient(m);
    if (tint) { ctx.fillStyle = tint; ctx.fillRect(0, 0, W, H); }
    if (a <= 0.01) return;
    lctx.globalCompositeOperation = 'source-over';
    lctx.clearRect(0, 0, W, H);
    lctx.fillStyle = `rgba(${col},${a})`;
    lctx.fillRect(0, 0, W, H);
    lctx.globalCompositeOperation = 'destination-out';
    const lights = [];
    const p = G.world.player;
    if (p) {
      let r = m.type === 'ruins' ? (G.inv.count('purify_torch') ? 86 : 54) : m.type === 'mine' ? 74 : 62;
      lights.push({ x: p.x, y: p.y - 10, r, flick: 1 });
    }
    for (const L of m.lights) { if (L.node && !L.node.alive) continue; lights.push(L); }
    if (m.type === 'crossroads' && G.time.isNightSide()) for (const [wx, wy, ww, wh] of m.shopWindows) lights.push({ x: wx + ww / 2, y: wy + wh / 2, r: 18 + ww * 0.6, col: '#ffc070', flick: 1 });
    for (const o of m.objects) if (o.kind === 'node' && o.alive && o.type === 'moonflower' && G.maps.isNight()) lights.push({ x: o.x, y: o.y - 8, r: 16, col: '#a8c0ff' });
    for (const e of G.world.enemies) { if (e.type.startsWith('shade') || e.type === 'rift_heart') lights.push({ x: e.x, y: e.y - 10, r: e.d.boss ? 60 : 18, col: '#c040e0' }); else if (e.d.glow) lights.push({ x: e.x, y: e.y - 16, r: 22, col: e.d.glow, flick: 1 }); }
    for (const b of G.world.projectiles) lights.push({ x: b.x, y: b.y, r: 12, col: b.col });
    for (const L of lights) {
      const fl = L.flick ? Math.sin(time * 9 + L.x) * 1.5 + Math.sin(time * 23 + L.y) * 1 : 0;
      const r = L.r + fl;
      const x = L.x - cx, y = L.y - cy;
      if (x + r < 0 || x - r > W || y + r < 0 || y - r > H) continue;
      const g = lctx.createRadialGradient(x, y, 0, x, y, r);
      g.addColorStop(0, 'rgba(0,0,0,1)'); g.addColorStop(0.55, 'rgba(0,0,0,0.75)'); g.addColorStop(1, 'rgba(0,0,0,0)');
      lctx.fillStyle = g;
      lctx.fillRect(x - r, y - r, r * 2, r * 2);
    }
    ctx.drawImage(lightCv, 0, 0);
    // coloured glows
    ctx.globalCompositeOperation = 'lighter';
    for (const L of lights) {
      if (!L.col) continue;
      const x = L.x - cx, y = L.y - cy, r = L.r * 0.7;
      if (x + r < 0 || x - r > W || y + r < 0 || y - r > H) continue;
      const [R, Gc, B] = U.hexToRgb(L.col);
      const g = ctx.createRadialGradient(x, y, 0, x, y, r);
      g.addColorStop(0, `rgba(${R},${Gc},${B},${0.22 * a + 0.05})`); g.addColorStop(1, `rgba(${R},${Gc},${B},0)`);
      ctx.fillStyle = g; ctx.fillRect(x - r, y - r, r * 2, r * 2);
    }
    ctx.globalCompositeOperation = 'source-over';
  }
  const rain = [];
  function drawWeather(m) {
    if (G.state.weather !== 'rain' || m.indoor) return;
    while (rain.length < 90) rain.push({ x: Math.random() * W, y: Math.random() * H, s: 140 + Math.random() * 60 });
    ctx.fillStyle = 'rgba(170,200,240,0.55)';
    for (const r of rain) { r.y += r.s / 60; r.x -= r.s / 240; if (r.y > H) { r.y = -4; r.x = Math.random() * W; } ctx.fillRect(Math.round(r.x), Math.round(r.y), 1, 4); }
  }

  // ------------------------------------------------------------
  //  loop
  // ------------------------------------------------------------
  let last = performance.now();
  function loop(now) {
    const dt = Math.max(0, Math.min(0.05, (now - last) / 1000)); // never negative (clock jumps)
    last = now;
    try { update(dt); render(); } catch (e) { console.error(e); }
    G.input.endFrame();
    requestAnimationFrame(loop);
  }

  return { boot, resize, toTitle, newGame, continueGame, changeMap, enterDungeon, revealLadder, updateMusic, advanceTime, sleep, playerFaint, shake, hitStop, rebuildShop, get mode() { return mode; }, get focus() { return focus; }, get cam() { return { x: Math.round(camX), y: Math.round(camY) }; } };
})();
