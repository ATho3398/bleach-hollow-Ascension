// C.672 proof (GDD 7-3·14 v6.399 상태 화면 피해 묶음 + 추가 데미지): 1배
// 01 PC 상태 화면 능력치 칸 · 02 속성 피해 ⓘ · 03 폰 796×384 상태 화면 · 04 추가 데미지 입력 전투(숫자 하나 더)
// 실행: node scripts/c672-proof.cjs [저장 폴더] [before]
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('playwright');
const { startServer } = require('./c276-proof.cjs');

const OUT = path.resolve(process.argv[2] || path.join(__dirname, '..', 'docs/captures/c672'));
const BEFORE = process.argv[3] === 'before';
const PC = { viewport: { width: 844, height: 390 }, deviceScaleFactor: 1 };
const PHONE = { viewport: { width: 796, height: 384 }, deviceScaleFactor: 1, isMobile: true, hasTouch: true };
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

async function seed(page, url, factionId, form, extra) {
  await page.goto(`${url}?test=1`);
  await page.evaluate(() => localStorage.clear());
  await page.evaluate(async ({ factionId, form, extra }) => {
    const tm = await import('/src/engine/testMode.ts');
    const slots = await import('/src/saveSlots.ts');
    const store = tm.testStorage(localStorage);
    const now = Date.now();
    const s = tm.newTestSave(factionId, now);
    s.name = '시험';
    s.gender = 'male';
    s.help.tutorialSeen = true;
    tm.setForm(s, form, now);
    s.evolution.testElementDamage = { blood: 12, fire: 5 };
    if (extra && tm.setExtraDamage) tm.setExtraDamage(s, extra);
    slots.writeSlotSave(store, s, 1);
    slots.touchSlot(store, 1, now);
  }, { factionId, form, extra });
  await page.goto(`${url}?test=1`);
  await wait(1500);
  const cont = page.getByRole('button', { name: '이어하기' });
  if (await cont.count()) await cont.click({ timeout: 5000 });
  await wait(2500);
  for (let i = 0; i < 4; i++) await page.getByRole('button', { name: /^(확인|닫기|건너뛰기)$/ }).first().click({ timeout: 300 }).catch(() => {});
}

async function openStatus(page) {
  await page.getByRole('button', { name: '상태' }).first().click({ timeout: 4000 });
  await wait(900);
  const box = page.locator('.bha-care__stats2');
  await box.scrollIntoViewIfNeeded().catch(() => {});
  await page.evaluate(() => { const b = document.querySelector('.bha-care__stats2'); const sc = document.querySelector('.bha-care__scroll'); if (b && sc) sc.scrollTop = b.offsetTop - 60; });
  await page.mouse.move(842, 388); await wait(500);
}

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const srv = await startServer();
  const browser = await chromium.launch();
  const proof = { shots: [], errors: [], checks: {} };
  const shot = async (page, name) => { await wait(350); await page.screenshot({ path: path.join(OUT, `${name}.png`) }); proof.shots.push(`${name}.png`); };
  try {
    const page = await browser.newPage(PC);
    page.on('pageerror', (e) => proof.errors.push(e.message));
    await seed(page, srv.url, 'hollow', 't4:blood:physical', { basic: 30, block: 20 });
    await openStatus(page);
    proof.checks.rows = await page.evaluate(() => [...document.querySelectorAll('.bha-care__stats2 > *')].map((r) => r.textContent.replace(/\s+/g, ' ').trim()));
    await shot(page, '01-status-pc');
    if (!BEFORE) {
      await page.locator('[data-elem-line]').first().click();
      await wait(600);
      proof.checks.elemInfo = await page.evaluate(() => (document.querySelector('.bha-pop, .bha-dialog')?.textContent ?? '').replace(/\s+/g, ' ').trim());
      await shot(page, '02-element-info');
      await page.keyboard.press('Escape'); await wait(400);
    }
    proof.checks.overflowPc = await page.evaluate(() => { const b = document.querySelector('.bha-care__stats2'); return b ? b.scrollWidth - b.clientWidth : null; });
    await page.close();
    const phone = await browser.newPage(PHONE);
    phone.on('pageerror', (e) => proof.errors.push(e.message));
    await seed(phone, srv.url, 'shinigami', 't4:water:physical', { basic: 30, block: 20 });
    await openStatus(phone);
    proof.checks.overflowPhone = await phone.evaluate(() => { const b = document.querySelector('.bha-care__stats2'); return b ? [...b.querySelectorAll('*')].filter((n) => n.scrollWidth > n.clientWidth + 1 && getComputedStyle(n).overflow !== 'visible').length + ':' + (b.scrollWidth - b.clientWidth) : null; });
    proof.checks.phoneRows = await phone.evaluate(() => [...document.querySelectorAll('.bha-care__stats2 > *')].map((r) => r.textContent.replace(/\s+/g, ' ').trim()));
    await shot(phone, '03-status-phone');
    await phone.close();
    if (!BEFORE) {
      // 04 추가 데미지 입력(일반 공격 30%) 으로 바로 전투 — 평타 한 대에 숫자 하나 더
      const pg = await browser.newPage(PC);
      pg.on('pageerror', (e) => proof.errors.push(e.message));
      await seed(pg, srv.url, 'hollow', 't4:blood:physical', { basic: 30, block: 20 });
      await pg.getByRole('button', { name: /더보기/ }).first().click({ timeout: 3000 });
      await wait(400);
      await pg.getByRole('button', { name: '테스트', exact: true }).first().click({ timeout: 3000 });
      await wait(700);
      await pg.locator('.bha-test-page .bha-viewtitle, .bha-test-page [aria-haspopup]').first().click({ timeout: 2000 }).catch(() => {});
      await wait(300);
      await pg.getByRole('option', { name: '바로 전투' }).or(pg.getByRole('menuitemradio', { name: '바로 전투' })).or(pg.getByRole('button', { name: '바로 전투' })).first().click({ timeout: 3000 });
      await wait(600);
      await pg.getByRole('button', { name: '전투 들어가기' }).first().click({ timeout: 3000 });
      await wait(800);
      const ok = pg.getByRole('button', { name: '확인', exact: true }).filter({ visible: true });
      if (await ok.count()) await ok.last().click({ timeout: 3000 });
      await pg.waitForFunction(() => !!window.__bhaCombat && window.__bhaCombat.tick > 5, null, { timeout: 15000 });
      proof.checks.params = await pg.evaluate(() => window.__bhaCombat.params.extraDamage);
      await pg.evaluate(() => {
        const s = window.__bhaCombat;
        s.enemy.maxHp *= 50; s.enemy.hp = s.enemy.maxHp; s.player.maxHp *= 3; s.player.hp = s.player.maxHp;
        s.spawnTimer = 1e9; s.enemy.attackTimer = 1e9; s.enemy.actionTimer = 1e9; s.params.timeLimitSeconds = 1e6; s.petTimer = 1e9;
      });
      await pg.waitForFunction(() => (window.__bhaCombat.extraDealt ?? 0) > 0, null, { timeout: 10000 }).catch((e) => proof.errors.push('extra: ' + e));
      // 04 블록 한 번: 블록 숫자 + 추가 데미지(20%) 숫자가 따로
      await pg.evaluate(() => { const s = window.__bhaCombat; s.player.attackTimer = 1e9; });
      await wait(1300);
      const x0 = await pg.evaluate(() => window.__bhaCombat.extraDealt ?? 0);
      await pg.locator('.bha-battle [data-uid]').first().click({ timeout: 3000 }).catch((e) => proof.errors.push('cell: ' + e));
      await pg.waitForFunction((x) => (window.__bhaCombat.extraDealt ?? 0) > x, x0, { timeout: 10000 }).catch((e) => proof.errors.push('block extra: ' + e));
      await wait(380);
      proof.checks.blockExtra = await pg.evaluate((x) => (window.__bhaCombat.extraDealt ?? 0) - x, x0);
      proof.checks.floatsBlock = await pg.evaluate(() => document.querySelectorAll('.bha-battle__floats > *:not([hidden])').length);
      await pg.screenshot({ path: path.join(OUT, '04-battle-block-extra.png') }); proof.shots.push('04-battle-block-extra.png');
      // 05 일반 공격 치명(숫자가 뜨는 평타) + 추가 데미지(30%)
      await wait(1300);
      const x1 = await pg.evaluate(() => { const s = window.__bhaCombat; s.params.critChance = 1; s.params.critChanceMax = 1; s.player.attackTimer = 1; return s.extraDealt ?? 0; });
      await pg.waitForFunction((x) => (window.__bhaCombat.extraDealt ?? 0) > x, x1, { timeout: 10000 }).catch((e) => proof.errors.push('basic extra: ' + e));
      await wait(380);
      await pg.evaluate(() => { window.__bhaCombat.player.attackTimer = 1e9; });
      proof.checks.basicExtra = await pg.evaluate((x) => (window.__bhaCombat.extraDealt ?? 0) - x, x1);
      proof.checks.floatsBasic = await pg.evaluate(() => document.querySelectorAll('.bha-battle__floats > *:not([hidden])').length);
      await pg.screenshot({ path: path.join(OUT, '05-battle-basic-crit-extra.png') }); proof.shots.push('05-battle-basic-crit-extra.png');
      await pg.close();
    }
  } catch (e) {
    proof.errors.push(String(e && e.stack || e));
  } finally {
    fs.writeFileSync(path.join(OUT, 'proof.json'), JSON.stringify(proof, null, 2));
    console.log(JSON.stringify(proof, null, 2));
    await browser.close();
    srv.stop();
  }
})();
