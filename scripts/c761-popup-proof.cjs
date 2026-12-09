// C.761 무기 강화 팝업 칼날 그림 캡처 (1배 844×390): 사신 칼날(먹색) · 사신 코등이(그대로) · 호로 칼날(흰). 저장 = docs/captures/c761/
// 실행: node scripts/c761-popup-proof.cjs
const path = require('node:path');
const { chromium } = require('playwright');
const { startServer } = require('./c276-proof.cjs');

const OUT = path.resolve(__dirname, '../docs/captures/c761');
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
/** 예시 상태(L3 시안과 같은 값): 4단계 진화체, 손잡이 +40 · 코등이 +20 · 칼날 +50 · 각인 +40 (100강 눈금)(칸 1 = 레어 각인석) */
const WEAPON = { parts: { handle: 40, guard: 20, blade: 50, engrave: 40 }, engraves: ['eg:aspd:rare'] };

async function open(page, url, faction) {
  await page.goto(`${url}?test=1`);
  await page.evaluate(() => localStorage.clear());
  await page.evaluate(async ({ faction, WEAPON }) => {
    const tm = await import('/src/engine/testMode.ts');
    const slots = await import('/src/saveSlots.ts');
    const store = tm.testStorage(localStorage);
    const now = Date.now();
    const s = tm.newTestSave(faction, now);
    s.name = '시험'; s.gender = 'male'; s.help.tutorialSeen = true;
    tm.setForm(s, 't4:water:physical', now);
    s.weapon = WEAPON;
    s.shared.refineStones = 9; s.shared.tradeCoins = 1240;
    slots.writeSlotSave(store, s, 1); slots.touchSlot(store, 1, now);
  }, { faction, WEAPON });
  await page.goto(`${url}?test=1`); await wait(1500);
  await page.getByRole('button', { name: '이어하기' }).click({ timeout: 5000 }); await wait(2500);
  for (let i = 0; i < 4; i++) await page.getByRole('button', { name: /^(확인|닫기|건너뛰기)$/ }).first().click({ timeout: 300 }).catch(() => {});
  await page.getByRole('button', { name: '가방' }).first().click({ timeout: 4000 }); await wait(700);
  await page.locator('.bha-chest-page .bha-lcdpage__aside [role="tab"]', { hasText: '무기' }).first().click(); await wait(800);
}

(async () => {
  const srv = await startServer();
  const browser = await chromium.launch();
  const errors = [];
  const shot = async (page, name) => { await wait(300); await page.screenshot({ path: path.join(OUT, `${name}.png`) }); console.log('saved', name); };
  try {
    const page = await browser.newPage({ viewport: { width: 844, height: 390 }, deviceScaleFactor: 1 });
    page.on('pageerror', (e) => errors.push(e.message));
    await open(page, srv.url, 'shinigami');
    await page.locator('.bha-wpcard[data-part="blade"]').click();
    await shot(page, '04-blade-popup-shinigami');
    console.log('blade img', await page.evaluate(() => { const i = document.querySelector('.bha-wpzoom__img'); return i ? [i.dataset.art, i.naturalWidth, i.style.width] : null; }));
    await page.locator('.bha-wpwin__x').click(); await wait(200);
    await page.locator('.bha-wpcard[data-part="guard"]').click();
    await shot(page, '05-guard-popup-shinigami');
    await page.close();
    const p2 = await browser.newPage({ viewport: { width: 844, height: 390 }, deviceScaleFactor: 1 });
    p2.on('pageerror', (e) => errors.push(e.message));
    await open(p2, srv.url, 'hollow');
    await p2.locator('.bha-wpcard[data-part="blade"]').click();
    await shot(p2, '06-blade-popup-hollow');
    console.log('blade img', await p2.evaluate(() => { const i = document.querySelector('.bha-wpzoom__img'); return i ? [i.dataset.art, i.naturalWidth, i.style.width] : null; }));
    await p2.close();
  } catch (e) { errors.push(String(e && e.stack || e)); }
  finally { await browser.close(); srv.stop(); }
  if (errors.length) console.log(errors.join('\n'));
  process.exit(0);
})();
