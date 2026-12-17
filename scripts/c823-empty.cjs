// C.823 소모품 0개 화면 점검 (1배): 호로·사신 × 가로/세로 — 가방 장비 탭 · 모험 전투 화면 [소모품] 누름. 인자 = 저장 폴더
const path = require('node:path');
const { chromium } = require('playwright');
const { startServer } = require('./c276-proof.cjs');
const OUT = process.argv[2];
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
(async () => {
  const srv = await startServer();
  const browser = await chromium.launch();
  const facts = {}; const errors = [];
  for (const fac of ['hollow', 'shinigami']) for (const [ori, vp] of [['land', { width: 844, height: 390 }], ['port', { width: 390, height: 844 }]]) {
    const page = await browser.newPage({ viewport: vp, deviceScaleFactor: 1 });
    page.on('pageerror', (e) => errors.push(e.message));
    const seed = async (battle) => {
      await page.goto(`${srv.url}?test=1`); await page.evaluate(() => localStorage.clear());
      await page.evaluate(async ([fac, battle]) => {
        const tm = await import('/src/engine/testMode.ts'); const slots = await import('/src/saveSlots.ts');
        const E = await import('/src/engine/expedition/index.ts'); const G = await import('/src/game.ts');
        const store = tm.testStorage(localStorage); const now = Date.now();
        const s = tm.newTestSave(fac, now); s.name = '시험'; s.gender = 'male'; s.help.tutorialSeen = true;
        s.shared.items = {}; s.shared.battleItem = null; s.rebirth.count = 1;
        if (battle) {
          const exp = E.createExpedition({ factionId: fac, seed: 4243, runId: G.nextRunId(s), hunger: s.nest.hunger, condition: s.nest.condition, deck: [], build: s.build, evolution: s.evolution, stage: { id: '1-1', diff: 'normal', mode: 'endless', level: 1 }, branch: { auto: false } });
          for (let g = 0; g < 500 && exp.phase === 'moving'; g++) { if (E.advance(exp) === null && exp.phase === 'moving' && E.branchChoices(exp).length > 0) E.enterBranchNode(exp, E.branchChoices(exp)[0]); }
          s.activeExpedition = E.serializeExpedition(exp, 1, now); s.lastScreen = 'expedition';
        }
        slots.writeSlotSave(store, s, 1); slots.touchSlot(store, 1, now);
      }, [fac, battle]);
      await page.goto(`${srv.url}?test=1`); await wait(1500);
      await page.getByRole('button', { name: '이어하기' }).click({ timeout: 5000 }); await wait(2500);
      for (let i = 0; i < 4; i++) await page.locator('.bha-confirm .bha-btn').filter({ hasText: /^(나중에|닫기|확인)$/ }).first().click({ timeout: 300 }).catch(() => {});
    };
    const key = `${fac}-${ori}`;
    await seed(false);
    await page.locator('.bha-room__scene .bha-prop[data-prop="chest"]').first().click({ timeout: 3000 }).catch(() => {}); await wait(800);
    await page.locator('[data-tab="gear"]').first().click().catch(() => {}); await wait(500);
    facts[key] = { bagTabs: await page.evaluate(() => [...document.querySelectorAll('.bha-chest-page [role="tab"]')].map((n) => n.textContent.trim()).join('|')), battleSlot: await page.locator('.bha-eqslot--battle').count() };
    await page.locator('.bha-eqslot--battle').first().click().catch(() => {}); await wait(400);
    facts[key].slotPicker = await page.locator('.bha-shoppick, .bha-overlay [role="dialog"], .bha-pickdialog').count();
    await page.screenshot({ path: path.join(OUT, `02-empty-bag-${key}.png`) });
    await seed(true);
    for (let t = 0; t < 60; t++) { if (await page.locator('.bha-battle').count()) break; await page.mouse.click(vp.width / 2, vp.height / 2).catch(() => {}); await wait(250); }
    await wait(1500);
    const item = page.locator('.bha-v2role--item').first();
    facts[key].battleItemBtn = await item.count();
    await item.click({ timeout: 1500 }).catch(() => {}); await wait(500);
    facts[key].battlePicker = await page.evaluate(() => document.querySelector('.bha-overlay')?.innerText?.replace(/\n+/g, ' | ').slice(0, 80) ?? null);
    await page.screenshot({ path: path.join(OUT, `02-empty-battle-${key}.png`) });
    await page.close();
  }
  console.log(JSON.stringify(facts, null, 1)); if (errors.length) console.log(errors.slice(0, 5).join('\n'));
  await browser.close(); srv.stop(); process.exit(0);
})();
