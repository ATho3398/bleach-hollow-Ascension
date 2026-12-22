// 전설 고유 효과·칭호 효과 측정 (GDD 9-1·11-3): 같은 몸·같은 시드에 효과 하나만 실어 처치 시간·승률이 얼마나 달라지나.
// 실행: npx vite-node scripts/legend-measure.ts [판 수] — 대상 = 강적(속성 8종), 종족 = 효과가 노리는 종족(없으면 호로). 공통 효과 3줄은 빼고 고유 효과만
import { BALANCE } from '../src/config/balance';
import { matchup } from '../src/data/elements';
import { ENEMIES, scaleEnemy } from '../src/data/enemies';
import { raceVariant } from '../src/data/enemies/races';
import { FORM_TABLE } from '../src/data/evolution';
import { GEAR_LEGENDS } from '../src/data/gear';
import type { StatId } from '../src/data/schema';
import { TITLES } from '../src/data/titles';
import type { UniqueFx } from '../src/data/uniqueFx';
import { buildCombatParams, newBuild } from '../src/engine/absorb';
import { createCombat, type CombatParams } from '../src/engine/combat';
import { enemyElements, hasOwnBlock } from '../src/engine/combat/combat';
import { playCombatHuman } from '../src/engine/combat/bot';
import { applyEvolutionToParams, evCapsOf, newEvolution, refStatOf, syncFormMain } from '../src/engine/evolution';
import { addUniqueFx, applyGearToParams, carryOfItems } from '../src/engine/gear';


const N = Number(process.argv[2] ?? 4);
const TIER = Math.max(...FORM_TABLE.map((f) => f.tier));
const ORDERS: StatId[][] = [['atk', 'aspd', 'hp', 'def', 'spr', 'int', 'bspd'], ['int', 'bspd', 'hp', 'spr', 'def', 'atk', 'aspd']];
const FOES = ENEMIES.filter((e) => !e.testOnly && e.class === 'elite' && e.id.endsWith('heavy-seal'));
const HP = Number(process.env.HP ?? 1.6), ATK = Number(process.env.ATK ?? 1.6);

function bodies(): Partial<CombatParams>[] {
  const out: Partial<CombatParams>[] = [];
  const forms = FORM_TABLE.filter((f) => f.tier === TIER && !f.retired);
  for (const f of forms) for (const order of ORDERS) {
    const e = newEvolution(1);
    e.tierIndex = TIER - 1;
    e.formId = f.id;
    e.formHistory = [f.id];
    const cap = evCapsOf(e);
    let left = cap.total * 0.6;
    for (const s of order) { const v = Math.min(left, Math.round(cap.perStatOf[s] * 0.7)); e.ev[s] = Math.round(v); left -= v; }
    const b = newBuild();
    syncFormMain(b, f.id, 'hollow');
    const p = buildCombatParams(b, 'hollow');
    applyEvolutionToParams(p, e, 'hollow');
    p.refStat = refStatOf(TIER - 1);
    if (hasOwnBlock(createCombat(1, { enemy: FOES[0]!, params: p }).params)) out.push(p);
  }
  const step = Math.max(1, Math.floor(out.length / 8));
  return out.filter((_, i) => i % step === 0).slice(0, 8);
}
const BODIES = bodies();
function run(fx: readonly UniqueFx[], race: string): { secs: number[]; wins: number; n: number } {
  const r = { secs: [] as number[], wins: 0, n: 0 };
  BODIES.forEach((body, bi) => FOES.forEach((foe, fi) => {
    if (process.env.MATCH && matchup(body.playerElements ?? ['normal'], enemyElements(foe)) !== process.env.MATCH) return; // 유리·불리 속성인 적만 (메달리온)
    for (let k = 0; k < N; k++) {
      const params = structuredClone(body);
      const c = carryOfItems([]);
      addUniqueFx(c, fx);
      c.factionId = 'hollow';
      c.risk = 25;
      applyGearToParams(params, c, true);
      const s = playCombatHuman(createCombat(5000 + bi * 977 + fi * 131 + k * 17, { enemy: scaleEnemy(raceVariant(foe, race), { hp: HP, attack: ATK }), params }));
      r.n++;
      const won = s.status === 'won';
      if (won) r.wins++;
      r.secs.push(won ? s.tick * s.params.tickSeconds : NaN);
    }
  }));
  return r;
}
const raceIn = (fx: readonly UniqueFx[]): string => { const f = fx.find((x) => 'race' in x) as { race?: string } | undefined; return f?.race ?? 'hollow'; };
const base = new Map<string, ReturnType<typeof run>>();
const line = (name: string, fx: readonly UniqueFx[]) => {
  const race = raceIn(fx);
  if (!base.has(race)) base.set(race, run([], race));
  const b = base.get(race)!, a = run(fx, race);
  let x = 0, y = 0, n = 0;
  a.secs.forEach((t, i) => { const u = b.secs[i]!; if (Number.isFinite(t) && Number.isFinite(u)) { x += t; y += u; n++; } });
  console.log(`${name.padEnd(16)} ${race.padEnd(9)} 처치 ${(y / n).toFixed(1)}초 → ${(x / n).toFixed(1)}초 (${((x / y - 1) * 100).toFixed(1)}%)  승률 ${((b.wins / b.n) * 100).toFixed(1)}% → ${((a.wins / a.n) * 100).toFixed(1)}%`);
};
console.log(`몸 ${BODIES.length} × 강적 ${FOES.length} × ${N}판, 밸런스 ${BALANCE ? 'ok' : ''} HP×${HP} 공격×${ATK}`);
if (!process.env.VARIANTS) for (const l of GEAR_LEGENDS) line(l.name, l.unique);
if (process.env.TITLES) for (const t of TITLES.filter((x) => x.effects?.length)) line(t.id, t.effects!);
// VARIANTS='[["이름",[{"kind":"blockRepeat","pct":15}]]]' — 수치 후보 비교
for (const [name, fx] of JSON.parse(process.env.VARIANTS ?? '[]') as [string, UniqueFx[]][]) line(name, fx);
