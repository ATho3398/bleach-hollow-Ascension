// C.610 (GDD 7절 v6.320 정정 · 3절 '빈사 중 체력 표시' v6.320 — 사용자 2026-12-02):
// ① 블록 동작 = 바라처럼 '준비 → 타격(이펙트) → 돌아옴' — 짧은 동작은 준비 동작만 늘이고(최대 2배) 나머지는 타격 멈춤, 돌아오는 동작은 원래 빠르기 (상세 tests/c519-motion-floor)
//    "지금 모션 이상해. 바라는 딱 좋은데, 교는 박치기 하고 나서 이빨 표시 뜨고 돌아오는게 슬로우, 조는 쓰는 동시에 발톱 이펙트 뜨고 돌아오는게 슬로우."
// ② 예약 = 누르면 블록은 바에서 바로 빠지고 엔진이 순서대로 기억 — 앞 동작이 끝나면 다음 예약
//    "블록 사용하면 블록은 바로 없어지지만, 시스템이 따로 기억해두다가 현재 모션 끝나고 나서 걸어둔 블록이 사용되게 하란거였음."
// ③ 시작 블록 3개 = 띵·띵·띵 하나씩 보임 (화면만 — 엔진은 시작에 3개)  "전투 시작하면 띵띵띵하고 블록이 생겨야지"
// ④ 빈사 체력 = 지금 / 원래 최대 (예 12 / 120) — 10% 상한은 회복 상한일 뿐  "피창 자체가 12/12이렇게 뜨네? 이럼 안되지."
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { BALANCE } from '../src/config/balance';
import { getEnemy } from '../src/data/enemies';
import {
  BASIC_SKILL_ID, applyInput, blockMotionBusy, createCombat, drainCombatEvents, step, ticksOf,
  type Block, type CombatEvent, type CombatParams, type CombatState,
} from '../src/engine/combat';
import { applyCareToParams, hpShownOf } from '../src/engine/expedition/expedition';

const CX = BALANCE.provisional.combat;
const normal = getEnemy('test-a');
let uid = 70000;
const blk = (family: string, traitId = BASIC_SKILL_ID): Block => ({ uid: uid++, kind: 'skill', traitId, family });
const SHORT = { fastMax: 1.5, basic: { total: 0.6, hit: 0.3 }, block: { total: 0.4, hit: 0.1 }, blockLength: CX.motion.blockLength };
const quiet = (params: Partial<CombatParams> = {}): CombatState => {
  const s = createCombat(3, { enemy: normal, params: { critChance: 0, blockCritChance: 0, enemyCritChance: 0, enemyDamageVariance: 0, voidChance: 0, motion: SHORT, hitDelay: { ...CX.hitDelay, block: 0.1 }, ...params } });
  s.tray = [];
  s.spawnTimer = 1e9;
  s.enemy.hp = s.enemy.maxHp = 1e12;
  s.enemy.attackTimer = 1e9;
  s.enemy.actionTimer = 1e9;
  s.params.timeLimitSeconds = 1e9;
  return s;
};
const run = (s: CombatState, ticks: number): { tick: number; e: CombatEvent }[] => {
  const out: { tick: number; e: CombatEvent }[] = [];
  for (let i = 0; i < ticks && s.status === 'playing'; i++) {
    step(s);
    for (const e of drainCombatEvents(s)) out.push({ tick: s.tick, e });
  }
  return out;
};

describe('② 예약 = 누르면 바에서 바로 빠지고, 앞 동작이 끝나면 순서대로', () => {
  it('체인 묶음째 빠진다 — 그 뒤 같은 블록이 새로 생겨 붙어도 예약한 크기 그대로 쓰인다', () => {
    const s = quiet();
    s.tray.push(blk('family-c'));
    applyInput(s, { type: 'use', cell: 0 }); // 첫 블록 — 몸동작 시작
    s.tray.push(blk('family-a'), blk('family-a'), blk('family-b'));
    const a = s.tray.slice(0, 2).map((b) => b.uid);
    expect(applyInput(s, { type: 'use', cell: 0 })).toBe(true);
    expect(s.tray.map((b) => b.family)).toEqual(['family-b']); // 조 2개(체인2)가 같이 빠짐
    expect(s.useQueue?.[0]?.blocks.map((b) => b.uid)).toEqual(a);
    expect(blockMotionBusy(s)).toBe(true);
    // 빈 칸엔 바로 다른 블록이 생길 수 있다 — 같은 계열이 앞에 와도 예약한 2개만 체인
    s.tray.unshift(blk('family-a'));
    drainCombatEvents(s); // 첫 블록 사건은 뺀다
    const evs = run(s, ticksOf(s.params, 1.2) + 2);
    const chained = evs.map((x) => x.e).filter((e): e is Extract<CombatEvent, { kind: 'swing' }> => e.kind === 'swing' && e.hit.kind === 'block');
    expect(chained).toHaveLength(1);
    expect(chained[0]!.hit.kind === 'block' && chained[0]!.hit.chain).toBe(2);
    expect(s.tray.map((b) => b.family)).toEqual(['family-a', 'family-b']); // 새로 생긴 조는 바에 남는다
    expect(s.useQueue).toEqual([]);
  });
  it('막기·경직 중엔 예약하지 않는다 (옛 줄과 같음) · 바 칸 순서 숫자 표시 없음', () => {
    const s = quiet();
    s.tray.push(blk('family-c'), blk('family-a'));
    applyInput(s, { type: 'use', cell: 0 });
    s.stunTicks = 5;
    expect(applyInput(s, { type: 'use', cell: 0 })).toBe(false);
    expect(s.tray).toHaveLength(1);
    const view = readFileSync('src/ui/battleView.ts', 'utf8');
    expect(view).not.toContain('bha-block__queue');
    expect(view).not.toContain('blockQueueOrder');
    expect(readFileSync('src/ui/bha/v2/bha.css', 'utf8')).not.toContain('bha-block__queue');
  });
});

describe('① 블록 몸동작 사건에 타격·멈춤 시각이 실린다 (화면이 몸 타격을 엔진 타격에 맞춘다)', () => {
  it('짧은 몸(0.4초, 타격 0.1) → block-motion hit 0.2 · hold 0.7 · 피해는 그 틱', () => {
    const s = quiet();
    s.tray.push(blk('family-a'));
    const hp0 = s.enemy.hp;
    applyInput(s, { type: 'use', cell: 0 });
    const first = drainCombatEvents(s).find((e) => e.kind === 'block-motion');
    expect(first).toMatchObject({ kind: 'block-motion', rate: 1, trim: 0 });
    expect(first && first.kind === 'block-motion' ? first.hit : -1).toBeCloseTo(0.2, 9);
    expect(first && first.kind === 'block-motion' ? first.hold : -1).toBeCloseTo(0.7, 9);
    let t = 0;
    while (s.enemy.hp === hp0 && t < 50) {
      step(s);
      t++;
    }
    expect(Math.abs(t - ticksOf(s.params, 0.2))).toBeLessThanOrEqual(1);
  });
  it('화면: 짧은 동작은 늘이지 않고(bodyPace ≥ 1), 준비 동작(windupMs)·타격 멈춤(afterHitHoldMs)으로 — 조 할퀴기도 처음부터', () => {
    const fx = readFileSync('src/ui/attackFx.ts', 'utf8');
    expect(fx).toContain('return pace && pace > 1 ? pace : 1;');
    expect(fx).toContain('windupMs: Math.max(0, hitSec * 1000)');
    expect(fx).toContain("bodyMotionSpec({ ...pplan.body, bodyFromHit: false }");
    expect(readFileSync('src/ui/battleView.ts', 'utf8')).toContain('attack.blockMotion(e.id, e.rate, e.trim, e.hit, e.hold)');
    expect(CX.motion.windupStretchMax).toBe(2);
  });
});

describe('③ 시작 블록 띵·띵·띵 (화면만)', () => {
  it('엔진은 시작에 3개 그대로 · 화면은 startBlockGapSeconds 간격으로 하나씩 평소 등장 연출', () => {
    expect(CX.startBlockGapSeconds).toBe(0.25);
    const s = createCombat(1, { enemy: normal });
    expect(s.tray).toHaveLength(3);
    const view = readFileSync('src/ui/battleView.ts', 'utf8');
    expect(view).toContain('const startReveal = new Map<number, number>();');
    expect(view).toContain('if (seeded || at !== undefined) {'); // C.665: 등장 연출 끝 시각도 기록(체인 판)
    expect(view).toContain("playOnce(node, 'is-popin'); // 시작 블록도 평소 등장 연출 (C.610)");
  });
});

describe('④ 빈사 체력 = 지금 / 원래 최대', () => {
  it('빈사 원정 전투: 엔진 최대 체력은 상한(10%) 그대로, 화면 배율 playerHpShown = 1 ÷ 상한', () => {
    const k = BALANCE.provisional.nest.care.dying.hpFraction;
    const p: Partial<CombatParams> = {};
    applyCareToParams(p, { dying: true });
    expect(p.playerHpShown).toBeCloseTo(1 / k, 9);
    const dying = createCombat(1, { enemy: normal, params: p });
    const ok = createCombat(1, { enemy: normal });
    expect(dying.player.maxHp * p.playerHpShown!).toBeCloseTo(ok.player.maxHp, 6); // 화면 최대 = 원래 최대 (예 120)
    expect(dying.player.hp).toBeCloseTo(ok.player.maxHp * k, 6); // 지금 = 12
    const q: Partial<CombatParams> = {};
    applyCareToParams(q, { weak: true });
    expect(q.playerHpShown).toBeUndefined();
  });
  it('원정 체력 막대: 지금 = 빈사 최대 대비 비율 × 상한 (가득 = 10%) · 막힌 구간 = 상한 위', () => {
    const k = BALANCE.provisional.nest.care.dying.hpFraction;
    expect(hpShownOf({ hpFraction: 1, care: { weak: false, tired: false, dying: true } })).toEqual({ fraction: k, cap: k });
    expect(hpShownOf({ hpFraction: 0.5, care: { weak: false, tired: false, dying: true } }).fraction).toBeCloseTo(k / 2, 9);
    expect(hpShownOf({ hpFraction: 0.5 })).toEqual({ fraction: 0.5, cap: 1 });
  });
  it('화면: 전투 체력 = 지금 / 엔진 최대 × playerHpShown · 막대 막힌 구간 · 원정·바퀴 끝·회복약 창 막대에 cap', () => {
    const view = readFileSync('src/ui/battleView.ts', 'utf8');
    expect(view).toContain('const shownMaxHp = (): number => s.player.maxHp * (s.params.playerHpShown ?? 1);');
    expect(view).toContain('setHpBar(playerHp, s.player.hp, shownMaxHp());');
    expect(view).toContain('setV2GaugeCap(playerHp.gauge');
    const ex = readFileSync('src/ui/expeditionView.ts', 'utf8');
    expect(ex.match(/cap: hpShown\.cap/g)?.length).toBe(3);
    expect(readFileSync('src/ui/bha/healBag.ts', 'utf8')).toContain('cap }), \'hp\')');
    expect(readFileSync('src/ui/bha/components/components.css', 'utf8')).toContain('.bha-meter__cap, .bha-gauge__cap');
  });
});
