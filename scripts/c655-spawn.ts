// C.655 봇 보조: 환산 몸의 블록 간격(평소 값) — 공속 노력치 0·절반·상한, 몫별
import { BALANCE } from '../src/config/balance';
import { evoFormEntry } from '../src/data/evolution/uniques';
import { createCombat, spawnSecondsNow, attackSecondsNow } from '../src/engine/combat';
import { enemyAtDifficulty } from '../src/engine/difficulty';
import { ENEMIES } from '../src/data/enemies';
import { evoProfileTargets, evoProfileInvest } from './lib/evoProfile';
import { evoBodyParams } from './lib/evoUniqueBalance';
import { maxInvest } from './lib/peakDifficulty';
const SC = BALANCE.provisional.statConvert as { blockSpeedShare: number };
const e0 = ENEMIES.find((e) => e.class === 'normal' && !e.testOnly)!;
for (const t of evoProfileTargets().filter((t) => evoFormEntry(t.formId, t.factionId)?.ability?.statConvert)) {
  for (const star of [4, 5]) for (const inv of ['none', 'maxNoAspd', 'max'] as const) for (const sh of [0, 0.5, 1]) {
    SC.blockSpeedShare = sh;
    const m = maxInvest(t);
    const iv = inv === 'none' ? evoProfileInvest(t, 'none') : inv === 'max' ? m : { ...m, ev: { ...m.ev, aspd: 0 } };
    const s = createCombat(1, { enemy: enemyAtDifficulty(e0, star), params: { ...evoBodyParams(t, true, false, star, iv) } });
    console.log(`${t.formId}·${t.factionId} ★${star} ${inv} 몫 ${sh}: 효과 공속 ${attackSecondsNow(s).toFixed(2)}초 · 블록 ${spawnSecondsNow(s).toFixed(2)}초`);
  }
}
