// C.662 proof (GDD 5절·6-16 v6.389 — 사용자 2026-12-05 상점 개편 1차): 1배 PC 844×390. 시계 = 월요일(요일던전 잠김 문구가 보이게).
// 01 소모품 상점(기타 탭 없음) · 02 가챠 상점(타일 뽑기·특성 뽑기) · 03 특성 뽑기 상세 · 04 우라하라(초기화권·입장권·수련권) · 05 판매 탭 · 06 요일던전 '플레이 가능'
// 실행: node scripts/c662-proof.cjs [저장 폴더]
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('playwright');
const { startServer } = require('./c276-proof.cjs');

const OUT = path.resolve(process.argv[2] || path.join(__dirname, '..', 'docs/captures/c662'));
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
  const lcd = page.locator('.bha-lcd');
  const shot = async (name) => { await wait(450); await page.screenshot({ path: path.join(OUT, `${name}.png`) }); proof.shots.push(`${name}.png`); };
  const facts = (k) => page.evaluate(() => ({ tabs: [...document.querySelectorAll('.bha-lcd [role="tab"]')].map((t) => t.textContent.trim()), cards: [...document.querySelectorAll('.bha-itemcard')].map((c) => c.innerText.replace(/\s+/g, ' ').trim()), title: document.querySelector('.bha-lcd h1, .bha-lcdhead__title, .bha-viewtitle')?.textContent?.trim() })).then((f) => { proof.facts[k] = f; });
  const step = async (label, fn) => { try { await fn(); } catch (e) { proof.errors.push(`${label}: ${String(e.message).split('\n')[0]}`); await page.screenshot({ path: path.join(OUT, `fail-${label}.png`) }).catch(() => {}); } };
  const toMarket = async () => {
    await page.goto(`${srv.url}?test=1`); await wait(1200);
    await page.getByRole('button', { name: '이어하기' }).first().click().catch(() => {}); await wait(2200);
    await page.locator('.bha-prop--outside').first().click(); await wait(900);
    await page.locator('.bha-worldmap [data-place="market"]').first().click(); await wait(2000);
  };
  try {
    await seed(page, srv.url);
    await step('shop', async () => {
      await toMarket();
      await page.locator('.bha-market [data-spot="shop"]').first().click(); await wait(900);
      await facts('consumable'); await shot('01-consumable-shop');
    });
    await step('gacha', async () => {
      await toMarket();
      await page.locator('.bha-market [data-spot="traitShop"]').first().click(); await wait(900);
      await facts('gacha'); await shot('02-gacha-shop');
      await lcd.locator('.bha-itemcard[data-item="gacha-trait"]').first().click(); await wait(600);
      proof.facts.traitDrawDetail = await page.evaluate(() => document.querySelector('.bha-itemdialog')?.innerText ?? null);
      await shot('03-trait-draw-detail');
      await page.keyboard.press('Escape'); await wait(300);
      await lcd.locator('[role="tab"]', { hasText: '판매' }).first().click(); await wait(600);
      await facts('sell'); await shot('05-sell-tab');
    });
    await step('wanderer', async () => {
      await toMarket();
      await page.locator('.bha-market [data-spot="wanderer"]').first().click(); await wait(1200);
      await facts('wanderer'); await shot('04-wanderer');
    });
    await step('daily', async () => {
      await page.goto(`${srv.url}?test=1`); await wait(1200);
      await page.getByRole('button', { name: '이어하기' }).first().click().catch(() => {}); await wait(2200);
      await page.locator('.bha-prop--outside').first().click(); await wait(900);
      await page.locator('.bha-worldmap [data-place="tower"]').first().click(); await wait(1200);
      await page.locator('[data-sdg-tabs] button').filter({ hasText: '요일던전' }).first().click(); await wait(900);
      proof.facts.daily = await page.evaluate(() => [...document.querySelectorAll('.bha-sdg__item')].map((b) => `${b.classList.contains('is-locked') ? '🔒' : ''}${b.textContent.replace(/\s+/g, ' ').trim()}`));
      const locked = page.locator('.bha-sdg__item.is-locked').first();
      if (await locked.count()) { await locked.click(); await wait(500); }
      proof.facts.dailyStage = await page.evaluate(() => document.querySelector('.bha-sdg__stage')?.textContent.replace(/\s+/g, ' ').trim().slice(0, 200));
      await shot('06-daily-dungeon');
    });
  } finally {
    await browser.close(); srv.close?.();
    fs.writeFileSync(path.join(OUT, 'proof.json'), JSON.stringify(proof, null, 2));
    console.log(JSON.stringify(proof, null, 1).slice(0, 5000));
    process.exit(0);
  }
})();
