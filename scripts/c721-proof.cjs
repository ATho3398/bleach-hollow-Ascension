// C.721 proof: 속성 로고가 배포(상대 경로 base './') 화면에서 안 보이던 것(사용자 정의 속성 url() 이 assets/ 기준으로 풀려 404) 고침 확인.
// 고치기 전(C721_BEFORE=배포 주소) · 고친 뒤(C721_AFTER=로컬 빌드 주소, 예 dist 를 /bleach-hollow-Ascension/ 아래로 띄움) — PC 844×390 1배 · 폰 796×384 터치, 호로·사신 새 게임.
// 화면마다 .bha-eldot / .bha-eldot--logo 개수와 로고 그림 주소의 응답 코드를 proof.json 에 남긴다. 실행: C721_BEFORE=… C721_AFTER=… node scripts/c721-proof.cjs
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('playwright');

const OUT = path.resolve(process.argv[2] || path.join(__dirname, '..', 'docs/captures/c721'));
const BEFORE = process.env.C721_BEFORE || 'https://atho3398.github.io/bleach-hollow-Ascension/';
const AFTER = process.env.C721_AFTER || 'http://localhost:5411/bleach-hollow-Ascension/';
const PC = { viewport: { width: 844, height: 390 }, deviceScaleFactor: 1 };
const PHONE = { viewport: { width: 796, height: 384 }, deviceScaleFactor: 1, hasTouch: true, isMobile: true };
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

async function skipTut(page) {
  for (let t = 0; t < 40 && (await page.locator('.bha-tut').count()); t++) {
    const go = page.locator('.bha-tut button.bha-btn--primary:not([disabled])').filter({ visible: true });
    if (await go.count()) await go.first().click({ timeout: 2000 }).catch(() => {});
    else await page.locator('.bha-lcd').first().click({ timeout: 2000 }).catch(() => {});
    await wait(400);
  }
}
async function newGame(page, url, card) {
  const u = `${url}?test=1`;
  await page.goto(u);
  await page.evaluate(() => localStorage.clear());
  await page.goto(u);
  await wait(2500);
  await page.getByRole('button', { name: '새로 시작' }).click();
  await wait(300);
  await page.locator('.bha-slot').first().click();
  await page.getByRole('button', { name: '확인' }).click();
  await wait(300);
  await page.locator('.bha-species__card').nth(card).click();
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
async function back(page) {
  for (let i = 0; i < 3; i++) {
    await page.locator('.bha-dev__btn[aria-label="취소"]').first().click({ timeout: 1500 }).catch(() => {});
    await wait(400);
  }
}
async function openTest(page, tabName) {
  await page.getByRole('button', { name: /더보기/ }).first().click({ timeout: 3000 });
  await wait(400);
  await page.getByRole('button', { name: '테스트', exact: true }).first().click({ timeout: 3000 });
  await wait(700);
  await page.locator('.bha-test-page .bha-viewtitle, .bha-test-page [aria-haspopup]').first().click({ timeout: 2000 }).catch(() => {});
  await wait(300);
  await page.getByRole('option', { name: tabName }).or(page.getByRole('menuitemradio', { name: tabName })).or(page.getByRole('button', { name: tabName })).first().click({ timeout: 3000 });
  await wait(600);
}
async function startBattle(page) {
  await openTest(page, '바로 전투');
  await page.getByRole('button', { name: '전투 들어가기' }).first().click({ timeout: 3000 });
  await wait(800);
  const ok = page.getByRole('button', { name: '확인', exact: true }).filter({ visible: true });
  if (await ok.count()) await ok.last().click({ timeout: 3000 });
  await page.waitForFunction(() => !!window.__bhaCombat && window.__bhaCombat.tick > 5, null, { timeout: 15000 });
  await page.evaluate(() => {
    const s = window.__bhaCombat;
    s.enemy.maxHp *= 50; s.enemy.hp = s.enemy.maxHp; s.player.maxHp *= 3; s.player.hp = s.player.maxHp;
    s.spawnTimer = 1e9; s.enemy.attackTimer = 1e9; s.enemy.actionTimer = 1e9; s.params.timeLimitSeconds = 1e6; s.player.attackTimer = 1e9;
  });
}
const count = (page) => page.evaluate(async () => {
  const all = [...document.querySelectorAll('.bha-eldot')].filter((e) => e.getClientRects().length);
  const logos = all.filter((e) => e.classList.contains('bha-eldot--logo'));
  const urls = [...new Set(logos.map((e) => (getComputedStyle(e).backgroundImage.match(/url\("?([^")]+)/) || [])[1]).filter(Boolean))];
  const status = {};
  for (const u of urls) status[new URL(u).pathname] = await fetch(u).then((r) => r.status).catch(() => 'ERR');
  return { eldot: all.length, logo: logos.length, img: status };
});

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const browser = await chromium.launch();
  const proof = { checks: {}, shots: [], errors: [] };
  const shot = async (page, name) => { await page.screenshot({ path: path.join(OUT, `${name}.png`) }); proof.shots.push(`${name}.png`); };
  const runs = [
    ['before', BEFORE, PC, 'pc', [0]],
    ['after', AFTER, PC, 'pc', [0, 1]],
    ['after', AFTER, PHONE, 'phone', [0, 1]],
  ];
  try {
    for (const [when, url, ctx, dev, cards] of runs) {
      for (const card of cards) {
        const fac = card === 0 ? 'hollow' : 'shinigami'; // 종족 고르기 첫 카드 = 호로, 둘째 = 사신
        const page = await browser.newPage(ctx);
        page.on('pageerror', (e) => proof.errors.push(`${when}-${dev}-${fac}: ${e.message}`));
        await newGame(page, url, card);
        // 진화체 도감(책장)
        await page.getByRole('button', { name: '책장' }).first().click({ timeout: 3000 });
        await wait(1000);
        proof.checks[`${when}-${dev}-${fac}-dex`] = await count(page);
        if (card === 0 || dev === 'pc') await shot(page, `${when}-${dev}-${fac}-dex`);
        await back(page);
        // 전투 상단 속성 칩
        await startBattle(page);
        await wait(600);
        proof.checks[`${when}-${dev}-${fac}-battle`] = await count(page);
        if (card === 0) await shot(page, `${when}-${dev}-${fac}-battle`);
        await page.close();
      }
    }
  } catch (e) {
    proof.errors.push(String((e && e.stack) || e));
  } finally {
    fs.writeFileSync(path.join(OUT, 'proof.json'), JSON.stringify(proof, null, 2));
    await browser.close();
    console.log(JSON.stringify(proof, null, 2));
  }
})();
