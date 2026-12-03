// C.638 proof: 도트 피해 숫자 — 기본(심플) · 숫자 표시 꾸밈 영압·먹·참격, 크리티컬 짝. PC 844×390 1배. 실행: node scripts/c638-proof.cjs [저장 폴더]
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('playwright');
const { startServer } = require('./c276-proof.cjs');

const OUT = path.resolve(process.argv[2] || path.join(__dirname, '..', 'docs/captures/c638'));
const PC = { viewport: { width: 844, height: 390 }, deviceScaleFactor: 1 };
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

/** 내 평타만 계속 (적은 안 때림), 치명 확률 = crit */
const mode = (page, crit) => page.evaluate((crit) => {
  const s = window.__bhaCombat;
  s.player.attackTimer = 0; s.params.critChance = crit; s.params.critChanceMax = 1; s.params.blockCritChance = crit; s.params.blockCritChanceMax = 1;
}, crit);

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const srv = await startServer();
  const browser = await chromium.launch();
  const proof = { shots: [], errors: [], checks: {} };
  const page = await browser.newPage(PC);
  page.on('pageerror', (e) => proof.errors.push(e.message));
  try {
    await newGame(page, srv.url, 0);
    await startBattle(page);
    const ONLY = process.env.ONLY ? process.env.ONLY.split(',') : null;
    for (const [look, crit, name] of [['simple', 0, 'dmg-simple'], ['simple', 1, 'crit-simple'], ['reiatsu', 0, 'dmg-reiatsu'], ['reiatsu', 1, 'crit-reiatsu'], ['ink', 0, 'dmg-ink'], ['ink', 1, 'crit-ink'], ['slash', 0, 'dmg-slash'], ['slash', 1, 'crit-cross']]) {
      if (ONLY && !ONLY.includes(name)) continue;
      await page.evaluate((look) => { if (look === 'simple') delete document.documentElement.dataset.cosNum; else document.documentElement.dataset.cosNum = look; }, look);
      await mode(page, crit);
      if (!crit) {
        // 보통 피해 숫자 = 블록 공격(평타는 치명만 숫자) — 블록을 생기게 해서 하나 누른다
        await page.evaluate(() => { const s = window.__bhaCombat; s.player.attackTimer = 1e9; s.spawnTimer = 0; });
        const blk = page.locator('.bha-block[role="button"]').filter({ visible: true }).first();
        await blk.waitFor({ timeout: 15000 }).catch(() => {});
        await wait(200);
        await blk.click({ timeout: 3000 }).catch(() => proof.errors.push(`${name}: 블록 못 누름`));
      }
      // 다음 피해 숫자가 도트로 뜰 때까지 기다렸다가 0.12초 뒤 찍기
      const before = await page.evaluate(() => document.querySelectorAll('.bha-float.is-pix:not([hidden])').length);
      await page.waitForFunction((crit) => [...document.querySelectorAll('.bha-float.is-pix')].some((f) => !f.hidden && f.dataset.seen !== '1' && f.classList.contains('is-critical') === !!crit), crit, { timeout: 15000 }).catch(() => proof.errors.push(`${name}: 도트 숫자 안 뜸`));
      await wait(crit ? 180 : 120);
      await page.screenshot({ path: path.join(OUT, `${name}.png`) });
      proof.shots.push(`${name}.png`);
      proof.checks[name] = await page.evaluate(() => [...document.querySelectorAll('.bha-float.is-pix')].filter((f) => !f.hidden).map((f) => ({ crit: f.classList.contains('is-critical'), canvas: !!f.querySelector('canvas.bha-pixnum'), look: document.documentElement.dataset.cosNum ?? 'simple' })).slice(-1)[0] ?? null);
      await page.evaluate(() => document.querySelectorAll('.bha-float.is-pix').forEach((f) => (f.dataset.seen = '1')));
      await page.evaluate(() => { const s = window.__bhaCombat; s.player.attackTimer = 1e9; });
      await wait(1200);
    }
  } catch (e) {
    proof.errors.push(String((e && e.stack) || e));
  } finally {
    if (!process.env.ONLY) fs.writeFileSync(path.join(OUT, 'proof.json'), JSON.stringify(proof, null, 2));
    else {
      const prev = JSON.parse(fs.readFileSync(path.join(OUT, 'proof.json'), 'utf8'));
      for (const k of Object.keys(proof.checks)) prev.checks[k] = proof.checks[k];
      prev.errors = prev.errors.filter((e) => !process.env.ONLY.split(',').some((n) => e.startsWith(n))).concat(proof.errors);
      fs.writeFileSync(path.join(OUT, 'proof.json'), JSON.stringify(prev, null, 2));
    }
    await browser.close();
    srv.stop();
    console.log(JSON.stringify(proof, null, 2));
  }
})();
