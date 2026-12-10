// C.783 픽셀 스킨(전투) + 정수 칸 배율 + 여백 무늬 캡처 (1배, 오류 0): 01 호로 전투 844×390 · 02 사신 전투 · 03 밀도 1.5 창 1000×520(정수 칸 배율 + 여백 무늬)
// · 04 세로 폰 360×780 @3 · 05 방(여백 무늬, 다른 화면은 옛 모양 그대로). 기기 배율이 '도트 1칸 = 기기 화소 정수'인지도 찍는다. 저장 = docs/captures/c783/
// 실행: node scripts/c783-proof.cjs
const path = require('node:path');
const fs = require('node:fs');
const { chromium } = require('playwright');
const { startServer } = require('./c276-proof.cjs');
const { openBattle, wait } = require('../docs/design/pixel-skin-draft/battle-setup.cjs');

const OUT = path.resolve(__dirname, '../docs/captures/c783');
fs.mkdirSync(OUT, { recursive: true });

const fitFacts = (page) => page.evaluate(() => {
  const dev = document.querySelector('.bha-dev');
  const m = new DOMMatrix(getComputedStyle(dev).transform);
  const s = Math.hypot(m.a, m.b);
  const dot = 2 * s * devicePixelRatio;
  return { skin: document.documentElement.dataset.bhaSkin, scale: +s.toFixed(4), dpr: devicePixelRatio, dotPx: +dot.toFixed(4), integer: Math.abs(dot - Math.round(dot)) < 1e-3 };
});

(async () => {
  const srv = await startServer();
  const browser = await chromium.launch();
  const errors = [];
  const shots = [
    { name: '01-battle-hollow', fid: 'hollow', viewport: { width: 844, height: 390 }, dsf: 1 },
    { name: '02-battle-shinigami', fid: 'shinigami', viewport: { width: 844, height: 390 }, dsf: 1 },
    { name: '03-battle-tablet-1.5x', fid: 'hollow', viewport: { width: 1000, height: 520 }, dsf: 1.5, mobile: true },
    { name: '04-battle-portrait-3x', fid: 'hollow', viewport: { width: 360, height: 780 }, dsf: 3, mobile: true },
  ];
  try {
    for (const c of shots) {
      const ctx = await browser.newContext({ viewport: c.viewport, deviceScaleFactor: c.dsf, isMobile: !!c.mobile, hasTouch: !!c.mobile });
      const page = await ctx.newPage();
      page.on('pageerror', (e) => errors.push(`${c.name}: ${e.message}`));
      await openBattle(page, srv.url, c.fid);
      await page.evaluate(() => document.fonts.ready);
      await page.screenshot({ path: path.join(OUT, `${c.name}.png`), scale: 'css' }); // 1배 (기기 화소는 fitFacts 로 확인)
      console.log('saved', c.name, JSON.stringify(await fitFacts(page)));
      await ctx.close();
    }
    // 05 방 (모바일 780×360 @3 — 정수 아닌 배율이 정수 칸으로 내려가고 여백에 무늬)
    const ctx = await browser.newContext({ viewport: { width: 780, height: 360 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true });
    const page = await ctx.newPage();
    page.on('pageerror', (e) => errors.push(`room: ${e.message}`));
    await page.goto(`${srv.url}?test=1`);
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
    await page.goto(`${srv.url}?test=1`); await wait(1500);
    await page.getByRole('button', { name: '이어하기' }).click({ timeout: 5000 }); await wait(2500);
    for (let i = 0; i < 4; i++) await page.getByRole('button', { name: /^(확인|닫기|건너뛰기)$/ }).first().click({ timeout: 300 }).catch(() => {});
    await wait(500);
    await page.screenshot({ path: path.join(OUT, '05-room-phone-3x.png'), scale: 'css' });
    console.log('saved 05-room-phone-3x', JSON.stringify(await fitFacts(page)));
    await ctx.close();
  } finally {
    await browser.close(); srv.stop();
    console.log('errors', errors.length, errors.slice(0, 5));
  }
})();
