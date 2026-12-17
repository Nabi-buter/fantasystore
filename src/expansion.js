// ============================================================
//  EXPANSION — fishing, wandering peddler, calendar events,
//  meteor showers, marsh story beats, rift echo rewards
// ============================================================
'use strict';
G.ext = (function () {
  const U = G.U;
  const S = () => G.state;
  const esc = U.esc;

  // ------------------------------------------------------------
  //  FISHING
  // ------------------------------------------------------------
  const WET = { water: 1, mwater: 1 };
  function waterAt(x, y) { return !!WET[G.maps.T(G.world.map, Math.floor(x / 16), Math.floor(y / 16))]; }
  function fishFocus(fx, fy) {
    const m = G.world.map, p = G.world.player;
    if (!m || m.indoor || !p || !(S().tools.rod > 0)) return null;
    const v = { down: [0, 1], up: [0, -1], left: [-1, 0], right: [1, 0] }[p.dir];
    for (const k of [10, 18, 26]) if (waterAt(p.x + v[0] * k, p.y - 4 + v[1] * k)) return { interact: 'fish', label: '낚시하기' };
    return null;
  }
  function pickFish() {
    const m = G.world.map, st = S();
    const tbl = G.D.fishTables[m.type] || G.D.fishTables.crossroads;
    const night = G.time.isNightSide();
    let list = (night ? tbl.night : tbl.day).map((x) => x.slice());
    const bait = G.inv.count('bait') > 0;
    if (bait) G.inv.take('bait', 1);
    const rareBoost = (bait ? 2.2 : 1) * (1 + 0.4 * ((st.tools.rod || 1) - 1)) * (st.event === 'bloodmoon' && night ? 1.3 : 1);
    for (const e of list) if (G.D.items[e[0]].value >= 30) e[1] *= rareBoost;
    if (bait) list = list.filter((e) => e[0] !== 'oldboot');
    const tot = list.reduce((a, e) => a + e[1], 0);
    let roll = Math.random() * tot;
    for (const e of list) { roll -= e[1]; if (roll <= 0) return { id: e[0], diff: e[2], bait }; }
    return { id: list[0][0], diff: list[0][2], bait };
  }

  let fishing = false;
  async function fish() {
    const st = S();
    if (fishing) return;
    if (st.stam < 3) { G.ui.toast('기력이 부족하다… 낚싯대를 들 힘도 없다.', 'warn'); G.audio.sfx('fail'); return; }
    fishing = true;
    st.stam -= 3;
    G.game.advanceTime(8);
    const p = G.world.player;
    p.state = 'attack'; p.t = p.atkDur = 0.3; p.atkHit = true; p.tool = 'hand';
    G.audio.sfx('swing');
    const f = pickFish();
    const caught = await fishGame(f);
    fishing = false;
    if (!caught) return;
    const q = caught.q;
    G.inv.add(f.id, 1, q, true);
    st.stats.fished = (st.stats.fished || 0) + 1;
    st.fishLog = st.fishLog || {};
    const first = !st.fishLog[f.id];
    st.fishLog[f.id] = (st.fishLog[f.id] || 0) + 1;
    const it = G.D.items[f.id];
    if (f.id === 'oldboot') G.ui.toast('...낡은 장화를 낚았다. 오늘 운세는 그럭저럭.', 'info');
    else if (first) G.ui.banner('새로운 물고기!', `${it.name} — 낚시 도감에 기록되었다 (${Object.keys(st.fishLog).filter((k) => k !== 'oldboot').length}/7)`);
    if (f.id === 'goldcarp') { G.audio.sfx('perfect'); G.game.shake(2, 0.3); }
    G.bus.emit('fished', f.id);
  }

  // hold-to-reel minigame: keep the fish inside the green zone
  function fishGame(f) {
    return new Promise((resolve) => {
      const st = S();
      const rod = st.tools.rod || 1;
      const zoneW = 0.2 + 0.055 * (rod - 1);
      const panel = G.ui.openPanel('fish', '낚시', `<div class="fishg"><div class="fg-msg">찌를 던졌다… 물고기가 물 때까지 기다리자.</div>
        <div class="fg-track"><i class="fg-zone"></i><b class="fg-fish">◆</b></div>
        <div class="fg-prog"><i></i></div><p class="small">Space / E / 클릭을 <b>누르고 있으면</b> 초록 구간이 오른쪽으로, 떼면 왼쪽으로 움직인다. 물고기를 구간 안에 붙잡아 두자!${f.bait ? ' <span class="good">(반짝 미끼 사용)</span>' : ''}</p></div>`, { onClose: () => end(false) });
      const msg = panel.querySelector('.fg-msg'), zoneEl = panel.querySelector('.fg-zone'), fishEl = panel.querySelector('.fg-fish'), prog = panel.querySelector('.fg-prog i'), track = panel.querySelector('.fg-track');
      zoneEl.style.width = zoneW * 100 + '%';
      let phase = 'wait', waitT = 0.8 + Math.random() * 1.8, hold = false, raf, last = performance.now(), done = false;
      let z = 0.5 - zoneW / 2, zv = 0, fx = 0.5, ftarget = 0.5, ft = 0, progress = 0.3, outside = 0, total = 0;
      const speed = 0.25 + f.diff * 0.9, jitter = f.diff;
      const down = (e) => { if (['Space', 'KeyE', 'KeyJ', 'Enter', 'KeyZ'].includes(e.code)) { hold = true; e.preventDefault(); e.stopPropagation(); } };
      const up = (e) => { if (['Space', 'KeyE', 'KeyJ', 'Enter', 'KeyZ'].includes(e.code)) { hold = false; e.preventDefault(); } };
      const pd = (e) => { if (e.target.closest('.x')) return; hold = true; };
      const pu = () => { hold = false; };
      window.addEventListener('keydown', down, true); window.addEventListener('keyup', up, true);
      panel.addEventListener('pointerdown', pd); window.addEventListener('pointerup', pu);
      function end(ok, q) {
        if (done) return; done = true;
        cancelAnimationFrame(raf);
        window.removeEventListener('keydown', down, true); window.removeEventListener('keyup', up, true);
        panel.removeEventListener('pointerdown', pd); window.removeEventListener('pointerup', pu);
        if (G.ui.panelCount && panel.isConnected) { panel.onClose = null; G.ui.closePanel(panel); }
        resolve(ok ? { q } : null);
      }
      const loop = (now) => {
        const dt = Math.min(0.05, (now - last) / 1000); last = now;
        if (phase === 'wait') {
          waitT -= dt;
          if (waitT <= 0) { phase = 'reel'; msg.innerHTML = '<b class="bite">!! 입질이다 !!</b>'; G.audio.sfx('splash'); track.classList.add('on'); }
        } else {
          total += dt;
          // fish movement: picks new targets, erratic with difficulty
          ft -= dt;
          if (ft <= 0) { ftarget = U.clamp(fx + (Math.random() - 0.5) * (0.4 + jitter * 0.9), 0.03, 0.97); ft = 0.5 + Math.random() * (1.4 - jitter); }
          fx += (ftarget - fx) * Math.min(1, dt * speed * 4);
          // zone physics
          zv += (hold ? 1.9 : -1.6) * dt;
          zv *= 0.985;
          z += zv * dt;
          if (z < 0) { z = 0; zv = Math.max(0, zv) * -0.3; }
          if (z > 1 - zoneW) { z = 1 - zoneW; zv = Math.min(0, zv) * -0.3; }
          const inside = fx >= z && fx <= z + zoneW;
          progress += (inside ? 0.34 : -(0.22 - 0.03 * (rod - 1))) * dt;
          if (!inside) outside += dt;
          zoneEl.classList.toggle('in', inside);
          if (progress >= 1) {
            const q = f.id === 'oldboot' ? 1 : outside < 0.05 ? 3 : outside < 0.8 ? 2 : 1;
            msg.innerHTML = `<b class="good">낚았다! ${esc(G.D.items[f.id].name)}${q > 1 ? ' ' + '★'.repeat(q) : ''}</b>`;
            G.audio.sfx(q === 3 ? 'perfect' : 'good');
            phase = 'done';
            setTimeout(() => end(true, q), 650);
            prog.style.width = '100%';
            return;
          }
          if (progress <= 0 || total > 18) {
            msg.innerHTML = '<b class="bad">놓쳤다… 물고기가 도망쳤다.</b>';
            G.audio.sfx('fail');
            phase = 'done';
            setTimeout(() => end(false), 750);
            return;
          }
          zoneEl.style.left = z * 100 + '%';
          fishEl.style.left = fx * 100 + '%';
          prog.style.width = U.clamp(progress, 0, 1) * 100 + '%';
        }
        raf = requestAnimationFrame(loop);
      };
      raf = requestAnimationFrame(loop);
    });
  }

  // ------------------------------------------------------------
  //  WANDERING PEDDLER (토토)
  // ------------------------------------------------------------
  const totoPresent = () => S().event === 'market' && G.time.abs() >= 8 * 60 && G.time.abs() < 24 * 60;
  function refreshCrossroads() {
    const m = G.world.map;
    if (!m || m.type !== 'crossroads') return;
    const stall = m.objects.find((o) => o.name === 'stall');
    const here = totoPresent();
    if (stall) { stall.spr = G.gfx.prop(here ? 'stallGoods' : 'stall'); stall.interact = here ? null : 'stall'; }
    let toto = m.objects.find((o) => o.interact === 'toto');
    if (here && !toto) {
      const fr = G.gfx.charFrames(G.D.npcs.toto.spec).down[0];
      toto = { kind: 'prop', name: 'toto', x: 490, y: 184, solid: true, box: { x: 485, y: 179, w: 10, h: 5 }, spr: fr, w: fr.width, h: fr.height, interact: 'toto', label: '떠돌이 행상인 토토' };
      m.objects.push(toto);
      m.lights.push({ x: 470, y: 160, r: 50, col: '#ffc070', flick: 1, toto: true }); m._block = null;
    } else if (!here && toto) {
      m.objects.splice(m.objects.indexOf(toto), 1);
      m.lights = m.lights.filter((l) => !l.toto);
    }
    // meteor stars expire after the night
    if (S().event !== 'meteor') {
      const before = m.objects.length;
      m.objects = m.objects.filter((o) => !(o.kind === 'node' && o.type === 'star'));
      if (m.objects.length !== before) { m.lights = m.lights.filter((l) => !l.star); m._block = null; }
    }
  }
  function talkToto() {
    G.ui.npcDialog('toto', () => {});
  }
  function peddlerState() {
    const st = S();
    if (!st.peddler || st.peddler.day !== st.day) {
      const r = U.rng(st.day * 131 + 7);
      const sellables = Object.keys(G.D.items).filter((id) => { const it = G.D.items[id]; return it.value >= 25 && it.cat !== 'quest' && it.cat !== 'mat'; });
      const wants = [];
      for (let i = 0; i < 2 && sellables.length; i++) wants.push(sellables.splice(r.int(0, sellables.length - 1), 1)[0]);
      st.peddler = { day: st.day, bought: {}, wants, sold: {} };
    }
    return st.peddler;
  }
  function openTrade() {
    return new Promise((resolve) => {
      const st = S();
      const ps = peddlerState();
      const rank = G.rep.rank();
      let tab = 'buy';
      const p = G.ui.openPanel('trade', '토토의 떠돌이 상점', '', { cls: 'wide', onClose: resolve });
      const render = () => {
        const tabs = `<div class="tabs"><button class="${tab === 'buy' ? 'on' : ''}" data-tab="buy">사기</button><button class="${tab === 'sell' ? 'on' : ''}" data-tab="sell">팔기 (오늘의 매입품)</button></div>`;
        let body = '';
        if (tab === 'buy') {
          const scrolls = G.D.peddler.scrolls.filter((x) => !st.flags[x.flag] && (!x.req || st.flags[x.req]));
          const srows = scrolls.map((x) => {
            const rc = G.D.recipes.find((r) => r.unlock === x.flag);
            const locked = rank < x.minRank;
            const xp = G.hearts.peddlerPrice(x.price); const ok = !locked && st.gold >= xp;
            return `<div class="up"><div><b>📜 제작법: ${esc(rc.name || G.D.items[rc.out].name)}</b><p>${esc(rc.desc || G.D.items[rc.out].desc)}</p><div class="needs-s">${Object.entries(rc.need).map(([k, n]) => `<span class="need-s">${G.ui.icon(k)}×${n}</span>`).join('')}</div></div>
              <button class="btn ${ok ? 'primary' : ''}" data-scroll="${x.flag}" ${ok ? '' : 'disabled'}>${locked ? `「${G.D.ranks[x.minRank].name}」부터` : xp + 'G'}</button></div>`;
          }).join('');
          const goods = G.D.peddler.goods.filter((g) => (!g.req || st.flags[g.req]) && (!g.minRank || rank >= g.minRank));
          const grows = goods.map((g) => {
            const left = 3 - (ps.bought[g.id] || 0);
            const gp = G.hearts.peddlerPrice(g.price); const ok = left > 0 && st.gold >= gp;
            return `<div class="up"><div><b>${G.ui.icon(g.id)} ${esc(G.D.items[g.id].name)} ×${g.n}</b><p>${esc(G.D.items[g.id].desc)}</p><p class="small">오늘 남은 수량: ${left}</p></div>
              <button class="btn ${ok ? 'primary' : ''}" data-good="${g.id}" ${ok ? '' : 'disabled'}>${left > 0 ? gp + 'G' : '품절'}</button></div>`;
          }).join('');
          body = `<p class="small">소지금 <b class="gold">${st.gold.toLocaleString()} G</b> · 제작법은 한 번 사면 영원히 쓸 수 있다.</p><div class="ups">${srows || '<div class="empty">지금 살 수 있는 제작법이 없다. 새 지역을 열거나 등급을 올리면 늘어난다.</div>'}${grows}</div>`;
        } else {
          const rows = ps.wants.map((id) => {
            const it = G.D.items[id];
            const price = Math.round(it.value * 1.6);
            const have = G.inv.list((x) => x === it);
            const sold = ps.sold[id] || 0;
            return `<div class="up"><div><b>${G.ui.icon(id)} ${esc(it.name)}</b><p>토토: "이거 다른 동네에 가져가면 잘 팔리거든! 넉넉히 쳐줄게."</p><p class="small">매입가 ${price}G (★ 등급만큼 더) · 오늘 ${sold}/3개 매입</p></div>
              <button class="btn ${have.length && sold < 3 ? 'primary' : ''}" data-sell="${id}" ${have.length && sold < 3 ? '' : 'disabled'}>${have.length ? '팔기' : '없음'}</button></div>`;
          }).join('');
          body = `<p class="small">토토는 매일 다른 물건을 비싸게 사 간다. 가게 손님보다 후하게 쳐준다!</p><div class="ups">${rows}</div>`;
        }
        p.querySelector('.p-body').innerHTML = tabs + body;
        p.querySelectorAll('[data-tab]').forEach((b) => (b.onclick = () => { tab = b.dataset.tab; G.audio.sfx('ui'); render(); }));
        p.querySelectorAll('[data-scroll]').forEach((b) => (b.onclick = () => {
          const x = G.D.peddler.scrolls.find((y) => y.flag === b.dataset.scroll);
          if (!x || st.flags[x.flag] || st.gold < G.hearts.peddlerPrice(x.price)) return;
          st.gold -= G.hearts.peddlerPrice(x.price); st.flags[x.flag] = true;
          const rc = G.D.recipes.find((r) => r.unlock === x.flag);
          G.audio.sfx('levelup'); G.ui.toast(`새 제작법: ${rc.name || G.D.items[rc.out].name}`, 'good');
          G.story.addAff('toto', 1);
          render();
        }));
        p.querySelectorAll('[data-good]').forEach((b) => (b.onclick = () => {
          const g = G.D.peddler.goods.find((y) => y.id === b.dataset.good);
          if (!g || st.gold < G.hearts.peddlerPrice(g.price)) return;
          st.gold -= G.hearts.peddlerPrice(g.price); ps.bought[g.id] = (ps.bought[g.id] || 0) + 1;
          G.inv.add(g.id, g.n, 1, true);
          render();
        }));
        p.querySelectorAll('[data-sell]').forEach((b) => (b.onclick = () => {
          const id = b.dataset.sell, it = G.D.items[id];
          const have = G.inv.list((x) => x === it).sort((a, c) => c.q - a.q);
          if (!have.length) return;
          const e = have[0];
          const price = Math.round(it.value * 1.6 * G.QMULT[e.q]);
          G.inv.takeKey(e.key, 1);
          st.gold += price; ps.sold[id] = (ps.sold[id] || 0) + 1;
          st.today.earned += price; st.stats.earned += price;
          G.audio.sfx('coin'); G.ent.floatNum(G.world.player.x, G.world.player.y - 28, '+' + price + 'G', '#ffe060');
          render();
        }));
      };
      render();
    });
  }

  // ------------------------------------------------------------
  //  METEOR SHOWER — stars fall on the crossroads at night
  // ------------------------------------------------------------
  let starT = 3;
  function meteorTick(dt) {
    const st = S(), m = G.world.map;
    if (st.event !== 'meteor' || m.indoor || G.time.abs() < 20 * 60) return;
    // ambient shooting stars across the sky
    if (Math.random() < dt * 0.9) {
      const pl = G.world.player, sx = pl.x + (Math.random() - 0.3) * 360, sy = pl.y - 120 - Math.random() * 40;
      for (let i = 0; i < 10; i++) G.world.particles.push({ x: sx - i * 4, y: sy - i * 2, vx: 160, vy: 80, life: 0.25 + i * 0.025, max: 0.5, col: i < 2 ? '#ffffff' : '#fff0a0', size: i < 3 ? 2 : 1, grav: 0 });
    }
    if (m.type !== 'crossroads' || G.time.abs() < 21 * 60) return;
    st.starsToday = st.starsToday && st.starsToday.day === st.day ? st.starsToday : { day: st.day, n: 0 };
    if (st.starsToday.n >= 7) return;
    starT -= dt;
    if (starT > 0) return;
    starT = 9 + Math.random() * 8;
    for (let t = 0; t < 40; t++) {
      const tx = 3 + Math.floor(Math.random() * 38), ty = 2 + Math.floor(Math.random() * 19);
      const tt = G.maps.T(m, tx, ty);
      if (tt !== 'grass' && tt !== 'dirt') continue;
      const x = tx * 16 + 8, y = ty * 16 + 12;
      if (m.objects.some((o) => Math.abs(o.x - x) < 20 && Math.abs(o.y - y) < 18) || G.maps.boxHits(m, x - 5, y - 5, 10, 5)) continue;
      const o = { kind: 'node', type: 'star', x, y, hp: 1, maxHp: 1, alive: true, shake: 0, seed: 0 };
      o.sprite = () => G.gfx.bush('star', true);
      m.objects.push(o);
      m.lights.push({ x, y: y - 6, r: 30, col: '#fff0a0', flick: 1, node: o, star: true });
      st.starsToday.n++;
      // falling streak
      for (let i = 0; i < 16; i++) G.world.particles.push({ x: x - 60 + i * 3.6, y: y - 90 + i * 5.4, vx: 30, vy: 45, life: 0.15 + i * 0.03, max: 0.6, col: i % 3 ? '#fff0a0' : '#ffffff', size: 2, grav: 0 });
      G.ent.burst(x, y - 4, ['#fff0a0', '#ffffff', '#f0c040'], 14, { speed: 60 });
      G.audio.sfx('magic');
      if (st.starsToday.n === 1) G.ui.toast('✦ 별이 떨어졌다! 갈림길 어딘가에서 반짝인다.', 'good');
      break;
    }
  }

  // ------------------------------------------------------------
  //  MORNING — event announcements & marsh opening
  // ------------------------------------------------------------
  async function morning() {
    const st = S();
    if (st.day >= 4 && st.flags.mine_open && !st.flags.marsh_open) await marshOpening();
    const ev = G.D.events[st.event];
    if (!ev) return;
    const seenKey = 'seen_ev_' + st.event;
    if (!st.flags[seenKey]) {
      st.flags[seenKey] = true;
      const LINES = {
        knights: ['오늘은 「기사단 원정일」이야. 왕국 기사단이 국경 너머로 원정을 떠나는 날이지.', '낮 손님이 평소보다 많고, 무기·방어구·물약이 비싸게 팔려. 진열대를 든든하게 채워 둬!'],
        bloodmoon: ['오늘 밤엔 「붉은 달」이 떠. 녹턴의 축제 같은 날이야.', '마족 손님들이 들떠서 지갑을 활짝 열 거야. 대신 숲과 늪의 마물도 사나워지니까 조심하고.', '...그리고 붉은 달이 뜨면 늪의 왕이 다시 깨어난대. 소문이지만.'],
        meteor: ['오늘 밤은 「유성우」래! 별이 쏟아지는 밤이면 갈림길에 별조각이 떨어지곤 했어.', '밤 9시가 넘으면 밖을 잘 살펴봐. 별조각으로는 「소원 등불」을 만들 수 있어. 제작법은 내가 알려 줄게.'],
        market: ['오늘은 장날이야! 떠돌이 행상인 토토가 갈림길의 빈 노점에 왔을 거야.', '여우 요괴인데, 미라랑은 50년 지기 장사 친구지. 귀한 제작법이랑 재료를 팔고, 물건도 비싸게 사 가.', '...외상 이야기가 나오면 못 들은 척해.'],
      };
      await G.cutscene.run(async (cs) => { for (const t of LINES[st.event]) await cs.say('moka', t); });
      if (st.event === 'meteor') { st.flags.r_wish = true; G.ui.toast('새 제작법: 소원 등불', 'good'); }
    } else {
      G.ui.banner(`${ev.icon} ${ev.name}`, ev.desc);
      if (st.event === 'meteor' && !st.flags.r_wish) st.flags.r_wish = true;
    }
  }
  async function marshOpening() {
    const st = S();
    st.flags.marsh_open = true; st.flags.rod_get = true; st.tools.rod = Math.max(1, st.tools.rod || 0);
    await G.cutscene.run(async (cs) => {
      cs.actor('gor', G.D.npcs.gor.spec, 176, 196, 'up');
      await cs.moveTo('gor', 70, 112);
      cs.face('gor', 'left'); G.world.player.dir = 'right'; cs.bubble('gor', 'excl');
      await cs.say('gor', '{name}! 아침 일찍 미안! 밭에 가는 길에 들렀어.');
      if (!st.met.gor) { await cs.say('gor', '아, 인사가 늦었네! 난 고르. 녹턴 변두리에서 농사짓는 오크야. 미라 할머니 손주 맞지?'); st.met.gor = true; st.flags.met_gor = true; if (!st.aff.gor) st.aff.gor = 1; }
      await cs.say('gor', '갈림길 북쪽, 녹턴으로 가는 길 있지? 그 사이에 「달그늘 늪」이라는 데가 있어.');
      await cs.say('gor', '우리 마을 사람들이 거기서 고기를 잡는데... 요즘 늪개구리들이 난폭해져서 아무도 못 가.');
      await cs.say('gor', '늪 북쪽 연못에 사는 「늪의 왕 두꺼비」가 화가 났대. 그 녀석 기분만 풀리면 개구리들도 얌전해질 텐데.');
      await cs.say('gor', '자, 이거 받아! 우리 할아버지가 쓰던 낚싯대야. 늪에서 물고기를 낚으면 장사에도 쓸 데가 많을 거야.');
      G.audio.sfx('levelup'); G.ui.banner('도구 획득!', '낡은 낚싯대 — 물가를 바라보고 E');
      await cs.say('gor', '안개 때문에 길 찾기가 어려웠는데, 우리 마을 표식을 나무에 새겨 뒀어. 이제 갈림길에서 북쪽으로 가면 돼.');
      await cs.say('moka', '물고기라... 생선 꼬치구이는 낮 손님들이, 생선 수프는 밤 손님들이 좋아하겠네. 반짝 미끼를 쓰면 귀한 물고기가 잘 물어.');
      await cs.moveTo('gor', 176, 196);
      cs.clearActors();
    });
    G.ui.toast('새 제작법: 생선 꼬치구이, 반짝 미끼, 늪지 생선 수프, 갈대 바구니, 방수 장화, 버들 낚싯대', 'good');
    G.ui.questUpdate('(선택) 갈림길 북쪽 「달그늘 늪」을 탐험하고 늪의 왕 두꺼비를 진정시키자');
  }

  // ------------------------------------------------------------
  //  hooks
  // ------------------------------------------------------------
  let acc = 0;
  function tick(dt) {
    meteorTick(dt);
    acc += dt;
    if (acc < 1) return;
    acc = 0;
    refreshCrossroads();
  }
  G.bus.on('mapEnter', () => refreshCrossroads());
  G.bus.on('enemyKilled', (e) => {
    const st = S();
    if (e.type === 'toadking') {
      const firstTime = !st.flags.toad_down;
      st.flags.toad_down = true;
      G.ui.banner('늪의 왕 두꺼비 진정!', firstTime ? '늪의 개구리들이 얌전해졌다' : '붉은 달의 광기가 가라앉았다');
      if (firstTime) { st.flags.visit_gor = true; G.rep.add('night', 4); G.rep.add('day', 2); }
    }
    if (e.type === 'shade_knight' && G.world.map.type === 'ruins' && G.world.map.floor === 20 && !st.flags.echo_clear) {
      st.flags.echo_clear = true;
      setTimeout(() => G.ui.banner('균열의 잔향 정복!', '가장 깊은 곳까지 도달했다 — 전설의 상점 주인'), 1200);
      G.inv.add('star_shard', 3, 1, true);
      G.rep.add('day', 10); G.rep.add('night', 10);
    }
  });

  return { fishFocus, fish, talkToto, openTrade, morning, tick, refreshCrossroads, totoPresent };
})();
