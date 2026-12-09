// C.755 proof (GDD 8-3 v6.485 블록 칸·보유 = 공격 블록만 · 가방 슬롯 탭 칸·카드·상세 창 · 테스트 블록 탭): PC 844×390 1배
// 01 옛 세이브(형식 126, 독·혈 파츠·노멀 패시브)를 마이그레이션한 뒤 슬롯 탭 · 02 공격 블록을 낀 슬롯 탭 · 03 블록 상세 창 · 04 테스트 블록 탭 · 05 테스트 속성 강화
// 실행: node scripts/c755-proof.cjs [저장 폴더]
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('playwright');
const { startServer } = require('./c276-proof.cjs');

const OUT = path.resolve(process.argv[2] || path.join(__dirname, '..', 'docs/captures/c755'));
const PC = { viewport: { width: 844, height: 390 }, deviceScaleFactor: 1 };
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

async function seed(page, url, build) {
  await page.goto(`${url}?test=1`);
  await page.evaluate(() => localStorage.clear());
  await page.evaluate(async (build) => {
    const g = await import('/src/game.ts');
    const slots = await import('/src/saveSlots.ts');
    const tut = await import('/src/engine/tutorial.ts');
    const tm = await import('/src/engine/testMode.ts');
    const store = tm.testStorage(localStorage);
    const now = Date.now();
    const s = g.newSaveData('hollow', now);
    s.name = '테스트'; s.gender = 'male'; s.help.tutorialSeen = true;
    for (const id of tut.GUIDE_IDS) s.help.guides[id] = 'done';
    s.evolution.tierIndex = 1;
    s.build = { owned: build.owned, slots: build.slots, equipOrder: build.slots.filter(Boolean), enhance: build.enhance };
    if (build.oldFormat) s.meta.format = 126; // 옛 세이브: 불러올 때 SAVE_MIGRATIONS[126] 이 패시브·파츠를 뺀다
    s.nest.hunger = 80; s.nest.condition = 90;
    slots.writeSlotSave(store, s, 1);
    slots.touchSlot(store, 1, now);
  }, build);
  await page.goto(`${url}?test=1`);
  await wait(1500);
  const cont = page.getByRole('button', { name: '이어하기' });
  if (await cont.count()) await cont.click({ timeout: 5000 });
  await wait(2500);
  for (let i = 0; i < 4 && (await page.locator('[data-dev-layer], .bha-tut').count()); i++) { await page.keyboard.press('Escape'); await wait(250); }
}

async function openSlots(page) {
  await page.getByRole('button', { name: '가방' }).first().click({ timeout: 4000 });
  await wait(600);
  await page.locator('.bha-chest-page [role="tab"][data-tab="slots"]').first().click();
  await wait(900);
}

const cellInfo = (page) => page.evaluate(() => [...document.querySelectorAll('.bha-sgcell')].map((b) => {
  const r = b.getBoundingClientRect();
  const name = b.querySelector('.bha-sgcell__name')?.getBoundingClientRect();
  const dot = b.querySelector('.bha-eldot')?.getBoundingClientRect();
  const overlap = !!(name && dot && !(dot.right <= name.left || dot.left >= name.right || dot.bottom <= name.top || dot.top >= name.bottom));
  return { label: b.getAttribute('aria-label'), x: Math.round(r.x), w: Math.round(r.width), h: Math.round(r.height), name: b.querySelector('.bha-sgcell__name')?.textContent, enh: b.querySelector('.bha-sgcell__enh')?.textContent ?? null, tile: !!b.querySelector('.bha-btile'), dotOverName: overlap };
}));

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const srv = await startServer();
  const browser = await chromium.launch();
  const proof = { shots: [], errors: [], checks: {} };
  const shot = async (page, name) => { await page.screenshot({ path: path.join(OUT, name) }); proof.shots.push(name); };
  try {
    // 1) 사용자 화면과 같은 옛 세이브: 2번 독 파츠 · 3번 혈 파츠 · 보유 노멀 패시브
    let page = await browser.newPage(PC);
    page.on('pageerror', (e) => proof.errors.push(e.message));
    await seed(page, srv.url, { oldFormat: true, owned: ['t-poison-part', 't-blood-part', 't-normal-passive'], slots: [null, 't-poison-part', 't-blood-part', null], enhance: { blood: 3 } });
    await openSlots(page);
    proof.checks.migratedCells = await cellInfo(page);
    proof.checks.migratedAside = await page.evaluate(() => [...document.querySelectorAll('.bha-chest-page .bha-panel__aside, .bha-chest-page .bha-panel__head')].map((e) => e.textContent.trim()).slice(0, 4));
    await shot(page, '01-migrated-slots.png');
    await page.close();

    // 2) 공격 블록을 낀 슬롯 탭 (보유에 안 낀 블록 몇 개)
    page = await browser.newPage(PC);
    page.on('pageerror', (e) => proof.errors.push(e.message));
    await seed(page, srv.url, { owned: ['t-fire-a', 't-water-b', 't-blood', 'boss-sand-maw', 't-water-a', 't-thunder-c', 't-poison'], slots: ['t-fire-a', 't-water-b', 't-blood', 'boss-sand-maw'], enhance: { fire: 12, water: 3, blood: 1, earth: 2, thunder: 5, normal: 4 } });
    await openSlots(page);
    proof.checks.cells = await cellInfo(page);
    proof.checks.cards = await page.evaluate(() => [...document.querySelectorAll('.bha-sggrid .bha-itemcard')].map((c) => ({ name: c.querySelector('.bha-itemcard__name')?.textContent, detail: c.querySelector('.bha-itemcard__detail')?.textContent ?? null, w: Math.round(c.getBoundingClientRect().width) })));
    proof.checks.aside = await page.evaluate(() => document.querySelector('.bha-sgown')?.textContent.slice(0, 40));
    await shot(page, '02-attack-slots.png');
    // 선택 테두리: 카드 → [칸 고르기] → 칸 강조
    await page.locator('.bha-sgcell').nth(1).click(); await wait(700);
    proof.checks.detail = await page.evaluate(() => document.querySelector('.bha-itemmodal')?.innerText);
    await shot(page, '03-block-detail.png');
    await page.keyboard.press('Escape'); await wait(400);
    await page.locator('.bha-sggrid .bha-itemcard').first().click(); await wait(600);
    const pickBtn = page.getByRole('button', { name: '칸 고르기' });
    if (await pickBtn.count()) { await pickBtn.first().click(); await wait(600); }
    await shot(page, '04-pick-cell.png');
    await page.close();

    // 3) 테스트 패널 블록 탭
    page = await browser.newPage(PC);
    page.on('pageerror', (e) => proof.errors.push(e.message));
    await seed(page, srv.url, { owned: ['t-fire-a'], slots: ['t-fire-a', null, null, null], enhance: { fire: 12 } });
    await page.getByRole('button', { name: '테스트' }).first().click({ timeout: 4000 }).catch(async () => {
      await page.getByRole('button', { name: /메뉴|더보기/ }).first().click().catch(() => {}); await wait(400);
      await page.getByRole('button', { name: '테스트' }).first().click({ timeout: 4000 });
    });
    await wait(800);
    await page.locator('.bha-viewtitle__btn').first().click(); await wait(400);
    await page.locator('.bha-viewtitle__item', { hasText: /^블록$/ }).first().click();
    await wait(800);
    await shot(page, '05-test-blocks.png');
    // 칸 1 목록 열기
    await page.locator('.bha-test__select').first().click().catch(() => {}); await wait(600);
    proof.checks.testOptions = await page.evaluate(() => [...document.querySelectorAll('.bha-pick__list [role="option"]')].map((o) => o.textContent.trim()));
    proof.checks.testGroups = await page.evaluate(() => [...document.querySelectorAll('.bha-pick__list .bha-pick__group')].map((o) => o.textContent.trim()));
    await shot(page, '06-test-block-list.png');
    await page.keyboard.press('Escape'); await wait(400);
    // 모든 블록 보유 · 속성 강화 물 40 적용
    await page.getByRole('button', { name: '모든 블록 보유에 넣기' }).click(); await wait(700);
    const water = page.locator('input[data-test-enhance="water"]');
    await water.fill('40'); await water.locator('xpath=following-sibling::*[1]').click(); await wait(700);
    await page.locator('input[data-test-enhance="water"]').scrollIntoViewIfNeeded();
    await shot(page, '07-test-enhance.png');
    proof.checks.afterTest = await page.evaluate(() => document.querySelector('input[data-test-enhance="water"]')?.value);
  } catch (err) {
    proof.errors.push(String(err && err.stack || err));
  } finally {
    fs.writeFileSync(path.join(OUT, 'proof.json'), JSON.stringify(proof, null, 2));
    await browser.close();
    await srv.close?.();
    srv.stop?.();
    console.log(JSON.stringify(proof, null, 1));
    process.exit(0);
  }
})();
