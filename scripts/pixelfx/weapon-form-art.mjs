#!/usr/bin/env node
// 진화체 전용 칼 그림 만들기 (C.922, GDD 9-1): 종족 설정 weaponFormArt 의 그림 키마다 public/art/ 에 움직이는 PNG 를 찍고,
// 메인 칼 그림(weapon.katana.*)의 크기·그림 상자를 src/data/art/katanaArt.json 에 적는다(무기 탭 메인 칼 배율·자리 계산 — weaponView.ts).
//   node scripts/pixelfx/weapon-form-art.mjs [--only 키,키]
// 그림 키 규칙: weapon.katana.<색>-<변주> = 메인 칼(카타나 옆모습) · weapon.blade.<색>-<변주> = 칼날 부위 확대(45° 대각선 큰 판)
//   색 = dark(먹색) | white(흰색) · 변주 = 무늬(notare·gunome·midare·damascus·hi) 또는 모양(flame·seven·crescent·saw·fork·samo·barb)
import { execFileSync } from 'node:child_process';
import { cpSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const APNG = join(ROOT, 'scripts/pixelfx/apng.mjs');
const FACTIONS = ['shinigami', 'hollow'];
const PATTERN = { notare: { hamon: 'notare' }, gunome: { hamon: 'gunome' }, midare: { hamon: 'midare' }, damascus: { damascus: true }, hi: { hi: true } };
const SHAPES = ['flame', 'seven', 'crescent', 'saw', 'fork', 'samo', 'barb'];
const tmp = mkdtempSync(join(tmpdir(), 'wfa-'));

// C.990 (사용자 2026-12-29 "모든 칼의 코등이는 달라야해 … 손잡이는 색만"): 진화체마다 손잡이 끈 색 · 코등이 · 칼(날)이 다름
//   메인 칼 weapon.katana.<색>[-<변주>].<끈 색 id>.g<코등이 번호> — 끈 색 = docs/design/tsuka/tsuka-colors.json, 코등이 금속(코등이·셋파·하바키) = docs/design/tsuba/v3.json 재질
//   코등이 확대 weapon.tsuba.<번호> (정면, 반짝) · 손잡이 확대 weapon.tsuka.<끈 색 id> (대각선 판, 정지)
const TSUKA = Object.fromEntries(JSON.parse(readFileSync(join(ROOT, 'docs/design/tsuka/tsuka-colors.json'), 'utf8')).colors.map((c) => [c.id, c.ito]));
const V3 = JSON.parse(readFileSync(join(ROOT, 'docs/design/tsuba/v3.json'), 'utf8')).items;
const CAT = Object.fromEntries(JSON.parse(readFileSync(join(ROOT, 'docs/design/tsuba/catalog.json'), 'utf8')).items.map((i) => [i.no, i]));
// _tsuba.js 는 pixelfx core 를 import 하므로 vendor 복사본에서 읽는다
const { ensurePixelfx, VENDOR } = await import('./fetch.mjs');
ensurePixelfx({ quiet: true });
cpSync(join(ROOT, 'scripts/pixelfx/custom'), join(VENDOR, 'src/fx'), { recursive: true });
const { MATERIALS } = await import(pathToFileURL(join(VENDOR, 'src/fx/custom/_tsuba.js')).href);
/** 코등이 번호 → 칼 옆모습 금속 7단(금 = 사신 · 은 = 호로 · 견본 = 그 재질) */
function hiltMetal(no) {
  const e = V3[no], it = CAT[no];
  if (!e || e.drop) throw new Error(`코등이 ${no}: v3 에 없거나 폐기`);
  if (e.mat === 'silver') return MATERIALS.silver;
  if (e.mat === 'gold') return MATERIALS.gold;
  return MATERIALS[TSUBA_SPEC_MAT[`${it.form}|${it.faction}`]];
}
const TSUBA_SPEC_MAT = { 't4:water:special|shinigami': 'silver', 't4:earth:special|shinigami': 'bronze', 't4:fire:special|hollow': 'obsidian' }; // 견본 3장 재질(_tsuba-specs.js)

/** 그림 키 → [이펙트 id, 옵션, 대각선 판(--trim)] */
function recipe(key) {
  let m = /^weapon\.tsuba\.(\d+)$/.exec(key);
  if (m) {
    const no = +m[1], e = V3[no], it = CAT[no];
    if (it.effect) return [it.effect, {}, false];
    const v1 = it.set === 'v1';
    return ['custom/tsuba', { form: it.form, faction: it.faction, mat: e.mat === 'keep' ? '' : e.mat === 'gold' ? (v1 ? 'gold1' : 'gold') : 'silver', set: v1 ? 'v1' : '', rot: e.rot || false, fill: e.fill ?? -1 }, false];
  }
  m = /^weapon\.tsuka\.([a-z]+)$/.exec(key);
  if (m) { if (!TSUKA[m[1]]) throw new Error(`모르는 끈 색: ${key}`); return ['custom/tsuka-diag', { ito: TSUKA[m[1]] }, true]; }
  m = /^weapon\.(katana|blade)\.(dark|white)(?:-(\w+))?(?:\.([a-z]+)\.g(\d+))?$/.exec(key);
  if (!m) throw new Error(`그림 키 규칙 밖: ${key}`);
  const [, kind, style, v, ito, no] = m;
  const opts = { style };
  if (v && PATTERN[v]) Object.assign(opts, PATTERN[v]);
  else if (v && SHAPES.includes(v)) opts.form = v;
  else if (v) throw new Error(`모르는 변주: ${key}`);
  if (ito) { if (!TSUKA[ito]) throw new Error(`모르는 끈 색: ${key}`); opts.ito = TSUKA[ito]; opts.gold = hiltMetal(+no); }
  if (kind === 'katana') return [opts.form ? 'custom/katana-forms' : 'custom/katana', opts, false];
  return [opts.form ? 'custom/blade-forms-diag' : 'custom/katana-blade-diag', opts, true];
}

function render(key, out) {
  const [id, opts, trim] = recipe(key);
  const meta = join(tmp, `${key}.json`);
  execFileSync('node', [APNG, id, out, '--opts', JSON.stringify(opts), '--meta', meta, ...(trim ? ['--trim'] : [])], { stdio: ['ignore', 'inherit', 'inherit'] });
  return JSON.parse(readFileSync(meta, 'utf8'));
}
const file = (k) => join(ROOT, 'public/art', `${k.replace(/\./g, '-')}.png`);
const partsOnly = process.argv.includes('--parts-only'); // 테스트 모드 부품만(C.991)
const only = process.argv.includes('--only') ? process.argv[process.argv.indexOf('--only') + 1].split(',') : null; // 그림 키 일부만(시험)

// 메인 칼 상자는 기존 값을 두고(테스트 모드 칼날 목록 parts.json 이 옛 칼 키를 씀) 새로 찍은 것만 덮어씀
const katana = JSON.parse(readFileSync(join(ROOT, 'src/data/art/katanaArt.json'), 'utf8'));
const done = new Set();
for (const f of FACTIONS) {
  const cfg = JSON.parse(readFileSync(join(ROOT, `src/data/factions/${f}.json`), 'utf8'));
  for (const { katana: k, blade: b, guard: g, handle: hd } of Object.values(cfg.weaponFormArt ?? {})) {
    for (const key of [k, b, g, hd]) {
      if (!key || done.has(key) || partsOnly || (only && !only.includes(key))) continue;
      done.add(key);
      const m = render(key, file(key));
      if (key === k) katana[k] = m;
    }
  }
}
// 메인 칼 그림 축(손잡이 가운데 줄): katana = 32 칸의 16 · katana-forms = 136 칸의 68 (각 이펙트 origin y)
for (const v of Object.values(katana)) {
  v.axis = v.h === 32 ? 16 : 68;
  if (v.h === 32) delete v.cols; // 곧은 칼 = 축 위 그대로 · 휜 칼(katana-forms)만 열마다 그림 높이를 남김(부위 점·누름 칸)
}
const sorted = Object.fromEntries(Object.entries(katana).sort(([a], [b]) => a.localeCompare(b)));
// 한 그림 = 한 줄(열 목록이 길어서)
writeFileSync(join(ROOT, 'src/data/art/katanaArt.json'), `{\n${Object.entries(sorted).map(([k, v]) => ` ${JSON.stringify(k)}: ${JSON.stringify(v)}`).join(',\n')}\n}\n`);
console.log(`메인 칼 ${Object.keys(sorted).length}개 → src/data/art/katanaArt.json`);

// ── 테스트 모드 무기 형태 변경 부품 (C.991, 사용자 2026-12-29 "손잡이도 테스트에 무기 형태변경 반영하고, 그 전체 카타나 형상에선 코등이 모양 신경쓰지 말고, 색만 맞춰. 코등이 누를때만 디자인 보이면 됨")
//   칼 그림 위에 얹는 것 = 칼 옆모습에서 떼어 낸 구간(손잡이 = 끈 색 · 코등이 = 금속 색만) weapon.hilt.handle-<색> · weapon.hilt.guard-<금속>
//   확대 칸 = 손잡이 대각선 판 weapon.tsuka.<색> · 코등이 정면 weapon.tsuba.<번호>(남은 107장 전부) → src/data/weapons/parts.json guards.items · handles.items
const PARTS = join(ROOT, 'src/data/weapons/parts.json');
const parts = JSON.parse(readFileSync(PARTS, 'utf8'));
const A = parts.anchor;
const cut = (key, opts, crop) => execFileSync('node', [APNG, 'custom/katana', file(key), '--opts', JSON.stringify({ style: 'dark', ...opts }), '--crop', crop.join(',')], { stdio: ['ignore', 'inherit', 'inherit'] });
// 진화체 이름(표 보기용 목록 이름): docs/design/tsuka/assign.md 표 "| `form` | 사신 이름 — 색 | 호로 이름 — 색 |"
const formNames = {};
for (const m of readFileSync(join(ROOT, 'docs/design/tsuka/assign.md'), 'utf8').matchAll(/^\| `([^`]+)` \| (.+?) — .+? \| (.+?) — .+? \|$/gm)) formNames[m[1]] = { shinigami: m[2], hollow: m[3] };
const colors = JSON.parse(readFileSync(join(ROOT, 'docs/design/tsuka/tsuka-colors.json'), 'utf8')).colors;
const handles = [];
for (const c of colors) {
  if (!only || only.includes(`weapon.hilt.handle-${c.id}`)) cut(`weapon.hilt.handle-${c.id}`, { ito: c.ito }, [0, 0, A.handleEnd, 32]);
  if (!done.has(`weapon.tsuka.${c.id}`) && (!only || only.includes(`weapon.tsuka.${c.id}`))) render(`weapon.tsuka.${c.id}`, file(`weapon.tsuka.${c.id}`));
  handles.push({ id: `ito-${c.id}`, name: `${c.name} 끈`, art: `weapon.hilt.handle-${c.id}`, zoom: `weapon.tsuka.${c.id}` });
}
const metalName = { gold: '금', silver: '은', bronze: '청동', obsidian: '흑요' };
for (const m of Object.keys(metalName)) if (!only || only.includes(`weapon.hilt.guard-${m}`)) cut(`weapon.hilt.guard-${m}`, { gold: MATERIALS[m] }, [A.handleEnd, 0, A.guardEnd, 32]);
const users = {};
for (const f of FACTIONS) {
  const cfg = JSON.parse(readFileSync(join(ROOT, `src/data/factions/${f}.json`), 'utf8'));
  for (const [form, v] of Object.entries(cfg.weaponFormArt ?? {})) if (v.guard) users[+v.guard.split('.')[2]] = formNames[form]?.[f] ?? form;
}
const guards = [];
for (const no of Object.keys(V3).map(Number).sort((a, b) => a - b)) {
  const e = V3[no];
  if (e.drop) continue;
  const metal = e.mat === 'keep' ? TSUBA_SPEC_MAT[`${CAT[no].form}|${CAT[no].faction}`] : e.mat;
  const key = `weapon.tsuba.${no}`;
  if (!done.has(key) && (!only || only.includes(key))) render(key, file(key));
  guards.push({ id: `t${no}`, name: `${no}번 ${metalName[metal]}${users[no] ? ` · ${users[no]}` : ' · 예비'}`, art: `weapon.hilt.guard-${metal}`, zoom: key });
}
parts.guards.items = guards;
parts.handles.items = handles;
writeFileSync(PARTS, `${JSON.stringify(parts, null, 2)}\n`);
console.log(`테스트 모드 부품: 코등이 ${guards.length} · 손잡이 ${handles.length} → src/data/weapons/parts.json`);
