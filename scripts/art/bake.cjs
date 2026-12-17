// 그림 굽기 (C.887, GDD 17절): 화면 스레드에서 그때그때 하던 그림 일을 빌드 전에 해 두고 결과를 커밋한다. 새 의존성 없이 이미 있는 Playwright(Chromium 캔버스)로 굽는다.
// ① 카드용 작은 그림 (GDD 17절 '카드용 작은 그림'): 카드·목록에서 원본보다 훨씬 작게 보이는 큰 그림(기기 스킨 앞면 3000×2508 등 — 카드에선 0.01MP)을
// 긴 쪽 THUMB_MAX 칸으로 줄여 public/art-thumb/ 에 PNG 로 굽고, 원본 지문(sha1)·크기를 src/data/art/thumbs.json 에 적는다. 결과 PNG 는 레포에 커밋한다.
// 줄이기 = 가장 가까운 화소(nearest) — 카드 그림은 image-rendering: pixelated 로 보여 브라우저도 가장 가까운 화소로 줄이므로 겉모양이 같다.
// ② 조각 모델 조각표 (GDD 12-4 조각 모델): 조각 원본(mosaicSourceFiles 규칙 = 캐릭터·적 한 장 그림)마다 조각 칸(64칸 격자를 tile 단위로)이 '40% 이상 그림'인지 —
//    옛 = Unknown;03398 이 처음 보일 때 화면 스레드에서 조각마다 캔버스에 잘라 getImageData(6배 느림 140ms). 셈은 glitchMosaic.ts 의 옛 check 와 같다.
//    결과 = src/data/art/mosaicSolid.json (원본 지문 포함 — 원본이 바뀌면 시험 실패, 표에 없는 원본은 화면에서 옛 방식)
//   node scripts/art/bake.cjs          굽기(원본이 바뀐 것·새 것만, --all = 전부 다시)
//   node scripts/art/bake.cjs --check  검사만(원본이 바뀌었거나 빠진 것이 있으면 실패) — tests/c887-art-thumbs.test.ts 도 같은 검사
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');

const ROOT = path.resolve(__dirname, '../..');
const ART = path.join(ROOT, 'public/art');
const OUT = path.join(ROOT, 'public/art-thumb');
const MANIFEST = path.join(ROOT, 'src/data/art/thumbs.json');
const SOLID = path.join(ROOT, 'src/data/art/mosaicSolid.json');
const TRANSCENDENTS = path.join(ROOT, 'src/data/transcendents/transcendents.json');
/** 썸네일 긴 쪽 칸 수 — 카드 그림 칸(약 70 CSS px) × 화소 3배 폰 = 210 기기 화소보다 넉넉히 */
const THUMB_MAX = 384;
/** 굽는 그림: 카드·목록에 쓰는 큰 그림 (지금 = 기기 스킨 앞면 — 가방·상점 스킨 '기기' 카드) */
const TARGET = /^device-[^/]+-front\.(png|webp)$/;

const sha1 = (p) => crypto.createHash('sha1').update(fs.readFileSync(p)).digest('hex');
const targets = () => fs.readdirSync(ART).filter((f) => TARGET.test(f)).sort();
const thumbName = (f) => f.replace(/\.(png|webp)$/, '.png');
const readManifest = () => { try { return JSON.parse(fs.readFileSync(MANIFEST, 'utf8')); } catch { return {}; } };

/** 낡은 것: 원본이 없어졌거나·지문이 다르거나·썸네일 파일이 없거나·목록에 없는 대상 */
function stale(man = readManifest()) {
  const bad = [];
  const want = new Set(targets());
  for (const f of want) {
    const m = man[f];
    if (!m) bad.push(`${f}: 목록에 없음`);
    else if (m.sha1 !== sha1(path.join(ART, f))) bad.push(`${f}: 원본이 바뀜`);
    else if (!fs.existsSync(path.join(ROOT, 'public', m.thumb))) bad.push(`${f}: 썸네일 파일 없음`);
  }
  for (const f of Object.keys(man)) if (!want.has(f)) bad.push(`${f}: 원본 없음(목록에서 빼야 함)`);
  return bad;
}

// ── 조각표 ──
/** 조각 원본 = glitchMosaic.mosaicSourceFiles 와 같은 규칙 (그림 목록의 캐릭터·적 한 장 그림·폴더 그림은 대기 1장, 초월자 자기 그림 제외) */
function mosaicSources() {
  const defs = JSON.parse(fs.readFileSync(TRANSCENDENTS, 'utf8'));
  const own = defs.map((d) => d.art && d.art.replace(/\./g, '-')).filter(Boolean);
  const files = [];
  for (const f of fs.readdirSync(ART)) {
    if (/\.(png|webp)$/i.test(f)) files.push(f);
    else if (fs.statSync(path.join(ART, f)).isDirectory()) for (const g of fs.readdirSync(path.join(ART, f))) if (/\.(png|webp)$/i.test(g)) files.push(`${f}/${g}`);
  }
  return files.filter((f) => /^(char|enemy)-[^/]+(\.(png|webp)|\/idle-1\.(png|webp))$/.test(f) && !own.some((o) => f.startsWith(o))).sort();
}
/** 조각 크기들 (데이터의 조각 모델 tile) */
function mosaicTiles() {
  const defs = JSON.parse(fs.readFileSync(TRANSCENDENTS, 'utf8'));
  return [...new Set(defs.filter((d) => d.model && d.model.kind === 'glitchMosaic').map((d) => d.model.tile))].sort((a, b) => a - b);
}
const readSolid = () => { try { return JSON.parse(fs.readFileSync(SOLID, 'utf8')); } catch { return { files: {} }; } };
function staleSolid(tab = readSolid()) {
  const bad = [];
  const tiles = mosaicTiles();
  const want = new Set(mosaicSources());
  for (const f of want) {
    const m = tab.files[f];
    if (!m) bad.push(`조각표 ${f}: 없음`);
    else if (m.sha1 !== sha1(path.join(ART, f))) bad.push(`조각표 ${f}: 원본이 바뀜`);
    else if (tiles.some((t) => typeof m.solid[t] !== 'string')) bad.push(`조각표 ${f}: 조각 크기 빠짐`);
  }
  for (const f of Object.keys(tab.files)) if (!want.has(f)) bad.push(`조각표 ${f}: 원본 없음(빼야 함)`);
  return bad;
}
async function bakeSolid(page, all) {
  const tab = all ? { files: {} } : readSolid();
  const tiles = mosaicTiles();
  const want = mosaicSources();
  for (const f of Object.keys(tab.files)) if (!want.includes(f)) delete tab.files[f];
  let n = 0;
  for (const f of want) {
    const m = tab.files[f];
    if (!all && m && m.sha1 === sha1(path.join(ART, f)) && tiles.every((t) => typeof m.solid[t] === 'string')) continue;
    const mime = f.endsWith('.webp') ? 'image/webp' : 'image/png';
    const data = `data:${mime};base64,${fs.readFileSync(path.join(ART, f)).toString('base64')}`;
    // 화면의 옛 check 와 같은 셈: st = round(원본 폭/64 × tile) 변 조각을 st×st 캔버스에 1:1 로 잘라 알파 32 초과가 40% 이상
    const solid = await page.evaluate(async ({ data, tiles }) => {
      const im = new Image();
      im.src = data;
      await im.decode();
      const out = {};
      for (const tile of tiles) {
        const per = Math.max(1, Math.floor(64 / tile));
        const st = Math.max(1, Math.round((im.naturalWidth / 64) * tile));
        const cv = document.createElement('canvas');
        cv.width = st; cv.height = st;
        const ctx = cv.getContext('2d', { willReadFrequently: true });
        let bits = '';
        for (let ty = 0; ty < per; ty++) for (let tx = 0; tx < per; tx++) {
          ctx.clearRect(0, 0, st, st);
          ctx.drawImage(im, tx * st, ty * st, st, st, 0, 0, st, st);
          const px = ctx.getImageData(0, 0, st, st).data;
          let on = 0;
          for (let i = 3; i < px.length; i += 4) if (px[i] > 32) on++;
          bits += on / (st * st) >= 0.4 ? '1' : '0';
        }
        out[tile] = bits;
      }
      return out;
    }, { data, tiles });
    tab.files[f] = { sha1: sha1(path.join(ART, f)), solid };
    n++;
  }
  const sorted = { note: '조각 모델 조각표 (C.887): 원본 → 조각 크기별 칸(가로 먼저, 64칸 격자를 tile 단위로) 1 = 40% 이상 그림. scripts/art/bake.cjs 가 만든다', files: Object.fromEntries(Object.keys(tab.files).sort().map((k) => [k, tab.files[k]])) };
  fs.writeFileSync(SOLID, JSON.stringify(sorted, null, 1) + '\n');
  console.log(n ? `조각표 ${n}장 구움` : '조각표 바뀐 것 없음');
}

async function bake(all) {
  const { chromium } = require('playwright');
  const man = all ? {} : readManifest();
  for (const f of Object.keys(man)) if (!targets().includes(f)) delete man[f];
  const todo = targets().filter((f) => all || !man[f] || man[f].sha1 !== sha1(path.join(ART, f)) || !fs.existsSync(path.join(ROOT, 'public', man[f].thumb)));
  const browser = await chromium.launch();
  const page = await browser.newPage();
  if (todo.length) {
    fs.mkdirSync(OUT, { recursive: true });
    for (const f of todo) {
      const mime = f.endsWith('.webp') ? 'image/webp' : 'image/png';
      const data = `data:${mime};base64,${fs.readFileSync(path.join(ART, f)).toString('base64')}`;
      const r = await page.evaluate(async ({ data, max }) => {
        const im = new Image();
        im.src = data;
        await im.decode();
        const k = Math.min(1, max / Math.max(im.naturalWidth, im.naturalHeight));
        const w = Math.max(1, Math.round(im.naturalWidth * k)), h = Math.max(1, Math.round(im.naturalHeight * k));
        const cv = document.createElement('canvas');
        cv.width = w; cv.height = h;
        const ctx = cv.getContext('2d');
        ctx.imageSmoothingEnabled = false; // 가장 가까운 화소
        ctx.drawImage(im, 0, 0, w, h);
        return { w, h, nw: im.naturalWidth, nh: im.naturalHeight, png: cv.toDataURL('image/png').split(',')[1] };
      }, { data, max: THUMB_MAX });
      const name = thumbName(f);
      fs.writeFileSync(path.join(OUT, name), Buffer.from(r.png, 'base64'));
      man[f] = { thumb: `art-thumb/${name}`, w: r.w, h: r.h, srcW: r.nw, srcH: r.nh, sha1: sha1(path.join(ART, f)) };
      console.log(`구움 ${f} ${r.nw}×${r.nh} → ${name} ${r.w}×${r.h}`);
    }
  }
  await bakeSolid(page, all);
  await browser.close();
  const sorted = Object.fromEntries(Object.keys(man).sort().map((k) => [k, man[k]]));
  fs.writeFileSync(MANIFEST, JSON.stringify(sorted, null, 2) + '\n');
  for (const f of fs.readdirSync(OUT)) if (!Object.values(sorted).some((m) => m.thumb === `art-thumb/${f}`)) { fs.unlinkSync(path.join(OUT, f)); console.log(`지움 ${f}`); }
  console.log(todo.length ? `${todo.length}장 구움` : '바뀐 것 없음');
}

module.exports = { stale: () => [...stale(), ...staleSolid()], targets, mosaicSources, THUMB_MAX, TARGET };

if (require.main === module) {
  if (process.argv.includes('--check')) {
    const bad = [...stale(), ...staleSolid()];
    if (bad.length) { console.error(`그림을 다시 구워야 함 (node scripts/art/bake.cjs):\n  ${bad.join('\n  ')}`); process.exit(1); }
    console.log(`썸네일 ${targets().length}장 · 조각표 ${mosaicSources().length}장 최신`);
  } else bake(process.argv.includes('--all')).catch((e) => { console.error(e); process.exit(1); });
}
