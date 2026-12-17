// 이펙트 배치 도구 '펫' 탭 확정 값 → 게임 (C.485 → C.877 몸 형태별): node scripts/pixelfx/tool/apply-pets.mjs <fixed.json>
// fixed.json = 아티팩트 db `fx/pets-fixed` 문서의 json 필드(문자열 또는 풀어 쓴 것) — { stamp: "p3", places: { "<그림 키>": { scale, flip, forms: { "<형태>": { dx, dy } } } } }.
// `src/data/pets/place.json` 의 그 그림 키 값에 크기·반전·형태 자리(forms, 통째로)만 바꿔 넣는다 — 공통 dx·dy·air·facing·다른 칸은 그대로 이어 쓴다.
// p1·p2(형태 칸 없던 옛 값)는 크기·반전만.
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
const ROOT = join(dirname(fileURLToPath(import.meta.url)), '../../..');
let j = JSON.parse(readFileSync(process.argv[2], 'utf8'));
if (typeof j.json === 'string') j = JSON.parse(j.json);
if (typeof j === 'string') j = JSON.parse(j);
if (!['p1', 'p2', 'p3'].includes(j.stamp) || typeof j.places !== 'object') throw new Error('펫 자리 값이 아니다 (stamp p1·p2·p3 · places)');
const BASE = 1.7; // 게임 기본 배율 (src/data/pets PET_ART_SCALE)
const file = join(ROOT, 'src/data/pets/place.json');
const cur = JSON.parse(readFileSync(file, 'utf8'));
const forms = Object.keys(cur.bodyForms?.labels ?? {});
for (const [k, v] of Object.entries(j.places)) {
  const pl = cur.places[k] ?? { dx: 0, dy: 0 };
  const scale = Number.isFinite(v.scale) ? Math.round(v.scale * 100) / 100 : BASE;
  if (scale !== BASE) pl.scale = scale; else delete pl.scale;
  if (v.flip === true) pl.flip = true; else delete pl.flip;
  if (j.stamp === 'p3') {
    const f = {};
    for (const [id, q] of Object.entries(v.forms ?? {})) {
      if (!forms.includes(id)) throw new Error(`${k}: 모르는 몸 형태 ${id}`);
      const dx = Math.round(q.dx), dy = Math.round(q.dy);
      if (!Number.isFinite(dx) || !Number.isFinite(dy)) throw new Error(`${k}.${id}: dx·dy 숫자`);
      f[id] = { dx, dy };
    }
    if (Object.keys(f).length) pl.forms = f; else delete pl.forms;
  }
  cur.places[k] = pl;
}
writeFileSync(file, JSON.stringify(cur, null, 2) + '\n');
console.log(`place.json — ${Object.keys(j.places).length}개`, Object.fromEntries(Object.entries(cur.places).map(([k, v]) => [k, v.forms ?? '자동'])));
