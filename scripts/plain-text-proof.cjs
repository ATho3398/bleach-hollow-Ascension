// 감성 문구 금지 (GDD 14-6) 캡처: 1배 844×390.
// 01 패배 결과 화면(호로 '쓰러짐') · 02 환생 연출 호로 · 03 환생 연출 사신
// 실행: node scripts/plain-text-proof.cjs [저장 폴더]
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('playwright');
const { startServer } = require('./c276-proof.cjs');

const OUT = path.resolve(process.argv[2] || path.join(__dirname, '..', 'docs/captures/plain-text'));
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

async function seed(page, url, factionId) {
  await page.goto(`${url}?test=1`);
  await page.evaluate(() => localStorage.clear());
  await page.evaluate(async (factionId) => {
    const g = await import('/src/game.ts');
    const tut = await import('/src/engine/tutorial.ts');
    const tm = await import('/src/engine/testMode.ts');
    const slots = await import('/src/saveSlots.ts');
    const store = tm.testStorage(localStorage);
    const now = Date.now();
    const s = g.newSaveData(factionId, now);
    s.name = '시험';
    s.gender = 'male';
    s.help.tutorialSeen = true;
    for (const id of tut.GUIDE_IDS) s.help.guides[id] = 'done';
    tm.fillAllUnlocked(s);
    slots.writeSlotSave(store, s, 1);
    slots.touchSlot(store, 1, now);
  }, factionId);
  await page.goto(`${url}?test=1`);
  await wait(1500);
  const cont = page.getByRole('button', { name: '이어하기' });
  if (await cont.count()) await cont.click({ timeout: 5000 });
  await wait(2000);
}

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const srv = await startServer();
  const { url } = srv;
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 844, height: 390 }, deviceScaleFactor: 1 });
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  const proof = {};
  try {
    await seed(page, url, 'hollow');
    proof.result = await page.evaluate(async () => {
      const { createExpedition } = await import('/src/engine/expedition/index.ts');
      const { getFaction } = await import('/src/data/factions/index.ts');
      const { resultView } = await import('/src/ui/resultView.ts');
      const exp = createExpedition({ factionId: 'hollow', seed: 3, hunger: 40, condition: 90, deck: ['prey-nest-a', 'rest-a'] });
      exp.endReason = 'battle-lost';
      exp.phase = 'ended';
      exp.outcome = 'defeated';
      resultView(document.querySelector('.bha-lcd__view'), getFaction('hollow'), exp, () => {}, { newTraits: 0, evolvedTo: null, newTitles: [] });
      return document.querySelector('.bha-result__title')?.textContent ?? null;
    });
    await wait(600);
    await page.screenshot({ path: path.join(OUT, '01-result-lose.png') });
    for (const [i, fid] of [[2, 'hollow'], [3, 'shinigami']]) {
      if (fid !== 'hollow') await seed(page, url, fid);
      proof[`rebirth-${fid}`] = await page.evaluate(async (fid) => {
        const { getFaction } = await import('/src/data/factions/index.ts');
        const { rebirthView } = await import('/src/ui/rebirthView.ts');
        const f = getFaction(fid);
        const record = { at: Date.now(), count: 1, factionId: fid, prevFormId: null, prevTierIndex: 3, prevElements: [], keptTraitId: null, carry: { hp: 0, atk: 0, int: 0, def: 0, spr: 0, aspd: 0, bspd: 0 }, runsCompleted: 5 };
        rebirthView(document.querySelector('.bha-lcd__view'), f, record, { jade: 0 }, () => {});
        return [...document.querySelectorAll('.bha-evolve__line')].map((e) => e.textContent);
      }, fid);
      await wait(2600);
      await page.screenshot({ path: path.join(OUT, `0${i}-rebirth-${fid}.png`) });
    }
  } finally {
    proof.errors = errors;
    fs.writeFileSync(path.join(OUT, 'proof.json'), JSON.stringify(proof, null, 2));
    await browser.close();
    srv.stop();
  }
  console.log(JSON.stringify(proof, null, 2));
})();
