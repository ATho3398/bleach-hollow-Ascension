// 이긴 번호 재도전(GDD 11-1)·히든 칭호 도감과 해금 토스트(GDD 11-3) 확인 — 가로·세로
// 실행: node scripts/hidden-titles-proof.cjs → docs/captures/hidden-titles/
const path = require('node:path');
const fs = require('node:fs');
const { chromium } = require('playwright');
const { startServer } = require('./c276-proof.cjs');
const OUT = path.resolve(__dirname, '../docs/captures/hidden-titles');
fs.mkdirSync(OUT, { recursive: true });
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

/** target = 지금 내 번호. 히든 칭호 1개는 해금됨(알림 전), 나머지는 잠김 */
async function enter(browser, url, fid, target, opt) {
  const page = await (await browser.newContext({ deviceScaleFactor: 1, ...opt })).newPage();
  page.on('pageerror', (e) => console.log('오류', e.message));
  await page.goto(url);
  await page.evaluate(async ({ fid, target }) => {
    const G = await import('/src/game.ts');
    const slots = await import('/src/saveSlots.ts');
    const U = await import('/src/engine/unlocks.ts');
    const cs = await import('/src/cloudSave.ts');
    const T = await import('/src/engine/tutorial.ts');
    const E = await import('/src/data/evolution/index.ts');
    const now = Date.now();
    const s = G.newSaveData(fid, now);
    s.name = '시험'; s.gender = 'male'; s.help.tutorialSeen = true;
    for (const id of U.FEATURE_IDS) s.shared.unlocks[id] ??= now;
    for (const g of T.GUIDE_IDS) s.help.guides[g] = 'done';
    G.grantStarterTiles(s);
    s.evolution.tierIndex = 3;
    s.evolution.formId = E.FORM_TABLE.find((f) => f.id.startsWith('t4:fire')).id;
    s.shared.items['battle-potion'] = 3; s.shared.battleItem = 'battle-potion';
    const L = s.rank.ladder.filter((x) => x !== 'player' && x !== 'me');
    const me = s.rank.ladder.find((x) => !L.includes(x));
    L.splice(target - 1, 0, me); s.rank.ladder = L;
    s.rank.history = { everRanked: true, best: target, firstRankedAt: now };
    s.runLog.tiers.evolutions.push({ fromTier: 2, toTier: 3, fromFormId: null, toFormId: 'h3:fail', formId: 'h3:fail', at: now }, { fromTier: 3, toTier: 4, fromFormId: 'h3:fail', toFormId: 'h4:awakened', formId: 'h4:awakened', at: now });
    s.runLog.battles.push({ won: true, enemyClass: 'normal', blocksByChain: [300, 300, 300], durationSeconds: 9 });
    localStorage.clear();
    localStorage.setItem(cs.CLOUD_GATE_KEY, JSON.stringify({ at: now }));
    slots.writeSlotSave(localStorage, s, 1); slots.touchSlot(localStorage, 1, now);
  }, { fid, target });
  await page.goto(url);
  await page.getByRole('button', { name: '이어하기' }).click({ timeout: 15000 }); await wait(1500);
  await page.screenshot({ path: path.join(OUT, `${opt.name}-toast.png`) });
  for (let i = 0; i < 5; i++) await page.locator('.bha-confirm .bha-btn, .bha-overlay .bha-btn').filter({ hasText: /^(나중에|닫기|확인|건너뛰기)$/ }).first().click({ timeout: 300 }).catch(() => {});
  return page;
}
const shot = (page, name) => page.screenshot({ path: path.join(OUT, `${name}.png`) });

(async () => {
  const { url, stop, close } = await startServer().then((s) => (typeof s === 'string' ? { url: s } : s));
  const browser = await chromium.launch();
  const wide = { viewport: { width: 844, height: 390 } }, tall = { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true };
  const jobs = [['hollow', 3, wide, 'wide-hollow'], ['shinigami', 1, tall, 'tall-shinigami']];
  await Promise.all(jobs.map(async ([fid, n, opt, name]) => {
    const page = await enter(browser, url, fid, n, { ...opt, name });
    await wait(4000);
    await page.locator('.bha-prop--outside').first().click({ timeout: 4000 }); await wait(900);
    await page.locator('.bha-worldmap [data-place="rank"]').first().click({ timeout: 4000 }); await wait(1200);
    await shot(page, `${name}-list`);
    await page.locator('.bha-rankrow .bha-btn').filter({ hasText: '재도전' }).last().click(); await wait(500);
    await shot(page, `${name}-rematch`);
    console.log(name, '재도전 줄', await page.locator('.bha-rankrow .bha-btn').count(), '·', await page.locator('[data-duel-rule]').first().textContent());
    await page.evaluate(async (fid) => {
      const G = await import('/src/game.ts'), slots = await import('/src/saveSlots.ts');
      const { titleDexView } = await import('/src/ui/titleDexView.ts');
      const { getFaction } = await import('/src/data/factions/index.ts');
      const s = slots.readSlotSave ? slots.readSlotSave(localStorage, 1) : G.loadSave(localStorage, slots.slotKey(1));
      titleDexView(document.querySelector('.bha-stage')?.parentElement ?? document.querySelector('#app'), getFaction(fid), s, fid === 'hollow' ? 'tag' : 'hidden-rank');
    }, fid);
    await wait(500);
    const open = page.locator('.bha-mdrow--unlocked').first();
    if (await open.count()) await open.click();
    await wait(400);
    await shot(page, `${name}-dex`);
    console.log(name, '도감', await page.locator('.bha-mdrow').allTextContents());
  }));
  await browser.close();
  await (stop ?? close)?.();
  process.exit(0);
})();
