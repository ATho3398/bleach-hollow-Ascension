// C.675 proof (GDD 10·14 v6.402 잠김 화면 공용): 1배
// 01 호로 장비 탭 잠김(전투 소모품 칸 열림) · 02 호로 무기 탭 잠김(무기 문구) · 03 사신 무기 탭 잠김(장비 열림) · 04 사신 장비 상점 장신구 탭 · 05 폰 호로 타일 탭
// 실행: node scripts/c674-proof.cjs [저장 폴더]
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('playwright');
const { startServer } = require('./c276-proof.cjs');

const OUT = path.resolve(process.argv[2] || path.join(__dirname, '..', 'docs/captures/c675'));
const PC = { viewport: { width: 844, height: 390 }, deviceScaleFactor: 1 };
const PHONE = { viewport: { width: 796, height: 384 }, deviceScaleFactor: 1, isMobile: true, hasTouch: true };
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

async function seed(page, url, factionId, form, unlocks) {
  await page.goto(`${url}?test=1`);
  await page.evaluate(() => localStorage.clear());
  await page.evaluate(async ({ factionId, form, unlocks }) => {
    const tm = await import('/src/engine/testMode.ts');
    const slots = await import('/src/saveSlots.ts');
    const store = tm.testStorage(localStorage);
    const now = Date.now();
    const game = await import('/src/game.ts');
    const tut = await import('/src/engine/tutorial.ts');
    const s = game.newSaveData(factionId, now);
    s.name = '시험'; s.gender = 'male'; s.help.tutorialSeen = true;
    for (const g of tut.GUIDE_IDS) s.help.guides[g] = 'done';
    if (form) tm.setForm(s, form, now);
    s.shared.unlocks = Object.fromEntries(unlocks.map((k) => [k, 0]));
    s.tiles.unlocked = unlocks.includes('tiles');
    slots.writeSlotSave(store, s, 1);
    slots.touchSlot(store, 1, now);
  }, { factionId, form, unlocks });
  await page.goto(`${url}?test=1`);
  await wait(1500);
  const cont = page.getByRole('button', { name: '이어하기' });
  if (await cont.count()) await cont.click({ timeout: 5000 });
  await wait(2500);
  for (let i = 0; i < 5; i++) await page.getByRole('button', { name: /^(확인|닫기|건너뛰기)$/ }).first().click({ timeout: 300 }).catch(() => {});
}

async function bagTab(page, name) {
  if (!(await page.locator('.bha-chest-page').count())) { await page.getByRole('button', { name: '가방' }).first().click({ timeout: 4000 }); await wait(700); }
  await page.locator('.bha-chest-page .bha-lcdpage__aside [role="tab"]', { hasText: name }).first().click();
  await wait(600);
  await page.mouse.move(842, 388); await wait(200);
}

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const srv = await startServer();
  const browser = await chromium.launch();
  const proof = { shots: [], errors: [], checks: {} };
  const shot = async (page, name) => { await wait(300); await page.screenshot({ path: path.join(OUT, `${name}.png`) }); proof.shots.push(`${name}.png`); };
  const lockInfo = (page) => page.evaluate(() => [...document.querySelectorAll('.bha-lockscreen')].map((n) => { const r = n.getBoundingClientRect(); return `${n.dataset.locked}|${n.querySelector('.bha-lockscreen__text').textContent}|${Math.round(r.width)}x${Math.round(r.height)}`; }));
  try {
    let page = await browser.newPage(PC);
    page.on('pageerror', (e) => proof.errors.push(e.message));
    await seed(page, srv.url, 'hollow', null, ['tiles', 'battleItem']);
    await bagTab(page, '장비'); proof.checks.hGear = await lockInfo(page); await shot(page, '01-hollow-gear-locked');
    await bagTab(page, '무기'); proof.checks.hWeapon = await lockInfo(page); await shot(page, '02-hollow-weapon-locked');
    await page.close();
    page = await browser.newPage(PC);
    page.on('pageerror', (e) => proof.errors.push(e.message));
    await seed(page, srv.url, 'shinigami', null, ['tiles', 'battleItem', 'gear']);
    await bagTab(page, '무기'); proof.checks.sWeapon = await lockInfo(page); await shot(page, '03-shinigami-weapon-locked');
    await page.close();
    page = await browser.newPage(PHONE);
    page.on('pageerror', (e) => proof.errors.push(e.message));
    await seed(page, srv.url, 'hollow', null, []);
    await bagTab(page, '타일'); proof.checks.phoneTiles = await lockInfo(page); await shot(page, '04-phone-hollow-tiles-locked');
    await bagTab(page, '장비'); proof.checks.phoneGear = await lockInfo(page); await shot(page, '05-phone-hollow-gear-locked');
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
