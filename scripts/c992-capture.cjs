// C.992 확인·캡처: 음식 그림 가운데 높이(방 먹이 줄·가방·상점) · 가방 제련석 그림 · 요루이치 대기 방향. 1배 PC 844×390.
// 실행: node scripts/c992-capture.cjs [출력 폴더]
const path = require('node:path');
const fs = require('node:fs');
const { chromium } = require('playwright');
const { startServer } = require('./c276-proof.cjs');
const OUT = path.resolve(process.argv[2] || path.join(__dirname, '../docs/captures/c992'));
fs.mkdirSync(OUT, { recursive: true });
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

/** 화면에 보이는 음식 그림마다: 보이는 부분(알파 > 20)의 칸 기준 위·가운데·아래 (CSS px) */
const measure = (sel) => {
  const out = {};
  for (const img of document.querySelectorAll(sel)) {
    if (!img.naturalWidth) continue;
    const c = document.createElement('canvas'); c.width = img.naturalWidth; c.height = img.naturalHeight;
    const g = c.getContext('2d'); g.drawImage(img, 0, 0);
    const d = g.getImageData(0, 0, c.width, c.height).data;
    let t = c.height, b = -1;
    for (let y = 0; y < c.height; y++) for (let x = 0; x < c.width; x++) if (d[(y * c.width + x) * 4 + 3] > 20) { t = Math.min(t, y); b = Math.max(b, y + 1); }
    const r = img.getBoundingClientRect(), p = img.parentElement.getBoundingClientRect();
    const k = getComputedStyle(img).objectFit === 'contain' ? Math.min(r.width / c.width, r.height / c.height) : r.height / c.height;
    const top = r.top + (r.height - c.height * k) / 2 - p.top;
    out[/food-(\w+)/.exec(img.src)?.[1] ?? img.src] = { top: +(top + t * k).toFixed(1), mid: +(top + (t + b) / 2 * k).toFixed(1), bot: +(top + b * k).toFixed(1), box: Math.round(p.height), k: +k.toFixed(2) };
  }
  return out;
};

(async () => {
  const srv = await startServer();
  const browser = await chromium.launch();
  const facts = {}, errors = [];
  await Promise.all(['hollow', 'shinigami'].map(async (fac) => {
    const page = await (await browser.newContext({ viewport: { width: 844, height: 390 }, deviceScaleFactor: 1 })).newPage();
    page.on('pageerror', (e) => errors.push(e.message));
    const base = `${srv.url}?test=1`;
    await page.goto(base);
    await page.evaluate(async (fac) => {
      localStorage.clear();
      const slots = await import('/src/saveSlots.ts');
      const tm = await import('/src/engine/testMode.ts');
      const now = Date.now();
      const store = tm.testStorage(localStorage);
      const s = tm.newTestSave(fac, now);
      s.name = '검수'; s.gender = 'male'; s.help.tutorialSeen = true;
      for (const k of Object.keys(s.help.guides || {})) s.help.guides[k] = 'done';
      s.shared.refineStones = 120;
      s.shared.pets.active = 'pet-yoruichi'; s.shared.pets.skin = null;
      const [inv, sortie, bp, mats, ev] = await Promise.all(['/src/inventory.ts', '/src/engine/sortie.ts', '/src/engine/blueprint.ts', '/src/data/materials/index.ts', '/src/engine/evItems.ts'].map((m) => import(m)));
      for (const id of [...inv.CONSUMABLE_IDS, ...inv.BATTLE_ITEM_IDS, ...sortie.SORTIE_IDS, ...bp.BLUEPRINT_IDS, ...mats.MATERIALS.map((m) => m.id), ...ev.EV_ITEM_IDS]) s.shared.items[id] = 3;
      tm.testClearChapters(s, 5);
      slots.writeSlotSave(store, s, 1); slots.touchSlot(store, 1, now);
    }, fac);
    const enter = async () => {
      await page.goto(base); await wait(1500);
      await page.getByRole('button', { name: '이어하기' }).click({ timeout: 8000 }); await wait(2600);
      for (let i = 0; i < 4; i++) await page.getByRole('button', { name: /^(확인|닫기|건너뛰기)$/ }).first().click({ timeout: 300 }).catch(() => {});
    };
    const f = (facts[fac] = {});
    const flip = () => page.evaluate(() => [...document.querySelectorAll('.bha-pet--buddy')].map((b) => ({ key: b.dataset.artKey, tf: b.querySelector('img')?.style.transform || 'none', src: b.querySelector('img')?.getAttribute('src'), rect: ((r) => [r.left, r.top, r.width, r.height].map(Math.round))(b.getBoundingClientRect()) })));
    await enter();
    f.room = await flip();
    await page.screenshot({ path: path.join(OUT, `${fac}-room.png`) });
    await page.locator('[data-care="feed"], button:has-text("먹이")').first().click(); await wait(500);
    f.tray = {};
    for (let i = 0; i < 3; i++) {
      Object.assign(f.tray, await page.evaluate(measure, '.bha-homedock__foodart'));
      await page.screenshot({ path: path.join(OUT, `${fac}-tray${i}.png`) });
      await page.locator('.bha-homedock__foodkind').click(); await wait(400);
    }
    await page.locator('[data-care="feed"], button:has-text("식사")').first().click().catch(() => {}); await wait(200);
    // 가방: 갈래마다 그림·아이콘
    await page.locator('.bha-prop--chest').first().click({ timeout: 4000 }); await wait(1000);
    f.tabs = await page.evaluate(() => [...document.querySelectorAll('[role="tab"],[data-tab]')].map((b) => `${b.dataset.tab}:${b.textContent}`));
    await page.locator('[data-tab="items"]').first().click({ timeout: 1500 }).catch(() => {}); await wait(400);
    f.bagArt = {};
    for (const g of ['food', 'medicine', 'battle', 'sortie', 'engrave', 'etc', 'ticket']) {
      await page.locator(`.bha-itemtab[data-tab="${g}"]`).first().click({ timeout: 1500 }).catch(() => {}); await wait(500);
      if (g === 'food') f.bagFood = await page.evaluate(measure, '.bha-itemcard__art img[src*="food-"]');
      f.bagArt[g] = await page.evaluate(() => [...document.querySelectorAll('.bha-itemcard')].map((c) => `${c.querySelector('.bha-itemcard__name')?.textContent}=${c.querySelector('.bha-itemcard__art img')?.getAttribute('src') ?? c.querySelector('.bha-itemcard__art image')?.getAttribute('href') ?? c.querySelector('.bha-itemcard__art use')?.getAttribute('href')}`));
      if (g === 'etc') { await page.locator('.bha-itemcard', { hasText: '제련석' }).first().evaluate((c) => c.scrollIntoView({ block: 'center' })); await wait(400); }
      if (['food', 'medicine', 'etc'].includes(g)) await page.screenshot({ path: path.join(OUT, `${fac}-bag-${g}.png`) });
      if (g === 'etc') {
        await page.locator('.bha-itemcard', { hasText: '제련석' }).first().click({ timeout: 2000 }).catch(() => {}); await wait(600);
        f.refineDialog = await page.evaluate(() => [...document.querySelectorAll('.bha-itemmodal img, .bha-itemmodal image')].map((i) => i.getAttribute('src') ?? i.getAttribute('href')));
        await page.screenshot({ path: path.join(OUT, `${fac}-refine-dialog.png`) });
        await page.keyboard.press('Escape'); await wait(300);
      }
    }
    // 시장 상점 — 파는 음식·판매 목록 음식
    await enter();
    await page.locator('.bha-prop--outside').first().click({ timeout: 3000 }); await wait(900);
    await page.locator('.bha-worldmap [data-place="market"]').first().click({ timeout: 3000 }); await wait(1500);
    await page.locator('.bha-market [data-spot="shop"]').first().click({ timeout: 3000 }); await wait(1000);
    f.shopTabs = await page.evaluate(() => [...document.querySelectorAll('.bha-shop [data-tab]')].map((b) => `${b.dataset.tab}:${b.textContent}`));
    f.shopFood = {};
    for (const t of ['food', 'consumable', 'sell']) {
      await page.locator(`.bha-shop [role="tab"][data-tab="${t}"]`).first().click({ timeout: 1000 }).catch(() => {}); await wait(500);
      Object.assign(f.shopFood, { [t]: await page.evaluate(measure, '.bha-itemcard__art img[src*="food-"]') });
      await page.screenshot({ path: path.join(OUT, `${fac}-shop-${t}.png`) });
    }
    // 전투 펫 방향
    await enter();
    await page.getByRole('button', { name: /더보기/ }).first().click({ timeout: 3000 }); await wait(400);
    await page.getByRole('button', { name: '테스트', exact: true }).first().click({ timeout: 3000 }); await wait(700);
    await page.locator('.bha-test-page .bha-viewtitle, .bha-test-page [aria-haspopup]').first().click({ timeout: 2000 }).catch(() => {}); await wait(300);
    await page.getByRole('option', { name: '바로 전투' }).or(page.getByRole('menuitemradio', { name: '바로 전투' })).or(page.getByRole('button', { name: '바로 전투' })).first().click({ timeout: 3000 }); await wait(500);
    await page.getByRole('button', { name: '전투 들어가기' }).first().click({ timeout: 3000 }); await wait(900);
    await page.getByRole('button', { name: '확인', exact: true }).last().click({ timeout: 3000 }); await wait(2000);
    f.battle = await flip();
    await page.screenshot({ path: path.join(OUT, `${fac}-battle.png`) });
    fs.writeFileSync(path.join(OUT, 'proof.json'), JSON.stringify({ facts, errors }, null, 1));
    await page.context().close();
  }));
  console.log(JSON.stringify({ facts, errors }));
  await browser.close(); srv.stop();
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
