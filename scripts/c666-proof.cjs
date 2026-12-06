// C.666 proof (GDD 14-4 뒤로 v6.393 — 사용자 2026-12-06 "상태에서 뒤로가기가 안먹는다. 이거 외에도 안먹는 경우 싹다검수돌려"): 1배 PC 844×390.
// 01 상태 화면 → 02 폰/브라우저 뒤로(popstate) 뒤 방 · Backspace 도 같은지(사실만) · 03 도움말 [목표] 화면 → 04 보상 칸 말풍선 → 05 ◀ = 말풍선만 닫힘 → 06 ◀ = 도움말로
// 실행: node scripts/c665-proof.cjs [저장 폴더]   (C276_URL 이 있으면 그 서버)
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('playwright');
const { startServer } = require('./c276-proof.cjs');
const { seedSave, sigInPage } = require('./back-audit.cjs');

const OUT = path.resolve(process.argv[2] || path.join(__dirname, '..', 'docs/captures/c666'));
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const srv = await startServer();
  const browser = await chromium.launch();
  const proof = { shots: [], errors: [], facts: {} };
  const page = await browser.newPage({ viewport: { width: 844, height: 390 }, deviceScaleFactor: 1 });
  page.on('pageerror', (e) => proof.errors.push(e.message));
  const shot = async (name) => { await wait(400); await page.screenshot({ path: path.join(OUT, `${name}.png`) }); proof.shots.push(`${name}.png`); };
  const sig = async (k) => { const s = await page.evaluate(sigInPage); proof.facts[k] = { nav: s.nav, layers: s.layers, top: s.top }; return s; };
  const back = async () => { await page.locator('.bha-dev__btn--back').first().click(); await wait(700); };
  const step = async (label, fn) => { try { await fn(); } catch (e) { proof.errors.push(`${label}: ${String(e.message).split('\n')[0]}`); } };
  try {
    const q = await seedSave(page, srv.url, 'full');
    const home = async () => {
      await page.goto(`${srv.url}${q}`);
      await page.getByRole('button', { name: '이어하기' }).first().click({ timeout: 6000 });
      await page.waitForFunction(() => document.documentElement.dataset.bhaNav === 'room', null, { timeout: 8000 });
      await wait(1200);
      for (let i = 0; i < 4; i++) await page.locator('[data-dev-layer] button').filter({ hasText: /^(확인|닫기|나중에)$/ }).first().click({ timeout: 400 }).catch(() => {});
      await page.evaluate(() => document.querySelectorAll('.bha-toast').forEach((t) => t.remove()));
    };
    await step('status-pop', async () => {
      await home();
      await page.locator('.bha-room__status').click(); await wait(800);
      await sig('01-status'); await shot('01-status');
      proof.facts.trapArmed = await page.evaluate(() => !!history.state?.bhaTrap);
      await page.evaluate(() => history.back()); await wait(1100);
      await sig('02-after-phone-back'); await shot('02-status-phone-back');
      proof.facts.trapAfter = await page.evaluate(() => !!history.state?.bhaTrap);
      await page.locator('.bha-room__status').click(); await wait(800);
      await page.keyboard.press('Backspace'); await wait(800);
      await sig('backspace-from-status');
    });
    await step('goals-tip', async () => {
      await home();
      await page.locator('.bha-room__status').click(); await wait(800);
      await page.locator('.bha-lcd button').filter({ hasText: /^도움말$/ }).first().click(); await wait(900);
      await page.locator('[data-help-goals]').first().click(); await wait(900);
      await sig('03-goals'); await shot('03-goals');
      await page.locator('.bha-rewards__cell').first().click(); await wait(500);
      await sig('04-tip'); await shot('04-reward-tip');
      await back();
      await sig('05-after-back-tip'); await shot('05-tip-closed');
      await back();
      await sig('06-after-back-goals'); await shot('06-help-again');
    });
  } finally {
    await browser.close(); srv.stop?.();
    fs.writeFileSync(path.join(OUT, 'proof.json'), JSON.stringify(proof, null, 2));
    console.log(JSON.stringify(proof, null, 1).slice(0, 4000));
    process.exit(0);
  }
})();
