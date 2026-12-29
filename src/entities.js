// ============================================================
//  ENTITIES — player, enemies, drops, projectiles, particles
// ============================================================
'use strict';
G.ent = (function () {
  const U = G.U;

  // ---------------- particles & floaters ----------------
  function burst(x, y, col, n = 8, opt = {}) {
    const W = G.world;
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2, sp = (opt.speed || 40) * (0.4 + Math.random());
      W.particles.push({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - (opt.up || 20), life: opt.life || 0.5 + Math.random() * 0.3, max: 0.8, col: Array.isArray(col) ? col[i % col.length] : col, size: opt.size || (Math.random() < 0.3 ? 2 : 1), grav: opt.grav == null ? 120 : opt.grav, spark: opt.spark });
    }
  }
  function floatNum(x, y, txt, col) { G.world.floaters.push({ x, y, txt: String(txt), col, life: 0.9 }); }

  // ---------------- drops ----------------
  function spawnDrop(item, n, x, y) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2;
      G.world.drops.push({ item, x: x + Math.cos(a) * 3, y: y + Math.sin(a) * 2, z: 2, vz: 50 + Math.random() * 30, vx: Math.cos(a) * 30, vy: Math.sin(a) * 18, t: 0 });
    }
  }
  function rollDrops(list, x, y) {
    for (const [item, lo, hi, p] of list) {
      if (Math.random() > p) continue;
      const n = U.clamp(Math.floor(lo + Math.random() * (hi - lo + 1)), 0, 99);
      if (n > 0) spawnDrop(item, n, x, y);
    }
  }

  // ---------------- movement w/ collision ----------------
  function move(e, dx, dy, bw = 8, bh = 5) {
    const m = G.world.map;
    const hit = (x, y) => G.maps.boxHits(m, x - bw / 2, y - bh, bw, bh) || x < 4 || y < 6 || x > m.w * 16 - 4 || y > m.h * 16 - 1;
    if (dx) { if (!hit(e.x + dx, e.y)) e.x += dx; else { // slide around corners
      for (const s of [1, -1, 2, -2, 3, -3]) if (!hit(e.x + dx, e.y + s)) { e.y += s * 0.5; break; } } }
    if (dy) { if (!hit(e.x, e.y + dy)) e.y += dy; else {
      for (const s of [1, -1, 2, -2, 3, -3]) if (!hit(e.x + s, e.y + dy)) { e.x += s * 0.5; break; } } }
  }

  // ---------------- player ----------------
  function makePlayer(x, y) {
    return { x, y, dir: 'down', anim: 0, moving: false, state: 'idle', t: 0, inv: 0, rollCd: 0, atkT: 0, atkHit: false, kbx: 0, kby: 0, tool: 'sword', flash: 0, atkDur: 0.3, combo: 0, buf: null, bufT: 0 };
  }
  const DIRV = { down: [0, 1], up: [0, -1], left: [-1, 0], right: [1, 0] };

  function attackRect(p) {
    switch (p.dir) {
      // generous boxes: a swing that looks like it connects should connect
      case 'down': return { x: p.x - 14, y: p.y - 6, w: 28, h: 22 };
      case 'up': return { x: p.x - 14, y: p.y - 32, w: 28, h: 22 };
      case 'left': return { x: p.x - 25, y: p.y - 21, w: 22, h: 24 };
      default: return { x: p.x + 3, y: p.y - 21, w: 22, h: 24 };
    }
  }
  const overlap = (a, b) => a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;

  function facingNode(p) {
    const ar = attackRect(p);
    let best = null, bd = 1e9;
    for (const o of G.world.map.objects) {
      if (o.kind !== 'node' || !o.alive) continue;
      const nb = { x: o.x - 7, y: o.y - 12, w: 14, h: 13 };
      if (!overlap(ar, nb)) continue;
      const d = U.dist(p.x, p.y - 6, o.x, o.y - 6);
      if (d < bd) { bd = d; best = o; }
    }
    return best;
  }

  function updatePlayer(p, dt) {
    const S = G.state, I = G.input;
    p.inv = Math.max(0, p.inv - dt); p.rollCd = Math.max(0, p.rollCd - dt); p.flash = Math.max(0, p.flash - dt);
    const locked = G.ui.blocking() || G.cutscene.active;
    let ax = 0, ay = 0;
    if (!locked) { const a = I.axis(); ax = a.x; ay = a.y; }
    // knockback
    if (Math.abs(p.kbx) + Math.abs(p.kby) > 1) { move(p, p.kbx * dt, p.kby * dt); p.kbx *= 0.85; p.kby *= 0.85; }

    // input buffer: a press during a swing/roll is remembered briefly, so
    // mashing or pressing a hair early still comes out (no eaten inputs)
    if (!locked) {
      if (I.hit('dodge')) { p.buf = 'dodge'; p.bufT = 0.2; }
      else if (I.hit('action') && G.world.map.type !== 'shop') { p.buf = 'action'; p.bufT = 0.2; }
    }
    p.bufT = Math.max(0, (p.bufT || 0) - dt); if (p.bufT <= 0) p.buf = null;
    if (p.state === 'roll') {
      p.t -= dt;
      const k = 1 - Math.max(0, p.t) / ROLL_T; // 0 → 1
      const [dx, dy] = p.rollV, sp = 1.55 - 1.1 * k; // burst, then ease out (mean 1.0)
      move(p, dx * sp * dt, dy * sp * dt);
      if (Math.random() < 0.6) G.world.particles.push({ x: p.x + (Math.random() - 0.5) * 6, y: p.y, vx: -dx * 0.08, vy: -8, life: 0.3, max: 0.3, col: '#c8b8a0', size: 1, grav: 0 });
      if (p.t <= 0) { p.state = 'idle'; p.landT = 0.12; burst(p.x, p.y, ['#d8c8a8', '#b8a888'], 5, { speed: 30, up: 4, grav: 30, life: 0.35 }); }
      return;
    }
    p.landT = Math.max(0, (p.landT || 0) - dt);
    if (p.state === 'attack') {
      p.t -= dt;
      const dur = p.atkDur || 0.3;
      // the blow lands early (snappy), the rest is recovery that can be cancelled
      if (!p.atkHit && dur - p.t >= (p.tool === 'sword' ? 0.06 : 0.1)) { p.atkHit = true; doAttack(p); }
      if (p.atkHit && !locked) {
        if (p.buf === 'dodge' && p.rollCd <= 0) { p.state = 'idle'; startRoll(p, ax, ay); return; }
        if (p.buf === 'action' && p.tool === 'sword' && (p.combo || 0) < 2 && p.t < dur * 0.45) { p.buf = null; startAttack(p, ax, ay, true); return; }
      }
      if (p.t <= 0) { p.state = 'idle'; p.combo = 0; }
      // can drift while swinging
      move(p, ax * 32 * dt, ay * 32 * dt);
      return;
    }
    p.moving = ax !== 0 || ay !== 0;
    if (p.moving) {
      if (Math.abs(ax) > Math.abs(ay)) p.dir = ax < 0 ? 'left' : 'right'; else p.dir = ay < 0 ? 'up' : 'down';
      const sp = 70 * (S.stam <= 0 ? 0.75 : 1);
      move(p, ax * sp * dt, ay * sp * dt);
      p.anim += dt * 8;
      if (Math.floor(p.anim) % 2 === 0 && Math.random() < 0.05 && G.world.map.type !== 'shop') G.world.particles.push({ x: p.x, y: p.y, vx: 0, vy: -6, life: 0.25, max: 0.25, col: '#d8c8a8', size: 1, grav: 0 });
    } else p.anim = 0;
    if (locked) return;
    if (p.buf === 'dodge' && p.rollCd <= 0) { startRoll(p, ax, ay); return; }
    if (p.buf === 'action' && G.world.map.type !== 'shop') { p.buf = null; startAttack(p, ax, ay); }
  }

  const ROLL_T = 0.24;
  function startRoll(p, ax, ay) {
    p.buf = null;
    const d = ax || ay ? [ax, ay] : DIRV[p.dir];
    if (ax || ay) { if (Math.abs(ax) > Math.abs(ay)) p.dir = ax < 0 ? 'left' : 'right'; else p.dir = ay < 0 ? 'up' : 'down'; }
    const len = Math.hypot(d[0], d[1]) || 1;
    p.state = 'roll'; p.t = ROLL_T; p.inv = Math.max(p.inv, 0.28); p.rollCd = 0.4; p.combo = 0;
    burst(p.x - d[0] / len * 4, p.y, ['#d8c8a8', '#b8a888'], 4, { speed: 25, up: 3, grav: 30, life: 0.3 });
    p.rollV = [(d[0] / len) * 175, (d[1] / len) * 175];
    p.kbx = p.kby = 0;
    G.audio.sfx('dodge');
  }

  // turn toward what the player means to hit: the stick first, else the
  // nearest enemy close by (light aim assist, a big help on touch screens)
  function aim(p, ax, ay) {
    if (ax || ay) { if (Math.abs(ax) > Math.abs(ay)) p.dir = ax < 0 ? 'left' : 'right'; else p.dir = ay < 0 ? 'up' : 'down'; return; }
    let best = null, bd = 40;
    for (const e of G.world.enemies) {
      if (!e.alive) continue;
      const d = U.dist(p.x, p.y - 8, e.x, e.y - e.d.h / 2);
      if (d < bd) { bd = d; best = e; }
    }
    if (!best) return;
    const dx = best.x - p.x, dy = (best.y - best.d.h / 2) - (p.y - 8);
    if (Math.abs(dx) > Math.abs(dy)) p.dir = dx < 0 ? 'left' : 'right'; else p.dir = dy < 0 ? 'up' : 'down';
  }

  function startAttack(p, ax = 0, ay = 0, chain = false) {
    const S = G.state;
    let node = facingNode(p);
    if (!node) { if (G.opts.aim || ax || ay) aim(p, ax, ay); node = facingNode(p); }
    let tool = 'sword';
    if (node) { const N = G.maps.NODE[node.type]; tool = N.tool === 'hand' ? 'hand' : N.tool; if (tool === 'pick' && S.tools.pick === 0) tool = 'hand'; }
    p.tool = tool;
    const cost = tool === 'sword' ? 0 : tool === 'hand' ? 0 : 2;
    if (cost && S.stam < cost) { G.ui.toast('기력이 부족하다… 무언가 먹거나 잠을 자자.', 'warn'); G.audio.sfx('fail'); return; }
    S.stam = Math.max(0, S.stam - cost);
    p.atkDur = tool === 'hand' ? 0.22 : tool === 'sword' ? 0.26 : 0.3;
    p.state = 'attack'; p.t = p.atkDur; p.atkHit = false;
    p.combo = chain ? (p.combo || 0) + 1 : 0;
    if (tool !== 'hand') G.audio.sfx('swing');
  }

  function doAttack(p) {
    const S = G.state;
    const ar = attackRect(p);
    const node = facingNode(p);
    if (node && p.tool !== 'sword') hitNode(p, node);
    // enemies
    let hitAny = false;
    const dmg = G.D.swordDmg[S.tools.sword] * (p.tool === 'sword' ? 1 : 0.5);
    for (const e of G.world.enemies) {
      if (!e.alive || e.invuln > 0) continue;
      if (overlap(ar, hurtbox(e))) { damageEnemy(e, Math.max(1, Math.round(dmg)), p); hitAny = true; }
    }
    // thieves in shop are handled in shop module
    if (hitAny) { G.game.shake(2, 0.1); G.game.hitStop(0.05); }
  }

  function hitNode(p, o) {
    const S = G.state, N = G.maps.NODE[o.type];
    if (N.when === 'day' && !G.maps.isDay()) { G.ui.toast('꽃잎을 닫고 잠들어 있다. 낮에 피어난다.', 'info'); return; }
    if (N.when === 'night' && !G.maps.isNight()) { G.ui.toast('봉오리가 닫혀 있다. 밤이 되면 피어난다.', 'info'); return; }
    if (N.tool !== 'hand') {
      const lvl = S.tools[N.tool];
      const need = N.lvl;
      if (lvl < need) {
        const names = G.D.tools[N.tool];
        G.ui.toast(`${G.josa(names[need], '이/가')} 필요하다.`, 'warn');
        G.audio.sfx('fail'); o.shake = 0.15; return;
      }
      o.hp -= Math.max(1, lvl);
      G.audio.sfx(N.sfx);
      o.shake = 0.2;
      const cols = N.tool === 'axe' ? ['#7a5236', '#a07a50', '#4a8e3a'] : o.type === 'crystal' ? ['#7ae8ff', '#b0f4ff', '#8a8a94'] : o.type === 'rift' ? ['#c070ff', '#f0b0ff'] : ['#8a8a94', '#6a6a74', '#b0b0bc'];
      burst(o.x, o.y - 8, cols, 5, { speed: 50 });
    } else { o.hp = 0; G.audio.sfx('rustle'); burst(o.x, o.y - 6, ['#5ab84a', '#9ae070'], 6, { speed: 30 }); }
    if (o.hp <= 0) {
      o.alive = false;
      if (N.tool !== 'hand') { G.audio.sfx('break'); G.game.shake(2, 0.15); }
      rollDrops(N.drops, o.x, o.y - 6);
      if (G.maps.NODE[o.type].tool === 'axe') burst(o.x, o.y - 24, ['#4a8e3a', '#6aaa48', '#3e7230'], 14, { speed: 60, up: 10, grav: 40, life: 1 });
      G.state.stats.gathered = (G.state.stats.gathered || 0) + 1;
      G.dex.gathered(o.type);
      G.world.map._block = null;
    }
  }

  // ---------------- enemies ----------------
  function makeEnemy(type, x, y) {
    const d = G.D.enemies[type];
    return { type, d, x, y, hp: d.hp, maxHp: d.hp, alive: true, state: 'idle', t: Math.random() * 2, dir: 'right', vx: 0, vy: 0, kbx: 0, kby: 0, flash: 0, frame: 0, invuln: 0, homeX: x, homeY: y, anim: Math.random() * 3, z: 0, timer2: 3 + Math.random() * 3, phase: 0 };
  }
  function hurtbox(e) { return { x: e.x - e.d.w / 2, y: e.y - e.d.h - (e.d.fly ? 6 : 0), w: e.d.w, h: e.d.h }; }
  // a shade guard blocks blows that come at its shield (from the side it faces)
  function blocks(e, src) {
    if (e.d.ai !== 'guard' || e.state === 'rest' || e.state === 'dash' || !src) return false;
    const dx = src.x - e.x, dy = src.y - e.y;
    if (Math.abs(dy) > Math.abs(dx) * 1.2) return false; // from above/below: open
    return (e.dir === 'left') === (dx < 0);
  }
  function damageEnemy(e, dmg, src) {
    if (blocks(e, src)) {
      e.invuln = 0.1; floatNum(e.x, e.y - e.d.h - 8, '막힘', '#c8c8d8'); G.audio.sfx('tink');
      burst(e.x + (e.dir === 'left' ? -7 : 7), e.y - 8, ['#ffffff', '#c8c8d8'], 4, { speed: 40 });
      if (src === G.world.player) { const a = Math.atan2(src.y - e.y, src.x - e.x); src.kbx = Math.cos(a) * 90; src.kby = Math.sin(a) * 90; }
      return;
    }
    e.hp -= dmg; e.flash = 0.15; e.invuln = 0.1; e.hitT = 0.18; // short, so a quick combo is never swallowed
    floatNum(e.x, e.y - e.d.h - 8, dmg, '#ffffff');
    G.audio.sfx('hit');
    const a = Math.atan2(e.y - src.y, e.x - src.x);
    // light pushback inside a combo keeps the target in reach; the 3rd blow sends it flying
    const kb = e.d.boss ? 40 : src === G.world.player && (src.combo || 0) < 2 ? 70 : 150;
    e.kbx = Math.cos(a) * kb; e.kby = Math.sin(a) * kb;
    if (e.state === 'idle') e.state = 'chase';
    burst(e.x, e.y - e.d.h / 2, e.type.startsWith('shade') || e.type === 'rift_heart' ? ['#6a3aa0', '#2a1a3e', '#c070ff'] : e.type === 'wisp' ? ['#7af0c8', '#e0fff4'] : ['#ffffff', '#ffe0a0'], 5, { speed: 50 });
    if (e.hp <= 0) killEnemy(e);
  }
  function killEnemy(e) {
    e.alive = false;
    // leave a body that squashes flat and fades, instead of vanishing on the spot
    if (!e.d.boss) (G.world.corpses = G.world.corpses || []).push({ x: e.x, y: e.y, sprite: e.d.sprite, pal: e.d.pal, dir: e.dir, t: 0.32, scale: e.scale || 1 });
    G.audio.sfx('enemyDie');
    const cols = { slime: ['#6cc84a', '#9ae070'], slime_blue: ['#4a9ae8', '#8ac8ff'], boar: ['#8a5a3a', '#c89a6a'], bat: ['#5a3a6a', '#8a6a9a'], golem: ['#8a8478', '#5ae0ff'], shade: ['#2a1a3e', '#6a3aa0', '#c070ff'], shade_knight: ['#2a1a3e', '#c070ff', '#ff4ae0'], rift_heart: ['#ff7af0', '#c040e0', '#ffffff'], crystal_crab: ['#4a8aa8', '#9af0ff'], shade_guard: ['#2a1a3e', '#6a3aa0', '#8a7aa8'] }[e.type] || ['#ffffff'];
    burst(e.x, e.y - e.d.h / 2, cols, e.d.boss ? 50 : 14, { speed: e.d.boss ? 110 : 60, life: e.d.boss ? 1.2 : 0.6 });
    rollDrops(e.d.drops, e.x, e.y - 4);
    G.state.stats.kills = (G.state.stats.kills || 0) + 1;
    G.bus.emit('enemyKilled', e);
    if (e.d.boss) { G.game.shake(6, 0.8); G.audio.sfx('boss'); }
  }

  function playerHurt(dmg, sx, sy) {
    const p = G.world.player;
    if (p.inv > 0 || G.cutscene.active) return;
    dmg = Math.max(1, dmg - G.equip.def()); // worn armour soaks damage (never below 1)
    G.state.hp = Math.max(0, G.state.hp - dmg);
    p.inv = 0.9; p.flash = 0.3;
    const a = Math.atan2(p.y - sy, p.x - sx);
    p.kbx = Math.cos(a) * 115; p.kby = Math.sin(a) * 115;
    if (p.state === 'attack') { p.state = 'idle'; p.combo = 0; } // a hit interrupts the swing
    p.buf = null;
    G.audio.sfx('hurt'); G.game.shake(3, 0.2);
    floatNum(p.x, p.y - 26, '-' + dmg, '#ff6a6a');
    burst(p.x, p.y - 10, ['#ff6a6a', '#ffffff'], 6);
    if (G.state.hp <= 0) G.game.playerFaint();
  }

  function enemyMove(e, vx, vy, dt) {
    if (e.d.fly) { e.x += vx * dt; e.y += vy * dt; const m = G.world.map; e.x = U.clamp(e.x, 8, m.w * 16 - 8); e.y = U.clamp(e.y, 12, m.h * 16 - 4);
      if (G.maps.tileSolid(m, Math.floor(e.x / 16), Math.floor(e.y / 16))) { e.x -= vx * dt * 2; e.y -= vy * dt * 2; } return; }
    move(e, vx * dt, vy * dt, Math.min(10, e.d.w - 2), 5);
  }

  function updateEnemy(e, dt) {
    const p = G.world.player;
    e.flash = Math.max(0, e.flash - dt); e.invuln = Math.max(0, e.invuln - dt); e.hitT = Math.max(0, (e.hitT || 0) - dt);
    // landing squash: when an airborne enemy touches down
    if ((e.z || 0) > 0.5) e.air = true; else if (e.air) { e.air = false; e.landT = 0.14; }
    e.landT = Math.max(0, (e.landT || 0) - dt);
    e.anim += dt;
    if (Math.abs(e.kbx) + Math.abs(e.kby) > 2) { enemyMove(e, e.kbx, e.kby, dt); e.kbx *= 0.82; e.kby *= 0.82; }
    const dx = p.x - e.x, dy = p.y - e.y, d = Math.hypot(dx, dy) || 1;
    const nx = dx / d, ny = dy / d;
    const sees = d < 110 && !G.cutscene.active && G.state.hp > 0;
    if (Math.abs(dx) > 2 && e.d.ai !== 'guard') e.dir = dx < 0 ? 'left' : 'right';
    e.t -= dt;
    const sp = e.d.speed;
    switch (e.d.ai) {
      case 'hop': {
        if (e.state === 'hop') { enemyMove(e, e.vx, e.vy, dt); e.z = Math.sin((1 - e.t / 0.35) * Math.PI) * 6; if (e.t <= 0) { e.state = 'idle'; e.t = 0.6 + Math.random() * 0.8; e.z = 0; } }
        else if (e.t <= 0) {
          e.state = 'hop'; e.t = 0.35;
          if (sees && d < 90) { e.vx = nx * sp * 3; e.vy = ny * sp * 3; } else { const a = Math.random() * 6.28; e.vx = Math.cos(a) * sp * 1.5; e.vy = Math.sin(a) * sp * 1.5; }
        }
        break;
      }
      case 'charge': {
        if (e.state === 'wind') { if (e.t <= 0) { e.state = 'dash'; e.t = 0.55; e.vx = e.cx * 135; e.vy = e.cy * 135; } }
        else if (e.state === 'dash') { enemyMove(e, e.vx, e.vy, dt); if (Math.random() < 0.4) G.world.particles.push({ x: e.x, y: e.y, vx: 0, vy: -8, life: 0.3, max: 0.3, col: '#c8b8a0', size: 1, grav: 0 }); if (e.t <= 0) { e.state = 'rest'; e.t = 0.9; } }
        else if (e.state === 'rest') { if (e.t <= 0) e.state = 'idle'; }
        else {
          if (sees && d < 95) { e.state = 'wind'; e.t = 0.55; e.cx = nx; e.cy = ny; }
          else { if (e.t <= 0) { const a = Math.random() * 6.28; e.vx = Math.cos(a) * sp * 0.5; e.vy = Math.sin(a) * sp * 0.5; e.t = 1 + Math.random() * 2; if (Math.random() < 0.4) e.vx = e.vy = 0; } enemyMove(e, e.vx, e.vy, dt); }
        }
        break;
      }
      case 'flutter': {
        const wob = Math.sin(e.anim * 6) * 30;
        if (sees) enemyMove(e, nx * sp + ny * wob, ny * sp - nx * wob, dt);
        else enemyMove(e, Math.cos(e.anim) * 20, Math.sin(e.anim * 1.3) * 20, dt);
        break;
      }
      case 'slam': {
        if (e.state === 'wind') { if (e.t <= 0) { e.state = 'rest'; e.t = 1.1; G.audio.sfx('break'); G.game.shake(3, 0.2); burst(e.x, e.y, ['#8a8478', '#5e5a50'], 16, { speed: 80, up: 0 }); if (d < 30) playerHurt(e.d.dmg, e.x, e.y); } }
        else if (e.state === 'rest') { if (e.t <= 0) e.state = 'idle'; }
        else if (sees) { if (d < 24) { e.state = 'wind'; e.t = 0.65; } else enemyMove(e, nx * sp, ny * sp, dt); }
        break;
      }
      case 'blink': {
        if (e.state === 'fade') { if (e.t <= 0) { const a = Math.random() * 6.28; const tx = p.x + Math.cos(a) * 36, ty = p.y + Math.sin(a) * 30; if (!G.maps.boxHits(G.world.map, tx - 5, ty - 5, 10, 5)) { e.x = tx; e.y = ty; } e.state = 'appear'; e.t = 0.35; burst(e.x, e.y - 8, ['#6a3aa0', '#c070ff'], 8); } }
        else if (e.state === 'appear') { if (e.t <= 0) { e.state = 'lunge'; e.t = 0.4; e.vx = nx * 110; e.vy = ny * 110; } }
        else if (e.state === 'lunge') { enemyMove(e, e.vx, e.vy, dt); if (e.t <= 0) { e.state = 'chase'; e.t = 2.5 + Math.random() * 1.5; } }
        else if (sees) {
          enemyMove(e, nx * sp, ny * sp, dt);
          if (e.t <= 0 && d > 30) { e.state = 'fade'; e.t = 0.4; burst(e.x, e.y - 8, ['#6a3aa0', '#2a1a3e'], 8); }
          else if (e.t <= 0) e.t = 1;
        } else enemyMove(e, Math.cos(e.anim * 0.7) * 10, Math.sin(e.anim * 0.9) * 10, dt);
        break;
      }
      case 'leap': {
        if (e.state === 'wind') { if (e.t <= 0) { e.state = 'leap'; e.t = 0.42; e.vx = e.cx * 150; e.vy = e.cy * 150; G.audio.sfx('dodge'); } }
        else if (e.state === 'leap') { enemyMove(e, e.vx, e.vy, dt); e.z = Math.sin((1 - e.t / 0.42) * Math.PI) * 10; if (e.t <= 0) { e.state = 'rest'; e.t = 0.8; e.z = 0; burst(e.x, e.y, ['#6a8a5a', '#4a6a3a'], 5, { speed: 30, up: 0 }); } }
        else if (e.state === 'rest') { if (e.t <= 0) e.state = 'idle'; }
        else if (e.state === 'hop') { enemyMove(e, e.vx, e.vy, dt); e.z = Math.sin((1 - e.t / 0.3) * Math.PI) * 4; if (e.t <= 0) { e.state = 'idle'; e.t = 0.8 + Math.random(); e.z = 0; } }
        else if (sees && d < 100 && d > 18) { e.state = 'wind'; e.t = 0.45; e.cx = nx; e.cy = ny; }
        else if (e.t <= 0) { e.state = 'hop'; e.t = 0.3; const a = Math.random() * 6.28; e.vx = Math.cos(a) * sp * 1.4; e.vy = Math.sin(a) * sp * 1.4; }
        break;
      }
      case 'wisp': {
        e.timer2 -= dt;
        if (sees) {
          const want = 52, tang = Math.sin(e.anim * 0.8) > 0 ? 1 : -1;
          const radial = d > want + 8 ? 1 : d < want - 8 ? -1 : 0;
          enemyMove(e, (nx * radial - ny * tang * 0.8) * sp, (ny * radial + nx * tang * 0.8) * sp, dt);
          if (e.timer2 <= 0) { e.timer2 = 2.2 + Math.random(); G.world.projectiles.push({ x: e.x, y: e.y - 14, vx: nx * 58, vy: ny * 58, r: 3, dmg: e.d.dmg, life: 3, col: '#7af0c8' }); G.audio.sfx('magic'); }
        } else enemyMove(e, Math.cos(e.anim * 0.6) * 14, Math.sin(e.anim * 0.9) * 14, dt);
        if (Math.random() < 0.2) G.world.particles.push({ x: e.x + (Math.random() - 0.5) * 6, y: e.y - 14, vx: 0, vy: -12, life: 0.5, max: 0.5, col: '#7af0c8', size: 1, grav: 0 });
        break;
      }
      case 'toad': {
        const rage = e.hp < e.maxHp * 0.5;
        e.timer2 -= dt;
        if (e.state === 'wind') { if (e.t <= 0) { e.state = 'leap'; e.t = 0.6; e.vx = e.cx * (rage ? 130 : 105); e.vy = e.cy * (rage ? 130 : 105); } }
        else if (e.state === 'leap') {
          enemyMove(e, e.vx, e.vy, dt); e.z = Math.sin((1 - e.t / 0.6) * Math.PI) * 18;
          if (e.t <= 0) {
            e.state = 'rest'; e.t = rage ? 0.7 : 1.0; e.z = 0;
            G.audio.sfx('break'); G.game.shake(4, 0.3); burst(e.x, e.y, ['#6a5a3e', '#4a7a4a', '#2e5e6a'], 18, { speed: 90, up: 0 });
            if (d < 36) playerHurt(e.d.dmg + 1, e.x, e.y);
          }
        }
        else if (e.state === 'rest') { if (e.t <= 0) e.state = 'chase'; }
        else if (e.state === 'croak') {
          if (e.t <= 0) {
            e.state = 'rest'; e.t = 0.6;
            const n = rage ? 12 : 8;
            for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2 + e.anim; G.world.projectiles.push({ x: e.x, y: e.y - 10, vx: Math.cos(a) * 60, vy: Math.sin(a) * 60, r: 3, dmg: 1, life: 2.6, col: '#8a7a4a' }); }
            const frogs = G.world.enemies.filter((o) => o.alive && o.type === 'bogfrog').length;
            for (let i = frogs; i < (rage ? 4 : 2); i++) { const a = Math.random() * 6.28; const f = makeEnemy('bogfrog', e.x + Math.cos(a) * 40, e.y + Math.sin(a) * 26); f.state = 'rest'; f.t = 0.6; G.world.enemies.push(f); burst(f.x, f.y, ['#2e5e6a', '#9af0a0'], 8); }
            G.audio.sfx('quake');
          }
        }
        else {
          if (e.state === 'idle') { if (!sees) break; e.state = 'chase'; G.ui.toast('늪의 왕 두꺼비가 눈을 떴다!', 'warn'); }
          if (e.timer2 <= 0) { e.state = 'croak'; e.t = 0.8; e.timer2 = rage ? 5 : 7; floatNum(e.x, e.y - 34, '개굴!!', '#c8f0a0'); break; }
          enemyMove(e, nx * sp * 0.6, ny * sp * 0.6, dt);
          if (e.t <= 0) { e.state = 'wind'; e.t = rage ? 0.4 : 0.6; e.cx = nx; e.cy = ny; }
        }
        break;
      }
      case 'spit': {
        // keeps its distance, scuttles sideways, then a telegraphed 3-way crystal volley
        if (e.state === 'wind') {
          if (e.t <= 0) {
            e.state = 'rest'; e.t = 0.5;
            const base = Math.atan2(e.cy, e.cx);
            for (const off of [-0.28, 0, 0.28]) G.world.projectiles.push({ x: e.x, y: e.y - 6, vx: Math.cos(base + off) * 72, vy: Math.sin(base + off) * 72, r: 2, dmg: e.d.dmg, life: 2.2, col: '#9af0ff' });
            G.audio.sfx('magic');
          }
        } else if (e.state === 'rest') { if (e.t <= 0) { e.state = 'idle'; e.t = 1.6 + Math.random(); } }
        else if (sees) {
          const radial = d < 46 ? -1 : d > 80 ? 1 : 0, side = Math.sin(e.anim * 1.3) > 0 ? 1 : -1;
          enemyMove(e, (nx * radial - ny * side * 0.8) * sp, (ny * radial + nx * side * 0.8) * sp, dt);
          if (e.t <= 0) { e.state = 'wind'; e.t = 0.6; e.cx = nx; e.cy = ny; }
        } else if (e.t <= 0) { e.t = 1 + Math.random() * 2; const a = Math.random() * 6.28; e.vx = Math.cos(a) * sp * 0.5; e.vy = Math.sin(a) * sp * 0.5; }
        else enemyMove(e, e.vx || 0, e.vy || 0, dt);
        break;
      }
      case 'guard': {
        // shield up front: it turns slowly, so roll past it or strike while it recovers
        e.turnT = (e.turnT || 0) - dt;
        if (e.turnT <= 0 && e.state !== 'dash' && e.state !== 'wind') { e.face = dx < 0 ? 'left' : 'right'; e.turnT = 0.9; }
        e.dir = e.face || e.dir;
        if (e.state === 'wind') { if (e.t <= 0) { e.state = 'dash'; e.t = 0.22; e.vx = e.cx * 150; e.vy = e.cy * 150; G.audio.sfx('swing'); } }
        else if (e.state === 'dash') { enemyMove(e, e.vx, e.vy, dt); if (e.t <= 0) { e.state = 'rest'; e.t = 1.0; } }
        else if (e.state === 'rest') { if (e.t <= 0) { e.state = 'chase'; e.t = 1.2 + Math.random(); } }
        else if (sees) {
          enemyMove(e, nx * sp, ny * sp, dt);
          if (d < 40 && e.t <= 0) { e.state = 'wind'; e.t = 0.55; e.cx = nx; e.cy = ny; e.face = dx < 0 ? 'left' : 'right'; e.dir = e.face; }
        } else enemyMove(e, Math.cos(e.anim * 0.5) * 8, Math.sin(e.anim * 0.7) * 8, dt);
        break;
      }
      case 'knight': bossKnight(e, dt, d, nx, ny); break;
      case 'heart': bossHeart(e, dt, d, nx, ny); break;
    }
    // attack tell: a short chime the moment a wind-up starts, so the player can
    // react with a roll (paired with the visual warning drawn in game.js)
    const telling = isTelling(e);
    if (telling && !e.telling && d < 170 && G.opts.tellSound) G.audio.sfx('tell');
    e.telling = telling;
    // contact damage
    if (e.alive && e.state !== 'fade' && e.state !== 'appear' && e.z < 3) {
      const hb = hurtbox(e), pb = { x: p.x - 4, y: p.y - 12, w: 8, h: 12 };
      if (overlap(hb, pb)) playerHurt(e.d.dmg + (e.dmgBonus || 0), e.x, e.y);
    }
  }

  // is the enemy about to hit? (wind-ups, the toad's croak, a shade about to lunge, a wisp about to fire)
  function isTelling(e) {
    if (!e.alive) return false;
    if (e.state === 'wind' || e.state === 'croak') return true;
    if (e.d.ai === 'blink' && e.state === 'appear') return true;
    if (e.d.ai === 'wisp' && e.timer2 < 0.45 && U.dist(e.x, e.y, G.world.player.x, G.world.player.y) < 110) return true;
    if (e.d.ai === 'heart' && e.t < 0.5) return true;
    return false;
  }
  function bossKnight(e, dt, d, nx, ny) {
    const rage = e.hp < e.maxHp * 0.5;
    e.timer2 -= dt;
    if (e.timer2 <= 0) {
      e.timer2 = rage ? 7 : 10;
      for (let i = 0; i < (rage ? 3 : 2); i++) { const a = Math.random() * 6.28; const s = makeEnemy('shade', e.x + Math.cos(a) * 40, e.y + Math.sin(a) * 30); s.state = 'appear'; s.t = 0.5; G.world.enemies.push(s); burst(s.x, s.y - 8, ['#6a3aa0', '#c070ff'], 10); }
      G.audio.sfx('magic');
    }
    if (e.state === 'wind') {
      if (e.t <= 0) { e.state = 'dash'; e.t = 0.45; e.vx = e.cx * (rage ? 230 : 190); e.vy = e.cy * (rage ? 230 : 190); G.audio.sfx('swing'); }
    } else if (e.state === 'dash') {
      enemyMove(e, e.vx, e.vy, dt);
      G.world.particles.push({ x: e.x, y: e.y - 10, vx: 0, vy: 0, life: 0.3, max: 0.3, col: '#6a3aa0', size: 2, grav: 0 });
      if (e.t <= 0) { e.state = 'rest'; e.t = rage ? 0.6 : 1.0; }
    } else if (e.state === 'rest') { if (e.t <= 0) { e.state = 'chase'; e.t = rage ? 0.9 : 1.4; } }
    else {
      if (e.state === 'idle') { e.state = 'chase'; e.t = 1.5; }
      enemyMove(e, nx * e.d.speed, ny * e.d.speed, dt);
      if (e.t <= 0) { e.state = 'wind'; e.t = rage ? 0.45 : 0.65; e.cx = nx; e.cy = ny; }
    }
  }
  function bossHeart(e, dt, d, nx, ny) {
    const rage = e.hp < e.maxHp * 0.5;
    e.timer2 -= dt;
    if (e.t <= 0) {
      e.t = rage ? 1.5 : 2.2;
      const n = rage ? 14 : 10, off = e.anim;
      for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2 + off; G.world.projectiles.push({ x: e.x, y: e.y - 16, vx: Math.cos(a) * 62, vy: Math.sin(a) * 62, r: 3, dmg: 2, life: 4, col: '#ff7af0' }); }
      G.audio.sfx('magic');
    }
    if (rage && Math.floor(e.anim * 8) % 3 === 0 && Math.random() < 0.3) {
      const a = e.anim * 3; G.world.projectiles.push({ x: e.x, y: e.y - 16, vx: Math.cos(a) * 80, vy: Math.sin(a) * 80, r: 2, dmg: 1, life: 3, col: '#c070ff' });
    }
    if (e.timer2 <= 0) {
      e.timer2 = 9;
      const alive = G.world.enemies.filter((o) => o.alive && o.type === 'shade').length;
      for (let i = alive; i < 3; i++) { const a = Math.random() * 6.28; const s = makeEnemy('shade', e.x + Math.cos(a) * 70, e.y + Math.sin(a) * 50); s.state = 'appear'; s.t = 0.5; G.world.enemies.push(s); }
    }
  }

  function updateProjectiles(dt) {
    const p = G.world.player, m = G.world.map;
    for (const b of G.world.projectiles) {
      b.x += b.vx * dt; b.y += b.vy * dt; b.life -= dt;
      if (G.maps.tileSolid(m, Math.floor(b.x / 16), Math.floor(b.y / 16))) b.life = 0;
      if (U.dist(b.x, b.y, p.x, p.y - 8) < b.r + 5 && p.inv <= 0) { playerHurt(b.dmg, b.x, b.y); b.life = 0; }
    }
    G.world.projectiles = G.world.projectiles.filter((b) => b.life > 0);
  }

  function updateDrops(dt) {
    const p = G.world.player;
    for (const d of G.world.drops) {
      d.t += dt;
      if (d.z > 0 || d.vz > 0) { d.vz -= 220 * dt; d.z += d.vz * dt; d.x += d.vx * dt; d.y += d.vy * dt; if (d.z <= 0) { d.z = 0; d.vz = Math.abs(d.vz) > 30 ? -d.vz * 0.4 : 0; d.vx *= 0.5; d.vy *= 0.5; } }
      if (d.t > 0.45) {
        const dist = U.dist(d.x, d.y, p.x, p.y - 6);
        if (dist < 40) { const k = Math.min(1, (160 * dt) / dist); d.x += (p.x - d.x) * k; d.y += (p.y - 6 - d.y) * k; }
        if (dist < 7) { d.dead = true; G.inv.add(d.item, 1, 1, true); }
      }
    }
    G.world.drops = G.world.drops.filter((d) => !d.dead);
  }

  function updateParticles(dt) {
    for (const q of G.world.particles) { q.life -= dt; q.vy += q.grav * dt; q.x += q.vx * dt; q.y += q.vy * dt; if (q.grav > 0 && q.life < q.max * 0.5) { q.vx *= 0.9; } }
    G.world.particles = G.world.particles.filter((q) => q.life > 0);
    for (const f of G.world.floaters) { f.life -= dt; f.y -= 18 * dt; }
    G.world.floaters = G.world.floaters.filter((f) => f.life > 0);
  }

  return { hitNode, isTelling, burst, floatNum, spawnDrop, rollDrops, move, makePlayer, updatePlayer, attackRect, facingNode, makeEnemy, updateEnemy, hurtbox, damageEnemy, playerHurt, updateProjectiles, updateDrops, updateParticles, overlap };
})();
