// C.657 proof (GDD 9-1·9-2·9-3 v6.384 장비 개편 1차): 1배, PC 844×390 (+ 폰 796×384 장비 탭 한 장).
// 01 호로 장비 탭 3+3 · 02 사신 장비 탭 3+3 · 03 방어구 상세 · 04 장신구 상세 · 05 전설 상세('전설 옵션: 준비 중') · 06 폰 장비 탭
// 실행: node scripts/c657-proof.cjs [저장 폴더]
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('playwright');
const { startServer } = require('./c276-proof.cjs');

const OUT = path.resolve(process.argv[2] || path.join(__dirname, '..', 'docs/captures/c657'));
const PC = { viewport: { width: 844, height: 390 }, deviceScaleFactor: 1 };
const PHONE = { viewport: { width: 796, height: 384 }, deviceScaleFactor: 1, isMobile: true, hasTouch: true };
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

async function seed(page, url, factionId) {
  await page.goto(`${url}?test=1`);
  await page.evaluate(() => localStorage.clear());
  await page.evaluate(async ({ factionId }) => {
    const tm = await import('/src/engine/testMode.ts');
    const slots = await import('/src/saveSlots.ts');
    const gear = await import('/src/engine/gear.ts');
    const store = tm.testStorage(localStorage);
    const now = Date.now();
    const s = tm.newTestSave(factionId, now);
    s.name = '시험';
    s.gender = 'male';
    s.help.tutorialSeen = true;
    tm.setForm(s, factionId === 'shinigami' ? 't4:water:physical' : 't4:blood:physical', now);
    let k = 0;
    const rand = () => [0.31, 0.62, 0.15, 0.87, 0.44][k++ % 5];
    const add = (o) => gear.grantGear(s.shared.gear, gear.rollGear(o, rand), now);
    const armor = add({ kind: 'armor', grade: 'epic', star: 4, opt: 'dodge' });
    add({ kind: 'armor', grade: 'rare', star: 4, opt: 'both' });
    add({ kind: 'armor', grade: 'normal', star: 3, opt: 'def' });
    const fire = add({ kind: 'accessory', grade: 'normal', star: 4, opt: 'el:fire' });
    const block = add({ kind: 'accessory', grade: 'epic', star: 4, opt: 'block', epicAccessory: true });
    add({ kind: 'accessory', grade: 'normal', star: 4, opt: 'allStat' });
    const lg = add({ kind: 'accessory', grade: 'legendary', star: 4, legend: 'lg-substitute-badge' });
    lg.plus = 2;
    add({ kind: 'armor', grade: 'legendary', star: 4, legend: 'lg-onmitsu-gaiters' });
    gear.equipGear(s.shared.gear, armor.uid);
    gear.equipGear(s.shared.gear, fire.uid, 'acc1');
    gear.equipGear(s.shared.gear, block.uid, 'acc2');
    gear.equipGear(s.shared.gear, lg.uid, 'acc3');
    slots.writeSlotSave(store, s, 1);
    slots.touchSlot(store, 1, now);
    window.__uids = { armor: armor.uid, fire: fire.uid, lg: lg.uid };
  }, { factionId });
  await page.goto(`${url}?test=1`);
  await wait(1500);
  const cont = page.getByRole('button', { name: '이어하기' });
  if (await cont.count()) await cont.click({ timeout: 5000 });
  await wait(2500);
  for (let i = 0; i < 4; i++) await page.getByRole('button', { name: /^(확인|닫기|건너뛰기)$/ }).first().click({ timeout: 300 }).catch(() => {});
}

async function openEquip(page) {
  await page.getByRole('button', { name: '가방' }).first().click({ timeout: 4000 });
  await wait(700);
  await page.locator('.bha-chest-page .bha-lcdpage__aside [role="tab"]', { hasText: '장비' }).first().click();
  await wait(700);
}

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const srv = await startServer();
  const browser = await chromium.launch();
  const proof = { shots: [], errors: [], checks: {} };
  const shot = async (page, name) => { await wait(350); await page.screenshot({ path: path.join(OUT, `${name}.png`) }); proof.shots.push(`${name}.png`); };
  const cols = (page) => page.evaluate(() => [...document.querySelectorAll('.bha-eqdoll .bha-eqcol')].map((c) => [...c.querySelectorAll('.bha-eqslot')].map((b) => b.dataset.slot ?? b.className)));
  const dialogText = (page) => page.evaluate(() => (document.querySelector('.bha-itemdialog')?.textContent ?? '').replace(/\s+/g, ' ').trim());
  const openCard = async (page, nameRe) => {
    await page.locator('.bha-eqright .bha-itemcard', { hasText: nameRe }).first().click();
    await wait(600);
  };
  const closeDialog = async (page) => { await page.keyboard.press('Escape'); await wait(400); };
  try {
    for (const fid of ['hollow', 'shinigami']) {
      const page = await browser.newPage(PC);
      page.on('pageerror', (e) => proof.errors.push(`${fid}: ${e.message}`));
      await seed(page, srv.url, fid);
      await openEquip(page);
      proof.checks[`${fid}.cols`] = await cols(page);
      proof.checks[`${fid}.tabs`] = await page.evaluate(() => [...document.querySelectorAll('[aria-label="장비 분류"] [role="tab"]')].map((t) => t.textContent.trim()));
      proof.checks[`${fid}.battleBtn`] = await page.evaluate(() => null);
      await shot(page, `0${fid === 'hollow' ? 1 : 2}-${fid}-equip-3x3`);
      if (fid === 'hollow') {
        await openCard(page, /영웅 회피/);
        proof.checks.armorDetail = await dialogText(page);
        await shot(page, '03-armor-detail');
        await closeDialog(page);
        await openCard(page, /^불 장신구/);
        proof.checks.accDetail = await dialogText(page);
        await shot(page, '04-accessory-detail');
        await closeDialog(page);
        await openCard(page, /사신대행증/);
        proof.checks.legendDetail = await dialogText(page);
        await shot(page, '05-legend-detail');
        await closeDialog(page);
      }
      await page.close();
    }
    const ph = await browser.newPage(PHONE);
    ph.on('pageerror', (e) => proof.errors.push(`phone: ${e.message}`));
    await seed(ph, srv.url, 'hollow');
    await openEquip(ph);
    proof.checks['phone.cols'] = await cols(ph);
    await shot(ph, '06-phone-equip-3x3');
    await ph.close();
  } catch (e) {
    proof.errors.push(String(e && e.stack || e));
  } finally {
    fs.writeFileSync(path.join(OUT, 'proof.json'), JSON.stringify(proof, null, 2));
    console.log(JSON.stringify(proof, null, 2));
    await browser.close();
    srv.stop();
  }
})();
