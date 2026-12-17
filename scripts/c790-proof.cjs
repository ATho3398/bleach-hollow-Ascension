// C.790 모험 준비 [타일 배치] 버튼 + 가져갈 타일 고르기 창 · 가방 옛 [타일 배치하러 가기] 삭제 캡처 (1배, 오류 0) — 저장 = docs/captures/c790/
// 01 호로 스토리 모험 준비 844×390 · 02 사신 · 03 호로 고르기 창(2장 고름) · 04 [확인] 뒤 버튼 'n/5' · 05 세로 폰 360×780 준비 · 06 세로 고르기 창 · 07 가방 [타일] 탭(배치 버튼 없음)
// 실행: node scripts/c790-proof.cjs
const path = require('node:path');
const fs = require('node:fs');
const { chromium } = require('playwright');
const { startServer } = require('./c276-proof.cjs');

const OUT = path.resolve(__dirname, '../docs/captures/c790');
fs.mkdirSync(OUT, { recursive: true });
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

async function boot(page, url, fid) {
  await page.goto(`${url}?test=1`);
  await page.evaluate(() => localStorage.clear());
  await page.evaluate(async (fid) => {
    const tm = await import('/src/engine/testMode.ts');
    const slots = await import('/src/saveSlots.ts');
    const store = tm.testStorage(localStorage);
    const now = Date.now();
    const s = tm.newTestSave(fid, now);
    s.name = '시험'; s.gender = 'male'; s.help.tutorialSeen = true;
    tm.setForm(s, fid === 'hollow' ? 't4:blood:physical' : 't4:fire:physical', now);
    tm.testClearChapters(s, 1);
    s.tiles.unlocked = true;
    const ids = Object.keys((await import('/src/data/tiles/index.ts')).TILES ?? {});
    void ids;
    const T = await import('/src/data/tiles/index.ts');
    const deck = T.deckTilesFor(fid).map((t) => t.id).filter((id) => !id.endsWith('-plus')).slice(0, 7);
    deck.forEach((id, i) => { s.tiles.collection[id] = 1 + (i % 3) * 2; });
    for (const g of Object.keys(s.help.guides)) s.help.guides[g] = 'done';
    slots.writeSlotSave(store, s, 1); slots.touchSlot(store, 1, now);
  }, fid);
  await page.goto(`${url}?test=1`); await wait(1500);
  await page.getByRole('button', { name: '이어하기' }).click({ timeout: 5000 }); await wait(2000);
  for (let i = 0; i < 4; i++) await page.getByRole('button', { name: /^(확인|닫기|건너뛰기)$/ }).first().click({ timeout: 300 }).catch(() => {});
}

async function toPrep(page) {
  await page.locator('.bha-prop--outside').first().click(); await wait(900);
  await page.locator('.bha-worldmap [data-place="adventure"]').first().click(); await wait(1800);
  await page.locator('[data-stage]:not([disabled])').first().click(); await wait(700);
  await page.getByRole('button', { name: '출발 준비' }).first().click(); await wait(1500);
  await page.evaluate(() => document.activeElement && document.activeElement.blur());
}

const facts = (page) => page.evaluate(() => {
  const b = document.querySelector('[data-tile-btn]');
  const go = document.querySelector('.bha-plan__go');
  const r = (e) => { if (!e) return null; const q = e.getBoundingClientRect(); return [Math.round(q.left), Math.round(q.top), Math.round(q.width), Math.round(q.height)]; };
  return {
    screen: document.querySelector('[data-screen]')?.dataset.screen,
    tileBtn: b ? { text: b.textContent, picked: b.dataset.tilePicked, rect: r(b) } : null,
    goButtons: go ? [...go.querySelectorAll('button')].map((x) => x.textContent.trim()) : [],
    chipRow: !!document.querySelector('[data-branch-pick]'),
    overflow: go ? go.scrollWidth > go.clientWidth + 1 : null,
    pick: document.querySelector('[data-tile-pick]') ? { count: document.querySelector('.bha-tpick__count')?.textContent, cards: document.querySelectorAll('.bha-tpick__card').length, on: document.querySelectorAll('.bha-tpick__card.is-on').length } : null,
  };
});

(async () => {
  const srv = await startServer();
  const browser = await chromium.launch();
  const proof = { errors: [], facts: {} };
  const run = async (name, fid, viewport, fn) => {
    const ctx = await browser.newContext({ viewport, deviceScaleFactor: 1 });
    const page = await ctx.newPage();
    page.on('pageerror', (e) => proof.errors.push(`${name}: ${e.message}`));
    try { await boot(page, srv.url, fid); await fn(page); } catch (e) { proof.errors.push(`${name}: ${String(e).slice(0, 300)}`); }
    await ctx.close();
  };
  const shot = async (page, name) => { await page.screenshot({ path: path.join(OUT, `${name}.png`) }); proof.facts[name] = await facts(page); };
  const pickTwo = async (page) => {
    await page.locator('[data-tile-btn]').first().click(); await wait(500);
    const cards = page.locator('.bha-tpick__card');
    await cards.nth(0).click(); await cards.nth(1).click(); await cards.nth(1).click(); await wait(300);
  };
  await run('hollow', 'hollow', { width: 844, height: 390 }, async (page) => {
    await toPrep(page);
    await shot(page, '01-prep-hollow');
    await pickTwo(page);
    await shot(page, '03-pick-hollow');
    await page.locator('[data-act="pick-ok"]').click(); await wait(400);
    await page.evaluate(() => document.activeElement && document.activeElement.blur());
    await shot(page, '04-after-ok-hollow');
  });
  await run('shinigami', 'shinigami', { width: 844, height: 390 }, async (page) => {
    await toPrep(page);
    await shot(page, '02-prep-shinigami');
  });
  await run('portrait', 'hollow', { width: 360, height: 780 }, async (page) => {
    await toPrep(page);
    await shot(page, '05-prep-portrait');
    await pickTwo(page);
    await shot(page, '06-pick-portrait');
  });
  await run('chest', 'hollow', { width: 844, height: 390 }, async (page) => {
    await page.locator('.bha-prop--chest').first().click(); await wait(1200);
    await page.getByRole('tab', { name: /타일/ }).first().click().catch(() => page.getByRole('button', { name: /^타일/ }).first().click());
    await wait(800);
    proof.facts.chest = await page.evaluate(() => ({ placeBtn: !!document.querySelector('[data-sc="tile-place"]'), synth: !!document.querySelector('[data-sc="synth"]'), owned: document.querySelectorAll('[data-owned-tiles] .bha-deckrow').length }));
    await page.screenshot({ path: path.join(OUT, '07-chest-tiles.png') });
  });
  fs.writeFileSync(path.join(OUT, 'proof.json'), JSON.stringify(proof, null, 2));
  console.log(JSON.stringify(proof, null, 2));
  await browser.close();
  srv.stop();
})();
