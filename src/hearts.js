// ============================================================
//  HEARTS — personal stories that unlock when a named friend's
//  affection reaches 5 and 8. Played inside the NPC dialogue,
//  each ends with a small, lasting reward.
// ============================================================
'use strict';
G.hearts = (function () {
  const say = (who, t) => G.ui.say(who, G.story.fmt(t));
  const choose = (prompt, opts) => new Promise((res) => G.ui.choice(G.story.fmt(prompt), opts.map((o, i) => ({ label: G.story.fmt(o), fn: () => res(i) })), true));
  const give = (id, n) => { G.inv.add(id, n, 1, true); };
  const decor = (id) => { const d = G.state.decor || (G.state.decor = { owned: {}, placed: [] }); d.owned[id] = (d.owned[id] || 0) + 1; G.ui.toast(`가구 「${G.decor.byId[id].name}」를 받았다! 작업대 「꾸미기」에서 배치할 수 있다.`, 'good'); };
  const hp = (n) => { const S = G.state; S.maxHp = Math.min(99, S.maxHp + n); S.hp = S.maxHp; G.ui.toast(`최대 HP +${n}! (${S.maxHp})`, 'good'); };
  const stam = (n) => { const S = G.state; S.maxStam = Math.min(999, S.maxStam + n); S.stam = S.maxStam; G.ui.toast(`최대 기력 +${n}! (${S.maxStam})`, 'good'); };

  const SCENES = {
    lea: {
      5: async () => {
        await say('lea', '저기… 오늘은 물건 사러 온 거 아니야. 이거, 받아 줄래?');
        await say('lea', '처음 만났을 때 다들 「빈털터리 용사」라고 비웃었는데, 너만 안 웃고 부탁을 들어 줬잖아.');
        const c = await choose('레아가 작은 동전 주머니를 내민다. 「첫 토벌 보상」이라고 삐뚤빼뚤 적혀 있다.', ['고마워, 잘 받을게.', '그건 네 여행 자금으로 써.']);
        if (c === 0) { await say('lea', '헤헤. 내 첫 보상은 꼭 너한테 제일 먼저 주고 싶었어!'); G.state.gold += 80; G.ui.toast('+80G', 'good'); }
        else { await say('lea', '…너 진짜 이상한 상인이야. 그럼 대신 이거라도! 숲에서 제일 예쁜 데서 땄어.'); give('berry', 6); give('herb', 4); }
      },
      8: async () => {
        await say('lea', '나, 어제 처음으로 혼자서 멧돼지를 쓰러뜨렸어! …그리고 깨달았어.');
        await say('lea', '용사는 마왕을 쓰러뜨리는 사람이 아니라, 누군가 다치지 않게 앞에 서는 사람이구나.');
        await say('me', '…그거, 미라 할머니가 했을 법한 말이네.');
        await say('lea', '그치? 그러니까 이번엔 내가 가르쳐 줄게. 맞을 땐 이렇게 어깨를 틀고, 숨은 짧게!');
        await say('narr', '레아에게 버티는 요령을 배웠다.');
        hp(2);
      },
    },
    bram: {
      5: async () => {
        await say('bram', '자네, 이 낡은 방패 기억하나? 아니, 기억할 리가 없지. 자네가 태어나기도 전 일이니.');
        await say('bram', '전쟁 때 이 방패 뒤에서 미라가 마족 병사의 다리를 꿰매고 있었다네. 나는 그 앞을 지켰고.');
        await say('bram', '그땐 화가 났지. 적을 왜 살리느냐고. …이제야 그 답을 알 것 같군.');
        await say('bram', '철광석이 남아서 가져왔네. 쓸모 있는 데 쓰게.');
        give('iron', 4);
      },
      8: async () => {
        await say('bram', '수비대 창고를 정리하다가 이걸 찾았네. 내가 처음 받은 의장 갑옷이지.');
        await say('bram', '녹슨 걸 반나절 닦았어. 자네 가게에 세워 두게. 어린 용사들이 보고 꿈을 꾸면 좋겠군.');
        const c = await choose('브람이 갑옷의 투구를 툭 친다.', ['소중히 세워 둘게요.', '브람 씨가 입고 오셔도 될 텐데요.']);
        if (c === 1) await say('bram', '허허, 이 늙은 허리로? 바르그 녀석이 보면 배꼽을 잡겠군.');
        decor('armor');
      },
    },
    elin: {
      5: async () => {
        await say('elin', '저, 부탁이 있어요. 할머니께서 남기신 장부… 아니, 연구 노트를 한 번만 볼 수 있을까요?');
        await say('narr', '창고 깊숙한 곳에서 꺼낸 낡은 장부. 물건 값 사이사이에 마력 측정값이 빼곡하다.');
        await say('elin', '이건… 30년 동안 매일 균열의 맥박을 잰 기록이에요! 낮 장사가 잘된 날엔 수치가 낮고, 밤 장사가 잘된 날에도 낮아요.');
        await say('elin', '양쪽 손님이 모두 웃은 날에 가장 낮아요. 할머니는 장사로 균열을 재우고 계셨던 거예요.');
        await say('elin', '고마워요. 이건 측정용으로 쓰던 수정인데, 이제 당신이 더 잘 쓸 것 같아요.');
        give('crystal', 3);
      },
      8: async () => {
        await say('elin', '학회에 논문을 냈어요. 제목은 「경계의 상점이 마력 균형에 미치는 영향」.');
        await say('elin', '…떨어졌어요. 「상점 따위가」래요. 하지만 괜찮아요. 증거는 여기 있으니까.');
        await say('elin', '대신 실험 하나만 도와주세요. 이 마력 순환 호흡법을 하면 지치지 않고 오래 일할 수 있대요. 이론상으로는요!');
        await say('narr', '엘린과 함께 이상한 호흡 체조를 했다. …의외로 몸이 가볍다.');
        stam(20);
      },
    },
    gor: {
      5: async () => {
        await say('gor', '짜잔! 우리 밭에서 제일 큰 호박이야! …라고 하고 싶었는데, 너무 커서 수레에 안 실리더라. 으하하!');
        await say('gor', '대신 우리 마을 밭에서 난 걸 골고루 가져왔어. 꼬맹이들이 직접 골랐다고.');
        give('meat', 3); give('mushroom', 4); give('berry', 4);
        await say('gor', '다음엔 너도 녹턴에 놀러 와. 우리 집 스튜는 미라 할머니 레시피야!');
      },
      8: async () => {
        await say('gor', '있잖아… 나 어제, 해 뜰 때까지 밭에 있었어. 처음으로 해 아래서 호박잎을 봤어.');
        await say('gor', '눈이 따끔따끔했는데, 초록색이 그렇게 반짝이는 줄 몰랐어. 밀짚모자를 푹 눌러쓰고 버텼지.');
        await say('gor', '그래서 말인데, 오크 농사꾼의 비법을 알려 줄게. 허리를 이렇게 쓰면 하루 종일 괭이질해도 안 지쳐!');
        await say('narr', '고르의 「오크식 허리 쓰는 법」을 배웠다.');
        stam(20);
      },
    },
    nyx: {
      5: async () => {
        await say('nyx', '…{name}. 해바라기는 왜 해만 쳐다봐?');
        const c = await choose('닉스가 진지한 얼굴로 묻는다.', ['좋아하는 걸 보고 싶어서 아닐까?', '해가 있는 쪽이 따뜻하니까.']);
        if (c === 0) await say('nyx', '…그럼 나도 해바라기네. 나도 보고 싶은 게 있거든.');
        else await say('nyx', '…따뜻한 쪽. 그럼 난 이 가게 쪽을 쳐다볼래.');
        await say('nyx', '이거, 우리 집 정원에서 피는 꽃. 낮에는 안 보여서 낮 사람들은 모른대. {name}한테만 줄게.');
        give('moonflower', 4);
      },
      8: async () => {
        await say('nyx', '{name}, 이거… 내가 그렸어. 웃지 마.');
        await say('narr', '서툴지만 정성스러운 해바라기 그림. 꽃 옆에 작은 뱀파이어와 상점 주인이 손을 잡고 있다.');
        await say('nyx', '가게에 걸어 줘. 그러면 나, 낮에도 여기 있는 거잖아.');
        await say('me', '…응. 제일 잘 보이는 데 둘게.');
        decor('nyx_art');
      },
    },
    varg: {
      5: async () => {
        await say('varg', '오늘 밤은 달이 밝군. 이런 밤엔 젊은 늑대들이 싸움질을 하지.');
        await say('varg', '어제 우리 손자가 인간 아이와 시냇가에서 돌팔매질 시합을 했다더군. 진 쪽이 울었는데, 이긴 쪽도 따라 울었다고.');
        await say('varg', '…30년 전엔 상상도 못 할 일이다. 늙은이가 오래 살고 볼 일이야.');
        await say('varg', '사냥에서 남은 가죽이다. 받아라. 할망구한테도 이렇게 갖다주곤 했지.');
        give('leather', 4);
      },
      8: async () => {
        await say('varg', '녹턴 장로회에서 결정했다. 앞으로 이 가게는 녹턴의 「친구의 집」이다.');
        await say('varg', '이 깃발은 장로회가 친구에게만 주는 것. 마족이라면 누구든 이걸 보면 예의를 갖출 거다.');
        const c = await choose('바르그가 낡은 깃발을 건넨다.', ['영광이에요.', '인간 손님들이 놀라지 않을까요?']);
        if (c === 1) await say('varg', '흥. 그러니까 인간 깃발 옆에 걸어라. 나란히. …브람 녀석 깃발이면 더 좋고.');
        else await say('varg', '영광은 이쪽이다, 미라의 손주.');
        decor('banner_night');
      },
    },
    toto: {
      5: async () => {
        await say('toto', '킁킁. 오늘은 장사 이야기 말고, 옛날이야기 하나 해 줄까?');
        await say('toto', '50년 전에 미라랑 나는 둘 다 빈털터리였지. 걔는 약초 바구니, 나는 짝 안 맞는 단추 한 자루.');
        await say('toto', '낮 마을에선 내가 여우라고 쫓겨나고, 밤 마을에선 걔가 인간이라고 쫓겨나고. 그래서 둘이 그 중간에 좌판을 깔았어. 그게 이 가게의 시작이야.');
        await say('toto', '이건 그때 같이 주운 별조각이야. 미라 몫이었는데… 이제 네 몫이지.');
        give('star_shard', 1);
      },
      8: async () => {
        await say('toto', '흠흠. 장사꾼은 원래 친구한테 깎아 주는 거 아니다?');
        await say('toto', '…근데 넌 친구가 아니라 단골 동업자의 손주니까. 이건 「가족 할인」이야. 앞으로 내 물건은 15% 싸게 줄게.');
        await say('toto', '대신 비밀이다? 다른 손님들이 알면 나 망해!');
        G.state.flags.toto_friend = true;
        G.ui.toast('토토의 제작법·물건이 영구히 15% 할인된다!', 'good');
      },
    },
  };

  // runs any unseen story whose affection threshold is met; returns true if one played
  async function check(id) {
    const S = G.state, sc = SCENES[id];
    if (!sc) return false;
    const a = G.story.aff(id);
    for (const lv of [5, 8]) {
      const key = `heart${lv}_${id}`;
      // friendships deepen over days, not in one long chat: two days between a person's scenes
      if (lv === 8 && S.flags['heart5_' + id] && S.day - (S.flags['heartDay_' + id] || 0) < 2) continue;
      if (a >= lv && !S.flags[key] && sc[lv]) {
        S.flags[key] = true; S.flags['heartDay_' + id] = S.day;
        G.audio.sfx('heart');
        G.ui.banner(`♥ ${G.D.npcs[id].name}의 이야기`, lv === 5 ? '조금 가까워졌다' : '소중한 친구가 되었다');
        await new Promise((r) => setTimeout(r, 900));
        try { await sc[lv](); } catch (e) { console.error(e); }
        G.saveGame();
        return true;
      }
    }
    return false;
  }
  function seen(id) { return [5, 8].filter((lv) => G.state.flags[`heart${lv}_${id}`]).length; }
  const peddlerPrice = (p) => (G.state.flags.toto_friend ? Math.round(p * 0.85) : p);
  return { check, seen, peddlerPrice, SCENES };
})();
