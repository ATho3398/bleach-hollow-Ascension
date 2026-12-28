// C.985 (GDD 7절 v6.699 — 사용자 2026-12-28 "아직 탄이랑 다른 블록이랑 모션속도 다르지않아?체크해봐" · 2026-11-13 "같은 진화단계끼린 스킬 모션속도 싹 다 통일"):
// 같은 단계에서는 계열·체인·몸이 달라도 타격 시각이 같고, 이펙트는 그 순간에 닿고, 이펙트가 사라지는 시각도 계열끼리 비슷하다.
// 옛 값(1.2초 블록): 조 374 · 교 440 · 탄 800~867ms 에 타격 — 총 길이만 같았다.
import './helpers/rigMotions';
import { describe, expect, it } from 'vitest';
import { BALANCE } from '../src/config/balance';
import { FACTIONS } from '../src/data/factions';
import { RIG_PACKS } from '../src/data/art/rig/pose';
import { blockHitDelayOf, blockHitKey, blockMotionOf, defaultCombatParams, hitDelayTicks } from '../src/engine/combat';
import { FX_CONTACT_MS, fitFxToHit, fxTime, hitDelaysOf, motionsOf } from '../src/ui/attackFx';
import { bodyRig, measureBlockMs } from './helpers/blockMotionLength';
import { FX_VISIBLE_END_MS, fxTimeline } from './helpers/fxTimeline';

const LOOKS = RIG_PACKS.flatMap((p) => Object.keys(p.rig.looks)).filter((l) => l !== 'ichigo-mugetsu'); // 무월 = 긴 연출 몸 (통일 제외)
const TIERS = [
  { name: '1·2단계', o: {}, total: 1.2 }, { name: '3단계', o: { tier: 2 }, total: 1.0 }, { name: '4단계', o: { tier: 3 }, total: 0.9 },
  { name: '아란칼화·구상화', o: { ascended: true }, total: 0.8 }, { name: '아란칼화 + 모션 시간 −30%', o: { ascended: true, blockCut: 0.3 }, total: 0.56 },
] as const;
const spread = (v: number[]): number => Math.max(...v) - Math.min(...v);

describe('같은 단계 = 계열·체인·몸이 달라도 같은 타격 시각', () => {
  for (const fac of ['hollow', 'shinigami']) for (const t of TIERS) {
    it(`${fac} ${t.name}: 타격 = 총 길이 ÷ 3 · 이펙트가 그 순간에 닿음 · 이펙트 끝 차이 200ms 안`, () => {
      for (const look of LOOKS) {
        const b = bodyRig(look, fac);
        const p = defaultCombatParams();
        p.motion = { ...motionsOf({ player: b.player, slot: b.slot, familyIds: b.familyIds, familyFx: b.familyFx, fallback: p.motion! }), ...t.o };
        p.hitDelay = hitDelaysOf({ player: b.player, enemy: null, slot: b.slot, familyIds: b.familyIds, familyFx: b.familyFx, fallback: p.hitDelay });
        const ticks = new Set<number>();
        for (const c of [1, 2, 3]) {
          const ends: number[] = [];
          for (const fam of b.familyIds) {
            const key = blockHitKey(fam, c)!;
            const m = blockMotionOf(p, key, c)!;
            const tag = `${look} ${fam} ${c}체인`;
            expect(m.total, tag).toBeCloseTo(t.total, 9);
            expect(m.hit, tag).toBeCloseTo(t.total / 3, 9);
            expect(m.hold!, tag).toBeGreaterThanOrEqual(-1e-9);
            expect(blockHitDelayOf(p, key, c), tag).toBeCloseTo(m.hit, 9);
            ticks.add(hitDelayTicks(p, m.hit));
            const hitMs = hitDelayTicks(p, m.hit) * p.tickSeconds * 1000;
            const fx = fxTimeline(b, fam, c, hitMs);
            if (!fx) continue;
            expect(Math.abs(fx.contact - hitMs), tag).toBeLessThanOrEqual(1);
            expect(fx.start, tag).toBeGreaterThanOrEqual(0);
            ends.push(fx.end);
          }
          expect(spread(ends), `${look} ${c}체인 이펙트 끝 ${ends.map(Math.round).join('/')}`).toBeLessThanOrEqual(200);
        }
        expect(ticks.size, look).toBe(1);
      }
    });
  }
  it('실제 재생기로 튼 몸 타격도 계열끼리 100ms 안 (1.2초 블록)', () => {
    for (const fac of ['hollow', 'shinigami']) for (const look of LOOKS.filter((l) => l !== 'ichigo-bloody')) {
      const hits = bodyRig(look, fac).familyIds.flatMap((f) => [1, 2, 3].map((c) => measureBlockMs(bodyRig(look, fac), f, c, true).hitMs)).filter((x) => x >= 0);
      expect(spread(hits), `${fac} ${look} ${hits.join('/')}`).toBeLessThanOrEqual(100);
    }
  });
  it('긴 연출(3초 이상 — 무월)은 그대로: 그림의 타격 비율', () => {
    const p = defaultCombatParams();
    p.motion = { ...p.motion!, blockBy: { 'family-a:1': { total: 4.1, hit: 3.08 } } };
    expect(blockMotionOf(p, 'family-a:1', 1)!.hit).toBeCloseTo((3.08 / 4.1) * 1.2, 6);
    expect(BALANCE.provisional.combat.motion.cineMinSeconds).toBe(3);
  });
});

describe('이펙트 시간 맞춤', () => {
  it('넉넉하면 늦게 시작(1배), 모자라면 닿기 전만 빨리 — 닿은 뒤는 늘 1배', () => {
    const a = fitFxToHit(170, 400);
    expect([fxTime(a, 0), fxTime(a, 170), fxTime(a, 300)]).toEqual([230, 400, 530]);
    const b = fitFxToHit(720, 300);
    expect(fxTime(b, 0)).toBe(0);
    expect(fxTime(b, 720)).toBeCloseTo(300, 9);
    expect(fxTime(b, 1000) - fxTime(b, 720)).toBeCloseTo(280, 9);
  });
  it('계열 블록이 쓰는 모든 이펙트에 닿는 시각·보이는 끝이 있다 (날아가는 것은 도착 시각)', () => {
    for (const f of FACTIONS) for (const fam of f.families) for (const set of [fam.pixelFx, ...Object.values(fam.pixelFx?.byBody ?? {})]) for (const st of set?.stages ?? []) for (const L of st.layers) {
      if (L.move === 'fly') continue;
      expect(L.fx in FX_CONTACT_MS, L.fx).toBe(true);
      expect(L.fx in FX_VISIBLE_END_MS, L.fx).toBe(true);
    }
  });
});
