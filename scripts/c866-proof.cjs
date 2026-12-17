// C.866 환생 캡처 (GDD 11-4 v6.580): 1배 844×390.
// 01 확인 창(첫 환생 — 영옥 줄 보임) · 02 확인 창(두 번째 환생 — 영옥 줄 없음) · 03 결과 '환생 완료'(첫 환생)
// 실행: node scripts/c866-proof.cjs [저장 폴더]
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('playwright');
const { startServer } = require('./c276-proof.cjs');

const OUT = path.resolve(process.argv[2] || path.join(__dirname, '..', 'docs/captures/c866'));
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

async function seed(page, url) {
  await page.goto(`${url}?test=1`);
  await page.evaluate(() => localStorage.clear());
  await page.evaluate(async () => {
    const g = await import('/src/game.ts');
    const tut = await import('/src/engine/tutorial.ts');
    const tm = await import('/src/engine/testMode.ts');
    const slots = await import('/src/saveSlots.ts');
    const store = tm.testStorage(localStorage);
    const now = Date.now();
    const s = g.newSaveData('hollow', now);
    s.name = '시험';
    s.gender = 'male';
    s.help.tutorialSeen = true;
    for (const id of tut.GUIDE_IDS) s.help.guides[id] = 'done';
    tm.fillAllUnlocked(s);
    slots.writeSlotSave(store, s, 1);
    slots.touchSlot(store, 1, now);
  });
  await page.goto(`${url}?test=1`);
  await wait(1500);
  const cont = page.getByRole('button', { name: '이어하기' });
  if (await cont.count()) await cont.click({ timeout: 5000 });
  await wait(2000);
}

async function confirmShot(page, count, file) {
  const r = await page.evaluate(async (count) => {
    const g = await import('/src/game.ts');
    const { getFaction } = await import('/src/data/factions/index.ts');
    const { rebirthConfirmView } = await import('/src/ui/rebirthView.ts');
    const s = g.newSaveData('hollow', Date.now());
    s.evolution.tierIndex = 3;
    s.evolution.ev = { hp: 300, atk: 400, int: 0, def: 200, spr: 0, aspd: 50, bspd: 0 };
    s.rebirth.count = count;
    const view = document.querySelector('.bha-lcd__view');
    rebirthConfirmView({ view }, getFaction('hollow'), s, { onNext: () => {} });
    const btn = document.querySelector('[data-sc="rebirth-next"]').getBoundingClientRect();
    return { jade: !!document.querySelector('[data-first-jade]'), pick: document.body.textContent.includes('가지고 갈'), btn: [btn.x, btn.y, btn.width, btn.height] };
  }, count);
  await wait(500);
  await page.screenshot({ path: path.join(OUT, file) });
  return r;
}

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const srv = await startServer();
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 844, height: 390 }, deviceScaleFactor: 1 });
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  const proof = {};
  try {
    await seed(page, srv.url);
    proof.first = await confirmShot(page, 0, '01-confirm-first.png');
    proof.second = await confirmShot(page, 1, '02-confirm-second.png');
    proof.result = await page.evaluate(async () => {
      const { getFaction } = await import('/src/data/factions/index.ts');
      const { rebirthView } = await import('/src/ui/rebirthView.ts');
      const record = { at: Date.now(), count: 1, factionId: 'hollow', prevFormId: null, prevTierIndex: 3, prevElements: [], keptTraitId: null, keptTraitIds: ['a', 'b', 'c', 'd'], carry: { hp: 30, atk: 40, int: 0, def: 20, spr: 0, aspd: 5, bspd: 0 }, runsCompleted: 5 };
      const lines = [];
      const view = document.querySelector('.bha-lcd__view');
      rebirthView(view, getFaction('hollow'), record, { jade: 10 }, () => {});
      lines.push(...[...document.querySelectorAll('.bha-evolve__line')].map((e) => e.textContent));
      return { lines };
    });
    await wait(1200);
    await page.screenshot({ path: path.join(OUT, '03-scene.png') });
    await wait(4200);
    proof.result.title = await page.evaluate(() => document.querySelector('.bha-evolve__title')?.textContent);
    await page.screenshot({ path: path.join(OUT, '04-result.png') });
  } finally {
    proof.errors = errors;
    fs.writeFileSync(path.join(OUT, 'proof.json'), JSON.stringify(proof, null, 2));
    await browser.close();
    srv.stop();
  }
})();
