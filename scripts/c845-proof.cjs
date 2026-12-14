// C.845 proof: 무한 모험 창 = 스토리 스테이지 창과 같은 틀 (왼쪽 난이도·보상·적·타일 칸 | 오른쪽 자동 진행 설정 | [닫기][자동 진행][출발])
// 01 호로 무한 모험 창 · 02 사신 무한 모험 창 · 03 호로 난이도 바꾼 뒤 + 타일 3/5 + 설정 바꿈 — 1배 844×390. 사신 환생 0 = [무한 모험] 잠김(자물쇠·환생 1회) 사실만 proof.json
// 실행: node scripts/c845-proof.cjs
const path = require('node:path');
const fs = require('node:fs');
const { chromium } = require('playwright');
const { startServer } = require('./c276-proof.cjs');

const OUT = path.resolve(__dirname, '../docs/captures/c845');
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
  const lvl = document.querySelector('.bha-chmap__dialog [data-endless-level]');
  const stepper = [...document.querySelectorAll('.bha-chmap__dialog .bha-chmap__level > *, .bha-chmap__dialog [data-endless-panel]')].map((e) => { const b = e.getBoundingClientRect(); return [Math.round(b.x), Math.round(b.y), Math.round(b.width), Math.round(b.height)]; });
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
    slots, autoPanel, autoBlocks, level: lvl?.dataset.endlessLevel, rec: lvl ? lvl.dataset.endlessRec !== undefined : null, stepper,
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
  for (const [fid, rebirth] of [['hollow', 1], ['shinigami', 1], ['shinigami', 0]]) {
    const key = `${fid}-r${rebirth}`;
    const ctx = await browser.newContext({ viewport: { width: 844, height: 390 }, deviceScaleFactor: 1 });
    const page = await ctx.newPage();
    page.on('pageerror', (e) => proof.errors.push(`${key}: ${e.message}`));
    const run = { seq: [] };
    try {
      await boot(page, srv.url, fid, rebirth);
      const btn = page.locator('[data-chapter-endless]');
      run.endlessBtn = await btn.evaluate((b) => ({ locked: b.dataset.chapterEndless, text: b.textContent.trim(), dis: b.getAttribute('aria-disabled') }));
      if (rebirth === 0) {
        await btn.click({ force: true }); await wait(500);
        run.openedWhenLocked = await page.locator('.bha-chmap__dialog').count();
      } else {
        await btn.click(); await wait(700);
        await page.evaluate(() => document.activeElement && document.activeElement.blur());
        run.seq.push(await rowFacts(page));
        await page.screenshot({ path: path.join(OUT, fid === 'hollow' ? '01-hollow-endless.png' : '02-shinigami-endless.png') });
        for (const sel of ['[data-level-up]', '[data-level-up]', '[data-level-up]', '[data-level-down]']) { await page.locator(`.bha-chmap__dialog ${sel}`).click(); await wait(250); run.seq.push(await rowFacts(page)); }
        // 난이도 20·1 끝까지 (자릿수 바뀜)
        for (let i = 0; i < 20; i++) await page.locator('.bha-chmap__dialog [data-level-up]').click({ timeout: 500 }).catch(() => {});
        run.seq.push(await rowFacts(page));
        for (let i = 0; i < 20; i++) await page.locator('.bha-chmap__dialog [data-level-down]').click({ timeout: 500 }).catch(() => {});
        run.seq.push(await rowFacts(page));
        for (let i = 0; i < 4; i++) await page.locator('.bha-chmap__dialog [data-level-up]').click({ timeout: 500 }).catch(() => {});
        await page.locator('.bha-chmap__dialog [data-auto-blocks]').click(); await wait(200);
        await pickN(page, 3);
        run.seq.push(await rowFacts(page));
        if (fid === 'hollow') await page.screenshot({ path: path.join(OUT, '03-hollow-endless-level-changed.png') });
        const S = (k) => new Set(run.seq.map((x) => JSON.stringify(x[k]))).size === 1;
        run.same = { rects: S('rects'), slots: S('slots'), autoPanel: S('autoPanel'), stepper: S('stepper') };
        run.levels = run.seq.map((x) => x.level);
        run.last = run.seq[run.seq.length - 1];
        await page.locator('.bha-chmap__dialog [data-sc="go"]').click(); await wait(1500);
        run.afterGo = await page.evaluate(() => document.querySelector('.bha-app')?.className);
      }
    } catch (e) { proof.errors.push(`${key}: ${e.message}`); }
    proof.runs[key] = run;
    await ctx.close();
  }
  await browser.close();
  srv.stop();
  fs.writeFileSync(path.join(OUT, 'proof.json'), JSON.stringify(proof, null, 2));
  for (const [k, r] of Object.entries(proof.runs)) console.log(k, JSON.stringify({ btn: r.endlessBtn, opened: r.openedWhenLocked, same: r.same, levels: r.levels, rects: r.last?.rects, slots: r.last?.slots, auto: r.last?.autoPanel, stepper: r.last?.stepper, scroll: r.last?.contentScroll, labels: r.last?.labels, overflow: r.last?.overflow, afterGo: r.afterGo }));
  console.log('errors', proof.errors);
})();
