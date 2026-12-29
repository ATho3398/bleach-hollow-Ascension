// C.990 진화체마다 코등이·손잡이 캡처 (1배 844×390): 무기 탭 메인 칼 + 코등이·손잡이 강화 팝업. 저장 = docs/captures/c990/
// 실행: node scripts/c990-proof.cjs
const path = require('node:path');
const fs = require('node:fs');
const { chromium } = require('playwright');
const { startServer } = require('./c276-proof.cjs');

const OUT = path.resolve(__dirname, '../docs/captures/c990');
fs.mkdirSync(OUT, { recursive: true });
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const WEAPON = { parts: { handle: 40, guard: 20, blade: 50, engrave: 40 }, engraves: ['eg:aspd:rare'] };
/** [이름, 종족, 진화체, 칼날 팝업도 찍나] */
const CASES = [
  ['01-shinigami-void', 'shinigami', 'h4:void', true],
  ['04-hollow-void', 'hollow', 'h4:void', true],
  ['07-shinigami-fire-physical', 'shinigami', 't4:fire:physical', false],
  ['08-hollow-fire-physical', 'hollow', 't4:fire:physical', false],
  ['09-hollow-poison', 'hollow', 't4:poison:special', true],
];

async function open(page, url, faction, form) {
  await page.goto(`${url}?test=1`);
  await page.evaluate(() => localStorage.clear());
  await page.evaluate(async ({ faction, form, WEAPON }) => {
    const tm = await import('/src/engine/testMode.ts');
    const slots = await import('/src/saveSlots.ts');
    const store = tm.testStorage(localStorage);
    const now = Date.now();
    const s = tm.newTestSave(faction, now);
    s.name = '시험'; s.gender = 'male'; s.help.tutorialSeen = true;
    tm.setForm(s, form, now);
    s.weapon = WEAPON;
    slots.writeSlotSave(store, s, 1); slots.touchSlot(store, 1, now);
  }, { faction, form, WEAPON });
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
  try {
    for (const [name, faction, form, popup] of CASES) {
      const page = await browser.newPage({ viewport: { width: 844, height: 390 }, deviceScaleFactor: 1 });
      page.on('pageerror', (e) => errors.push(e.message));
      await open(page, srv.url, faction, form);
      await wait(1200);
      await page.screenshot({ path: path.join(OUT, `${name}.png`) });
      const m = await page.evaluate(() => {
        const s = document.querySelector('.bha-wpsword'), i = document.querySelector('.bha-wpsword__img'), f = document.querySelector('.bha-wpfield');
        return { art: i?.dataset.art, scale: s?.dataset.scale, axis: f?.dataset.axis, field: f?.getBoundingClientRect().height, img: i && [i.naturalWidth, i.naturalHeight, Math.round(i.getBoundingClientRect().height)] };
      });
      console.log(name, JSON.stringify(m));
      if (popup) {
        for (const [k, part] of [[1, 'guard'], [2, 'handle']]) {
          await page.locator(`.bha-wpcard[data-part="${part}"]`).click(); await wait(1500);
          await page.screenshot({ path: path.join(OUT, `${name.replace(/^(\d+)/, (d) => String(+d + k).padStart(2, '0'))}-${part}.png`) });
          console.log(' ', part, await page.evaluate(() => document.querySelector('.bha-wpzoom__img')?.dataset.art));
          await page.keyboard.press('Escape'); await wait(500);
          await page.getByRole('button', { name: /^(닫기|확인)$/ }).first().click({ timeout: 500 }).catch(() => {}); await wait(400);
        }
      }
      await page.close();
    }
  } finally {
    await browser.close(); srv.stop();
    console.log(errors.length ? `오류: ${errors.join(' | ')}` : '페이지 오류 없음');
  }
})();
