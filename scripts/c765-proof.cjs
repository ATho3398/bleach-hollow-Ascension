// C.765 게임 화면 '임시' 표시 없음 캡처 (1배 844×390, 테스트 모드 ?test=1 — 옛 '임시' 태그가 보이던 모드): 01 상점 · 02 설정 정보 · 03 블록 장착(특성 설명). 저장 = docs/captures/c765/
// 실행: node scripts/c761-proof.cjs — 각 화면 본문 글의 '임시' 개수도 찍는다
const path = require('node:path');
const fs = require('node:fs');
const { chromium } = require('playwright');
const { startServer } = require('./c276-proof.cjs');

const OUT = path.resolve(__dirname, '../docs/captures/c765');
fs.mkdirSync(OUT, { recursive: true });
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

(async () => {
  const srv = await startServer();
  const browser = await chromium.launch();
  const errors = [];
  try {
    const page = await browser.newPage({ viewport: { width: 844, height: 390 }, deviceScaleFactor: 1 });
    page.on('pageerror', (e) => errors.push(e.message));
    const shot = async (name) => {
      await wait(400);
      const n = await page.evaluate(() => (document.body.innerText.match(/임시/g) || []).length);
      await page.screenshot({ path: path.join(OUT, `${name}.png`) });
      console.log('saved', name, "'임시' 글자 수 =", n);
    };
    const url = srv.url;
    const seed = async () => {
      await page.goto(`${url}?test=1`);
      await page.evaluate(() => localStorage.clear());
      await page.evaluate(async () => {
        const tm = await import('/src/engine/testMode.ts');
        const slots = await import('/src/saveSlots.ts');
        const store = tm.testStorage(localStorage);
        const now = Date.now();
        const s = tm.newTestSave('hollow', now);
        s.name = '시험'; s.gender = 'male'; s.help.tutorialSeen = true;
        tm.setForm(s, 't4:blood:physical', now);
        slots.writeSlotSave(store, s, 1); slots.touchSlot(store, 1, now);
      });
      await page.goto(`${url}?test=1`); await wait(1500);
      await page.getByRole('button', { name: '이어하기' }).click({ timeout: 5000 }); await wait(2500);
      for (let i = 0; i < 4; i++) await page.getByRole('button', { name: /^(확인|닫기|건너뛰기)$/ }).first().click({ timeout: 300 }).catch(() => {});
    };
    // 01 상점
    await seed();
    await page.locator('.bha-prop--outside').first().click(); await wait(900);
    await page.locator('.bha-worldmap [data-place="market"]').first().click(); await wait(1500);
    await page.locator('.bha-market [data-spot="shop"]').first().click(); await wait(1500);
    await shot('01-shop');
    // 02 설정 정보
    await seed();
    await page.getByRole('button', { name: '더보기' }).first().click(); await wait(500);
    await page.locator('.bha-homedock__tray').getByRole('button', { name: '설정' }).first().click(); await wait(900);
    await page.locator('.bha-settings__tabs [role="tab"]').last().click().catch(() => {}); await wait(600);
    await page.getByText('정보', { exact: true }).first().scrollIntoViewIfNeeded().catch(() => {});
    await shot('02-settings-info');
    // 03 블록 장착
    await seed();
    await page.getByRole('button', { name: '가방' }).first().click({ timeout: 4000 }); await wait(700);
    await page.locator('.bha-lcdpage__aside [role="tab"]', { hasText: '슬롯' }).first().click().catch(() => {}); await wait(700);
    await shot('03-build-slots');
    await page.close();
  } catch (e) { errors.push(String(e && e.stack || e)); }
  finally { await browser.close(); srv.stop(); }
  if (errors.length) console.log(errors.join('\n'));
  process.exit(0);
})();
