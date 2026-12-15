// C.874 캡처: 호로 노멀·물리 4단계(마르티요) 진화 뒤 가방 '블록 장착' 탭 — 1번 칸 = 고유 블록(기합) 하나. PC 844×390 1배
// 실행: node scripts/c874-proof.cjs [저장 폴더]
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('playwright');
const { startServer } = require('./c276-proof.cjs');

const OUT = path.resolve(process.argv[2] || path.join(__dirname, '..', 'docs/captures/c874'));
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const srv = await startServer();
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage({ viewport: { width: 844, height: 390 }, deviceScaleFactor: 1 });
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    await page.goto(`${srv.url}?test=1`);
    await page.evaluate(() => localStorage.clear());
    const info = await page.evaluate(async () => {
      const g = await import('/src/game.ts');
      const slots = await import('/src/saveSlots.ts');
      const tut = await import('/src/engine/tutorial.ts');
      const tm = await import('/src/engine/testMode.ts');
      const ab = await import('/src/engine/absorb/index.ts');
      const cb = await import('/src/engine/combat/index.ts');
      const ev = await import('/src/engine/evolution/index.ts');
      const store = tm.testStorage(localStorage);
      const now = Date.now();
      const s = g.newSaveData('hollow', now);
      s.name = '테스트'; s.gender = 'male'; s.help.tutorialSeen = true;
      for (const id of tut.GUIDE_IDS) s.help.guides[id] = 'done';
      // 진화 전: 물 조·불 교를 끼고 노멀을 많이 흡수한 3단계 몸 → 노멀·물리 4단계(마르티요)
      s.evolution.tierIndex = 3;
      s.evolution.formId = 't4:normal:physical';
      s.evolution.formHistory = ['t2:base', 't3:normal', 't4:normal:physical'];
      s.build = { owned: ['t-water-a', 't-fire-b'], slots: ['t-water-a', 't-fire-b', null, null, null, null], equipOrder: ['t-water-a', 't-fire-b'], enhance: { normal: 12, water: 3, fire: 2 } };
      const before = [...s.build.slots];
      g.syncTrackFormMain(s);
      s.nest.hunger = 80; s.nest.condition = 90;
      slots.writeSlotSave(store, s, 1);
      slots.touchSlot(store, 1, now);
      const p = ab.buildCombatParams(s.build, 'hollow');
      ev.applyEvolutionToParams(p, s.evolution, 'hollow');
      const table = cb.spawnTableOf({ ...cb.defaultCombatParams(), ...p }).entries.filter((e) => e.kind === 'skill').map((e) => `${e.source.id}/${e.family} ${(e.chance * 100).toFixed(1)}%`);
      return { before, after: s.build.slots, main: s.build.main, table };
    });
    console.log(JSON.stringify(info));
    await page.goto(`${srv.url}?test=1`);
    await wait(1500);
    const cont = page.getByRole('button', { name: '이어하기' });
    if (await cont.count()) await cont.click({ timeout: 5000 });
    await wait(2500);
    for (let i = 0; i < 4 && (await page.locator('[data-dev-layer], .bha-tut').count()); i++) { await page.keyboard.press('Escape'); await wait(250); }
    await page.getByRole('button', { name: '가방' }).first().click({ timeout: 4000 });
    await wait(600);
    await page.locator('.bha-chest-page [role="tab"][data-tab="slots"]').first().click();
    await wait(900);
    console.log('칸:', JSON.stringify(await page.evaluate(() => [...document.querySelectorAll('.bha-sgcell')].map((b) => b.querySelector('.bha-sgcell__name')?.textContent ?? null))));
    await page.screenshot({ path: path.join(OUT, '01-martillo-blocks.png') });
    if (errors.length) console.log('오류:', errors.join(' | '));
  } finally {
    await browser.close();
    srv.stop();
  }
})();
