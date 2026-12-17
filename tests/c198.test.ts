// C.198 (GDD 123장 1·2·3·4·6): 초반 긴장감(★1 기본 공격 묶음·적 공격 배율) · 홈 체력 유지 · 방 발밑 체력 막대 · 홈 회복(대기·온천·먹이·체력 포션) · 세이브 마이그레이션 54 → 55
import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { BALANCE } from '../src/config/balance';
import { getEnemy } from '../src/data/enemies';
import { getFaction } from '../src/data/factions';
import { getWandererItem } from '../src/data/shop';
import { createCombat, drainCombatEvents, step } from '../src/engine/combat';
import { carryAttackMult, carryHitPacing, createExpedition } from '../src/engine/expedition';
import { marketOf, MARKET_SPOTS } from '../src/engine/faction';
import {
  applyAbsenceTime, applyExpeditionEnd, collapseNest, cureStatus, doNestAction, enterSpa, foodHpHeal, healHomeHp, homeHpCap, homeHpOf, leaveSpa, newNest, passNestTime, previewHomeHp, soakSpa, tickNestOnline,
} from '../src/engine/nest';
import { absenceOf, departHpOf, feedNest, migrateSave, MIN_LOADABLE_SAVE_FORMAT, newSaveData, SAVE_FORMAT_VERSION, SAVE_MIGRATIONS, writeSave, loadSave, type SaveData } from '../src/game';
import { grantFood, homeHp, homeMaxHp, HP_POTION_ID, spaEnter, spaLeave, spaSoak } from '../src/home';
import { inventoryOf, useInventoryItem } from '../src/inventory';
import { ScreenStack } from '../src/ui/bha/select';
import { wandererEffect } from '../src/shop';
import { useLegacyMigrations } from './helpers/legacyGate';

// C.446: 게임은 형식 87 미만을 열지 않는다(MIN_LOADABLE_SAVE_FORMAT 87) — 이 파일의 옛 형식 마이그레이션 시험 동안만 문턱을 내린다
useLegacyMigrations();

const HH = BALANCE.provisional.nest.homeHp;
const MIN = 60_000;
const T0 = 1_700_000_000_000;
const H = getFaction('hollow');

describe('123장 1 초반 긴장감: ★1 적 공격', () => {
  it('★1 적 공격 배율 1.05(C.212 134장 5, 옛 0.425)·기본 공격 묶음 ×4 (provisional), 다른 ★ 은 묶음 없음', () => {
    expect(carryAttackMult(1)).toBe(1.05);
    expect(carryHitPacing(1)).toBe(4);
    for (const st of [2, 3, 4, 5]) expect(carryHitPacing(st)).toBe(1);
    expect(BALANCE_VERSION_OK()).toBe(true);
  });
  it('묶음 ×k = 기본 공격 간격 ×k·한 대 피해 ×k (초당 피해 같음, 한 대가 굵어진다)', () => {
    const hits = (pacing: number) => {
      const s = createCombat(7, { enemy: getEnemy('test-a'), params: { timeLimitSeconds: 1e9, voidChance: 0, enemyDamageVariance: 0, critChance: 0, enemyHitPacing: pacing } });
      s.spawnTimer = 1e9;
      s.player.hp = s.player.maxHp = 1e9;
      s.enemy.hp = s.enemy.maxHp = 1e9;
      const out: number[] = [];
      for (let i = 0; i < 24 * 60; i++) { step(s); for (const e of drainCombatEvents(s)) if (e.kind === 'enemy-attack') out.push(e.damage); }
      return out;
    };
    const a = hits(1), b = hits(4);
    expect(b.length).toBeGreaterThan(0);
    expect(b[0]! / a[0]!).toBeCloseTo(4, 5);
    expect(a.length / b.length).toBeGreaterThan(3.5);
    expect(a.length / b.length).toBeLessThan(4.5);
  });
  it('원정 전투에 묶음이 실린다 — ★1 만, 튜토리얼·보스 제외 (코드 자리)', () => {
    const src = readFileSync('src/engine/expedition/expedition.ts', 'utf8');
    expect(src).toContain('const pace = exp.tutorial || bossId ? 1 : carryHitPacing(exp.difficulty);');
  });
  it("balance:check 의 '초반 긴장감' 가드는 C.212 '바퀴 곡선' 가드로 바뀜 (GDD 134장 5: 1단계 ★1 2바퀴 25~75%(C.355 210장 3: 70 → 75)·3바퀴 15% 이하)", () => {
    const b = readFileSync('scripts/balance.ts', 'utf8');
    expect(b).not.toContain('R.defeat < 0.25 || R.defeat > 0.55');
    // C.531 (GDD 6-7 v6.161 사용자 2026-11-23 등장 제한 완화 — ★1~2 일반 칸 특수 속성 적 0.1): 1단계 ★1 2바퀴 72 → 77% 로 상한만 75 → 80% (C.355 와 같은 처리, dev-log C.531). 옛 기대값 '0.75 · 25~75% 밖'
    expect(b).toContain("(c[1]! < 0.25 || c[1]! > 0.8) && '2바퀴 25~80% 밖'");
  });
  it("화면 문구 '기본 4바퀴' → '권장 n바퀴' (C.212: 권장 2바퀴)", () => {
    expect(BALANCE.expedition.defaultLaps).toBe(2);
    expect(readFileSync('src/ui/resultView.ts', 'utf8')).toContain('(권장 ${BALANCE.expedition.defaultLaps})');
    const ex = readFileSync('src/ui/expeditionView.ts', 'utf8');
    expect(ex).toContain('권장 ${EX.defaultLaps}바퀴를 넘겼습니다');
    expect(ex).not.toContain('기본 ${EX.defaultLaps}바퀴');
  });
});
function BALANCE_VERSION_OK(): boolean {
  // C.199 가 89 로 올림 (튜토리얼 회복 안내 수치) — C.198 이상이면 된다
  const m = /export const BALANCE_VERSION = (\d+);/.exec(readFileSync('src/config/balance.ts', 'utf8'));
  return !!m && Number(m[1]) >= 88;
}

describe('123장 2 홈 체력 = 원정 밖에서도 유지', () => {
  it('새 둥지 가득, 원정 출발 = 홈 체력, 귀환 = 남은 원정 체력(가득 아님)', () => {
    const s = newSaveData('hollow', T0);
    expect(s.nest.hpFraction).toBe(1);
    s.nest.hpFraction = 0.4;
    expect(departHpOf(s)).toBeCloseTo(0.4);
    const exp = createExpedition({ factionId: 'hollow', seed: 1, runId: 1, hunger: 20, condition: 80, deck: [], risk: 0, build: s.build, evolution: s.evolution, hpFraction: departHpOf(s) });
    expect(exp.hpFraction).toBeCloseTo(0.4);
    exp.hpFraction = 0.23;
    exp.outcome = 'returned';
    exp.phase = 'ended';
    applyExpeditionEnd(s.nest, exp, T0);
    expect(s.nest.hpFraction).toBeCloseTo(0.23);
  });
  it('지면 빈사(체력 10%)', () => {
    const s = newSaveData('hollow', T0);
    const exp = createExpedition({ factionId: 'hollow', seed: 1, runId: 1, hunger: 20, condition: 80, deck: [], risk: 0, build: s.build, evolution: s.evolution });
    exp.outcome = 'defeated';
    exp.phase = 'ended';
    exp.endReason = 'battle-lost';
    exp.hpFraction = 0;
    applyExpeditionEnd(s.nest, exp, T0);
    expect(s.nest.collapsed).toBe(true);
    expect(s.nest.hpFraction).toBeCloseTo(BALANCE.provisional.nest.care.dying.hpFraction);
  });
  it('빈사 원정: 출발 = 홈 ÷ 10% (빈사 최대 체력 안의 비율), 귀환 = 원정 비율 × 10%', () => {
    const s = newSaveData('hollow', T0);
    collapseNest(s.nest, T0);
    s.nest.hpFraction = 0.05;
    expect(departHpOf(s)).toBeCloseTo(0.5);
    const exp = createExpedition({ factionId: 'hollow', seed: 1, runId: 1, hunger: 20, condition: 80, deck: [], risk: 0, build: s.build, evolution: s.evolution, care: { weak: false, tired: false, dying: true }, hpFraction: departHpOf(s) });
    exp.hpFraction = 0.8;
    exp.outcome = 'returned';
    exp.phase = 'ended';
    applyExpeditionEnd(s.nest, exp, T0);
    expect(s.nest.hpFraction).toBeCloseTo(0.08);
  });
  it('탑·등급전·훈련·연습은 홈 체력을 건드리지 않는다 (홈 체력은 원정 기록에서만 바뀐다)', () => {
    const g = readFileSync('src/game.ts', 'utf8');
    const tower = g.slice(g.indexOf('export function recordTowerBattle'), g.indexOf('export function liberationAccess'));
    expect(tower).not.toContain('hpFraction');
    const rank = g.slice(g.indexOf('export function recordRankBattle'), g.indexOf('export interface TowerOutcome'));
    expect(rank).not.toContain('hpFraction');
  });
});

describe('123장 3 방 발밑 체력 막대', () => {
  it('기존 체력 막대(meter player)·현재 / 최대 숫자·발 기준(--foot-y)', () => {
    const v = readFileSync('src/ui/roomView.ts', 'utf8');
    // C.303 (GDD 192장 2): v2 .bha-hp(C.284) → C.281 모양 그대로 = 기존 meter player, '현재 / 최대' 막대 안
    // C.318 (GDD 197장 4): 막대는 공용 부품 statusBox.homeHpMeter (방·온천 같은 것)
    expect(v).toContain('paintHudHp(hpRow, f, maxHp);'); // C.893 (레이아웃 L8 A): 방 체력 = 왼쪽 위 HUD 막대 줄 (옛 발밑 C.817 삭제, homeHpMeter = 가려진 화면 회복 창만)
    expect(readFileSync('src/ui/bha/statusBox.ts', 'utf8')).toContain("return tagGauge(meter({ kind: 'player', label: '체력', icon: 'i-heal', value: now, max, compact: true, inside: true, zoneLow: 0.3, danger: fraction < 0.3, valueText: `${now} / ${max}` }), 'hp');"); // C.343: 깜빡임 대상 표시
    expect(readFileSync('src/ui/bha/room.ts', 'utf8')).toContain("'--foot-y'");
    expect(readFileSync('src/ui/bha/room.css', 'utf8')).toContain('var(--foot-y');
  });
  it('최대 체력 = 원정 전투와 같은 식 (1단계 새 몸 100 남짓)', () => {
    const m = homeMaxHp(newSaveData('hollow', T0));
    expect(m).toBeGreaterThan(80);
    expect(m).toBeLessThan(140);
  });
});

describe('123장 4 홈 회복', () => {
  it('대기 회복 1분 2% (켜 둔 동안·꺼 둔 동안 같다), 빈사 중엔 없음', () => {
    const n = newNest(T0);
    n.hpFraction = 0.5;
    tickNestOnline(n, T0 + 10 * MIN);
    expect(n.hpFraction).toBeCloseTo(0.5 + 10 * HH.idlePerMinute);
    const m = newNest(T0);
    m.hpFraction = 0.5;
    applyAbsenceTime(m, T0, T0 + 10 * MIN);
    expect(m.hpFraction).toBeCloseTo(0.7);
    const d = newNest(T0);
    collapseNest(d, T0);
    d.hpFraction = 0.02;
    tickNestOnline(d, T0 + 30 * MIN);
    expect(d.hpFraction).toBeCloseTo(0.02);
  });
  it('원정 중(paused)이면 홈 체력이 흐르지 않는다', () => {
    const n = newNest(T0);
    n.hpFraction = 0.3;
    tickNestOnline(n, T0 + 60 * MIN, true);
    expect(n.hpFraction).toBeCloseTo(0.3);
  });
  it('튜토리얼 온천(fast): 1초에 체력 +10%·배부름 −1 (C.214 GDD 139장 2 → 145장 1 튜토리얼만), 가득 차면 저절로 나오고 남은 시간은 대기 회복', () => {
    const n = newNest(T0);
    n.condition = 100; // 컨디션도 가득이어야 나온다 (GDD 135장 2, C.211) — 여기선 체력만 본다
    n.hunger = 0;
    n.hpFraction = 0.5;
    expect(enterSpa(n, T0, true)).toBeNull();
    const f = passNestTime(n, 7 / 3600, false, T0 + 7_000);
    // 5초에 가득(+50%), 배부름 −5, 그 뒤 2초는 대기(이미 가득)
    expect(n.hpFraction).toBeCloseTo(1);
    expect(n.spa).toBeNull();
    expect(f.spaEnded?.reason).toBe('full');
    expect(f.spaEnded?.at).toBe(T0 + 5_000);
    expect(100 - n.hunger).toBeGreaterThan(94.9); // 온천 −5 + 평소 시간 흐름 7초
    expect(100 - n.hunger).toBeLessThanOrEqual(95);
  });
  it('온천: 배부름이 0 이 되면 저절로 나온다 (굶지 않게)', () => {
    const n = newNest(T0);
    n.hunger = 97; // 배부름 3 = 3초 (튜토리얼 빠르기)
    n.hpFraction = 0.1;
    enterSpa(n, T0, true);
    const f = passNestTime(n, 1 / 60, true, T0 + MIN);
    expect(f.spaEnded?.reason).toBe('hungry');
    expect(n.spa).toBeNull();
    // 3초 온천(+30%) + 57초 대기(+1.9%)
    expect(n.hpFraction).toBeCloseTo(0.1 + 0.3 + 0.019, 3);
  });
  it('온천은 앱을 꺼도 유지된다 (꺼 둔 시간에 계산)', () => {
    const n = newNest(T0);
    n.hunger = 0;
    n.hpFraction = 0.2;
    enterSpa(n, T0);
    applyAbsenceTime(n, T0, T0 + 6_000); // 평소 온천: 6초 = +30% (약 20초에 가득, GDD 164장 1)
    expect(n.spa).not.toBeNull();
    expect(n.hpFraction).toBeCloseTo(0.5);
  });
  it('들어갈 수 없는 경우: 배부름 0·사망·이미 온천 (가득이어도 평소 온천은 들어감, 튜토리얼 온천만 full — GDD v6.005)', () => {
    const n = newNest(T0);
    n.condition = 100;
    expect(enterSpa(n, T0, true)).toBe('full');
    expect(enterSpa(n, T0)).toBeNull();
    n.spa = null;
    n.hpFraction = 0.5;
    n.hunger = 100;
    expect(enterSpa(n, T0)).toBe('hungry');
    n.hunger = 0;
    expect(enterSpa(n, T0)).toBeNull();
    expect(enterSpa(n, T0)).toBe('already');
    n.dead = true;
    n.spa = null;
    expect(enterSpa(n, T0)).toBe('dead');
  });
  it('빈사: 온천·먹이·포션 모두 10% 상한, 구급상자로 풀린 뒤에는 그 값에서 다시 찬다', () => {
    const s = newSaveData('hollow', T0);
    collapseNest(s.nest, T0);
    s.nest.condition = 100; // 컨디션 가득 — 체력 상한에서 나오는지만 본다 (GDD 135장 2)
    expect(homeHpCap(s.nest)).toBe(0.1);
    s.nest.hpFraction = 0.03;
    s.nest.hunger = 0;
    soakSpa(s.nest, 5, T0);
    expect(s.nest.hpFraction).toBeCloseTo(0.1);
    expect(s.nest.spa).not.toBeNull(); // 상한에 닿아도 머문다 (GDD v6.005)
    leaveSpa(s.nest, T0);
    healHomeHp(s.nest, 0.5);
    expect(s.nest.hpFraction).toBeCloseTo(0.1);
    cureStatus(s.nest, 'collapsed');
    expect(homeHpOf(s.nest)).toBeCloseTo(0.1);
    healHomeHp(s.nest, 0.2);
    expect(s.nest.hpFraction).toBeCloseTo(0.3);
  });
  it('미리 보기는 세이브를 바꾸지 않는다', () => {
    const n = newNest(T0);
    n.condition = 100;
    n.hpFraction = 0.5;
    n.hunger = 0;
    enterSpa(n, T0);
    const p = previewHomeHp(n, T0 + 6 * MIN);
    expect(p.fraction).toBeCloseTo(1);
    expect(p.spaEnded).toBeNull(); // 가득 차도 저절로 나오지 않는다 (GDD v6.005)
    expect(n.hpFraction).toBe(0.5);
    expect(n.spa).not.toBeNull();
  });
  it('모든 먹이가 체력을 조금 채운다 — 유형별 특식 > 일반 > 싸구려 (GDD 235장 5), 체력 가득 특식 = 1', () => {
    for (const f of ['snack', 'basic', 'hearty', 'tonic'] as const) expect(foodHpHeal(f)).toBeGreaterThan(0);
    expect(foodHpHeal('tonic')).toBeGreaterThan(foodHpHeal('hearty')); // C.919 잔칫상 삭제 — 특식 = 영력 차
    expect(foodHpHeal('hearty')).toBe(foodHpHeal('basic'));
    expect(foodHpHeal('basic')).toBeGreaterThan(foodHpHeal('snack'));
    expect(foodHpHeal('elixir')).toBe(1);
    const n = newNest(T0);
    n.hpFraction = 0.5;
    doNestAction(n, 'feed', 'hearty', T0);
    expect(n.hpFraction).toBeCloseTo(0.5 + foodHpHeal('hearty'));
  });
  it('치료제(옛 체력 포션, C.223 GDD 144장): 우라하라 영웅 품목 그대로 · 100% 회복 물건 — 방에서도 쓴다(C.760, GDD v6.491)', () => {
    const w = getWandererItem(HP_POTION_ID)!;
    expect(w.grade).toBe('epic');
    expect(w.category).toBe('consumable');
    expect(w.name).toBe('치료제');
    expect(wandererEffect(HP_POTION_ID, H)).toContain('체력 가득');
    const s = newSaveData('hollow', T0);
    s.nest.hpFraction = 0.2;
    s.shared.items[HP_POTION_ID] = 1;
    const card = inventoryOf(s, H).find((e) => e.id === HP_POTION_ID)!;
    expect(card.lock).toBeNull(); // C.760: 방에서도 쓴다
    expect(useInventoryItem(s, H, HP_POTION_ID).ok).toBe(true);
    expect(s.nest.hpFraction).toBe(1);
  });
});

describe('123장 4 튜토리얼이 부를 세이브 쪽 API (C.199)', () => {
  it('온천 들어가기 → 바로 쉬기(분) → 나오기, 런 로그 homeHeals spa (tutorial 표시)', () => {
    const s = newSaveData('hollow', T0);
    s.nest.hpFraction = 0.1;
    s.nest.hunger = 0;
    expect(spaEnter(s, T0)).toBeNull();
    expect(homeHp(s).inSpa).toBe(true);
    const r = spaSoak(s, 0.1, T0, true); // 6초 (평소 온천 약 20초에 가득 — GDD 164장 1)
    expect(r.hp).toBeCloseTo(0.3); // 오른 몫 (0.1 → 0.4)
    expect(100 - s.nest.hunger).toBeCloseTo(97); // 1초에 −0.5
    const e = spaLeave(s, T0, true)!;
    expect(e.reason).toBe('left');
    expect(s.runLog.homeHeals.at(-1)).toMatchObject({ kind: 'spa', reason: 'left', hpFrom: 0.1, hpTo: 0.4, tutorial: true });
  });
  it('먹이 지급 → feedNest (배부름·체력 같이)', () => {
    const s = newSaveData('hollow', T0);
    s.nest.hpFraction = 0.5;
    s.shared.food.hearty = 0;
    expect(grantFood(s, 'hearty', 1)).toBe(1);
    expect(feedNest(s, 'hearty', T0)).toBe('ate');
    expect(s.nest.hpFraction).toBeCloseTo(0.5 + foodHpHeal('hearty'));
  });
  it('원정 중엔 온천에 못 들어간다', () => {
    const s = newSaveData('hollow', T0);
    s.nest.hpFraction = 0.5;
    s.activeExpedition = {} as SaveData['activeExpedition'];
    expect(spaEnter(s, T0)).toBe('expedition');
  });
  it('꺼 둔 동안 튜토리얼 온천에서 저절로 나오면 런 로그에 남는다 (absenceOf) — 평소 온천은 머문다 (GDD v6.005)', () => {
    const s = newSaveData('hollow', T0);
    s.nest.hpFraction = 0.6;
    s.nest.condition = 100; // 체력만 차면 나오게 (GDD 135장 2)
    s.nest.hunger = 0;
    s.lastSeenAt = T0;
    spaEnter(s, T0);
    absenceOf(s, T0 + 30 * MIN);
    expect(s.nest.spa).not.toBeNull(); // 평소 온천: 가득 차도 머문다
    expect(homeHpOf(s.nest)).toBeCloseTo(1);
    leaveSpa(s.nest, T0);
    const t = newSaveData('hollow', T0);
    t.help.guides.recover = 'pending' as never; // 튜토리얼 온천(빠름)
    t.nest.hpFraction = 0.6;
    t.nest.condition = 100;
    t.nest.hunger = 0;
    t.lastSeenAt = T0;
    spaEnter(t, T0);
    expect(t.nest.spa?.fast).toBe(true);
    absenceOf(t, T0 + 30 * MIN);
    expect(t.nest.spa).toBeNull();
    expect(t.runLog.homeHeals.at(-1)).toMatchObject({ kind: 'spa', reason: 'full' });
  });
});

describe('123장 4 온천 = 장터 안 자리(C.201) · 따로 된 화면', () => {
  it('두 종족 장터에 온천 자리(이름 = 종족 설정, 둘 다 온천으로 시작)', () => {
    expect(MARKET_SPOTS).toContain('spa');
    for (const id of ['hollow', 'shinigami']) expect(marketOf(getFaction(id)).props.spa.startsWith('온천')).toBe(true);
  });
  it('온천 화면: 뒤로 = 나오기(beforeBack), 저절로 나오면 방으로, 그림 키 scene.spa·prop.spa 자리', () => {
    const app = readFileSync('src/ui/app.ts', 'utf8');
    expect(app).toContain("id: 'spa'");
    expect(app).toContain('beforeBack: () => {');
    expect(app).toContain('if (save.nest.spa && !save.nest.dead) openSpa(');
    const m = readFileSync('src/data/art/manifest.ts', 'utf8');
    expect(m).toContain("'scene.spa': {}");
    expect(m).toContain("'prop.spa': {}");
  });
});

describe('123장 6 세이브 유지: 형식 54 → 55 마이그레이션', () => {
  /** 형식 54(C.195) 모양의 세이브: 홈 체력·온천·홈 회복 기록이 없다 */
  const v54 = (): Record<string, unknown> => {
    const s = newSaveData('hollow', T0);
    const raw = JSON.parse(JSON.stringify(s));
    raw.meta.format = 54;
    delete raw.nest.hpFraction;
    delete raw.nest.spa;
    delete raw.runLog.homeHeals;
    raw.shared.tradeCoins = 777;
    raw.evolution.ev.hp = 9;
    return raw;
  };
  it('형식 57(C.223)·문턱 54 고정, 단계 표에 54 가 있다', () => {
    expect(SAVE_FORMAT_VERSION).toBe(142) // C.919 형식 142 (옛 141) // C.915 형식 141; // C.820 형식 135 (옛 134) // C.798 형식 134 (옛 133) // C.792 형式 132 (옛 131) // C.777 형식 131 (옛 130) // C.767 형식 130 (옛 129) // C.755 형식 129 (옛 128) // C.751 형식 128 (옛 127) // C.748 형식 127 (옛 126) // C.738 형식 126 (옛 125) // C.732 형식 124 (옛 123) // C.731 형식 123 (옛 122) // 코딩 F 형식 122 (옛 121) // C.702 형식 121 (옛 120) // C.680 형식 118 (옛 117) // C.663 형식 116 (옛 115) // C.661 형식 115 (옛 114) // C.659 형식 114 (옛 113) // C.657 형식 113 (옛 112) // C.650 형식 112 (옛 111) // C.648 형식 111 (옛 110) // C.618 형식 109 (옛 108) // C.609 형식 108 (옛 107) // C.597 형식 106 (옛 105) // C.595 형식 105 // C.406 쇠약 시계·터치·숨은 모습 // C.363 도감 정렬 // C.361 노력치 상한 밖 몫 // C.354 수련권 기록 // C.330 적 도감 // C.326 // C.227 · C.226 · C.225
    expect(MIN_LOADABLE_SAVE_FORMAT).toBe(87);
    expect(typeof SAVE_MIGRATIONS[54]).toBe('function');
    for (let f = MIN_LOADABLE_SAVE_FORMAT; f < SAVE_FORMAT_VERSION; f++) expect(SAVE_MIGRATIONS[f], `형식 ${f} → ${f + 1}`).toBeDefined();
  });
  it('54 세이브가 그대로 불러와지고 체력 = 가득·온천 밖·기록 빈 목록, 다른 값은 그대로', () => {
    const m = migrateSave(v54())!;
    expect(m).not.toBeNull();
    expect(m.meta.format).toBe(SAVE_FORMAT_VERSION);
    expect(m.nest.hpFraction).toBe(1);
    expect(m.nest.spa).toBeNull();
    expect(m.runLog.homeHeals).toEqual([]);
    expect(m.shared.tradeCoins).toBe(777);
    expect(m.evolution.ev.hp).toBe(9);
  });
  it('쉬는 트랙도 같이 올린다', () => {
    const raw = v54() as { otherTracks: unknown[] };
    const other = newSaveData('shinigami', T0);
    const t = JSON.parse(JSON.stringify(other));
    delete t.nest.hpFraction;
    delete t.runLog.homeHeals;
    raw.otherTracks = [{ factionId: 'shinigami', nest: t.nest, build: t.build, evolution: t.evolution, formDex: t.formDex, tiles: t.tiles, runLog: t.runLog, titles: t.titles, activeExpedition: null, rank: t.rank, training: t.training, skin: null, rebirth: t.rebirth, wear: t.wear, difficulty: t.difficulty, tower: t.tower, parkedAt: T0 }];
    const m = migrateSave(raw)!;
    expect(m.otherTracks[0]?.nest.hpFraction).toBe(1);
    expect(m.otherTracks[0]?.runLog.homeHeals).toEqual([]);
  });
  it('저장소에 쓴 54 세이브를 loadSave 로 열 수 있다 (압축 저장 왕복)', () => {
    const mem = new Map<string, string>();
    const st = { getItem: (k: string) => mem.get(k) ?? null, setItem: (k: string, v: string) => void mem.set(k, v), removeItem: (k: string) => void mem.delete(k) };
    writeSave(st, v54() as unknown as SaveData);
    const back = loadSave(st)!;
    expect(back.meta.format).toBe(SAVE_FORMAT_VERSION);
    expect(back.nest.hpFraction).toBe(1);
  });
  it('53 이하는 그대로 이전 버전(문턱), 미래 형식은 못 연다', () => {
    const r53 = v54();
    (r53.meta as { format: number }).format = 53;
    expect(migrateSave(r53, 54)).toBeNull(); // C.446: 옛 문턱 54 로 시험 (게임 문턱은 87)
    const r56 = v54();
    (r56.meta as { format: number }).format = SAVE_FORMAT_VERSION + 1;
    expect(migrateSave(r56)).toBeNull();
  });
  it('깨진 홈 체력 값은 보정 (0~상한)', () => {
    const raw = v54();
    (raw.meta as { format: number }).format = 55;
    (raw.nest as Record<string, unknown>).hpFraction = 7;
    (raw.nest as Record<string, unknown>).spa = { at: 'x' };
    const m = migrateSave(raw)!;
    expect(m.nest.hpFraction).toBe(1);
    expect(m.nest.spa).toBeNull();
  });
});

describe('124장 홈 뒤로 = 처음 화면 확인 · 더보기 [닫기] 삭제', () => {
  it('뒤로: 한 화면 뒤로 → 홈 하나뿐이면 home(처음 화면 확인) → 홈 표시 없는 화면·잠긴 화면은 none (104장 7 재발 방지)', () => {
    const nav = new ScreenStack();
    const noop = () => undefined;
    nav.reset({ id: 'room', home: true, render: noop });
    expect(nav.canCancel).toBe(true);
    nav.push({ id: 'shop', render: noop });
    expect(nav.cancel()).toBe('back');
    expect(nav.top?.id).toBe('room');
    expect(nav.cancel()).toBe('home');
    expect(nav.top?.id).toBe('room');
    nav.reset({ id: 'expedition', locked: true, render: noop });
    expect(nav.cancel()).toBe('none');
    expect(nav.canCancel).toBe(false);
    nav.reset({ id: 'title', render: noop });
    expect(nav.cancel()).toBe('none');
    nav.reset({ id: 'room', home: true, render: noop });
    nav.push({ id: 'battle', locked: true, render: noop });
    expect(nav.cancel()).toBe('none');
  });
  it('뒤로로 닫기 전에 beforeBack (온천 나오기)', () => {
    const nav = new ScreenStack();
    let left = 0;
    nav.reset({ id: 'room', home: true, render: () => undefined });
    nav.push({ id: 'spa', render: () => undefined, beforeBack: () => void left++ });
    expect(nav.cancel()).toBe('back');
    expect(left).toBe(1);
  });
  it('처음 화면 확인 창 기본 선택 = 아니오', () => {
    expect(readFileSync('src/ui/app.ts', 'utf8')).toContain("yes: '네', no: '아니요', focusNo: true");
    expect(readFileSync('src/ui/confirmDialog.ts', 'utf8')).toContain('!o.focusNo');
  });
  it('더보기 줄에 [닫기] 칸이 없다, ui-audit 검사', () => {
    expect(readFileSync('src/ui/bha/dock.ts', 'utf8')).not.toContain("x.dataset.dock = 'close'");
    expect(readFileSync('scripts/ui-audit/screens.cjs', 'utf8')).toContain("kind: '토글 메뉴 [닫기]'");
  });
});
