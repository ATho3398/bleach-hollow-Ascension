// 감성 문구 금지 (GDD 14-6 v6.320 사용자 2026-12-02 "가면이 깨져 쓰러짐 이딴거 다 뺴라니까 … 저런 감성문구는 내가 주는거 외엔 쓰지마"):
// 화면 문구(종족 설정·진화 연출·붕옥 안내·화면 코드)에 걷어 낸 묘사 문구가 다시 들어오지 않는지 목록으로 본다.
// 스토리 대사(src/data/story)와 갈래 지도 기척 힌트(사용자 승인 v6.313)는 검사하지 않는다.
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { FACTIONS } from '../src/data/factions';
import { TUTORIAL_WOUND } from '../src/data/help';
import { CUTSCENE } from '../src/data/evolution/cutscene';
import { EVOLVE_HINT } from '../src/ui/bha/growthLogic';
import { uiFiles } from './helpers/uiSource';

/** 걷어 낸 대표 묘사 문구 (부분 일치) */
const BANNED = [
  '가면이 깨져', '가면이 깨진', '가면이 부서지', '가면을 깨고', '가면에 금이', '가면 아래', '가면 안이', '가면 속', '가면이 들끓', '가면이 쑤신', '가면의 균열',
  '틈에서', '틈으로', '빛 속에 녹', '영자로 흩어', '불러낸다 —', '불러내 굴복', '굶주린 몸이 흩어', '굶주린 영혼으로', '다시 혼백으로',
  '근질거린다', '공허가 몰려든다', '스며든다', '꿈틀거린다', '요동친다', '허물어지', '짐승의 껍질', '눈을 떴다', '새로 태어났다', '몸에 변화가 일어난다',
  '두 영혼을 삼킨다', '하나가 되었다', '작은 구슬', '반쯤 깨어난', '붕옥이 답한다', '끝없이 이어진다', '바람이 우는', '끝없는 밤의',
  // v6.329 사용자 "감성문구 다 빼 걍. 내가 다 쓸거니까." — 초월자 소개·토벌전 설명·꾸밈/말투 팩 이름
  '거둬들이는 자', '규칙 밖의 길', '한 몸에서 공명', '세 세계를 떠받치는', '숨어들어', '가로질러', '결판을', '아이젠을 막아선다', '마지막 싸움',
  '빛 흩어짐', '"고요"', '굶주린 짐승', '냉정한 포식자', '열혈 신입', '무뚝뚝한 무사',
  // C.620 물건 설명 한 줄(상점·우라하라·가방, blurbs.json) — 맛·느낌·묘사 대신 하는 일만
  '맛은 없다', '마음을 가라앉히는', '기운을 끌어올리는', '귀한 영약', '귀한 물건', '먹으면 아깝다', '함께 다닐 동료', '잘 다듬은', '무엇이 나올지 모르는', '써서 교감', '배를 채운다',
];

const SOURCES = [
  'src/data/factions/hollow.json',
  'src/data/factions/shinigami.json',
  'src/data/evolution/cutscene.json',
  'src/data/help/guides.json',
  'src/data/tutorial/lines.json', // C.918 대사 원본
  'src/ui/hogyokuView.ts',
  'src/ui/rebirthView.ts',
  ...uiFiles('battleView'),
  'src/ui/rankView.ts',
  'src/ui/bha/growthLogic.ts',
  'src/data/transcendents/transcendents.json',
  'src/data/shop/items.json',
  'src/data/shop/blurbs.json',
  'src/data/shop/wanderer.json',
];

describe('감성 문구 금지 (GDD 14-6)', () => {
  it.each(SOURCES)('%s 에 걷어 낸 묘사 문구가 없다', (path) => {
    const text = readFileSync(path, 'utf8');
    for (const b of BANNED) expect(text, b).not.toContain(b);
  });

  it('종족 설정의 컷인·연출 끝 줄·패배 이름은 말줄임(…) 없는 담백한 말', () => {
    for (const f of FACTIONS) {
      const lines = [
        f.defeatStateName, f.breakthroughText, f.rankLoseText,
        f.ascension.desc, f.ascension.cutin, ...f.ascension.completeText,
        f.liberation.baseEndText, f.liberation.endText,
        f.training.completeText,
        ...f.evolutionNearText,
        ...TUTORIAL_WOUND.map((c) => c.body), // C.918: 옛 종족 설정 tutorialWound → lines.json wound.N
      ];
      for (const l of lines) expect(l, `${f.id}: ${l}`).not.toMatch(/…/);
    }
  });

  it('진화 연출 줄과 결과 화면 진화 알림에 말줄임이 없다', () => {
    for (const ls of Object.values(CUTSCENE.lines)) for (const l of ls) expect(l).not.toMatch(/…/);
    expect(EVOLVE_HINT).not.toMatch(/…/);
  });
});
