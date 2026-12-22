// 장비 n개 세이브 크기·저장·불러오기 시간 (GDD 9-1 보관 상한 1,000 · 16-4 클라우드 한도): 새 세이브 + 장비 n개, 큰 세이브(--save=파일) + 장비 n개
// 실행: npx vite-node scripts/gear-1000.ts [-- --save=<평문 세이브.json>]
import { readFileSync } from 'node:fs';
import { CLOUD_TEXT_MAX_BYTES, utf8Bytes } from '../src/cloudSave';
import { packCloudText, unpackCloudText } from '../src/cloudPack';
import { grantGear, rollGear } from '../src/engine/gear';
import { migrateSave, newSaveData, type SaveData } from '../src/game';
import { serializeSave } from '../src/saveBackup';
import { encodeSave, parseSaveText } from '../src/saveCodec';

const file = /--save=(\S+)/.exec(process.argv.slice(2).join(' '))?.[1];
const GR = ['normal', 'normal', 'normal', 'normal', 'normal', 'normal', 'rare', 'rare', 'epic', 'legendary'] as const;
const kb = (n: number) => `${(n / 1000).toFixed(0)}KB`;
for (const n of [0, 40, 1000]) {
  const s: SaveData = file ? JSON.parse(readFileSync(file, 'utf8')) : newSaveData('hollow', 0);
  s.shared.gear.items = [];
  for (let i = 0; i < n; i++) grantGear(s.shared.gear, rollGear({ grade: GR[i % 10]!, star: 1 + (i % 9) }, Math.random), 1_760_000_000_000 + i * 1000);
  const plain = JSON.stringify(s), text = serializeSave(s);
  let t = performance.now();
  const local = encodeSave(s);
  const enc = performance.now() - t;
  t = performance.now();
  const back = migrateSave(parseSaveText(local) as never) as SaveData;
  const load = performance.now() - t;
  const packed = await packCloudText(text);
  const pct = (x: string) => `${kb(utf8Bytes(x))}(한도 ${Math.round((utf8Bytes(x) / CLOUD_TEXT_MAX_BYTES) * 100)}%)`;
  console.log(`장비 ${n}: 평문 ${kb(utf8Bytes(plain))} · 기기 저장 ${kb(utf8Bytes(local))} · 올리는 원문 ${pct(text)} · 묶은 글 ${pct(packed)} 되돌림 ${unpackCloudText(packed) === text} · 저장 ${enc.toFixed(0)}ms · 불러오기 ${load.toFixed(0)}ms · 불러온 장비 ${back?.shared.gear.items.length}`);
}
