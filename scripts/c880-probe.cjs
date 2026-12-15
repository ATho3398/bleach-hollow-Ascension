// C.880 probe (GDD 6-17 ②-3 v6.593): 스테이지 1-1 창 자동 진행 설정 칸 — 종료 조건 칩 없음. PC 844×390 1배.
// 실행: C880_DEV=http://localhost:5173/ node scripts/c880-probe.cjs [저장 폴더]
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('playwright');

const DEV = process.env.C880_DEV || 'http://localhost:5173/';
const OUT = path.resolve(process.argv[2] || path.join(__dirname, '..', 'docs/captures/c880'));
const PC = { viewport: { width: 844, height: 390 }, deviceScaleFactor: 1 };
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const browser = await chromium.launch();
  const proof = { errors: [], shots: [] };
  const page = await browser.newPage(PC);
  page.on('pageerror', (e) => proof.errors.push(e.message));
  await page.goto(`${DEV}?test=1`);
  await page.evaluate(() => localStorage.clear());
  await page.evaluate(async () => {
    const tm = await import('/src/engine/testMode.ts');
    const slots = await import('/src/saveSlots.ts');
    const store = tm.testStorage(localStorage);
    const now = Date.now();
    const s = tm.newTestSave('hollow', now);
    s.name = '시험'; s.gender = 'male'; s.help.tutorialSeen = true;
    tm.setForm(s, 't4:blood:physical', now);
    s.rebirth.count = 1;
    slots.writeSlotSave(store, s, 1);
    slots.touchSlot(store, 1, now);
  });
  await page.goto(`${DEV}?test=1`);
  await wait(2000);
  const cont = page.getByRole('button', { name: '이어하기' });
  if (await cont.count()) await cont.click({ timeout: 5000 });
  await wait(2500);
  for (let i = 0; i < 4; i++) await page.getByRole('button', { name: /^(확인|닫기|건너뛰기)$/ }).first().click({ timeout: 300 }).catch(() => {});
  await page.locator('.bha-prop--outside').first().click(); await wait(900);
  await page.locator('.bha-worldmap [data-place="adventure"]').first().click(); await wait(1800);
  await page.locator('.bha-chmap__node').filter({ hasText: '1-1' }).first().click({ timeout: 8000 }); await wait(900);
  await page.waitForSelector('[data-auto-run-panel]', { timeout: 8000 });
  proof.stopChip = await page.evaluate(() => !!document.querySelector('[data-auto-run-stop]'));
  proof.panelText = await page.evaluate(() => document.querySelector('[data-auto-run-panel]')?.textContent ?? null);
  await page.screenshot({ path: path.join(OUT, '01-auto-run-panel.png') });
  proof.shots.push('01-auto-run-panel.png');
  await browser.close();
  fs.writeFileSync(path.join(OUT, 'proof.json'), JSON.stringify(proof, null, 2));
  console.log(JSON.stringify(proof));
})();
