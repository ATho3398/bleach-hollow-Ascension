// C.762 회복 물건 그림 캡처 (1배 844×390): 가방 약 탭 · 상세 창 · 방 [소모품] 빠른 사용 · 장비 탭 소모품 칸 · 우라하라 상점. 저장 = docs/captures/c762/
// 실행: node scripts/c762-proof.cjs
const path = require('node:path');
const fs = require('node:fs');
const { chromium } = require('playwright');
const { startServer } = require('./c276-proof.cjs');

const OUT = path.resolve(__dirname, '../docs/captures/c762');
fs.mkdirSync(OUT, { recursive: true });
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

async function run(browser, url, faction, pre, errors) {
  const page = await browser.newPage({ viewport: { width: 844, height: 390 }, deviceScaleFactor: 1 });
  page.on('pageerror', (e) => errors.push(e.message));
  const shot = async (name) => { await wait(300); await page.screenshot({ path: path.join(OUT, `${pre}-${name}.png`) }); console.log('saved', pre, name); };
  await page.goto(`${url}?test=1`);
  await page.evaluate(() => localStorage.clear());
  await page.evaluate(async (faction) => {
    const tm = await import('/src/engine/testMode.ts');
    const slots = await import('/src/saveSlots.ts');
    const store = tm.testStorage(localStorage);
    const now = Date.now();
    const s = tm.newTestSave(faction, now);
    s.name = '시험'; s.gender = 'male'; s.help.tutorialSeen = true;
    s.nest.hpFraction = 0.3;
    Object.assign(s.shared.items, { 'heal-patch': 3, 'battle-potion': 2, 'heal-salve': 1, 'w-hp-potion': 1 });
    s.shared.battleItem = 'battle-potion';
    slots.writeSlotSave(store, s, 1); slots.touchSlot(store, 1, now);
  }, faction);
  await page.goto(`${url}?test=1`); await wait(1500);
  await page.getByRole('button', { name: '이어하기' }).click({ timeout: 5000 }); await wait(2500);
  for (let i = 0; i < 4; i++) await page.getByRole('button', { name: /^(확인|닫기|건너뛰기)$/ }).first().click({ timeout: 300 }).catch(() => {});
  await page.getByRole('button', { name: /^소모품/ }).last().click(); await wait(700);
  await shot('room-quick-items');
  await page.getByRole('button', { name: /^소모품/ }).last().click(); await wait(400);
  await page.getByRole('button', { name: '가방' }).first().click({ timeout: 4000 }); await wait(700);
  await page.locator('.bha-lcdpage__aside [role="tab"]', { hasText: '소모품' }).first().click(); await wait(600);
  await page.getByRole('tab', { name: /^약/ }).first().click(); await wait(600);
  await shot('bag-heal');
  await page.getByText('중형 회복약', { exact: true }).first().click(); await wait(500);
  await shot('detail-medium');
  await page.keyboard.press('Escape'); await wait(500);
  await page.locator('.bha-lcdpage__aside [role="tab"]', { hasText: '장비' }).first().click().catch(() => {}); await wait(600);
  await shot('equip-slot');
  await page.close();
}

async function shop(browser, url, errors) {
  const page = await browser.newPage({ viewport: { width: 844, height: 390 }, deviceScaleFactor: 1 });
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto(`${url}?test=1`);
  await page.evaluate(() => localStorage.clear());
  await page.evaluate(async () => {
    const tm = await import('/src/engine/testMode.ts');
    const slots = await import('/src/saveSlots.ts');
    const store = tm.testStorage(localStorage);
    const now = Date.now();
    const s = tm.newTestSave('shinigami', now);
    s.name = '시험'; s.gender = 'male'; s.help.tutorialSeen = true;
    Object.assign(s.shared.items, { 'heal-patch': 3, 'battle-potion': 2, 'heal-salve': 1, 'w-hp-potion': 1 });
    for (const k of Object.keys(s.shared.food)) s.shared.food[k] = 0;
    slots.writeSlotSave(store, s, 1); slots.touchSlot(store, 1, now);
  });
  await page.goto(`${url}?test=1`); await wait(1500);
  await page.getByRole('button', { name: '이어하기' }).click({ timeout: 5000 }); await wait(2500);
  for (let i = 0; i < 4; i++) await page.getByRole('button', { name: /^(확인|닫기|건너뛰기)$/ }).first().click({ timeout: 300 }).catch(() => {});
  await page.locator('.bha-prop--outside').first().click(); await wait(900);
  await page.locator('.bha-worldmap [data-place="market"]').first().click(); await wait(2000);
  await page.locator('.bha-market [data-spot="shop"]').first().click(); await wait(1200);
  const tabs = await page.evaluate(() => [...document.querySelectorAll('[role="tab"]')].map((t) => t.textContent.trim()));
  console.log('tabs', JSON.stringify(tabs));
  let n = 7;
  for (const name of [/^판매/]) {
    const t = page.getByRole('tab', { name }).first();
    if (!(await t.count())) continue;
    await t.click(); await wait(700);
    
    await page.screenshot({ path: path.join(OUT, `0${n++}-shop.png`) });
    console.log('shop item arts', await page.locator('img.bha-itemart--item').count());
  }
  await page.close();
}

(async () => {
  const srv = await startServer();
  const browser = await chromium.launch();
  const errors = [];
  try {
    await run(browser, srv.url, 'hollow', 'h', errors);
    await run(browser, srv.url, 'shinigami', 's', errors);
    await shop(browser, srv.url, errors);
  } catch (e) { errors.push(String(e && e.stack || e)); }
  finally { await browser.close(); srv.stop(); }
  console.log(errors.length ? errors.join('\n') : '오류 0');
  process.exit(0);
})();
