// C.871 환생 캡처 (GDD 11-4 v6.585): 1배 844×390.
// 01 확인 창(첫 환생 — 능력치별 상한 +n·영옥 줄) · 02 확인 창(두 번째) · 03·04 연출 중간 프레임(글자·커서 없음, 1단계 모습이 빛 속에서 드러남) · 05 결과(첫 환생 — 영옥 지급 창) · 06 결과(두 번째 — [둥지로]만)
// 실행: node scripts/c871-proof.cjs [저장 폴더]
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('playwright');
const { startServer } = require('./c276-proof.cjs');

const OUT = path.resolve(process.argv[2] || path.join(__dirname, '..', 'docs/captures/c871'));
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
    s.evolution.formId = 't4:fire:physical';
    s.evolution.formHistory = ['t2:base', 't3:fire', 't4:fire:physical'];
    s.evolution.ev = { hp: 900, atk: 800, int: 0, def: 400, spr: 0, aspd: 50, bspd: 0 };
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
    const scene = async (jade, count) => page.evaluate(async ({ jade, count }) => {
      const { getFaction } = await import('/src/data/factions/index.ts');
      const { rebirthView } = await import('/src/ui/rebirthView.ts');
      const { evolvedArtOf } = await import('/src/ui/evolvedArt.ts');
      const { roomOf } = await import('/src/engine/faction.ts');
      const g = await import('/src/game.ts');
      const art = evolvedArtOf(roomOf(getFaction('hollow')), g.newSaveData('hollow', 1));
      const record = { at: Date.now(), count, factionId: 'hollow', prevFormId: null, prevTierIndex: 3, prevElements: [], keptTraitId: null, keptTraitIds: [], carry: {}, runsCompleted: 5 };
      rebirthView(document.querySelector('.bha-lcd__view'), getFaction('hollow'), record, { jade }, () => {}, art);
    }, { jade, count });
    const text = () => page.evaluate(() => (document.querySelector('.bha-rebirth')?.innerText ?? '').replace(/\s+/g, ' ').trim());
    await scene(10, 1);
    await wait(500);
    proof.sceneText = await text();
    proof.sceneButtons = await page.evaluate(() => document.querySelectorAll('[data-rebirth-scene] button').length);
    proof.sceneFig = await page.evaluate(() => !!document.querySelector('[data-rebirth-scene] [data-evolve-fig]'));
    await page.screenshot({ path: path.join(OUT, '03-scene-early.png') });
    await wait(900);
    await page.screenshot({ path: path.join(OUT, '04-scene-mid.png') });
    await wait(2200);
    proof.resultFirstText = await text();
    await page.screenshot({ path: path.join(OUT, '05-result-first.png') });
    await scene(0, 2);
    await wait(3400);
    proof.resultSecondText = await text();
    await page.screenshot({ path: path.join(OUT, '06-result-second.png') });
  } finally {
    proof.errors = errors;
    fs.writeFileSync(path.join(OUT, 'proof.json'), JSON.stringify(proof, null, 2));
    await browser.close();
    srv.stop();
  }
})();
