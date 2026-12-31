// ============================================================
//  DATA — items, recipes, upgrades, customers, NPCs, enemies
// ============================================================
'use strict';
G.D = {};

// cat: mat | potion | food | weapon | armor | goods | luxury | magic | quest | tool
// taste: price multiplier per faction (day = humans, night = monsterkind). 0 = won't buy.
G.D.items = {
  // ---- raw materials ----
  wood: { name: '나무', icon: ['log', {}], cat: 'mat', value: 4, desc: '경계의 숲에서 벤 평범한 목재.' },
  oldwood: { name: '고목 목재', icon: ['log', { y: '#c8a878', r: '#5a3e2e', s: '#3a2418' }], cat: 'mat', value: 18, desc: '수백 년 된 고목에서 얻은 단단한 목재. 마력이 은은히 배어 있다.' },
  stone: { name: '돌', icon: ['stone', {}], cat: 'mat', value: 3, desc: '어디에나 있는 돌. 건축 재료.' },
  herb: { name: '약초', icon: ['herb', { a: '#5ab84a' }], cat: 'mat', value: 6, desc: '상처에 좋은 향긋한 풀. 물약의 기본 재료.' },
  berry: { name: '산딸기', icon: ['berry', { a: '#e83a5a', d: '#4a8a3a' }], cat: 'mat', value: 5, desc: '새콤달콤. 마을 아이들도, 고블린 아이들도 좋아한다.' },
  mushroom: { name: '버섯', icon: ['mushroom', { a: '#d84a3a' }], cat: 'mat', value: 7, desc: '숲 그늘에서 자라는 버섯. 먹을 수 있는 종류다. (아마도)' },
  sunflower: { name: '해바라기', icon: ['sunflower', { a: '#5aa040' }], cat: 'mat', value: 12, desc: '낮에만 피는 꽃. 햇빛을 머금고 있다.' },
  moonflower: { name: '달빛꽃', icon: ['flower', { a: '#a8c0ff', d: '#3e7a50' }], cat: 'mat', value: 15, desc: '밤에만 피어나는 은빛 꽃. 낮에는 봉오리를 닫는다.' },
  leather: { name: '가죽', icon: ['leather', { a: '#a8703a' }], cat: 'mat', value: 14, desc: '멧돼지의 질긴 가죽.' },
  meat: { name: '고기', icon: ['meat', { a: '#d85a5a' }], cat: 'mat', value: 10, desc: '신선한 멧돼지 고기.' },
  jelly: { name: '슬라임 젤리', icon: ['jelly', { a: '#6cc84a' }], cat: 'mat', value: 6, desc: '말랑말랑. 숲의 마력이 고여 생긴 야생 슬라임에서 나온다. 물약을 굳히는 데 쓴다.' },
  bat_wing: { name: '박쥐 날개', icon: ['wing', { a: '#5a3a6a' }], cat: 'mat', value: 10, desc: '동굴 박쥐의 날개. 밤의 종족이 즐기는 재료.' },
  iron: { name: '철광석', icon: ['ore', { a: '#d08a4a' }], cat: 'mat', value: 14, desc: '광산에서 캔 철광석. 무기와 도구의 재료.' },
  crystal: { name: '수정', icon: ['crystal', { a: '#7ae8ff' }], cat: 'mat', value: 28, desc: '마력을 품은 푸른 수정.' },
  gold: { name: '금광석', icon: ['ore', { a: '#f0c840' }], cat: 'mat', value: 42, desc: '반짝이는 금광석. 장신구의 재료.' },
  golem_core: { name: '골렘 핵', icon: ['core', { a: '#5ae0ff' }], cat: 'mat', value: 85, desc: '광산 골렘의 심장. 아직 따뜻하다.' },
  shadow: { name: '그림자 정수', icon: ['orb', { a: '#7a4ab0', b: '#2a1a3e', c: '#c070ff' }], cat: 'mat', value: 32, desc: '그림자 마물이 흩어지며 남긴 정수. 차갑고 무겁다.' },
  rift_shard: { name: '균열 조각', icon: ['crystal', { a: '#c070ff' }], cat: 'mat', value: 65, desc: '균열의 틈에서 떨어져 나온 보랏빛 결정.' },

  // ---- crafted goods ----
  potion: { name: '회복 물약', icon: ['potion', { a: '#e84a5a' }], cat: 'potion', value: 38, taste: { day: 1.3, night: 0.9 }, heal: 5, desc: '상처를 낫게 하는 붉은 물약. 모험가의 필수품.' },
  jam: { name: '산딸기 잼', icon: ['jar', { a: '#d83a5a', d: '#c8a070' }], cat: 'food', value: 30, taste: { day: 1.0, night: 1.25 }, heal: 2, stam: 20, desc: '달콤한 잼. 고블린 아이들과 하피들이 특히 좋아한다는 소문.' },
  moontea: { name: '달빛 차', icon: ['cup', { a: '#9ab0ff' }], cat: 'food', value: 46, taste: { day: 0.8, night: 1.5 }, stam: 45, desc: '달빛꽃을 우린 차. 밤의 종족에게는 고향의 맛.' },
  stew: { name: '고기 스튜', icon: ['bowl', { a: '#c86a3a' }], cat: 'food', value: 52, taste: { day: 1.1, night: 1.4 }, heal: 4, stam: 30, desc: '뜨끈하고 든든한 스튜. 늑대인간들의 소울푸드.' },
  skewer: { name: '버섯 꼬치', icon: ['skewer', { a: '#d84a3a', d: '#c86a3a' }], cat: 'food', value: 38, taste: { day: 1.2, night: 1.1 }, heal: 3, stam: 15, desc: '모닥불에 구운 버섯과 고기. 여행자의 간식.' },
  polish: { name: '뿔 광택제', icon: ['flask', { a: '#e8c070' }], cat: 'goods', value: 40, taste: { day: 0.3, night: 1.7 }, desc: '뿔과 송곳니를 반짝이게 해 주는 광택제. 인간은 쓸 데가 없다.' },
  nightbrew: { name: '밤의 강장제', icon: ['flask', { a: '#7a2a8a' }], cat: 'potion', value: 50, taste: { day: 0.6, night: 1.6 }, stam: 30, desc: '박쥐 날개를 달인 진한 강장제. 맛은... 취향을 탄다.' },
  shield: { name: '나무 방패', def: 1, icon: ['shield', { d: '#8a8a94' }], cat: 'armor', value: 58, taste: { day: 1.3, night: 1.0 }, desc: '가죽 손잡이를 단 튼튼한 나무 방패.' },
  ironsword: { name: '철검', icon: ['sword', { m: '#c8d0dc', c: '#ffffff' }], cat: 'weapon', value: 115, taste: { day: 1.4, night: 0.8 }, desc: '잘 벼린 철검. 초보 모험가의 꿈.' },
  glowlamp: { name: '야광 랜턴', icon: ['lantern', { a: '#7ae8ff' }], cat: 'goods', value: 96, taste: { day: 1.6, night: 0.6 }, desc: '수정의 빛으로 어둠을 밝히는 랜턴. 밤눈이 어두운 인간에게 인기.' },
  suncloak: { name: '햇빛가리개 망토', def: 1, icon: ['cloak', { a: '#5a4a9a' }], cat: 'armor', value: 118, taste: { day: 0.5, night: 1.8 }, desc: '해바라기 섬유로 짠 망토. 햇빛에 약한 이들도 낮을 걸을 수 있다.' },
  perfume: { name: '달빛 향수', icon: ['potion', { a: '#c890ff' }], cat: 'luxury', value: 72, taste: { day: 1.5, night: 0.9 }, desc: '은은한 달빛꽃 향. 왕국 귀부인들 사이의 유행.' },
  manapotion: { name: '마나 물약', icon: ['flask', { a: '#5a7aff' }], cat: 'magic', value: 92, taste: { day: 1.3, night: 1.2 }, stam: 60, desc: '마력을 회복하는 푸른 물약.' },
  necklace: { name: '수정 목걸이', icon: ['necklace', { a: '#7ae8ff' }], cat: 'luxury', value: 165, taste: { day: 1.2, night: 1.25 }, desc: '금줄에 수정을 매단 목걸이. 낮이든 밤이든 아름다운 건 아름답다.' },
  charm: { name: '그림자 퇴치 부적', icon: ['charm', { a: '#c04a4a', d: '#d8a040' }], cat: 'magic', value: 110, taste: { day: 1.35, night: 1.35 }, desc: '그림자 정수를 봉인한 부적. 그림자는 인간과 마족 모두의 적이다.' },
  sunjar: { name: '병 속의 햇살', icon: ['jar', { a: '#f8d040', d: '#c8a070' }], cat: 'luxury', value: 140, taste: { day: 0.7, night: 2.0 }, desc: '해바라기의 빛을 수정에 담은 병. 해를 볼 수 없는 이들의 보물.' },
  staff: { name: '고목 지팡이', icon: ['torch', { a: '#7ae8ff', y: '#3ab0d0' }], cat: 'magic', value: 150, taste: { day: 1.3, night: 1.3 }, desc: '고목에 수정을 박아 넣은 지팡이.' },
  golemcharm: { name: '골렘 수호석', icon: ['core', { a: '#f0c840', g: '#5ae0ff', h: '#3a8aa0' }], cat: 'luxury', value: 320, taste: { day: 1.3, night: 1.35 }, desc: '골렘의 핵을 금으로 감싼 수호석. 귀족과 영주들이 탐낸다.' },
  riftblade: { name: '균열의 검', icon: ['blade', { m: '#d8b0ff', a: '#c070ff', d: '#f0c840' }], cat: 'weapon', value: 390, taste: { day: 1.5, night: 1.1 }, desc: '균열 조각으로 벼린 검. 그림자를 베는 빛을 낸다.' },

  // ---- story / key items ----
  purify_torch: { name: '정화의 횃불', icon: ['torch', { a: '#c070ff', y: '#f0c840' }], cat: 'quest', value: 0, desc: '균열 유적의 장막을 밝히는 횃불. 유적 입장에 필요하다.' },
  letter_varg: { name: '바르그의 편지', icon: ['letter', { a: '#6a3aa0' }], cat: 'quest', value: 0, desc: '늑대인간 장로 바르그가 맡긴 편지. "왕국 수비대장에게" 라고 적혀 있다.' },
  letter_bram: { name: '브람의 답장', icon: ['letter', { a: '#d83a3a' }], cat: 'quest', value: 0, desc: '수비대장 브람의 답장. 밀랍 봉인에 기사단 문장이 찍혀 있다.' },
  crest: { name: '기사단 문장', icon: ['crest', { a: '#3a5aa8' }], cat: 'quest', value: 0, desc: '브람이 30년간 지녀 온 기사단 문장. 인간의 맹세가 담겨 있다.' },
  moonfang: { name: '달의 송곳니', icon: ['fang', { a: '#c8c8e8', d: '#6a3aa0' }], cat: 'quest', value: 0, desc: '바르그 일족의 보물. 마족의 맹세가 담겨 있다.' },
  twilight_lantern: { name: '황혼의 등불', icon: ['lamp', { a: '#f8a040' }], cat: 'quest', value: 0, desc: '낮과 밤의 맹세를 함께 담은 등불. 균열을 봉인할 수 있다.' },
  rift_core: { name: '균열의 핵', icon: ['orb', { a: '#ff7af0', b: '#6a1a7a', c: '#ffd0ff' }], cat: 'quest', value: 0, desc: '봉인된 균열의 중심. 이제는 고요하다.' },
};
for (const [id, it] of Object.entries(G.D.items)) { it.id = id; it.taste = it.taste || { day: 1, night: 1 }; }

G.D.catName = { mat: '재료', potion: '물약', food: '음식', weapon: '무기', armor: '방어구', goods: '잡화', luxury: '사치품', magic: '마법', quest: '중요', tool: '도구' };

// station: pot (가마솥) | bench (작업대)
// unlock: always | flag name
G.D.recipes = [
  { id: 'potion', station: 'pot', out: 'potion', need: { herb: 2, jelly: 1 }, time: 30 },
  { id: 'jam', station: 'pot', out: 'jam', need: { berry: 3 }, time: 30 },
  { id: 'skewer', station: 'pot', out: 'skewer', need: { mushroom: 2, meat: 1 }, time: 20 },
  { id: 'stew', station: 'pot', out: 'stew', need: { meat: 1, mushroom: 1, herb: 1 }, time: 40 },
  { id: 'moontea', station: 'pot', out: 'moontea', need: { moonflower: 1, herb: 1 }, time: 20 },
  { id: 'polish', station: 'pot', out: 'polish', need: { jelly: 2, mushroom: 1 }, time: 30, unlock: 'r_polish' },
  { id: 'nightbrew', station: 'pot', out: 'nightbrew', need: { bat_wing: 2, mushroom: 1 }, time: 30, unlock: 'mine_open' },
  { id: 'perfume', station: 'pot', out: 'perfume', need: { moonflower: 2, jelly: 1 }, time: 30, unlock: 'r_perfume' },
  { id: 'manapotion', station: 'pot', out: 'manapotion', need: { moonflower: 1, crystal: 1, jelly: 1 }, time: 40, unlock: 'r_mana' },
  { id: 'sunjar', station: 'pot', out: 'sunjar', need: { sunflower: 3, crystal: 1 }, time: 40, unlock: 'r_sunjar' },
  { id: 'charm', station: 'pot', out: 'charm', need: { shadow: 1, herb: 2 }, time: 40, unlock: 'r_charm' },

  { id: 'pickaxe', station: 'bench', tool: ['pick', 1], need: { wood: 3, stone: 5 }, time: 40, name: '곡괭이', icon: ['pick', { m: '#a8b0bc' }], desc: '북쪽 광산의 낙석을 치우고 광석을 캘 수 있다.', unlock: 'r_pickaxe' },
  { id: 'shield', station: 'bench', out: 'shield', need: { wood: 4, leather: 1 }, time: 40 },
  { id: 'ironsword', station: 'bench', out: 'ironsword', need: { iron: 3, wood: 1 }, time: 50, unlock: 'mine_open' },
  { id: 'glowlamp', station: 'bench', out: 'glowlamp', need: { iron: 1, crystal: 1 }, time: 50, unlock: 'r_glowlamp' },
  { id: 'suncloak', station: 'bench', out: 'suncloak', need: { leather: 2, sunflower: 2 }, time: 50, unlock: 'r_suncloak' },
  { id: 'necklace', station: 'bench', out: 'necklace', need: { crystal: 1, gold: 1 }, time: 50, unlock: 'r_necklace' },
  { id: 'staff', station: 'bench', out: 'staff', need: { oldwood: 2, crystal: 1 }, time: 50, unlock: 'r_staff' },
  { id: 'golemcharm', station: 'bench', out: 'golemcharm', need: { golem_core: 1, gold: 1, crystal: 1 }, time: 60, unlock: 'r_golemcharm' },
  { id: 'riftblade', station: 'bench', out: 'riftblade', need: { rift_shard: 2, iron: 3, shadow: 1 }, time: 60, unlock: 'r_riftblade' },
  { id: 'purify_torch', station: 'bench', out: 'purify_torch', need: { wood: 2, crystal: 1, moonflower: 1 }, time: 40, unlock: 'r_torch', once: true },
  { id: 'twilight_lantern', station: 'bench', out: 'twilight_lantern', need: { crest: 1, moonfang: 1, rift_shard: 3, crystal: 3, gold: 2 }, time: 60, unlock: 'r_lantern', once: true },

  { id: 'axe2', station: 'bench', tool: ['axe', 2], need: { iron: 4, wood: 6 }, time: 50, name: '강철 도끼', icon: ['axe', { m: '#d8e0ec' }], desc: '고목도 벨 수 있는 날카로운 도끼.', unlock: 'mine_open' },
  { id: 'axe3', station: 'bench', tool: ['axe', 3], need: { gold: 3, crystal: 2, oldwood: 4 }, time: 60, name: '황금 도끼', icon: ['axe', { m: '#f0c840' }], desc: '한 번에 나무를 베어 넘기는 명품 도끼.', unlock: 'r_tier3' },
  { id: 'pick2', station: 'bench', tool: ['pick', 2], need: { iron: 5, wood: 3 }, time: 50, name: '강철 곡괭이', icon: ['pick', { m: '#d8e0ec' }], desc: '수정과 금광석을 캘 수 있다.', unlock: 'mine_open' },
  { id: 'pick3', station: 'bench', tool: ['pick', 3], need: { gold: 3, crystal: 3, golem_core: 1 }, time: 60, name: '수정 곡괭이', icon: ['pick', { m: '#7ae8ff' }], desc: '균열 결정까지 캘 수 있는 최고급 곡괭이.', unlock: 'r_tier3' },
  { id: 'sword2', station: 'bench', tool: ['sword', 2], need: { iron: 5, leather: 2 }, time: 50, name: '강철 장검', icon: ['sword', { m: '#d8e0ec', c: '#ffffff' }], desc: '공격력 상승.', unlock: 'mine_open' },
  { id: 'sword3', station: 'bench', tool: ['sword', 3], need: { rift_shard: 2, gold: 2, shadow: 3 }, time: 60, name: '황혼의 검', icon: ['blade', { m: '#ffd0a0', a: '#f8a040', d: '#c070ff' }], desc: '낮과 밤의 빛을 함께 담은 검. 공격력 대폭 상승.', unlock: 'r_tier3' },
];
G.D.recipeById = {};
G.D.recipes.forEach((r) => (G.D.recipeById[r.id] = r));

G.D.tools = {
  axe: ['맨손', '낡은 도끼', '강철 도끼', '황금 도끼'],
  pick: ['없음', '곡괭이', '강철 곡괭이', '수정 곡괭이'],
  sword: ['맨손', '할머니의 단검', '강철 장검', '황혼의 검'],
};
G.D.swordDmg = [1, 2, 4, 7];

// shop upgrades (built at the workbench)
G.D.upgrades = [
  { id: 'shelf1', name: '진열대 증설 I', desc: '진열대가 2개 늘어난다. (4 → 6)', need: { wood: 10, stone: 8 }, gold: 150 },
  { id: 'shelf2', name: '진열대 증설 II', desc: '진열대가 2개 늘어난다. (6 → 8)', need: { oldwood: 6, iron: 6 }, gold: 600, req: 'shelf1' },
  { id: 'bell', name: '문 종', desc: '손님이 들어올 때 종이 울린다. 계산대에서 기다리는 시간 증가, 손님 +10%', need: { iron: 2 }, gold: 120 },
  { id: 'plant', name: '화분', desc: '가게가 아늑해진다. 손님 가격 관대함 +3%', need: { herb: 5, berry: 3 }, gold: 80 },
  { id: 'rug', name: '고급 양탄자', desc: '가격 관대함 +5%', need: { leather: 4 }, gold: 200 },
  { id: 'catbed', name: '모카의 방석', desc: '모카가 손님을 반긴다. 명성 획득 +20%', need: { leather: 2, wood: 4 }, gold: 100 },
  { id: 'sign', name: '반짝이는 간판', desc: '멀리서도 눈에 띈다. 손님 +20%', need: { wood: 6, gold: 1 }, gold: 400 },
  { id: 'chandelier', name: '수정 샹들리에', desc: '가게가 환해진다. 가격 관대함 +7%, 부유한 손님 증가', need: { crystal: 4, iron: 4 }, gold: 700 },
  { id: 'fireplace', name: '벽난로', desc: '따뜻한 가게. 음식 판매가 +10%, 명성 +10%', need: { stone: 20, iron: 3 }, gold: 300 },
  // late-game investments: real effects, real prices
  { id: 'cauldron2', name: '달빛 가마솥', desc: '불이 고르게 붙는 가마솥과 손에 익은 작업대. 제작에 걸리는 시간 −40%', need: { moonflower: 4, crystal: 3, iron: 4 }, gold: 900, flag: 'ruins_open', flagName: '균열 유적 개방 후' },
  { id: 'vitrine', name: '수정 진열장', desc: '유리 안에 담으면 귀해 보인다. 사치품·마법 물건의 손님 평가 +10%', need: { crystal: 6, iron: 4, gold: 1 }, gold: 1600, req: 'chandelier' },
  { id: 'tw_sign', name: '황혼의 간판', desc: '해와 달이 함께 그려진 간판. 황혼 시장 손님 +30%', need: { rift_shard: 3, gold: 3, oldwood: 4 }, gold: 2500, flag: 'ending_done', flagName: '엔딩 후' },
];

// shop ranks by total reputation
G.D.ranks = [
  { rep: 0, name: '허름한 잡화점' },
  { rep: 30, name: '동네 상점' },
  { rep: 110, name: '소문난 상점' },
  { rep: 260, name: '명물 상점' },
  { rep: 500, name: '전설의 황혼상점' },
];

// ---- palette helpers for procedural customers ----
const SKIN_H = ['#f4d4b0', '#f2c8a0', '#e0b088', '#c8946a', '#a87050', '#7a5038'];
const HAIR_H = ['#4a3020', '#2a2030', '#e8c060', '#c86a3a', '#8a5a3a', '#d8d4ca', '#5a3a8a', '#3a5a8a'];
const CLOTH = ['#3a6ad8', '#d84a4a', '#4a9a5a', '#8a5ac8', '#d8a040', '#5a8aa8', '#a85a7a', '#6a6a7a', '#c87a3a'];
G.D.customerTypes = {
  day: [
    { id: 'adventurer', name: '모험가', budget: 1.0, likes: ['potion', 'weapon', 'armor'], w: 3, gen: (r) => ({ skin: r.pick(SKIN_H), hair: r.pick(HAIR_H), hairStyle: r.pick(['short', 'spiky', 'pony', 'long', 'bob']), top: r.pick(CLOTH), bottom: '#5a4a3a', cape: r.chance(0.5), capeCol: r.pick(CLOTH), hat: r.chance(0.3) ? 'bandana' : null, hatCol: r.pick(CLOTH) }) },
    { id: 'villager', name: '마을 주민', budget: 0.75, likes: ['food', 'goods'], w: 3, gen: (r) => ({ skin: r.pick(SKIN_H), hair: r.pick(HAIR_H), hairStyle: r.pick(['short', 'bob', 'bun', 'long', 'bald']), top: r.pick(CLOTH), bottom: '#6a5a4a', apron: r.chance(0.4) ? '#e8e0d0' : null, hat: r.chance(0.25) ? 'straw' : null, hatCol: '#d8b870', blush: r.chance(0.5) }) },
    { id: 'knight', name: '왕국 기사', budget: 1.3, likes: ['weapon', 'armor', 'potion'], w: 2, gen: (r) => ({ skin: r.pick(SKIN_H), hair: r.pick(HAIR_H), top: '#7a8494', armor: '#a8b0bc', bottom: '#4a4a5a', hat: 'helmet', hatCol: '#a8b0bc', plume: r.chance(0.5) ? '#d84a4a' : null, cape: true, capeCol: '#3a5aa8' }) },
    { id: 'merchant', name: '여행 상인', budget: 1.6, likes: ['luxury', 'goods', 'magic'], w: 1, gen: (r) => ({ skin: r.pick(SKIN_H), hair: r.pick(HAIR_H), hairStyle: 'short', top: '#8a3a5a', bottom: '#3a2a3a', hat: 'cap', hatCol: '#5a2a4a', beard: r.chance(0.5), body: r.chance(0.3) ? 'big' : 'normal' }) },
    { id: 'mage', name: '견습 마법사', budget: 1.2, likes: ['magic', 'potion', 'luxury'], w: 1, gen: (r) => ({ skin: r.pick(SKIN_H), hair: r.pick(HAIR_H), hairStyle: r.pick(['long', 'short', 'bob']), top: r.pick(['#4a4a8a', '#6a3a8a', '#3a6a8a']), bottom: '#2a2a4a', hat: 'witch', hatCol: r.pick(['#3a3a6a', '#5a2a6a']) }) },
    { id: 'child', name: '마을 아이', budget: 0.45, likes: ['food'], w: 1, gen: (r) => ({ skin: r.pick(SKIN_H), hair: r.pick(HAIR_H), hairStyle: r.pick(['short', 'pony', 'spiky']), top: r.pick(CLOTH), bottom: '#5a4a3a', body: 'small', blush: true }) },
  ],
  night: [
    { id: 'goblin', name: '고블린', budget: 0.6, likes: ['food', 'goods'], w: 3, gen: (r) => ({ skin: r.pick(['#7aa84a', '#6a9a3a', '#8ab85a']), hair: '#3a2a20', hairStyle: r.pick(['bald', 'spiky']), ears: 'elf', top: r.pick(['#8a6a4a', '#6a5a3a', '#a85a3a']), bottom: '#4a3a2a', body: 'small', eyes: '#f0d040', glow: true }) },
    { id: 'orc', name: '오크', budget: 1.0, likes: ['food', 'armor', 'weapon'], w: 2, gen: (r) => ({ skin: r.pick(['#6a9a4a', '#5a8a5a', '#7a8a4a']), hair: '#2a2020', hairStyle: r.pick(['bald', 'pony', 'short']), tusks: true, top: r.pick(['#8a5a3a', '#6a4a3a', '#5a5a6a']), bottom: '#3a3030', body: 'big' }) },
    { id: 'vampire', name: '뱀파이어 귀족', budget: 1.7, likes: ['luxury', 'magic'], w: 1, gen: (r) => ({ skin: '#e8e0f0', hair: r.pick(['#2a2030', '#f4f0ff', '#8a2a3a']), hairStyle: r.pick(['short', 'long']), eyes: '#e83a5a', glow: true, top: '#2a1a3a', bottom: '#1a1a2a', cape: true, capeCol: '#8a1a3a' }) },
    { id: 'werewolf', name: '늑대인간', budget: 1.0, likes: ['food', 'goods', 'armor'], w: 2, gen: (r) => { const fur = r.pick(['#8a8a9a', '#6a5a4a', '#a8885a']); return { skin: '#c8a888', hair: fur, hairStyle: 'spiky', ears: 'wolf', tail: true, tailCol: fur, top: r.pick(['#5a4a3a', '#4a5a4a']), bottom: '#3a3a3a', eyes: '#f0c040', glow: true }; } },
    { id: 'harpy', name: '하피 우편배달부', budget: 0.8, likes: ['food', 'goods', 'luxury'], w: 2, gen: (r) => { const f = r.pick(['#e8a040', '#7ab0e8', '#e87a9a', '#9ac85a', '#c8a8e8']); return { skin: r.pick(['#f4d4b0', '#e8c8a8', '#f2d8c0']), hair: f, hairStyle: r.pick(['long', 'bob', 'pony']), wings: true, wingCol: f, top: r.pick(['#f4f0e6', '#d8c8a8', '#a8c8d8']), bottom: '#6a5a4a', body: 'small', eyes: '#f0c040', blush: r.chance(0.5) }; } },
    { id: 'demon', name: '마족 신사', budget: 1.4, likes: ['magic', 'luxury', 'potion'], w: 1, gen: (r) => ({ skin: r.pick(['#a888c8', '#c87a7a', '#8a8ab8']), hair: r.pick(['#2a2030', '#e8e0f0']), hairStyle: 'short', horns: r.pick(['small', 'big']), hornCol: r.pick(['#e8dcc0', '#3a3040']), top: '#3a2a4a', bottom: '#2a2030', tail: r.chance(0.6), tailCol: '#5a3a6a', eyes: '#f0d040', glow: true }) },
  ],
};
G.D.thiefSpec = { skin: '#d85a4a', hair: '#2a1a1a', hairStyle: 'bald', horns: 'small', hornCol: '#3a2a2a', wings: true, wingCol: '#5a2a3a', top: '#3a2a2a', bottom: '#2a1a1a', body: 'small', tail: true, tailCol: '#8a2a2a', eyes: '#ffe040', glow: true };

// ---- named characters ----
G.D.npcs = {
  lea: {
    name: '레아', title: '초보 용사', faction: 'day',
    spec: { skin: '#f2c8a0', hair: '#e8a040', hairStyle: 'pony', top: '#3a6ad8', bottom: '#5a4a3a', cape: true, capeCol: '#d84a4a', blush: true },
    gifts: { love: ['jam', 'skewer', 'potion'], like: ['berry', 'shield', 'ironsword'] },
    talk: [
      ['안녕! 오늘도 빈털터리 용사 레아가 왔어!', '언젠가 마왕을 쓰러뜨릴 거야! ...근데 마왕이 어디 사는지 모르겠어.', '이 가게 물약은 진짜 잘 들어! 할머니 솜씨를 그대로 물려받았나 봐.'],
      ['요즘은 슬라임 정도는 한 방이야! 네 덕분이지.', '밤에 이 근처를 지나가면 이상한 웃음소리가 들린대. 무섭지 않아?', '나, 용사가 된 이유? ...모두를 지키고 싶어서. 단순하지?'],
      ['있잖아, 나 요즘 생각해. 마족이라고 다 나쁜 걸까?', '네 가게에 오면 마음이 편해져. 이상하지, 여긴 왠지 따뜻한 냄새가 나.', '언젠가 너한테 진짜 용사다운 모습 보여줄게. 약속!'],
    ],
  },
  bram: {
    name: '브람', title: '국경 수비대장', faction: 'day',
    spec: { skin: '#e0b088', hair: '#c8c8c8', hairStyle: 'short', beard: true, beardCol: '#d8d8d8', top: '#7a8494', armor: '#a8b0bc', bottom: '#4a4a5a', cape: true, capeCol: '#3a5aa8', body: 'big' },
    gifts: { love: ['stew', 'moontea', 'necklace'], like: ['ironsword', 'shield', 'charm'] },
    talk: [
      ['...자네가 미라의 손주인가. 할머니를 많이 닮았군.', '국경은 조용해야 하네. 조용한 게 제일이야.', '30년 전 전쟁 때 나는 이 갈림길에서 싸웠지. ...오래된 이야기일세.'],
      ['자네 가게 철검은 정직하군. 무게 중심이 좋아.', '젊은 놈들은 마족이라면 이를 갈지. 나도 한때는 그랬고.', '미라는 전쟁 중에도 양쪽 부상병을 가리지 않고 치료했다네. 대단한 사람이었지.'],
      ['가끔은 옛 적수가 그리울 때가 있네. 이상한 일이지.', '자네를 보면 평화라는 게 거창한 게 아니란 걸 알게 돼.', '이 늙은이가 아직 쓸모가 있다면, 그건 지킬 것이 있어서겠지.'],
    ],
  },
  elin: {
    name: '엘린', title: '왕립 마법 학자', faction: 'day',
    spec: { skin: '#f4d4b0', hair: '#5a3a8a', hairStyle: 'long', hat: 'witch', hatCol: '#3a3a6a', top: '#4a4a8a', bottom: '#3a3a5a' },
    gifts: { love: ['manapotion', 'crystal', 'perfume'], like: ['moontea', 'staff', 'rift_shard'] },
    talk: [
      ['흥미로워요. 이 갈림길은 마력의 흐름이 낮과 밤으로 갈라지는 지점이에요.', '균열에 대한 기록은 왕립 도서관에도 거의 없어요. 누군가 지운 것처럼.', '수정의 굴절률을 보면 마력의 나이를 알 수 있어요. ...재미없나요?'],
      ['그림자 마물은 인간도 마족도 아니에요. 균열이 만든 "무언가"죠.', '마족의 마법 체계, 사실 인간과 뿌리가 같다는 가설이 있어요. 학회에선 금기지만요.', '당신 할머니의 연구 노트를 보고 싶어요. 분명 대단한 분이었을 거예요.'],
      ['결론이 났어요. 균열은 "분열"을 먹고 자라요. 낮과 밤이 갈라질수록 커지는 거죠.', '그러니까 이 가게가 있는 한, 균열은 이길 수 없어요. 과학적으로요!', '연구가 끝나면... 여기서 일해도 될까요? 농담이에요. 반쯤은.'],
    ],
  },
  gor: {
    name: '고르', title: '오크 농부', faction: 'night',
    spec: { skin: '#6a9a4a', hair: '#2a2020', hairStyle: 'bald', tusks: true, top: '#a87a4a', apron: '#6a8aa8', bottom: '#3a3030', body: 'big', hat: 'straw', hatCol: '#d8b870' },
    gifts: { love: ['jam', 'stew', 'sunflower'], like: ['berry', 'meat', 'shield'] },
    talk: [
      ['오, 새 주인장! 미라 할머니 손주구먼! 반가워, 반가워!', '우리 밭에 올해 호박이 엄청 컸어. 다음에 하나 가져다줄게!', '오크가 농사짓는 게 이상해? 으하하, 칼보다 괭이가 손에 맞더라고.'],
      ['우리 꼬맹이들이 네 잼을 엄청 좋아해. 고마워!', '전쟁 땐 나도 창을 들었지. ...다신 들고 싶지 않아.', '인간 마을 사람들도 호박 좋아하려나? 언젠가 나눠 먹고 싶은데.'],
      ['네 덕분에 마을 아이들 웃음소리가 늘었어. 진짜야.', '언젠가 낮에도 밭일을 하고 싶어. 해 아래서 자라는 걸 직접 보고 싶거든.', '넌 우리 가족이야. 오크는 가족을 절대 잊지 않아!'],
    ],
  },
  nyx: {
    name: '닉스', title: '어린 뱀파이어', faction: 'night',
    spec: { skin: '#e8e0f0', hair: '#f4f0ff', hairStyle: 'bob', eyes: '#e83a5a', glow: true, top: '#2a1a3a', bottom: '#2a1a3a', cape: true, capeCol: '#4a1a3a', body: 'small', hat: 'bandana', hatCol: '#e83a5a' },
    gifts: { love: ['sunflower', 'sunjar', 'moontea'], like: ['jam', 'perfume', 'necklace'] },
    talk: [
      ['...안녕. 나, 피 같은 거 안 마셔. 토마토 주스파야.', '해라는 거, 어떻게 생겼어? 책에서만 봤어.', '이 가게 창문, 낮엔 노란색이 된다며? 신기해.'],
      ['{name}, 낮 사람들이랑도 얘기해? ...무섭지 않아?', '나 사실 해바라기 그림을 모으고 있어. 비밀이야.', '어둠이 무서운 뱀파이어도 있을까? ...있다면, 그게 나야.'],
      ['{name:이/가} 준 망토, 매일 밤 쓰다듬어 봐. 내 보물 1호야.', '낮 사람 중에 레아라는 애가 있다며? 친구가 될 수 있을까?', '{name:은/는} 내 첫 번째 낮의 친구야. ...아니, 낮이랑 밤 둘 다의 친구.'],
    ],
  },
  varg: {
    name: '바르그', title: '늑대인간 장로', faction: 'night',
    spec: { skin: '#c8a888', hair: '#8a8a9a', hairStyle: 'spiky', ears: 'wolf', tail: true, tailCol: '#8a8a9a', beard: true, beardCol: '#a8a8b8', top: '#5a4a3a', bottom: '#3a3a3a', body: 'big', eyes: '#f0c040', glow: true },
    gifts: { love: ['stew', 'meat', 'moontea'], like: ['charm', 'necklace', 'skewer'] },
    talk: [
      ['흠. 미라의 냄새가 나는군. 그 할망구 손주인가.', '녹턴의 장로로서 말하지. 이 가게는 소중한 곳이다.', '달이 차오르는 밤이면 옛 상처가 쑤신다. 30년 전의 상처가.'],
      ['인간 기사 중에, 내 목숨을 살려준 놈이 있었지. 적이었는데 말이야.', '젊은 늑대들은 인간을 모른다. 미워하는 법만 배웠지.', '네 스튜는 할머니 맛이 난다. ...칭찬이다.'],
      ['평화란 건 거창한 협정이 아니라, 이런 가게 하나에서 시작되는 거겠지.', '네 덕에 옛 친구와 다시 이야기를 나눴다. 늙은 늑대의 남은 소원이 하나 줄었어.', '이 늙은 늑대는 네 편이다. 언제까지나.'],
    ],
  },
};

// personal request chains (requests are offered when the NPC visits)
G.D.requests = [
  { id: 'lea1', npc: 'lea', title: '빈털터리 용사의 부탁', need: { potion: 2 }, reward: { gold: 110, aff: 2, rep: 3 }, minDay: 1, flag: 'met_lea',
    offer: ['저기... 회복 물약 2개만 구해 줄 수 있어?', '첫 모험을 떠나야 하는데 물약이 하나도 없어! 돈은... 모험 갔다 와서 꼭 갚을게!'],
    done: ['와아, 진짜 고마워! 약속대로 돈도 가져왔어. 이자까지!', '이걸로 숲의 슬라임 왕을 무찌르고 올게!'] },
  { id: 'lea2', npc: 'lea', title: '진짜 용사의 검', need: { ironsword: 1 }, reward: { gold: 190, aff: 2, rep: 4 }, minAff: 2, after: 'lea1', flag: 'mine_open',
    offer: ['나무 막대기로는 한계야... 진짜 철검이 갖고 싶어!', '네가 만든 검이라면 믿을 수 있을 것 같아.'],
    done: ['이게... 내 검! 반짝반짝해!', '이 검에 이름을 붙일 거야. "가게주인의 정"! ...어때?'] },
  { id: 'lea3', npc: 'lea', title: '밤길을 밝힐 빛', need: { glowlamp: 1 }, reward: { gold: 240, aff: 3, rep: 5, items: { crystal: 3 } }, minAff: 4, after: 'lea2',
    offer: ['밤의 숲을 탐험해 보고 싶어. 거기 누가 사는지 알고 싶거든.', '야광 랜턴 하나만 만들어 줄래?'],
    done: ['고마워! 혹시 밤에 누굴 만나면... 먼저 인사해 볼게. 너처럼.', '이건 내가 모험하다 주운 수정이야. 받아 줘!'] },

  { id: 'bram1', npc: 'bram', title: '수비대 보급 요청', need: { ironsword: 2 }, reward: { gold: 300, aff: 2, rep: 6 }, minDay: 2, flag: 'mine_open',
    offer: ['국경 수비대의 검이 낡았네. 철검 2자루를 부탁하지.', '왕도의 대장간은 너무 멀어서 말이야.'],
    done: ['훌륭하군. 미라의 손주답다.', '...수비대라고 해도 이제는 싸울 일이 거의 없지. 그게 좋은 거야.'] },
  { id: 'bram3', npc: 'bram', title: '그림자에 대비하라', need: { charm: 3 }, reward: { gold: 420, aff: 3, rep: 8 }, minAff: 3, flag: 'ruins_open',
    offer: ['요즘 국경 근처에 검은 그림자가 출몰한다는 보고가 있네.', '그림자 퇴치 부적 3장을 구할 수 있겠나?'],
    done: ['고맙네. 이걸로 병사들을 지킬 수 있겠어.', '...바르그 녀석도 이걸 구했을까. 아니, 혼잣말일세.'] },

  { id: 'elin1', npc: 'elin', title: '수정 표본 수집', need: { crystal: 3 }, reward: { gold: 140, aff: 2, rep: 3, unlock: 'r_mana' }, minDay: 1, flag: 'met_elin',
    offer: ['광산의 수정을 3개만 구해 주실 수 있나요?', '균열의 진동이 수정에 기록되어 있을지도 몰라요.'],
    done: ['완벽해요! 굴절에 미세한 떨림이... 역시!', '보답으로 마나 물약 제조법을 알려 드릴게요.'] },
  { id: 'elin2', npc: 'elin', title: '그림자의 정체', need: { shadow: 3 }, reward: { gold: 220, aff: 2, rep: 4, unlock: 'r_torch' }, after: 'elin1',
    offer: ['광산 깊은 곳에서 그림자 마물이 나온대요.', '그림자 정수 3개가 있으면 균열의 정체를 밝힐 수 있을 거예요. 위험하니 조심하세요!'],
    done: ['역시... 그림자는 생명체가 아니라 "갈라진 마력"이에요.', '균열 유적에 들어가려면 정화의 횃불이 필요해요. 제조법을 드릴게요. (수정+달빛꽃+나무)'] },
  { id: 'elin3', npc: 'elin', title: '연구를 위한 마력', need: { manapotion: 2 }, reward: { gold: 280, aff: 3, rep: 5, unlock: 'r_staff' }, minAff: 4, after: 'elin2',
    offer: ['밤샘 연구에는 마나 물약이 최고예요. 2병만 부탁해요!'],
    done: ['살았다...! 보답으로 고목 지팡이 설계도를 드릴게요.'] },

  { id: 'gor1', npc: 'gor', title: '꼬맹이들의 간식', need: { jam: 2 }, reward: { gold: 80, aff: 2, rep: 3, items: { meat: 2 } }, minDay: 1, flag: 'met_gor',
    offer: ['우리 마을 꼬맹이들이 단 걸 먹고 싶다고 난리야.', '산딸기 잼 2병만 만들어 줄 수 있어?'],
    done: ['으하하! 꼬맹이들이 좋아하겠다!', '이건 답례야. 우리 마을 멧돼지 고기!'] },
  { id: 'gor2', npc: 'gor', title: '든든한 한 끼', need: { stew: 2 }, reward: { gold: 130, aff: 2, rep: 3, unlock: 'r_polish' }, minAff: 2, after: 'gor1',
    offer: ['추수 때라 일꾼들이 배가 고파. 고기 스튜 2그릇 부탁해!'],
    done: ['캬, 이 맛이야! 답례로 마을의 비법, 뿔 광택제 만드는 법을 알려줄게!'] },
  { id: 'gor3', npc: 'gor', title: '마을 울타리', need: { shield: 3 }, reward: { gold: 240, aff: 3, rep: 6 }, minAff: 4, after: 'gor2', flag: 'mine_open',
    offer: ['요즘 밭에 그림자 같은 게 어슬렁거려. 꼬맹이들이 무서워해.', '나무 방패 3개로 울타리를 보강하고 싶어.'],
    done: ['이제 꼬맹이들도 안심하고 잘 수 있겠다. 고마워, 친구!'] },

  { id: 'nyx1', npc: 'nyx', title: '따뜻한 차 한 잔', need: { moontea: 1 }, reward: { gold: 70, aff: 2, rep: 3, unlock: 'r_suncloak' }, minDay: 1, flag: 'met_nyx',
    offer: ['...달빛 차, 마셔 보고 싶어. 엄마가 자주 끓여 주던 거.'],
    done: ['...따뜻해. 고마워.', '이건... 할머니가 옛날에 우리 엄마한테 준 망토 도안이래. {name}한테 줄게.'] },
  { id: 'nyx2', npc: 'nyx', title: '해를 보고 싶어', need: { suncloak: 1 }, reward: { gold: 180, aff: 3, rep: 5, unlock: 'r_sunjar' }, minAff: 2, after: 'nyx1',
    offer: ['{name}, 그 망토... 햇빛가리개 망토 말이야.', '그걸 쓰면 나도 해를 볼 수 있을까? 만들어 줄 수 있어?'],
    done: ['...! 이거 쓰고, 내일 아침에 해 뜨는 걸 볼래!', '{name}도 같이 봐 줄 거지? 새벽 6시에 가게 앞에서!'] },
  { id: 'nyx3', npc: 'nyx', title: '병 속의 햇살', need: { sunjar: 1 }, reward: { gold: 260, aff: 3, rep: 6 }, minAff: 5, after: 'nyx2',
    offer: ['우리 동네 애들도 해를 보여 주고 싶어. 근데 다들 망토가 없어서...', '병에 햇빛을 담을 수 있다면 좋을 텐데.'],
    done: ['반짝반짝해...! 애들이 엄청 좋아할 거야!', '{name:은/는} 마법사야. 진짜로.'] },

  { id: 'varg1', npc: 'varg', title: '옛 친구에게 보내는 편지', need: {}, reward: { aff: 2, rep: 3, items: { letter_varg: 1 } }, minDay: 2, flag: 'met_varg', special: 'letter',
    offer: ['부탁이 하나 있다. 이 편지를 왕국의 국경 수비대장에게 전해 다오.', '이름은 브람. 30년 전... 내 목숨을 살려준 인간이다.', '낮에 그가 가게에 오면 건네주면 된다.'],
    done: [] },
  { id: 'varg2', npc: 'varg', title: '사냥꾼의 식탁', need: { stew: 3 }, reward: { gold: 210, aff: 2, rep: 5 }, minAff: 3, after: 'varg1', flag: 'letters_done',
    offer: ['젊은 늑대들이 사냥에서 돌아온다. 고기 스튜 3그릇을 준비해 줄 수 있나?'],
    done: ['녀석들도 네 스튜를 좋아하겠지. 고맙다.'] },
  { id: 'varg3', npc: 'varg', title: '그림자에 대비하라', need: { charm: 3 }, reward: { gold: 420, aff: 3, rep: 8 }, minAff: 4, flag: 'ruins_open', after: 'varg1',
    offer: ['그림자들이 녹턴의 마을까지 내려오고 있다.', '그림자 퇴치 부적 3장. 아이들을 지켜야 한다.'],
    done: ['...브람 녀석도 같은 걸 준비하고 있다고? 흥, 여전하군.'] },
];
G.D.requests.push(
  { id: 'gor4', npc: 'gor', title: '늪의 왕을 달래 줘', need: {}, special: 'flag', needFlag: 'toad_down', reward: { gold: 260, aff: 3, rep: 6, unlock: 'r_eel' }, after: 'gor1', flag: 'marsh_open',
    offer: ['달그늘 늪 북쪽 연못의 「늪의 왕 두꺼비」 말이야. 요즘 그림자 기운에 잔뜩 성이 났대.', '한 번 혼쭐을 내 주면 정신을 차릴 거야. 원래는 순한 녀석이거든.'],
    done: ['들었어! 늪의 왕이 얌전해졌다며? 우리 마을 어부들이 다시 늪에 나가기 시작했어!', '답례로 우리 마을 비법, 장어 꼬치 양념 만드는 법을 알려줄게. 산딸기가 비결이야!'] },
  { id: 'lea4', npc: 'lea', title: '물웅덩이 대모험', need: { frog_boots: 1 }, reward: { gold: 230, aff: 3, rep: 5, items: { lotus: 2 } }, minAff: 5, after: 'lea3', flag: 'marsh_open',
    offer: ['북쪽 늪에 가 보고 싶은데, 신발이 자꾸 젖어서... 방수 장화 하나 만들어 줄래?'],
    done: ['완벽해! 이제 물웅덩이에 첨벙첨벙 뛰어들 수 있어!', '늪에서 예쁜 꽃을 땄어. 밤에만 핀다는데, 너 가져!'] },
  { id: 'bram4', npc: 'bram', title: '수비대의 젖은 발', need: { frog_boots: 2 }, reward: { gold: 320, aff: 2, rep: 6 }, minAff: 3, after: 'bram1', flag: 'marsh_open',
    offer: ['북쪽 늪지대 순찰을 시작했는데, 병사들 발이 퉁퉁 불었다네.', '방수 장화 2켤레를 부탁하지.'],
    done: ['고맙네. 늪에서 고블린 어부들을 만났는데... 손을 흔들어 주더군. 나도 흔들어 줬지.'] },
  { id: 'elin4', npc: 'elin', title: '늪의 푸른 불꽃', need: { wisp_ember: 3 }, reward: { gold: 280, aff: 3, rep: 5, unlock: 'r_lotus' }, minAff: 4, after: 'elin2', flag: 'marsh_open',
    offer: ['늪에 떠다니는 도깨비불, 사실 균열 이전부터 있던 오래된 정령이래요!', '불씨 3개만 구해 주시면 연구해 볼게요. 꺼지지 않는 불... 두근거려요!'],
    done: ['역시! 도깨비불은 낮과 밤의 경계에서만 태어나요. 이 갈림길처럼요.', '보답으로 고대 연꽃 영약의 제조법을 드릴게요. 학회 금서에서 찾았어요. 쉿!'] },
  { id: 'nyx4', npc: 'nyx', title: '하늘에 띄우는 소원', need: { wish_lamp: 1 }, reward: { gold: 400, aff: 3, rep: 6 }, minAff: 6, after: 'nyx2', flag: 'r_wish',
    offer: ['{name}, 유성우 날에 떨어진 별로 등불을 만들 수 있대.', '하늘에 띄우면 소원이 이루어진대. ...나도 빌고 싶은 소원이 있어.'],
    done: ['고마워! 소원은... 비밀이야.', '...{name:과/와} 레아랑, 계속 같이 놀 수 있게 해 달라고 빌 거야. 아, 말해 버렸다.'] },
  { id: 'varg4', npc: 'varg', title: '사냥단의 보양식', need: { eel_skewer: 2 }, reward: { gold: 300, aff: 2, rep: 6 }, minAff: 4, after: 'varg2', flag: 'r_eel',
    offer: ['붉은 달이 뜨는 밤이면 젊은 늑대들이 날뛴다. 힘을 쓸 곳이 필요하지.', '장어 꼬치 2개. 녀석들 배를 든든히 채워 주고 싶다.'],
    done: ['흥, 녀석들이 꼬리를 흔들며 먹더군. ...나도 하나 먹었다.'] },
  { id: 'toto1', npc: 'toto', title: '황금 잉어를 찾아서', need: { goldcarp: 1 }, reward: { gold: 250, aff: 3, rep: 5, unlock: 'r_carp' }, minDay: 4, flag: 'met_toto',
    offer: ['있지, 「황금 잉어」 본 적 있어? 낮과 밤 모두에게 행운을 부르는 물고기래.', '한 마리만 구해다 주면, 내 비장의 장식품 설계도를 줄게! 반짝 미끼를 쓰면 잘 문다던데~'],
    done: ['우와아...! 진짜 황금빛이야! 꼬리가 하나 더 자랄 것 같아!', '약속대로 「황금 잉어 장식」 설계도! 이거 왕도랑 녹턴 둘 다에서 난리 날걸?'] },
);
G.D.requestById = {};
G.D.requests.forEach((r) => (G.D.requestById[r.id] = r));

// board requests (generic) — generated from these pools
G.D.boardPool = {
  day: [
    { from: '마을 주민', items: ['potion', 'jam', 'skewer', 'stew', 'shield'] },
    { from: '모험가 길드', items: ['potion', 'ironsword', 'shield', 'glowlamp', 'manapotion'] },
    { from: '왕도 상인 조합', items: ['perfume', 'necklace', 'glowlamp', 'staff', 'golemcharm'] },
    { from: '국경 수비대', items: ['ironsword', 'shield', 'potion', 'charm', 'riftblade'] },
  ],
  night: [
    { from: '녹턴 주민회', items: ['jam', 'stew', 'moontea', 'polish'] },
    { from: '고블린 시장', items: ['jam', 'skewer', 'polish', 'nightbrew'] },
    { from: '흡혈 귀족 가문', items: ['suncloak', 'sunjar', 'necklace', 'perfume', 'golemcharm'] },
    { from: '늑대 사냥단', items: ['stew', 'nightbrew', 'shield', 'charm', 'staff'] },
  ],
};

// market news / trends
G.D.trends = [
  { text: '왕국 기사단의 정기 훈련 — 낮 손님들의 무기 수요 증가!', faction: 'day', cat: 'weapon', mult: 1.3 },
  { text: '왕도에서 감기 유행 — 낮 손님들의 물약 수요 증가!', faction: 'day', cat: 'potion', mult: 1.3 },
  { text: '왕국 수확제 — 낮 손님들의 음식 수요 증가!', faction: 'day', cat: 'food', mult: 1.25 },
  { text: '귀족들의 무도회 시즌 — 낮 손님들의 사치품 수요 증가!', faction: 'day', cat: 'luxury', mult: 1.3 },
  { text: '녹턴 달맞이 축제 — 밤 손님들의 음식 수요 증가!', faction: 'night', cat: 'food', mult: 1.3 },
  { text: '녹턴 마법 학원 시험 기간 — 밤 손님들의 마법 용품 수요 증가!', faction: 'night', cat: 'magic', mult: 1.3 },
  { text: '뱀파이어 가문의 혼례 — 밤 손님들의 사치품 수요 증가!', faction: 'night', cat: 'luxury', mult: 1.35 },
  { text: '늑대 사냥단 출정 — 밤 손님들의 방어구 수요 증가!', faction: 'night', cat: 'armor', mult: 1.3 },
  { text: '오늘은 조용한 하루. 특별한 소식은 없다.', faction: null },
];

// enemies
G.D.enemies = {
  slime: { name: '슬라임', hp: 4, dmg: 1, speed: 22, ai: 'hop', w: 12, h: 9, drops: [['jelly', 1, 2, 1]], sprite: 'slime' },
  slime_blue: { name: '푸른 슬라임', hp: 7, dmg: 1, speed: 26, ai: 'hop', w: 12, h: 9, drops: [['jelly', 1, 3, 1], ['crystal', 1, 1, 0.08]], sprite: 'slime', pal: 'slime_blue' },
  boar: { name: '멧돼지', hp: 9, dmg: 2, speed: 28, ai: 'charge', w: 14, h: 9, drops: [['meat', 1, 2, 1], ['leather', 1, 1, 0.75]], sprite: 'boar' },
  bat: { name: '동굴 박쥐', hp: 3, dmg: 1, speed: 44, ai: 'flutter', w: 10, h: 8, fly: true, drops: [['bat_wing', 1, 1, 0.85]], sprite: 'bat' },
  golem: { name: '바위 골렘', hp: 22, dmg: 3, speed: 14, ai: 'slam', w: 16, h: 12, drops: [['stone', 2, 4, 1], ['golem_core', 1, 1, 0.3], ['crystal', 1, 1, 0.35]], sprite: 'golem' },
  shade: { name: '그림자', hp: 10, dmg: 2, speed: 26, ai: 'blink', w: 12, h: 10, drops: [['shadow', 1, 1, 0.65]], sprite: 'shade' },
  shade_knight: { name: '그림자 기사', hp: 110, dmg: 3, speed: 30, ai: 'knight', w: 18, h: 14, boss: true, drops: [['shadow', 4, 6, 1], ['rift_shard', 2, 3, 1]], sprite: 'knight' },
  crystal_crab: { name: '수정 집게게', hp: 12, dmg: 2, speed: 18, ai: 'spit', w: 14, h: 9, drops: [['crystal', 1, 1, 0.55], ['stone', 1, 2, 1]], sprite: 'crab' },
  shade_guard: { name: '그림자 방패병', hp: 18, dmg: 2, speed: 20, ai: 'guard', w: 14, h: 14, drops: [['shadow', 1, 2, 0.85], ['iron', 1, 1, 0.3]], sprite: 'guard' },
  rift_heart: { name: '균열의 심장', hp: 200, dmg: 3, speed: 0, ai: 'heart', w: 36, h: 30, boss: true, drops: [['rift_core', 1, 1, 1]], sprite: 'heart' },
};

// ============================================================
//  EXPANSION — 달그늘 늪 · 낚시 · 행상인 · 달력 이벤트
// ============================================================
Object.assign(G.D.items, {
  // marsh materials
  reed: { name: '갈대', icon: ['reed', { a: '#c8b86a', d: '#6a8a3a' }], cat: 'mat', value: 4, desc: '늪가에 무성한 갈대. 엮으면 바구니가 된다.' },
  willow: { name: '버들가지', icon: ['log', { y: '#d8d0a0', r: '#8a7a4a', s: '#5a4e2e' }], cat: 'mat', value: 9, desc: '늪의 버드나무에서 꺾은 낭창낭창한 가지. 잘 휘고 잘 안 부러진다.' },
  lotus: { name: '달그늘 연꽃', icon: ['lotus', { a: '#f0b0e0', d: '#3e8a5a' }], cat: 'mat', value: 24, desc: '밤에만 꽃잎을 여는 연꽃. 은은한 마력이 맺혀 있다.' },
  frog_skin: { name: '늪개구리 가죽', icon: ['leather', { a: '#7aa84a' }], cat: 'mat', value: 13, desc: '물이 스미지 않는 미끈한 가죽.' },
  wisp_ember: { name: '도깨비불 불씨', icon: ['orb', { a: '#7af0c8', b: '#2a6a5a', c: '#e0fff4' }], cat: 'mat', value: 28, desc: '꺼지지 않는 푸른 불씨. 손에 쥐면 간지럽다.' },
  star_shard: { name: '별조각', icon: ['crystal', { a: '#fff0a0' }], cat: 'mat', value: 60, desc: '유성우가 내린 밤, 갈림길에 떨어진 별의 조각. 따뜻하게 빛난다.' },
  // fish
  minnow: { name: '붕어', icon: ['fish', { a: '#a8a890', d: '#e8e0c0' }], cat: 'mat', value: 8, desc: '어디서나 잡히는 평범한 물고기. 구우면 맛있다.' },
  catfish: { name: '메기', icon: ['fish', { a: '#6a6a5a', d: '#a8a088' }], cat: 'mat', value: 19, desc: '수염이 멋진 늪의 터줏대감.' },
  eel: { name: '늪장어', icon: ['eel', { a: '#4a5a3a', d: '#c8b070' }], cat: 'mat', value: 26, desc: '힘이 장사인 장어. 늑대인간들의 보양식.' },
  crab: { name: '진흙게', icon: ['crab', { a: '#c86a4a' }], cat: 'mat', value: 21, desc: '진흙 속에 숨어 사는 게. 집게를 조심하자.' },
  moontrout: { name: '달빛송어', icon: ['fish', { a: '#8aa8e8', d: '#e0e8ff' }], cat: 'mat', value: 34, desc: '밤에만 수면 가까이 올라오는 은빛 송어.' },
  ghostfish: { name: '유령 물고기', icon: ['fish', { a: '#b0f0e0', d: '#ffffff' }], cat: 'mat', value: 48, desc: '몸이 반쯤 투명한 늪의 물고기. 밤의 늪에서만 잡힌다.' },
  goldcarp: { name: '황금 잉어', icon: ['fish', { a: '#f0c040', d: '#fff0a0' }], cat: 'mat', value: 95, desc: '전설의 황금 잉어. 낮과 밤 모두에게 행운의 상징이다.' },
  oldboot: { name: '낡은 장화', icon: ['boot', { a: '#6a5a4a' }], cat: 'mat', value: 1, desc: '...누가 버린 걸까. 고블린 아이들은 이걸로 축구를 한다.' },
  bait: { name: '반짝 미끼', icon: ['jelly', { a: '#f08ac0' }], cat: 'mat', value: 5, desc: '젤리와 버섯을 뭉친 미끼. 낚시할 때 자동으로 쓰이며, 귀한 물고기가 잘 문다.' },
  // products
  grilled_fish: { name: '생선 꼬치구이', icon: ['skewer', { a: '#c8a070', d: '#a8a890' }], cat: 'food', value: 32, taste: { day: 1.25, night: 1.1 }, heal: 3, stam: 18, desc: '소금만 뿌려 구운 생선. 어부와 모험가의 소울푸드.' },
  fish_soup: { name: '늪지 생선 수프', icon: ['bowl', { a: '#d8c890' }], cat: 'food', value: 60, taste: { day: 1.0, night: 1.45 }, heal: 4, stam: 35, desc: '메기와 버섯을 푹 끓인 수프. 고블린 마을의 겨울 음식.' },
  eel_skewer: { name: '장어 꼬치', icon: ['skewer', { a: '#8a5a2a', d: '#4a5a3a' }], cat: 'food', value: 70, taste: { day: 0.95, night: 1.55 }, heal: 3, stam: 55, desc: '달콤한 산딸기 양념을 발라 구운 장어. 늑대 사냥단 출정 전 필수 메뉴.' },
  lotus_elixir: { name: '연꽃 영약', icon: ['potion', { a: '#f0b0e0' }], cat: 'magic', value: 125, taste: { day: 1.35, night: 1.35 }, heal: 8, stam: 40, desc: '달그늘 연꽃의 마력을 담은 영약. 상처와 피로를 한 번에 씻어낸다.' },
  reed_basket: { name: '갈대 바구니', icon: ['basket', { a: '#c8b86a' }], cat: 'goods', value: 46, taste: { day: 1.4, night: 0.9 }, desc: '튼튼하게 엮은 바구니. 장보러 가는 주민들에게 인기.' },
  frog_boots: { name: '방수 장화', def: 1, icon: ['boot', { a: '#6a9a4a' }], cat: 'armor', value: 98, taste: { day: 1.35, night: 1.15 }, desc: '늪개구리 가죽으로 만든 장화. 물웅덩이도 무섭지 않다.' },
  wisp_lantern: { name: '도깨비불 등롱', icon: ['lantern', { a: '#7af0c8' }], cat: 'goods', value: 150, taste: { day: 0.8, night: 1.75 }, desc: '꺼지지 않는 푸른 불이 깃든 등롱. 밤의 종족에게 고향의 불빛.' },
  wish_lamp: { name: '소원 등불', icon: ['lamp', { a: '#fff0a0' }], cat: 'luxury', value: 260, taste: { day: 1.45, night: 1.45 }, desc: '별조각을 품은 종이 등불. 하늘에 띄우면 소원이 이루어진다고 한다.' },
  carp_charm: { name: '황금 잉어 장식', icon: ['fish', { a: '#f0c040', d: '#7ae8ff' }], cat: 'luxury', value: 390, taste: { day: 1.4, night: 1.4 }, desc: '황금 잉어를 금과 수정으로 본뜬 장식. 상인과 귀족 모두가 탐내는 행운의 부적.' },
});

G.D.recipes.push(
  { id: 'grilled_fish', station: 'pot', out: 'grilled_fish', need: { minnow: 2, wood: 1 }, time: 20, unlock: 'rod_get' },
  { id: 'bait', station: 'pot', out: 'bait', need: { jelly: 1, mushroom: 1 }, time: 10, n: 3, unlock: 'rod_get' },
  { id: 'fish_soup', station: 'pot', out: 'fish_soup', need: { catfish: 1, mushroom: 1, reed: 1 }, time: 40, unlock: 'marsh_open' },
  { id: 'eel_skewer', station: 'pot', out: 'eel_skewer', need: { eel: 1, berry: 2 }, time: 30, unlock: 'r_eel' },
  { id: 'lotus_elixir', station: 'pot', out: 'lotus_elixir', need: { lotus: 1, crystal: 1, jelly: 1 }, time: 50, unlock: 'r_lotus' },
  { id: 'reed_basket', station: 'bench', out: 'reed_basket', need: { reed: 4, willow: 1 }, time: 30, unlock: 'marsh_open' },
  { id: 'frog_boots', station: 'bench', out: 'frog_boots', need: { frog_skin: 2, leather: 1 }, time: 50, unlock: 'marsh_open' },
  { id: 'wisp_lantern', station: 'bench', out: 'wisp_lantern', need: { wisp_ember: 2, iron: 1, reed: 2 }, time: 50, unlock: 'r_wisp' },
  { id: 'wish_lamp', station: 'bench', out: 'wish_lamp', need: { star_shard: 2, reed: 2, willow: 1 }, time: 50, unlock: 'r_wish' },
  { id: 'carp_charm', station: 'bench', out: 'carp_charm', need: { goldcarp: 1, gold: 1, crystal: 1 }, time: 60, unlock: 'r_carp' },
  { id: 'rod2', station: 'bench', tool: ['rod', 2], need: { willow: 3, iron: 2, reed: 2 }, time: 40, name: '버들 낚싯대', icon: ['rod', { r: '#c8b070', m: '#d8e0ec' }], desc: '탄력 좋은 버들가지 낚싯대. 낚시 판정이 넓어지고 귀한 물고기가 잘 잡힌다.', unlock: 'marsh_open' },
  { id: 'rod3', station: 'bench', tool: ['rod', 3], need: { oldwood: 2, gold: 2, wisp_ember: 1 }, time: 50, name: '황금 낚싯대', icon: ['rod', { r: '#f0c840', m: '#7af0c8' }], desc: '전설의 물고기도 놓치지 않는 명품 낚싯대.', unlock: 'r_tier3' },
);
G.D.recipeById = {};
G.D.recipes.forEach((r) => (G.D.recipeById[r.id] = r));
G.D.tools.rod = ['없음', '낡은 낚싯대', '버들 낚싯대', '황금 낚싯대'];

// fishing tables: [item, weight, difficulty(0-1)], filtered by time
G.D.fishTables = {
  crossroads: { day: [['minnow', 60, 0.15], ['catfish', 22, 0.4], ['crab', 8, 0.35], ['goldcarp', 1.2, 0.85], ['oldboot', 9, 0.05]],
    night: [['minnow', 45, 0.15], ['catfish', 20, 0.4], ['moontrout', 22, 0.55], ['goldcarp', 1.2, 0.85], ['oldboot', 9, 0.05]] },
  forest: { day: [['minnow', 70, 0.15], ['catfish', 14, 0.4], ['goldcarp', 1.8, 0.85], ['oldboot', 12, 0.05]],
    night: [['minnow', 50, 0.15], ['moontrout', 26, 0.55], ['goldcarp', 1.8, 0.85], ['oldboot', 12, 0.05]] },
  marsh: { day: [['minnow', 30, 0.15], ['catfish', 30, 0.4], ['eel', 22, 0.65], ['crab', 14, 0.35], ['goldcarp', 2.2, 0.85], ['oldboot', 6, 0.05]],
    night: [['catfish', 24, 0.4], ['eel', 24, 0.65], ['crab', 10, 0.35], ['ghostfish', 18, 0.75], ['moontrout', 12, 0.55], ['goldcarp', 2.2, 0.85], ['oldboot', 6, 0.05]] },
};

// new customers
G.D.customerTypes.day.push(
  { id: 'fisher', name: '늪지 어부', budget: 0.9, likes: ['food', 'goods', 'armor'], w: 2, gen: (r) => ({ skin: r.pick(SKIN_H), hair: r.pick(HAIR_H), hairStyle: r.pick(['short', 'bald', 'bob']), top: r.pick(['#5a8aa8', '#4a7a6a', '#8a7a5a']), bottom: '#4a4a3a', hat: 'straw', hatCol: '#c8b070', beard: r.chance(0.4), apron: r.chance(0.3) ? '#6a8a5a' : null }) },
);
G.D.customerTypes.night.push(
  { id: 'lizard', name: '리자드맨 전사', budget: 1.15, likes: ['armor', 'food', 'weapon'], w: 1, gen: (r) => { const sk = r.pick(['#5a9a7a', '#4a8a5a', '#7a9a4a']); return { skin: sk, hair: sk, hairStyle: 'bald', tail: true, tailCol: sk, top: r.pick(['#8a6a3a', '#5a4a3a']), bottom: '#3a3a2a', eyes: '#f0d040', glow: true, body: 'big' }; } },
);

// board pools
G.D.boardPool.day.push({ from: '늪지 어부 조합', items: ['grilled_fish', 'reed_basket', 'frog_boots', 'fish_soup', 'lotus_elixir'] });
G.D.boardPool.night.push({ from: '도깨비 야시장', items: ['fish_soup', 'eel_skewer', 'wisp_lantern', 'grilled_fish', 'wish_lamp'] });

// marsh enemies
Object.assign(G.D.enemies, {
  bogfrog: { name: '늪개구리', hp: 8, dmg: 1, speed: 30, ai: 'leap', w: 13, h: 9, drops: [['frog_skin', 1, 1, 0.8], ['meat', 1, 1, 0.3]], sprite: 'frog' },
  wisp: { name: '도깨비불', hp: 6, dmg: 1, speed: 34, ai: 'wisp', w: 10, h: 10, fly: true, drops: [['wisp_ember', 1, 1, 0.75]], sprite: 'wisp', glow: '#7af0c8' },
  toadking: { name: '늪의 왕 두꺼비', hp: 80, dmg: 2, speed: 26, ai: 'toad', w: 26, h: 16, boss: true, drops: [['frog_skin', 3, 4, 1], ['goldcarp', 1, 1, 1], ['lotus', 2, 3, 1]], sprite: 'toad' },
});

// wandering peddler — appears at the crossroads stall
G.D.npcs.toto = {
  name: '토토', title: '떠돌이 여우 행상인', faction: 'peddler', noVisit: true,
  spec: { skin: '#f4d4b0', hair: '#e8883a', hairStyle: 'long', ears: 'wolf', tail: true, tailCol: '#e8883a', top: '#8a3a5a', bottom: '#3a2a3a', cape: true, capeCol: '#d8a040', eyes: '#f0c040', blush: true },
  gifts: { love: ['goldcarp', 'wish_lamp', 'necklace'], like: ['grilled_fish', 'jam', 'star_shard'] },
  talk: [
    ['어서 오세요~ 토토의 떠돌이 상점! 낮에도 밤에도 장사하는 건 너만이 아니라구.', '나? 여우 요괴야. 낮의 길도 밤의 길도 다 알지. 꼬리가 아홉 개가 되면 알려 줄게.', '미라 할머니한테 외상 달아 둔 게 좀 있는데... 아, 아니야. 못 들은 걸로 해.'],
    ['루멘 왕도의 향수, 녹턴의 광택제... 다 내가 옮겨 주던 시절이 있었지.', '물건은 거짓말을 안 해. 좋은 물건은 낮이든 밤이든 좋은 법이야.', '이 갈림길이 다시 북적이니까 나도 신나! 장사꾼은 사람 냄새가 좋거든.'],
    ['너랑 장사하면 꼬리가 하나 더 자랄 것 같아. 진짜로.', '언젠가 낮과 밤의 시장을 하나로 잇는 대상단을 만들 거야. 너도 같이 할래?', '할머니가 그러셨어. "토토야, 장사는 사람을 잇는 일이란다." ...이제야 알 것 같아.'],
  ],
};
// small talk once the raid has brought both sides together (replaces the older lines from ♥2 on)
const TALK_LATE = {
  lea: ['요즘 닉스랑 해 질 녘에 같이 순찰 돌아! ...순찰이라기보단 산책이지만.', '{name}, 우리 길드 게시판에 「황혼상점 납품 의뢰」가 생겼어! 가게 이름이 붙은 거야!', '용사는 마왕을 쓰러뜨리는 사람인 줄 알았거든. 지금은... 모두를 지키는 사람 같아.'],
  bram: ['바르그 녀석과 매주 술을 마시네. 30년 치 이야기라 끝이 안 나는군.', '수비대에 마족 지원자가 들어왔네. 처음엔 다들 굳었지만... 요즘은 같이 밥을 먹더군.', '자네 할머니가 보고 있다면, 분명 웃고 있을 걸세.'],
  elin: ['「황혼의 갈림길 협정」 보고서, 왕궁에서 통과됐어요! 이제 공식적으로 평화예요.', '균열 조각이 봉인 뒤로 따뜻해졌어요. 성질이 바뀌었나 봐요. 연구할 게 산더미예요!', '닉스가 밤하늘 별자리를 가르쳐 줬어요. 마족들은 별 이름이 완전히 달라요!'],
  gor: ['드디어 낮에 밭일을 해 봤어! 해 아래서 호박이 자라는 걸 봤다고! 으하하!', '인간 마을 꼬맹이들이 우리 밭에 서리하러 와. ...몇 개는 일부러 남겨 두지.', '{name} 덕분에 인간 농부랑 씨앗을 바꿨어. 이번 가을이 기대돼.'],
  nyx: ['레아랑 해 질 녘마다 만나. 레아는 해 얘기, 나는 달 얘기를 해.', '{name}, 이 가게는 언제 와도 따뜻해. 낮이든 밤이든.', '레아가 그러는데, 낮 사람들도 밤을 조금 무서워한대. ...우리랑 똑같네.'],
  varg: ['브람 녀석, 술이 약해졌더군. 세 잔에 노래를 부르더라.', '늑대 일족 젊은 놈들이 인간 마을에 장을 보러 간다. 30년 전엔 상상도 못 했지.', '미라에게 진 빚은... 이 가게를 지키는 걸로 갚겠다.'],
};
for (const id in TALK_LATE) if (G.D.npcs[id]) G.D.npcs[id].talkLate = TALK_LATE[id];

// peddler stock: recipe scrolls & rare goods
G.D.peddler = {
  scrolls: [
    { flag: 'r_perfume', price: 180, minRank: 0 },
    { flag: 'r_glowlamp', price: 260, minRank: 0, req: 'mine_open' },
    { flag: 'r_charm', price: 300, minRank: 1, req: 'mine_open' },
    { flag: 'r_necklace', price: 420, minRank: 1, req: 'mine_open' },
    { flag: 'r_lotus', price: 380, minRank: 1, req: 'marsh_open' },
    { flag: 'r_wisp', price: 450, minRank: 2, req: 'marsh_open' },
    { flag: 'r_golemcharm', price: 650, minRank: 2, req: 'mine_open' },
    { flag: 'r_carp', price: 700, minRank: 2, req: 'marsh_open' },
    { flag: 'r_riftblade', price: 900, minRank: 3, req: 'ruins_open' },
  ],
  goods: [
    { id: 'bait', n: 5, price: 30 },
    { id: 'oldwood', n: 2, price: 55 },
    { id: 'crystal', n: 1, price: 70, req: 'mine_open' },
    { id: 'gold', n: 1, price: 105, req: 'mine_open' },
    { id: 'golem_core', n: 1, price: 230, req: 'mine_open', minRank: 2 },
    { id: 'lotus', n: 1, price: 60, req: 'marsh_open' },
    { id: 'star_shard', n: 1, price: 160, minRank: 2 },
  ],
};

// calendar events — one per day at most
G.D.events = {
  knights: { name: '기사단 원정일', icon: '⚔', faction: 'day', desc: '왕국 기사단이 원정을 떠나는 날. 낮 손님이 늘고, 무기·방어구·물약이 잘 팔린다.', cats: ['weapon', 'armor', 'potion'], mult: 1.3, rate: 1.35 },
  bloodmoon: { name: '붉은 달', icon: '🌕', faction: 'night', desc: '붉은 달이 뜨는 밤. 마족들이 들떠서 지갑을 연다. 대신 숲과 늪의 마물도 사나워진다.', cats: null, mult: 1.15, rate: 1.45 },
  meteor: { name: '유성우', icon: '✦', faction: 'night', desc: '별이 쏟아지는 밤. 21시 이후 갈림길에 별조각이 떨어진다.', cats: ['luxury'], mult: 1.2, rate: 1.1 },
  market: { name: '황혼 장날', icon: '⚖', faction: null, desc: '떠돌이 행상인 토토가 갈림길 노점을 연다.', cats: null, mult: 1, rate: 1 },
};
G.D.eventOf = function (day) {
  if (day < 3) return null;
  const m = day % 7;
  if (m === 5) return 'knights';
  if (m === 3) return 'bloodmoon';
  if (m === 0) return 'meteor';
  if (day === 4 || day % 3 === 0 || m === 1) return 'market';
  return null;
};

// ============================================================
//  v1.5 — 착용 장비 (방어구)
// ============================================================
G.D.items.twilight_mail = { name: '황혼의 갑옷', def: 2, icon: ['shield', { a: '#bc6a40', d: '#5a3c30', y: '#f0c060' }], cat: 'armor', value: 540, taste: { day: 1.45, night: 1.45 }, desc: '그림자 정수와 균열 조각을 철에 녹여 두드린 갑옷. 낮의 빛도 밤의 어둠도 튕겨 낸다. 균열의 잔향 깊은 곳을 위한 장비.' };
G.D.recipes.push({ id: 'twilight_mail', station: 'bench', out: 'twilight_mail', need: { iron: 6, shadow: 4, rift_shard: 3, leather: 3 }, time: 70, unlock: 'ending_done' });
