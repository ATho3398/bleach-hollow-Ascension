// C.718 proof: 속성 로고(속성색 원판 + 흰 붓글씨 한자, 3초마다 광택) — 전투 화면 속성 칩. PC 844×390 1배. 실행: node scripts/c718-proof.cjs [저장 폴더]
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('playwright');
const { startServer } = require('./c276-proof.cjs');

const OUT = path.resolve(process.argv[2] || path.join(__dirname, '..', 'docs/captures/c718'));
const PC = { viewport: { width: 844, height: 390 }, deviceScaleFactor: 1 };
const PC2 = { viewport: { width: 844, height: 390 }, deviceScaleFactor: 2 };
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

async function skipTut(page) {
  for (let t = 0; t < 40 && (await page.locator('.bha-tut').count()); t++) {
    const go = page.locator('.bha-tut button.bha-btn--primary:not([disabled])').filter({ visible: true });
    if (await go.count()) await go.first().click({ timeout: 2000 }).catch(() => {});
    else await page.locator('.bha-lcd').first().click({ timeout: 2000 }).catch(() => {});
    await wait(400);
  }
}
async function newGame(page, url, card = 0) {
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
const calm = (page) => page.evaluate(() => {
  const s = window.__bhaCombat;
  s.enemy.maxHp *= 50; s.enemy.hp = s.enemy.maxHp; s.player.maxHp *= 3; s.player.hp = s.player.maxHp;
  s.spawnTimer = 1e9; s.enemy.attackTimer = 1e9; s.enemy.actionTimer = 1e9; s.params.timeLimitSeconds = 1e6; s.player.attackTimer = 1e9; s.tray = [];
});
async function startBattle(page) {
  await openTest(page, '바로 전투');
  await page.getByRole('button', { name: '전투 들어가기' }).first().click({ timeout: 3000 });
  await wait(800);
  const ok = page.getByRole('button', { name: '확인', exact: true }).filter({ visible: true });
  if (await ok.count()) await ok.last().click({ timeout: 3000 });
  await page.waitForFunction(() => !!window.__bhaCombat && window.__bhaCombat.tick > 5, null, { timeout: 15000 });
  await calm(page);
}


(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const srv = await startServer();
  const browser = await chromium.launch();
  const proof = { shots: [], errors: [], checks: {} };
  try {
    for (const [ctx, tag] of [[PC, '1x'], [PC2, '2x-crop']]) {
      const page = await browser.newPage(ctx);
      page.on('pageerror', (e) => proof.errors.push(e.message));
      await newGame(page, srv.url, 0);
      await startBattle(page);
      await wait(600);
      const dots = page.locator('.bha-eldot--logo').filter({ visible: true });
      proof.checks[`${tag}-logos`] = await dots.count();
      proof.checks[`${tag}-imgLoaded`] = await page.evaluate(async () => {
        const d = document.querySelector('.bha-eldot--logo');
        if (!d) return false;
        const url = getComputedStyle(d).getPropertyValue('--bha-eldot-img').trim().replace(/^url\("?|"?\)$/g, '');
        const im = new Image(); im.src = url; await im.decode().catch(() => {}); return im.naturalWidth === 2880;
      });
      if (tag === '1x') { await page.screenshot({ path: path.join(OUT, 'battle-1x.png') }); proof.shots.push('battle-1x.png'); }
      else {
        const box = await dots.first().boundingBox();
        if (box) for (const t of [0, 1]) {
          await page.screenshot({ path: path.join(OUT, `chip-2x-${t}.png`), clip: { x: Math.max(0, box.x - 60), y: Math.max(0, box.y - 14), width: 220, height: 44 } });
          proof.shots.push(`chip-2x-${t}.png`);
          await wait(330);
        }
      }
      await page.close();
    }
  } catch (e) {
    proof.errors.push(String((e && e.stack) || e));
  } finally {
    fs.writeFileSync(path.join(OUT, 'proof.json'), JSON.stringify(proof, null, 2));
    await browser.close();
    srv.stop();
    console.log(JSON.stringify(proof, null, 2));
  }
})();
