// C.924 테스트 모드 무기 형태 변경 캡처 (1배, 844×390 + 796×384 터치): 무기 탭 [무기 형태 변경] · 형태 변경 창 · 바꾼 칼. 저장 = docs/captures/c924/
// 실행: node scripts/c923-proof.cjs
const path = require('node:path');
const fs = require('node:fs');
const { chromium } = require('playwright');
const { startServer } = require('./c276-proof.cjs');

const OUT = path.resolve(__dirname, '../docs/captures/c924');
fs.mkdirSync(OUT, { recursive: true });
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const VIEW = {
  pc: { viewport: { width: 844, height: 390 }, deviceScaleFactor: 1 },
  ph: { viewport: { width: 796, height: 384 }, deviceScaleFactor: 1, isMobile: true, hasTouch: true },
};

async function open(page, url, faction, form, look) {
  await page.goto(`${url}?test=1`);
  await page.evaluate(() => localStorage.clear());
  await page.evaluate(async ({ faction, form, look }) => {
    const tm = await import('/src/engine/testMode.ts');
    const slots = await import('/src/saveSlots.ts');
    const store = tm.testStorage(localStorage);
    const now = Date.now();
    const s = tm.newTestSave(faction, now);
    s.name = '시험'; s.gender = 'male'; s.help.tutorialSeen = true;
    tm.setForm(s, form, now);
    slots.writeSlotSave(store, s, 1); slots.touchSlot(store, 1, now);
    if (look) tm.saveTestConfig(localStorage, { speed: 1, weaponLook: look });
  }, { faction, form, look });
  await page.goto(`${url}?test=1`); await wait(1500);
  await page.getByRole('button', { name: '이어하기' }).click({ timeout: 5000 }); await wait(2500);
  for (let i = 0; i < 4; i++) await page.getByRole('button', { name: /^(확인|닫기|건너뛰기)$/ }).first().click({ timeout: 300 }).catch(() => {});
  await page.getByRole('button', { name: '가방' }).first().click({ timeout: 4000 }); await wait(700);
  await page.locator('.bha-chest-page .bha-lcdpage__aside [role="tab"]', { hasText: '무기' }).first().click(); await wait(1200);
}
const info = (page) => page.evaluate(() => ({
  layers: [...document.querySelectorAll('.bha-wpfield .bha-wpsword > img')].map((i) => `${i.dataset.art}${i.dataset.run ? `[${i.dataset.run}]` : ''}${i.dataset.part ? `@${i.style.left},${i.style.top}` : ''}`),
  rows: [...document.querySelectorAll('.bha-wplook__row')].map((r) => `${r.dataset.part}=${r.querySelector('.bha-wplook__name')?.dataset.id}`),
}));

(async () => {
  const srv = await startServer();
  const browser = await chromium.launch();
  const errors = [];
  try {
    for (const [v, faction, form] of [['pc', 'shinigami', 't4:water:physical'], ['ph', 'hollow', 't4:water:physical']]) {
      const page = await browser.newPage(VIEW[v]);
      page.on('pageerror', (e) => errors.push(e.message));
      await open(page, srv.url, faction, form, null);
      await page.screenshot({ path: path.join(OUT, `${v}-1-weapon-tab.png`) });
      console.log(v, 'tab', JSON.stringify(await info(page)));
      await page.locator('.bha-wplook__open').click(); await wait(900);
      // 칼날 다음 2번 · 코등이 다음 1번 · 손잡이 다음 2번
      const next = (p) => page.locator(`.bha-wplook__row[data-part="${p}"] button`).last().click().then(() => wait(400));
      if (v === 'pc') { await next('blade'); await next('blade'); await next('guard'); await next('handle'); await next('handle'); }
      else { await page.locator('.bha-wplook__row[data-part="blade"] .bha-wplook__name').click(); await wait(500);
        await page.locator('[data-pick="white-samo"]').click(); await wait(400); await next('guard'); await next('guard'); await next('guard'); await next('handle'); }
      await wait(900);
      await page.screenshot({ path: path.join(OUT, `${v}-2-look-dialog.png`) });
      console.log(v, 'dialog', JSON.stringify(await info(page)));
      await page.locator('.bha-wpwin__x').click(); await wait(400);
      await page.reload(); await wait(1200);
      await page.getByRole('button', { name: '이어하기' }).click({ timeout: 5000 }).catch(() => {}); await wait(2000);
      await page.getByRole('button', { name: '가방' }).first().click({ timeout: 4000 }); await wait(700);
      await page.locator('.bha-chest-page .bha-lcdpage__aside [role="tab"]', { hasText: '무기' }).first().click(); await wait(1200);
      await page.screenshot({ path: path.join(OUT, `${v}-3-changed-sword.png`) });
      console.log(v, 'after reload', JSON.stringify(await info(page)));
      await page.close();
    }
  } finally {
    await browser.close(); srv.stop();
    console.log(errors.length ? `오류: ${errors.join(' | ')}` : '페이지 오류 없음');
  }
})();
