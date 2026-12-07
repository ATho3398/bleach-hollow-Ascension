// C.673 proof (GDD 14-6 v6.400): 상태 화면 노력치 줄·장비 바로가기 줄
// 01 PC 상태 화면 능력치 칸 · 02 속성 피해 ⓘ · 03 폰 796×384 상태 화면 · 04 추가 데미지 입력 전투(숫자 하나 더)
// 실행: node scripts/c672-proof.cjs [저장 폴더] [before]
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('playwright');
const { startServer } = require('./c276-proof.cjs');

const OUT = path.resolve(process.argv[2] || path.join(__dirname, '..', 'docs/captures/c673'));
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
    await seed(page, srv.url, 'hollow', 't4:blood:physical', null);
    await page.getByRole('button', { name: '상태' }).first().click({ timeout: 4000 });
    await wait(900);
    await page.mouse.move(842, 388); await wait(400);
    proof.checks.evLine = await page.evaluate(() => document.querySelector('[data-ev-total]')?.textContent.replace(/\s+/g, ' ').trim());
    proof.checks.gearRow = await page.evaluate(() => document.querySelector('[data-gear]')?.textContent.replace(/\s+/g, ' ').trim());
    await shot(page, '01-status');
    await page.close();
  } catch (e) {
    proof.errors.push(String(e && e.stack || e));
  } finally {
    fs.writeFileSync(path.join(OUT, 'proof.json'), JSON.stringify(proof, null, 2));
    console.log(JSON.stringify(proof, null, 2));
    await browser.close();
    srv.stop();
  }
})();
