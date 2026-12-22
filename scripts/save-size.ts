// 세이브 크기 측정 (GDD 16-4): 스토리 봇이 모험을 N판 한 실제 세이브에서 무엇이 자라는지, 클라우드에 올리는 원문이 한도(CLOUD_TEXT_MAX_BYTES)의 얼마인지 잰다.
// 실행: npx vite-node scripts/save-size.ts [-- --runs=200,400] [--dump=폴더]
import { writeFileSync } from 'node:fs';
import { BALANCE } from '../src/config/balance';
import { CLOUD_TEXT_MAX_BYTES, utf8Bytes } from '../src/cloudSave';
import { createExpedition, playExpedition } from '../src/engine/expedition';
import { newSaveData, nextRunId, recordExpedition } from '../src/game';
import { STAGES } from '../src/data/adventure';
import { serializeSave } from '../src/saveBackup';
import { encodeSave } from '../src/saveCodec';

const args = process.argv.slice(2).join(' ');
const at = (/--runs=([\d,]+)/.exec(args)?.[1] ?? '200,400').split(',').map(Number);
const dump = /--dump=(\S+)/.exec(args)?.[1];
const kb = (n: number) => `${(n / 1000).toFixed(0)}KB`;
const s = newSaveData('hollow', 0);
let stage = 0;
for (let i = 1; i <= Math.max(...at); i++) {
  s.nest.hunger = 0;
  s.nest.condition = 100;
  const exp = createExpedition({ factionId: 'hollow', seed: 1000 + i, runId: nextRunId(s), hunger: 0, condition: 100, deck: [], build: s.build, evolution: s.evolution, stage: { id: STAGES[stage]!.id, diff: 'normal' }, branch: { auto: true } });
  playExpedition(exp, { returnAfterLap: 1, absorb: 'absorb', minContinueHp: BALANCE.provisional.autoRun.returnHpBelow });
  recordExpedition(s, exp, 1_700_000_000_000 + i * 600_000);
  if (exp.endReason === 'map-clear') stage = Math.min(stage + 1, STAGES.length - 1);
  if (!at.includes(i)) continue;
  const plain = JSON.stringify(s);
  const t0 = performance.now();
  const text = serializeSave(s);
  const ms = performance.now() - t0;
  console.log(`\n${i}판: 평문 ${kb(utf8Bytes(plain))} → 올리는 원문 ${kb(utf8Bytes(text))} (한도의 ${Math.round((utf8Bytes(text) / CLOUD_TEXT_MAX_BYTES) * 100)}%, ${ms.toFixed(0)}ms) · 저장 원문 글자 ${encodeSave(s).length}`);
  const parts = Object.entries(s.runLog).map(([k, v]) => ({ k: `runLog.${k}`, n: Array.isArray(v) ? v.length : 0, b: utf8Bytes(JSON.stringify(v) ?? '') }))
    .concat(Object.entries(s).filter(([k]) => k !== 'runLog').map(([k, v]) => ({ k, n: 0, b: utf8Bytes(JSON.stringify(v) ?? '') }))).sort((a, b) => b.b - a.b).slice(0, 8);
  for (const p of parts) console.log(`  ${p.k} ${p.n ? `${p.n}개 ` : ''}${kb(p.b)}`);
  if (dump) writeFileSync(`${dump}/save-${i}.json`, plain);
}
