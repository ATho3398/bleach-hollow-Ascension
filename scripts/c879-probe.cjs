// C.879 probe (GDD 6-17 ②-3 v6.592): 자동 진행 모험 1-1 → 결과 화면에서 멈춤(4초 뒤에도 결과 화면 그대로 = 재출발 없음). PC 844×390 1배.
// 실행: C879_DEV=http://localhost:5173/ node scripts/c879-probe.cjs [저장 폴더]
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('playwright');

const DEV = process.env.C879_DEV || 'http://localhost:5173/';
const OUT = path.resolve(process.argv[2] || path.join(__dirname, '..', 'docs/captures/c879'));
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
    s.autoRunStop = { urahara: true };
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
  await page.locator('[data-auto-start]').first().click(); await wait(1500);

  for (let t = 0; t < 4000; t++) {
    const r = await page.evaluate(() => document.querySelector('.bha-result__title')?.textContent ?? null);
    if (r) break;
    await wait(150);
  }
  await wait(500);
  proof.resultTitle = await page.evaluate(() => document.querySelector('.bha-result__title')?.textContent ?? null);
  proof.autoLine = await page.evaluate(() => document.querySelector('[data-auto-result]')?.textContent ?? null);
  await page.screenshot({ path: path.join(OUT, '01-auto-result.png') });
  proof.shots.push('01-auto-result.png');
  await wait(4000); // 옛 C.864 = 2.5초 뒤 다시 출발 → 지금은 결과 화면 그대로
  proof.stillResultAfter4s = await page.evaluate(() => !!document.querySelector('.bha-result__title'));
  proof.restartButton = await page.evaluate(() => !!document.querySelector('[data-auto-stop="result"]'));
  await browser.close();
  fs.writeFileSync(path.join(OUT, 'proof.json'), JSON.stringify(proof, null, 2));
  console.log(JSON.stringify(proof));
})();
