// 뽑기 결과 창 확인 (1배): 네 뽑기 × 1회·10회 × 가로·세로 — 칸 높이·이름 줄 수·NEW! 겹침·선택 테두리 잘림을 재고, 고른 장면만 찍는다
// 실행: node scripts/gacha-result-proof.cjs → docs/captures/gacha-result/
const path = require('node:path');
const fs = require('node:fs');
const { chromium } = require('playwright');
const { startServer } = require('./c276-proof.cjs');
const OUT = path.resolve(__dirname, '../docs/captures/gacha-result');
fs.mkdirSync(OUT, { recursive: true });
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const SHOTS = ['land-pet-10', 'land-pet-1', 'land-engrave-10', 'land-trait-10', 'port-tile-10', 'port-tile-1'];
const audit = () => {
  const box = document.querySelector('[data-gacha-result], .bha-draw .bha-rewards');
  const cells = [...box.querySelectorAll('.bha-rewards__cell')];
  const R = (e) => e.getBoundingClientRect();
  const hit = (a, b) => a.left < b.right - 1 && b.left < a.right - 1 && a.top < b.bottom - 1 && b.top < a.bottom - 1;
  const inner = (r) => ({ left: r.left + r.width * 0.15, right: r.right - r.width * 0.15, top: r.top + r.height * 0.15, bottom: r.bottom - r.height * 0.15 }); // 맞춤 그림의 보이는 부분은 상자의 가운데
  const bad = [];
  if (new Set(cells.map((c) => `${c.offsetWidth}x${c.offsetHeight}`)).size > 1) bad.push('칸 크기 다름');
  for (const c of cells) {
    const n = c.querySelector('.bha-rewards__name'); const r = document.createRange(); r.selectNodeContents(n);
    const art = c.querySelector('.bha-rewards__art > *');
    if (r.getClientRects().length > 2) bad.push(`세 줄 ${n.textContent}`);
    if (n.scrollWidth > n.clientWidth + 1 || n.scrollHeight > n.clientHeight + 1) bad.push(`이름 넘침 ${n.textContent}`);
    for (const m of c.querySelectorAll('.bha-rewards__new, .bha-rewards__own')) { if (hit(R(m), r.getBoundingClientRect())) bad.push(`이름 가림 ${n.textContent}`); if (hit(R(m), inner(R(art)))) bad.push(`그림 가림 ${n.textContent}`); }
  }
  const sel = box.querySelector('.bha-rewards__cell.bha-sel');
  const clip = box.matches('.bha-modal__content') ? R(box) : null; const o = sel && R(sel);
  if (clip && o && (o.top - 4 < clip.top || o.left - 4 < clip.left || o.right + 4 > clip.right || o.bottom + 4 > clip.bottom)) bad.push('선택 테두리 잘림');
  const scroll = [box, ...box.querySelectorAll('*')].filter((e) => /auto|scroll/.test(getComputedStyle(e).overflowY) && e.scrollHeight > e.clientHeight + 1).map((e) => `${e.className} ${e.scrollHeight}/${e.clientHeight}`);
  const m = box.closest('.bha-modal');
  return { n: cells.length, sel: cells.indexOf(sel), size: `${cells[0].offsetWidth}x${cells[0].offsetHeight}`, names: cells.map((c) => `${c.querySelector('.bha-rewards__name').textContent}|${c.querySelector('.bha-rewards__new, .bha-rewards__own')?.textContent}`), modal: `${m.offsetWidth}x${m.offsetHeight}`, scroll, bad };
};
(async () => {
  const srv = await startServer(); const browser = await chromium.launch(); const facts = {}; const errors = [];
  const run = async (dir, opt, kind) => {
    const key = `${dir}-${kind}`;
    try {
      const page = await (await browser.newContext({ deviceScaleFactor: 1, reducedMotion: 'reduce', ...opt })).newPage();
      page.on('pageerror', (e) => errors.push(`${key}: ${e.message}`));
      await page.goto(srv.url);
      await page.evaluate(async () => {
        const [G, slots, U, cs, T] = await Promise.all(['/src/game.ts', '/src/saveSlots.ts', '/src/engine/unlocks.ts', '/src/cloudSave.ts', '/src/engine/tutorial.ts'].map((p) => import(p)));
        const now = Date.now(); const s = G.newSaveData('hollow', now);
        s.name = '시험'; s.gender = 'male'; s.help.tutorialSeen = true;
        for (const id of U.FEATURE_IDS) if (id !== 'smith') s.shared.unlocks[id] ??= now;
        for (const g of T.GUIDE_IDS) s.help.guides[g] = 'done';
        G.grantStarterTiles(s); s.shared.tradeCoins = 1e8;
        localStorage.clear(); localStorage.setItem(cs.CLOUD_GATE_KEY, JSON.stringify({ at: now }));
        slots.writeSlotSave(localStorage, s, 1); slots.touchSlot(localStorage, 1, now);
      });
      await page.goto(srv.url);
      await page.getByRole('button', { name: '이어하기' }).click({ timeout: 20000 }); await wait(2500);
      for (let i = 0; i < 4; i++) await page.locator('.bha-confirm .bha-btn, .bha-overlay .bha-btn').filter({ hasText: /^(나중에|닫기|확인|건너뛰기)$/ }).first().click({ timeout: 300 }).catch(() => {});
      await page.locator('.bha-prop--outside').first().click({ timeout: 8000 }); await wait(900);
      await page.locator('.bha-worldmap [data-place="market"]').first().click({ timeout: 8000 }); await wait(1500);
      await page.locator('[data-spot="traitShop"]').click({ timeout: 8000 }); await wait(700);
      const id = await page.evaluate(async (k) => (await import('/src/data/shop/index.ts')).GOLD_ITEMS.find((g) => g.kind === k).id, { pet: 'petTraitDraw', trait: 'traitDraw', engrave: 'engraveDraw', tile: 'tileDraw' }[kind]);
      for (const n of [10, 1]) {
        await page.locator(`[data-gacha="${id}"]`).click(); await wait(200);
        await page.locator(`[data-act="draw-${n}"]`).click(); await wait(200);
        await page.locator('.bha-confirm .bha-btn').filter({ hasText: /^뽑기$/ }).click();
        await page.locator('[data-gacha-result], .bha-draw .bha-rewards').first().waitFor({ timeout: 8000 }); await wait(900);
        if (n === 10) for (let i = 0; i < 10; i++) { await page.locator('.bha-dev__btn[aria-label="위"]').first().click({ timeout: 800 }).catch(() => {}); await wait(60); } // 확인 → 끝 칸 → … → 첫 칸
        await wait(200);
        const name = `${key}-${n}`;
        facts[name] = await page.evaluate(audit);
        if (SHOTS.includes(name)) await page.screenshot({ path: path.join(OUT, `${name}.png`) });
        const cell = page.locator('[data-gacha-result] .bha-rewards__cell, .bha-draw .bha-rewards__cell').first();
        await cell.click(); await wait(150);
        facts[name].tip = (await page.locator('.bha-rewardtip').innerText()).replace(/\n/g, ' / ');
        if (process.argv[2]) await page.screenshot({ path: path.join(process.argv[2], `tip-${name}.png`) });
        await page.keyboard.press('Escape'); await wait(150);
        await page.locator('.bha-confirm .bha-btn').filter({ hasText: /^확인$/ }).last().click(); await wait(400);
      }
      await page.context().close();
    } catch (e) { errors.push(`${key}: ${String(e).slice(0, 300)}`); }
  };
  const LAND = { viewport: { width: 844, height: 390 } }; const PORT = { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true };
  await Promise.all([['land', LAND], ['port', PORT]].map(([d, o]) => Promise.all(['pet', 'trait', 'engrave', 'tile'].map((k) => run(d, o, k)))));
  await browser.close(); srv.stop();
  console.log(Object.entries(facts).map(([k, f]) => `${k} ${JSON.stringify({ ...f, names: f.names.length })}`).join('\n'), errors);
})();
