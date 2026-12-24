// C.981 옛 그림으로 잰 상자 재현: 옛 배포(옛 그림 + 옛 서비스 워커)로 켠 기기 → 새 배포 화면을 옛 워커 밑에서 열고 상점을 봄 → 새 워커가 자리 잡은 뒤 다시 켬.
// 실행: node scripts/c981-proof.cjs <옛 dist> <새 dist> <seed.json(localStorage 쌍)> <캡처 폴더> [이름] — 1배 844×390
const http = require('node:http');
const path = require('node:path');
const fs = require('node:fs');
const { chromium } = require('playwright');

const [oldDir, newDir, seedFile, out, tag = 'after'] = process.argv.slice(2);
const seed = JSON.parse(fs.readFileSync(seedFile, 'utf8'));
fs.mkdirSync(out, { recursive: true });
const TYPES = { html: 'text/html', js: 'text/javascript', css: 'text/css', json: 'application/json', png: 'image/png', webp: 'image/webp', svg: 'image/svg+xml', webmanifest: 'application/json' };
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
let dir = oldDir, holdSw = false;
const srv = http.createServer((q, r) => {
  let p = decodeURIComponent(q.url.split('?')[0]); if (p === '/') p = '/index.html';
  if (p === '/sw.js' && holdSw) { r.writeHead(503); return r.end(); }
  fs.readFile(path.join(dir, p), (e, b) => { if (e) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': TYPES[p.split('.').pop()] ?? 'application/octet-stream', 'cache-control': 'max-age=600' }); r.end(b); });
});

/** 열기: 대기 중인 새 워커가 있으면 첫 이동이 버려진다(C.315) — 앱의 [다시 시작]처럼 짧게 기다렸다 한 번 더 */
const open = async (page, url) => { for (let i = 0; ; i++) { try { return await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 4000 }); } catch (e) { if (i >= 3) throw e; } } };

async function shop(page, name) {
  await page.getByRole('button', { name: '이어하기' }).click({ timeout: 15000 }); await wait(2000);
  for (let i = 0; i < 3; i++) await page.locator('.bha-confirm .bha-btn, .bha-overlay .bha-btn').filter({ hasText: /^(나중에|닫기|확인|건너뛰기)$/ }).first().click({ timeout: 300 }).catch(() => {});
  await page.locator('.bha-prop--outside').first().click({ timeout: 4000 }); await wait(800);
  await page.locator('.bha-worldmap [data-place="market"]').first().click({ timeout: 4000 }); await wait(1500);
  await page.locator('[data-spot="shop"]').first().click({ timeout: 4000 }); await wait(800);
  await page.locator('.bha-itemtab[data-tab="food"]').first().click({ timeout: 2000 }).catch(() => {}); await wait(700);
  await page.screenshot({ path: path.join(out, `${name}.png`) });
  const cards = await page.evaluate(() => [...document.querySelectorAll('.bha-itemcard__art > img.is-pixelfit')].slice(0, 8).map((i) => { const a = i.getBoundingClientRect(), b = i.parentElement.getBoundingClientRect(); return `${i.getAttribute('src').split('/').pop()} 원본 ${i.naturalWidth}x${i.naturalHeight} 배율 ${(a.width / i.naturalWidth).toFixed(2)} 자리 ${i.style.left},${i.style.top} 칸 ${Math.round(b.width)}x${Math.round(b.height)} ${getComputedStyle(i.parentElement).clipPath}`; }));
  await wait(2300); // 저장(2초 뒤)
  const saved = await page.evaluate(() => Object.fromEntries(Object.keys(localStorage).filter((k) => k.startsWith('bha-artbox')).map((k) => [k, (localStorage.getItem(k).match(/"[^"]*food-instant\.png":(\[[^\]]*\]|[\d.]+)/g))])));
  return { cards, saved };
}
const swState = (page) => page.evaluate(async () => { const hash = (await (await caches.open('bha-media-2')).match(new URL('art/food-instant.png', location.href).href))?.headers.get('x-bha-hash'); return { keys: await caches.keys(), hash }; });

(async () => {
  await new Promise((r) => srv.listen(0, r)); const url = `http://localhost:${srv.address().port}/`;
  const browser = await chromium.launch(); const facts = {};
  try {
    const ctx = await browser.newContext({ viewport: { width: 844, height: 390 } }); const page = await ctx.newPage();
    page.on('pageerror', (e) => (facts.errors ??= []).push(e.message));
    await open(page, url); await page.evaluate((s) => { for (const [k, v] of s) localStorage.setItem(k, v); }, seed);
    await page.evaluate(() => navigator.serviceWorker.ready); await wait(500);
    facts.sw0 = await swState(page);
    dir = newDir; holdSw = true; // 새 배포가 올라왔고 새 워커는 아직(받는 중)
    await open(page, url); facts.first = await shop(page, `${tag}-1-old-worker`);
    holdSw = false;
    await page.evaluate(async () => { const r = await navigator.serviceWorker.getRegistration(); await r.update(); });
    for (let i = 0; i < 30; i++) { await wait(400); if (await page.evaluate(async () => { const r = await navigator.serviceWorker.getRegistration(); return !r.installing; }).catch(() => false)) break; }
    await open(page, url); facts.sw1 = await swState(page); facts.second = await shop(page, `${tag}-2-new-worker`);
    // 걸린 기기: 옛 저장 형식(v1)에 옛 상자가 새 빌드 표지로 들어 있음
    const build = JSON.parse(fs.readFileSync(path.join(newDir, 'version.json'), 'utf8')).build.split('-')[0];
    await page.evaluate((build) => { for (const k of Object.keys(localStorage)) if (k.startsWith('bha-artbox')) localStorage.removeItem(k); localStorage.setItem('bha-artbox-v1', JSON.stringify({ build, o: { '/art/food-instant.png': [1, 0, 32, 32] }, f: { '/art/food-instant.png': 18 } })); }, build);
    await open(page, url); facts.poisoned = await shop(page, `${tag}-3-poisoned`);
  } finally { await browser.close(); srv.close(); }
  console.log(JSON.stringify(facts, null, 1));
})().catch((e) => { console.error(e); process.exit(1); });
