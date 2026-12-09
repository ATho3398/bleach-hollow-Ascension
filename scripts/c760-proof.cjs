// C.760 방에서 회복 물건 쓰기 캡처 (1배 844×390): 방 체력 30% → 가방 소모품 목록(새 이름) → 대형 회복약 상세 [사용] → 방 체력 80% → 가득이면 흐림. 저장 = docs/captures/c760/
// 실행: node scripts/c760-proof.cjs
const path = require('node:path');
const fs = require('node:fs');
const { chromium } = require('playwright');
const { startServer } = require('./c276-proof.cjs');

const OUT = path.resolve(__dirname, '../docs/captures/c760');
fs.mkdirSync(OUT, { recursive: true });
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

(async () => {
  const srv = await startServer();
  const browser = await chromium.launch();
  const errors = [];
  try {
    const page = await browser.newPage({ viewport: { width: 844, height: 390 }, deviceScaleFactor: 1 });
    page.on('pageerror', (e) => errors.push(e.message));
    const shot = async (name) => { await wait(300); await page.screenshot({ path: path.join(OUT, `${name}.png`) }); console.log('saved', name); };
    const url = srv.url;
    await page.goto(`${url}?test=1`);
    await page.evaluate(() => localStorage.clear());
    await page.evaluate(async () => {
      const tm = await import('/src/engine/testMode.ts');
      const slots = await import('/src/saveSlots.ts');
      const store = tm.testStorage(localStorage);
      const now = Date.now();
      const s = tm.newTestSave('hollow', now);
      s.name = '시험'; s.gender = 'male'; s.help.tutorialSeen = true;
      s.nest.hpFraction = 0.3;
      Object.assign(s.shared.items, { 'heal-patch': 3, 'battle-potion': 2, 'heal-salve': 1, 'w-hp-potion': 1 });
      slots.writeSlotSave(store, s, 1); slots.touchSlot(store, 1, now);
    });
    await page.goto(`${url}?test=1`); await wait(1500);
    await page.getByRole('button', { name: '이어하기' }).click({ timeout: 5000 }); await wait(2500);
    for (let i = 0; i < 4; i++) await page.getByRole('button', { name: /^(확인|닫기|건너뛰기)$/ }).first().click({ timeout: 300 }).catch(() => {});
    await shot('01-room-before-hp30');
    await page.getByRole('button', { name: '가방' }).first().click({ timeout: 4000 }); await wait(700);
    await page.locator('.bha-lcdpage__aside [role="tab"]', { hasText: '소모품' }).first().click(); await wait(600);
    await page.getByRole('tab', { name: /^약/ }).first().click(); await wait(600);
    await shot('02-bag-heal-names');
    await page.getByText('대형 회복약', { exact: true }).first().click(); await wait(500);
    await shot('03-detail-large-use');
    await page.getByRole('button', { name: '사용', exact: true }).last().click(); await wait(1200);
    await shot('04-bag-after-use');
    await wait(2200);
    await page.keyboard.press('Escape'); await wait(1000);
    await shot('05-room-after-hp80');
    await page.getByRole('button', { name: /^소모품/ }).last().click(); await wait(700);
    await shot('06-room-quick-items');
    await page.close();
  } catch (e) { errors.push(String(e && e.stack || e)); }
  finally { await browser.close(); srv.stop(); }
  if (errors.length) console.log(errors.join('\n'));
  process.exit(0);
})();
