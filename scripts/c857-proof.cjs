// C.857 proof (GDD 14-1 픽셀 스킨 3차): 화면 전용 1px 고리 → 도트 1칸 (src/ui/bha/pixel-skin-rings.css).
// 화면마다 3차 규칙 끔(= 전, 2차까지) | 켬(= 후)을 한 장에 나란히(1배 844×390 두 장 → 1688×390).
// 그리고 같은 화면에서 끔·켬의 버튼·목록 칸 자리(x·y·폭·높이)가 1px 도 안 바뀌는지 잰다(기획서 14-4 — 그림만 바뀐다).
// 실행: node scripts/c857-proof.cjs
const path = require('node:path');
const fs = require('node:fs');
const { chromium } = require('playwright');
const { startServer } = require('./c276-proof.cjs');
const S = require('./ui-audit/screens.cjs');

const OUT = path.resolve(__dirname, '../docs/captures/c857');
fs.mkdirSync(OUT, { recursive: true });
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

function mkH(page) {
  const h = {
    page,
    wait: (ms) => page.waitForTimeout(ms),
    async click(target, opts = {}) {
      const loc = typeof target === 'string' ? page.locator(target) : target;
      await loc.first().click({ timeout: opts.timeout ?? 5000, force: opts.force });
      await h.wait(opts.ms ?? 350);
    },
    async btn(name, opts = {}) {
      const scope = opts.within ? page.locator(opts.within) : page.locator('.bha-lcd');
      await h.click(scope.getByRole(opts.role ?? 'button', { name, exact: opts.exact ?? false }), opts);
    },
    has: async (sel) => (await page.locator(sel).count()) > 0,
    back: () => page.keyboard.press('Escape'),
    async closeLayers() { for (let i = 0; i < 4 && (await h.has('.bha-lcd [data-dev-layer]')); i++) await h.back(); },
  };
  return h;
}

async function boot(page, url, fid) {
  const base = `${url}?test=1`;
  await page.goto(base);
  await page.evaluate(() => localStorage.clear());
  await page.evaluate(async ({ fid }) => {
    const slots = await import('/src/saveSlots.ts');
    const tm = await import('/src/engine/testMode.ts');
    const now = Date.now();
    const store = tm.testStorage(localStorage);
    const s = tm.newTestSave(fid, now);
    tm.setForm(s, fid === 'hollow' ? 't4:blood:physical' : 't4:fire:physical', now);
    tm.testClearChapters(s, 1);
    s.tiles.unlocked = true;
    s.name = '검수'; s.gender = 'male'; s.help.tutorialSeen = true;
    for (const k of Object.keys(s.help.guides || {})) s.help.guides[k] = 'done';
    s.gold = 99999;
    slots.writeSlotSave(store, s, 1); slots.touchSlot(store, 1, now);
  }, { fid });
  await page.goto(base); await wait(1500);
  await page.getByRole('button', { name: '이어하기' }).click({ timeout: 8000 }); await wait(2000);
  for (let i = 0; i < 4; i++) await page.getByRole('button', { name: /^(확인|닫기|건너뛰기)$/ }).first().click({ timeout: 300 }).catch(() => {});
}

/** 3차 규칙(픽셀 스킨 링 파일) 켜고 끄기 — vite 개발 서버의 <style data-vite-dev-id> */
const setRings = (page, on) => page.evaluate((on) => {
  const st = [...document.querySelectorAll('style')].find((s) => (s.dataset.viteDevId || '').includes('pixel-skin-rings'));
  if (!st) throw new Error('pixel-skin-rings 스타일 없음');
  st.disabled = !on;
  return [...document.querySelectorAll('.bha-lcd *')].length;
}, on);

/** 버튼·목록 칸 자리 */
const rects = (page) => page.evaluate(() => [...document.querySelectorAll('.bha-lcd button, .bha-lcd [role="button"], .bha-lcd [class*="__row"], .bha-lcd [class*="card"], .bha-lcd [class*="__cell"], .bha-lcd [class*="__slot"]')]
  .filter((e) => e.getClientRects().length).map((e) => { const r = e.getBoundingClientRect(); return `${e.className}|${(e.textContent || '').trim().slice(0, 12)}@${r.x.toFixed(1)},${r.y.toFixed(1)},${r.width.toFixed(1)},${r.height.toFixed(1)}`; }));

async function pair(page, file, proof, label) {
  await page.mouse.move(2, 2);
  await page.evaluate(() => document.activeElement && document.activeElement.blur && document.activeElement.blur());
  await wait(400);
  await setRings(page, false); await wait(150);
  const before = await page.screenshot();
  const rb = await rects(page);
  await setRings(page, true); await wait(150);
  const after = await page.screenshot();
  const ra = await rects(page);
  const moved = rb.filter((x, i) => x !== ra[i]);
  proof.screens[label] = { file, boxes: rb.length, moved: moved.length + Math.abs(rb.length - ra.length), sample: moved.slice(0, 3) };
  // 나란히 한 장
  const sheet = await page.context().newPage();
  await sheet.setViewportSize({ width: 1688, height: 390 });
  const b64 = (b) => `data:image/png;base64,${b.toString('base64')}`;
  await sheet.setContent(`<body style="margin:0;display:flex;background:#000"><img src="${b64(before)}"><img src="${b64(after)}"></body>`);
  await wait(200);
  await sheet.screenshot({ path: path.join(OUT, file) });
  await sheet.close();
}

(async () => {
  const srv = await startServer();
  const browser = await chromium.launch();
  const proof = { errors: [], screens: {} };
  const ctx = await browser.newContext({ viewport: { width: 844, height: 390 }, deviceScaleFactor: 1 });
  const page = await ctx.newPage();
  page.on('pageerror', (e) => proof.errors.push(e.message));
  const h = mkH(page);
  const step = async (label, fn) => { try { await fn(); } catch (e) { proof.errors.push(`${label}: ${e.message.split('\n')[0]}`); } };
  const home = async () => { await boot(page, srv.url, 'hollow'); };

  await home();
  await step('월드맵', async () => { await h.click('.bha-prop--outside', { ms: 2500 }); await pair(page, '01-worldmap.png', proof, '월드맵'); });
  await step('챕터 맵·스테이지 창', async () => {
    await h.click('.bha-worldmap [data-place="adventure"]', { ms: 2500 });
    await page.locator('.bha-lcd .bha-chmap__node.is-sel, .bha-lcd .bha-chmap__node.is-cur').first().click({ timeout: 5000 }); await wait(700);
    await pair(page, '02-stage.png', proof, '스테이지 창');
  });
  await step('걷기', async () => { await h.btn('출발', { exact: true, ms: 900 }); await pair(page, '03-walk.png', proof, '걷기'); });
  await step('결과', async () => { await home(); await S.runToResult(h); await pair(page, '04-result.png', proof, '결과'); });
  await step('시장', async () => { await home(); await S.toMarket(h); await wait(800); await pair(page, '05-market.png', proof, '시장'); });
  await step('상점', async () => { await h.click('.bha-market [data-spot="shop"]', { ms: 1200 }); await pair(page, '06-shop.png', proof, '상점'); });
  await step('도감', async () => { await home(); await h.click('.bha-prop--book', { ms: 1500 }); await pair(page, '07-dex.png', proof, '도감'); });
  await step('탑', async () => { await home(); await S.toTower(h); await wait(800); await pair(page, '08-tower.png', proof, '탑'); });

  await browser.close();
  srv.stop();
  fs.writeFileSync(path.join(OUT, 'proof.json'), JSON.stringify(proof, null, 2));
  for (const [k, v] of Object.entries(proof.screens)) console.log(k, v.file, '칸', v.boxes, '움직임', v.moved, v.sample.join(' / '));
  console.log('errors', proof.errors);
})();
