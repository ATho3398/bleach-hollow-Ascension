// C.528 — 측정 노력치 칸 = 진화체 능력이 요구하는 스탯에 몰아 찍기 (GDD 8-7 v6.181, 마스터AS · 사용자 "여우불은 5개로 하라고 건들지말고")
import { describe, expect, it } from 'vitest';
import { BALANCE, BALANCE_VERSION } from '../src/config/balance';
import raw from '../src/data/evolution/balanceProfiles.json';
import { validateBalanceProfiles, type BalanceProfileFile } from '../src/data/evolution/balanceProfiles';
import { STAT_IDS } from '../src/data/schema';
import { evCapsForEffort, evoEffortOf, evoIntervalEffortOf, evoIntervalFullAspd, refStatOf } from '../src/engine/evolution';
import { attackSecondsNow, createCombat } from '../src/engine/combat';
import { enemyAtDifficulty } from '../src/engine/difficulty';
import { ENEMIES } from '../src/data/enemies';
import { EVO_PROFILE_KNOWN, evoProfileInvest, evoProfileTargets, evProfileAllocation } from '../scripts/lib/evoProfile';
import { evoBodyParams } from '../scripts/lib/evoUniqueBalance';
import { PATCH_LABEL } from '../src/version';

const D = raw as unknown as BalanceProfileFile;
const F = BALANCE.provisional.evoUniques.forms as Record<string, Record<string, Record<string, unknown>>>;
const soro = () => evoProfileTargets().find((t) => t.formId === 't4:fire:physical' && t.factionId === 'hollow')!;

describe('요구 스탯 데이터 (balanceProfiles.json investFocus)', () => {
  it('고유 능력이 있고 목표가 있는 몸 53칸(C.643 호로 8종·실패형 2종 — 옛 기대 43·35) 모두 요구 스탯이 있고, 능력 없는 몸은 없다 · 데이터 검사 통과', () => {
    const ts = evoProfileTargets().filter((t) => t.goal);
    expect(ts.filter((t) => t.hasAbility && t.goal!.investFocus)).toHaveLength(53);
    expect(ts.filter((t) => !t.hasAbility && t.goal!.investFocus)).toHaveLength(0);
    for (const t of ts) if (t.goal!.investFocus) expect(STAT_IDS).toContain(t.goal!.investFocus);
    expect(validateBalanceProfiles()).toEqual([]);
  });
  it('시간 제한 몸 = 공속(일반 공격 창) 또는 블록속도(블록으로 켜짐) · 소로 = 공속', () => {
    for (const byFac of Object.values(D.forms)) for (const g of Object.values(byFac)) if (g?.timed) expect(['aspd', 'bspd']).toContain(g.investFocus);
    expect(soro().goal!.investFocus).toBe('aspd');
  });
  it('모르는 능력치는 데이터 검사가 잡는다', () => {
    const bad = JSON.parse(JSON.stringify(D)) as BalanceProfileFile;
    (bad.forms['t4:fire:physical']!.hollow as { investFocus: string }).investFocus = 'luck';
    expect(validateBalanceProfiles(bad).join(' ')).toMatch(/investFocus/);
  });
});

describe('측정 노력치 배분 (scripts/lib/evoProfile.ts)', () => {
  const cap = evCapsForEffort(3);
  it('요구 스탯 = 능력치 하나 상한까지, 남은 합계는 지금 비율(요구 스탯 몫 뺌)대로 · 합계 ≤ 상한 합계', () => {
    // C.530: 공속은 간격 0.6초에 닿는 만큼만(기준 몸 4단계 기준 능력치 → 0.6초, 옛 기대 = 상한 330) — 다른 요구 스탯은 상한까지(아래 지능)
    const a = evProfileAllocation({ tier: 4, category: 'physical', goal: { investFocus: 'aspd' } });
    const need = Math.ceil(evoIntervalFullAspd() - refStatOf(3));
    expect(a.aspd).toBe(need);
    expect(evProfileAllocation({ tier: 4, category: 'special', goal: { investFocus: 'int' } }).int).toBe(cap.perStat);
    const sum = Object.values(a).reduce((x, y) => x + y, 0);
    expect(sum).toBeLessThanOrEqual(cap.total);
    expect(sum).toBeGreaterThan(cap.total - 5);
    expect(a.atk).toBe(Math.floor((cap.total - need) * 0.35 / 0.65));
    expect(a.int ?? 0).toBe(0);
    for (const v of Object.values(a)) expect(v).toBeLessThanOrEqual(cap.perStat);
  });
  it('요구 스탯이 없으면 옛 고정 비율 그대로', () => {
    expect(evProfileAllocation({ tier: 4, category: 'physical' })).toEqual(evProfileAllocation({ tier: 4, category: 'physical', goal: null }));
    expect(evProfileAllocation({ tier: 4, category: 'physical' }).aspd).toBe(Math.floor(cap.total * 0.35));
  });
  it('노력치만·둘 다 칸이 요구 스탯 배분을 쓴다 · 무투자·블록만 칸은 노력치 없음', () => {
    const t = soro();
    expect(evoProfileInvest(t, 'ev').ev).toEqual(evProfileAllocation(t));
    expect(evoProfileInvest(t, 'both').ev!.aspd).toBe(Math.ceil(evoIntervalFullAspd() - refStatOf(3))); // C.530 (옛 기대 = 상한)
    expect(evoProfileInvest(t, 'none').ev).toBeNull();
    expect(evoProfileInvest(t, 'blk').ev).toBeNull();
  });
  it('공속 몸(간격 기준, C.530): 측정 노력치 칸 effort = 1 · 노력치 투자율 식은 그대로', () => {
    const a = evProfileAllocation({ tier: 4, category: 'physical', goal: { investFocus: 'aspd' } });
    expect(evoIntervalEffortOf(refStatOf(3), refStatOf(3) + a.aspd!)).toBe(1); // 옛 기대 = evoEffortOf(공격+공속 몰기) = 1
    expect(BALANCE.provisional.evoInvest.mainStats.physical).toEqual(['atk', 'aspd']);
  });
});

describe('소로 여우불 2.5초·5개 그대로 — 공속 몰기면 일반 공격 간격 ≤ 0.5초', () => {
  it('여우불 2.5초·5개(사용자 확정) 그대로', () => {
    expect(F['t4:fire:physical']!.hollow).toMatchObject({ seconds: 2.5, need: 5 });
  });
  it('측정 몸: 무투자 0.79초 · 노력치만 0.6초(C.530 — 다 키움, 0.5초 이하 = 2.5초 안 5개는 장비·특성 몫) · 옛 35% 배분이면 0.56초', () => {
    const t = soro();
    const enemy = enemyAtDifficulty(ENEMIES.find((e) => e.class === 'normal')!, 4);
    const iv = (inv: 'none' | 'ev', tt = t) => attackSecondsNow(createCombat(1, { enemy, params: { ...evoBodyParams(tt, true, false, 4, evoProfileInvest(tt, inv)) } }));
    expect(iv('none')).toBeGreaterThan(0.5);
    expect(iv('ev')).toBeCloseTo(0.6, 2); // C.530: 공속은 간격 0.6초까지 (옛 기대 ≤ 0.5 = 상한 330 → 0.47초)
    expect(iv('ev', { ...t, goal: { ...t.goal!, investFocus: undefined } })).toBeGreaterThan(0.5);
  });
});

describe('노력치 기울기 보정 (시간 제한 몸, 3회)', () => {
  const full = (id: string, fac: string, k: string, g: string, rel = false) => {
    const f = F[id]![fac]!;
    const r = (rel ? f.release : {}) as Record<string, number>;
    return (r[k] ?? (f[k] as number)) * (1 + (r[g] ?? (f[g] as number)));
  };
  it('노도 ×2.5 → ×4·연격 ×1.5 → ×2.5 · 소로 ×20 → ×48 · 에스카라바호 ×5.5 → ×9 · 무랄라 ×6 → ×14 (C.530: 노도 ×3.2·×2 · 에스카라바호 ×6.5)', () => {
    expect(F['t4:water:physical']!.shinigami).toMatchObject({ perStackGrow: 3.2, hitsGrow: 2 }); // C.530 (옛 기대 4·2.5)
    expect(F['t4:fire:physical']!.hollow).toMatchObject({ burnPct: 0.04, burnGrow: 2 }); // C.961 (옛 기대 0.01·3) // C.638 불 공통 화상 스택 1스택 몫 (옛 기대 C.625 burn 0.005·burnGrow 10 — 6초 버프) · C.536 (옛 burn 0.03·burnGrow 48)
    expect(F['t4:earth:physical']!.hollow).toMatchObject({ bonusGrow: 7, regrow: 12 }); // C.590 기본 0.06·기울기 15(노력 곡선) · C.584 흙 강화: 기본 0.15 → 0.2 · 기울기 6.5 → 4.5(다 키운 값 그대로) (옛 기대 C.530 6.5 · C.528 9)
    expect(F['t4:earth:special']!.hollow).toMatchObject({ shieldGrow: 0.5, s1: 0.008, s2: 0.016, s3: 0.028 }); // C.961 (옛 기대 3 · 0.02/0.04/0.07) // C.625 6 → 3 (새 측정 넓이 +27% → +15%) · C.621 기울기 21.5 → 6 (모양 넓이 +42% → +16%) · C.615 방어막 3/6/10% → 2/4/7%, 기울기 14 → 21.5 (다 키운 값 약 그대로)
  });
  it('소로 해방: 다 키운 해방 = 다 키운 평소 ×1.5 (2배 안 · 평소보다 큼, C.527 원칙)', () => {
    const n = full('t4:fire:physical', 'hollow', 'burnPct', 'burnGrow');
    const r = full('t4:fire:physical', 'hollow', 'burnPct', 'burnGrow', true);
    expect(n).toBeCloseTo(0.12, 6); // C.961 (옛 기대 0.04) // C.638 화상 스택 1스택 몫 0.01 × 4 (옛 기대 C.625 0.055 = 6초 버프 1개당) // C.536 (옛 1.47)
    expect(r).toBeCloseTo(0.18, 6); // C.961 (옛 기대 0.06) // C.638 (옛 0.0825) — 해방 ÷ 평소 = 1.5 그대로 // C.536 (옛 기대 2.2)
    expect(r / n).toBeLessThanOrEqual(2);
    expect(r).toBeGreaterThan(n);
  });
  it('되돌린 몸 = C.527 값 그대로 (에스칼레라·토르투가·브라사·게파르도·비전·토르멘타·비보라·나다·석양홍)', () => {
    expect(F['t4:normal:mixed']!.hollow).toMatchObject({ stepGrow: 20, stepSecondsGrow: 3 });
    expect(F['t4:earth:mixed']!.hollow).toMatchObject({ reflect: 0.81, reflectGrow: 4.95 / 0.81 - 1 }); // C.615 0.45·10 → 0.81 (다 키운 반사 4.95 그대로) · C.590 (옛 기대 C.584 0.6 · reflect 0.4)
    expect(F['t4:fire:mixed']!.hollow).toMatchObject({ dealtGrow: 13 }); // C.625 30 → 20 (새 측정 넓이 +12% → +11%)
    expect(F['t4:thunder:mixed']!.hollow).toMatchObject({ cutGrow: 2, boltSecondsGrow: 1 });
    expect(F['t4:thunder:mixed']!.shinigami).toMatchObject({ hasteGrow: 4, hasteSecondsGrow: 2 });
    expect(F['t4:thunder:special']!.hollow).toMatchObject({ dotGrow: 15, fieldSeconds: 5 });
    expect(F['t4:poison:special']!.hollow).toMatchObject({ venomGrow: 10 });
    expect(F['h4:void']!.hollow).toMatchObject({ hollowGrow: 10, hollowSecondsGrow: 2 });
    expect(F['t4:fire:special']!.shinigami).toMatchObject({ shotGrow: 6 });
  });
  it('목표 미달 사유: 시간 제한 몸은 C.528 수치 · 새로 미달 4칸(무랄라·콜리브리·반석·섬뢰각) · 통과한 노도·에스카라바호는 없음', () => {
    expect(EVO_PROFILE_KNOWN['t4:earth:special/hollow']).toMatch(/C\.528/);
    // C.530: 콜리브리·반석·섬뢰각 통과로 빠짐 · 소로 사유 = C.530 (옛 기대 = 5칸 모두 C.528)
    // C.590: 반석은 GDD 8-7 v6.284·v6.285 흙 처치 시간·시간당 클리어 목표 때문에 다시 목록에 (옛 기대 = 반석도 undefined)
    for (const k of ['t4:thunder:physical/hollow', 't4:thunder:physical/shinigami']) expect(EVO_PROFILE_KNOWN[k]).toMatch(/C\.645/); // C.645 측정 누적 제거로 미달(옛 기대 undefined)
    expect(EVO_PROFILE_KNOWN['t4:earth:physical/shinigami']).toMatch(/C\.643/); // C.643 물리 중앙값 상승으로 반석 다시 목표 미달(능력 수치 그대로) — 옛 기대 C.625 통과·C.590 사유
    expect(EVO_PROFILE_KNOWN['t4:fire:physical/hollow']).toMatch(/C\.530/);
    // C.645 측정 누적 제거로 노도·에스카라바호 미달(옛 기대 undefined)
    expect(EVO_PROFILE_KNOWN['t4:water:physical/shinigami']).toMatch(/C\.645/);
    expect(EVO_PROFILE_KNOWN['t4:earth:physical/hollow']).toMatch(/C\.645/);
  });
  it('BALANCE 163 · 패치 C.528', () => {
    expect(BALANCE_VERSION).toBeGreaterThanOrEqual(163);
    expect(Number(PATCH_LABEL.slice(2))).toBeGreaterThanOrEqual(528);
  });
});
