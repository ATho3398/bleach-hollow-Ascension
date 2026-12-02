// C.627 proof: 로그인 줄 = 지금 계정(로그인 방법 · 이름 (이메일)) + 권한 거부 때 규칙 판(옛 판) 문구, 로그아웃 확인 창에도 계정. dev 가짜 클라우드(?cloudfake, fail 각본) 화면. 1배 844×390.
// 실행: node scripts/c627-proof.cjs [저장 폴더]
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('playwright');
const { startServer, newGame } = require('./c276-proof.cjs');

const OUT = path.resolve(process.argv[2] || path.join(__dirname, '..', 'docs/captures/c627'));
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const srv = await startServer();
  const browser = await chromium.launch();
  const proof = { shots: [], errors: [], checks: {} };
  try {
    const page = await (await browser.newContext({ viewport: { width: 844, height: 390 }, deviceScaleFactor: 1 })).newPage();
    page.on('pageerror', (e) => proof.errors.push(e.message));
    await newGame(page, srv.url, 0);
    await wait(1200);
    await page.evaluate(() => {
      const u = { uid: 'fake-uid', name: '테스트 사용자', email: 'tester@example.com', anonymous: false, provider: 'google' };
      localStorage.setItem('bha-cloud', JSON.stringify(u));
      localStorage.setItem('bha-cloud-gate', '{"at":1}');
      localStorage.setItem('bha-cloud-owner', JSON.stringify({ uid: u.uid, anonymous: false }));
      localStorage.setItem('bha-cloud-fake', JSON.stringify({ user: u, accounts: {}, legacy: {}, active: {}, fail: 'permission-denied' }));
    });
    await page.goto(`${srv.url}?cloudfake`);
    await wait(2500);
    await page.getByRole('button', { name: '설정' }).first().click();
    await wait(500);
    await page.locator('.bha-tab[data-tab="etc"]').click();
    await wait(800);
    proof.checks.hint = await page.evaluate(() => document.querySelector('[data-set="cloud-login"]')?.closest('.bha-setrow')?.querySelector('.bha-settings__hint')?.textContent.trim());
    await page.evaluate(() => document.querySelector('[data-set="cloud-login"]')?.closest('.bha-setrow')?.scrollIntoView({ block: 'end' }));
    await wait(300);
    await page.screenshot({ path: path.join(OUT, '01-login-row-error.png') });
    proof.shots.push('01-login-row-error.png');
    await page.locator('[data-set="cloud-login"]').click();
    await wait(600);
    proof.checks.signOutBody = await page.evaluate(() => document.querySelector('.bha-modal__body')?.textContent.trim());
    await page.screenshot({ path: path.join(OUT, '02-signout-account.png') });
    proof.shots.push('02-signout-account.png');
  } catch (e) {
    proof.errors.push(String(e && e.stack || e));
  } finally {
    fs.writeFileSync(path.join(OUT, 'proof.json'), JSON.stringify(proof, null, 2));
    console.log(JSON.stringify(proof, null, 2));
    await browser.close();
    srv.stop();
  }
})();
