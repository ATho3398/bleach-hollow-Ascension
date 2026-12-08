// C.697 전설 장비 상세 창 ③안 proof (GDD 9-1 v6.412) (GDD 9-2·5-3 v6.390 대장장이): 1배 PC 844×390.
// 01 대장장이 잠김 · 02 열림(호로·사신) · 03 제작 미리 보기 · 04 소모품 제작 · 05 가방 전설 강화 재료 · 06/07 장비 상점 [장비]/[장신구]
// 실행: node scripts/c663-proof.cjs [저장 폴더]
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('playwright');
const { startServer } = require('./c276-proof.cjs');

const OUT = path.resolve(process.argv[2] || path.join(__dirname, '..', 'docs/captures/c697'));
const PC = { viewport: { width: 844, height: 390 }, deviceScaleFactor: 1 };
const PHONE = { viewport: { width: 796, height: 384 }, deviceScaleFactor: 1, isMobile: true, hasTouch: true };
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

async function seed(page, url, factionId, opt = {}) {
  await page.goto(`${url}?test=1`);
  await page.evaluate(() => localStorage.clear());
  await page.evaluate(async ({ factionId, opt }) => {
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
    if (opt.ascended) { s.evolution.ascended = true; s.shared.unlocks.smith = now; s.shared.unlocks.accessory = now; } else { delete s.shared.unlocks.smith; }
    if (opt.mats) { const mats = await import('/src/data/materials/index.ts'); for (const m of mats.MATERIAL_IDS) s.shared.items[m] = 30; }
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
    const lga = add({ kind: 'armor', grade: 'legendary', star: 4, legend: 'lg-onmitsu-gaiters' });
    lga.opts[0].up = 3; lga.opts[0].q = 0.82; lga.opts[1].q = 0.55; lga.opts[2].q = 0.2; lga.opts[2].up = 1;
    gear.syncLegendStats(lga);
    s.shared.tradeCoins = 5000;
    gear.equipGear(s.shared.gear, armor.uid);
    gear.equipGear(s.shared.gear, fire.uid, 'acc1');
    gear.equipGear(s.shared.gear, block.uid, 'acc2');
    gear.equipGear(s.shared.gear, lg.uid, 'acc3');
    slots.writeSlotSave(store, s, 1);
    slots.touchSlot(store, 1, now);
    window.__uids = { armor: armor.uid, fire: fire.uid, lg: lg.uid };
  }, { factionId, opt });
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
  const shot = async (page, name) => { await wait(400); await page.screenshot({ path: path.join(OUT, `${name}.png`) }); proof.shots.push(`${name}.png`); };
  const txt = (page, sel) => page.evaluate((sel) => [...document.querySelectorAll(sel)].map((e) => e.innerText.replace(/\s+/g, ' ').trim()), sel);
  try {
    for (const [tag, opt] of [['pc', PC], ['phone', PHONE]]) {
      const page = await browser.newPage(opt);
      page.on('pageerror', (e) => proof.errors.push(e.message));
      await seed(page, srv.url, 'hollow', { ascended: true, mats: true });
      await openEquip(page);
      await page.locator('.bha-eqright .bha-itemcard', { hasText: '은밀기동' }).first().click();
      await wait(700);
      proof.checks[`${tag}.detail`] = (await txt(page, '.bha-legendmodal'))[0];
      if (tag === 'phone') { await shot(page, '06-detail-phone'); await page.close(); continue; }
      await shot(page, '01-detail');
      await page.locator('[data-opt-act="refine"]').click();
      await wait(600);
      proof.checks.refine = (await txt(page, '[data-item-dialog="legend-refine"]'))[0];
      await shot(page, '02-refine-confirm');
      await page.locator('[data-opt-info]').click();
      await wait(600);
      proof.checks.info = (await txt(page, '[data-item-dialog="legend-opt-info"]'))[0];
      await shot(page, '03-opt-info');
      await page.locator('[data-opt-row="hp"]').click();
      await wait(400);
      proof.checks.hpGrades = await txt(page, '.bha-lginfo__grades:not([hidden]) .bha-lginfo__grade');
      await shot(page, '04-opt-info-hp-grades');
      for (let i = 0; i < 2; i++) { await page.keyboard.press('Escape'); await wait(400); }
      await page.locator('[data-legend-help]').click();
      await wait(600);
      proof.checks.help = (await txt(page, '[data-item-dialog="legend-help"]'))[0];
      await shot(page, '05-help');
      await page.close();
    }
  } catch (err) {
    proof.errors.push(String(err).slice(0, 400));
  } finally {
    fs.writeFileSync(path.join(OUT, 'proof.json'), JSON.stringify(proof, null, 2));
    await browser.close();
    srv.stop();
    console.log(JSON.stringify(proof, null, 2));
  }
})();
