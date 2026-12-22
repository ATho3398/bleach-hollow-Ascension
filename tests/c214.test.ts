// C.214 (GDD 135장 수정 v5.315): 홈 대기 컨디션 회복 폐기 · 회복 안내 카드 사이 틈 누름 막기
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { BALANCE } from '../src/config/balance';
import { FACTIONS } from '../src/data/factions';
import { newNest, passNestTime } from '../src/engine/nest';
import { statusInfo } from '../src/ui/bha/statusInfo';
import { uiSource } from './helpers/uiSource';

const CP = BALANCE.provisional.nest.care;

describe('135장 수정 v5.315: 대기 때 컨디션은 안 찬다', () => {
  const nestAt = (fullness: number, condition: number) => {
    const n = newNest(0);
    n.hunger = 100 - fullness;
    n.condition = condition;
    return n;
  };
  it('배부름 100 으로 켜 둔 채·꺼 둔 채 10시간 쉬어도 컨디션 그대로', () => {
    for (const offline of [false, true]) {
      const n = nestAt(100, 40);
      passNestTime(n, 10, offline, 36_000_000);
      expect(n.condition).toBeCloseTo(40, 6);
    }
  });
  it('30 이하 감소(시간당 −4, 0 이면 ×2)는 그대로', () => {
    expect([CP.conditionBelowFullness, CP.conditionPerHour]).toEqual([30, 4]);
    const n = nestAt(30, 50);
    passNestTime(n, 1, false, 3_600_000);
    expect(n.condition).toBeLessThan(50);
  });
  it('balance 에 홈 대기 회복 키가 없다 · 온천 컨디션은 남는다', () => {
    expect(CP).not.toHaveProperty('conditionRegenAtFullness');
    expect(CP).not.toHaveProperty('conditionRegenPerHour');
    expect(BALANCE.provisional.nest.homeHp.tutorialSpa.conditionPerSecond).toBe(10); // C.223: 1초 +10 = 튜토리얼 온천만, 평소 약 20초 (GDD 164장 1)
    expect(BALANCE.provisional.nest.homeHp.spa.conditionPerSecond).toBe(5);
  });
  it('컨디션·배부름 ⓘ 에 "쉬는 동안" 회복 문구 없음, 온천 문구는 있음', () => {
    for (const f of FACTIONS) {
      const cond = statusInfo('cond', f).groups.flatMap((g) => g.lines).join('\n');
      const hunger = statusInfo('hunger', f).groups.flatMap((g) => g.lines).join('\n');
      expect(cond).not.toMatch(/쉬는 동안/);
      expect(hunger).not.toMatch(/쉬는 동안|컨디션이 시간당 \+/);
      expect(cond).toMatch(/1초에 \+5/); // 평소 온천 (C.241, GDD 164장 1)
    }
  });
});

describe('회복 안내: 카드 사이 450ms 틈에도 누름을 막는다 (C.214 — 틈에 상점을 누르면 가방 카드가 상점 위에 떠 갇혔다)', () => {
  it('다음 카드로 넘어갈 때 holdInput 막을 거친다', () => {
    const src = uiSource('app');
    expect(src).toContain('const go = () => holdInput(450, () => show(i + 1));');
    expect(src).not.toContain('window.setTimeout(() => show(i + 1), 450)');
  });
});

describe('회복 안내: 구급상자를 쓰면 물건 창을 닫는다 (C.214 — 시작 구급상자 3개라 창이 남아 기기 초점이 갇혔다 · 포션 단계는 C.223 삭제)', () => {
  it('cure act 완료가 closeItemWhen 을 거친다', () => {
    const src = uiSource('app');
    expect(src).toContain('return closeItemWhen(!s.nest.collapsed);'); // GDD 245장 9: 치료제 보상 뒤 닫기
    expect(src).not.toContain('TR.potionTo');
    expect(src).toContain(".bha-itemdialog .bha-itemmodal__close')?.click()");
  });
});

describe('139장 2 온천 = 10초 안 (C.214 추가) → C.223(GDD 145장 1): 튜토리얼 온천만 10초', () => {
  const SP = BALANCE.provisional.nest.homeHp.tutorialSpa;
  it('1초에 체력 +10%·컨디션 +10·배부름 −1 → 체력 1% → 100% 약 10초, 그 한 번에 배부름 −10 안쪽', async () => {
    const { enterSpa } = await import('../src/engine/nest');
    expect([SP.hpPerSecond, SP.conditionPerSecond, SP.fullnessPerSecond]).toEqual([0.1, 10, 1]);
    const n = newNest(0);
    n.hpFraction = 0.01;
    n.condition = 0;
    n.hunger = 0;
    expect(enterSpa(n, 0, true)).toBeNull();
    const f = passNestTime(n, 10 / 3600, false, 10_000);
    expect(n.hpFraction).toBeCloseTo(1, 6);
    expect(n.condition).toBeCloseTo(100, 6);
    expect(n.spa).toBeNull(); // 둘 다 가득 → 저절로 나옴
    expect(f.spaEnded?.reason).toBe('full');
    expect(f.spaEnded!.at).toBe(10_000);
    expect(100 - n.hunger).toBeGreaterThanOrEqual(90 - 0.1);
  });
  it('들어가기 전 시간은 온천 시간으로 안 친다 (spaEnter 가 먼저 시계를 흘림)', async () => {
    const { newSaveData } = await import('../src/game');
    const { spaEnter, homeHp } = await import('../src/home');
    const s = newSaveData('hollow', 0);
    s.nest.lastTickMs = 0;
    s.nest.hpFraction = 0.2;
    s.nest.hunger = 0;
    expect(spaEnter(s, 50_000)).toBeNull(); // 마지막 1분 시계 뒤 50초 지나 들어감
    const { previewHomeHp } = await import('../src/engine/nest');
    expect(previewHomeHp(s.nest, 54_000).fraction).toBeCloseTo(homeHp(s).fraction + 0.2, 6); // 들어간 뒤 4초만 = +20% (평소 온천 약 20초에 가득, GDD 164장 1)
    expect(homeHp(s).fraction).toBeLessThan(0.3); // 앞선 50초는 대기 회복(1분에 +2%)
  });
  it('문구: 온천 ⓘ 평소 1분에·튜토리얼 1초에 · 튜토리얼 온천 카드 1초에 · 쉬기 카드 = 평소 5분 안내', () => {
    expect(readFileSync('src/ui/spaView.ts', 'utf8')).toContain("`${perMin ? '1분' : '1초'}에 체력 +");
    const tut = readFileSync('src/data/tutorial/lines.json', 'utf8'); // C.918 대사 = lines.json
    expect(tut).not.toContain('1분에 체력 {spaHpPct}%');
    expect(tut).not.toContain('{spaHpPct}'); // C.235 (GDD 157장 4): 회복 안내 카드에 수치 없음
    expect(tut).not.toContain('기다리지 않고');
  });
});
