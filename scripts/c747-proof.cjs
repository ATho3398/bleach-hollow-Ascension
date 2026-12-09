// C.747 proof (GDD 8-5 진화 결과 '달라진 점' — 체력 회복 줄·특성 머리말·고정 능력치 문구·이유 글 삭제, 실제 능력치 전 → 후): PC 844×390 1배
// 실제 경로: 연출 차례(evolution.pending)가 있는 세이브 → [이어하기] → 방에서 진화 연출 → 화면 터치 → 결과
// 00 1→2단계 · 01 3→4단계(호로 아쥬커스 → 바스트로데, 특성 받음) · 02 2→3단계(길리안 → 아쥬커스) · 03 빈사 상태로 3→4단계(체력 줄 없음)
// 실행: node scripts/c747-proof.cjs [저장 폴더]
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('playwright');
const { startServer } = require('./c276-proof.cjs');

const OUT = path.resolve(process.argv[2] || path.join(__dirname, '..', 'docs/captures/c747'));
const PC = { viewport: { width: 844, height: 390 }, deviceScaleFactor: 1 };
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

async function seed(page, url, target, collapsed) {
  await page.goto(`${url}?test=1`);
  await page.evaluate(() => localStorage.clear());
  await page.evaluate(async ({ target, collapsed }) => {
    const g = await import('/src/game.ts');
    const slots = await import('/src/saveSlots.ts');
    const tut = await import('/src/engine/tutorial.ts');
    const tm = await import('/src/engine/testMode.ts');
    const store = tm.testStorage(localStorage);
    const now = Date.now();
    const s = g.newSaveData('hollow', now);
    s.name = '테스트'; s.gender = 'male'; s.help.tutorialSeen = true;
    for (const id of tut.GUIDE_IDS) s.help.guides[id] = 'done';
    s.nest.hunger = 80; s.nest.condition = 90;
    tm.testPrepareEvolve(s, target, now);
    const traits = ['t-thunder-a', 't-thunder-c'];
    while (s.build.slots.length < 4) s.build.slots.push(null);
    traits.forEach((t, i) => { s.build.slots[i] = t; if (!s.build.owned.includes(t)) s.build.owned.push(t); });
    s.build.equipOrder = [...traits];
    if (collapsed) { s.nest.collapsed = true; g.setHomeHpOf?.(s, 0.05); }
    s.evolution.pending = { hunger: 80, condition: 90, runId: 0 };
    g.checkUnlocks?.(s, now);
    slots.writeSlotSave(store, s, 1);
    slots.touchSlot(store, 1, now);
  }, { target, collapsed });
  await page.goto(`${url}?test=1`);
  await wait(1500);
  const cont = page.getByRole('button', { name: '이어하기' });
  if (await cont.count()) await cont.click({ timeout: 5000 });
}

async function capture(browser, url, proof, name, target, collapsed) {
  const page = await browser.newPage(PC);
  page.on('pageerror', (e) => proof.errors.push(`${name}: ${e.message}`));
  try {
    await seed(page, url, target, collapsed);
    await page.locator('.bha-evolve__tapgo').waitFor({ state: 'visible', timeout: 20000 });
    await page.locator('.bha-evolve__tapgo').click({ timeout: 3000 });
    await wait(900);
    proof.checks[name] = await page.evaluate(() => ({
      title: document.querySelector('.bha-evolve__title')?.textContent,
      left: document.querySelector('.bha-evolve__resmain')?.textContent.replace(/\s+/g, ' ').trim(),
      rows: [...document.querySelectorAll('.bha-evolve__info .bha-info__row')].map((r) => r.textContent.replace(/\s+/g, ' ').trim()),
      clipped: (() => { const box = document.querySelector('.bha-evolve__effects').getBoundingClientRect(); return [...document.querySelectorAll('.bha-evolve__stat')].filter((c) => c.getBoundingClientRect().bottom > box.bottom - 2).map((c) => c.textContent); })(),
      stats: [...document.querySelectorAll('.bha-evolve__stat')].map((c) => `${c.className.includes('--up') ? '+' : '-'} ${c.textContent}`),
    }));
    await page.screenshot({ path: path.join(OUT, `${name}.png`) });
    proof.shots.push(`${name}.png`);
  } catch (err) {
    proof.errors.push(`${name}: ${String(err && err.message || err).slice(0, 300)}`);
    await page.screenshot({ path: path.join(OUT, `${name}-fail.png`) }).catch(() => {});
  }
  await page.close();
}

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const srv = await startServer();
  const browser = await chromium.launch();
  const proof = { shots: [], errors: [], checks: {} };
  try {
    await capture(browser, srv.url, proof, '00-tier1to2', 't2:base', false);
    await capture(browser, srv.url, proof, '01-tier3to4', 't4:thunder:special', false);
    await capture(browser, srv.url, proof, '02-tier2to3', 't3:thunder', false);
    await capture(browser, srv.url, proof, '03-tier3to4-dying', 't4:thunder:special', true);
  } finally {
    fs.writeFileSync(path.join(OUT, 'proof.json'), JSON.stringify(proof, null, 2));
    await browser.close();
    await srv.close?.();
    console.log(JSON.stringify(proof, null, 1));
    process.exit(0);
  }
})();
