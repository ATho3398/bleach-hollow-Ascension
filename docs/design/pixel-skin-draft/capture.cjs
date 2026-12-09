// 픽셀 스킨 시안 캡처: 실제 게임 전투 화면(현재 코드)에 pixel-skin.css 를 얹기 전/후로 찍는다. 게임 코드는 바꾸지 않는다.
// 실행: node docs/design/pixel-skin-draft/capture.cjs   → docs/design/pixel-skin-draft/shots/
const path = require('node:path');
const fs = require('node:fs');
const { chromium } = require('playwright');
const { startServer } = require('../../../scripts/c276-proof.cjs');
const { openBattle, wait } = require('./battle-setup.cjs');

const OUT = path.join(__dirname, 'shots');
fs.mkdirSync(OUT, { recursive: true });

const skinOn = (page) => page.evaluate(async () => {
  if (!document.getElementById('px-skin')) {
    const l = document.createElement('link');
    l.id = 'px-skin'; l.rel = 'stylesheet'; l.href = '/docs/design/pixel-skin-draft/pixel-skin.css';
    document.head.append(l);
    await new Promise((r) => { l.onload = r; l.onerror = r; });
  }
  document.documentElement.dataset.bhaSkin = 'pixel';
  await document.fonts.ready;
});
const skinOff = (page) => page.evaluate(() => { delete document.documentElement.dataset.bhaSkin; });
const cosGold = (page, on) => page.evaluate((on) => {
  const r = document.documentElement;
  if (on) { r.dataset.cosBar = 'gold'; r.style.setProperty('--cos-bar-bg', 'linear-gradient(var(--bha-cos-bar-gold-bg), var(--bha-cos-bar-gold-bg))'); r.style.setProperty('--cos-bar-line', 'var(--bha-cos-bar-gold-line)'); }
  else { delete r.dataset.cosBar; r.style.removeProperty('--cos-bar-bg'); r.style.removeProperty('--cos-bar-line'); }
}, on);
// 전투가 움직여서 전/후 장면이 달라지지 않게: 시계를 멈추고(애니메이션·타이머 정지) 찍는다
const freeze = (page) => page.evaluate(() => { document.getAnimations().forEach((a) => a.pause()); });

(async () => {
  const srv = await startServer();
  const browser = await chromium.launch();
  const errors = [];
  try {
    // ① 기준 844×390, 사람이 볼 캡처 = 2배
    for (const fid of ['hollow', 'shinigami']) {
      const ctx = await browser.newContext({ viewport: { width: 844, height: 390 }, deviceScaleFactor: 2 });
      const page = await ctx.newPage();
      page.on('pageerror', (e) => errors.push(`${fid}: ${e.message}`));
      await openBattle(page, srv.url, fid);
      await skinOn(page); await skinOff(page); await wait(300); // 글꼴·그림 미리 받기
      await freeze(page);
      await page.screenshot({ path: path.join(OUT, `${fid}-now.png`) });
      await skinOn(page); await wait(200);
      await page.screenshot({ path: path.join(OUT, `${fid}-pixel.png`) });
      if (fid === 'hollow') {
        await cosGold(page, true); await wait(150);
        await page.screenshot({ path: path.join(OUT, `${fid}-pixel-cosgold.png`) });
        await cosGold(page, false);
      }
      // 상태표: 버튼 보통·눌림·못 누름·켜짐 + 칩 변형 (같은 DOM 클래스, 스킨 끔/켬)
      await page.evaluate(() => {
        const root = document.querySelector('.bha-root.bha-battle');
        const box = document.createElement('div');
        box.id = 'px-states';
        box.style.cssText = 'position:absolute;left:8px;top:96px;z-index:999;display:flex;gap:6px;align-items:center;padding:6px;background:var(--bha-bg-1)';
        box.innerHTML = '<button class="bha-btn bha-btn--sm">보통</button><button class="bha-btn bha-btn--sm is-pressed">눌림</button><button class="bha-btn bha-btn--sm" disabled>못 누름</button><button class="bha-btn bha-btn--sm is-on">켜짐</button>'
          + '<span class="bha-chip">칩</span><span class="bha-chip bha-chip--danger">강적</span><span class="bha-chip bha-chip--rare">희귀</span><span class="bha-chip bha-chip--guard">막기</span><span class="bha-chip bha-chip--seal">봉인</span>';
        root.append(box);
      });
      for (const on of [false, true]) {
        if (on) await skinOn(page); else await skinOff(page);
        await wait(150);
        const r = await page.locator('#px-states').boundingBox();
        await page.screenshot({ path: path.join(OUT, `${fid}-states-${on ? 'pixel' : 'now'}.png`), clip: r });
      }
      console.log('saved', fid);
      await ctx.close();
    }
    // ② 폰 배율 확인 (픽셀 스킨): 정수 배율(844×390 @3 = iPhone 14 류) vs 정수 아님(780×360 @3 = 갤럭시 S23 류, 기기 배율 0.924) vs 세로로 든 폰(390×844 @3)
    const phones = [
      { name: 'phone-int', viewport: { width: 844, height: 390 }, dsf: 3 },
      { name: 'phone-frac', viewport: { width: 780, height: 360 }, dsf: 3 },
      { name: 'phone-portrait', viewport: { width: 390, height: 844 }, dsf: 3 },
    ];
    for (const p of phones) {
      const ctx = await browser.newContext({ viewport: p.viewport, deviceScaleFactor: p.dsf, isMobile: true, hasTouch: true });
      const page = await ctx.newPage();
      page.on('pageerror', (e) => errors.push(`${p.name}: ${e.message}`));
      await openBattle(page, srv.url, 'hollow');
      await skinOn(page); await wait(300);
      await freeze(page);
      await page.screenshot({ path: path.join(OUT, `${p.name}.png`) });
      const fit = await page.evaluate(() => { const d = document.querySelector('.bha-lcd'); const r = d.getBoundingClientRect(); return { lcdW: r.width, lcdH: r.height, dpr: devicePixelRatio }; });
      console.log('saved', p.name, JSON.stringify(fit), 'art px =', (2 * (fit.lcdW > fit.lcdH ? fit.lcdW : fit.lcdH) / 646 * fit.dpr).toFixed(3), 'device px');
      await ctx.close();
    }
  } finally {
    await browser.close(); srv.stop();
    console.log('errors', errors.length, errors.slice(0, 5));
  }
})();
