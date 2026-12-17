// C.869 그림 칸 넘침 측정 (1배 844×390): 가방 탭마다 카드 그림(img)의 보이는 픽셀 맨 아래가 그림 칸(부모) 아래로 몇 px 나가는지.
// 실행: node scripts/c861-art-overflow.cjs [저장 폴더] [hollow|shinigami]   (C276_URL 로 떠 있는 서버 사용 가능)
const path = require('node:path');
const fs = require('node:fs');
const { chromium } = require('playwright');
const { startServer } = require('./c276-proof.cjs');
const OUT = path.resolve(process.argv[2] || path.join(__dirname, '../docs/captures/c869'));
const FID = process.argv[3] || 'hollow';
fs.mkdirSync(OUT, { recursive: true });
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

const measure = (page) => page.evaluate(() => {
  const out = [];
  for (const img of document.querySelectorAll('.bha-itemcard img, .bha-itemart img, .bha-modal img')) {
    const box = img.parentElement; if (!box || !img.naturalWidth) continue;
    const r = img.getBoundingClientRect(), b = box.getBoundingClientRect();
    if (!r.width || !b.height) continue;
    const c = document.createElement('canvas'); c.width = img.naturalWidth; c.height = img.naturalHeight;
    const x = c.getContext('2d'); x.drawImage(img, 0, 0);
    let d; try { d = x.getImageData(0, 0, c.width, c.height).data; } catch { continue; }
    let low = -1, top = 1e9;
    for (let y = 0; y < c.height; y++) for (let i = 0; i < c.width; i++) if (d[(y * c.width + i) * 4 + 3] > 8) { low = Math.max(low, y); top = Math.min(top, y); }
    if (low < 0) continue;
    const visBot = r.top + ((low + 1) / c.height) * r.height;
    const visTop = r.top + (top / c.height) * r.height;
    const ov = getComputedStyle(box).overflow;
    const card = img.closest('.bha-itemcard');
    const cr = card ? card.getBoundingClientRect() : b;
    out.push({ src: (img.getAttribute('src') || '').split('/').pop().slice(0, 40), cls: img.className, box: box.className.slice(0, 40), boxOverflow: ov,
      below: Math.round((visBot - b.bottom) * 10) / 10, above: Math.round((b.top - visTop) * 10) / 10, belowCard: Math.round((visBot - cr.bottom) * 10) / 10 });
  }
  return out;
});

(async () => {
  const srv = await startServer();
  const browser = await chromium.launch();
  const errors = []; const facts = {};
  try {
    const page = await browser.newPage({ viewport: { width: 844, height: 390 }, deviceScaleFactor: 1 });
    page.on('pageerror', (e) => errors.push(e.message));
    await page.goto(`${srv.url}?test=1`);
    await page.evaluate(() => localStorage.clear());
    await page.evaluate(async (fid) => {
      const tm = await import('/src/engine/testMode.ts');
      const slots = await import('/src/saveSlots.ts');
      const store = tm.testStorage(localStorage);
      const now = Date.now();
      const s = tm.newTestSave(fid, now);
      tm.fillAllPets(s, now);
      for (const id of ['basic','elixir','feast','fizz','flesh','hearty','instant','mushroom','scrap','snack','sushi','tonic','roast','relic','purify']) s.shared.food[id] = 3;
      s.name = '시험'; s.gender = 'male'; s.help.tutorialSeen = true;
      for (const g of Object.keys(s.help.guides)) s.help.guides[g] = 'done';
      slots.writeSlotSave(store, s, 1); slots.touchSlot(store, 1, now);
    }, FID);
    await page.goto(`${srv.url}?test=1`); await wait(1500);
    await page.getByRole('button', { name: '이어하기' }).click({ timeout: 5000 }); await wait(2000);
    for (let i = 0; i < 4; i++) await page.getByRole('button', { name: /^(확인|닫기|건너뛰기|나중에)$/ }).first().click({ timeout: 300 }).catch(() => {});
    await page.getByRole('button', { name: '가방' }).first().click({ timeout: 4000 }); await wait(900);
    const tabs = ['무기', '장비', '펫', '슬롯', '타일', '소모품', '스킨'];
    for (let i = 0; i < tabs.length; i++) {
      await page.getByText(tabs[i], { exact: true }).first().click({ timeout: 2000 }).catch(() => {}); await wait(900);
      const label = tabs[i];
      facts[label] = await measure(page);
      await page.screenshot({ path: path.join(OUT, `bag-${FID}-${String(i + 1).padStart(2, '0')}.png`) });
    }
    if (!tabs.length) { facts.screen = await measure(page); await page.screenshot({ path: path.join(OUT, `bag-${FID}-00.png`) }); }
  } finally { await browser.close(); srv.stop?.(); }
  facts.errors = errors;
  fs.writeFileSync(path.join(OUT, `overflow-${FID}.json`), JSON.stringify(facts, null, 1));
  const sum = {}; for (const [k, v] of Object.entries(facts)) if (Array.isArray(v) && k !== 'errors') sum[k] = { n: v.length, maxBelow: Math.max(0, ...v.map((q) => q.below)), maxBelowCard: Math.max(-99, ...v.map((q) => q.belowCard)), bad: v.filter((q) => q.below > 0.5).slice(0, 4).map((q) => `${q.src}|${q.box}|${q.boxOverflow}|${q.below}`) };
  console.log(JSON.stringify({ sum, errors }, null, 1));
})();
