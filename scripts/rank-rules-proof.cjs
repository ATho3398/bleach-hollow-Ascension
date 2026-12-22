// 번호 쟁탈전·진급 시험 상대 규칙 확인 (GDD 11-2): 도전 전 규칙 줄 · 전투 중 규칙 이름·막힌 소모품 이유 — 가로·세로
// 실행: node scripts/rank-rules-proof.cjs → docs/captures/rank-rules/
const path = require('node:path');
const fs = require('node:fs');
const { chromium } = require('playwright');
const { startServer } = require('./c276-proof.cjs');
const OUT = path.resolve(__dirname, '../docs/captures/rank-rules');
fs.mkdirSync(OUT, { recursive: true });
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

/** target = 도전할 번호: 나를 그 바로 아래 칸에 둔다 */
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
    L.splice(target, 0, me); s.rank.ladder = L;
    localStorage.clear();
    localStorage.setItem(cs.CLOUD_GATE_KEY, JSON.stringify({ at: now }));
    slots.writeSlotSave(localStorage, s, 1); slots.touchSlot(localStorage, 1, now);
  }, { fid, target });
  await page.goto(url);
  await page.getByRole('button', { name: '이어하기' }).click({ timeout: 15000 }); await wait(2500);
  for (let i = 0; i < 5; i++) await page.locator('.bha-confirm .bha-btn, .bha-overlay .bha-btn').filter({ hasText: /^(나중에|닫기|확인|건너뛰기)$/ }).first().click({ timeout: 300 }).catch(() => {});
  await page.locator('.bha-prop--outside').first().click({ timeout: 4000 }); await wait(900);
  await page.locator('.bha-worldmap [data-place="rank"]').first().click({ timeout: 4000 }); await wait(1200);
  return page;
}
const shot = (page, name) => page.screenshot({ path: path.join(OUT, `${name}.png`) });

(async () => {
  const { url, stop, close } = await startServer().then((s) => (typeof s === 'string' ? { url: s } : s));
  const browser = await chromium.launch();
  const wide = { viewport: { width: 844, height: 390 } }, tall = { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true };
  const jobs = [['hollow', 1, wide, 'wide-hollow-1'], ['shinigami', 4, wide, 'wide-shinigami-4'], ['hollow', 9, tall, 'tall-hollow-9']];
  await Promise.all(jobs.map(async ([fid, n, opt, name]) => {
    const page = await enter(browser, url, fid, n, opt);
    await shot(page, `${name}-list`);
    console.log(name, await page.locator('[data-duel-rule]').first().textContent());
    await page.locator('.bha-btn').filter({ hasText: '에 도전' }).click(); await wait(900);
    await shot(page, `${name}-intro`);
    await wait(3500);
    if (n === 1) { await page.locator('[data-sc="item"]').click({ force: true }); await wait(300); }
    await shot(page, `${name}-battle`);
    console.log(name, '칩', await page.locator('.bha-v2fieldtags').textContent(), '· 소모품', await page.locator('[data-sc="item"]').getAttribute('aria-label'), '· 토스트', await page.locator('.bha-toast').allTextContents());
  }));
  await browser.close();
  await (stop ?? close)?.();
  process.exit(0);
})();
