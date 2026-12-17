// C.771 무기 강화 팝업 연출 캡처 (1배 844×390): 코등이 팝업 반짝 순간(광택 띠 지나가는 중) · 손잡이 팝업(정지) × 사신·호로. 저장 = docs/captures/c771/
// 실행: node scripts/c771-proof.cjs
const path = require('node:path');
const { chromium } = require('playwright');
const { startServer } = require('./c276-proof.cjs');

const OUT = path.resolve(__dirname, '../docs/captures/c771');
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
  let n = 1;
  try {
    for (const faction of ['shinigami', 'hollow']) {
      const page = await browser.newPage({ viewport: { width: 844, height: 390 }, deviceScaleFactor: 1 });
      page.on('pageerror', (e) => errors.push(e.message));
      await open(page, srv.url, faction);
      await page.locator('.bha-wpcard[data-part="guard"]').click();
      // 광택 띠 = 그림 0.3~1.5초 — 그림이 뜬 뒤 0.75초(띠가 코등이 가운데쯤)
      await page.waitForFunction(() => { const i = document.querySelector('.bha-wpzoom__img'); return i && i.complete && i.naturalWidth > 0; });
      await wait(750);
      await page.screenshot({ path: path.join(OUT, `${String(n++).padStart(2, '0')}-guard-popup-glint-${faction}.png`) });
      await page.locator('.bha-wpwin__x').click(); await wait(200);
      await page.locator('.bha-wpcard[data-part="handle"]').click(); await wait(800);
      await page.screenshot({ path: path.join(OUT, `${String(n++).padStart(2, '0')}-handle-popup-${faction}.png`) });
      await page.close();
    }
  } catch (e) { errors.push(String(e && e.stack || e)); }
  finally { await browser.close(); srv.stop(); }
  console.log(errors.length ? errors.join('\n') : '오류 0');
  process.exit(0);
})();
