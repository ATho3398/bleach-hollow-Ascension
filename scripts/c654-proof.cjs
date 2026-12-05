// 테스트 패널 진화체 목록 이름 옆 (속성&공격 타입) 캡처 — 1배 PC 844×390. 실행: node scripts/c654-proof.cjs [저장 폴더]
// C.607 proof (GDD 17절 v6.313 테스트 패널 '진화' 하나): 1배 844×390.
// 01 합쳐진 '진화' 패널(3단계 몸, 4단계 히든 진화체를 고름 — 방법 줄 '진화 연출') · 02 고른 진화체로 진화 연출 중 · 03 연출 끝(화면을 누르면 계속) · 04 결과 창(새 진화체 = 고른 것) · 05 [둥지로] 뒤 테스트 패널 지금 몸.
// 실행: node scripts/c607-proof.cjs [저장 폴더]
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('playwright');
const { startServer } = require('./c276-proof.cjs');

const OUT = path.resolve(process.argv[2] || path.join(__dirname, '..', 'docs/captures/c654'));
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

async function skipTut(page) {
  for (let t = 0; t < 40 && (await page.locator('.bha-tut').count()); t++) {
    const go = page.locator('.bha-tut button.bha-btn--primary:not([disabled])').filter({ visible: true });
    if (await go.count()) await go.first().click({ timeout: 2000 }).catch(() => {});
    else await page.locator('.bha-lcd').first().click({ timeout: 2000 }).catch(() => {});
    await wait(400);
  }
}
async function newGame(page, url) {
  const u = `${url}?test=1`;
  await page.goto(u);
  await page.evaluate(() => localStorage.clear());
  await page.goto(u);
  await wait(1200);
  await page.getByRole('button', { name: '새로 시작' }).click();
  await wait(300);
  await page.locator('.bha-slot').first().click();
  await page.getByRole('button', { name: '확인' }).click();
  await wait(300);
  await page.locator('.bha-species__card').nth(0).click();
  await wait(300);
  await page.getByRole('button', { name: '네', exact: true }).click();
  await wait(400);
  const nm = page.locator('[data-ident="name"]');
  if (await nm.count()) {
    await nm.fill('권영');
    await nm.press('Enter');
    await wait(300);
    await page.locator('.bha-ident__gender[data-gender="male"]').click();
    await page.locator('.bha-ident .bha-btn--primary').last().click();
  }
  await wait(2500);
  await skipTut(page);
}
async function openTest(page) {
  await page.getByRole('button', { name: /더보기/ }).first().click({ timeout: 3000 });
  await wait(400);
  await page.getByRole('button', { name: '테스트', exact: true }).first().click({ timeout: 3000 });
  await wait(800);
}

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const srv = await startServer();
  const browser = await chromium.launch();
  const proof = { shots: [], errors: [], labels: {} };
  try {
    for (const [tag, nth] of [['hollow', 0]]) {
      const page = await browser.newPage({ viewport: { width: 844, height: 390 }, deviceScaleFactor: 1 });
      page.on('pageerror', (e) => proof.errors.push(`${tag}: ${e.message}`));
      await newGame(page, srv.url);
      await openTest(page);
      await page.locator('.bha-test-page [role="tab"]', { hasText: '진화' }).first().click({ timeout: 3000 }).catch(() => {});
      await wait(500);
      await page.getByRole('button', { name: '진화체', exact: true }).click({ timeout: 3000 });
      await wait(500);
      proof.labels[tag] = await page.evaluate(() => [...document.querySelectorAll('.bha-pick__list [role="option"]')].map((n) => (n.textContent ?? '').trim()));
      // 4단계 쪽이 보이게 스크롤
      await page.evaluate(() => { const o = [...document.querySelectorAll('.bha-pick__list [role="option"]')].find((n) => /&/.test(n.textContent ?? '') && /물리/.test(n.textContent ?? '')); o?.scrollIntoView({ block: 'center' }); });
      await wait(400);
      await page.screenshot({ path: path.join(OUT, `${tag}-test-form-list.png`) });
      proof.shots.push(`${tag}-test-form-list.png`);
      await page.close();
    }
  } catch (e) { proof.errors.push(String(e.message).split('\n')[0]); }
  finally {
    await browser.close(); srv.close?.();
    fs.writeFileSync(path.join(OUT, 'proof.json'), JSON.stringify(proof, null, 2));
    console.log(JSON.stringify(proof, null, 1).slice(0, 3000));
    process.exit(0);
  }
})();
