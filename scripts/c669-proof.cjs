// C.669 proof (GDD 14-2 v6.396 — 사용자 2026-12-07 "모드는 다른방법ㅇㅇ로 꺼야지"): 1배 PC 844×390, 다마고치 모드.
// 01 다마고치 모드 조작 줄 [뒤집기][디자인][모드 끄기] · 02 모드 중 상태 화면 → 03 ◀ = 방(모드 그대로) · 04 모드 중 도움말 창 → 05 ◀ = 창 닫힘(모드 그대로) · 06 [모드 끄기] = 평소 화면
// 실행: node scripts/c667-proof.cjs [저장 폴더]   (C276_URL 이 있으면 그 서버)
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('playwright');
const { startServer } = require('./c276-proof.cjs');
const { seedSave, sigInPage } = require('./back-audit.cjs');

const OUT = path.resolve(process.argv[2] || path.join(__dirname, '..', 'docs/captures/c669'));
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const srv = await startServer();
  const browser = await chromium.launch();
  const proof = { shots: [], errors: [], facts: {} };
  const page = await browser.newPage({ viewport: { width: 844, height: 390 }, deviceScaleFactor: 1 });
  page.on('pageerror', (e) => proof.errors.push(e.message));
  const shot = async (name) => { await wait(500); await page.screenshot({ path: path.join(OUT, `${name}.png`) }); proof.shots.push(`${name}.png`); };
  const fact = async (k) => {
    const s = await page.evaluate(sigInPage);
    proof.facts[k] = { nav: s.nav, layers: s.layers, top: s.top, tama: await page.evaluate(() => document.documentElement.classList.contains('bha-tama-on')) };
  };
  const back = async () => {
    const hit = page.locator('.bha-tama__hit[data-hit="back"]:not([hidden])');
    if (await hit.count()) await hit.first().click(); else await page.locator('.bha-dev__btn--back').first().click();
    await wait(800);
  };
  try {
    const q = await seedSave(page, srv.url, 'full');
    await page.goto(`${srv.url}${q}`);
    await page.getByRole('button', { name: '이어하기' }).first().click({ timeout: 6000 });
    await page.waitForFunction(() => document.documentElement.dataset.bhaNav === 'room', null, { timeout: 8000 });
    await wait(1200);
    for (let i = 0; i < 4; i++) await page.locator('[data-dev-layer] button').filter({ hasText: /^(확인|닫기|나중에)$/ }).first().click({ timeout: 400 }).catch(() => {});
    await page.evaluate(() => document.querySelectorAll('.bha-toast').forEach((t) => t.remove()));
    await page.keyboard.press('KeyB');
    await page.waitForFunction(() => document.documentElement.classList.contains('bha-tama-on'), null, { timeout: 4000 });
    await wait(1200);
    await page.evaluate(() => document.querySelectorAll('.bha-toast').forEach((t) => t.remove()));
    proof.facts.bar = await page.evaluate(() => [...document.querySelectorAll('.bha-tama__bar button')].map((b) => b.textContent.trim()));
    await fact('01-tama'); await shot('01-tama-bar');
    await page.evaluate(() => document.querySelector('.bha-room__status').click()); // 모드 중 LCD 누름 = 모드 끄기(줌인)라 화면 안 버튼은 기기 ✓ 와 같은 클릭으로 await wait(900);
    await fact('02-status'); await shot('02-tama-status');
    await back();
    await fact('03-after-back'); await shot('03-tama-back-room');
    await page.evaluate(() => document.querySelector('[data-dock=more]').click()); await wait(600);
    await page.evaluate(() => [...document.querySelectorAll('.bha-homedock__tray button')].find((b) => b.textContent.includes('도움말')).click()); await wait(900);
    await fact('04-help'); await shot('04-tama-help');
    await back();
    await fact('05-after-back'); await shot('05-tama-help-closed');
    await page.locator('.bha-tama__bar button').filter({ hasText: '모드 끄기' }).click(); await wait(1200);
    await fact('06-off'); await shot('06-mode-off');
  } catch (e) {
    proof.errors.push(String(e.message).split('\n')[0]);
  } finally {
    await browser.close(); srv.stop?.();
    fs.writeFileSync(path.join(OUT, 'proof.json'), JSON.stringify(proof, null, 2));
    console.log(JSON.stringify(proof));
    process.exit(0);
  }
})();
