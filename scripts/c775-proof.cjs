// C.775 무기 일괄 강화 캡처 (1배 844×390): 부위 팝업 [일괄 강화] · 일괄 강화 창(사신·호로) · 재료 부족 상한 · 강화 후 팝업. 저장 = docs/captures/c775/
// 실행: node scripts/c775-proof.cjs
const path = require('node:path');
const { chromium } = require('playwright');
const { startServer } = require('./c276-proof.cjs');

const OUT = path.resolve(__dirname, '../docs/captures/c775');
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
/** 예시 상태(L3 시안과 같은 값): 4단계 진화체, 손잡이 +40 · 코등이 +20 · 칼날 +50 · 각인 +40 (100강 눈금)(칸 1 = 레어 각인석) */
const WEAPON = { parts: { handle: 40, guard: 20, blade: 50, engrave: 40 }, engraves: ['eg:aspd:rare'] };

async function open(page, url, faction, gold, stones) {
  await page.goto(`${url}?test=1`);
  await page.evaluate(() => localStorage.clear());
  await page.evaluate(async ({ faction, WEAPON, gold, stones }) => {
    const tm = await import('/src/engine/testMode.ts');
    const slots = await import('/src/saveSlots.ts');
    const store = tm.testStorage(localStorage);
    const now = Date.now();
    const s = tm.newTestSave(faction, now);
    s.name = '시험'; s.gender = 'male'; s.help.tutorialSeen = true;
    tm.setForm(s, 't4:water:physical', now);
    s.weapon = WEAPON;
    s.shared.refineStones = stones; s.shared.tradeCoins = gold;
    slots.writeSlotSave(store, s, 1); slots.touchSlot(store, 1, now);
  }, { faction, WEAPON, gold, stones });
  await page.goto(`${url}?test=1`); await wait(1500);
  await page.getByRole('button', { name: '이어하기' }).click({ timeout: 5000 }); await wait(2500);
  for (let i = 0; i < 4; i++) await page.getByRole('button', { name: /^(확인|닫기|건너뛰기)$/ }).first().click({ timeout: 300 }).catch(() => {});
  await page.getByRole('button', { name: '가방' }).first().click({ timeout: 4000 }); await wait(700);
  await page.locator('.bha-chest-page .bha-lcdpage__aside [role="tab"]', { hasText: '무기' }).first().click(); await wait(800);
}

const hold = async (page, sel, ms) => {
  const b = await page.locator(sel).boundingBox();
  await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2);
  await page.mouse.down(); await wait(ms); await page.mouse.up(); await wait(150);
};
(async () => {
  const srv = await startServer();
  const browser = await chromium.launch();
  const errors = [];
  const shot = (page, name) => page.screenshot({ path: path.join(OUT, name) });
  try {
    // 사신: 넉넉 — 칼날 팝업 버튼 · 창(▶ 1.6초 누름) · [강화] 뒤 팝업
    let page = await browser.newPage({ viewport: { width: 844, height: 390 }, deviceScaleFactor: 1 });
    page.on('pageerror', (e) => errors.push(e.message));
    await open(page, srv.url, 'shinigami', 98630, 60);
    await page.locator('.bha-wpcard[data-part="blade"]').click(); await wait(800);
    await shot(page, '01-blade-popup-buttons-shinigami.png');
    await page.locator('[data-act="weapon-enhance-bulk"]').click(); await wait(400);
    await hold(page, '[data-bulk-inc]', 1600);
    console.log('사신 목표', await page.locator('.bha-bulk__num').getAttribute('data-target'));
    await shot(page, '02-bulk-dialog-shinigami.png');
    await page.locator('[data-act="bulk-enhance"]').click(); await wait(600);
    await shot(page, '03-after-bulk-popup-shinigami.png');
    console.log('사신 칼날', await page.locator('.bha-wpinfo').getAttribute('data-level'));
    await page.close();
    // 호로: 각인 +40, 골드 1240·재료 9 — 창 · ▶ 끝까지 눌러 상한(재료 부족) + 각인 칸 열림
    page = await browser.newPage({ viewport: { width: 844, height: 390 }, deviceScaleFactor: 1 });
    page.on('pageerror', (e) => errors.push(e.message));
    await open(page, srv.url, 'hollow', 1240, 9);
    await page.locator('.bha-wpcard[data-part="engrave"]').click(); await wait(800);
    await page.locator('[data-act="weapon-enhance-bulk"]').click(); await wait(400);
    await shot(page, '04-bulk-dialog-hollow.png');
    await hold(page, '[data-bulk-inc]', 4000);
    console.log('호로 목표(상한)', await page.locator('.bha-bulk__num').getAttribute('data-target'), await page.locator('[data-bulk-inc]').isDisabled());
    await shot(page, '05-bulk-capped-hollow.png');
    await page.close();
  } catch (e) { errors.push(String(e && e.stack || e)); }
  finally { await browser.close(); srv.stop(); }
  console.log(errors.length ? errors.join('\n') : '오류 0');
  process.exit(0);
})();
