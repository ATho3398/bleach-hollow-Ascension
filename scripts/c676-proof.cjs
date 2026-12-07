// C.676 proof (GDD 5절 v6.403 — 우라하라 정해진 책·각인석 · 품목 설명 = 효과 한 줄 + 괄호 제한): 1배 PC 844×390.
// 01 우라하라 목록 · 02 노력치 책 상세 · 03 각인석 상세 · 04 가방 기타 책 상세 · 05 가방 각인석 상세
// 실행: node scripts/c676-proof.cjs [저장 폴더]
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('playwright');
const { startServer } = require('./c276-proof.cjs');

const OUT = path.resolve(process.argv[2] || path.join(__dirname, '..', 'docs/captures/c676'));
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
      { itemId: 'w-ev-book-atk', price: 1200, sold: false }, { itemId: 'w-engrave-int-epic', price: 900, sold: false },
      { itemId: 'w-calm', price: 80, sold: false }, { itemId: 'w-ev-reset-10', price: 400, sold: false }] };
    s.shared.items['ev-book-atk'] = 2;
    s.shared.engraves = { ...(s.shared.engraves ?? {}), 'eg:aspd:rare': 1 };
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
  const home = async () => { await page.goto(`${srv.url}?test=1`); await wait(1200); await page.getByRole('button', { name: '이어하기' }).first().click().catch(() => {}); await wait(2200); };
  const step = async (label, fn) => { try { await fn(); } catch (e) { proof.errors.push(`${label}: ${String(e.message).split('\n')[0]}`); } };
  try {
    await seed(page, srv.url);
    await step('wanderer', async () => {
      await page.locator('.bha-prop--outside').first().click(); await wait(900);
      await page.locator('.bha-worldmap [data-place="market"]').first().click(); await wait(2000);
      await page.locator('.bha-market [data-spot="wanderer"]').first().click(); await wait(1200);
      proof.facts.cards = await page.evaluate(() => [...document.querySelectorAll('.bha-itemcard')].map((c) => c.innerText.replace(/\s+/g, ' ').trim()));
      await shot('01-wanderer');
      await lcd.locator('.bha-itemcard[data-item="w-ev-book-atk"]').first().click(); await wait(600);
      proof.facts.book = await dlg(); await shot('02-wanderer-book');
      await page.keyboard.press('Escape'); await wait(300);
      await lcd.locator('.bha-itemcard[data-item="w-engrave-int-epic"]').first().click(); await wait(600);
      proof.facts.engrave = await dlg(); await shot('03-wanderer-engrave');
    });
    await step('bag', async () => {
      await home();
      await page.getByRole('button', { name: '가방' }).first().click({ timeout: 4000 }); await wait(700);
      await page.locator('.bha-chest-page [role="tab"]', { hasText: '기타' }).first().click(); await wait(600);
      await page.locator('.bha-itemcard[data-item="ev-book-atk"]').first().click(); await wait(600);
      proof.facts.bagBook = await dlg(); await shot('04-bag-book');
      await page.keyboard.press('Escape'); await wait(300);
      await page.locator('.bha-itemcard[data-item="eg:aspd:rare"]').first().click(); await wait(600);
      proof.facts.bagEngrave = await dlg(); await shot('05-bag-engrave');
    });
  } finally {
    await browser.close(); srv.close?.();
    fs.writeFileSync(path.join(OUT, 'proof.json'), JSON.stringify(proof, null, 2));
    console.log(JSON.stringify(proof, null, 1));
    process.exit(0);
  }
})();
