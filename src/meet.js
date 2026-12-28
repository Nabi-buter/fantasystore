// ============================================================
//  Twilight-market meetings (황혼 시장의 만남) — after the ending, the
//  shop opens 18–20h for both sides at once. Now and then a day regular
//  and a night regular walk in together and talk in front of the shelves.
//  Seven special pairs continue the regulars' own stories; any other pair
//  gets a short first-meeting scene. Lines: ['a' day | 'b' night | 'me' | 'moka', text]
// ============================================================
'use strict';
G.meet = (function () {
  const PAIRS = [
    { id: 'knight_wolf', a: 'knight', b: 'werewolf', title: '그날 밤의 말', lines: [
      ['a', '…그대로군. 그날 밤 내 말을 붙잡아 준 늑대인간.'], ['b', '기사 양반. 말은 괜찮아?'],
      ['a', '다리를 절지 않고 달리오. 덕분이오.'], ['b', '…보름달 뜨는 날만 피해서 같이 순찰 돌까? 길눈은 내가 밝아.'],
      ['a', '기사단장께 뭐라 보고할지는 모르겠으나, 좋소.'], ['me', '(두 사람이 같은 꼬치를 사 갔다.)']] },
    { id: 'fisher_lizard', a: 'fisher', b: 'lizard', title: '낚시 대회 준비', lines: [
      ['a', '친구! 대회 날짜 정했어요. 다음 보름, 달그늘 늪!'], ['b', '…좋다. 미끼는 내가. 너는 사람들.'],
      ['a', '사장님, 상품으로 쓸 낚싯대 하나 봐 둘게요!'], ['b', '{p}도 와라. 심판이다.'], ['moka', '심판은 생선을 먹으면 안 된다냥. …그럼 난 빠질게.']] },
    { id: 'child_demon', a: 'child', b: 'demon', title: '뿔 달린 언니', lines: [
      ['a', '언니다! 뿔 달린 언니!'], ['b', '…쉿, 꼬마야. 나는 마왕군 백전노장이란다. 언니가 아니라.'],
      ['a', '그래도 어제 술래잡기 해 줬잖아요.'], ['b', '……그건 작전 훈련이었다.'],
      ['moka', '얼굴 빨개졌다냥.'], ['b', '상점 주인! 이 아이한테 제일 단 걸로. 내가 낸다.']] },
    { id: 'villager_goblin', a: 'villager', b: 'goblin', title: '산딸기 답례', lines: [
      ['a', '혹시 우리 애한테 산딸기 나눠 준 고블린이 너니?'], ['b', '키…킥? 혼나는 거야?'],
      ['a', '아니, 고맙다고. 이건 우리 집 빵이야. 갓 구운 거.'], ['b', '…인간 빵, 처음 먹어 봐. 따뜻해.'],
      ['me', '(고블린이 빵을 반으로 나눠 주머니에 넣었다. 동생 몫이라고 한다.)']] },
    { id: 'merchant_orc', a: 'merchant', b: 'orc', title: '장사꾼과 첫 손님', lines: [
      ['a', '어머, 우리 가게 첫 밤 손님!'], ['b', '흐음. 네 가게 칼, 좋았다. 그런데 비싸다.'],
      ['a', '단골 할인 해 드릴게요. {p} 씨한테 배운 거예요.'], ['b', '…그럼 동료들도 데려가겠다. 다섯 명.'],
      ['a', '다섯 명?! 사장님, 저 오늘부터 밤에도 문 열게요!']] },
    { id: 'mage_vampire', a: 'mage', b: 'vampire', title: '백 년 전의 마탑', lines: [
      ['a', '혹시… 백 년 전 마탑 기록에 나오는 「황혼의 연구자」가 당신인가요?'], ['b', '…그렇게 불린 적도 있지. 오래전 일이야.'],
      ['a', '당신 논문이 금서가 됐어요. 저주를 받은 사람이 쓴 거라고. 그런데 제 논문이랑 결론이 같아요!'],
      ['b', '그럼 이번엔 금서가 되지 않게 해. 해가 지기 전에 와서 얘기하지, 이 가게에서.'], ['me', '(뱀파이어가 처음으로 낮 손님 앞에서 웃었다.)']] },
    { id: 'adventurer_harpy', a: 'adventurer', b: 'harpy', title: '합격 통지서', lines: [
      ['b', '어! 너, 합격 통지서 받은 애지? 그거 내가 배달했어!'], ['a', '그 편지 당신이 가져다준 거예요?! 창문에 리본 달아 둔 보람이 있네요!'],
      ['b', '첫 의뢰 나가면 편지해. 어디든 날아갈게.'], ['a', '그럼 첫 편지는 사장님 앞으로 보낼게요!'], ['moka', '우편함이 또 꽉 차겠다냥.']] },
  ];
  const GENERIC = [
    [['a', '…아, 안녕하세요. 밤 손님이랑 같은 시간에 오는 건 처음이라.'], ['b', '나도야. 그런데 너도 이 가게 {fa} 좋아해?'], ['a', '네! 그거 없으면 못 살아요.'], ['b', '…취향은 통하는군.']],
    [['b', '이 시간엔 낮 손님도 오는구나.'], ['a', '저도 놀랐어요. 생각보다… 안 무섭네요.'], ['b', '너도 생각보다 안 시끄럽네.'], ['moka', '둘 다 칭찬이다냥.']],
    [['a', '저기, 혹시 {b} 씨 맞죠? 사장님이 얘기 많이 하셨어요.'], ['b', '{a}? 이 가게 편지 게시판에서 이름 봤어.'], ['a', '다음에 또 이 시간에 봐요!'], ['b', '…그래. 황혼에.']],
  ];
  const fill = (s, ra, rb) => s.replace(/\{p\}/g, G.state.name).replace(/\{a\}/g, ra.n).replace(/\{b\}/g, rb.n)
    .replace(/\{fa\}/g, ra.fav && G.D.items[ra.fav] ? G.D.items[ra.fav].name : '물건');
  const regs = (f) => (G.state.regulars || []).filter((r) => r.f === f && (r.v || 1) >= 3);
  const done = () => G.state.meets || (G.state.meets = {});
  function specialCount() { return PAIRS.filter((p) => done()[p.id]).length; }

  // choose who meets today; null when nobody suitable
  function pick() {
    const D = regs('day'), N = regs('night');
    if (!D.length || !N.length) return null;
    for (const p of PAIRS) {
      if (done()[p.id]) continue;
      const a = D.find((r) => r.t === p.a), b = N.find((r) => r.t === p.b);
      if (a && b) return { pair: p, a, b };
    }
    if (Math.random() > 0.4) return null;
    const a = D[Math.floor(Math.random() * D.length)], b = N[Math.floor(Math.random() * N.length)];
    return { pair: null, a, b, g: GENERIC[(a.seed + b.seed) % GENERIC.length] };
  }
  // called by the shop once per twilight session
  async function play(m) {
    const S = G.state;
    const ca = G.shop.spawnFor(m.a), cb = G.shop.spawnFor(m.b);
    if (!ca || !cb) return false;
    const n = G.world.map.pedestals ? G.world.map.pedestals.length : 4;
    const sa = G.shop.viewSpot(Math.min(1, n - 1)), sb = G.shop.viewSpot(Math.min(2, n - 1));
    for (const [c, s] of [[ca, sa], [cb, sb]]) { c.state = 'meet'; c.path = G.maps.findPath(G.world.map, c.x, c.y, s.x, s.y); }
    // wait for both to arrive (the cutscene trick: snap after a few seconds)
    for (let t = 0; t < 70 && (ca.path.length || cb.path.length); t++) await new Promise((r) => setTimeout(r, 100));
    if (!G.shop.isOpen()) return false;
    for (const [c, s] of [[ca, sa], [cb, sb]]) { if (c.path.length) { c.x = s.x; c.y = s.y; c.path = []; } }
    ca.dir = 'right'; cb.dir = 'left';
    G.ent.floatNum((ca.x + cb.x) / 2, ca.y - 34, '✦', '#ffc890');
    G.audio.sfx('heart');
    const lines = m.pair ? m.pair.lines : m.g;
    for (const [who, text] of lines) {
      const name = who === 'a' ? ca.name : who === 'b' ? cb.name : who;
      await G.ui.say(name, fill(text, m.a, m.b));
    }
    G.ui.hideDialog();
    if (m.pair) {
      done()[m.pair.id] = S.day;
      G.rep.add('day', 1); G.rep.add('night', 1);
      const k = specialCount();
      G.ui.toast(`✦ 황혼 시장의 만남 「${m.pair.title}」 (${k}/${PAIRS.length})`, 'good');
      if (k === PAIRS.length && !S.flags.meet_garland) {
        S.flags.meet_garland = true;
        const d = S.decor || (S.decor = { owned: {}, placed: [] });
        d.owned.garland = (d.owned.garland || 0) + 1;
        G.ui.banner('황혼 시장의 만남 완성', '낮과 밤의 단골들이 함께 등불 줄을 선물했다');
        G.ui.toast('가구 「황혼 시장 등불 줄」을 받았다! 작업대 「꾸미기」에서 배치할 수 있다.', 'good');
      }
    } else {
      G.rep.add('day', 0.5); G.rep.add('night', 0.5);
      G.ui.toast(`${G.josa(m.a.n, '와/과')} ${G.josa(m.b.n, '이/가')} 인사를 나눴다.`, 'info');
    }
    S.stats.meets = (S.stats.meets || 0) + 1;
    G.bus.emit('twilightMeet', m.pair ? m.pair.id : null);
    // then both go shopping like anyone else
    for (const c of [ca, cb]) if (c.state === 'meet') G.shop.resume(c);
    return true;
  }
  return { PAIRS, GENERIC, pick, play, specialCount };
})();
