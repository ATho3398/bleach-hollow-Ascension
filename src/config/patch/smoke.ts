// 패치 짧은 점검 (C.976, GDD 17-5): 패치를 얹은 값으로 '새 게임 → 전투 → 상점 열기'가 되는지만 본다. 난이도·재미는 안 본다.
// CI(scripts/patch/smoke.ts)와 툴의 반영 전 점검(tools/patch/check.html)이 같은 함수를 쓴다. 문제 = 쉬운 한국어 한 줄씩, 없으면 빈 배열.
import { FACTIONS } from '../../data/factions';
import { FORM_TABLE } from '../../data/evolution';
import { ENEMIES } from '../../data/enemies';
import { WANDERER_ITEMS } from '../../data/shop';
import { createCombat, playCombatHuman } from '../../engine/combat';
import { evoParamsOf } from '../../engine/evolution';
import { listPrices, sellPriceOf } from '../../engine/sellPrice';
import { rollWandererStock, wandererPrice } from '../../engine/wanderer';
import { newSaveData } from '../../game';
import { goldRows } from '../../shop';
import { patchSkipped } from './runtime';

const good = (n: unknown): boolean => typeof n === 'number' && Number.isFinite(n);

export function patchSmoke(): string[] {
  const bad: string[] = [];
  const run = (what: string, f: () => void): void => {
    try {
      f();
    } catch (e) {
      bad.push(`${what}에서 멈춥니다 (${e instanceof Error ? e.message : String(e)})`);
    }
  };
  if (patchSkipped.length) bad.push(`쓸 수 없는 줄(없어진 칸·틀린 효과)이 ${patchSkipped.length}개 있습니다`);
  for (const f of FACTIONS) {
    run(`${f.name} 새 게임 만들기`, () => {
      const save = newSaveData(f.id, 0);
      if (JSON.stringify(save).includes('null,null,null,null,null,null,null,null')) throw new Error('빈 값');
      const rows = goldRows(save, f, 0);
      if (!rows.length) bad.push(`${f.name} 상점이 비었습니다`);
      for (const r of rows) if (r.price !== null && (!good(r.price) || r.price < 0)) bad.push(`상점 ${r.name} 값이 이상합니다`);
    });
    for (const form of [null, ...FORM_TABLE.filter((x) => x.tier === 4).slice(0, 6)]) {
      const who = form ? '4단계 진화체 전투' : '첫 전투';
      run(`${f.name} ${who}`, () => {
        const evo = evoParamsOf(form, f.id);
        const enemy = ENEMIES.find((e) => e.class !== 'elite') ?? ENEMIES[0]!;
        const s = playCombatHuman(createCombat(7, { enemy, params: evo ? { evo } : {} }));
        if (!good(s.player.hp) || !good(s.enemy.hp)) bad.push(`${f.name} ${who}에서 체력이 숫자가 아닙니다`);
      });
    }
  }
  run('우라하라 상점 열기', () => {
    let n = 0;
    for (const tier of [1, 3, 5]) for (const it of rollWandererStock(tier, () => ((n = (n * 9301 + 49297) % 233280) / 233280))) if (!good(it.price) || it.price < 0) bad.push('우라하라 물건 값이 이상합니다');
    for (const w of WANDERER_ITEMS) if (!good(wandererPrice(w.id))) bad.push('우라하라 물건 값이 이상합니다');
  });
  run('파는 값 계산', () => {
    for (const w of WANDERER_ITEMS) if (listPrices(w.id).length && !good(sellPriceOf(w.id))) bad.push('파는 값이 이상합니다');
  });
  return [...new Set(bad)];
}
