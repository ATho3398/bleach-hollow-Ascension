// C.877 펫 창 그림 가운데 측정 (GDD 9-4): 가방 장비 탭 펫 목록 칸 · 펫 창(상세) 그림 칸마다 — 그림의 실제 보이는 픽셀 범위(투명 여백 제외, 지금 장) 가운데 − 칸 가운데.
// 실행: node scripts/c877-pet-center.cjs [저장 폴더]  (844×390 1배, 호로·사신) → center.json · 캡처 <종족>-list.png · <종족>-window.png
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('playwright');
const { startServer } = require('./c276-proof.cjs');
const OUT = path.resolve(process.argv[2] || path.join(__dirname, '..', 'docs/captures/c877'));
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const CENTERS = JSON.parse(fs.readFileSync(path.join(__dirname, '../src/data/pets/cardFit.json'), 'utf8')).centers ?? {};
const PETS = ['pet-gold', 'pet-butterfly', 'pet-soul', 'pet-solita', 'pet-kukkapuro', 'pet-yoruichi', 'pet-chappy', 'pet-kon', 'pet-wakame'];

async function seed(page, url, faction) {
  await page.goto(`${url}?test=1`);
  await page.evaluate(() => localStorage.clear());
  await page.evaluate(async ([faction, PETS]) => {
    const g = await import('/src/game.ts'); const slots = await import('/src/saveSlots.ts'); const tut = await import('/src/engine/tutorial.ts');
    const tm = await import('/src/engine/testMode.ts'); const pet = await import('/src/engine/pet.ts');
    const store = tm.testStorage(localStorage); const now = Date.now(); const s = g.newSaveData(faction, now);
    s.name = '테스트'; s.gender = 'male'; s.help.tutorialSeen = true; for (const id of tut.GUIDE_IDS) s.help.guides[id] = 'done';
    s.shared.unlocks.pet = now; s.shared.unlocks.gear = now; s.shared.unlocks.battleItem = now;
    for (const id of PETS) pet.grantPet(s.shared.pets, id, now);
    s.shared.pets.active = 'pet-kon'; s.shared.tradeCoins = 3000; s.nest.hunger = 80; s.nest.condition = 90;
    slots.writeSlotSave(store, s, 1); slots.touchSlot(store, 1, now);
  }, [faction, PETS]);
  await page.goto(`${url}?test=1`); await wait(1500);
  const cont = page.getByRole('button', { name: '이어하기' });
  if (await cont.count()) await cont.click({ timeout: 5000 });
  await wait(2500);
  for (let i = 0; i < 4 && (await page.locator('[data-dev-layer], .bha-tut').count()); i++) { await page.keyboard.press('Escape'); await wait(250); }
}

/** root 안 그림 칸(.bha-itemart--fit)마다: 칸 안쪽(테두리 안) 가운데와 그림 보이는 픽셀 상자 가운데의 차이(CSS px) — 여러 장 표본 중 최대 */
// 그림의 실제 보이는 픽셀 범위 = 모든 장(움직이는 그림) 합집합, 알파 > 60 (PIL 로 잰 cardFit.json centers — 화면 맞춤과 별개로 다시 잰 값과 같다)
const measure = (page, sel) => page.evaluate(([sel, CENTERS]) => {
  const out = [];
  for (const box of document.querySelectorAll(sel)) {
    const img = box.querySelector('img'); if (!img || !img.naturalWidth) continue;
    const c = document.createElement('canvas'); c.width = img.naturalWidth; c.height = img.naturalHeight;
    const x = c.getContext('2d'); x.drawImage(img, 0, 0);
    const d = x.getImageData(0, 0, c.width, c.height).data; let x0 = 1e9, y0 = 1e9, x1 = -1, y1 = -1;
    for (let y = 0; y < c.height; y++) for (let i = 0; i < c.width; i++) if (d[(y * c.width + i) * 4 + 3] > 60) { x0 = Math.min(x0, i); x1 = Math.max(x1, i); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
    const U = CENTERS[img.getAttribute('src').split('/').pop()];
    if (U) { x0 = U.x; y0 = U.y; x1 = U.x + U.w - 1; y1 = U.y + U.h - 1; }
    const br = box.getBoundingClientRect(), ir = img.getBoundingClientRect();
    const cs = getComputedStyle(box); const bl = parseFloat(cs.borderLeftWidth) || 0, bt = parseFloat(cs.borderTopWidth) || 0;
    const zx = ir.width / img.naturalWidth, zy = ir.height / img.naturalHeight;
    const flip = getComputedStyle(img).transform !== 'none' && new DOMMatrixReadOnly(getComputedStyle(img).transform).a < 0;
    const vx0 = flip ? ir.left + (img.naturalWidth - 1 - x1) * zx : ir.left + x0 * zx, vx1 = vx0 + (x1 - x0 + 1) * zx;
    const vy0 = ir.top + y0 * zy, vy1 = ir.top + (y1 + 1) * zy;
    const cx = br.left + bl + box.clientWidth / 2, cy = br.top + bt + box.clientHeight / 2;
    const card = box.closest('[data-id], .bha-itemcard, .bha-petframe, .bha-modal');
    out.push({ where: box.closest('.bha-petframe') ? 'frame' : box.closest('.bha-modal') ? 'window-head' : 'list', id: card?.dataset?.id ?? null, src: img.getAttribute('src').split('/').pop(), box: [Math.round(box.clientWidth), Math.round(box.clientHeight)], dx: +(((vx0 + vx1) / 2) - cx).toFixed(2), dy: +(((vy0 + vy1) / 2) - cy).toFixed(2), vis: [+(vx1 - vx0).toFixed(1), +(vy1 - vy0).toFixed(1)] });
  }
  return out;
}, [sel, CENTERS]);
async function sampled(page, sel, n = 6) {
  const runs = [];
  for (let i = 0; i < n; i++) { runs.push(await measure(page, sel)); await wait(130); }
  return runs[0].map((r, i) => { const all = runs.map((q) => q[i]).filter(Boolean); const ax = all.map((q) => Math.abs(q.dx)), ay = all.map((q) => Math.abs(q.dy)); return { ...r, dxMax: Math.max(...ax), dyMax: Math.max(...ay) }; });
}

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const srv = await startServer(); const browser = await chromium.launch();
  const res = { errors: [], rows: [] };
  try {
    for (const faction of ['hollow', 'shinigami']) {
      const page = await browser.newPage({ viewport: { width: 844, height: 390 }, deviceScaleFactor: 1 });
      page.on('pageerror', (e) => res.errors.push(`${faction}: ${e.message}`));
      await seed(page, srv.url, faction);
      await page.getByRole('button', { name: '가방' }).first().click({ timeout: 4000 }); await wait(600);
      await page.locator('.bha-chest-page [role="tab"][data-tab="gear"]').first().click().catch(() => {}); await wait(900);
      await page.locator('.bha-eqslot[data-slot="pet"]').click(); await wait(1200);
      for (const r of await sampled(page, '.bha-itemgrid--equip .bha-itemcard .bha-itemart--fit')) res.rows.push({ faction, ...r });
      await page.screenshot({ path: path.join(OUT, `${faction}-list.png`) });
      const n = await page.locator('.bha-itemgrid--equip .bha-itemcard').count();
      for (let i = 0; i < n; i++) {
        await page.locator('.bha-itemgrid--equip .bha-itemcard').nth(i).click(); await wait(900);
        const id = await page.evaluate(() => document.querySelector('.bha-petmodal')?.id ?? null);
        for (const r of await sampled(page, '.bha-petmodal .bha-itemart--fit')) res.rows.push({ faction, pet: id, ...r });
        if (i === 1) await page.screenshot({ path: path.join(OUT, `${faction}-window.png`) });
        await page.keyboard.press('Escape'); await wait(500);
      }
      await page.close();
    }
  } catch (e) { res.errors.push(String(e && e.stack || e)); }
  finally {
    const worst = res.rows.reduce((m, r) => Math.max(m, r.dxMax, r.dyMax), 0);
    res.summary = { n: res.rows.length, worst, over1: res.rows.filter((r) => r.dxMax > 1 || r.dyMax > 1).length };
    fs.writeFileSync(path.join(OUT, 'center.json'), JSON.stringify(res, null, 1));
    console.log(JSON.stringify(res.summary), res.errors);
    await browser.close(); await srv.close?.(); process.exit(0);
  }
})();
