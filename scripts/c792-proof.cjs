// C.792 모험 기억 캡처 (1배, 오류 0) — 저장 = docs/captures/c792/ · 마지막 출발 = 무한 모험 난이도 4 + 타일 3장 → 월드맵 [모험] = 무한 모험 준비 바로
// 01 호로 스토리 모험 준비 844×390 · 02 사신 · 03 호로 고르기 창(2장 고름) · 04 [확인] 뒤 버튼 'n/5' · 05 세로 폰 360×780 준비 · 06 세로 고르기 창 · 07 가방 [타일] 탭(배치 버튼 없음)
// 실행: node scripts/c790-proof.cjs
const path = require('node:path');
const fs = require('node:fs');
const { chromium } = require('playwright');
const { startServer } = require('./c276-proof.cjs');

const OUT = path.resolve(__dirname, '../docs/captures/c792');
fs.mkdirSync(OUT, { recursive: true });
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

async function boot(page, url, fid, mem) {
  await page.goto(`${url}?test=1`);
  await page.evaluate(() => localStorage.clear());
  await page.evaluate(async ({ fid, mem }) => {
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
    s.rebirth.count = 1;
    if (mem) s.adventure.memory = { mode: mem.mode, level: mem.level, tiles: mem.tiles === 'first3' ? [deck[0], deck[1], deck[1]] : [] };
    slots.writeSlotSave(store, s, 1); slots.touchSlot(store, 1, now);
  }, { fid, mem });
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


async function toAdventure(page) {
  await page.locator('.bha-prop--outside').first().click(); await wait(900);
  await page.locator('.bha-worldmap [data-place="adventure"]').first().click(); await wait(2000);
  await page.evaluate(() => document.activeElement && document.activeElement.blur());
}
const memFacts = (page) => page.evaluate(() => ({
  screen: [...document.querySelectorAll('[data-screen]')].map((e) => e.dataset.screen).pop(),
  head: document.querySelector('[data-stage-head]')?.textContent,
  level: document.querySelector('[data-endless-level]')?.dataset.endlessLevel,
  tilePicked: document.querySelector('[data-tile-btn]')?.dataset.tilePicked,
}));

(async () => {
  const srv = await startServer();
  const browser = await chromium.launch();
  const proof = { errors: [], facts: {} };
  const run = async (name, fid, viewport, mem, fn) => {
    const ctx = await browser.newContext({ viewport, deviceScaleFactor: 1 });
    const page = await ctx.newPage();
    page.on('pageerror', (e) => proof.errors.push(`${name}: ${e.message}`));
    try { await boot(page, srv.url, fid, mem); await fn(page); } catch (e) { proof.errors.push(`${name}: ${String(e).slice(0, 300)}`); }
    await ctx.close();
  };
  const shot = async (page, name) => { await page.screenshot({ path: path.join(OUT, `${name}.png`) }); proof.facts[name] = await memFacts(page); };
  const endlessMem = { mode: 'endless', level: 4, tiles: 'first3' };
  await run('hollow', 'hollow', { width: 844, height: 390 }, endlessMem, async (page) => {
    await toAdventure(page);
    await shot(page, '01-open-endless-hollow');
    await page.locator('[data-plan-back]').first().click(); await wait(1200);
    await shot(page, '02-back-chapter-map-hollow');
  });
  await run('shinigami', 'shinigami', { width: 844, height: 390 }, endlessMem, async (page) => {
    await toAdventure(page);
    await shot(page, '03-open-endless-shinigami');
  });
  await run('story', 'hollow', { width: 844, height: 390 }, { mode: 'story', level: 4, tiles: [] }, async (page) => {
    await toAdventure(page);
    await shot(page, '04-open-story-chapter-map');
  });
  await run('portrait', 'hollow', { width: 360, height: 780 }, endlessMem, async (page) => {
    await toAdventure(page);
    await shot(page, '05-open-endless-portrait');
  });
  fs.writeFileSync(path.join(OUT, 'proof.json'), JSON.stringify(proof, null, 2));
  console.log(JSON.stringify(proof, null, 2));
  await browser.close();
  srv.stop();
})();
