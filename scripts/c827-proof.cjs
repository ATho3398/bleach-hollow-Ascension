// C.827 재료 카드 = 스크롤 없이 전부(3칸 같은 폭 격자) 캡처·측정 (1배, ?test=1): 재료 가장 많은 창(대장장이 전설 제작 = 재료 4 + 설계도 + 골드 6장) · 전설 [변환] 확인(5장) × 가로·세로.
// 수량 자릿수 섞기: 재료 0 · 12 · 999 · 3, 설계도 1, 골드 100050. 측정 = 카드 폭 종류 · 잘린 카드 수(창 본문 보이는 칸 밖으로 나간 카드) · 본문 스크롤 넘침
const path = require('node:path');
const { chromium } = require('playwright');
const { startServer } = require('./c276-proof.cjs');
const OUT = path.resolve(__dirname, '../docs/captures/c827');
require('node:fs').mkdirSync(OUT, { recursive: true });
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
(async () => {
  const srv = await startServer();
  const browser = await chromium.launch();
  const facts = {}; const errors = [];
  for (const [ori, vp] of [['land', { width: 844, height: 390 }], ['port', { width: 390, height: 844 }]]) {
    const page = await browser.newPage({ viewport: vp, deviceScaleFactor: 1 });
    page.on('pageerror', (e) => errors.push(e.message));
    await page.goto(`${srv.url}?test=1`); await page.evaluate(() => localStorage.clear());
    await page.evaluate(async () => {
      const tm = await import('/src/engine/testMode.ts'); const slots = await import('/src/saveSlots.ts'); const gear = await import('/src/engine/gear.ts');
      const smith = await import('/src/smith.ts'); const gd = await import('/src/data/gear/index.ts'); const bp = await import('/src/engine/blueprint.ts');
      const store = tm.testStorage(localStorage); const now = Date.now();
      const s = tm.newTestSave('hollow', now); s.name = '시험'; s.gender = 'male'; s.help.tutorialSeen = true;
      const def = gd.GEAR_LEGENDS.find((l) => l.id === 'lg-ouken');
      const vals = [0, 12, 999, 3];
      Object.keys(smith.craftCost(def).mats).forEach((id, i) => { s.shared.items[id] = vals[i % 4]; });
      s.shared.items[bp.legendBlueprintId('lg-ouken')] = 1;
      gear.grantGear(s.shared.gear, gear.rollGear({ grade: 'legendary', legend: 'lg-ouken', star: 3 }, () => 0.4), now);
      slots.writeSlotSave(store, s, 1); slots.touchSlot(store, 1, now);
    });
    await page.goto(`${srv.url}?test=1`); await wait(1500);
    await page.getByRole('button', { name: '이어하기' }).click({ timeout: 5000 }); await wait(2500);
    for (let i = 0; i < 4; i++) await page.locator('.bha-confirm .bha-btn').filter({ hasText: /^(나중에|닫기|확인)$/ }).first().click({ timeout: 300 }).catch(() => {});
    const measure = () => page.evaluate(() => {
      const modal = [...document.querySelectorAll('.bha-itemmodal')].pop();
      const cards = [...modal.querySelectorAll('.bha-costcard')];
      // 카드를 가리는 조상(overflow 가 visible 이 아닌 것) 중 가장 안쪽 칸 = 보이는 칸
      let box = cards[0]?.parentElement; while (box && box !== modal && getComputedStyle(box).overflowY === 'visible' && getComputedStyle(box).overflowX === 'visible') box = box.parentElement;
      const vr = box.getBoundingClientRect();
      const cut = cards.filter((c) => { const r = c.getBoundingClientRect(); return r.left < vr.left - 0.5 || r.right > vr.right + 0.5 || r.top < vr.top - 0.5 || r.bottom > vr.bottom + 0.5; }).length;
      const widths = [...new Set(cards.map((c) => c.offsetWidth))]; // 회전(세로) 전 칸 폭
      const sc = [...modal.querySelectorAll('*')].filter((n) => (getComputedStyle(n).overflowY === 'auto' || getComputedStyle(n).overflowY === 'scroll') && n.scrollHeight > n.clientHeight + 1).length;
      const textOver = cards.filter((c) => [...c.querySelectorAll('.bha-costcard__name, .bha-costcard__num')].some((t) => t.scrollWidth > t.clientWidth + 1 || t.getBoundingClientRect().right > c.getBoundingClientRect().right + 0.5)).length;
      return { cards: cards.length, widths, cut, textOver, scrollOverflow: sc, nums: cards.map((c) => c.querySelector('.bha-costcard__num').textContent) };
    });
    await page.locator('.bha-prop--outside').first().click(); await wait(900);
    await page.locator('.bha-worldmap [data-place="market"]').first().click(); await wait(1500);
    await page.locator('.bha-market [data-spot="smith"]').first().click(); await wait(1200);
    await page.locator('.bha-itemcard').first().click(); await wait(700);
    facts[`${ori}-smith`] = await measure();
    await page.screenshot({ path: path.join(OUT, `${ori}-smith-legend.png`) });
    await page.keyboard.press('Escape'); await wait(300);
    await page.locator('.bha-itemmodal .bha-btn').filter({ hasText: '닫기' }).first().click().catch(() => {}); await wait(300);
    // 가방 → 전설 장비 → [변환]
    await page.goto(`${srv.url}?test=1`); await wait(1500);
    await page.getByRole('button', { name: '이어하기' }).click({ timeout: 5000 }); await wait(2500);
    for (let i = 0; i < 4; i++) await page.locator('.bha-confirm .bha-btn').filter({ hasText: /^(나중에|닫기|확인)$/ }).first().click({ timeout: 300 }).catch(() => {});
    await page.locator('.bha-room__scene .bha-prop[data-prop="chest"]').first().click({ timeout: 3000 }); await wait(800);
    await page.locator('[data-tab="gear"]').first().click(); await wait(400);
    await page.locator('.bha-itemgrid--equip .bha-itemcard').first().click(); await wait(700);
    await page.locator('[data-opt-act="convert"]').first().click(); await wait(600);
    facts[`${ori}-convert`] = await measure();
    await page.screenshot({ path: path.join(OUT, `${ori}-legend-convert.png`) });
    await page.close();
  }
  console.log(JSON.stringify(facts)); if (errors.length) console.log(errors.slice(0, 5).join('\n'));
  await browser.close(); srv.stop(); process.exit(0);
})();
