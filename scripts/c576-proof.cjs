// C.576 proof (C.575 캡처 손봄 — 마스터AT 2026-11-30: 능력치 칸 넘침·공격속도 상세 첫 줄) (GDD 8-1·11·7 v6.263 노력치 총력): 1배 844×390.
// 01 호로 4단계 상태 화면 — '노력치 n + 계승 c / 3200 — 노력치 총력 …' 줄 · 02 공격속도 칸 상세(능력치 끝 999 · 모든 수 끝 0.30초) · 03 사신 블록속도 칸 상세
// 실행: node scripts/c576-proof.cjs [저장 폴더]
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('playwright');
const { startServer } = require('./c276-proof.cjs');

const OUT = path.resolve(process.argv[2] || path.join(__dirname, '..', 'docs/captures/c576'));
const PC = { viewport: { width: 844, height: 390 }, deviceScaleFactor: 1 };
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

/** 4단계 몸 + 노력치 약 2,400 + 계승분 (환생 1회 몸) */
async function seed(page, url, factionId) {
  await page.goto(url);
  await page.evaluate(() => localStorage.clear());
  await page.evaluate(async (factionId) => {
    const g = await import('/src/game.ts');
    const tut = await import('/src/engine/tutorial.ts');
    const slots = await import('/src/saveSlots.ts');
    const now = Date.now();
    const s = g.newSaveData(factionId, now);
    s.name = '시험';
    s.gender = 'male';
    s.help.tutorialSeen = true;
    for (const id of tut.GUIDE_IDS) s.help.guides[id] = 'done';
    s.nest.hunger = 30;
    s.nest.condition = 90;
    const e = s.evolution;
    e.tierIndex = 3;
    e.formHistory = ['t2:base', 't3:normal', 't4:normal:physical'];
    e.formId = 't4:normal:physical';
    e.ev = { hp: 300, atk: 820, int: 60, def: 200, spr: 120, aspd: 700, bspd: 150 };
    e.carry = { hp: 20, atk: 30, int: 5, def: 10, spr: 10, aspd: 25, bspd: 10 };
    s.rebirth.count = 1;
    slots.writeSlotSave(localStorage, s, 1);
    slots.touchSlot(localStorage, 1, now);
  }, factionId);
  await page.goto(url);
  await wait(1500);
  const cont = page.getByRole('button', { name: '이어하기' });
  if (await cont.count()) await cont.click({ timeout: 5000 });
  await wait(2500);
}

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const srv = await startServer();
  const browser = await chromium.launch();
  const proof = { shots: [], errors: [], checks: {} };
  const shot = async (page, name) => { await wait(300); await page.screenshot({ path: path.join(OUT, `${name}.png`) }); proof.shots.push(`${name}.png`); };
  try {
    for (const [factionId, stat, name] of [['hollow', 'aspd', '02-hollow-aspd-detail'], ['shinigami', 'bspd', '03-shinigami-bspd-detail']]) {
      const page = await browser.newPage(PC);
      page.on('pageerror', (e) => proof.errors.push(e.message));
      await seed(page, srv.url, factionId);
      await page.locator('.bha-room__status').first().click({ timeout: 4000 });
      await wait(1000);
      proof.checks[`${factionId}.evLine`] = await page.evaluate(() => document.querySelector('[data-ev-cap]')?.textContent?.replace(/\s+/g, ' ').trim() ?? null);
      if (factionId === 'hollow') {
        await page.locator('.bha-stats .bha-statrow').first().evaluate((el) => el.scrollIntoView({ block: 'start' })).catch(() => {});
        await page.mouse.move(2, 2);
        await wait(300);
        await shot(page, '00-hollow-tier4-stat-cells');
        await page.locator('[data-ev-cap]').first().scrollIntoViewIfNeeded().catch(() => {});
        await wait(400);
        await shot(page, '01-hollow-tier4-ev-line');
      }
      await page.locator(`.bha-statrow[data-stat="${stat}"] .bha-care__celltip`).first().click();
      await wait(600);
      proof.checks[`${factionId}.${stat}Detail`] = await page.evaluate(() => document.querySelector('.bha-pop')?.textContent?.replace(/\s+/g, ' ').trim() ?? null);
      await shot(page, name);
      await page.close();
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
