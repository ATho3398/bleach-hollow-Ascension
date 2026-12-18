#!/usr/bin/env node
// 진화체 전용 칼 그림 만들기 (C.922, GDD 9-1): 종족 설정 weaponFormArt 의 그림 키마다 public/art/ 에 움직이는 PNG 를 찍고,
// 메인 칼 그림(weapon.katana.*)의 크기·그림 상자를 src/data/art/katanaArt.json 에 적는다(무기 탭 메인 칼 배율·자리 계산 — weaponView.ts).
//   node scripts/pixelfx/weapon-form-art.mjs
// 그림 키 규칙: weapon.katana.<색>-<변주> = 메인 칼(카타나 옆모습) · weapon.blade.<색>-<변주> = 칼날 부위 확대(45° 대각선 큰 판)
//   색 = dark(먹색) | white(흰색) · 변주 = 무늬(notare·gunome·midare·damascus·hi) 또는 모양(flame·seven·crescent·saw·fork·samo·barb)
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const APNG = join(ROOT, 'scripts/pixelfx/apng.mjs');
const FACTIONS = ['shinigami', 'hollow'];
const PATTERN = { notare: { hamon: 'notare' }, gunome: { hamon: 'gunome' }, midare: { hamon: 'midare' }, damascus: { damascus: true }, hi: { hi: true } };
const SHAPES = ['flame', 'seven', 'crescent', 'saw', 'fork', 'samo', 'barb'];
const tmp = mkdtempSync(join(tmpdir(), 'wfa-'));

/** 그림 키 → [이펙트 id, 옵션, 대각선 판(--trim)] */
function recipe(key) {
  const m = /^weapon\.(katana|blade)\.(dark|white)(?:-(\w+))?$/.exec(key);
  if (!m) throw new Error(`그림 키 규칙 밖: ${key}`);
  const [, kind, style, v] = m;
  const opts = { style };
  if (v && PATTERN[v]) Object.assign(opts, PATTERN[v]);
  else if (v && SHAPES.includes(v)) opts.form = v;
  else if (v) throw new Error(`모르는 변주: ${key}`);
  if (kind === 'katana') return [opts.form ? 'custom/katana-forms' : 'custom/katana', opts, false];
  return [opts.form ? 'custom/blade-forms-diag' : 'custom/katana-blade-diag', opts, true];
}

function render(key, out) {
  const [id, opts, trim] = recipe(key);
  const meta = join(tmp, `${key}.json`);
  execFileSync('node', [APNG, id, out, '--opts', JSON.stringify(opts), '--meta', meta, ...(trim ? ['--trim'] : [])], { stdio: ['ignore', 'inherit', 'inherit'] });
  return JSON.parse(readFileSync(meta, 'utf8'));
}

const katana = {};
for (const f of FACTIONS) {
  const cfg = JSON.parse(readFileSync(join(ROOT, `src/data/factions/${f}.json`), 'utf8'));
  // 기본 메인 칼(C.766 그림 파일은 그대로) — 상자만 잼
  if (cfg.weaponArt) katana[cfg.weaponArt] = render(cfg.weaponArt, join(tmp, 'base.png'));
  for (const { katana: k, blade: b } of Object.values(cfg.weaponFormArt ?? {})) {
    katana[k] = render(k, join(ROOT, 'public/art', `${k.replace(/\./g, '-')}.png`));
    render(b, join(ROOT, 'public/art', `${b.replace(/\./g, '-')}.png`));
  }
}
// 메인 칼 그림 축(손잡이 가운데 줄): katana = 32 칸의 16 · katana-forms = 104 칸의 40 (각 이펙트 origin y)
for (const v of Object.values(katana)) {
  v.axis = v.h === 32 ? 16 : 40;
  if (v.h === 32) delete v.cols; // 곧은 칼 = 축 위 그대로 · 휜 칼(katana-forms)만 열마다 그림 높이를 남김(부위 점·누름 칸)
}
const sorted = Object.fromEntries(Object.entries(katana).sort(([a], [b]) => a.localeCompare(b)));
// 한 그림 = 한 줄(열 목록이 길어서)
writeFileSync(join(ROOT, 'src/data/art/katanaArt.json'), `{\n${Object.entries(sorted).map(([k, v]) => ` ${JSON.stringify(k)}: ${JSON.stringify(v)}`).join(',\n')}\n}\n`);
console.log(`메인 칼 ${Object.keys(sorted).length}개 → src/data/art/katanaArt.json`);
