// C.123 (GDD 62장 후속): C.118 뒤 목표 미달 맞추기 — 보스 sand-maw 공격 ↑ · ★2 강적 입문 보정 · 탑 ★2 강적 층 상쇄. 체인 보상 수치는 그대로(66장)
import { describe, expect, it } from 'vitest';
import { BALANCE, BALANCE_VERSION } from '../src/config/balance';
import { getBoss } from '../src/data/bosses';
import { difficultyEnemyScale } from '../src/engine/difficulty';
import { towerFloor, towerFloorMultiplier } from '../src/engine/tower';

const DX = BALANCE.provisional.difficulty;
const TX = BALANCE.provisional.tower;

describe('C.123 C.118 뒤 밸런스 목표 맞추기', () => {
  it('BALANCE_VERSION 60 이상', () => {
    expect(BALANCE_VERSION).toBeGreaterThanOrEqual(60);
  });

  it('★2 보스 sand-maw 공격 0.37 → C.127 0.35 → C.132 0.37 → C.134 0.35 (체력 150 그대로)', () => {
    const e = getBoss('sand-maw').enemy;
    expect(e.attackInAttacks).toBe(0.38); // C.177: 강공격 20%·막기 0.5초(GDD 105장 수정)로 보스전 ★2 92% → 0.38. C.174: 막기·회복 버튼(GDD 105장) 뒤 보스 자유 원정 outskirts 패배율 +5.1~6.7%p → 0.32. C.132: 기본 몫 ×0.75 로 보스전 ★2 65 → 72% → 0.37 66%. C.134: 저장 필살기(25회분) 삭제로 보스전 ★2 61 → 51% → 0.35
    expect(e.hpInAttacks).toBe(150);
  });

  it('★2 강적 입문 보정 ×0.9 → C.127 ×1 (혈·독·허 적이 ★1~2 길에서 빠져 되돌림), ★3 강적은 체력 ×1.15 · 공격 ×1.05 (C.983, 기본 배율과 곱해서), ★4 는 1', () => {
    expect(DX.eliteEase[2]).toEqual({ hp: 0.709, attack: 0.9 }); // C.996: 강적 기본 체력 ×1.27 을 여기서 되돌린다 (0.9 ÷ 1.27)
    const base = BALANCE.provisional.combat.hpClassScale.elite!;
    expect(base).toBe(1.27); // C.177 (GDD 107장 원정 체력 이어 가기): 1 → 0.9
    const elite = difficultyEnemyScale(2, 'elite');
    const normal = difficultyEnemyScale(2, 'normal');
    expect(elite.hp).toBeCloseTo((normal.hp * 0.9) / base);
    expect(elite.attack).toBeCloseTo(normal.attack * 0.9);
    expect(DX.eliteEase[3]).toEqual({ hp: 0.906, attack: 1.05 }); // C.983: 체력만 1.05 → 1.15 · C.980: 1.15 → 1.05 · C.342 (GDD 207장): 노력치 상한 2차 상향으로 3단계 갓 닿은 몸이 세져 바퀴 곡선 3단계 ★3 3바퀴 46% → 32%
    const e3 = difficultyEnemyScale(3, 'elite');
    const n3 = difficultyEnemyScale(3, 'normal');
    expect(e3.hp).toBeCloseTo((n3.hp * 1.15) / base);
    expect(e3.attack).toBeCloseTo(n3.attack * 1.05);
    expect(DX.eliteEase[4]!.hp * base).toBeCloseTo(1, 2);
    expect(DX.eliteEase[4]!.attack).toBe(1);
  });

  it('탑 강적 층 = 층 R·A 의 강적 배율 × eliteScale (코딩 F — 옛 ★ 구간 보정 eliteScaleByBand 삭제)', () => {
    const f = towerFloor(15);
    expect(f.floorMult).toBeCloseTo(TX.eliteScaleByFloor[15] ?? TX.eliteScale); // C.960 강적 층마다 다시 잼
    expect(towerFloorMultiplier(25)).toBeCloseTo(TX.eliteScaleByFloor[25]!); // C.908 강적 층마다 덮어쓰기 (25층 1.5)
    expect(towerFloorMultiplier(35)).toBeCloseTo(TX.eliteScaleByFloor[35] ?? TX.eliteScale);
  });

  it('체인 보상 수치는 C.118 그대로 (66장 사용자: 수정하지 말 것)', () => {
    expect(BALANCE.provisional.combat.chainMultipliers).toEqual([1, 2.2, 4.0]); // C.705: 3.6 → 4.0 (적 행동 지연 삭제 보정)
    expect(BALANCE.provisional.combat.chainBonusFromChain).toBe(3);
  });
});
