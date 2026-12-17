// C.823 방 식사 줄 높이 측정·캡처: 종류(특식·일반·보급)마다 줄·칸 높이 px. 인자 = 저장 폴더 · 접두
const path = require('node:path');
const { chromium } = require('playwright');
const { startServer } = require('./c276-proof.cjs');
const OUT = process.argv[2]; const PRE = process.argv[3] || '';
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
(async () => {
  const srv = await startServer();
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 844, height: 390 }, deviceScaleFactor: 1 });
  await page.goto(`${srv.url}?test=1`);
  await page.evaluate(() => localStorage.clear());
  await page.evaluate(async () => {
    const tm = await import('/src/engine/testMode.ts'); const slots = await import('/src/saveSlots.ts');
    const store = tm.testStorage(localStorage); const now = Date.now();
    const s = tm.newTestSave('hollow', now); s.name = '시험'; s.gender = 'male'; s.help.tutorialSeen = true;
    slots.writeSlotSave(store, s, 1); slots.touchSlot(store, 1, now);
  });
  await page.goto(`${srv.url}?test=1`); await wait(1500);
  await page.getByRole('button', { name: '이어하기' }).click({ timeout: 5000 }); await wait(2500);
  for (let i = 0; i < 4; i++) await page.locator('.bha-confirm .bha-btn').filter({ hasText: /^(나중에|닫기|확인)$/ }).first().click({ timeout: 300 }).catch(() => {});
  await page.locator('[data-care="feed"]').first().click({ timeout: 3000 }); await wait(600);
  const out = {};
  for (let k = 0; k < 3; k++) {
    const m = await page.evaluate(() => {
      const kind = document.querySelector('.bha-homedock__foodkind')?.dataset.foodKind;
      const row = document.querySelector('.bha-homedock__foodrow')?.getBoundingClientRect();
      const tray = document.querySelector('.bha-homedock__tray')?.getBoundingClientRect();
      const btns = [...document.querySelectorAll('.bha-homedock__food')].map((b) => Math.round(b.getBoundingClientRect().height));
      const arts = [...document.querySelectorAll('.bha-homedock__foodart')].map((a) => `${Math.round(a.getBoundingClientRect().width)}x${Math.round(a.getBoundingClientRect().height)}`);
      const fx = [...document.querySelectorAll('.bha-homedock__foodfx')].map((f) => Math.round(f.getBoundingClientRect().height * 10) / 10); const nm = [...document.querySelectorAll('.bha-homedock__foodname')].map((f) => Math.round(f.getBoundingClientRect().height * 10) / 10);
      return { fx: [...new Set(fx)], nm: [...new Set(nm)], kind, row: row && Math.round(row.height * 100) / 100, tray: tray && Math.round(tray.height * 100) / 100, btns: [...new Set(btns)], arts: [...new Set(arts)] };
    });
    out[m.kind] = m;
    await page.screenshot({ path: path.join(OUT, `${PRE}food-${m.kind}.png`) });
    await page.locator('.bha-homedock__foodkind').click(); await wait(400);
  }
  console.log(JSON.stringify(out));
  await browser.close(); srv.stop(); process.exit(0);
})();
