// C.822 proof: 모험 준비 아래 줄 = [타일 배치 n/5] · [자동 진행] · [출발] 같은 폭 칸 3개(체력 표기 삭제) — 고른 타일 0/5→5/5 에서 세 버튼 rect 그대로 (1배, 호로·사신 × 스토리·무한)
// 01 호로 스토리 모험 준비 844×390 · 02 사신 · 03 호로 고르기 창(2장 고름) · 04 [확인] 뒤 버튼 'n/5' · 05 세로 폰 360×780 준비 · 06 세로 고르기 창 · 07 가방 [타일] 탭(배치 버튼 없음)
// 실행: node scripts/c790-proof.cjs
const path = require('node:path');
const fs = require('node:fs');
const { chromium } = require('playwright');
const { startServer } = require('./c276-proof.cjs');

const OUT = path.resolve(__dirname, '../docs/captures/c822');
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
    s.rebirth.count = mem && mem.rebirth !== undefined ? mem.rebirth : 1;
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
}
async function toStoryPrep(page) {
  await toAdventure(page);
  await page.locator('[data-stage]:not([disabled])').first().click(); await wait(700);
  await page.getByRole('button', { name: '출발 준비' }).first().click(); await wait(1500);
}
const goFacts = (page) => page.evaluate(() => {
  const go = document.querySelector('.bha-plan__go');
  const r = (e) => { const b = e.getBoundingClientRect(); return [Math.round(b.x * 100) / 100, Math.round(b.y * 100) / 100, Math.round(b.width * 100) / 100, Math.round(b.height * 100) / 100]; };
  const btns = go ? [...go.querySelectorAll(':scope > .bha-btn')] : [];
  return {
    hp: !!document.querySelector('.bha-plan__hp, [data-depart-hp]'),
    labels: btns.map((b) => b.textContent.trim()),
    rects: btns.map(r),
    overflow: btns.map((b) => b.scrollWidth > b.clientWidth + 1),
    widths: btns.map((b) => [b.scrollWidth, b.clientWidth]),
    picked: document.querySelector('[data-tile-btn]')?.dataset.tilePicked,
  };
});
async function pickN(page, n) {
  await page.locator('[data-tile-btn]').first().click(); await wait(400);
  await page.locator('[data-act="pick-clear"]').click().catch(() => {});
  const cards = page.locator('.bha-tpick__card');
  const cnt = await cards.count();
  let left = n;
  for (let i = 0; i < cnt && left > 0; i++) {
    const have = Number(((await cards.nth(i).locator('.bha-tpick__n').textContent()) || 'x1').replace(/[^0-9/]/g, '').split('/').pop() || '1');
    for (let k = 0; k < have && left > 0; k++) { await cards.nth(i).click(); left--; }
  }
  await page.locator('[data-act="pick-ok"]').click(); await wait(300);
  await page.evaluate(() => document.activeElement && document.activeElement.blur());
}

(async () => {
  const srv = await startServer();
  const browser = await chromium.launch();
  const proof = { errors: [], runs: {} };
  const cases = [
    ['01-hollow-story', 'hollow', 'story', 0], ['02-shinigami-story', 'shinigami', 'story', 0],
    ['03-hollow-endless', 'hollow', 'endless', 1], ['04-shinigami-endless', 'shinigami', 'endless', 1],
  ];
  for (const [name, fid, mode, rebirth] of cases) {
    const ctx = await browser.newContext({ viewport: { width: 844, height: 390 }, deviceScaleFactor: 1 });
    const page = await ctx.newPage();
    page.on('pageerror', (e) => proof.errors.push(`${name}: ${e.message}`));
    try {
      await boot(page, srv.url, fid, { mode, level: mode === 'endless' ? 4 : null, tiles: [], rebirth });
      if (rebirth === 0) await page.evaluate(() => 0);
      if (mode === 'endless') await toAdventure(page); else await toStoryPrep(page);
      await page.evaluate(() => document.activeElement && document.activeElement.blur());
      const seq = [await goFacts(page)];
      await page.screenshot({ path: path.join(OUT, `${name}.png`) });
      for (let n = 1; n <= 5; n++) { await pickN(page, n); seq.push(await goFacts(page)); }
      const distinct = (i) => new Set(seq.map((s) => JSON.stringify(s.rects[i]))).size;
      proof.runs[name] = { picked: seq.map((s) => s.picked).join(','), labels: seq[0].labels, labelsAt5: seq[5].labels, hp: seq.some((s) => s.hp), rectDistinct: seq[0].rects.map((_, i) => distinct(i)), rects: seq[0].rects, widths: seq.map((s) => s.widths), overflow: seq.some((s) => s.overflow.some(Boolean)) };
      if (name === '01-hollow-story') await page.screenshot({ path: path.join(OUT, '05-hollow-story-5of5.png') });
    } catch (e) { proof.errors.push(`${name}: ${String(e).slice(0, 300)}`); }
    await ctx.close();
  }
  fs.writeFileSync(path.join(OUT, 'proof.json'), JSON.stringify(proof, null, 2));
  console.log(JSON.stringify(proof, null, 2));
  await browser.close();
  srv.stop();
})();
