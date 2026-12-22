// 뽑기 상점 탈착 특성 봇 측정 (GDD 5-6): 특성 하나만 끼운 몸 ↔ 특성 없는 몸, 같은 시드 짝 비교.
// 몸 = 4단계 기준 몸(evoBodyParams, 권장 ★·노력치 있음) 종류(물리·혼합·특수) × 종족 고르게 · 해방 가능 몸.
// ① 처치 시간 = 일반·강적·보스 섞음, 보통 세기(이긴 판 평균 초의 비) ② 승률 = 강적·보스를 특성 없는 몸이 약 50% 이기는 공격 배율로 맞춘 뒤(몸마다) 잰 승률 차.
// 종합 = 처치 시간 줄어든 % + 승률 오른 %p (공격형·방어형을 한 줄에 놓고 보려는 자 — 티어끼리 비교용).
// 실행(4개로 나눠 동시에): for i in 0 1 2 3; do npx vite-node scripts/detach-sim.ts -- --shard=$i/4 --out=/tmp/d$i.json & done; wait; npx vite-node scripts/detach-sim.ts -- --merge=/tmp/d0.json,/tmp/d1.json,...
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { BOSSES } from '../src/data/bosses';
import { ENEMIES, scaleEnemy } from '../src/data/enemies';
import type { EnemyDef } from '../src/data/schema';
import { createCombat, elapsedSeconds, playCombatHuman, type CombatParams } from '../src/engine/combat';
import { enemyAtDifficulty, PEAK_DIFFICULTY, recommendedDifficulty } from '../src/engine/difficulty';
import { applyDetachedTraits } from '../src/engine/evolution/evolution';
import { bossSetupOf, enemyScale } from '../src/engine/expedition';
import { detachAt, DETACH_TRAITS, detachEffectText, type DetachNums } from '../src/engine/traitShop';
import { evoProfileInvest, evoProfileTargets, type ProfileTarget } from './lib/evoProfile';
import { evoBodyParams } from './lib/evoUniqueBalance';
import { mazeBossesOf, maxInvest } from './lib/peakDifficulty';

const arg = (k: string): string | undefined => process.argv.find((a) => a.startsWith(`--${k}=`))?.slice(k.length + 3);
interface Cell { secs: number; won: number; games: number; hardWon: number; hardGames: number; procs: number }
const traitOfKey = (key: string) => DETACH_TRAITS.find((t) => t.id === key.split('=')[0])!;
type Out = Record<string, Record<string, Cell>>; // 몸 → 특성('base') → 값

if (arg('merge')) {
  const all: Out = Object.assign({}, ...arg('merge')!.split(',').map((f) => JSON.parse(readFileSync(f, 'utf8')) as Out));
  const bodies = Object.keys(all);
  const keys = Object.keys(all[bodies[0]!]!).filter((k) => k !== 'base');
  const rows = keys.map((key) => {
    const t = traitOfKey(key);
    // 처치 시간 = 몸마다 비의 기하 평균, 승률 = 몸마다 차의 평균
    let lg = 0, dw = 0, pr = 0, n = 0, bw = 0;
    const per: number[] = [];
    for (const b of bodies) {
      const x = all[b]![key]!; const o = all[b]!.base!;
      const r = Math.log((x.secs / x.won) / (o.secs / o.won));
      const w = x.hardWon / x.hardGames - o.hardWon / o.hardGames;
      lg += r; dw += w; bw += o.hardWon / o.hardGames; pr += x.procs / (x.games + x.hardGames); n += x.hardGames;
      per.push((1 - Math.exp(r)) * 100 + w * 100);
    }
    const k = bodies.length;
    const time = (Math.exp(lg / k) - 1) * 100;
    const mean = per.reduce((a, v) => a + v, 0) / k;
    const se = Math.sqrt(per.reduce((a, v) => a + (v - mean) ** 2, 0) / Math.max(1, k - 1) / k);
    return { t, text: key.includes('=') ? key.split('=')[1]! : detachEffectText(detachAt(t, Number(arg('plus') ?? 0))), time, win: (dw / k) * 100, score: -time + (dw / k) * 100, se, procs: pr / k, n, base: (bw / k) * 100 };
  });
  console.log(`몸 ${bodies.length}개 · 특성당 승률 판 ${rows[0]!.n} · 특성 없는 몸 승률 ${rows[0]!.base.toFixed(1)}%`);
  console.log('| 티어 | 특성 | 효과 | 처치 시간 | 승률 | 종합(±표준오차) | 전투당 발동 |\n|---|---|---|---|---|---|---|');
  for (const r of rows) console.log(`| ${r.t.tier} | ${r.t.name} | ${r.text} | ${r.time >= 0 ? '+' : '−'}${Math.abs(r.time).toFixed(1)}% | ${r.win >= 0 ? '+' : '−'}${Math.abs(r.win).toFixed(1)}%p | ${r.score.toFixed(1)} ±${r.se.toFixed(1)} | ${r.procs ? r.procs.toFixed(2) : '-'} |`);
  for (const tier of [1, 2, 3, 4]) { const x = rows.filter((r) => r.t.tier === tier); if (x.length) console.log(`${tier}티어 평균 종합 ${(x.reduce((a, r) => a + r.score, 0) / x.length).toFixed(1)} (${Math.min(...x.map((r) => r.score)).toFixed(1)}~${Math.max(...x.map((r) => r.score)).toFixed(1)})`); }
  process.exit(0);
}

const SEEDS = Number(arg('seeds') ?? 3);
const [si, sn] = (arg('shard') ?? '0/1').split('/').map(Number) as [number, number];
const ONLY = arg('traits')?.split(',');
// 수치 후보 훑기: --try='vital={"critDmg":0.5};endless={"flow":{"every":3}}' (balance.ts 를 고치지 않고 값만 바꿔 잼)
const TRY = arg('try')?.split(';').filter(Boolean);
/** 치명을 키운 몸 가정: 평타·블록 치명 확률에 더함 (급소·집중은 몸의 치명에 따라 크게 달라진다) */
const CRIT = Number(arg('crit') ?? 0);
/** 강화 단계 (0~5) */
const PLUS = Number(arg('plus') ?? 0);
const POOL = ENEMIES.filter((e) => !e.testOnly);
const elites = POOL.filter((e) => e.class === 'elite');
const normals = POOL.filter((e) => e.class === 'normal');

/** 종류 × 종족마다 4몸씩 (해방 가능한 몸, 목록에서 고르게) */
function pickBodies(): ProfileTarget[] {
  const out: ProfileTarget[] = [];
  const all = evoProfileTargets().filter((t) => t.tier === 4 && !t.exempt);
  for (const f of [...new Set(all.map((t) => t.factionId))]) for (const c of ['physical', 'mixed', 'special']) {
    const l = all.filter((t) => t.factionId === f && t.category === c);
    for (const at of [0.1, 0.35, 0.6, 0.85]) if (l.length) out.push(l[Math.min(l.length - 1, Math.floor(l.length * at))]!);
  }
  return [...new Set(out)];
}

const fresh = (p: Partial<CombatParams>): Partial<CombatParams> => ({ ...p, playerStats: { ...p.playerStats! } });
const withTrait = (p: Partial<CombatParams>, id: string | null): Partial<CombatParams> => {
  const q = fresh(p);
  if (CRIT) { q.critChance = (q.critChance ?? 0) + CRIT; q.blockCritChance = (q.blockCritChance ?? 0) + CRIT; }
  if (id) {
    const [tid, nums] = id.split('=') as [string, string?];
    const def = DETACH_TRAITS.find((t) => t.id === tid) as unknown as Record<string, unknown>;
    const old = { ...def };
    if (nums) Object.assign(def, JSON.parse(nums) as Partial<DetachNums>);
    applyDetachedTraits(q, [tid], { [tid]: PLUS });
    Object.assign(def, old);
  }
  return q;
};

const out: Out = {};
const t0 = Date.now();
// 투자 = 갓 4단계(무투자, 권장 ★) / 다 키운 몸(최대 투자, 다 키운 몸 ★) 번갈아 (GDD 6-8 — trait-sim 과 같은 기준)
pickBodies().forEach((t, bi) => {
  if (bi % sn !== si) return;
  const grown = bi % 2 === 1;
  const star = grown ? PEAK_DIFFICULTY : recommendedDifficulty(t.tier - 1);
  const body = evoBodyParams(t, true, true, star, grown ? maxInvest(t) : evoProfileInvest(t, 'none'));
  const bosses = mazeBossesOf(t.factionId).map((b) => ({ id: b.bossId, enemy: scaleEnemy(BOSSES.find((x) => x.id === b.bossId)!.enemy, enemyScale(1, b.groundId, star, 0, 'normal')) }));
  const foes: { enemy: EnemyDef; boss?: string }[] = [...elites.map((e) => ({ enemy: enemyAtDifficulty(e, star) })), ...bosses.map((b) => ({ enemy: b.enemy, boss: b.id }))];
  const easy: typeof foes = [...foes, ...normals.map((e) => ({ enemy: enemyAtDifficulty(e, star) }))];
  const fight = (p: Partial<CombatParams>, x: (typeof foes)[number], seed: number, mult = 1) =>
    playCombatHuman(createCombat(seed, { enemy: mult === 1 ? x.enemy : scaleEnemy(x.enemy, { hp: 1, attack: mult }), params: { ...fresh(p), ...(p.detach ? { detach: p.detach } : {}) }, ...(x.boss ? { boss: bossSetupOf(x.boss) } : {}) }));
  // 특성 없는 몸이 약 50% 이기는 공격 배율 (강적·보스마다 따로 — 한쪽이 늘 이기거나 늘 지면 차이가 안 보인다)
  const base = withTrait(body, null);
  const cacheFile = arg('cache') ? `${arg('cache')}-${bi}-${CRIT}.json` : null; // 같은 몸의 보정값 다시 쓰기 (전투 규칙을 고쳤으면 지울 것)
  const mults = cacheFile && existsSync(cacheFile) ? (JSON.parse(readFileSync(cacheFile, 'utf8')) as number[]) : foes.map((x, i) => {
    let lo = 0.2, hi = 80;
    for (let k = 0; k < 8; k++) {
      const m = Math.sqrt(lo * hi);
      let w = 0;
      for (let j = 0; j < 20; j++) if (fight(base, x, 70000 + i * 97 + j * 13, m).status === 'won') w++;
      if (w >= 10) lo = m; else hi = m;
    }
    return Math.sqrt(lo * hi);
  });
  if (cacheFile) writeFileSync(cacheFile, JSON.stringify(mults));
  const rec: Record<string, Cell> = {};
  for (const id of ['base', ...(TRY ?? DETACH_TRAITS.map((x) => x.id))]) {
    if (!TRY && ONLY && id !== 'base' && !ONLY.includes(id)) continue;
    const p = withTrait(body, id === 'base' ? null : id);
    const c: Cell = { secs: 0, won: 0, games: 0, hardWon: 0, hardGames: 0, procs: 0 };
    const pr = (s: ReturnType<typeof fight>) => { if (s.detach) c.procs += s.detach.procs.flow + s.detach.procs.first + s.detach.procs.brink; };
    easy.forEach((x, i) => { for (let k = 0; k < SEEDS; k++) { const s = fight(p, x, 80000 + i * 211 + k * 37); c.games++; pr(s); if (s.status === 'won') { c.won++; c.secs += elapsedSeconds(s); } } });
    foes.forEach((x, i) => { for (let k = 0; k < SEEDS * 4; k++) { const s = fight(p, x, 90000 + i * 211 + k * 37, mults[i]!); c.hardGames++; pr(s); if (s.status === 'won') c.hardWon++; } });
    rec[id] = c;
  }
  out[`${t.formId}/${t.factionId}`] = rec;
  const secsOf = (cls: (x: (typeof foes)[number]) => boolean): string => { const l = easy.filter(cls).map((x, i) => fight(base, x, 60000 + i * 31)); return `${(l.reduce((a, e) => a + elapsedSeconds(e), 0) / l.length).toFixed(1)}초/블록 ${(l.reduce((a, e) => a + e.skillsUsed.length, 0) / l.length).toFixed(1)}개`; };
  process.stderr.write(`일반 ${secsOf((x) => x.enemy.class === 'normal')} · 강적 ${secsOf((x) => x.enemy.class === 'elite' && !x.boss)} · 보스 ${secsOf((x) => !!x.boss)} | ${t.formId}/${t.factionId} ${grown ? '다 키움' : '갓 4단계'} ${t.category} ${((Date.now() - t0) / 1000).toFixed(0)}s · ${rec.base!.games}+${rec.base!.hardGames}판 · 기준 승률 ${rec.base!.hardWon}/${rec.base!.hardGames}\n`);
});
writeFileSync(arg('out') ?? 'detach-sim.json', JSON.stringify(out));
