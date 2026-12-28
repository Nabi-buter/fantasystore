// ============================================================
//  Achievements (업적) — long-term goals across shopkeeping, crafting,
//  adventuring and friendships. Ids are stable (future store integration).
//  Stored in S.ach = { id: dayEarned }. Checked on game events + a slow tick.
// ============================================================
'use strict';
G.ach = (function () {
  const esc = G.U.esc;
  const S = () => G.state;
  const F = (k) => !!(S().flags || {})[k];
  const dexAll = (kind) => { const L = kind === 'gather' ? G.dex.GATHER : G.dex.HUNT; const d = S().dex[kind] || {}; return L.every(([t]) => d[t]); };
  const fishN = () => G.dex.FISH.filter((k) => (S().fishLog || {})[k]).length;
  const maxAff = () => Math.max(0, ...Object.values(S().aff || {}).map((v) => +v || 0));

  // [id, icon, name, description, check, hidden?]
  const LIST = [
    ['first_sale', '🪙', '첫 손님', '처음으로 물건을 팔았다.', (s) => s.stats.sold >= 1],
    ['first_night', '🌙', '밤의 단골', '처음으로 밤 손님에게 물건을 팔았다.', () => F('ach_night_sale')],
    ['both_sides', '🌗', '황혼의 저울', '같은 날 낮 손님과 밤 손님 모두에게 팔았다.', () => F('ach_both')],
    ['sales_100', '📦', '바쁜 계산대', '물건을 100개 팔았다.', (s) => s.stats.sold >= 100],
    ['sales_500', '🏪', '거리의 명물', '물건을 500개 팔았다.', (s) => s.stats.sold >= 500],
    ['earn_2000', '💰', '두둑한 금고', '판매 수입 누적 2,000G.', (s) => s.stats.earned >= 2000],
    ['earn_20000', '👑', '황혼의 거상', '판매 수입 누적 20,000G.', (s) => s.stats.earned >= 20000],
    ['rank_max', '⭐', '전설의 황혼상점', '상점 등급을 최고로 올렸다.', () => G.rep.rank() >= G.D.ranks.length - 1],
    ['craft_50', '🔨', '손에 익은 솜씨', '물건을 50번 만들었다.', (s) => s.stats.crafted >= 50],
    ['craft_perfect', '✨', '완벽한 한 솥', '★★★ 품질 물건을 처음 만들었다.', () => F('ach_perfect')],
    ['gather_300', '🌿', '부지런한 손', '재료를 300번 채집했다.', (s) => s.stats.gathered >= 300],
    ['kills_100', '⚔', '숲의 수호자', '마물과 그림자를 100번 물리쳤다.', (s) => s.stats.kills >= 100],
    ['mine_bottom', '⛏', '광맥의 밑바닥', '수정 광산 6층에 도착했다.', (s) => s.deepest.mine >= 6],
    ['toad_down', '🐸', '늪의 왕을 넘어', '늪의 왕 두꺼비를 쓰러뜨렸다.', () => F('toad_down')],
    ['ending', '🏮', '황혼 축제', '균열의 심장을 봉인하고 축제를 열었다.', () => F('ending_done')],
    ['echo_20', '🌀', '잔향의 끝', '균열의 잔향 20층을 정복했다.', (s) => s.deepest.ruins >= 20, true],
    ['fish_all', '🎣', '물가의 박사', '물고기 7종을 모두 낚았다.', () => fishN() >= G.dex.FISH.length],
    ['gold_carp', '🐟', '전설의 비늘', '황금 잉어를 낚았다.', (s) => !!(s.fishLog || {}).goldcarp, true],
    ['dex_gather', '📗', '채집 도감 완성', '채집 도감을 모두 채웠다.', () => dexAll('gather')],
    ['dex_hunt', '📕', '사냥 도감 완성', '사냥 도감을 모두 채웠다.', () => dexAll('hunt')],
    ['cozy', '🛋', '머물고 싶은 가게', '낮과 밤 분위기를 모두 ★4 이상으로 꾸몄다.', () => G.decor.stars('day') >= 4 && G.decor.stars('night') >= 4],
    ['best_friend', '💞', '둘도 없는 사이', '누군가와 친밀도 10을 달성했다.', () => maxAff() >= 10],
    ['regulars_5', '☕', '늘 오던 그 손님', '단골 손님이 5명이 되었다.', (s) => (s.regulars || []).length >= 5],
    ['tales_3', '📜', '세 사람의 이야기', '단골 손님 세 명의 이야기를 끝까지 들었다.', (s) => (s.regulars || []).filter((r) => (r.story || 0) >= 3).length >= 3],
    ['meet_3', '🌇', '황혼의 다리', '황혼 시장에서 낮과 밤의 단골이 만나는 장면을 세 번 보았다.', (s) => Object.keys(s.meets || {}).length >= 3],
    ['meet_all', '🏮', '모두의 황혼', '황혼 시장의 특별한 만남 일곱 가지를 모두 보았다.', (s) => Object.keys(s.meets || {}).length >= 7, true],
    ['pitch_10', '🗣', '말솜씨 좋은 사장님', '망설이는 손님을 10번 설득했다.', (s) => (s.stats.pitches || 0) >= 10],
    ['set_10', '🎁', '세트 진열의 달인', '세트 진열로 물건을 10번 함께 팔았다.', (s) => (s.stats.sets || 0) >= 10],
    ['favor_10', '🤝', '믿음직한 사장님', '단골 손님의 부탁을 10번 들어주었다.', (s) => (s.stats.favors || 0) >= 10],
    ['toto_friend', '🦊', '오랜 친구의 친구', '떠돌이 행상인 토토와 친구가 되었다.', () => F('toto_friend')],
    ['day_30', '📅', '한 달의 장부', '30일째 아침을 맞았다.', (s) => s.day >= 30],
  ];
  const byId = {}; LIST.forEach((a) => (byId[a[0]] = a));

  function store() { const s = S(); if (!s.ach || typeof s.ach !== 'object') s.ach = {}; return s.ach; }
  function unlock(id, quiet) {
    const a = byId[id], st = store();
    if (!a || st[id]) return false;
    st[id] = S().day;
    if (!quiet) {
      G.ui.toast(`🏆 업적 달성 — ${a[2]}`, 'quest');
      G.audio.sfx('heart');
    }
    return true;
  }
  function check(quiet) {
    if (!G.state || G.game.mode !== 'play') return;
    const s = S(), got = [];
    for (const a of LIST) {
      if (store()[a[0]]) continue;
      let ok = false;
      try { ok = !!a[4](s); } catch (e) { ok = false; }
      if (ok) got.push(a[0]);
    }
    // several at once (e.g. an older save) -> one summary toast instead of a flood
    if (got.length > 2 && !quiet) { got.forEach((id) => unlock(id, true)); G.ui.toast(`🏆 업적 ${got.length}개 달성! (일지 Q → 업적 보기)`, 'quest'); G.audio.sfx('heart'); }
    else got.forEach((id) => unlock(id, quiet));
  }

  let soon = 0;
  const later = () => { clearTimeout(soon); soon = setTimeout(() => check(false), 400); };
  function init() {
    G.bus.on('sale', (e) => {
      const f = S().flags, t = S().today;
      if (e && e.faction === 'night') { f.ach_night_sale = true; t.soldNight = true; }
      if (e && e.faction === 'day') t.soldDay = true;
      if (t.soldDay && t.soldNight) f.ach_both = true;
      later();
    });
    G.bus.on('crafted', (id, q) => { if (q === 3) S().flags.ach_perfect = true; later(); });
    for (const ev of ['twilightMeet', 'regularStory', 'favorDone', 'enemyKilled', 'fished', 'rankup', 'mapEnter', 'shopClose', 'inv', 'equip']) G.bus.on(ev, later);
    setInterval(() => check(false), 5000);
  }

  function progress() { const st = store(); return { got: LIST.filter((a) => st[a[0]]).length, total: LIST.length }; }

  function open() {
    const st = store(), pr = progress();
    const cards = LIST.map(([id, ic, name, desc, , hidden]) => {
      const got = !!st[id];
      if (!got && hidden) return `<div class="ac-card lock"><div class="ac-ic">❔</div><div><b>숨겨진 업적</b><p>아직 모른다. 이야기가 끝난 뒤에도 갈 곳이 있을지도…</p></div></div>`;
      return `<div class="ac-card ${got ? 'got' : 'lock'}"><div class="ac-ic">${got ? ic : '🔒'}</div><div><b>${esc(name)}</b><p>${esc(desc)}</p>${got ? `<small>${+st[id]}일째 달성</small>` : ''}</div></div>`;
    }).join('');
    G.ui.openPanel('ach', '업적', `<div class="ac-top">달성 <b>${pr.got}</b> / ${pr.total}</div><div class="ac-grid">${cards}</div>`, { cls: 'wide achp' });
  }

  return { init, check, open, progress, unlock, LIST };
})();
