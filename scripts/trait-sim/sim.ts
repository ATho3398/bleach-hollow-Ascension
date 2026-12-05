// 4단계 특성 풀 봇 측정 (trait-sim-1204 — 초안 docs/drafts/trait-final-1204.md, 결과 docs/drafts/trait-sim-1204.md).
// 몸 = 그 칸의 4단계 진화체 × 종족(호로·사신) — 진화체 모양 측정과 같은 기준 몸(scripts/lib/evoUniqueBalance evoBodyParams, 고유 능력 켬, 해방 전 몸 + 레스렉시온/만해 몸 같은 판 수).
// 투자 = fresh(갓 4단계: 무투자, 권장 ★) / full(다 키운 몸: 최대치 투자, '다 키운 몸' ★ — GDD 6-8).
// 내용 = 일반(n)·강적(e)·미로 보스(b)·탑(그 ★ 구간 10층)·일반 ★1~★5(fresh 만)·미로 연전(일반 6 + 강적 1 + 보스, 체력 이어짐).
// 특성 = params.trait4 (src/engine/combat/trait4.ts, 데이터 src/data/evolution/traitPool4.json). 같은 시드로 특성 없음(base)과 짝 비교.
// 실행: npx vite-node scripts/trait-sim/sim.ts -- --cells=normal-physical,water-physical --out=path.json
import { readFileSync, writeFileSync } from 'node:fs';
import { TRAIT_POOL_CELLS, traitFx, traitPoolDef } from '../../src/engine/evolution/traitPool';
import { BALANCE } from '../../src/config/balance';
import { BOSSES } from '../../src/data/bosses';
import { ENEMIES, scaleEnemy } from '../../src/data/enemies';
import type { EnemyDef, StatId } from '../../src/data/schema';
import { createCombat, elapsedSeconds, playCombatHuman, type CombatParams, type CombatState } from '../../src/engine/combat';
import type { T4Fx } from '../../src/engine/combat/trait4';
import { enemyAtDifficulty, PEAK_DIFFICULTY, recommendedDifficulty } from '../../src/engine/difficulty';
import { bossSetupOf, enemyScale } from '../../src/engine/expedition';
import { createTowerCombat, towerFloor } from '../../src/engine/tower';
import { evoProfileInvest, evoProfileTargets, type ProfileTarget } from '../lib/evoProfile';
import { evoBodyParams, type EvoBodyInvest } from '../lib/evoUniqueBalance';
import { mazeBossesOf, maxInvest } from '../lib/peakDifficulty';

const arg = (k: string): string | undefined => process.argv.find((a) => a.startsWith(`--${k}=`))?.slice(k.length + 3);
const CELLS = arg('cells')?.split(',') ?? null;
const OUT = arg('out') ?? 'trait-sim.json';
const QUICK = process.argv.includes('--quick');
const SEEDS = QUICK ? { n: 1, e: 2, b: 3, star: 0, maze: 2 } : { n: 2, e: 5, b: 8, star: 1, maze: 5 };

/** 칸·특성 = 게임 데이터(traitPool4.json + balance trait4.fx). --pool=파일 = { 특성 id: 효과 목록 } 덮어쓰기(수치 조정 재측정용) */
interface TraitDef { id: string; name: string; hidden?: boolean; est?: number; cond?: string; growth?: string; fx?: T4Fx[] }
interface CellDef { id: string; name: string; formId: string; growth?: boolean; hiddenCell?: boolean; traits: TraitDef[] }
const POOL_FILE = arg('pool');
const OVERRIDE = (POOL_FILE ? JSON.parse(readFileSync(POOL_FILE, 'utf8')) : {}) as Record<string, T4Fx[]>;
const GROWTH_OF: Record<string, string> = { growEv: 'evAbsorb8', growRisk: 'risk', growWinHeal: 'winHeal', growEvChance: 'ev10', growEvHpDef: 'evHpDef20', growHunger: 'hunger', growAbsorbHpDef: 'absorbHpDef30', growEndHealPerBlock: 'endHealPerBlock' };
const cells: CellDef[] = TRAIT_POOL_CELLS.filter((c) => !CELLS || CELLS.includes(c.id)).map((c) => {
  const traits = c.traits.map((k): TraitDef => {
    const d = traitPoolDef(k)!;
    const fx = OVERRIDE[k] ?? traitFx(k);
    const g = fx.find((f) => f.kind.startsWith('grow'));
    return { id: k, name: d.name, hidden: d.hidden, ...(d.cond ? { cond: d.cond } : {}), ...(g ? { growth: GROWTH_OF[g.kind] } : { fx }) };
  });
  return { id: c.id, name: c.nature, formId: c.forms[0]!, hiddenCell: c.hiddenCell, growth: traits.every((t) => t.growth), traits };
});
const ONLY = arg('traits')?.split(',') ?? null;
/** --exec: 처형선(옛 4단계 한 줄 특성 '소멸선', balance evoUniques.obliteration 8%·×1.5)이 있는 몸으로 — 깊은 소멸선·번지는 허무 본 효과 측정용 */
const EXEC = process.argv.includes('--exec');

const POOL = ENEMIES.filter((e) => !e.testOnly);
const ALL_ON = { bond: true, condition: true, full: true };

/** 적 묶음 (빠름·느림·강공격·자세 / 물리·특수·혼합) */
function groupsOf(e: EnemyDef): string[] {
  const k = e.pattern?.kind ?? 'basic';
  const speed = k === 'swift' ? 'fast' : k === 'sturdy' ? 'slow' : k.startsWith('heavy') ? 'heavy' : k === 'stance' ? 'stance' : 'basic';
  return [speed, e.category];
}

/** taken = 받은 피해(엔진 기록) ÷ 최대 체력 · net = 실제로 잃은 체력 − 특성 회복(방어막·흡혈·회복 반영) ÷ 최대 체력 */
interface Acc { g: number; w: number; secs: number; dur: number; taken: number; net: number }
const acc = (): Acc => ({ g: 0, w: 0, secs: 0, dur: 0, taken: 0, net: 0 });
interface Track { fights: number; ticks: number; procs: Record<string, number>; onTicks: Record<string, number> }

function add(a: Acc, s: CombatState): void {
  a.g++;
  a.dur += elapsedSeconds(s);
  a.taken += (s.damageTaken ?? 0) / Math.max(1e-6, s.player.maxHp);
  a.net += ((s.t4?.hpLost ?? 0) - (s.t4?.healed ?? 0)) / Math.max(1e-6, s.player.maxHp);
  if (s.status === 'won') { a.w++; a.secs += elapsedSeconds(s); }
}
function track(tr: Track, s: CombatState): void {
  tr.fights++;
  tr.ticks += s.tick;
  for (const [k, v] of Object.entries(s.t4?.procs ?? {})) tr.procs[k] = (tr.procs[k] ?? 0) + v;
  for (const [k, v] of Object.entries(s.t4?.onTicks ?? {})) tr.onTicks[k] = (tr.onTicks[k] ?? 0) + v;
}

interface Variant { id: string; name: string; hidden: boolean; est: number | null; cond: string | null; fx: T4Fx[] | null; growth: string | null }

function investFor(t: ProfileTarget, inv: 'fresh' | 'full' | 'half'): EvoBodyInvest {
  if (inv === 'fresh') return evoProfileInvest(t, 'none');
  const m = maxInvest(t);
  if (inv === 'full') return m;
  const ev: Partial<Record<StatId, number>> = {};
  for (const [k, v] of Object.entries(m.ev ?? {})) ev[k as StatId] = Math.floor((v as number) * 0.5);
  return { ...m, ev };
}

/** 육성 특성의 몸 바꾸기: 노력치 배율(성장·대성장·단련·대지 수양) — 상한(STAT_MAX)은 evoBodyParams 가 지킨다 */
function growthInvest(inv: EvoBodyInvest, g: string | null): EvoBodyInvest {
  if (!g || !inv.ev) return inv;
  const mul: Partial<Record<StatId, number>> = g === 'evAbsorb8' ? { hp: 1.08, atk: 1.08, int: 1.08, def: 1.08, spr: 1.08, aspd: 1.08, bspd: 1.08 }
    : g === 'ev10' ? { hp: 1.1, atk: 1.1, int: 1.1, def: 1.1, spr: 1.1, aspd: 1.1, bspd: 1.1 }
    : g === 'evHpDef20' ? { hp: 1.2, def: 1.2 } : g === 'absorbHpDef30' ? { hp: 1.3, def: 1.3 } : {};
  const ev: Partial<Record<StatId, number>> = {};
  for (const [k, v] of Object.entries(inv.ev)) ev[k as StatId] = Math.floor((v as number) * (mul[k as StatId] ?? 1));
  return { ...inv, ev };
}

/** 전투마다 능력치 객체 새로 (엔진 해방이 params.playerStats 를 제자리에서 곱하는 문제 — 같은 params 를 다시 쓰면 판마다 ×1.1 누적, 보고서 ① 참고) */
const fresh = (p: Partial<CombatParams>, extra: Partial<CombatParams> = {}): Partial<CombatParams> => ({ ...p, ...(p.playerStats ? { playerStats: { ...p.playerStats } } : {}), ...extra });

function withTrait(params: Partial<CombatParams>, v: Variant): Partial<CombatParams> {
  if (!v.fx) return { ...params, trait4: { fx: [], conds: { ...ALL_ON, risk: params.riskStart ?? 50 } } }; // 빈 특성 = 측정 기록만
  const risk = v.fx.some((f) => 'cond' in f && f.cond === 'risk60') ? 60 : (params.riskStart ?? 50);
  // 진화체 몸에 이미 특성(전투 재료 trait4)이 있으면 무시 — 측정은 이 특성 하나만
  return { ...params, trait4: { fx: v.fx, conds: { ...ALL_ON, risk } } };
}

interface Result {
  n: Acc; e: Acc; b: Acc; tower: Acc; stars: Record<number, Acc>; groups: Record<string, Acc>;
  maze: { runs: number; clear: number; hpLeft: number; fights: number };
  track: Track;
}

function measure(t: ProfileTarget, inv: 'fresh' | 'full' | 'half', star: number, v: Variant): Result {
  const r: Result = { n: acc(), e: acc(), b: acc(), tower: acc(), stars: {}, groups: {}, maze: { runs: 0, clear: 0, hpLeft: 0, fights: 0 }, track: { fights: 0, ticks: 0, procs: {}, onTicks: {} } };
  const invest = growthInvest(investFor(t, inv), v.growth);
  const bosses = mazeBossesOf(t.factionId);
  const bs = BALANCE.provisional.maze.bossScale;
  const bossEnemy = (bossId: string, groundId: string, st: number) => scaleEnemy(scaleEnemy(BOSSES.find((b) => b.id === bossId)!.enemy, enemyScale(1, groundId, st, 0, 'normal')), { hp: bs, attack: bs });
  const play = (s: CombatState): CombatState => { const end = playCombatHuman(s); track(r.track, end); return end; };
  for (const ascended of [false, true]) {
    const body = evoBodyParams(t, true, ascended, star, invest);
    if (EXEC) body.abilityEffects = { ...body.abilityEffects!, execute: { line: 0.08, eliteMult: 1.5 } };
    const params = withTrait(body, v);
    for (const [cls, key, n] of [['normal', 'n', SEEDS.n], ['elite', 'e', SEEDS.e]] as const) {
      POOL.filter((e) => e.class === cls).forEach((base, ei) => {
        for (let k = 1; k <= n; k++) {
          const end = play(createCombat(90000 + ei * 211 + k * 37 + star, { enemy: enemyAtDifficulty(base, star), params: fresh(params) }));
          add(r[key], end);
          for (const g of groupsOf(base)) add((r.groups[`${key}:${g}`] ??= acc()), end);
        }
      });
    }
    bosses.forEach(({ bossId, groundId }, bi) => {
      for (let k = 1; k <= SEEDS.b; k++) add(r.b, play(createCombat(91000 + bi * 307 + k * 41 + star, { enemy: bossEnemy(bossId, groundId, star), params: fresh(params), boss: bossSetupOf(bossId) })));
    });
    // 탑: 그 ★ 구간 10층 (★ 는 1~5)
    const band = Math.min(5, star);
    for (let fl = (band - 1) * 10 + 1; fl <= band * 10; fl++) add(r.tower, play(createTowerCombat(towerFloor(fl), fresh(params), 93000 + fl * 13)));
    // 일반 모험 ★1~★5 (갓 4단계 몸만): 일반 적
    if (inv === 'fresh' && SEEDS.star > 0) {
      for (let st = 1; st <= 5; st++) {
        const p2 = withTrait(evoBodyParams(t, true, ascended, st, invest), v);
        POOL.filter((e) => e.class === 'normal').forEach((base, ei) => {
          for (let k = 1; k <= SEEDS.star; k++) add((r.stars[st] ??= acc()), play(createCombat(94000 + ei * 211 + k * 37 + st, { enemy: enemyAtDifficulty(base, st), params: fresh(p2) })));
        });
      }
    }
    // 미로 연전: 일반 6 + 강적 1 + 보스, 체력 이어짐, 휴식 2번(maze.restHeal) (수습 = 이기면 8% · 회복 = 남은 블록 1개당 2%)
    const normals = POOL.filter((e) => e.class === 'normal');
    const elites = POOL.filter((e) => e.class === 'elite');
    for (let m = 0; m < SEEDS.maze; m++) {
      let hp = 1;
      let cleared = true;
      const seq: { enemy: EnemyDef; boss?: string }[] = [];
      for (let i = 0; i < 6; i++) seq.push({ enemy: enemyAtDifficulty(normals[(m * 7 + i * 5) % normals.length]!, star) });
      seq.splice(4, 0, { enemy: enemyAtDifficulty(elites[(m * 5) % elites.length]!, star) });
      const bb = bosses[m % bosses.length]!;
      seq.push({ enemy: bossEnemy(bb.bossId, bb.groundId, star), boss: bb.bossId });
      for (let i = 0; i < seq.length; i++) {
        const x = seq[i]!;
        const end = play(createCombat(95000 + m * 101 + i * 7 + star, { enemy: x.enemy, params: fresh(params, { playerStartHpFraction: hp }), ...(x.boss ? { boss: bossSetupOf(x.boss) } : {}) }));
        r.maze.fights++;
        if (end.status !== 'won') { cleared = false; hp = 0; break; }
        hp = end.player.hp / end.player.maxHp;
        if (v.growth === 'winHeal') hp = Math.min(1, hp + 0.08);
        if (i === seq.length - 2 || i === 2) hp = Math.min(1, hp + BALANCE.provisional.maze.restHeal); // 휴식 칸 (3번째 뒤 · 보스 바로 앞)
        if (v.growth === 'endHealPerBlock') hp = Math.min(1, hp + 0.03 * end.tray.length);
      }
      r.maze.runs++;
      if (cleared) r.maze.clear++;
      r.maze.hpLeft += hp;
    }
  }
  return r;
}

const out: unknown[] = [];
const t0 = Date.now();
for (const cell of cells) {
  const targets = evoProfileTargets().filter((t) => t.formId === cell.formId);
  const variants: Variant[] = [{ id: 'base', name: '특성 없음', hidden: false, est: null, cond: null, fx: null, growth: null },
    ...cell.traits.map((x) => ({ id: x.id, name: x.name, hidden: !!x.hidden, est: x.est ?? null, cond: x.cond ?? null, fx: (x.fx ?? null) as T4Fx[] | null, growth: x.growth ?? null }))];
  for (const t of targets) {
    const invs: ['fresh' | 'full' | 'half', number][] = [['fresh', recommendedDifficulty(t.tier - 1)], ['full', PEAK_DIFFICULTY]];
    if (cell.growth) invs.push(['half', PEAK_DIFFICULTY]);
    for (const [inv, star] of invs) {
      for (const v of variants) {
        if (inv === 'half' && v.id !== 'base' && !v.growth) continue;
        if (ONLY && v.id !== 'base' && !ONLY.includes(v.id)) continue;
        const res = measure(t, inv, star, v);
        out.push({ cell: EXEC ? `${cell.id}+exec` : cell.id, cellName: EXEC ? `${cell.name} (소멸선 있는 몸)` : cell.name, formId: t.formId, factionId: t.factionId, category: t.category, inv, star, variant: v.id, name: v.name, hidden: v.hidden, est: v.est, cond: v.cond, growth: v.growth, hasPet: !!t.usesPet, res });
      }
      process.stderr.write(`${cell.id} ${t.factionId} ${inv} done ${((Date.now() - t0) / 1000).toFixed(0)}s\n`);
    }
  }
}
writeFileSync(OUT, JSON.stringify(out));
process.stderr.write(`wrote ${out.length} rows → ${OUT}\n`);
