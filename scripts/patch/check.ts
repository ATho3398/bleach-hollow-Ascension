// 패치 파일 검사 (C.976, GDD 17-5) — `npm run patch:check` 앞쪽. 기본값 그대로 켜서 patch.json 의 모양·경로·범위를 본다. 막을 것이 하나라도 있으면 실패(배포 중단).
import { readFileSync } from 'node:fs';
import { applyTo, parsePatch, PATCH_PATH, sameValue, type PatchDoc } from '../../src/config/patch/core';
import { PATCH_TREES } from '../../src/config/patch/runtime';
import { FACTIONS } from '../../src/data/factions';
import { LAYOUT_PATH, layoutErrors, parseLayout } from '../../src/ui/bha/layoutFile';
import { collectLeaves, loadAllTrees } from '../../src/tools/values/leaves';
import { checkDoc, setReserved } from '../../src/tools/values/rules';
import { isTextPath } from '../../src/config/patch/uiTextCore';
import { scanRepo } from './uiText/scan';

let doc: PatchDoc;
try {
  doc = parsePatch(readFileSync(PATCH_PATH, 'utf8'));
} catch (e) {
  console.log(`::error file=${PATCH_PATH}::패치 파일을 읽을 수 없습니다 — ${e instanceof Error ? e.message : String(e)}`);
  process.exit(1);
}
await loadAllTrees();
const leaves = collectLeaves();
// 화면 글 (C.979): 고친 글이 있을 때만 코드를 훑는다
if (Object.keys(doc.values).some(isTextPath)) {
  const s = scanRepo();
  setReserved(s.reserved);
  for (const u of s.units) leaves.push({ path: u.path, tree: `text/${u.file}`, segs: u.nth > 1 ? [u.base, String(u.nth)] : [u.base], key: 'text', base: u.base });
}
const byPath = new Map(leaves.map((l) => [l.path, l]));
const moved = Object.entries(doc.values).filter(([p, e]) => byPath.has(p) && !sameValue(byPath.get(p)!.base, e.base));
for (const [id, tree] of PATCH_TREES) applyTo(id, tree, doc.values);
const issues = checkDoc(doc, { leaves, byPath });
for (const i of issues) console.log(`::${i.level === 'block' ? 'error' : 'warning'} file=${PATCH_PATH}::${i.path ? `${i.path} — ` : ''}${i.text}`);
for (const [p, e] of moved) console.log(`::warning file=${PATCH_PATH}::${p} — 코드 기본값이 ${JSON.stringify(e.base)} → ${JSON.stringify(byPath.get(p)!.base)} 로 바뀜(툴 값 ${JSON.stringify(e.v)} 가 쓰인다)`);
// UI 배치 파일 (C.978): 모양이 틀리거나 없는 장면·물건을 가리키면 막는다
let spotBad: string[];
try {
  spotBad = layoutErrors(parseLayout(readFileSync(LAYOUT_PATH, 'utf8')), FACTIONS);
} catch (e) {
  spotBad = [`배치 파일을 읽을 수 없습니다 — ${e instanceof Error ? e.message : String(e)}`];
}
for (const t of spotBad) console.log(`::error file=${LAYOUT_PATH}::${t}`);
const blocks = issues.filter((i) => i.level === 'block').length + spotBad.length;
console.log(`패치 ${Object.keys(doc.values).length}줄 · 막음 ${blocks} · 경고 ${issues.filter((i) => i.level !== 'block').length + moved.length}`);
if (blocks) process.exit(1);
