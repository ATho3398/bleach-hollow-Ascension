// C.667 proof (GDD 6-16 v6.394 — 요일던전 상세 칸 채움 줄 삭제): 1배 PC 844×390, 시계 = 월요일.
// 실행: node scripts/c667-proof.cjs [저장 폴더]
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('playwright');
const { startServer } = require('./c276-proof.cjs');

const OUT = path.resolve(process.argv[2] || path.join(__dirname, '..', 'docs/captures/c667'));
const PC = { viewport: { width: 844, height: 390 }, deviceScaleFactor: 1 };
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const MON = new Date('2026-12-07T12:00:00+09:00');

async function seed(page, url) {
  await page.clock.install({ time: MON });
  await page.goto(`${url}?test=1`);
  await page.evaluate(() => localStorage.clear());
  await page.evaluate(async () => {
    const tm = await import('/src/engine/testMode.ts');
    const slots = await import('/src/saveSlots.ts');
    const store = tm.testStorage(localStorage);
    const now = Date.now();
    const s = tm.newTestSave('hollow', now);
    s.name = '시험';
    s.gender = 'male';
    s.help.tutorialSeen = true;
    tm.setForm(s, 't4:blood:physical', now);
    s.shared.tradeCoins = 99999;
    s.shared.wanderer.visit = { at: now, runId: 1, tier: 1, stock: [
      { itemId: 'w-ev-reset-10', price: 400, sold: false }, { itemId: 'w-ticket-boss', price: 300, sold: false },
      { itemId: 'w-training-pair', price: 160, sold: false }, { itemId: 'w-ticket-daily', price: 100, sold: false }] };
    slots.writeSlotSave(store, s, 1);
    slots.touchSlot(store, 1, now);
  });
  await page.goto(`${url}?test=1`);
  await wait(1500);
  const cont = page.getByRole('button', { name: '이어하기' });
  if (await cont.count()) await cont.click({ timeout: 5000 });
  await wait(2500);
  for (let i = 0; i < 4; i++) await page.getByRole('button', { name: /^(확인|닫기|건너뛰기)$/ }).first().click({ timeout: 300 }).catch(() => {});
}

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const srv = await startServer();
  const browser = await chromium.launch();
  const proof = { shots: [], errors: [], facts: {} };
  const page = await browser.newPage(PC);
  page.on('pageerror', (e) => proof.errors.push(e.message));
  try {
    await seed(page, srv.url);
    await page.goto(`${srv.url}?test=1`); await wait(1200);
    await page.getByRole('button', { name: '이어하기' }).first().click().catch(() => {}); await wait(2200);
    await page.locator('.bha-prop--outside').first().click(); await wait(900);
    await page.locator('.bha-worldmap [data-place="tower"]').first().click(); await wait(1200);
    for (const tab of ['요일던전', '보스전']) {
      await page.locator('[data-sdg-tabs] button').filter({ hasText: tab }).first().click(); await wait(900);
      proof.facts[tab] = await page.evaluate(() => document.querySelector('.bha-sdg__left')?.textContent.replace(/\s+/g, ' ').trim());
    }
    await page.locator('[data-sdg-tabs] button').filter({ hasText: '요일던전' }).first().click(); await wait(900);
    await page.screenshot({ path: path.join(OUT, '01-daily-ticket-line.png') }); proof.shots.push('01-daily-ticket-line.png');
  } catch (e) { proof.errors.push(String(e.message).split('\n')[0]); }
  finally {
    await browser.close(); srv.close?.();
    fs.writeFileSync(path.join(OUT, 'proof.json'), JSON.stringify(proof, null, 2));
    console.log(JSON.stringify(proof, null, 1));
    process.exit(0);
  }
})();
