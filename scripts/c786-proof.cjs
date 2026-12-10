// C.786 무기 부위 그림 반짝 확인 (1배): 사신·호로 × 손잡이·코등이 팝업 확대 칸을 0.4초 간격 7장 찍어 장끼리 픽셀이 바뀌는지(반짝 지나감) 비교.
// 손잡이 = 7장 모두 같아야(반짝 0) · 코등이 = 바뀌는 장이 있어야. 저장 = docs/captures/c786/ (각 3장 + 비교 결과 proof.json)
// 실행: node scripts/c786-proof.cjs
const path = require('node:path');
const { chromium } = require('playwright');
const { startServer } = require('./c276-proof.cjs');

const OUT = path.resolve(__dirname, '../docs/captures/c786');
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
  const fs = require('node:fs');
  const srv = await startServer();
  const browser = await chromium.launch();
  const errors = [];
  const proof = {};
  try {
    for (const faction of ['shinigami', 'hollow']) {
      const page = await browser.newPage({ viewport: { width: 844, height: 390 }, deviceScaleFactor: 1 });
      page.on('pageerror', (e) => errors.push(e.message));
      await open(page, srv.url, faction);
      for (const part of ['handle', 'guard']) {
        await page.locator(`.bha-wpcard[data-part="${part}"]`).click();
        await page.waitForFunction(() => { const i = document.querySelector('.bha-wpzoom__img'); return i && i.complete && i.naturalWidth > 0; });
        const zoom = page.locator('.bha-wpzoom');
        const shots = [];
        for (let k = 0; k < 7; k++) { shots.push(await zoom.screenshot()); await wait(400); }
        const changed = shots.slice(1).filter((b, k) => !b.equals(shots[k])).length;
        proof[`${faction}-${part}`] = { art: await page.evaluate(() => document.querySelector('.bha-wpzoom__img').dataset.art), glint: await page.evaluate(() => document.querySelector('.bha-wpzoom__img').dataset.glint), framesChanged: changed };
        [0, 2, 4].forEach((k, j) => fs.writeFileSync(path.join(OUT, `${faction}-${part}-${j + 1}.png`), shots[k]));
        await page.locator('.bha-wpwin__x').click(); await wait(200);
      }
      await page.close();
    }
  } catch (e) { errors.push(String(e && e.stack || e)); }
  finally { await browser.close(); srv.stop(); }
  proof.errors = errors;
  fs.writeFileSync(path.join(OUT, 'proof.json'), JSON.stringify(proof, null, 1) + '\n');
  console.log(JSON.stringify(proof));
  process.exit(0);
})();
