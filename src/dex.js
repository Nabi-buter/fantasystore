// ============================================================
//  DEX — 채집 · 사냥 · 낚시 도감
//  Tracks what the player has gathered, hunted and caught, and shows
//  where each thing lives, when it appears, what tool it needs and
//  which items it gives. Unknown entries stay as silhouettes.
// ============================================================
G.dex = (function () {
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  // where / when for every gatherable node (order = display order)
  const GATHER = [
    ['herb', '경계의 숲 · 달그늘 늪', '언제나'],
    ['berry', '경계의 숲', '언제나 (다음 날 다시 열림)'],
    ['mushroom', '경계의 숲 · 달그늘 늪', '언제나'],
    ['sunflower', '경계의 숲', '낮에만'],
    ['moonflower', '경계의 숲 · 달그늘 늪', '밤에만'],
    ['tree', '경계의 숲', '언제나'],
    ['bigtree', '경계의 숲 서쪽', '언제나'],
    ['rock', '경계의 숲 · 달그늘 늪 · 광산', '언제나'],
    ['iron', '광산 · 균열 유적', '언제나'],
    ['crystal', '광산 3층~ · 균열 유적', '언제나'],
    ['gold', '광산 3층~ · 균열 유적', '언제나'],
    ['rift', '균열 유적', '언제나'],
    ['reed', '달그늘 늪', '언제나'],
    ['willow', '달그늘 늪', '언제나'],
    ['lotus', '달그늘 늪', '밤에만'],
    ['star', '황혼의 갈림길', '「유성우」 행사 밤'],
  ];
  // where / when for every creature
  const HUNT = [
    ['slime', '경계의 숲', '언제나', '고인 마력이 굳어 생긴 들슬라임. 생각도 말도 없는, 숲의 현상에 가깝다.'],
    ['slime_blue', '경계의 숲 · 달그늘 늪 · 광산 1~2층', '언제나', '수정 가루를 머금어 푸르게 굳은 들슬라임. 가끔 수정을 품고 있다.'],
    ['boar', '경계의 숲', '언제나 (낮에 더 많음)', '성질 급한 숲의 멧돼지. 돌진을 옆으로 피하자.'],
    ['bat', '광산 · 균열 유적', '언제나', '어둠 속을 펄럭이며 날아드는 박쥐.'],
    ['golem', '광산 3층~ · 균열 유적', '언제나', '광맥의 마력으로 움직이는 바위 덩어리. 내려찍기 전에 물러나자.'],
    ['shade', '광산 4층~ · 균열 유적 · 밤의 숲', '언제나', '균열에서 새어 나온 정체불명의 그림자. 사라졌다 나타난다.'],
    ['crystal_crab', '광산 3층~ · 균열의 잔향', '언제나', '수정을 등에 지고 다니는 게. 멀리서 수정 조각 세 발을 흩뿌린다. 쏘기 전에 집게를 치켜든다.'],
    ['shade_guard', '균열 유적 4층~ · 균열의 잔향', '언제나', '그림자가 옛 방패병의 형상을 빌렸다. 방패 쪽 공격은 튕겨 낸다 — 위아래나 등 뒤를 노리거나, 찌르고 난 빈틈에 베자.'],
    ['bogfrog', '달그늘 늪', '언제나 (낮에 더 많음)', '멀리서 훌쩍 뛰어드는 늪개구리.'],
    ['wisp', '달그늘 늪 · 균열의 잔향', '밤에만', '푸른 불꽃을 쏘는 떠도는 불씨.'],
    ['toadking', '달그늘 늪 한가운데', '처음 한 번 · 「붉은 달」 밤', '늪의 주인. 몸을 부풀려 덮치고 새끼 개구리를 부른다.', true],
    ['shade_knight', '균열 유적 5층 · 잔향 15·20층', '언제나', '그림자가 옛 기사의 형상을 빌렸다.', true],
    ['rift_heart', '균열 유적 10층', '언제나', '모든 그림자가 흘러나오는 균열의 심장.', true],
  ];
  const FISH = ['minnow', 'catfish', 'crab', 'eel', 'moontrout', 'ghostfish', 'goldcarp'];
  const MAPNAME = { crossroads: '갈림길 강', forest: '숲 연못', marsh: '달그늘 늪' };
  const TOOLNAME = { hand: '맨손', axe: '도끼', pick: '곡괭이' };

  const st = () => {
    const S = G.state;
    S.dex = S.dex || {};
    S.dex.gather = S.dex.gather || {};
    S.dex.hunt = S.dex.hunt || {};
    return S.dex;
  };

  // ---------- hooks ----------
  function init() {
    G.bus.on('enemyKilled', (e) => {
      if (!G.state || !e || !G.D.enemies[e.type]) return;
      const d = st();
      const first = !d.hunt[e.type];
      d.hunt[e.type] = (d.hunt[e.type] || 0) + 1;
      if (first) G.ui.toast(`📖 도감 등록 · ${e.d.name}`, 'dex');
    });
  }
  function gathered(type) {
    if (!G.state || !G.maps.NODE[type]) return;
    const d = st();
    const first = !d.gather[type];
    d.gather[type] = (d.gather[type] || 0) + 1;
    if (first) G.ui.toast(`📖 도감 등록 · ${G.maps.NODE[type].name}`, 'dex');
  }
  // ---------- sprites (cached data URLs, scaled x2) ----------
  const imgCache = {};
  function toURL(key, canvas, scale) {
    if (imgCache[key]) return imgCache[key];
    const s = scale || 2;
    const c = document.createElement('canvas');
    c.width = canvas.width * s; c.height = canvas.height * s;
    const x = c.getContext('2d'); x.imageSmoothingEnabled = false;
    x.drawImage(canvas, 0, 0, c.width, c.height);
    imgCache[key] = c.toDataURL();
    return imgCache[key];
  }
  function nodeSprite(type) {
    const N = G.maps.NODE[type];
    const fake = { type, alive: true, seed: 2, variant: 'normal' };
    const spr = type === 'tree' ? G.gfx.tree('normal', 2) : type === 'bigtree' ? G.gfx.tree('big', 2) : type === 'willow' ? G.gfx.tree('willow', 2)
      : type === 'sunflower' || type === 'moonflower' || type === 'lotus' || type === 'berry' ? G.gfx.bush(type, true) : N.sprite(fake);
    return toURL('n:' + type, spr, spr.height > 30 ? 1.5 : 2);
  }
  function enemySprite(type) {
    const d = G.D.enemies[type];
    const spr = type === 'rift_heart' ? G.gfx.riftHeart(0) : (G.gfx.enemyFrames(d.sprite, d.pal).right || [])[0];
    if (!spr) return '';
    return toURL('e:' + type, spr, spr.height > 28 ? 1.2 : 2);
  }

  // ---------- panel ----------
  // once an entry is discovered, every item it can give is shown by name (with drop chance)
  function dropsHtml(drops) {
    return drops.map(([it, a, b, ch]) => {
      const n = a === b ? `${a}` : `${a}~${b}`;
      const pct = ch >= 1 ? '' : ` <i>${Math.round(ch * 100)}%</i>`;
      return `<span class="dx-drop" title="${esc(G.D.items[it].desc || '')}">${G.ui.icon(it)}<b>${esc(G.D.items[it].name)}</b> ×${n}${pct}</span>`;
    }).join('');
  }
  function card({ known, img, name, sub, where, when, extra, drops, count, countLabel, boss }) {
    if (!known) {
      return `<div class="dx-card unk"><div class="dx-img"><img src="${img}" alt="" class="sil"></div><div class="dx-txt"><b>???</b><small>${esc(where)}</small><small class="dim">아직 발견하지 못했다</small></div></div>`;
    }
    return `<div class="dx-card ${boss ? 'boss' : ''}"><div class="dx-img"><img src="${img}" alt=""></div><div class="dx-txt"><b>${esc(name)}</b>${sub ? ` <small class="tag">${esc(sub)}</small>` : ''}
      <small>📍 ${esc(where)} · 🕒 ${esc(when)}</small>${extra ? `<small class="dim">${esc(extra)}</small>` : ''}
      ${drops ? `<div class="dx-drops">${drops}</div>` : ''}<small class="dx-cnt">${countLabel} ${count}회</small></div></div>`;
  }
  function render(tab) {
    const d = st(), S = G.state;
    let cards = '', got = 0, total = 0;
    if (tab === 'gather') {
      for (const [type, where, when] of GATHER) {
        const N = G.maps.NODE[type]; if (!N) continue;
        total++;
        const known = !!d.gather[type]; if (known) got++;
        const tool = N.tool === 'hand' ? '맨손' : (G.D.tools[N.tool] && G.D.tools[N.tool][Math.max(1, N.lvl || 1)]) || TOOLNAME[N.tool];
        cards += card({ known, img: nodeSprite(type), name: N.name, sub: tool, where, when, drops: dropsHtml(N.drops), count: d.gather[type] || 0, countLabel: '채집' });
      }
    } else if (tab === 'hunt') {
      for (const [type, where, when, desc, boss] of HUNT) {
        const E = G.D.enemies[type]; if (!E) continue;
        total++;
        const known = !!d.hunt[type]; if (known) got++;
        cards += card({ known, boss, img: enemySprite(type), name: E.name, sub: boss ? '보스' : `HP ${E.hp}`, where, when, extra: desc, drops: dropsHtml(E.drops), count: d.hunt[type] || 0, countLabel: '처치' });
      }
    } else {
      for (const id of FISH) {
        const it = G.D.items[id];
        total++;
        const known = !!(S.fishLog || {})[id]; if (known) got++;
        const spots = [];
        for (const mt in G.D.fishTables) {
          const t = G.D.fishTables[mt];
          const dd = t.day.some((e) => e[0] === id), nn = t.night.some((e) => e[0] === id);
          if (dd || nn) spots.push(`${MAPNAME[mt] || mt}${dd && nn ? '' : dd ? '(낮)' : '(밤)'}`);
        }
        cards += card({ known, img: G.ui.iconURL(id), name: it.name, sub: `${it.value}G`, where: spots.join(' · '), when: '', extra: it.desc, drops: '', count: (S.fishLog || {})[id] || 0, countLabel: '낚음' }).replace(' · 🕒 ', '');
      }
      if (!S.tools.rod) cards = '<div class="empty">낚싯대가 생기면 물가에서 E를 눌러 낚시할 수 있다.</div>' + cards;
    }
    const tabs = `<div class="tabs"><button class="${tab === 'gather' ? 'on' : ''}" data-dx="gather">🌿 채집</button><button class="${tab === 'hunt' ? 'on' : ''}" data-dx="hunt">⚔ 사냥</button><button class="${tab === 'fish' ? 'on' : ''}" data-dx="fish">🎣 낚시</button></div>`;
    return `${tabs}<p class="dx-prog">발견 <b>${got}</b> / ${total}${got === total ? ' — 완성! ✨' : ''}</p><div class="dx-grid">${cards}</div>`;
  }
  let tab = 'gather';
  function open(t) {
    if (!G.state) return;
    if (t) tab = t;
    const p = G.ui.openPanel('dex', '도감', render(tab), { cls: 'wide dexp' });
    const bind = () => p.querySelectorAll('[data-dx]').forEach((b) => (b.onclick = () => { tab = b.dataset.dx; G.audio.sfx('uiOpen'); G.ui.refreshPanel(p, render(tab)); bind(); }));
    bind();
    return p;
  }
  function progress() {
    const d = st();
    const g = GATHER.filter(([t]) => d.gather[t]).length, h = HUNT.filter(([t]) => d.hunt[t]).length, f = FISH.filter((k) => (G.state.fishLog || {})[k]).length;
    return { got: g + h + f, total: GATHER.length + HUNT.length + FISH.length };
  }

  // where can an item be found? derived from the same tables the dex shows
  function where(id) {
    const out = [];
    for (const [type, place, when] of GATHER) {
      const n = G.maps.NODE[type]; if (!n || !(n.drops || []).some((d) => d[0] === id && d[3] > 0)) continue;
      out.push(`${n.name}(${place}${when === '밤에만' || when === '낮에만' ? ', ' + when : ''})`);
    }
    for (const [type, place, , , boss] of HUNT) {
      const e = G.D.enemies[type]; if (!e || boss || !(e.drops || []).some((d) => d[0] === id && d[3] > 0)) continue;
      out.push(`${e.name}(${place})`);
    }
    if (FISH.includes(id)) out.push('낚시');
    return out.slice(0, 2).join(' · ');
  }
  return { init, open, gathered, progress, where, GATHER, HUNT, FISH };
})();
