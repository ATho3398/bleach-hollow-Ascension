// C.596 proof (GDD 14-2 v6.300 → v6.305, 사용자 2026-12-01 "여백은 기기 디자인으로 채우라고..."): 어느 화면비에서도 남는 곳 전부 = 착용 중인 기기 몸체.
// 01 기본형 태블릿 4:3 1024×768 / 02 사신대행증 넓은 PC 2560×1080 / 03 기본형 세로로 쥔 폰 390×844(돌림) / 04 11번대 태블릿 4:3 — 같은 방 화면, 1배.
// facts.json = 화면 네 모서리·변 가운데 픽셀이 어두운 바깥 배경(--bha-bg-0)이 아닌지 + 기기 틀·LCD 화면 사각형. 실행: node scripts/c596-proof.cjs [저장 폴더]
const path = require('node:path');
const fs = require('node:fs');
const { chromium } = require('playwright');
const { startServer } = require('./c276-proof.cjs');
const OUT = path.resolve(process.argv[2] || path.join(__dirname, '..', 'docs/captures/c596'));
fs.mkdirSync(OUT, { recursive: true });
const touch = (w, h) => ({ viewport: { width: w, height: h }, deviceScaleFactor: 1, hasTouch: true, isMobile: true });
const S = [
  ['01-basic-tablet-1024x768', touch(1024, 768), null],
  ['02-badge-widepc-2560x1080', { viewport: { width: 2560, height: 1080 }, deviceScaleFactor: 1 }, 'device-badge'],
  ['03-basic-portrait-phone-390x844', touch(390, 844), null],
  ['04-zaraki-tablet-1024x768', touch(1024, 768), 'device-zaraki'],
];
(async () => {
  const srv = await startServer();
  const b = await chromium.launch();
  const facts = [];
  for (const [n, ctx, dev] of S) {
    const page = await (await b.newContext(ctx)).newPage();
    page.on('pageerror', (e) => console.log('ERR', e.message));
    await page.goto(srv.url + '?test=1');
    await page.evaluate(() => localStorage.clear());
    await page.evaluate(async (dev) => {
      const g = await import('/src/game.ts'); const tut = await import('/src/engine/tutorial.ts'); const tm = await import('/src/engine/testMode.ts'); const slots = await import('/src/saveSlots.ts');
      const store = tm.testStorage(localStorage); const now = Date.now(); const s = g.newSaveData('hollow', now);
      s.name = '시험'; s.gender = 'male'; s.help.tutorialSeen = true; for (const id of tut.GUIDE_IDS) s.help.guides[id] = 'done'; tm.fillAllUnlocked(s); if (dev) s.wear.device = dev;
      slots.writeSlotSave(store, s, 1); slots.touchSlot(store, 1, now); localStorage.setItem('bha-fullscreen-start', '0');
    }, dev);
    await page.goto(srv.url + '?test=1');
    await page.waitForTimeout(1500);
    const c = page.getByRole('button', { name: '이어하기' });
    if (await c.count()) await c.evaluate((e) => e.click());
    await page.waitForTimeout(3500);
    await page.waitForFunction(() => !document.querySelector('.bha-toast'), null, { timeout: 12000 }).catch(() => {});
    const shot = path.join(OUT, `${n}.png`);
    await page.screenshot({ path: shot });
    const f = await page.evaluate(() => {
      const r = (e) => { if (!e) return null; const q = e.getBoundingClientRect(); return [q.left, q.top, q.width, q.height].map((v) => Math.round(v)); };
      const fill = document.querySelector('.bha-tama__fill');
      return { cls: document.querySelector('.bha-dev').className, lcd: r(document.querySelector('.bha-lcd')), fill: r(fill), fillBg: fill ? getComputedStyle(fill).backgroundImage.slice(0, 30) : null, fillColor: fill ? getComputedStyle(fill).backgroundColor : null, vw: innerWidth, vh: innerHeight };
    });
    // 가장자리 픽셀: 어두운 바깥 배경(#0b0909 근처)이면 실패
    const px = await page.evaluate(async (src) => {
      const img = new Image(); img.src = src; await img.decode();
      const cv = document.createElement('canvas'); cv.width = img.width; cv.height = img.height; const g = cv.getContext('2d'); g.drawImage(img, 0, 0);
      const W = img.width - 1, H = img.height - 1;
      const pts = [[0, 0], [W, 0], [0, H], [W, H], [W >> 1, 0], [W >> 1, H], [0, H >> 1], [W, H >> 1]];
      return pts.map(([x, y]) => [x, y, ...g.getImageData(x, y, 1, 1).data.slice(0, 3)]);
    }, 'data:image/png;base64,' + fs.readFileSync(shot).toString('base64'));
    const dark = px.filter((p) => p[2] + p[3] + p[4] < 40);
    facts.push({ name: `${n}.png`, ...f, edgePixels: px, darkEdges: dark.length });
    console.log(n, JSON.stringify({ lcd: f.lcd, fill: f.fill, fillBg: f.fillBg, darkEdges: dark.length }));
    await page.context().close();
  }
  await b.close();
  srv.stop();
  fs.writeFileSync(path.join(OUT, 'facts.json'), JSON.stringify(facts, null, 2));
})();
