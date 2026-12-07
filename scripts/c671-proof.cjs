// C.671 proof (GDD 14-6 v6.398 — 쓰는 법·규칙 덧붙임 줄 정리): 1배 PC 844×390.
// 01 상태 화면 특성 칸 머리 · 02 우라하라 창 · 03 판매 탭 · 04 탑 카드
// 실행: node scripts/c671-proof.cjs [저장 폴더]
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('playwright');
const { startServer } = require('./c276-proof.cjs');

const OUT = path.resolve(process.argv[2] || path.join(__dirname, '..', 'docs/captures/c671'));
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
      { itemId: 'w-med-cure', price: 210, sold: false }, { itemId: 'w-calm', price: 80, sold: false },
      { itemId: 'w-heal-patch', price: 20, sold: false }, { itemId: 'w-wake', price: 60, sold: false }] };
    s.shared.traits = ['sharpen', 'shell'];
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
  const lcd = page.locator('.bha-lcd');
  const shot = async (name) => { await wait(450); await page.screenshot({ path: path.join(OUT, `${name}.png`) }); proof.shots.push(`${name}.png`); };
  const home = async () => { await page.goto(`${srv.url}?test=1`); await wait(1200); await page.getByRole('button', { name: '이어하기' }).first().click().catch(() => {}); await wait(2200); };
  const step = async (label, fn) => { try { await fn(); } catch (e) { proof.errors.push(`${label}: ${String(e.message).split('\n')[0]}`); await page.screenshot({ path: path.join(OUT, `fail-${label}.png`) }).catch(() => {}); } };
  try {
    await seed(page, srv.url);
    await step('status', async () => {
      await page.getByRole('button', { name: '상태' }).first().click({ timeout: 4000 }); await wait(900);
      const box = page.locator('[data-ability-slots]').first();
      await box.scrollIntoViewIfNeeded().catch(() => {});
      proof.facts.traitHead = await page.evaluate(() => document.querySelector('[data-ability-slots] p')?.textContent?.trim());
      await page.mouse.move(842, 388); await wait(500);
      await shot('01-status-trait-slots');
    });
    const toMarket = async () => { await home(); await page.locator('.bha-prop--outside').first().click(); await wait(900); await page.locator('.bha-worldmap [data-place="market"]').first().click(); await wait(2000); };
    await step('wanderer', async () => {
      await toMarket();
      await page.locator('.bha-market [data-spot="wanderer"]').first().click(); await wait(1200);
      proof.facts.wandererNote = await page.evaluate(() => document.querySelector('.bha-shop__note')?.textContent?.trim() ?? null);
      await shot('02-wanderer');
      await lcd.locator('[role="tab"]', { hasText: '판매' }).first().click(); await wait(600);
      proof.facts.sellNote = await page.evaluate(() => document.querySelector('.bha-shop__note')?.textContent?.trim() ?? null);
      await shot('03-sell-tab');
    });
    await step('tower', async () => {
      await home(); await page.locator('.bha-prop--outside').first().click(); await wait(900);
      await page.locator('.bha-worldmap [data-place="tower"]').first().click(); await wait(1200);
      await page.locator('[data-sdg-tabs] button').filter({ hasText: '탑' }).first().click(); await wait(900);
      await shot('04-tower');
    });
  } finally {
    await browser.close(); srv.close?.();
    fs.writeFileSync(path.join(OUT, 'proof.json'), JSON.stringify(proof, null, 2));
    console.log(JSON.stringify(proof, null, 1));
    process.exit(0);
  }
})();
