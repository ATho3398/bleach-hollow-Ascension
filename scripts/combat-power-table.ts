// 전투력 검증 표 (C.764, GDD 8-1 v6.495): 기준 몸들의 전투력 · 몰빵 비교 · 권장 전투력. `npx vite-node scripts/combat-power-table.ts`
import { newSaveData, type SaveData } from '../src/game';
import { combatPowerOfSave } from '../src/home';
import { recommendedPower } from '../src/engine/combatPower';
import { setForm, setCustomStats, testGrantTranscendent, testTranscendents } from '../src/engine/testMode';
import { FORM_TABLE } from '../src/data/evolution';
import { baseStatsOf, evCaps, refStatOf } from '../src/engine/evolution/evolution';
import { difficultyRefStat, MAX_EXPEDITION_DIFFICULTY } from '../src/engine/difficulty';
import { STAT_IDS, type Stats } from '../src/data/schema';

const rows: [string, string, number][] = [];
const add = (fac: string, name: string, s: SaveData) => rows.push([fac, name, combatPowerOfSave(s)]);
for (const fac of ['hollow', 'shinigami']) {
  const s = newSaveData(fac, 1);
  add(fac, '1단계 시작', s);
  const ev1 = evCaps(0).total;
  const b1 = baseStatsOf(s.evolution, fac);
  setCustomStats(s, Object.fromEntries(STAT_IDS.map((k) => [k, b1[k] + Math.floor(ev1 / 7)])) as Partial<Stats>);
  add(fac, `1단계 노력치 고르게(${ev1})`, s);
  for (const tier of [2, 3, 4]) {
    const f = FORM_TABLE.find((x) => x.tier === tier && (x as { faction?: string }).faction !== undefined ? true : x.tier === tier);
    const t = newSaveData(fac, 1);
    if (!f || !setForm(t, f.id, 1)) continue;
    add(fac, `${tier}단계 시작(${f.id})`, t);
    const cap = evCaps(tier - 1).total;
    const base = baseStatsOf(t.evolution, fac);
    setCustomStats(t, Object.fromEntries(STAT_IDS.map((k) => [k, base[k] + Math.floor(cap / 7)])) as Partial<Stats>);
    add(fac, `${tier}단계 노력치 고르게(${cap})`, t);
    if (tier === 4) {
      t.shared.unlocks.weapon = 1;
      t.weapon.parts = { handle: 100, guard: 100, blade: 100, engrave: 100 } as typeof t.weapon.parts;
      add(fac, '4단계 노력치+무기 100강', t);
      const sum = STAT_IDS.reduce((a, k) => a + base[k], 0) + cap;
      // 합 같은 몸 (노력치 상한까지 고르게 넣은 몸과 같은 합): 몰빵 능력치를 999 까지 먼저 채우고 남는 몫은 나머지에 고르게
      const dump = (keys: readonly string[]) => {
        const u = newSaveData(fac, 1); setForm(u, f.id, 1);
        const want: Record<string, number> = {};
        const floor = 50;
        let left = sum - floor * STAT_IDS.length;
        for (const k of STAT_IDS) want[k] = floor;
        for (const k of keys) { const v = Math.min(999 - floor, Math.floor(left / keys.length)); want[k] = floor + v; }
        left = sum - STAT_IDS.reduce((a, k) => a + want[k]!, 0);
        const rest = STAT_IDS.filter((k) => !keys.includes(k));
        for (const k of rest) want[k] = want[k]! + Math.floor(left / Math.max(1, rest.length));
        setCustomStats(u, want as Partial<Stats>);
        return u;
      };
      add(fac, '4단계 고른 몸(합 같음)', dump(STAT_IDS));
      add(fac, '4단계 체력·방어·정신 몰빵', dump(['hp', 'def', 'spr']));
      add(fac, '4단계 힘 몰빵', dump(['atk']));
      add(fac, '4단계 공속·블속 몰빵', dump(['aspd', 'bspd']));
    }
  }
}
{
  const s = newSaveData('hollow', 1);
  const f4 = FORM_TABLE.find((x) => x.tier === 4)!; setForm(s, f4.id, 1);
  const id = testTranscendents()[0]!.id;
  testGrantTranscendent(s, id, 1);
  add('-', `초월자(${id}) 바로`, s);
}
for (const [f, n, p] of rows) console.log(`${f}\t${n}\t${p}`);
console.log('--- 권장 전투력 (★ 기준 능력치)');
for (let i = 1; i <= MAX_EXPEDITION_DIFFICULTY; i++) console.log(`★${i}\tR=${difficultyRefStat(i).toFixed(1)}\t${recommendedPower(difficultyRefStat(i))}`);
console.log('tier refStat', [0, 1, 2, 3].map(refStatOf));
