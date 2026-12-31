// ============================================================
//  STORY — main quest, cutscenes, NPC relationships, events
// ============================================================
'use strict';
G.D.playerSpec = { skin: '#f2cca8', hair: '#5a3a2a', hairStyle: 'short', top: '#5a8a6a', apron: '#e8dcc0', bottom: '#4a3a2a', blush: true };

// ------------------------------------------------------------
//  Cutscene engine (async; game keeps rendering underneath)
// ------------------------------------------------------------
G.cutscene = {
  active: false,
  async run(fn) {
    if (this.active) return;
    this.active = true;
    G.input.clear();
    try { await fn(this); } catch (e) { console.error(e); G.ui.closeAll && G.ui.closeAll(); G.ui.fade(false, 0.3); }
    G.ui.hideDialog();
    this.active = false;
    G.input.clear();
  },
  say(who, text) { return G.ui.say(who, G.story.fmt(text)); },
  async lines(who, arr) { for (const t of arr) await this.say(who, t); },
  wait(s) { return new Promise((r) => setTimeout(r, s * 1000)); },
  fade(out, dur = 0.6) { return G.ui.fade(out, dur); },
  title(txt, sub) { return G.ui.bigTitle(G.story.fmt(txt), sub ? G.story.fmt(sub) : ''); },
  choose(prompt, opts) { return new Promise((res) => G.ui.choice(G.story.fmt(prompt), opts.map((o, i) => ({ label: G.story.fmt(o), fn: () => res(i) })), true)); },
  actor(id, spec, x, y, dir = 'down') {
    const a = G.shop.makeActor(spec, x, y);
    a.csId = id; a.dir = dir; a.speed = 46;
    G.world.actors.push(a);
    return a;
  },
  get(id) { return G.world.actors.find((a) => a.csId === id); },
  moveTo(id, x, y, wait = true) {
    const a = this.get(id); if (!a) return Promise.resolve();
    a.path = G.maps.findPath(G.world.map, a.x, a.y, x, y);
    if (!wait) return Promise.resolve();
    // safety: an actor that gets stuck (player in the way, odd geometry) is snapped to its goal
    const limit = Date.now() + 2500 + Math.hypot(x - a.x, y - a.y) / 46 * 1600;
    return new Promise((res) => { const iv = setInterval(() => {
      if (!a.path.length || !G.world.actors.includes(a)) { clearInterval(iv); res(); return; }
      if (Date.now() > limit) { a.x = x; a.y = y; a.path = []; clearInterval(iv); res(); }
    }, 50); });
  },
  face(id, dir) { const a = this.get(id); if (a) a.dir = dir; },
  bubble(id, kind, t = 1.5) { const a = id === 'me' ? G.world.player : this.get(id); if (a) { a.bubble = kind; a.bubbleT = t; } },
  clearActors() { G.world.actors = G.world.actors.filter((a) => !a.csId); },
};

G.story = (function () {
  const S = () => G.state;
  const fmt = (t) => { const n = G.state ? G.state.name : '주인장'; return String(t).replace(/\{name:([^}]+)\}/g, (_, pair) => G.josa(n, pair)).replace(/\{name\}/g, n); };
  const NAMES = { moka: '모카', me: null, narr: '' };
  const portraits = {};
  function portrait(who) {
    if (portraits[who]) return portraits[who];
    let url = null;
    if (who === 'moka') { const c = G.gfx.scaled(G.gfx.cat(0), 5); url = c.toDataURL(); }
    else if (who === 'me') url = G.gfx.portrait(G.D.playerSpec);
    else if (G.D.npcs[who]) url = G.gfx.portrait(G.D.npcs[who].spec);
    portraits[who] = url;
    return url;
  }
  function speakerName(who) {
    if (who === 'me') return G.state.name;
    if (who === 'moka') return '모카';
    if (G.D.npcs[who]) return G.D.npcs[who].name;
    return who || '';
  }

  // ------------------------------------------------------------
  //  Main quest steps
  // ------------------------------------------------------------
  // what is still missing for a story item, and where it comes from
  const WHERE = { moonflower: '밤의 숲', crystal: '광산 · 철 곡괭이', rift_shard: '균열 유적', gold: '광산 3층부터 · 철 곡괭이', wood: '숲', iron: '광산' };
  function needLine(id) {
    const r = G.D.recipeById[id]; if (!r) return '';
    const miss = Object.entries(r.need).filter(([k, n]) => G.inv.count(k) < n && WHERE[k]).map(([k, n]) => `${G.D.items[k].name} ${G.inv.count(k)}/${n}(${WHERE[k]})`);
    return miss.length ? ' — 부족: ' + miss.join(' · ') : ' — 재료 준비 완료!';
  }
  const STEPS = [
    { obj: '서쪽 「경계의 숲」에서 약초 4개, 슬라임 젤리 2개를 모으자', check: () => G.inv.count('herb') >= 4 && G.inv.count('jelly') >= 2,
      done: () => G.ui.toast('재료가 모였다! 가게로 돌아가 가마솥에서 물약을 만들자.', 'good') },
    { obj: '가게의 가마솥에서 회복 물약 2개를 만들자', check: () => (S().crafted.potion || 0) >= 2,
      done: () => { S().flags.visit_lea = true; G.ui.toast('진열대에 물약을 올려 두고, 계산대에서 낮 장사를 열자!', 'good'); } },
    { obj: '진열대에 물건을 올리고 계산대에서 낮 장사를 열자 (08~18시)', check: () => S().stats.sold >= 1, done: () => {} },
    { obj: '저녁이 되면 모카의 이야기를 듣자 (18시 이후)', check: () => S().flags.night_talk, done: () => { S().flags.visit_gor = true; } },
    { obj: '밤 장사를 열어 마족 손님에게 물건을 팔아 보자 (20~02시)', check: () => S().flags.night_sold, done: () => {} },
    { obj: '침대에서 잠을 자고 하루를 마무리하자', check: () => S().day >= 2, done: () => {} },
    { obj: '작업대에서 곡괭이를 만들어 북동쪽 광산을 열자 (나무 3, 돌 5)', check: () => S().tools.pick >= 1,
      done: () => { S().flags.mine_open = true; G.ui.banner('수정 광산 개방!', '갈림길 북동쪽'); } },
    { obj: '수정 광산 3층까지 내려가 보자', check: () => S().deepest.mine >= 3, done: () => {} },
    { obj: () => {
        const A = S().req.active, D = S().req.done;
        if (A.elin2) return `엘린에게 그림자 정수 3개를 가져다주자 (광산 4층부터 나오는 그림자 마물) ${G.inv.count('shadow')}/3`;
        if (A.elin1) return `엘린에게 수정 3개를 가져다주자 (광산 수정 바위 · 철 곡괭이 필요) ${G.inv.count('crystal')}/3`;
        return D.elin1 ? '엘린이 다음 조사를 부탁하러 올 거야 (낮 장사)' : '왕립 학자 엘린의 조사를 돕자 (낮 장사 때 찾아온다)';
      }, check: () => S().req.done.elin2, done: () => {} },
    { obj: () => '정화의 횃불을 만들어 동쪽 「균열 유적」을 열자' + needLine('purify_torch'), check: () => G.inv.count('purify_torch') >= 1,
      done: () => { S().flags.ruins_open = true; G.ui.banner('균열 유적 개방!', '갈림길 동쪽'); } },
    { obj: '유적 5층의 그림자 기사를 쓰러뜨리고, 바르그의 편지를 브람에게 전하자', check: () => S().flags.boss1 && S().flags.letters_done,
      done: () => { S().flags.raid_pending = true; S().flags.raid_day = S().day + 1; } },
    { obj: () => (S().day < (S().flags.raid_day || 0) ? '그림자 기사가 쓰러졌다. 오늘은 푹 쉬자… 균열이 심상치 않다' : '오늘 밤(19시 이후) 갈림길로 가서 그림자의 습격을 막아내자!'), check: () => S().flags.raid_done, done: () => {} },
    { obj: () => '작업대에서 「황혼의 등불」을 만들자' + needLine('twilight_lantern'), check: () => G.inv.count('twilight_lantern') >= 1, done: () => G.ui.toast('균열 유적 10층으로! 균열의 심장을 봉인하자.', 'good') },
    { obj: '균열 유적 10층, 「균열의 심장」을 봉인하자', check: () => S().flags.boss2, done: () => {} },
    { obj: '자유롭게 상점을 키우자! 황혼 시장(18~20시)이 열렸다', check: () => false, done: () => {} },
  ];
  function objective() { const st = STEPS[S().story.step]; return st ? (typeof st.obj === 'function' ? st.obj() : st.obj) : ''; }
  function checkSteps() {
    const st = STEPS[S().story.step];
    if (!st || G.cutscene.active) return;
    if (st.check()) {
      st.done();
      S().story.step++;
      G.audio.sfx('levelup');
      G.ui.questUpdate(objective());
    }
  }

  // ------------------------------------------------------------
  //  NPC relationship & requests
  // ------------------------------------------------------------
  function aff(id) { return S().aff[id] || 0; }
  function addAff(id, n) { S().aff[id] = G.U.clamp(aff(id) + n, 0, 10); }
  function availableRequest(id) {
    const st = S();
    for (const r of G.D.requests) {
      if (r.npc !== id || st.req.done[r.id] || st.req.active[r.id]) continue;
      if (r.minDay && st.day < r.minDay) continue;
      if (r.flag && !st.flags[r.flag]) continue;
      if (r.after && !st.req.done[r.after]) continue;
      if (r.minAff && aff(id) < r.minAff) continue;
      return r;
    }
    return null;
  }
  function activeRequests(id) { return Object.keys(S().req.active).map((k) => G.D.requestById[k] || null).filter((r) => r && (!id || r.npc === id)); }
  function canDeliver(r) { return (r.special === 'flag' ? !!S().flags[r.needFlag] : !r.special) && G.inv.has(r.need); }
  function hasBusiness(id) {
    if (S().flags['visit_' + id]) return true;
    if (availableRequest(id)) return true;
    if (activeRequests(id).some(canDeliver)) return true;
    if (id === 'bram' && G.inv.count('letter_varg')) return true;
    if (id === 'varg' && G.inv.count('letter_bram')) return true;
    return false;
  }
  function npcVisitCandidates(faction) {
    const out = [];
    for (const id in G.D.npcs) {
      const n = G.D.npcs[id];
      if (n.noVisit || (faction !== 'twilight' && n.faction !== faction)) continue;
      // who comes first: someone expected today, then anyone whose order is ready (so a finished
      // request never waits days), the one the main story is waiting on, then new requests
      const ready = activeRequests(id).some(canDeliver) || (id === 'bram' && G.inv.count('letter_varg')) || (id === 'varg' && G.inv.count('letter_bram'));
      const storyNeeds = id === 'elin' && S().story.step === 8;
      if (S().flags['visit_' + id]) out.push([0, id]);
      else if (!S().met[id]) continue;
      else if (ready || storyNeeds) out.push([1, id]);
      else if (hasBusiness(id)) out.push([2, id]);
      else if (Math.random() < 0.22) out.push([3, id]);
    }
    out.sort((a, b) => a[0] - b[0]);
    return out.map((o) => o[1]);
  }
  function accept(r) {
    S().req.active[r.id] = { day: S().day };
    if (r.special === 'letter') G.inv.add('letter_varg', 1, 1, true);
    G.ui.toast(`의뢰 수락: 「${r.title}」`, 'info');
    G.audio.sfx('uiOpen');
  }
  function grant(rw, npc) {
    if (rw.gold) { S().gold += rw.gold; G.audio.sfx('coin'); }
    if (rw.aff && npc) addAff(npc, rw.aff);
    if (rw.rep && npc) G.rep.add(G.D.npcs[npc].faction, rw.rep);
    if (rw.items) for (const id in rw.items) G.inv.add(id, rw.items[id], 1, true);
    if (rw.unlock) { S().flags[rw.unlock] = true; const rc = G.D.recipes.find((x) => x.unlock === rw.unlock); if (rc) G.ui.toast(`새 제작법: ${rc.name || G.D.items[rc.out].name}`, 'good'); }
  }
  async function deliver(r) {
    G.inv.takeAll(r.need);
    delete S().req.active[r.id];
    S().req.done[r.id] = true;
    await G.cutscene.lines(r.npc, r.done);
    grant(r.reward, r.npc);
    const bits = [];
    if (r.reward.gold) bits.push(`${r.reward.gold}G`);
    if (r.reward.aff) bits.push(`호감도 +${r.reward.aff}`);
    G.ui.toast(`의뢰 완료! 「${r.title}」 ${bits.join(', ')}`, 'good');
    if (r.id === 'nyx2') S().flags.nyx_dawn = S().day + 1;
  }

  // first-meeting intros
  const INTRO = {
    lea: [['lea', '실례합니다~! 여기 가게 맞죠? 문이 열려 있길래!'], ['lea', '나는 레아! 언젠가 마왕을 쓰러뜨릴 용사야! ...지금은 견습이지만.'], ['lea', '와, 새 주인장이구나? 미라 할머니는... 그렇구나. 할머니 물약 덕분에 몇 번이나 살았는데.'], ['me', '할머니 대신 {name:이/가} 가게를 이어받았어요. 잘 부탁해요.'], ['lea', '{name}! 좋은 이름이다. 앞으로 자주 올게!']],
    gor: [['', '문틀에 거대한 초록 손이 걸린다. 밀짚모자를 쓴 오크가 몸을 잔뜩 숙이며 들어온다.'], ['gor', '어이쿠, 문이 작네. 끙차...! 안녕, 들어가도 되지?'], ['gor', '놀라지 마! 난 고르. 녹턴 변두리에서 호박 농사를 짓는 오크야.'], ['gor', '미라 할머니 손주구나! 할머니는 우리 마을 꼬맹이들한테 늘 사탕을 나눠 주셨지.'], ['me', '(오크인데... 생각보다 훨씬 다정하다.)'], ['gor', '앞으로 잘 부탁해, 새 주인장! 으하하!']],
    bram: [['bram', '...이곳이 미라의 가게가 맞는가.'], ['bram', '나는 브람. 루멘 왕국 국경 수비대의 대장일세.'], ['bram', '미라에게는 신세를 많이 졌지. 전쟁 때도, 그 후에도.'], ['bram', '자네가 뒤를 잇는다니 다행이군. 수비대도 종종 들르겠네.'], ['bram', '...그리고 밤에는 이 근처를 돌아다니지 말게. 장막 너머엔 마족들이 있으니.'], ['me', '(...밤에 그 마족들에게 물건을 판다고는 말 못 하겠다.)']],
    varg: [['varg', '...킁킁. 미라의 냄새. 그리고 낯선 인간의 냄새.'], ['varg', '겁먹지 마라. 나는 바르그. 녹턴 늑대 일족의 장로다.'], ['varg', '미라는 우리 일족의 은인이었다. 그 은혜는 너에게도 이어질 것이다.'], ['varg', '하나 묻지. 낮에... 인간 기사들이 이곳에 오나?'], ['me', '국경 수비대장 브람 님이 가끔 오세요.'], ['varg', '...브람. 그 녀석, 아직 살아 있었군.'], ['varg', '...아니다. 그 이야기는 다음에 하지.']],
    nyx: [['nyx', '...저기. 여기, 밤에도 여는 가게 맞아?'], ['nyx', '나 닉스. 뱀파이어야. ...무섭지? 다들 그러던데.'], ['me', '전혀요. 어서 와요, 닉스.'], ['nyx', '...! 엄마가 여기 차가 맛있다고 했어. 미라 할머니가 끓여 줬대.'], ['nyx', '다음에... 또 와도 돼?']],
    toto: [['toto', '어머나! 미라 할머니 가게에 불이 켜졌길래 혹시나 했더니!'], ['toto', '난 토토. 낮의 길도 밤의 길도 오가는 떠돌이 여우 행상인이야. 할머니랑은 50년 지기 장사 친구지.'], ['me', '(꼬리가... 세 개다.)'], ['toto', '장날마다 이 노점에 올게. 귀한 제작법도, 다른 데선 못 구하는 재료도 있다구. 물건도 후하게 사 줄게!'], ['toto', '...할머니가 남긴 외상 장부? 무, 무슨 소리야! 자, 구경이나 해!']],
    elin: [['elin', '안녕하세요! 여기가 그 「갈림길의 가게」군요. 왕립 마법 학회의 엘린이라고 해요.'], ['elin', '최근 이 근방에서 이상한 마력 진동이 관측되어서 조사하러 왔어요.'], ['elin', '...혹시 최근에 땅이 흔들리는 걸 느끼지 않으셨나요?'], ['me', '광산 깊은 곳에서 보랏빛 빛을 봤어요.'], ['elin', '보랏빛...! 역시. 「균열」이에요. 30년 전 전쟁 직후 이 땅 아래 생겨난 마력의 상처.'], ['elin', '부탁드려요! 조사에 필요한 재료를 구해 주시면 사례는 확실히 할게요.']],
  };
  async function meet(id) {
    for (const [who, t] of INTRO[id] || []) await G.cutscene.say(who, t);
    S().met[id] = true; S().flags['met_' + id] = true; S().flags['visit_' + id] = false;
    if (!S().aff[id]) S().aff[id] = 1;
  }
  async function letterScene(id) {
    if (id === 'bram') {
      await G.cutscene.lines('bram', ['...이 필체는.', '바르그. 그 늑대 녀석인가.']);
      await G.cutscene.say('bram', '30년 전, 이 갈림길에서 나는 그 녀석과 싸웠네. 둘 다 피투성이였지.');
      await G.cutscene.say('bram', '그때 땅이 갈라지며 그림자가 처음 나타났어. 녀석이 나를 감싸고, 나는 녀석을 업고 도망쳤네.');
      await G.cutscene.say('bram', '전쟁이 끝나자 우리는 다시 적이 되었지. 각자의 땅으로 돌아가서... 30년을.');
      await G.cutscene.say('bram', '자네가 이 편지를 어떻게 받았는지는 묻지 않겠네. 미라도 그랬으니까.');
      await G.cutscene.say('bram', '...답장을 쓰겠네. 그 녀석에게 전해 주게.');
      G.inv.take('letter_varg', 1); G.inv.add('letter_bram', 1, 1, true); addAff('bram', 2);
    } else {
      await G.cutscene.say('', '바르그가 편지를 펼친다. 거친 발톱이 조심스럽게 종이를 쓸어내린다.');
      await G.cutscene.say('varg', '...하. 하하. 여전히 고지식한 문장이군.');
      await G.cutscene.say('varg', '「자네의 송곳니는 아직 날카로운가. 나의 검은 녹슬었다네. 다시 만난다면 술 한잔 하세.」');
      await G.cutscene.say('varg', '...늙은 늑대 눈에 먼지가 들어갔나 보군.');
      await G.cutscene.say('varg', '고맙다, 인간. 아니... {name}.');
      G.inv.take('letter_bram', 1); addAff('varg', 3);
      S().req.done.varg1 = true; delete S().req.active.varg1; S().flags.letters_done = true;
      G.rep.add('night', 4); G.rep.add('day', 2);
      G.ui.toast('의뢰 완료! 「옛 친구에게 보내는 편지」', 'good');
    }
  }

  // ------------------------------------------------------------
  //  board (generic requests)
  // ------------------------------------------------------------
  function refreshBoard(force) {
    const st = S();
    if (!force && st.day - st.board.refreshed < 2) return;
    st.board.refreshed = st.day;
    const r = G.U.rng(st.day * 977 + 3);
    const unlocked = (id) => { const rc = G.D.recipes.find((x) => x.out === id); return rc && (!rc.unlock || st.flags[rc.unlock]); };
    for (const f of ['day', 'night']) {
      st.board[f] = st.board[f].filter((b) => !b.done && b.expires >= st.day);
      while (st.board[f].length < 3) {
        const src = r.pick(G.D.boardPool[f]);
        const items = src.items.filter(unlocked);
        if (!items.length) { if (st.board[f].length) break; continue; }
        const item = r.pick(items);
        const it = G.D.items[item];
        const n = it.value > 140 ? 1 : it.value > 70 ? r.int(1, 2) : r.int(2, 4);
        const reward = Math.round(it.value * Math.max(it.taste[f], 0.8) * n * (1.35 + r() * 0.3));
        st.board[f].push({ uid: st.day + '_' + f + '_' + r.int(0, 99999), faction: f, from: src.from, item, n, reward, rep: 1 + n, expires: st.day + 3 });
      }
    }
  }

  // ------------------------------------------------------------
  //  Events & cutscenes
  // ------------------------------------------------------------
  async function intro() {
    await G.cutscene.run(async (cs) => {
      await G.ui.letter(fmt('사랑하는 {name}에게.\n\n이 편지를 읽고 있다면, 이 할미는 이제 긴 여행을 떠났겠구나.\n\n너에게 「황혼의 갈림길」에 있는 우리 가게를 남긴다.\n낡았지만, 아주 따뜻한 곳이란다.\n\n가게의 비밀은 모카가 알려 줄 거야.\n기억하렴. 낮의 손님도, 밤의 손님도 모두 소중한 손님이란다.\n\n— 미라 할머니가'));
      await cs.fade(false, 1.2);
      await cs.wait(0.4);
      await cs.say('', '오래된 나무 냄새. 먼지 쌓인 진열대. 할머니의 가게다.');
      if (G.world.moka) { G.world.moka.bubble = 'excl'; G.world.moka.bubbleT = 2; }
      await cs.say('moka', '드디어 왔구나, {name}. 미라의 손주.');
      await cs.say('me', '...고양이가 말을 했어?!');
      await cs.say('moka', '고양이가 말하는 게 그렇게 이상해? 난 모카. 이 가게의 수호 마수이자, 미라의 오랜 친구야.');
      await cs.say('moka', '보다시피 가게는 오래 문을 닫았어. 진열대는 텅 비었고, 금고엔 60골드뿐이지.');
      await cs.say('moka', '일단 팔 물건부터 만들어야겠지. 서쪽 「경계의 숲」에서 약초 4개, 슬라임 젤리 2개를 모아 와.');
      await cs.say('moka', '가마솥에 넣으면 회복 물약이 돼. 용사 녀석들이 아주 좋아하는 물건이지.');
      await cs.say('moka', '이동은 WASD나 방향키. 나머지는 필요할 때마다 내가 옆에서 알려 줄게. 노란 화살표를 따라가.');
      await cs.say('moka', '문은 아래쪽이야. 다녀와. 아, 숲의 들슬라임은 말랑해 보여도 부딪히면 아프니까 조심하고.');
      await cs.say('me', '슬라임이라… 밤손님 중에도 슬라임이 있으면 어떡하지?');
      await cs.say('moka', '걱정 마. 들슬라임은 숲에 고인 마력이 굳어서 생긴 거라 생각도 말도 없어. 마족이 아니라, 그냥 움직이는 젤리야.');
      await cs.say('moka', '오히려 밤손님들이 「숲 청소 고마워」 하고 인사할걸. 들슬라임이 너무 불어나면 마력이 흐려지거든.');
    });
    G.ui.questUpdate(objective());
  }

  async function nightTalk() {
    S().flags.night_talk = true;
    await G.cutscene.run(async (cs) => {
      await cs.say('moka', '해가 지는군. 자, {name}. 이제 이 가게의 진짜 비밀을 알려 줄게.');
      await cs.say('moka', '이 갈림길은 인간의 왕국 「루멘」과 마족의 땅 「녹턴」 사이, 딱 경계에 있어.');
      await cs.say('moka', '낮에는 태양의 결계 때문에 마족이 오지 못하고, 밤에는 「황혼의 장막」이 내려와 인간이 길을 잃지.');
      await cs.say('moka', '그래서 이 가게는 낮엔 인간에게, 밤엔 마족에게 물건을 팔아. 미라는 50년 동안 그렇게 해 왔어.');
      const c = await cs.choose('마족에게도 물건을...?', ['위험하지 않아?', '재밌겠다!']);
      if (c === 0) await cs.say('moka', '위험? 하하. 마족도 배고프고, 춥고, 아이들 간식을 걱정하는 이웃일 뿐이야. 인간이랑 똑같지.');
      else await cs.say('moka', '역시 미라의 손주네. 그 마음가짐이면 충분해.');
      await cs.say('moka', '다만... 양쪽 다 서로를 아직 무서워해. 30년 전 전쟁 때문이지. 그러니까 이건 우리끼리의 비밀이야.');
      await cs.say('moka', '밤 손님들은 취향이 좀 달라. 산딸기 잼이나 달빛 차처럼 달콤하고 향긋한 걸 좋아하지.');
      await cs.say('moka', '참, 가격은 손님 반응을 보며 조절해. 하트는 「너무 싸다」, 찡그린 얼굴은 「비싸다」, 화난 얼굴은 「바가지」라는 뜻이야.');
      await cs.say('moka', '손님 반응은 장부(L키)에 자동으로 기록돼. 밤 8시가 되면 계산대에서 장사를 열어 봐.');
    });
  }

  async function morningEvents() {
    const st = S();
    // day 2: mine hint
    if (st.day === 2 && !st.flags.r_pickaxe) {
      st.flags.r_pickaxe = true; st.flags.visit_bram = true; st.flags.visit_varg = true;
      await G.cutscene.run(async (cs) => {
        await cs.say('moka', st.stats && st.stats.sold > 0 ? '좋은 아침. 첫날 장사치고는 나쁘지 않았어.' : '좋은 아침. 어제는… 하나도 못 팔았더라? 괜찮아, 미라도 첫날은 그랬어.');
        await cs.say('moka', '슬슬 더 좋은 물건을 만들어야지. 북동쪽에 오래된 수정 광산이 있어. 철과 수정이 잔뜩 묻혀 있지.');
        await cs.say('moka', '입구가 낙석으로 막혀 있을 텐데, 곡괭이가 있으면 치울 수 있어. 작업대에서 만들어 봐. 나무 3개, 돌 5개.');
        await cs.say('moka', '돌은 숲의 바위를 깨면 나와. 맨손으로도 깨지긴 하는데... 손 조심하고.');
        await cs.say('moka', '그리고 가게 앞 「의뢰 게시판」도 확인해 봐. 낮의 의뢰와 밤의 의뢰가 같이 붙는 신기한 게시판이야.');
        await cs.say('moka', '장사 요령도 몇 가지. 같은 물건만 잔뜩 팔면 그날은 손님들이 흔하다고 값을 덜 쳐줘. 여러 가지를 골고루 만들어.');
        await cs.say('moka', '무기 옆에 방어구, 물약 옆에 음식처럼 어울리는 걸 나란히 놓으면 「세트」로 같이 사 가기도 하고.');
        await cs.say('moka', '머리 위에 주황 물음표가 뜬 손님은 망설이는 중이야. 가까이 가서 말을 걸어 봐. 취향이나 품질을 맞게 짚으면 사 갈 거야.');
      });
    }
    if (st.day >= 3 && !st.flags.visit_nyx_set) { st.flags.visit_nyx_set = true; st.flags.visit_nyx = true; }
    if (st.flags.tremor && !st.flags.tremor_talk) {
      st.flags.tremor_talk = true; st.flags.visit_elin = true;
      await G.cutscene.run(async (cs) => {
        await cs.say('moka', '...광산에서 지진을 겪었다고? 보랏빛 빛까지?');
        await cs.say('moka', '설마... 「균열」이 다시 깨어나는 건가. 30년 전, 전쟁이 끝날 무렵 이 땅 아래 생겨난 상처야.');
        await cs.say('moka', '거기서 기어 나오는 그림자들은 인간도 마족도 가리지 않고 덮쳤지. 미라가... 그걸 겨우 잠재웠는데.');
        await cs.say('moka', '조만간 누군가 이 일로 찾아올 것 같은 예감이 들어. 낮 장사 때 잘 지켜봐.');
      });
    }
    if (st.flags.nyx_dawn && st.flags.nyx_dawn <= st.day && !st.flags.nyx_dawn_done) {
      st.flags.nyx_dawn_done = true;
      await dawnScene();
    }
    await G.ext.morning();
    await G.decor.morning();
    if (st.flags.raid_pending && !st.flags.raid_warned && !st.flags.raid_done) {
      st.flags.raid_warned = true;
      await G.cutscene.run(async (cs) => {
        await cs.say('moka', '{name}, 일어나. 공기가 이상해. 그림자 기사가 쓰러진 뒤로 균열이 몸부림치고 있어.');
        await cs.say('moka', '오늘 밤... 그림자들이 갈림길로 몰려올 거야. 이 가게를 노리고.');
        await cs.say('moka', '낮과 밤이 만나는 이곳이 균열에겐 눈엣가시거든. 준비해. 물약도 챙기고.');
      });
    }
  }

  async function dawnScene() {
    await G.cutscene.run(async (cs) => {
      await G.game.changeMap('crossroads', 280, 230, true);
      const p = G.world.player; p.dir = 'up';
      cs.actor('nyx', Object.assign({}, G.D.npcs.nyx.spec, { cape: true, capeCol: '#5a4a9a', hat: 'hood', hatCol: '#5a4a9a' }), 300, 236, 'up');
      await cs.fade(false, 1);
      await cs.say('nyx', '{name}! 왔구나... 저기 봐. 하늘이 분홍색이 됐어.');
      await cs.say('', '산 너머로 해가 떠오른다. 햇빛가리개 망토 아래, 닉스의 붉은 눈이 반짝인다.');
      await cs.say('nyx', '...따뜻해. 이게 해구나. 책에서 본 것보다 훨씬... 훨씬 예뻐.');
      await cs.say('nyx', '고마워, {name}. 나 오늘 이거 평생 기억할 거야.');
      cs.actor('lea', G.D.npcs.lea.spec, 140, 240, 'right');
      await cs.moveTo('lea', 250, 240);
      if (S().flags.raid_done) {
        // they already became friends on the night of the raid
        await cs.say('lea', '닉스! 진짜 해 보러 나왔구나! 어때, 어때?');
        cs.bubble('nyx', 'heart', 1.5);
        await cs.say('nyx', '...눈부셔. 그래도 좋아.');
        await cs.say('lea', '그 망토 덕분이지? 다음엔 같이 아침 시장 구경 가자! 또 봐~!');
        await cs.moveTo('lea', 140, 240);
        await cs.say('nyx', '...아침에도 친구가 있어. 이상하고, 좋다.');
      } else {
        await cs.say('lea', '어? 아침 일찍부터 손님이야? 안녕! 난 레아야!');
        cs.bubble('nyx', 'excl', 1.5);
        await cs.say('nyx', '...아, 안녕.');
        await cs.say('lea', '망토 예쁘다! 보라색 잘 어울려. 또 봐~!');
        await cs.moveTo('lea', 140, 240);
        await cs.say('nyx', '...인간이, 나한테 인사해 줬어.');
      }
      await cs.say('nyx', '이제 집에 갈게. 밤에 봐, {name}!');
      cs.clearActors();
    });
    addAff('nyx', 2);
  }

  async function tremor() {
    S().flags.tremor = true;
    await G.cutscene.run(async (cs) => {
      G.audio.sfx('quake'); G.game.shake(5, 1.6);
      await cs.wait(1.2);
      await cs.say('', '...!? 땅이 흔들린다! 깊은 곳에서 무언가 울부짖는 소리가 들린다.');
      await cs.say('', '벽 틈으로 보랏빛 빛이 새어 나왔다가, 이내 사라진다.');
      await cs.say('me', '이건... 대체 뭐지? 집에 가면 모카에게 물어봐야겠다.');
    });
  }

  async function ruinsOpenScene() {
    await G.cutscene.run(async (cs) => {
      await cs.say('moka', '정화의 횃불... 미라가 쓰던 것과 똑같네.');
      await cs.say('moka', '동쪽 유적의 문이 열릴 거야. 하지만 조심해. 안쪽은 그림자의 소굴이야.');
      await cs.say('moka', '5층 즈음에 강한 기운이 느껴져. 그림자 기사... 30년 전에도 있던 녀석이야.');
    });
  }

  // ---- raid on the crossroads ----
  let raid = null;
  function raidTick(dt) {
    const st = S();
    if (!st.flags.raid_pending || st.flags.raid_done || st.day < (st.flags.raid_day || 0)) return;
    if (G.world.map.type !== 'crossroads' || G.time.abs() < 19 * 60 || G.cutscene.active) return;
    if (!raid) {
      raid = { wave: 0, killed: 0, total: 15, waves: [4, 5, 6], next: 0 };
      G.world.enemies = [];
      G.cutscene.run(async (cs) => {
        G.audio.sfx('quake'); G.game.shake(4, 1.2);
        await cs.say('', '갈림길의 공기가 차갑게 얼어붙는다... 땅의 틈에서 검은 그림자들이 기어 나온다!');
        await cs.say('moka', '{name}! 그림자들이 가게를 노리고 있어! 막아!');
        G.audio.playMusic('boss');
        spawnWave();
      });
      return;
    }
    if (G.cutscene.active) return;
    const alive = G.world.enemies.filter((e) => e.alive).length;
    if (alive === 0 && raid.wave > 0) {
      if (raid.wave < raid.waves.length) spawnWave();
      else if (!raid.ending) { raid.ending = true; reconciliation(); }
    }
  }
  function spawnWave() {
    const n = raid.waves[raid.wave++];
    const pts = [[120, 240], [440, 240], [280, 300], [500, 200], [80, 300], [400, 300]];
    for (let i = 0; i < n; i++) {
      const [x, y] = pts[i % pts.length];
      const e = G.ent.makeEnemy('shade', x + Math.random() * 30 - 15, y + Math.random() * 16 - 8);
      e.state = 'appear'; e.t = 0.6;
      G.world.enemies.push(e);
      G.ent.burst(e.x, e.y - 8, ['#6a3aa0', '#c070ff', '#2a1a3e'], 10);
    }
    G.ui.toast(`그림자의 습격! (${raid.wave}/${raid.waves.length} 파)`, 'warn');
  }
  G.bus.on('playerFaint', () => { raid = null; });
  function raidActive() { return !!raid && G.world.map.type === 'crossroads' && !S().flags.raid_done; }

  async function reconciliation() {
    await G.cutscene.run(async (cs) => {
      const p = G.world.player;
      p.x = 280; p.y = 236; p.dir = 'down';
      G.audio.playMusic('night');
      await cs.wait(0.6);
      cs.actor('bram', G.D.npcs.bram.spec, 150, 300, 'up');
      cs.actor('lea', G.D.npcs.lea.spec, 140, 320, 'up');
      cs.moveTo('lea', 230, 262, false);
      await cs.moveTo('bram', 250, 250);
      await cs.say('bram', '{name}! 무사한가! 그림자 떼가 이쪽으로 향하는 걸 보고 달려왔네—');
      cs.actor('varg', G.D.npcs.varg.spec, 496, 60, 'down');
      cs.actor('nyx', G.D.npcs.nyx.spec, 480, 40, 'down');
      cs.actor('gor', G.D.npcs.gor.spec, 516, 40, 'down');
      cs.moveTo('nyx', 300, 250, false); cs.moveTo('gor', 330, 252, false);
      await cs.moveTo('varg', 316, 236);
      cs.face('bram', 'right'); cs.face('varg', 'left');
      await cs.say('bram', '...바르그.');
      await cs.say('varg', '브람. 30년 만이군.');
      cs.bubble('lea', 'excl');
      await cs.say('lea', '마, 마족...!? 다들 물러서! 내가 상대해 주겠어!');
      cs.bubble('nyx', 'excl');
      await cs.say('nyx', '...{name}!');
      await cs.say('gor', '워워, 워워! 싸우러 온 거 아니야! 우리도 그림자 때문에 달려온 거라고!');
      const c = await cs.choose('모두의 시선이 {name}에게 모인다.', ['모두 제 가게의 소중한 손님이에요.', '싸우지 마세요. 진짜 적은 그림자예요.']);
      if (c === 0) await cs.say('me', '여기 있는 모두가 제 가게의 소중한 손님이에요. 낮에도, 밤에도. 할머니도 그랬어요.');
      else await cs.say('me', '싸우지 마세요! 오늘 밤 가게를 노린 건 그림자예요. 인간도 마족도 아니라고요.');
      cs.actor('elin', G.D.npcs.elin.spec, 140, 240, 'right');
      await cs.moveTo('elin', 220, 240);
      await cs.say('elin', '그 말이 맞아요! 헉, 헉... 제 연구 결과예요. 균열은 낮과 밤이 「갈라질수록」 커져요.');
      await cs.say('elin', '지금 여기서 싸우면 그림자만 좋아할 거예요!');
      await cs.say('', '긴 침묵. 브람이 천천히 검을 칼집에 넣는다.');
      await cs.say('bram', '...미라가 50년간 지킨 게 이거였나.');
      await cs.say('varg', '흥. 녹슨 검이라더니. 아까 그림자 베는 솜씨, 아직 쓸 만하더군.');
      await cs.say('bram', '자네 송곳니도 여전하던걸. ...술은 내가 사지.');
      cs.face('lea', 'right'); cs.face('nyx', 'left');
      if (S().flags.nyx_dawn_done) {
        await cs.say('lea', '...너, 혹시 그때 새벽에 만난 망토 쓴 애?');
        await cs.say('nyx', '...응. 레아, 맞지?');
        await cs.say('lea', '마족이었구나! 그럼... 친구 하자! 용사랑 뱀파이어가 친구면 멋있잖아!');
      } else {
        // they have never met: no dawn scene to remember
        await cs.say('lea', '...너도 그림자랑 싸우러 온 거야? 그렇게 작은데?');
        await cs.say('nyx', '...나도 이 가게 손님이야. 지키고 싶었어. 나 닉스.');
        await cs.say('lea', '닉스! 난 레아! 그럼... 친구 하자! 용사랑 뱀파이어가 친구면 멋있잖아!');
      }
      await cs.say('elin', '균열을 봉인할 방법이 있어요. 고대 기록에 따르면, 낮과 밤의 「맹세」를 함께 담은 등불이 필요해요.');
      await cs.say('bram', '맹세라면...');
      await cs.say('', '브람이 가슴에 단 낡은 문장을 떼어 내민다.');
      await cs.say('bram', '이 문장을 쓰게. 30년간 지켜 온 기사의 맹세일세.');
      await cs.say('varg', '그렇다면 이것도 가져가라. 늑대 일족의 보물, 달의 송곳니다.');
      G.inv.add('crest', 1, 1, true); G.inv.add('moonfang', 1, 1, true);
      await cs.say('elin', '나머지는 균열 조각 3개, 수정 3개, 금광석 2개... {name}님이라면 작업대에서 만들 수 있을 거예요!');
      await cs.say('gor', '다 같이 돕자! 우리 마을 호박도 보탤게! ...아, 호박은 필요 없나?');
      await cs.say('moka', '...미라. 보고 있어? 네 손주가 해냈어.');
      cs.clearActors();
    });
    S().flags.raid_done = true; S().flags.r_lantern = true; S().flags.r_tier3 = true;
    G.ui.toast('새 제작법: 황혼의 등불, 3단계 도구', 'good');
    raid = null;
    G.rep.add('day', 10); G.rep.add('night', 10);
    for (const id of ['bram', 'varg', 'lea', 'nyx', 'gor', 'elin']) addAff(id, 1);
    G.game.updateMusic();
  }

  async function ending() {
    S().flags.boss2 = true;
    await G.cutscene.run(async (cs) => {
      await cs.wait(1.2);
      await cs.say('', '균열의 심장이 산산이 부서지며 빛이 터져 나온다.');
      await cs.say('', '황혼의 등불이 따스한 주홍빛으로 타오른다. 낮의 금빛과 밤의 은빛이 하나로 섞인다.');
      await cs.say('', '보랏빛 틈이... 천천히, 닫혀 간다.');
      await cs.fade(true, 1.5);
      await cs.title('그리고, 몇 주 뒤...', '');
      S().time = 18 * 60; S().day += 1;
      G.inv.take('twilight_lantern', 1);
      await G.game.changeMap('crossroads', 280, 230, true);
      G.world.festival = true;
      G.audio.playMusic('festival');
      // crowd
      const r = G.U.rng(42);
      for (let i = 0; i < 16; i++) {
        const pool = i % 2 ? G.D.customerTypes.night : G.D.customerTypes.day;
        const t = r.pick(pool);
        const a = cs.actor('crowd' + i, t.gen(r), 100 + r() * 480, 230 + r() * 40, r.pick(['down', 'left', 'right']));
        a.bubble = r.pick(['music', 'heart', 'happy']); a.bubbleT = 999;
      }
      const P = { bram: [240, 250], varg: [262, 250], lea: [318, 250], nyx: [338, 250], gor: [380, 246], elin: [200, 248] };
      for (const id in P) cs.actor(id, G.D.npcs[id].spec, P[id][0], P[id][1], 'down');
      cs.face('bram', 'right'); cs.face('varg', 'left'); cs.face('lea', 'right'); cs.face('nyx', 'left');
      await cs.fade(false, 1.5);
      await cs.say('moka', '보여, {name}? 낮의 손님과 밤의 손님이 같은 거리에 서 있어.');
      await cs.say('gor', '호박 수프 나눠 먹어! 인간 꼬맹이들도 이리 와! 으하하!');
      await cs.say('lea', '닉스! 이쪽 봐, 해 질 녘 하늘이야!');
      await cs.say('nyx', '...예쁘다. 해가 지는 것도, 이렇게 예쁜 거였구나.');
      await cs.say('bram', '자, 바르그. 약속한 술일세.');
      await cs.say('varg', '30년 묵힌 약속이군. 한 잔으로는 모자라겠어.');
      await cs.say('elin', '공식 기록에 남길 거예요. 「황혼의 갈림길 협정」. 증인 겸 중재자는 상점 주인 {name}!');
      await cs.say('moka', '이제 이 가게는 비밀이 아니야. 황혼 무렵, 낮과 밤의 손님이 함께 오는 「황혼 시장」...');
      await cs.say('moka', '열어 볼래? 미라가 늘 꿈꾸던 가게야.');
      await cs.say('me', '물론이지. 여기는 「황혼상점」이니까.');
      await G.ui.credits();
      cs.clearActors();
      G.world.festival = false;
    });
    S().flags.ending_done = true;
    S().story.step = STEPS.length - 1;
    G.ui.banner('황혼 시장 개방!', '매일 18~20시, 낮과 밤의 손님이 함께 찾아옵니다');
    G.ui.questUpdate(objective());
    G.game.updateMusic();
    G.saveGame();
  }

  // periodic checks
  let tAcc = 0;
  // the shopkeeper toughens up as the adventures get harder (max HP 10 → 20 over the story)
  const GROWTH = [
    ['hp_mine3', () => S().deepest.mine >= 3, '광산 깊이 들어가 보니 몸이 단단해졌다'],
    ['hp_mine6', () => S().deepest.mine >= 6, '광산 밑바닥까지 다녀왔다'],
    ['hp_ruins', () => !!S().flags.ruins_open, '유적에 들어갈 각오가 섰다'],
    ['hp_boss1', () => !!S().flags.boss1, '그림자 기사를 이겨 냈다'],
    ['hp_raid', () => !!S().flags.raid_done, '갈림길을 지켜 냈다'],
  ];
  function growth() {
    const st = S();
    for (const [k, cond, why] of GROWTH) if (!st.flags[k] && cond()) {
      st.flags[k] = true; st.maxHp = Math.min(99, st.maxHp + 2); st.hp = Math.min(st.maxHp, st.hp + 2);
      G.ui.toast(`${why} — 최대 HP +2 (${st.maxHp})`, 'good');
    }
  }
  function tick(dt) {
    tAcc += dt;
    raidTick(dt);
    if (tAcc < 0.5) return;
    tAcc = 0;
    checkSteps();
    growth();
    const st = S();
    if (!G.cutscene.active && st.story.step === 3 && !st.flags.night_talk && G.time.abs() >= 18 * 60 && (G.world.map.type === 'shop' || G.world.map.type === 'crossroads')) nightTalk();
  }

  G.bus.on('sale', (s) => { if (s.faction === 'night') S().flags.night_sold = true; });
  G.bus.on('mapEnter', (m) => {
    if (m.type === 'mine' && m.floor >= 3 && !S().flags.tremor) setTimeout(() => tremor(), 900);
  });
  G.bus.on('crafted', (id) => { if (id === 'purify_torch') setTimeout(() => ruinsOpenScene(), 300); });
  G.bus.on('enemyKilled', (e) => {
    if (e.type === 'shade_knight') { S().flags.boss1 = true; G.ui.banner('그림자 기사 격파!', '더 깊은 곳으로 내려가는 길이 열렸다'); G.game.revealLadder(); }
    if (e.type === 'rift_heart') { setTimeout(() => ending(), 1200); }
  });

  return { fmt, portrait, speakerName, objective, checkSteps, aff, addAff, availableRequest, activeRequests, canDeliver, hasBusiness, npcVisitCandidates, accept, deliver, grant, meet, letterScene, refreshBoard, intro, morningEvents, tick, raidActive, STEPS };
})();
