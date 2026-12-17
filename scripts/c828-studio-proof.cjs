// C.828 그림 바꾸기 도구 — 끝까지 흐름 확인 (GitHub API 는 가짜: page.route 로 메모리 저장소. 실제 커밋 없음)
// 쓰기: npx vite --port 5199 를 띄운 뒤 node scripts/c828-studio-proof.cjs  → docs/captures/c828/*.png (1배)
const { chromium } = require('playwright');
const { readFileSync, readdirSync } = require('node:fs');
const OUT = 'docs/captures/c828';
const URL0 = process.env.STUDIO_URL || 'http://localhost:5199/art-studio/';
const API = 'https://api.github.com/repos/atho3398/bleach-hollow-Ascension';
const ICONS = readFileSync('src/data/art/iconImages.json', 'utf8');
const PLACES = readFileSync('src/data/art/artPlace.json', 'utf8');

function fake() {
  let head = 'c0', n = 0, polls = 0;
  const art = Object.fromEntries(readdirSync('public/art').filter((f) => /\.(png|webp)$/.test(f)).map((f) => [f, `real-${f}`]));
  const archive = {}, blobs = {}, trees = {}, commits = {};
  const log = [];
  for (const f of Object.keys(art)) blobs[art[f]] = readFileSync(`public/art/${f}`).toString('base64');
  const handle = (m, path, body) => {
    log.push(`${m} ${path.split('?')[0]}`);
    if (m === 'GET' && path === '') return [200, { permissions: { push: true } }];
    if (m === 'GET' && path === '/git/ref/heads/main') return [200, { object: { sha: head } }];
    if (m === 'GET' && path.startsWith('/git/commits/')) return [200, { tree: { sha: 't-' + head } }];
    if (m === 'GET' && path.startsWith('/contents/public/art?')) return [200, Object.entries(art).map(([name, sha]) => ({ name, sha, type: 'file' }))];
    if (m === 'GET' && path.startsWith('/contents/docs/design/user-art/studio?')) return Object.keys(archive).length ? [200, Object.entries(archive).map(([name, sha]) => ({ name, sha, type: 'file' }))] : [404, { message: 'Not Found' }];
    if (m === 'GET' && path.startsWith('/contents/src/data/art/iconImages.json')) return [200, { content: Buffer.from(ICONS).toString('base64') }];
    if (m === 'GET' && path.startsWith('/contents/src/data/art/artPlace.json')) return [200, { content: Buffer.from(PLACES).toString('base64') }];
    if (m === 'POST' && path === '/git/blobs') { const sha = 'b' + ++n; blobs[sha] = body.encoding === 'base64' ? body.content : Buffer.from(body.content).toString('base64'); return [201, { sha }]; }
    if (m === 'GET' && path.startsWith('/git/blobs/')) return [200, { content: blobs[path.split('/').pop()] }];
    if (m === 'POST' && path === '/git/trees') { const sha = 'tr' + ++n; trees[sha] = body.tree; return [201, { sha }]; }
    if (m === 'POST' && path === '/git/commits') { const sha = 'c' + ++n; commits[sha] = body; return [201, { sha, html_url: 'https://github.com/atho3398/bleach-hollow-Ascension/commit/' + sha }]; }
    if (m === 'PATCH' && path === '/git/refs/heads/main') {
      head = body.sha; polls = 0;
      for (const e of trees[commits[body.sha].tree]) {
        const i = e.path.lastIndexOf('/'), dir = e.path.slice(0, i), name = e.path.slice(i + 1);
        const box = dir === 'public/art' ? art : dir === 'docs/design/user-art/studio' ? archive : null;
        if (box) { if (e.sha === null) delete box[name]; else box[name] = e.sha; }
      }
      return [200, { object: { sha: body.sha } }];
    }
    if (m === 'GET' && path.startsWith('/actions/runs?')) {
      polls++;
      const st = polls <= 1 ? 'queued' : polls <= 2 ? 'in_progress' : 'completed';
      return [200, { workflow_runs: [{ status: st, conclusion: st === 'completed' ? (process.env.FAIL ? 'failure' : 'success') : null, html_url: 'https://github.com/atho3398/bleach-hollow-Ascension/actions/runs/1', event: 'push' }] }];
    }
    return [404, { message: 'unknown' }];
  };
  return { handle, log, commits, trees, archive };
}

(async () => {
  const f = fake();
  const b = await chromium.launch();
  const ctx = await b.newContext({ viewport: { width: 900, height: 860 }, deviceScaleFactor: 1 });
  const page = await ctx.newPage();
  const errs = [];
  page.on('pageerror', (e) => errs.push(String(e)));
  await page.route('https://api.github.com/**', async (route) => {
    const r = route.request();
    if (r.headers().authorization !== 'Bearer github_pat_FAKE') return route.fulfill({ status: 401, json: { message: 'Bad credentials' } });
    const [st, body] = f.handle(r.method(), r.url().replace(API, ''), r.postData() ? JSON.parse(r.postData()) : null);
    await route.fulfill({ status: st, json: body });
  });
  await page.addInitScript(() => { window.__studioPollMs = 400; });
  await page.goto(URL0);
  await page.waitForTimeout(1500);
  await page.screenshot({ path: `${OUT}/05-token-guide.png` });
  await page.fill('[data-token-input]', 'github_pat_FAKE');
  await page.click('[data-token-save]');
  await page.waitForTimeout(800);
  await page.click('[data-group="medicine"]');
  await page.waitForTimeout(600);
  await page.screenshot({ path: `${OUT}/01-list.png` });
  // 검색
  await page.fill('[data-search]', '방어구');
  await page.waitForTimeout(400);
  const found = await page.locator('.bha-studio-card').count();
  await page.fill('[data-search]', '');
  // 1) 소모품 하나 올리기 → 미리보기 → 바로 반영
  await page.click('[data-group="battle"]');
  await page.click('.bha-studio-card[data-item="battle-haste"]');
  await page.setInputFiles('[data-item-win] [data-file]', 'public/art/item-battle-potion.png');
  await page.waitForTimeout(900);
  await page.screenshot({ path: `${OUT}/02-preview.png`, fullPage: true });
  await page.click('[data-commit-one]');
  await page.waitForSelector('[data-run="ok"], [data-run="fail"]', { timeout: 20000 });
  await page.waitForTimeout(300);
  await page.screenshot({ path: `${OUT}/03-status.png` });
  const c1 = Object.values(f.commits).at(-1);
  const t1 = f.trees[c1.tree].map((e) => e.path);
  // 2) 장비(원래 그림 있음) 2장 담아 한 커밋
  await page.click('[data-group="gear"]');
  await page.click('.bha-studio-card[data-item="gear-armor"]');
  await page.setInputFiles('[data-item-win] [data-file]', 'public/art/gear-armor-hp.png');
  await page.waitForTimeout(500);
  await page.click('[data-queue-one]');
  await page.click('.bha-studio-card[data-item="gear-lg-ouken"]');
  await page.setInputFiles('[data-item-win] [data-file]', 'public/art/gear-lg-odd-dogi.png');
  await page.waitForTimeout(500);
  await page.click('[data-queue-one]');
  const before2 = Object.keys(f.commits).length;
  await page.click('[data-commit-all]');
  for (let i = 0; i < 100 && Object.keys(f.commits).length === before2; i++) await page.waitForTimeout(200);
  await page.waitForTimeout(2500);
  await page.waitForSelector('[data-run="ok"]', { timeout: 20000 });
  const c2 = Object.values(f.commits).at(-1);
  const t2 = f.trees[c2.tree].map((e) => e.path);
  // 3) 되돌리기 기록
  await page.click('.bha-studio-card[data-item="gear-armor"]');
  await page.waitForSelector('[data-hist]', { timeout: 5000 });
  await page.waitForTimeout(800);
  await page.locator('[data-history]').scrollIntoViewIfNeeded();
  await page.screenshot({ path: `${OUT}/04-revert.png` });
  const before3 = Object.keys(f.commits).length;
  await page.click('[data-revert="gear-armor-orig.png"]');
  for (let i = 0; i < 100 && Object.keys(f.commits).length === before3; i++) await page.waitForTimeout(200);
  await page.waitForSelector('[data-run="ok"]', { timeout: 20000 });
  await page.waitForTimeout(2500);
  const c3 = Object.values(f.commits).at(-1);
  const t3 = f.trees[c3.tree];
  // 4) 배치만 바꾸기 (그림 파일 없이): 배율 슬라이더 · 90° · 끌기 · 휠 → 여러 칸 동시 미리보기
  await page.click('[data-group="medicine"]');
  await page.click('.bha-studio-card[data-item="heal-salve"]');
  await page.waitForTimeout(600);
  await page.fill('[data-place-num="scale"]', '0.8');
  await page.click('[data-rot="90"]');
  const drag = page.locator('[data-drag="big"]').first();
  const bb = await drag.boundingBox();
  await page.mouse.move(bb.x + bb.width / 2, bb.y + bb.height / 2);
  await page.mouse.down();
  await page.mouse.move(bb.x + bb.width / 2 + 20, bb.y + bb.height / 2 - 10, { steps: 5 });
  await page.mouse.up();
  await page.mouse.move(bb.x + bb.width / 2, bb.y + bb.height / 2);
  await page.mouse.wheel(0, -100);
  await page.waitForTimeout(500);
  const vals = await page.evaluate(() => Object.fromEntries([...document.querySelectorAll('[data-place-num]')].map((n) => [n.dataset.placeNum, n.value])));
  await page.locator('[data-place-editor]').scrollIntoViewIfNeeded();
  await page.screenshot({ path: `${OUT}/07-place.png`, fullPage: true });
  const before4 = Object.keys(f.commits).length;
  await page.click('[data-commit-one]');
  for (let i = 0; i < 100 && Object.keys(f.commits).length === before4; i++) await page.waitForTimeout(200);
  await page.waitForTimeout(2500);
  await page.waitForSelector('[data-run="ok"]', { timeout: 20000 });
  await page.screenshot({ path: `${OUT}/08-place-status.png` });
  const c4 = Object.values(f.commits).at(-1);
  const t4 = f.trees[c4.tree].map((e) => e.path);
  // 폰 세로
  await page.setViewportSize({ width: 390, height: 844 });
  await page.waitForTimeout(400);
  await page.screenshot({ path: `${OUT}/06-phone.png` });
  console.log(JSON.stringify({ found, c1: c1.message, t1, c2: c2.message, t2, c3: c3.message, t3, vals, c4: c4.message, t4, errs }, null, 1));
  await b.close();
})();
