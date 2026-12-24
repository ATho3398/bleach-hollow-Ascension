// 패치를 얹은 값으로 짧은 점검 (C.976, GDD 17-5) — BHA_PATCH=on 으로 돌린다: 새 게임·전투·상점. 문제가 있으면 실패(배포 중단)
import { patchCount, patchSource } from '../../src/config/patch/runtime';
import { patchSmoke } from '../../src/config/patch/smoke';

if (patchSource !== 'file') throw new Error('BHA_PATCH=on 이 필요하다');
const bad = patchSmoke();
for (const b of bad) console.log(`::error::${b}`);
console.log(`패치 ${patchCount}줄을 얹고 새 게임·전투·상점 점검: ${bad.length ? `문제 ${bad.length}` : '통과'}`);
if (bad.length) process.exit(1);
