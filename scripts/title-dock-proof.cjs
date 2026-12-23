// 방 식사·소모품 빈 화면 같은 모양 · 버튼 순서 · 가방 [블록] 탭 · 칭호 도감 · 완장을 얻는 순간 알림 확인 (GDD 3-1·5·11-3) — 가로·세로
// 실행: node scripts/title-dock-proof.cjs → docs/captures/c964/
const path = require('node:path');
const fs = require('node:fs');
const { chromium } = require('playwright');
const { startServer } = require('./c276-proof.cjs');
const OUT = path.resolve(__dirname, '../docs/captures/c964');
fs.mkdirSync(OUT, { recursive: true });
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

async function enter(browser, url, fid, viewport) {
  const page = await (await browser.newContext({ deviceScaleFactor: 1, viewport })).newPage();
  page.on('pageerror', (e) => console.log('오류', e.message));
  await page.goto(url);
  await page.evaluate(async (fid) => {
    const G = await import('/src/game.ts'), slots = await import('/src/saveSlots.ts'), U = await import('/src/engine/unlocks.ts');
    const cs = await import('/src/cloudSave.ts'), T = await import('/src/engine/tutorial.ts');
    const now = Date.now(), s = G.newSaveData(fid, now);
    s.name = '시험'; s.gender = 'male'; s.help.tutorialSeen = true;
    for (const id of U.FEATURE_IDS) s.shared.unlocks[id] ??= now;
    for (const g of T.GUIDE_IDS) s.help.guides[g] = 'done';
    G.grantStarterTiles(s);
    s.evolution.tierIndex = 2;
    for (const k of Object.keys(s.shared.food)) s.shared.food[k] = 0;
    s.shared.items = {};
    localStorage.clear();
    localStorage.setItem(cs.CLOUD_GATE_KEY, JSON.stringify({ at: now }));
    slots.writeSlotSave(localStorage, s, 1); slots.touchSlot(localStorage, 1, now);
  }, fid);
  await page.goto(url);
  await page.getByRole('button', { name: '이어하기' }).click({ timeout: 15000 }); await wait(4500);
  return page;
}
/** 빈 화면의 판·아이콘·글 자리 */
const trayBox = (page) => page.evaluate(() => {
  const r = (q) => { const b = document.querySelector(q)?.getBoundingClientRect(); return b && [b.x, b.y, b.width, b.height].map((v) => Math.round(v)); };
  const T = '.bha-homedock__tray';
  const t = r(`${T} .bha-empty__text`);
  return { tray: r(T), icon: r(`${T} .bha-empty > .bha-icon`), textMid: t && [t[0] + t[2] / 2, t[1] + t[3] / 2].map(Math.round), text: document.querySelector(T).innerText.trim(), buttons: document.querySelectorAll(`${T} button`).length };
});

(async () => {
  const { url, stop, close } = await startServer().then((s) => (typeof s === 'string' ? { url: s } : s));
  const browser = await chromium.launch();
  await Promise.all([['wide', 'hollow', { width: 844, height: 390 }], ['tall', 'shinigami', { width: 390, height: 844 }]].map(async ([name, fid, vp]) => {
    const page = await enter(browser, url, fid, vp);
    const shot = (n) => page.screenshot({ path: path.join(OUT, `${name}-${n}.png`) });
    console.log(name, '버튼', await page.locator('.bha-homedock__carebtn').allInnerTexts());
    await page.locator('.bha-homedock__carebtn--feed').click(); await wait(400);
    for (let i = 0; i < 9 && await page.locator('.bha-homedock__food:enabled').count(); i++) { await page.locator('.bha-homedock__food:enabled').first().click(); await wait(300); } // 시작 선물 먹이를 다 먹여 빈 화면으로
    await wait(1200);
    const food = await trayBox(page);
    if (name === 'wide') await shot('food');
    await page.locator('.bha-homedock__carebtn--items').click(); await wait(400);
    const items = await trayBox(page);
    await shot('items');
    console.log(name, JSON.stringify(food), JSON.stringify(items));
    await page.keyboard.press('Escape'); await wait(300);
    await page.locator('.bha-prop--chest').first().click({ timeout: 4000 }); await wait(1200);
    await page.getByRole('tab', { name: '블록' }).click(); await wait(500);
    if (name === 'tall') await shot('bag');
    console.log(name, '가방 화면에 슬롯', (await page.locator('.bha-chest-page').innerText()).includes('슬롯'));
    await page.getByRole('tab', { name: /^소모품/ }).click(); await wait(400);
    const empties = [];
    for (const t of await page.locator('.bha-itembox [role="tab"]').all()) { await t.click(); await wait(150); empties.push((await page.locator('.bha-itembox .bha-empty__text').allInnerTexts()).join()); }
    console.log(name, '가방 빈 글', empties);
    const dex = async (kind, row) => {
      await page.evaluate(async ([fid, kind]) => {
        const G = await import('/src/game.ts'), slots = await import('/src/saveSlots.ts');
        const { titleDexView, checkTitlesNow } = await import('/src/ui/titleDexView.ts');
        const { getFaction } = await import('/src/data/factions/index.ts');
        const Gear = await import('/src/engine/gear.ts');
        const s = G.loadSave(localStorage, slots.slotKey(1)), f = getFaction(fid);
        Gear.grantGear(s.shared.gear, Gear.rollGear({ grade: 'legendary', star: 1, legend: 'lg-super-armband' }, Math.random), 1);
        titleDexView(document.querySelector('.bha-chest-page, .bha-titles-page').parentElement, f, s, kind);
        checkTitlesNow(s, f, () => {}, 'gear');
        titleDexView(document.querySelector('.bha-titles-page').parentElement, f, s, kind);
      }, [fid, kind]);
      await wait(400);
      await page.locator('.bha-mdrow').nth(row).click(); await wait(300);
      console.log(name, kind, await page.locator('.bha-toast').allInnerTexts(), await page.locator('.bha-mdrow').allInnerTexts(), '|', await page.locator('.bha-mddetail').innerText().catch(() => ''));
    };
    if (name === 'wide') { await dex('hidden-rank', 0); await shot('hidden'); await dex('hidden-rank', 6); await dex('rank', 3); await dex('story', 0); await dex('tower', 0); }
    else { await dex('tag', 1); await shot('epic'); }
  }));
  await browser.close();
  await (stop ?? close)?.();
  process.exit(0);
})();
