// C.756 proof (GDD 9-1 v6.486 배지 = 카드 윗변 탭 · 배지 = 이름 줄 칩 · 배지 줄 늘 확보·칩 바탕 · 배지 줄 아래 그림 자리 · 기반 C.742 장비 그림 칸 맞춤 · 왼쪽 칸 = 낀 장비 · n번 착용 · 등급 테두리 유지): PC 844×390 1배
// 01 장비 전체 탭(낀 장비 그림·이름) · 02 방어구 탭 · 03 장신구 탭(1번·2번 착용, 보라 장착) · 04 장비 상세 창 · 05 펫 탭 · 06 보상 바둑판(골드·장비·먹이)
// 실행: node scripts/c756-proof.cjs [저장 폴더]
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('playwright');
const { startServer } = require('./c276-proof.cjs');

const OUT = path.resolve(process.argv[2] || path.join(__dirname, '..', 'docs/captures/c756'));
const PC = { viewport: { width: 844, height: 390 }, deviceScaleFactor: 1 };
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

async function seed(page, url) {
  await page.goto(`${url}?test=1`);
  await page.evaluate(() => localStorage.clear());
  await page.evaluate(async () => {
    const g = await import('/src/game.ts');
    const slots = await import('/src/saveSlots.ts');
    const tut = await import('/src/engine/tutorial.ts');
    const tm = await import('/src/engine/testMode.ts');
    const pet = await import('/src/engine/pet.ts');
    const store = tm.testStorage(localStorage);
    const now = Date.now();
    const s = g.newSaveData('shinigami', now);
    s.name = '테스트'; s.gender = 'male'; s.help.tutorialSeen = true;
    for (const id of tut.GUIDE_IDS) s.help.guides[id] = 'done';
    s.shared.unlocks.pet = now; s.shared.unlocks.gear = now; s.shared.unlocks.battleItem = now;
    const ps = s.shared.pets;
    for (const id of ['pet-gold', 'pet-butterfly', 'pet-soul', 'pet-solita', 'pet-kukkapuro', 'pet-yoruichi', 'pet-chappy', 'pet-kon', 'pet-wakame']) pet.grantPet(ps, id, now);
    ps.active = 'pet-butterfly';
    s.shared.unlocks.accessory = now;
    const gear = await import('/src/engine/gear.ts');
    const legs = await import('/src/data/gear/index.ts').catch(() => null);
    let seedN = 7; const rand = () => { seedN = (seedN * 16807) % 2147483647; return seedN / 2147483647; };
    const G = s.shared.gear;
    const add = (o) => gear.grantGear(G, gear.rollGear({ star: 3, ...o }, rand), now);
    const haori = add({ kind: 'armor', grade: 'legendary', legend: 'lg-captain-haori' });
    const band = add({ kind: 'accessory', grade: 'epic', epicAccessory: true });
    const sup = add({ kind: 'accessory', grade: 'legendary', legend: 'lg-super-armband' });
    add({ kind: 'armor', grade: 'epic' }); add({ kind: 'armor', grade: 'rare' }); add({ kind: 'armor', grade: 'normal' });
    add({ kind: 'accessory', grade: 'rare' }); add({ kind: 'accessory', grade: 'normal' });
    gear.equipGear(G, haori.uid); gear.equipGear(G, band.uid, 'acc1'); gear.equipGear(G, sup.uid, 'acc2');
    s.nest.hunger = 80; s.nest.condition = 90;
    g.checkUnlocks?.(s, now);
    slots.writeSlotSave(store, s, 1);
    slots.touchSlot(store, 1, now);
  });
  await page.goto(`${url}?test=1`);
  await wait(1500);
  const cont = page.getByRole('button', { name: '이어하기' });
  if (await cont.count()) await cont.click({ timeout: 5000 });
  await wait(2500);
  for (let i = 0; i < 4 && (await page.locator('[data-dev-layer], .bha-tut').count()); i++) { await page.keyboard.press('Escape'); await wait(250); }
}

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const srv = await startServer();
  const browser = await chromium.launch();
  const proof = { shots: [], errors: [], checks: {} };
  try {
    const page = await browser.newPage(PC);
    page.on('pageerror', (e) => proof.errors.push(e.message));
    await seed(page, srv.url);
    await page.getByRole('button', { name: '가방' }).first().click({ timeout: 4000 });
    await wait(600);
    await page.locator('.bha-chest-page [role="tab"][data-tab="gear"]').first().click().catch(() => {});
    await wait(1200);
    const shot = async (name) => { await page.screenshot({ path: path.join(OUT, name) }); proof.shots.push(name); };
    const cards = () => page.evaluate(() => [...document.querySelectorAll('.bha-itemgrid--equip .bha-itemcard')].map((c) => {
      const i = c.querySelector('img, svg')?.getBoundingClientRect();
      return { name: c.querySelector('.bha-itemcard__name')?.textContent, badge: c.querySelector('.bha-itemcard__badge')?.textContent ?? null, cls: c.className, shadow: getComputedStyle(c).boxShadow.slice(0, 40), art: i && [Math.round(i.width), Math.round(i.height)] };
    }));
    proof.checks.slots = await page.evaluate(() => [...document.querySelectorAll('.bha-eqslot')].map((b) => b.getAttribute('aria-label') + ' | ' + (b.querySelector('.bha-eqslot__name')?.textContent ?? '')));
    proof.checks.all = await cards();
    await shot('01-gear-all.png');
    await page.locator('.bha-eqright [role="tab"][data-tab="armor"]').click(); await wait(900);
    await shot('02-armor-tab.png');
    await page.locator('.bha-eqright [role="tab"][data-tab="accessory"]').click(); await wait(900);
    proof.checks.acc = await cards();
    proof.checks.overlap = await page.evaluate(() => [...document.querySelectorAll('.bha-itemgrid--equip .bha-itemcard')].filter((c) => c.querySelector('.bha-itemcard__badge')).map((c) => { const b = c.querySelector('.bha-itemcard__badge').getBoundingClientRect(); const a = c.querySelector('.bha-itemcard__art').getBoundingClientRect(); const n = c.querySelector('.bha-itemcard__name').getBoundingClientRect(); const r = c.getBoundingClientRect(); const g = c.closest('.bha-itemgrid').getBoundingClientRect(); const nm = c.querySelector('.bha-itemcard__name'); return { badge: c.querySelector('.bha-itemcard__badge').textContent, badgeTop: Math.round(b.top), badgeBottom: Math.round(b.bottom), cardTop: Math.round(r.top), artTop: Math.round(a.top), artH: Math.round(a.height), gridTop: Math.round(g.top), name: nm.textContent, nameCut: nm.scrollWidth > nm.clientWidth + 1 || nm.scrollHeight > nm.clientHeight + 1 }; }).concat([[...document.querySelectorAll('.bha-itemgrid--equip .bha-itemcard__art')].slice(0, 8).map((a) => Math.round(a.getBoundingClientRect().top - a.closest('.bha-itemcard').getBoundingClientRect().top)).join(',')]));
    await shot('03-accessory-tab.png');
    await page.locator('.bha-itemgrid--equip .bha-itemcard').first().click(); await wait(900);
    await shot('04-gear-detail.png');
    await page.keyboard.press('Escape'); await wait(400);
    await page.locator('.bha-eqright [role="tab"][data-tab="pet"]').click(); await wait(900);
    proof.checks.petOverlap = await page.evaluate(() => [...document.querySelectorAll('.bha-itemgrid--equip .bha-itemcard')].filter((c) => c.querySelector('.bha-itemcard__badge')).map((c) => { const b = c.querySelector('.bha-itemcard__badge').getBoundingClientRect(); const a = c.querySelector('.bha-itemcard__art').getBoundingClientRect(); const n = c.querySelector('.bha-itemcard__name').getBoundingClientRect(); const r = c.getBoundingClientRect(); const g = c.closest('.bha-itemgrid').getBoundingClientRect(); const nm = c.querySelector('.bha-itemcard__name'); return { badge: c.querySelector('.bha-itemcard__badge').textContent, badgeTop: Math.round(b.top), badgeBottom: Math.round(b.bottom), cardTop: Math.round(r.top), artTop: Math.round(a.top), artH: Math.round(a.height), gridTop: Math.round(g.top), name: nm.textContent, nameCut: nm.scrollWidth > nm.clientWidth + 1 || nm.scrollHeight > nm.clientHeight + 1 }; }).concat([[...document.querySelectorAll('.bha-itemgrid--equip .bha-itemcard__art')].slice(0, 8).map((a) => Math.round(a.getBoundingClientRect().top - a.closest('.bha-itemcard').getBoundingClientRect().top)).join(',')]));
    proof.checks.petBoxes = await page.evaluate(() => [...document.querySelectorAll('.bha-itemgrid--equip .bha-itemcard')].map((c) => { const a = c.querySelector('.bha-itemcard__art').getBoundingClientRect(); const n = c.querySelector('.bha-itemcard__name').getBoundingClientRect(); return [Math.round(a.width), Math.round(a.height), Math.round(n.height), Math.round(c.getBoundingClientRect().height)]; }));
    await shot('05-pet-tab.png');
    await page.keyboard.press('Escape'); await wait(300);
    // 결과 창과 같은 공용 보상 바둑판 (골드·장비·먹이 섞음)
    await page.evaluate(async () => {
      const rg = await import('/src/ui/bha/rewardGrid.ts');
      const ri = await import('/src/ui/rewardItems.ts');
      const fx = (await import('/src/data/factions/index.ts')).getFaction('shinigami');
      const items = ri.rewardItemsOf(fx, null, [{ kind: 'gold', n: 71 }, { kind: 'gear', gearKind: 'armor', grade: 'epic' }, { kind: 'gear', gearKind: 'accessory', grade: 'legendary', name: '슈퍼 부대장 완장' }, { kind: 'food', id: 'basic', n: 1 }, { kind: 'gear', gearKind: 'armor', grade: 'normal' }]);
      const box = document.createElement('div');
      box.id = 'c756-grid';
      box.className = 'bha-panel';
      box.style.cssText = 'position:fixed;left:200px;top:120px;width:420px;z-index:99999;padding:12px;background:var(--bha-bg-1)';
      box.append(rg.rewardGrid(items));
      document.body.append(box);
    }).catch((e) => proof.errors.push('grid: ' + e.message));
    await wait(1200);
    const gb = await page.locator('#c756-grid').boundingBox().catch(() => null);
    if (gb) { await page.screenshot({ path: path.join(OUT, '06-reward-grid.png'), clip: gb }); proof.shots.push('06-reward-grid.png'); }
    proof.checks.grid = await page.evaluate(() => [...document.querySelectorAll('#c756-grid .bha-rewards__cell')].map((c) => { const a = c.querySelector('.bha-rewards__art > *')?.getBoundingClientRect(); const r = c.getBoundingClientRect(); return a && [Math.round(a.x - r.x), Math.round(a.y - r.y), Math.round(a.width), Math.round(a.height)]; }));
  } catch (err) {
    proof.errors.push(String(err && err.stack || err));
  } finally {
    fs.writeFileSync(path.join(OUT, 'proof.json'), JSON.stringify(proof, null, 2));
    await browser.close();
    await srv.close?.();
    console.log(JSON.stringify(proof, null, 1));
    process.exit(0);
  }
})();
