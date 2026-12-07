// C.681 proof (GDD 5-5·9-2 v6.409 — 우라하라 7칸 좌우 스크롤·설계도·대장장이 설계도 제작·교환): 1배 PC 844×390.
// 실행: node scripts/c681-proof.cjs [저장 폴더]
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('playwright');
const { startServer } = require('./c276-proof.cjs');

const OUT = path.resolve(process.argv[2] || path.join(__dirname, '..', 'docs/captures/c681'));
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
    s.shared.wanderer.visit = { at: now, runId: 1, tier: 4, stock: ['w-bp-lg-ouken', 'w-bp-armor-def', 'w-ev-reset-10', 'w-bp-acc-el-water', 'w-refine-10', 'w-ev-book-atk', 'w-bp-acc-el-water'].map((itemId) => ({ itemId, price: 500, sold: false })) };
    s.evolution.ascended = true; s.shared.unlocks.smith = 0;
    for (const b of ['bp:legend:lg-ouken', 'bp:legend:lg-kenseikan', 'bp:legend:lg-medallion']) s.shared.items[b] = 1;
    s.shared.items['bp:armor:def'] = 1;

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
  const shot = async (name) => { await wait(450); await page.mouse.move(842, 388); await page.screenshot({ path: path.join(OUT, `${name}.png`) }); proof.shots.push(`${name}.png`); };
  const dlg = () => page.evaluate(() => document.querySelector('.bha-itemdialog')?.innerText ?? null);
  const toMarket = async () => { await page.goto(`${srv.url}?test=1`); await wait(1200); await page.getByRole('button', { name: '이어하기' }).first().click().catch(() => {}); await wait(2200); await page.locator('.bha-prop--outside').first().click(); await wait(900); await page.locator('.bha-worldmap [data-place="market"]').first().click(); await wait(2000); };
  const step = async (label, fn) => { try { await fn(); } catch (e) { proof.errors.push(`${label}: ${String(e.message).split('\n')[0]}`); } };
  try {
    await seed(page, srv.url);
    await step('wanderer', async () => {
      await page.locator('.bha-prop--outside').first().click(); await wait(900);
      await page.locator('.bha-worldmap [data-place="market"]').first().click(); await wait(2000);
      await page.locator('.bha-market [data-spot="wanderer"]').first().click(); await wait(1200);
      proof.facts.grid = await page.evaluate(() => { const g = document.querySelector('.bha-shop .bha-itemgrid'); return g ? { scrollW: g.scrollWidth, clientW: g.clientWidth, cards: g.querySelectorAll('.bha-itemcard').length, names: [...g.querySelectorAll('.bha-itemcard__name')].map((n) => n.textContent) } : null; });
      await shot('01-wanderer-scroll-start');
      await page.evaluate(() => { const g = document.querySelector('.bha-shop .bha-itemgrid'); g.scrollLeft = g.scrollWidth; });
      await shot('02-wanderer-scroll-end');
      await page.evaluate(() => { const g = document.querySelector('.bha-shop .bha-itemgrid'); g.scrollLeft = 0; });
      await wait(300);
      await lcd.locator('.bha-itemcard[data-item="w-bp-lg-ouken"]').first().click(); await wait(600);
      proof.facts.legendBp = await dlg(); await shot('03-legend-blueprint-detail');
    });
    await step('smith', async () => {
      await toMarket();
      await page.locator('.bha-market [data-spot="smith"]').first().click(); await wait(1200);
      await page.evaluate(() => { const g = document.querySelector('.bha-itemgrid'); if (g) g.scrollTop = g.scrollHeight; });
      await shot('04-smith-gear-tab');
      await lcd.locator('.bha-itemcard[data-item="bp-exchange"]').first().click(); await wait(600);
      proof.facts.exchange1 = await page.evaluate(() => document.querySelector('.bha-pick, .bha-modal')?.innerText ?? null);
      await shot('05-blueprint-exchange-pick');
    });
  } finally {
    await browser.close(); srv.close?.();
    fs.writeFileSync(path.join(OUT, 'proof.json'), JSON.stringify(proof, null, 2));
    console.log(JSON.stringify(proof, null, 1));
    process.exit(0);
  }
})();
