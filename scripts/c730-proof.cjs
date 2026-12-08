// C.730 L3 무기 강화 화면 캡처 (1배 844×390): 메인 · 칼날 팝업 · 각인 팝업 · 호로판 메인. 저장 = docs/captures/c730/
// 실행: node scripts/c730-proof.cjs
const path = require('node:path');
const { chromium } = require('playwright');
const { startServer } = require('./c276-proof.cjs');

const OUT = path.resolve(__dirname, '../docs/captures/c730');
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
/** 예시 상태(L3 시안과 같은 값): 4단계 진화체, 손잡이 +4 · 코등이 +2 · 칼날 +5 · 각인 +4(칸 1 = 레어 각인석) */
const WEAPON = { parts: { handle: 4, guard: 2, blade: 5, engrave: 4 }, engraves: ['eg:aspd:rare'] };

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
    await shot(page, '01-main');
    console.log('field', JSON.stringify(await page.evaluate(() => { const r = document.querySelector('.bha-wptab').getBoundingClientRect(); return [r.width, r.height]; })));
    await page.locator('.bha-wpcard[data-part="blade"]').click();
    await shot(page, '02-blade-popup');
    // 연속 강화: 팝업 열린 채 숫자 갱신
    await page.locator('.bha-wpinfo [data-act="weapon-enhance"]').click(); await wait(200);
    console.log('after enhance', await page.locator('.bha-wpinfo').getAttribute('data-level'), await page.locator('.bha-wpcard[data-part="blade"]').getAttribute('data-level'));
    await page.locator('.bha-wpwin__x').click(); await wait(200);
    console.log('closed', await page.locator('.bha-wpmodal').count());
    // 칼 그림의 각인 영역을 눌러 연다
    await page.locator('.bha-wpart__hit[data-part="engrave"]').click({ force: true });
    await shot(page, '03-engrave-popup');
    await page.locator('.bha-wpmodal__scrim').click({ position: { x: 5, y: 5 } }); await wait(200);
    console.log('scrim closed', await page.locator('.bha-wpmodal').count());
    await page.locator('.bha-wpcard[data-part="handle"]').click(); await wait(200);
    await page.keyboard.press('Escape'); await wait(300);
    console.log('back closed', await page.locator('.bha-wpmodal').count(), 'still weapon tab', await page.locator('.bha-wptab').count());
    await page.close();
    const p2 = await browser.newPage({ viewport: { width: 844, height: 390 }, deviceScaleFactor: 1 });
    p2.on('pageerror', (e) => errors.push(e.message));
    await open(p2, srv.url, 'hollow');
    await shot(p2, '04-hollow-main');
    await p2.close();
  } catch (e) { errors.push(String(e && e.stack || e)); }
  finally { await browser.close(); srv.stop(); }
  if (errors.length) console.log(errors.join('\n'));
  process.exit(0);
})();
