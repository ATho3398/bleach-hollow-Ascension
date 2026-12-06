// C.661 proof (GDD 9-1 v6.388 각인석 6종): 1배 PC 844×390, 무기 탭 손잡이·칼날 상세.
// 실행: node scripts/c661-proof.cjs [저장 폴더]
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('playwright');
const { startServer } = require('./c276-proof.cjs');

const OUT = path.resolve(process.argv[2] || path.join(__dirname, '..', 'docs/captures/c661'));
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const srv = await startServer();
  const browser = await chromium.launch();
  const proof = { shots: [], errors: [], checks: {} };
  try {
    const page = await browser.newPage({ viewport: { width: 844, height: 390 }, deviceScaleFactor: 1 });
    page.on('pageerror', (e) => proof.errors.push(e.message));
    await page.goto(srv.url);
    await page.evaluate(() => localStorage.clear());
    await page.evaluate(async () => {
      const g = await import('/src/game.ts');
      const tut = await import('/src/engine/tutorial.ts');
      const slots = await import('/src/saveSlots.ts');
      const now = Date.now();
      const s = g.newSaveData('shinigami', now);
      s.name = '시험'; s.gender = 'male'; s.help.tutorialSeen = true;
      for (const id of tut.GUIDE_IDS) s.help.guides[id] = 'done';
      s.evolution.tierIndex = 3; s.evolution.formHistory = ['t2:base', 't3:water', 't4:water:physical']; s.evolution.formId = 't4:water:physical';
      s.shared.unlocks = { ...(s.shared.unlocks ?? {}), gear: now, weapon: now };
      s.shared.tradeCoins = 3000; s.shared.refineStones = 24;
      const wp = await import('/src/engine/weapon.ts');
      s.weapon = { parts: { handle: 4, guard: 3, blade: 6, engrave: 5 }, engraves: [wp.engraveId('aspd', 'epic'), wp.engraveId('blockShare', 'legendary')] };
      s.shared.engraves = { [wp.engraveId('element', 'rare')]: 2, [wp.engraveId('atk', 'normal')]: 1, [wp.engraveId('int', 'legendary')]: 1 };
      slots.writeSlotSave(localStorage, s, 1);
      slots.touchSlot(localStorage, 1, now);
    });
    await page.goto(srv.url);
    await wait(1500);
    await page.getByRole('button', { name: '이어하기' }).click({ timeout: 5000 });
    await wait(2500);
    await page.getByRole('button', { name: '가방' }).first().click({ timeout: 4000 });
    await wait(700);
    await page.locator('.bha-chest-page .bha-lcdpage__aside [role="tab"]', { hasText: '무기' }).first().click();
    await wait(600);
    for (const p of ['handle', 'guard', 'blade', 'engrave']) {
      await page.locator(`.bha-wpslot[data-part="${p}"]`).click();
      await wait(400);
      proof.checks[p] = await page.evaluate(() => (document.querySelector('.bha-hgdetail')?.textContent ?? '').replace(/\s+/g, ' ').trim());
    }
    await page.locator('.bha-wpslot[data-part="engrave"]').click();
    await wait(400);
    await page.screenshot({ path: path.join(OUT, '01-weapon-engrave.png') });
    proof.shots.push('01-weapon-engrave.png');
    await page.locator('.bha-wpengrave[data-engrave-slot="1"]').click();
    await wait(500);
    proof.checks.pick = await page.evaluate(() => (document.querySelector('.bha-shoppick')?.textContent ?? '').replace(/\s+/g, ' ').trim());
    await page.screenshot({ path: path.join(OUT, '02-engrave-pick.png') });
    proof.shots.push('02-engrave-pick.png');
  } catch (e) {
    proof.errors.push(String(e && e.stack || e));
  } finally {
    fs.writeFileSync(path.join(OUT, 'proof.json'), JSON.stringify(proof, null, 2));
    console.log(JSON.stringify(proof, null, 2));
    await browser.close();
    srv.stop();
  }
})();
