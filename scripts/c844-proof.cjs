// C.844 proof: 스테이지 창 가운데 = 정보 + 가져갈 타일 칸 5개 | 자동 진행 설정 칸, 아래 줄 [닫기][자동 진행][출발] (C.839 후속 — 마스터AW)
// 01 호로 스테이지 창 · 02 사신 스테이지 창(자동 진행 잠김) · 03 호로 다른 스테이지 + 설정 바꿈(자동 블록 끔·속성 모두 해제) · 04 호로 타일 3장 고른 뒤 — 1배 844×390
// 모든 열린 스테이지 창 · 설정 바꿈 · 타일 0→3 · 다시 열기에서 버튼·타일 칸·설정 칸 rect 가 같은지 proof.json. 실행: node scripts/c844-proof.cjs
const path = require('node:path');
const fs = require('node:fs');
const { chromium } = require('playwright');
const { startServer } = require('./c276-proof.cjs');

const OUT = path.resolve(__dirname, '../docs/captures/c844');
fs.mkdirSync(OUT, { recursive: true });
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

async function boot(page, url, fid, rebirth) {
  await page.goto(`${url}?test=1`);
  await page.evaluate(() => localStorage.clear());
  await page.evaluate(async ({ fid, rebirth }) => {
    const tm = await import('/src/engine/testMode.ts');
    const slots = await import('/src/saveSlots.ts');
    const store = tm.testStorage(localStorage);
    const now = Date.now();
    const s = tm.newTestSave(fid, now);
    s.name = '시험'; s.gender = 'male'; s.help.tutorialSeen = true;
    tm.setForm(s, fid === 'hollow' ? 't4:blood:physical' : 't4:fire:physical', now);
    tm.testClearChapters(s, 1);
    s.tiles.unlocked = true;
    const T = await import('/src/data/tiles/index.ts');
    const deck = T.deckTilesFor(fid).map((t) => t.id).filter((id) => !id.endsWith('-plus')).slice(0, 7);
    deck.forEach((id, i) => { s.tiles.collection[id] = 1 + (i % 3) * 2; });
    for (const g of Object.keys(s.help.guides)) s.help.guides[g] = 'done';
    s.rebirth.count = rebirth;
    s.adventure.memory = { mode: 'story', level: null, tiles: [] };
    slots.writeSlotSave(store, s, 1); slots.touchSlot(store, 1, now);
  }, { fid, rebirth });
  await page.goto(`${url}?test=1`); await wait(1500);
  await page.getByRole('button', { name: '이어하기' }).click({ timeout: 5000 }); await wait(2000);
  for (let i = 0; i < 4; i++) await page.getByRole('button', { name: /^(확인|닫기|건너뛰기)$/ }).first().click({ timeout: 300 }).catch(() => {});
  await page.locator('.bha-prop--outside').first().click(); await wait(900);
  await page.locator('.bha-worldmap [data-place="adventure"]').first().click(); await wait(2000);
}

const rowFacts = (page) => page.evaluate(() => {
  const rr = (e) => { if (!e) return null; const b = e.getBoundingClientRect(); return [Math.round(b.x), Math.round(b.y), Math.round(b.width), Math.round(b.height)]; };
  const slots = [...document.querySelectorAll('.bha-chmap__dialog [data-tile-slot]')].map(rr);
  const autoPanel = rr(document.querySelector('.bha-chmap__dialog [data-auto-run-panel]'));
  const autoBlocks = document.querySelector('.bha-chmap__dialog [data-auto-blocks]')?.getAttribute('aria-checked');
  const row = document.querySelector('.bha-chmap__dialog [data-depart-row]');
  const r = (e) => { const b = e.getBoundingClientRect(); return [Math.round(b.x * 100) / 100, Math.round(b.y * 100) / 100, Math.round(b.width * 100) / 100, Math.round(b.height * 100) / 100]; };
  const btns = row ? [...row.querySelectorAll(':scope > .bha-btn')] : [];
  const content = document.querySelector('.bha-chmap__dialog .bha-modal__content');
  return {
    screen: document.querySelector('[data-screen]')?.dataset.screen,
    title: document.querySelector('.bha-chmap__dialog .bha-modal__title')?.textContent,
    labels: btns.map((b) => b.textContent.trim()),
    rects: btns.map(r),
    overflow: btns.map((b) => b.scrollWidth > b.clientWidth + 1),
    contentScroll: content ? content.scrollHeight > content.clientHeight + 1 : null,
    picked: document.querySelector('.bha-chmap__dialog [data-tile-slots]')?.dataset.tilePicked,
    slots, autoPanel, autoBlocks,
    pageScroll: document.scrollingElement.scrollHeight > innerHeight,
  };
});
async function openStage(page, i) {
  await page.locator('.bha-chmap__node:not([disabled])').nth(i).click(); await wait(700);
  await page.evaluate(() => document.activeElement && document.activeElement.blur());
}
async function closeStage(page) { await page.locator('[data-stage-close]').click(); await wait(400); }
async function pickN(page, n) {
  await page.locator('.bha-chmap__dialog [data-tile-slot]').first().click(); await wait(400);
  await page.locator('[data-act="pick-clear"]').click().catch(() => {});
  const cards = page.locator('.bha-tpick__card');
  const cnt = await cards.count();
  let left = n;
  for (let i = 0; i < cnt && left > 0; i++) { await cards.nth(i).click(); left--; }
  await page.locator('[data-act="pick-ok"]').click(); await wait(400);
  await page.evaluate(() => document.activeElement && document.activeElement.blur());
}

(async () => {
  const srv = await startServer();
  const browser = await chromium.launch();
  const proof = { errors: [], runs: {} };
  for (const [fid, rebirth] of [['hollow', 1], ['shinigami', 0]]) {
    const ctx = await browser.newContext({ viewport: { width: 844, height: 390 }, deviceScaleFactor: 1 });
    const page = await ctx.newPage();
    page.on('pageerror', (e) => proof.errors.push(`${fid}: ${e.message}`));
    const run = { stages: [] };
    try {
      await boot(page, srv.url, fid, rebirth);
      await page.locator('[data-chapter-prev]').click(); await wait(600); // 1챕터 = 깬 스테이지 7개 + 보스
      const n = await page.locator('.bha-chmap__node:not([disabled])').count();
      for (let i = 0; i < n; i++) {
        await openStage(page, i);
        run.stages.push(await rowFacts(page));
        if (i === 0) await page.screenshot({ path: path.join(OUT, fid === 'hollow' ? '01-hollow-stage.png' : '02-shinigami-stage.png') });
        if (i === 1 && fid === 'hollow') {
          await page.locator('.bha-chmap__dialog [data-auto-blocks]').click(); await wait(200); // 설정 바꿈(자동 블록 끔) — 자리 그대로인지
          await page.locator('.bha-chmap__dialog [data-auto-absorb-none]').first().click(); await wait(200);
          run.stages.push(await rowFacts(page));
          await page.evaluate(() => document.activeElement && document.activeElement.blur());
          await page.screenshot({ path: path.join(OUT, '03-hollow-other-stage-auto-changed.png') });
        }
        if (i < n - 1) await closeStage(page);
      }
      // 마지막 연 창에서 타일 0 → 3
      run.before = await rowFacts(page);
      await pickN(page, 3);
      run.after = await rowFacts(page);
      if (fid === 'hollow') await page.screenshot({ path: path.join(OUT, '04-hollow-tiles-3.png') });
      // 닫았다 다시 열어도 3/5 유지
      await closeStage(page); await openStage(page, 0);
      run.reopen = await rowFacts(page);
      const all = [...run.stages, run.before, run.after, run.reopen];
      run.sameRects = new Set(all.map((s) => JSON.stringify(s.rects))).size === 1;
      run.sameSlots = new Set(all.map((s) => JSON.stringify(s.slots))).size === 1;
      run.sameAutoPanel = new Set(all.map((s) => JSON.stringify(s.autoPanel))).size === 1;
      // [출발] → 원정 화면
      await page.locator('.bha-chmap__dialog [data-sc="go"]').click(); await wait(1500);
      run.afterGo = await page.evaluate(() => document.querySelector('[data-screen]')?.dataset.screen ?? document.querySelector('.bha-app')?.className);
    } catch (e) { proof.errors.push(`${fid}: ${e.message}`); }
    proof.runs[fid] = run;
    await ctx.close();
  }
  await browser.close();
  srv.stop();
  fs.writeFileSync(path.join(OUT, 'proof.json'), JSON.stringify(proof, null, 2));
  for (const [fid, r] of Object.entries(proof.runs)) console.log(fid, 'stages', r.stages?.length, 'sameRects', r.sameRects, 'sameSlots', r.sameSlots, 'sameAuto', r.sameAutoPanel, 'slots', JSON.stringify(r.after?.slots), 'auto', JSON.stringify(r.after?.autoPanel), 'content', r.after?.contentScroll, 'pageScroll', r.after?.pageScroll, 'rects', JSON.stringify(r.before?.rects), 'labels', JSON.stringify(r.after?.labels), 'overflow', JSON.stringify(r.after?.overflow), 'reopen', r.reopen?.picked, 'afterGo', r.afterGo);
  console.log('errors', proof.errors);
})();
