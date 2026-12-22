// C.953 펫 특성 뽑기 · 공통 특성 고르기 창 · 특수던전 입장권 칩 · 장비 1,000칸 화면 확인 (GDD 5-3·6-16·9-1·9-4). 가로 844×390 · 세로 390×844
// 실행: node scripts/c953-proof.cjs [ONLY=pet|gacha|special|port] → docs/captures/c953/
const path = require('node:path');
const fs = require('node:fs');
const { chromium } = require('playwright');
const { startServer } = require('./c276-proof.cjs');
const OUT = path.resolve(__dirname, '../docs/captures/c953');
fs.mkdirSync(OUT, { recursive: true });
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

async function enter(browser, url, fid, o = {}) {
  const page = await (await browser.newContext({ deviceScaleFactor: 1, viewport: o.port ? { width: 390, height: 844 } : { width: 844, height: 390 }, hasTouch: !!o.port, isMobile: !!o.port })).newPage();
  await page.goto(url);
  await page.evaluate(async ([fid, o]) => {
    const [G, slots, U, cs, T, P] = await Promise.all(['/src/game.ts', '/src/saveSlots.ts', '/src/engine/unlocks.ts', '/src/cloudSave.ts', '/src/engine/tutorial.ts', '/src/engine/pet.ts'].map((p) => import(p)));
    const now = Date.now(), s = G.newSaveData(fid, now);
    s.name = '시험'; s.gender = 'male'; s.help.tutorialSeen = true;
    for (const id of U.FEATURE_IDS) s.shared.unlocks[id] ??= now;
    for (const g of T.GUIDE_IDS) s.help.guides[g] = 'done';
    G.grantStarterTiles(s);
    s.shared.tradeCoins = 2345678;
    const { getFaction } = await import('/src/data/factions/index.ts');
    const [a, b] = getFaction(fid).pets;
    P.grantPet(s.shared.pets, a, now); P.grantPet(s.shared.pets, b, now);
    if (!o.noTraits) {
      const uids = P.PET_TRAIT_KINDS.map((k) => P.addPetTrait(s.shared.pets, k));
      s.shared.pets.traits.forEach((t, i) => { t.plus = i % 11; });
      P.PET_TRAIT_KINDS.forEach((k, i) => { if (i % 3) s.shared.pets.spare[k] = i % 3 === 1 ? 1 : 12; });
      P.setPetTrait(s.shared.pets, a, 0, uids[0]); P.setPetTrait(s.shared.pets, a, 1, uids[15]); P.setPetTrait(s.shared.pets, b, 0, uids[9]);
    }
    const A = await import('/src/data/adventure/index.ts');
    for (const st of A.STAGES) s.adventure.cleared[st.id] = 2;
    localStorage.clear();
    localStorage.setItem(cs.CLOUD_GATE_KEY, JSON.stringify({ at: now }));
    slots.writeSlotSave(localStorage, s, 1); slots.touchSlot(localStorage, 1, now);
  }, [fid, o]);
  await page.goto(url);
  await page.getByRole('button', { name: '이어하기' }).click({ timeout: 15000 }); await wait(2500);
  for (let i = 0; i < 4; i++) await page.locator('.bha-confirm .bha-btn, .bha-overlay .bha-btn').filter({ hasText: /^(나중에|닫기|확인|건너뛰기)$/ }).first().click({ timeout: 300 }).catch(() => {});
  return page;
}
const place = async (page, p) => {
  await page.locator('.bha-prop--outside').first().click({ timeout: 4000 }); await wait(900);
  await page.locator(`.bha-worldmap [data-place="${p}"]`).first().click({ timeout: 4000 }); await wait(1800);
};
/** 글자가 칸 밖으로 넘친 카드 */
const clipped = (page, sel) => page.evaluate((sel) => [...document.querySelectorAll(sel)].filter((e) => e.scrollWidth > e.clientWidth + 1 || e.scrollHeight > e.clientHeight + 1).map((e) => e.textContent), sel);
const chips = (page) => page.evaluate(() => [...document.querySelectorAll('.bha-corner > *')].map((e) => `${e.getAttribute('aria-label') ?? e.title}`));

(async () => {
  const srv = await startServer();
  const browser = await chromium.launch();
  const facts = {}, errors = [];
  const run = async (key, fid, o, fn) => {
    if (process.env.ONLY && !key.startsWith(process.env.ONLY)) return;
    try {
      const page = await enter(browser, srv.url, fid, o);
      page.on('pageerror', (e) => errors.push(`${key}: ${e.message}`));
      await fn(page, (n) => page.screenshot({ path: path.join(OUT, `${n}.png`) }), (facts[key] = {}));
    } catch (e) { errors.push(`${key}: ${String(e.message).split('\n').slice(0, 4).join(' ')}`); }
  };
  const openPet = async (page, i = 0) => {
    await page.locator('.bha-prop--chest').first().click({ timeout: 4000 }); await wait(1200);
    await page.locator('[role="tab"]').filter({ hasText: /^펫/ }).first().click({ timeout: 3000 }); await wait(900);
    await page.locator('.bha-itemcard').nth(i).click({ timeout: 3000 }); await wait(700);
  };
  const petFlow = (tag) => async (page, shot, f) => {
    await openPet(page); await shot(`pet-${tag}`);
    await page.locator('[data-pet-trait-slot="0"]').click({ timeout: 3000 }); await wait(700); await shot(`pick-${tag}`);
    f.cards = await page.locator('.bha-ptpick__card').count();
    f.unseen = await page.evaluate(() => { const box = document.querySelector('.bha-ptpick'); let p = box; while (p && p.scrollHeight <= p.clientHeight + 1) p = p.parentElement; return p && !p.matches('html, body') ? `${p.className} ${p.clientHeight}/${p.scrollHeight}` : null; });
    f.icon = await page.evaluate(() => { const c = document.querySelectorAll('.bha-ptpick__card')[8].firstElementChild; const i = c.querySelector('svg, .bha-icon'); return [c.outerHTML.slice(0, 200), getComputedStyle(c).display, i && JSON.stringify(i.getBoundingClientRect())]; });
    f.clipped = await clipped(page, '.bha-ptpick, .bha-ptpick__card, .bha-ptpick__card > *, .bha-ptpick__info');
    await page.locator('.bha-ptpick__card').nth(4).click(); await wait(500); await shot(`pick2-${tag}`);
    f.enhance = await page.locator('[data-act="pet-trait-enhance"]').textContent();
    await page.locator('[data-act="pet-trait-enhance"]').click(); await wait(400); f.title = await page.locator('.bha-ptpickmodal h3').textContent();
    await page.locator('[data-act="pet-trait-sell"]').click(); await wait(400); await shot(`pick-sell-${tag}`); f.sell = await page.locator('.bha-confirm').textContent();
    await page.locator('.bha-confirm .bha-btn').filter({ hasText: /^판매$/ }).click(); await wait(400);
    f.after = await page.locator('.bha-ptpick__card').count();
    f.saved = await page.evaluate(async () => { const v = await import('/src/saveSlots.ts'); const s = v.readSlotSave?.(localStorage, 1); return JSON.stringify(s ?? '').match(/"traitEnhance"/g)?.length ?? null; });
    await page.keyboard.press('Escape'); await wait(500); f.windows = await page.locator('.bha-itemdialog').count();
    await page.locator('[data-pet-trait-slot="0"]').click(); await wait(500); await page.locator('.bha-ptpick__card').nth(4).click(); await wait(400);
    await page.locator('[data-act="pet-trait-in"]').click(); await wait(500);
    f.slotAfter = await page.locator('[data-pet-trait-slot="0"]').textContent();
    await page.locator('[data-pet-trait-slot="0"]').click(); await wait(500);
    await page.locator('[data-act="pet-trait-out"]').click(); await wait(500);
    f.slotOut = await page.locator('[data-pet-trait-slot="0"]').textContent();
  };
  try {
    await Promise.all([
      run('pet-hollow', 'hollow', {}, petFlow('hollow')),
      run('port-pet', 'shinigami', { port: true }, petFlow('port')),
      run('pet-empty', 'shinigami', { noTraits: true }, async (page, shot, f) => {
        await openPet(page);
        await page.locator('[data-pet-trait-slot="0"]').click({ timeout: 3000 }); await wait(700); await shot('pick-empty');
        await page.locator('[data-act="pet-trait-shop"]').click(); await wait(2000); await shot('pick-to-shop');
        f.gacha = await page.evaluate(() => [...document.querySelectorAll('[data-gacha]')].map((e) => `${e.dataset.gacha}:${e.classList.contains('is-on') || e.getAttribute('aria-pressed') || e.getAttribute('aria-selected')}`));
      }),
      run('gacha', 'hollow', { noTraits: true }, async (page, shot, f) => {
        await place(page, 'market'); await page.locator('[data-spot="traitShop"]').click({ timeout: 4000 }); await wait(900);
        await page.locator('[data-gacha="gacha-pet-trait"]').click(); await wait(400); await shot('gacha-pet');
        await page.locator('[data-act="gacha-odds"]').click(); await wait(500); await shot('gacha-odds');
        await page.keyboard.press('Escape'); await wait(500);
        const b = page.locator('[data-act="draw-10"]'); f.label = await b.textContent(); await b.click(); await wait(300);
        await page.locator('.bha-confirm .bha-btn').filter({ hasText: /^뽑기$/ }).click(); await wait(1200); await shot('gacha-fx');
        await page.locator('[data-gacha-result]').first().waitFor({ timeout: 9000 }); await wait(900); await shot('gacha-result');
        f.result = await page.evaluate(() => document.querySelector('[data-gacha-result]').textContent);
        f.corner = await chips(page);
      }),
      ...[['special', false], ['port-special', true]].map(([key, port]) => run(key, 'hollow', { port }, async (page, shot, f) => {
        await place(page, 'tower'); await shot(`${key}-hub`); f.hub = await chips(page);
        await page.locator('.bha-corner [data-currency="ticket-boss"]').click(); await wait(400); await shot(`${key}-tap`);
        f.toast = await page.evaluate(() => document.querySelector('.bha-toast')?.textContent ?? null);
        for (const [i, k] of [[1, 'daily'], [2, 'boss'], [3, 'raid'], [0, 'tower']]) {
          await page.locator('.bha-sphub__card, [data-hub], [data-special-tab]').nth(i).click({ timeout: 3000 }); await wait(900);
          f[k] = await chips(page); if (!port) await shot(`special-${k}`);
          await page.keyboard.press('Escape'); await wait(900);
        }
      })),
    ]);
  } finally { await browser.close(); srv.stop(); }
  console.log(JSON.stringify({ facts, errors }, null, 1));
})();
