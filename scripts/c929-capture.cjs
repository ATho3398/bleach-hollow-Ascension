// C.929 캡처 (검수504 3번, GDD 6-8 v6.646): 1배 PC 844×390 — 1-4 스테이지 창 '권장 전투력'(챕터 보스 = 보스 세기 포함, 1,286).
// 실행: node scripts/c929-capture.cjs
const path = require('node:path');
const fs = require('node:fs');
const { chromium } = require('playwright');
const { startServer } = require('./c276-proof.cjs');

const OUT = path.resolve(__dirname, '../docs/captures/c929');
fs.mkdirSync(OUT, { recursive: true });
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

(async () => {
  const srv = await startServer();
  const browser = await chromium.launch();
  const page = await (await browser.newContext({ viewport: { width: 844, height: 390 }, deviceScaleFactor: 1 })).newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  const base = `${srv.url}?test=1`;
  await page.goto(base);
  await page.evaluate(() => localStorage.clear());
  await page.evaluate(async () => {
    const slots = await import('/src/saveSlots.ts');
    const tm = await import('/src/engine/testMode.ts');
    const now = Date.now();
    const store = tm.testStorage(localStorage);
    const s = tm.newTestSave('hollow', now);
    s.name = '검수'; s.gender = 'male'; s.help.tutorialSeen = true;
    for (const k of Object.keys(s.help.guides || {})) s.help.guides[k] = 'done';
    tm.testClearChapters(s, 1);
    slots.writeSlotSave(store, s, 1); slots.touchSlot(store, 1, now);
  });
  await page.goto(base); await wait(1500);
  await page.getByRole('button', { name: '이어하기' }).click({ timeout: 8000 }); await wait(2000);
  for (let i = 0; i < 4; i++) await page.getByRole('button', { name: /^(확인|닫기|건너뛰기)$/ }).first().click({ timeout: 300 }).catch(() => {});
  await page.locator('.bha-prop--outside').first().click(); await wait(2500);
  await page.locator('.bha-worldmap [data-place="adventure"]').click(); await wait(2500);
  for (let i = 0; i < 8; i++) await page.locator('[data-chapter-prev]').click({ timeout: 500 }).catch(() => {});
  await page.locator('.bha-chmap__node[data-stage="1-4"]').click(); await wait(800);
  const rec = await page.evaluate(() => document.querySelector('.bha-chmap__dialog .bha-recpower')?.getAttribute('title'));
  await page.screenshot({ path: path.join(OUT, '01-stage-1-4-recpower.png') });
  fs.writeFileSync(path.join(OUT, 'proof.json'), JSON.stringify({ rec, errors }, null, 2));
  console.log(rec, errors);
  await browser.close(); srv.close?.();
  process.exit(0);
})();
