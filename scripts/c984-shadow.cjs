// C.984 그림자·온천 물결 = 도트 타원 확인 (GDD 15절): 방·월드맵·온천·모험 걷기·전투를 실제로 열어 그림자 요소마다 크기·모서리·잘린 모양을 재고 캡처한다.
// 실행: node scripts/c984-shadow.cjs [저장 폴더]  (SHOTS=home,spa 처럼 고른 장면만 캡처)
const path = require('node:path');
const fs = require('node:fs');
const { chromium } = require('playwright');
const { startServer } = require('./c276-proof.cjs');
const OUT = path.resolve(process.argv[2] || path.join(__dirname, '../docs/captures/c984'));
const TAG = process.env.TAG || '';
const SHOTS = process.env.SHOTS ? process.env.SHOTS.split(',') : null;
fs.mkdirSync(OUT, { recursive: true });
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const setup = (fac, extra = '') => `(async () => {
  const tm = await import('/src/engine/testMode.ts');
  const slots = await import('/src/saveSlots.ts');
  const store = tm.testStorage(localStorage);
  const now = Date.now();
  const s = tm.newTestSave('${fac}', now);
  s.name = '백련'; s.gender = 'male'; s.help.tutorialSeen = true;
  tm.fillAllUnlocked(s, now); tm.setForm(s, 't4:normal:physical', now);
  ${extra}
  slots.writeSlotSave(store, s, 1); slots.touchSlot(store, 1, now);
})()`;
const read = (page) => page.evaluate(() => [...document.querySelectorAll('.bha-char__shadow, .bha-hero__shadow, .bha-walker__shadow, .bha-spa__ripple')].filter((e) => e.getClientRects().length && getComputedStyle(e).visibility !== 'hidden').map((e) => {
  const c = getComputedStyle(e);
  return { cls: e.className, w: e.offsetWidth, h: e.offsetHeight, radius: c.borderTopLeftRadius, clip: c.clipPath.slice(0, 40), bg: c.backgroundImage === 'none' ? 'none' : 'dots' };
}));
(async () => {
  const srv = await startServer();
  const browser = await chromium.launch();
  const errors = [], out = {};
  const scene = async (key, fac, extra, go) => {
    const ctx = await browser.newContext({ viewport: { width: 844, height: 390 }, deviceScaleFactor: 2 });
    const page = await ctx.newPage();
    page.on('pageerror', (e) => errors.push(`${key}: ${e.message}`));
    try {
      await page.goto(`${srv.url}src/version.ts`);
      await page.evaluate(() => localStorage.clear());
      await page.evaluate(setup(fac, extra));
      await page.goto(`${srv.url}?test=1`);
      await page.getByRole('button', { name: '이어하기' }).click({ timeout: 20000 });
      await go(page);
      out[key] = await read(page);
      if (!SHOTS || SHOTS.includes(key)) await page.screenshot({ path: path.join(OUT, `${TAG}${key}.png`) });
    } catch (e) { errors.push(`${key}: ${String(e.message || e).slice(0, 300)}`); await page.screenshot({ path: path.join(OUT, `error-${key}.png`) }); }
    await ctx.close();
  };
  const room = async (p) => { await p.locator('.bha-room__scene .bha-char').first().waitFor({ timeout: 15000 }); await wait(2500); };
  await Promise.all([
  scene('home', 'hollow', '', room),
  scene('spa', 'shinigami', "(await import('/src/engine/nest.ts')).enterSpa(Object.assign(s.nest, { hpFraction: 0.5, condition: 40, hunger: 20 }), now);", async (p) => { await p.locator('.bha-spa__actor.is-seated').waitFor({ timeout: 20000 }); await wait(1500); }),
  scene('battle', 'hollow', '', async (p) => {
    await room(p);
    await p.click('[aria-label="더보기"]'); await wait(300);
    await p.click('text=테스트'); await wait(500);
    await p.click('.bha-viewtitle, [aria-haspopup]').catch(() => {}); await wait(300);
    await p.click('[role=option]:has-text("바로 전투")'); await wait(400);
    await p.click('text=전투 들어가기', { timeout: 5000 }); await p.getByRole('button', { name: '확인', exact: true }).click({ timeout: 8000 }); await p.locator('.bha-hero__shadow').first().waitFor({ timeout: 10000 }); await wait(1500);
  }),
  scene('walk', 'shinigami', '', async (p) => {
    await room(p);
    await p.evaluate(async () => { // 걷기 캐릭터를 실제 부품으로 방 위에 세운다 (모험 진행은 무작위라)
      const w = await import('/src/ui/bha/walk.ts');
      const src = document.querySelector('.bha-room__scene .bha-char__body img')?.src ?? '/' + 'art/none.png';
      const sc = w.walkScene(undefined, '걷기', src ? { src, scale: 1, offsetY: 0 } : null).el;
      sc.querySelector('.bha-walker').style.left = '40%'; sc.style.cssText = 'position:absolute;inset:0;z-index:9';
      document.querySelector('.bha-room__scene').append(sc);
    });
    await wait(300);
  }),
  ]);
  console.log(JSON.stringify(out, null, 1));
  if (errors.length) console.log('오류', errors.join('\n'));
  await browser.close(); await srv.stop?.(); process.exit(0);
})();
