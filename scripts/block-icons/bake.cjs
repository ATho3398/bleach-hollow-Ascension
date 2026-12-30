// 블록 그림 굽기 (GDD 7-6, C.658·C.998): 원본(docs/design/…, src/data/blockArt.json place 의 src)을 배치 값대로 62×62 칸에 놓고 둥근 사각형(반지름 20) 밖을 잘라
// public/art/block-<키>.webp(무손실)로 남긴다. 한 변 = 62 × frame.bake 점 — 48×48 원본이 62칸에 맞춰질 때 도트가 뭉개지지 않게 2배로 굽는다(크기 48·72 = 도트 한 칸이 정확히 2·3점).
// 테두리 3줄·바탕은 색을 CSS(속성 토큰)로 칠하도록 모양만 굽는다: block-tile-masks.css(mask = 둥근 사각형 전체 · ring = 바깥 두 줄 · shade = 셋째 줄).
// 실행: node scripts/block-icons/bake.cjs
const fs = require('node:fs');
const path = require('node:path');
const { execFileSync } = require('node:child_process');
const { chromium } = require('playwright');

const ROOT = path.join(__dirname, '..', '..');
const DESIGN = path.join(ROOT, 'docs/design');
const OUT = path.join(ROOT, 'public/art');
const data = JSON.parse(fs.readFileSync(path.join(ROOT, 'src/data/blockArt.json'), 'utf8'));

(async () => {
  const srcOf = (k) => path.join(DESIGN, `${data.place[k].src ?? `user-art/block-icons/${k}`}.png`);
  const icons = Object.fromEntries(Object.keys(data.place).map((k) => [k, 'data:image/png;base64,' + fs.readFileSync(srcOf(k)).toString('base64')]));
  const browser = await chromium.launch();
  const page = await browser.newPage();
  const out = await page.evaluate(async ({ icons, place, N, R, B }) => {
    const rr = (x, y, x0, y0, n, r) => { x -= x0; y -= y0; if (!(x >= 0 && x < n && y >= 0 && y < n)) return false; const cx = Math.min(Math.max(x + 0.5, r), n - r), cy = Math.min(Math.max(y + 0.5, r), n - r); return (x + 0.5 - cx) ** 2 + (y + 0.5 - cy) ** 2 <= r * r; };
    const line = (x, y) => { if (!rr(x, y, 0, 0, N, R)) return -1; for (const i of [1, 2, 3]) if (!rr(x, y, i, i, N - 2 * i, R - i)) return i - 1; return 3; };
    const layer = (fn) => { const c = document.createElement('canvas'); c.width = c.height = N; const g = c.getContext('2d'); const d = g.createImageData(N, N); for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) if (fn(line(x, y))) { const i = (y * N + x) * 4; d.data[i] = d.data[i + 1] = d.data[i + 2] = 255; d.data[i + 3] = 255; } g.putImageData(d, 0, 0); return c; };
    const mask = layer((l) => l >= 0), ring = layer((l) => l === 0 || l === 1), shade = layer((l) => l === 2);
    const res = { mask: mask.toDataURL(), ring: ring.toDataURL(), shade: shade.toDataURL() };
    for (const [k, src] of Object.entries(icons)) {
      const img = await new Promise((ok) => { const i = new Image(); i.onload = () => ok(i); i.src = src; });
      const s = place[k];
      const c = document.createElement('canvas'); c.width = c.height = N * B;
      const g = c.getContext('2d'); g.imageSmoothingEnabled = false; g.scale(B, B);
      g.save(); g.translate(N / 2 + s.x, N / 2 + s.y); g.rotate((s.rot * Math.PI) / 180); g.drawImage(img, -s.size / 2, -s.size / 2, s.size, s.size); g.restore();
      g.globalCompositeOperation = 'destination-in'; g.drawImage(mask, 0, 0, N, N);
      res[k] = c.toDataURL('image/webp', 1); // 품질 1 = 무손실
    }
    return res;
  }, { icons, place: data.place, N: data.frame.size, R: data.frame.radius, B: data.frame.bake });
  for (const [k, url] of Object.entries(out)) if (!['mask', 'ring', 'shade'].includes(k)) fs.writeFileSync(path.join(OUT, `block-${k}.webp`), Buffer.from(url.split(',')[1], 'base64'));
  // 모양 세 장은 CSS 마스크로 쓴다 — 배포 경로(base './')와 상관없게 데이터 주소로 박는다
  const css = ['/* scripts/block-icons/bake.cjs 가 만든다 (손으로 고치지 않는다) — 블록 칸 모양 마스크 (GDD 7-6 v6.385, C.658) */', ':root {',
    ...['mask', 'ring', 'shade'].map((k) => `  --bha-btile-${k}: url("${out[k]}");`), '}', ''].join('\n');
  fs.writeFileSync(path.join(ROOT, 'src/ui/bha/block-tile-masks.css'), css);
  // 파이썬 Pillow 가 있으면 무손실 그대로 더 작게 눌러 담는다 (화면 점은 같다)
  try {
    const py = "import sys\nfrom PIL import Image\nfor f in sys.argv[1:]:\n    im = Image.open(f).convert('RGBA'); im.save(f, 'WEBP', lossless=True, quality=100, method=6)";
    execFileSync('python3', ['-c', py, ...Object.keys(data.place).map((k) => path.join(OUT, `block-${k}.webp`))]);
  } catch { console.warn('Pillow 없음 — 압축만 건너뜀'); }
  console.log('구움:', Object.keys(out).join(', '));
  await browser.close();
})();
