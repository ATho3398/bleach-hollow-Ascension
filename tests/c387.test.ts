// C.387 (GDD 234장 1·3 · 235장): 가방 알림 = 상태이상 풀 때만 · 같은 먹이 10분 2개 · 먹이 3유형(특식·일반 선호/비선호·싸구려) · 세이브 형식 70
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { BALANCE } from '../src/config/balance';
import { getFaction } from '../src/data/factions';
import { FOOD_IDS } from '../src/engine/faction';
import { FOOD_PREFS, foodReactionOf, foodTypeOf, NORMAL_FOODS } from '../src/engine/foodPref';
import { ELEMENTAL_IDS, ELEMENT_IDS, weaknessesOf } from '../src/data/elements';
import { doNestAction, feedFood, foodEffect, newNest } from '../src/engine/nest';
import { feedNest, foodReactionFor, migrateSave, newSaveData, SAVE_FORMAT_VERSION, SAVE_MIGRATIONS, MIN_LOADABLE_SAVE_FORMAT } from '../src/game';
import { useInventoryItem } from '../src/inventory';
import { grantRecoverFood } from '../src/recoverTutorial';
import { useLegacyMigrations } from './helpers/legacyGate';
import { uiSource } from './helpers/uiSource';

// C.446: 게임은 형식 87 미만을 열지 않는다(MIN_LOADABLE_SAVE_FORMAT 87) — 이 파일의 옛 형식 마이그레이션 시험 동안만 문턱을 내린다
useLegacyMigrations();

const read = (p: string) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');
const MIN = 60_000;
const T = 1_700_000_000_000;
const H = getFaction('hollow');
const NX = BALANCE.provisional.nest;

describe('234장 1: 가방 알림 = 상태이상이 풀렸을 때만', () => {
  it('약으로 상태이상을 풀면 cured 에 이름, 걸려 있지 않으면 빈 목록', () => {
    const s = newSaveData('hollow', T);
    s.shared.items['med-iv'] = 2;
    s.nest.weakened = true;
    const r = useInventoryItem(s, H, 'med-iv');
    expect(r).toMatchObject({ ok: true, cured: ['쇠약'] });
  });
  it('먹이를 먹여도 상태이상이 안 풀리면 cured 없음 → 알림 없음', () => {
    const s = newSaveData('hollow', T);
    s.shared.food.basic = 3;
    const r = useInventoryItem(s, H, 'food-basic');
    expect(r.ok && r.cured).toEqual([]);
  });
  it('가방 화면: cured 가 있을 때만 "○○이(가) 풀렸다" 알림, 일반 사용은 상태창 연출만', () => {
    const l = uiSource('lcdScreens');
    expect(l).toContain("if (r.ok && r.cured?.length) showToast({ eyebrow: '가방', title: fixParticles(`${r.cured.join('·')}이(가) 풀렸습니다`) }, 0, 2400);");
    expect(l).toContain('else if (r.ok) useFx(faction, save, e, art, before);'); // C.915: 뱉음 삭제 — 과식만 따로 띠
  });
});

describe('234장 3: 같은 먹이 10분에 2개 → C.915 삭제 (과식으로, GDD 3-5 v6.631)', () => {
  it('엔진: 같은 종류를 연달아 먹여도 거절 없이 먹는다', () => {
    const n = newNest(T);
    n.hunger = 90;
    for (let i = 0; i < 4; i++) expect(feedFood(n, 'basic', T + i * MIN)).toBe('ate');
    expect(n.hunger).toBe(90 - 4 * foodEffect('basic').hunger);
  });
  it('세이브: 같은 먹이 3개째도 먹고 하나 쓴다 · 런 로그 vitals refuse 없음', () => {
    const s = newSaveData('hollow', T);
    s.nest.hunger = 60;
    s.shared.food.sushi = 5;
    const now = Date.now();
    for (let i = 0; i < 3; i++) expect(feedNest(s, 'sushi', now)).toBe('ate');
    expect(s.shared.food.sushi).toBe(2);
    expect(s.runLog.vitals.some((v) => v.kind === 'refuse')).toBe(false);
    expect(useInventoryItem(s, H, 'food-sushi')).toMatchObject({ ok: true });
    expect(s.shared.food.sushi).toBe(1);
  });
  it('방: 과식이면 알림 띠(합니다체), 옛 거절 말풍선(picky) 호출 없음', () => {
    const r = read('src/ui/roomView.ts');
    expect(r).not.toContain("return say(pickLine(room.talk, 'picky'));");
    expect(r).toContain("if (fed === 'overfed') showToast(");
    expect(NX.overfeed.freeTimes).toBe(2);
  });
});

describe('235장: 먹이 3유형', () => {
  it('14종 = 일반 6 · 특식 6 · 싸구려 2 (C.391 GDD 239장: 특식 살점·정화 추가), 옛 id 매핑(간식 → 싸구려, 고기·사냥감 → 일반, 보양·잔치 → 특식)', () => {
    const by = (t: string) => FOOD_IDS.filter((f) => foodTypeOf(f) === t);
    expect(FOOD_IDS).toHaveLength(17); // C.919 잔칫상 삭제 // C.718 + 말린 생선·오리히메 특제 요리 // C.711 + 보급 '간편식'(instant) // + 튜토리얼 전용 '첫 끼니'(GDD 241-B 5, 특식 유형·공용 이름)
    expect(by('normal')).toHaveLength(6);
    expect(by('special')).toEqual(['tonic', 'flesh', 'elixir', 'purify', 'relic', 'orihime', 'tutorial']);
    expect(by('cheap')).toEqual(['snack', 'scrap', 'instant', 'driedfish']);
    expect([foodTypeOf('basic'), foodTypeOf('hearty')]).toEqual(['normal', 'normal']);
    for (const id of ['hollow', 'shinigami'] as const) for (const f of FOOD_IDS) expect(getFaction(id).foodNames[f].length).toBeGreaterThan(0);
  });
  it('특식 = 먹이마다 배부름 + 득실 (C.391 GDD 239장): 대식 · 응축 · 살점 · 재생 · 정화 · 진상품(판매가 = 넘침 골드)', () => {
    const n = newNest(T);
    Object.assign(n, { hunger: 60, risk: 10, condition: 5, hpFraction: 0.3, bond: 10 }); // C.919 잔칫상(대식) 삭제 — 옛 대식 먹은 뒤 값에서 시작
    expect([n.hunger, n.risk, n.condition]).toEqual([60, 10, 5]);
    doNestAction(n, 'feed', 'tonic', T); // 배부름 8, 컨디션 +25
    expect([n.hunger, n.condition]).toEqual([52, 30]);
    doNestAction(n, 'feed', 'flesh', T); // 배부름 20, 리스크 +20
    expect([n.hunger, n.risk]).toEqual([32, 30]);
    doNestAction(n, 'feed', 'elixir', T); // 배부름 10, 체력 가득, 컨디션 −10
    expect([n.hunger, n.hpFraction, n.condition]).toEqual([22, 1, 20]);
    const bond = n.bond;
    doNestAction(n, 'feed', 'purify', T); // 배부름 5, 리스크 −15, 교감 −1
    expect([n.hunger, n.risk, n.bond]).toEqual([17, 15, bond - 1]);
    expect(foodEffect('relic')).toMatchObject({ hunger: 10, condition: 0, risk: 0 });
    expect((NX.foods as Record<string, unknown>).feast).toBeUndefined(); // C.919 잔칫상 삭제
    expect(NX.foods.tonic).toMatchObject({ hunger: 8, condition: 25 });
    expect(NX.foods.flesh).toMatchObject({ hunger: 20, risk: 20 });
    expect(NX.foods.elixir).toMatchObject({ hunger: 10, hpFull: true, condition: -10 });
    expect(NX.foods.purify).toMatchObject({ hunger: 5, risk: -15, bond: -1 });
  });
  it('일반: 배부름 8(C.391)·교감 +1, 선호 ×2, 비선호 배부름 ×0.5·교감 0, 연달아 2번째부터 교감 −1', () => {
    const n = newNest(T);
    Object.assign(n, { hunger: 100, bond: 10 });
    doNestAction(n, 'feed', 'basic', T);
    expect([n.hunger, n.bond]).toEqual([92, 11]);
    doNestAction(n, 'feed', 'basic', T, 'like');
    expect([n.hunger, n.bond]).toEqual([76, 13]);
    doNestAction(n, 'feed', 'basic', T, 'dislike');
    expect([n.hunger, n.bond, n.dislikeRun]).toEqual([72, 13, 1]);
    doNestAction(n, 'feed', 'basic', T, 'dislike');
    expect([n.hunger, n.bond, n.dislikeRun]).toEqual([68, 12, 2]);
    doNestAction(n, 'feed', 'basic', T);
    expect(n.dislikeRun).toBe(0);
  });
  it('싸구려: 배부름 4(C.391), 먹을 때마다 교감 −1 (하루 한도와 상관없이)', () => {
    const n = newNest(T);
    Object.assign(n, { hunger: 100, bond: 5 });
    doNestAction(n, 'feed', 'snack', T, 'cheap');
    expect([n.hunger, n.bond]).toEqual([96, 4]);
  });
  it('선호·비선호 = 진화체 속성 (사용자 추가): 자기 속성 먹이 선호, 약점 속성(나를 이기는 속성) 먹이 비선호', () => {
    for (const el of ELEMENTAL_IDS) {
      const p = FOOD_PREFS[el]!;
      const weak = weaknessesOf([el])[0]!;
      expect(p.dislike, el).toBe(FOOD_PREFS[weak]!.like);
    }
    for (const el of ELEMENT_IDS) {
      const p = FOOD_PREFS[el]!;
      expect(NORMAL_FOODS).toContain(p.like);
      expect(NORMAL_FOODS).toContain(p.dislike);
      expect(p.like).not.toBe(p.dislike);
    }
    expect(new Set(ELEMENT_IDS.map((e) => FOOD_PREFS[e]!.like)).size).toBe(6); // 6종 모두 누군가의 선호
    expect(foodReactionOf('roast', ['fire'])).toBe('like');
    expect(foodReactionOf('sushi', ['fire'])).toBe('dislike');
    expect(foodReactionOf('sushi', ['fire', 'water'])).toBe('like'); // 융합: 선호가 이긴다
    expect(foodReactionOf('basic', ['fire'])).toBe(null);
    expect(foodReactionOf('snack', ['fire'])).toBe('cheap');
    expect(foodReactionOf('tonic', ['fire'])).toBe(null);
  });
  it('이름: 15종 모두 두 종족 공통 (C.708 — 특식 = 옛 사신 이름)', () => {
    const S = getFaction('shinigami');
    for (const f of FOOD_IDS) {
      expect(H.foodNames[f]).toBe(S.foodNames[f]);
    }
    expect(H.foodNames.roast).toBe('구운 고기');
    expect(H.foodNames.sushi).toBe('초밥');
  });
  it('세이브 경로: 1단계(노멀) = 주먹밥 선호(배부름 16) · 검은 버섯 비선호(배부름 4) (C.391 일반 8)', () => {
    const s = newSaveData('hollow', T);
    s.nest.hunger = 100;
    s.shared.food.basic = 1;
    s.shared.food.mushroom = 1;
    expect(foodReactionFor(s, 'basic')).toBe('like');
    feedNest(s, 'basic', T);
    expect(s.nest.hunger).toBe(84);
    feedNest(s, 'mushroom', T);
    expect(s.nest.hunger).toBe(80);
  });
  it('방: 선호·비선호·싸구려 반응 말풍선(종족 설정), 코드에 종족 분기 없음', () => {
    const v = read('src/ui/roomView.ts');
    expect(v).toContain("if (reactKey) say(pickLine(room.talk, reactKey));");
    expect(v).toContain("if (reaction === 'like') window.setTimeout(() => main.isConnected && hopChar(), ACTION_FILL_MS);");
    for (const id of ['hollow', 'shinigami'] as const) {
      const t = getFaction(id).room!.talk!;
      for (const k of ['foodLike', 'foodDislike', 'foodCheap'] as const) expect(t[k]?.length).toBeGreaterThan(0);
    }
    for (const p of ['src/engine/foodPref.ts', 'src/engine/nest.ts', 'src/ui/roomView.ts']) expect(read(p)).not.toMatch(/=== '(hollow|shinigami)'/);
  });
  it('상점: 싸구려 건빵만 판매(C.591 사용자 2026-12-01 "상점은 이제 그 건빵? 싸구려 그거만 남겨놔." — 옛: 일반 먹이 + 싸구려 2종), 특식은 안 판다 (C.510)', () => {
    const g = BALANCE.shop.goldPrices;
    expect(g['food-snack']).toBeGreaterThan(0);
    for (const k of ['food-scrap', 'food-instant', 'food-driedfish']) expect(g[k]).toBeGreaterThan(0); // C.711 (사용자 2026-12-08 "보급먹이는 전부 다 상점에서 팔게 해.")
    for (const k of ['food-basic', 'food-hearty']) expect(g[k]).toBeUndefined();
    for (const k of ['food-tonic', 'food-feast']) expect(g[k]).toBeUndefined();
  });
});

describe('세이브 형식 70', () => {
  it('형식 70 · 문턱 54, 69 → 70 = 빈 foodStreak·dislikeRun 0, 옛 먹이 개수 그대로 + 새 종류 0', () => {
    expect([SAVE_FORMAT_VERSION, MIN_LOADABLE_SAVE_FORMAT]).toEqual([158, 87]); // C.919 형식 142 // C.777 형식 131 // C.767 형식 130 // C.748 형식 127 // C.732 형식 124 // C.731 형식 123 (옛 122) // C.672 형식 117 // C.661 형식 115 // C.659 형식 114 // C.650 형식 112 // C.648 형식 111 // C.618 형식 109 // C.595 형식 105 // C.506 펫 2번째 칸 // C.406 쇠약 시계·터치·숨은 모습
    const s = newSaveData('hollow', T) as unknown as Record<string, any>;
    delete s.nest.foodStreak;
    delete s.nest.dislikeRun;
    s.shared.food = { snack: 4, basic: 2, hearty: 1, tonic: 3, feast: 1 };
    s.meta.format = 69;
    SAVE_MIGRATIONS[69]!(s as never);
    expect([s.nest.foodStreak, s.nest.dislikeRun]).toEqual([{}, 0]);
    s.meta.format = 69;
    const m = migrateSave(JSON.parse(JSON.stringify(s)))!;
    expect(m.meta.format).toBe(158); // C.919 형식 142 (옛 141) // C.820 형식 135 (옛 134) // C.798 형식 134 (옛 133) // C.792 형式 132 (옛 131) // C.777 형식 131 (옛 130) // C.767 형식 130 (옛 129) // C.755 형식 129 (옛 128) // C.751 형식 128 (옛 127) // C.748 형식 127 (옛 126) // C.738 형식 126 (옛 125) // C.731 형식 123 (옛 122) // C.659 형식 114 (옛 113) // C.650 형식 112 (옛 111) // C.609 형식 108 (옛 107) // C.597 형식 106 (옛 105)
    expect(m.shared.food).toMatchObject({ snack: 4, basic: 2, hearty: 1, tonic: 4, sushi: 0, elixir: 0, relic: 0, scrap: 0 });
    expect(m.nest.foodStreak).toEqual({});
  });
});
