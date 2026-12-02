// C.448 (GDD 7-2): 빠른 간격의 모션 · 모션 중엔 평타 없음 · 블록 연속 사용 = 절충안(줄 세우기) · 모션과 이펙트는 따로 계산.
// 엔진(fitMotion·몸동작 줄·평타 타이머 멈춤)과 화면 순수 함수(bodyMotionSpec·bodyStartPlan)를 본다.
import { describe, expect, it } from 'vitest';
import { BALANCE } from '../src/config/balance';
import { getEnemy } from '../src/data/enemies';
import {
  BASIC_SKILL_ID, applyInput, blockMotionBusy, createCombat, drainCombatEvents, fitMotion, step, ticksOf,
  type Block, type CombatEvent, type CombatParams, type CombatState,
} from '../src/engine/combat';
import { bodyMotionSpec, bodyStartPlan, type PixelPlan } from '../src/ui/pixelAttack';

const normal = getEnemy('test-a');
let uid = 9000;
const blk = (family: string): Block => ({ uid: uid++, kind: 'skill', traitId: BASIC_SKILL_ID, family });
const MOTION = { fastMax: 1.5, basic: { total: 0.6, hit: 0.3 }, block: { total: 1.0, hit: 0.5 } };
const mk = (params: Partial<CombatParams> = {}) => {
  const s = createCombat(1, { enemy: normal, params: { blockPlayDamage: 1, blockPlayCrit: 0, critChance: 0, enemyCritChance: 0, motion: MOTION, ...params } });
  s.enemy.hp = s.enemy.maxHp = 1e12;
  s.enemy.attackTimer = 1e9;
  s.tray = []; // C.603: 전투 시작 블록 3개는 비우고 시험 블록만
  return s;
};
const ev = (s: CombatState) => drainCombatEvents(s);
const swings = (list: CombatEvent[]) => list.filter((e) => e.kind === 'swing' && e.hit.kind === 'player-attack').length;

describe('빠른 간격의 모션 (fitMotion)', () => {
  it('간격이 모션보다 길면 그대로', () => {
    expect(fitMotion({ total: 0.6, hit: 0.3 }, 1, 1.5)).toEqual({ rate: 1, trim: 0, length: 0.6, hitIn: 0.3 });
    expect(fitMotion({ total: 0.6, hit: 0.3 }, null, 1.5)).toEqual({ rate: 1, trim: 0, length: 0.6, hitIn: 0.3 });
  });
  it('기획서 예: 0.6초 모션 → 1.5배속 0.4초 → 간격 0.3초면 앞 0.1초(재생 시간) 자름, 타격은 남은 모션의 타격 프레임', () => {
    const f = fitMotion({ total: 0.6, hit: 0.3 }, 0.3, 1.5);
    expect(f.rate).toBe(1.5);
    expect(f.length).toBeCloseTo(0.3);
    expect(f.trim).toBeCloseTo(0.15); // 1배 시간 0.15초 = 재생 시간 0.1초
    expect(f.hitIn).toBeCloseTo(0.1);
  });
  it('1.5배속 안에 들어가면 자르지 않는다', () => {
    const f = fitMotion({ total: 0.6, hit: 0.3 }, 0.5, 1.5);
    expect(f.rate).toBeCloseTo(1.2);
    expect(f.trim).toBe(0);
    expect(f.length).toBeCloseTo(0.5);
  });
  it('준비 동작(첫 타격 전)까지만 자른다 — 타격 프레임부터는 남긴다', () => {
    const f = fitMotion({ total: 0.6, hit: 0.3 }, 0.05, 1.5);
    expect(f.hitIn).toBe(0);
    expect(f.trim).toBeCloseTo(0.3);
    expect(f.length).toBeCloseTo(0.2);
  });
  it('엔진 평타: 간격이 모션보다 짧으면 swing 의 타격 시각이 남은 모션 타격 프레임, rate 를 사건에 싣는다', () => {
    const s = mk({ motion: { ...MOTION, basic: { total: 2, hit: 1 } }, hitDelay: { basic: 1, block: 0.3, enemy: 0.3, heavy: 0.3, counter: 0.3 } }); // 타격 = hitDelay.basic(화면이 동작 타격으로 넣는 값) · 기본 간격 1초 < 2초 모션 → 1.5배속 1.33초 → 앞 0.33초 자름 → 타격 0.33초 뒤
    let sw: Extract<CombatEvent, { kind: 'swing' }> | undefined;
    for (let i = 0; i < 40 && !sw; i++) {
      step(s);
      sw = ev(s).find((e): e is Extract<CombatEvent, { kind: 'swing' }> => e.kind === 'swing' && e.hit.kind === 'player-attack');
    }
    expect(sw).toBeDefined();
    expect(sw!.hit.kind === 'player-attack' ? sw!.hit.rate : null).toBe(1.5);
    expect(sw!.atTick - s.tick).toBe(Math.ceil(fitMotion({ total: 2, hit: 1 }, 1, 1.5).hitIn / s.params.tickSeconds - 1e-6));
  });
});

describe('모션 중엔 평타 없음 · 블록 줄 세우기', () => {
  it('블록 모션이 재생되는 동안 평타가 나가지 않고, 끝나면 평타 타이머가 다시 돈다', () => {
    const s = mk();
    const before = s.player.attackTimer;
    s.tray.push(blk('family-a'));
    step(s, { type: 'use', cell: 0 });
    const first = ev(s);
    expect(first.find((e) => e.kind === 'block-motion')).toMatchObject({ kind: 'block-motion', id: 1, rate: 1, trim: 0 });
    const blockEv = first.find((e) => e.kind === 'swing' && e.hit.kind === 'block');
    expect(blockEv && blockEv.kind === 'swing' && blockEv.hit.kind === 'block' ? blockEv.hit.motionId : null).toBe(1);
    expect(blockMotionBusy(s)).toBe(true);
    // 모션 1초 동안 평타 없음 · 타이머 그대로
    const motionTicks = ticksOf(s.params, MOTION.block.total);
    let n = 0;
    for (let i = 1; i < motionTicks; i++) {
      step(s);
      n += swings(ev(s));
    }
    expect(n).toBe(0);
    expect(s.player.attackTimer).toBe(before);
    step(s);
    expect(blockMotionBusy(s)).toBe(false);
    // 그 뒤 평타 간격 안에 평타가 나간다
    for (let i = 0; i < ticksOf(s.params, 1.1); i++) {
      step(s);
      n += swings(ev(s));
    }
    expect(n).toBeGreaterThanOrEqual(1);
  });

  it('연속으로 쓴 블록은 누른 순서대로 예약 (C.603·C.610, GDD 7절 v6.295·v6.320 — 옛 절충안 1.5배속·앞 자르기 폐기): 첫 블록만 바로, 나머지는 바에서 빠져 예약 순서 → 앞 블록이 끝난 틱에 차례로 쓰인다(빨리 감기 없음)', () => {
    const s = mk();
    s.tray.push(blk('family-a'), blk('family-b'), blk('family-c'));
    const [u1, u2, u3] = s.tray.map((b) => b.uid);
    // 같은 틱에 3개 누름 (계열이 달라 체인이 아니다): 0칸 → 바로, 다음 둘은 줄 (바 칸 번호는 앞이 빠져 0·1)
    // C.610 (GDD 7절 v6.320 예약): 누르면 바에서 바로 빠져 셋 다 0칸 — 옛 C.603 은 바에 남아 0·0·1
    step(s, [{ type: 'use', cell: 0 }, { type: 'use', cell: 0 }, { type: 'use', cell: 0 }]);
    const evs = ev(s);
    expect(evs.filter((e) => e.kind === 'block-motion').map((m) => (m as { id: number }).id)).toEqual([1]);
    expect(evs.find((e) => e.kind === 'motion-hasten')).toBeUndefined();
    expect(evs.filter((e) => e.kind === 'swing' && e.hit.kind === 'block').length).toBe(1); // 옛: 3개 모두 누른 틱에
    expect(evs.filter((e) => e.kind === 'block-queue')).toEqual([{ kind: 'block-queue', uid: u2, order: 1 }, { kind: 'block-queue', uid: u3, order: 2 }]);
    expect(s.useQueue?.map((r) => r.blocks.map((b) => b.uid))).toEqual([[u2], [u3]]);
    expect(s.tray).toHaveLength(0); // 예약 블록은 바에서 바로 빠진다 (옛 C.603: 바에 남음)
    expect(blockMotionBusy(s)).toBe(true);
    expect(u1).toBeLessThan(u2!);
    const all: { tick: number; e: CombatEvent }[] = [];
    for (let i = 0; i < 40; i++) {
      step(s);
      for (const e of ev(s)) all.push({ tick: s.tick, e });
    }
    const later = all.filter((x) => x.e.kind === 'block-motion');
    expect(later.map((x) => (x.e as { id: number }).id)).toEqual([2, 3]);
    for (const x of later) expect(x.e).toMatchObject({ rate: 1, trim: 0 }); // 줄 선 블록도 원래 속도 (옛 2번 1.5배속·앞 자르기)
    const len = ticksOf(s.params, MOTION.block.total);
    expect(later[1]!.tick - later[0]!.tick).toBe(len); // 앞 블록 시간줄(선딜+타격+후딜)이 다 끝난 뒤에 다음
    // 블록 사건(이펙트·피해 예약)도 자기 차례에 — 시작 틱 = 몸동작 시작 틱
    const blocks = all.filter((x) => x.e.kind === 'swing' && x.e.hit.kind === 'block');
    expect(blocks.map((x) => x.tick)).toEqual(later.map((x) => x.tick));
    expect(s.useQueue).toEqual([]);
  });

  it('motion 이 없는 params(옛 동작)는 줄도 멈춤도 없다', () => {
    const s = mk({ motion: undefined });
    s.tray.push(blk('family-a'));
    step(s, { type: 'use', cell: 0 });
    expect(ev(s).some((e) => e.kind === 'block-motion')).toBe(false);
    expect(blockMotionBusy(s)).toBe(false);
  });

  it('balance 기본값: 최대 1.5배속', () => {
    expect(BALANCE.provisional.combat.motion.fastMax).toBe(1.5);
  });
});

describe('화면: 몸동작 시간줄 (이펙트와 따로)', () => {
  const body = (o: Partial<NonNullable<PixelPlan['body']>> = {}): NonNullable<PixelPlan['body']> =>
    ({ chain: [{ id: 'a', rate: 1 }, { id: 'b', rate: 2 }], bodyAt: 0, bodyFromHit: false, at: 100, speed: 1, ...o }) as NonNullable<PixelPlan['body']>;
  it('길이 = 앞 기다림 + 동작 길이 합(÷ 빠르기), 타격 = 앞 기다림 + 첫 동작 타격', () => {
    expect(bodyMotionSpec(body(), [{ durationMs: 600, hitAtMs: 300 }, { durationMs: 400, hitAtMs: 200 }])).toEqual({ totalMs: 100 + 600 + 200, hitMs: 400 });
  });
  it('첫 동작이 타격 프레임부터면 타격 뒤만 센다', () => {
    expect(bodyMotionSpec(body({ bodyFromHit: true }), [{ durationMs: 600, hitAtMs: 300 }, { durationMs: 400, hitAtMs: 200 }])).toEqual({ totalMs: 100 + 300 + 200, hitMs: 100 });
  });
  it('앞 자르기는 기다림부터 먹고, 남으면 첫 동작 앞부분을 건너뛴다', () => {
    expect(bodyStartPlan(100, 1, 0)).toEqual({ waitMs: 100, skipMs: 0 });
    expect(bodyStartPlan(100, 1.5, 60)).toEqual({ waitMs: 40 / 1.5, skipMs: 0 });
    expect(bodyStartPlan(100, 1.5, 250)).toEqual({ waitMs: 0, skipMs: 150 });
  });
});
