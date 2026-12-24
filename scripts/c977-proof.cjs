// C.977 proof: 모험 창 [자동 진행] = 누를 때만 설정 창 · 블록 종류 칩 · '모션 시간' 장신구
// 01 사신 스테이지 창 · 02 사신 설정 창 · 03 호로 무한 모험 창 · 04 호로 설정 창 · 05 환생 0 스테이지 창 · 06 영웅 모션 장신구 — 1배 844×390
// 실행: node scripts/c977-proof.cjs
const path = require('node:path');
const fs = require('node:fs');
const { chromium } = require('playwright');
const { startServer } = require('./c276-proof.cjs');

const OUT = path.resolve(__dirname, '../docs/captures/c977');
fs.mkdirSync(OUT, { recursive: true });
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

async function boot(page, url, fid, rebirth) {
  await page.goto(`${url}?test=1`);
  await page.evaluate(() => localStorage.clear());
  await page.evaluate(async ({ fid, rebirth }) => {
    const tm = await import('/src/engine/testMode.ts');
    const slots = await import('/src/saveSlots.ts');
    const G = await import('/src/engine/gear.ts');
    const store = tm.testStorage(localStorage);
    const now = Date.now();
    const s = tm.newTestSave(fid, now);
    s.name = '시험'; s.gender = 'male'; s.help.tutorialSeen = true;
    tm.setForm(s, fid === 'hollow' ? 't4:blood:physical' : 't4:fire:physical', now);
    tm.testClearChapters(s, 2);
    s.evolution.ascended = true;
    s.tiles.unlocked = true;
    const T = await import('/src/data/tiles/index.ts');
    T.deckTilesFor(fid).map((t) => t.id).filter((id) => !id.endsWith('-plus')).slice(0, 7).forEach((id, i) => { s.tiles.collection[id] = 1 + (i % 3) * 2; });
    for (const g of Object.keys(s.help.guides)) s.help.guides[g] = 'done';
    s.rebirth.count = rebirth;
    s.adventure.memory = { mode: 'story', level: null, tiles: [] };
    G.grantGear(s.shared.gear, G.rollGear({ kind: 'accessory', grade: 'epic', star: 4, opt: 'motion', epicAccessory: true }, () => 0.5), now);
    slots.writeSlotSave(store, s, 1); slots.touchSlot(store, 1, now);
  }, { fid, rebirth });
  await page.goto(`${url}?test=1`); await wait(1500);
  await page.getByRole('button', { name: '이어하기' }).click({ timeout: 5000 }); await wait(2000);
  for (let i = 0; i < 4; i++) await page.getByRole('button', { name: /^(확인|닫기|건너뛰기)$/ }).first().click({ timeout: 300 }).catch(() => {});
}
async function toMap(page) {
  await page.locator('.bha-prop--outside').first().click(); await wait(900);
  await page.locator('.bha-worldmap [data-place="adventure"]').first().click(); await wait(2000);
}
const facts = (page, sel) => page.evaluate((sel) => {
  const d = document.querySelector(sel);
  if (!d) return null;
  const c = d.querySelector('.bha-modal__content, .bha-itemmodal__desc');
  return {
    text: d.innerText.replace(/\s+/g, ' ').slice(0, 260), scroll: c ? c.scrollHeight > c.clientHeight + 1 : null,
    overflow: [...d.querySelectorAll('.bha-btn')].filter((b) => b.scrollWidth > b.clientWidth + 1).map((b) => b.textContent),
    foes: [...d.querySelectorAll('.bha-foefaces__cell')].length,
  };
}, sel);
const STAGE = '.bha-chmap__dialog', SET = '[data-item-dialog="auto-run"]';

(async () => {
  const srv = await startServer();
  const browser = await chromium.launch();
  const proof = { errors: [], runs: {} };
  await Promise.all([['shinigami', 1], ['hollow', 1], ['shinigami', 0]].map(async ([fid, rebirth]) => {
    const key = `${fid}-r${rebirth}`, run = proof.runs[key] = {};
    const ctx = await browser.newContext({ viewport: { width: 844, height: 390 }, deviceScaleFactor: 1 });
    const page = await ctx.newPage();
    page.setDefaultTimeout(6000);
    page.on('pageerror', (e) => proof.errors.push(`${key}: ${e.message}`));
    const shot = (n) => page.screenshot({ path: path.join(OUT, n) });
    try {
      await boot(page, srv.url, fid, rebirth);
      if (key === 'hollow-r1') {
        run.gear = await page.evaluate(async () => {
          const I = await import('/src/inventory.ts'), G = await import('/src/engine/gear.ts'), F = await import('/src/data/factions/index.ts');
          const it = G.rollGear({ kind: 'accessory', grade: 'epic', star: 4, opt: 'motion', epicAccessory: true }, () => 0.5);
          return [I.gearName(it, F.getFaction('hollow')), I.gearStatText({ ...it, plus: 0 }, F.getFaction('hollow'))];
        });
      }
      await toMap(page);
      await page.locator(`.bha-adv-hub [data-hub="${fid === 'hollow' ? 'endless' : 'story'}"]`).click();
      if (fid !== 'hollow') { await wait(700); await page.locator('.bha-chmap__node:not([disabled])').last().click(); }
      await wait(700);
      await page.evaluate(() => document.activeElement && document.activeElement.blur());
      run.stage = await facts(page, STAGE);
      await shot({ 'shinigami-r1': '01-stage.png', 'hollow-r1': '03-endless.png', 'shinigami-r0': '05-stage-locked.png' }[key]);
      await page.locator(`${STAGE} [data-auto-start]`).click({ force: true }); await wait(500);
      run.settings = await facts(page, SET);
      if (rebirth > 0) {
        await page.locator(`${SET} [data-auto-absorb="family-b"]`).click(); await wait(150);
        await page.evaluate(() => document.activeElement && document.activeElement.blur());
        await shot(fid === 'hollow' ? '04-auto-settings-hollow.png' : '02-auto-settings.png');
        const saved = () => page.evaluate(() => Object.values(localStorage).map((v) => /"autoAbsorb":\{[^}]*"families":(\[[^\]]*\])/.exec(v)?.[1]).filter(Boolean));
        // Esc = 설정 창만 닫힘(스테이지 창 그대로, 저장 안 함) → 다시 열어 [진행] = 저장 + 출발
        await page.keyboard.press('Escape'); await wait(300);
        run.afterBack = { settings: await page.locator(SET).count(), stage: await page.locator(STAGE).count() };
        await page.locator(`${STAGE} [data-auto-start]`).click(); await wait(400);
        run.reopened = await page.locator(`${SET} [data-auto-absorb="family-b"]`).getAttribute('aria-checked');
        await page.locator(`${SET} [data-auto-absorb="family-b"]`).click();
        await page.locator(`${SET} button`, { hasText: '진행' }).last().click(); await wait(1500);
        run.afterGo = await page.evaluate(() => document.querySelector('.bha-app')?.className);
        run.autoVeil = await page.locator('[data-auto-run]').count();
        run.saved = await saved();
      }
    } catch (e) { proof.errors.push(`${key}: ${e.message}`); }
    await ctx.close();
  }));
  await browser.close();
  srv.stop();
  fs.writeFileSync(path.join(OUT, 'proof.json'), JSON.stringify(proof, null, 2));
  console.log(JSON.stringify(proof, null, 1));
})();
