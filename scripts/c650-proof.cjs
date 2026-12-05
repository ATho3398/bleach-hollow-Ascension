// C.650 proof (GDD 9-4 v6.377 펫 개편 · 5-2 펫 스킨): 1배 PC 844×390 + 폰 796×384.
// 01 펫 상세(PC) — 강화 4줄·고유 특성·공통 특성 3칸 · 02 같은 창(폰) · 03 공통 특성 칸 고르기 창 · 04 가방 스킨 탭 '펫' 분류 · 05 전투 중 펫 몸통박치기 순간(버프 빛남)
// 실행: node scripts/c650-proof.cjs [저장 폴더]
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('playwright');
const { startServer } = require('./c276-proof.cjs');

const OUT = path.resolve(process.argv[2] || path.join(__dirname, '..', 'docs/captures/c650'));
const PC = { viewport: { width: 844, height: 390 }, deviceScaleFactor: 1 };
const PHONE = { viewport: { width: 796, height: 384 }, deviceScaleFactor: 1, hasTouch: true, isMobile: true };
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
    const s = g.newSaveData('hollow', now);
    s.name = '호영'; s.gender = 'male'; s.help.tutorialSeen = true;
    for (const id of tut.GUIDE_IDS) s.help.guides[id] = 'done';
    s.evolution.tierIndex = 1; s.evolution.formHistory = ['t2:base']; s.evolution.formId = 't2:base';
    s.shared.unlocks.pet = now; s.shared.unlocks.gear = now; s.shared.unlocks.battleItem = now;
    const ps = s.shared.pets;
    for (const id of ['pet-gold', 'pet-seek', 'pet-kukkapuro', 'pet-yoruichi', 'pet-kon', 'pet-chappy', 'pet-wakame']) pet.grantPet(ps, id, now);
    ps.owned['pet-kukkapuro'].laps = 35;
    ps.owned['pet-kukkapuro'].up = { atk: 6, spd: 3, uval: 4, uspd: 2 };
    const a = pet.addPetTrait(ps, 'revive'); const b = pet.addPetTrait(ps, 'heal'); const c = pet.addPetTrait(ps, 'elem:fire');
    ps.traits.find((t) => t.uid === b).plus = 5; ps.traits.find((t) => t.uid === c).plus = 2;
    ps.owned['pet-kukkapuro'].slots = [a, b, null];
    pet.addPetTrait(ps, 'stat:atk');
    ps.active = 'pet-kukkapuro';
    s.shared.tradeCoins = 5000;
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

async function openPetDetail(page) {
  await page.getByRole('button', { name: '가방' }).first().click({ timeout: 4000 });
  await wait(800);
  await page.getByRole('tab', { name: /^장비/ }).or(page.getByRole('button', { name: /^장비/ })).first().click({ timeout: 4000 });
  await wait(500);
  await page.getByRole('tab', { name: /^펫/ }).or(page.getByRole('button', { name: /^펫/ })).first().click({ timeout: 4000 });
  await wait(500);
  if (!(await page.locator('[data-item-dialog="pet-pet-kukkapuro"]').count())) await page.locator('.bha-itemcard').filter({ hasText: '쿠카푸로' }).first().click({ timeout: 4000 });
  await wait(700);
}

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const srv = await startServer();
  const browser = await chromium.launch();
  const proof = { shots: [], errors: [], checks: {} };
  const shot = async (page, name) => { await page.screenshot({ path: path.join(OUT, `${name}.png`) }); proof.shots.push(`${name}.png`); };
  const fresh = async (opt = PC) => { const p = await browser.newPage(opt); p.on('pageerror', (e) => proof.errors.push(e.message)); return p; };
  try {
    let page = await fresh();
    await seed(page, srv.url);
    await openPetDetail(page);
    proof.checks.detail = await page.locator('[data-item-dialog="pet-pet-kukkapuro"]').innerText().catch((e) => 'none: ' + e);
    await shot(page, '01-pet-detail-pc');
    // 강화 한 번 (공격력) — 실제 버튼
    await page.locator('[data-pet-up="atk"]').first().click({ timeout: 3000 }).catch((e) => proof.errors.push('up: ' + e));
    await wait(600);
    proof.checks.afterUp = await page.locator('[data-pet-ups] .bha-hgrow').first().innerText().catch((e) => 'none: ' + e); // 공격력 +6 → +7
    // 공통 특성 3번째 칸 → 고르기 창
    await page.locator('[data-pet-trait-slot="2"]').first().click({ timeout: 3000 }).catch((e) => proof.errors.push('slot: ' + e));
    await wait(600);
    await shot(page, '03-pet-trait-pick');
    await page.keyboard.press('Escape'); await wait(300);
    await page.keyboard.press('Escape'); await wait(400);
    // 04 가방 스킨 탭 펫 분류
    await page.getByRole('tab', { name: /^스킨/ }).or(page.getByRole('button', { name: /^스킨/ })).first().click({ timeout: 4000 }).catch((e) => proof.errors.push('skin tab: ' + e));
    await wait(500);
    await page.locator('[role="tab"], button').filter({ hasText: /^펫/ }).last().click({ timeout: 4000 }).catch((e) => proof.errors.push('pet sub: ' + e));
    await wait(500);
    await page.locator('.bha-itemcard').filter({ hasText: '요루이치' }).first().click({ timeout: 3000 }).catch((e) => proof.errors.push('skin pick: ' + e));
    await wait(600);
    proof.checks.skinCards = await page.locator('[data-pet-skins] .bha-itemcard').evaluateAll((els) => els.map((e) => e.textContent.replace(/\s+/g, ' ').trim()));
    await shot(page, '04-skin-tab-pet');
    await page.close();

    // 02 폰
    page = await fresh(PHONE);
    await seed(page, srv.url);
    await openPetDetail(page);
    await shot(page, '02-pet-detail-phone');
    await page.close();

    // 05 전투 몸통박치기
    page = await fresh();
    await seed(page, srv.url);
    await page.getByRole('button', { name: /더보기/ }).first().click({ timeout: 3000 });
    await wait(400);
    await page.getByRole('button', { name: '테스트', exact: true }).first().click({ timeout: 3000 });
    await wait(700);
    await page.locator('.bha-test-page .bha-viewtitle, .bha-test-page [aria-haspopup]').first().click({ timeout: 2000 }).catch(() => {});
    await wait(300);
    await page.getByRole('option', { name: '바로 전투' }).or(page.getByRole('menuitemradio', { name: '바로 전투' })).or(page.getByRole('button', { name: '바로 전투' })).first().click({ timeout: 3000 });
    await wait(600);
    await page.getByRole('button', { name: '전투 들어가기' }).first().click({ timeout: 3000 });
    await wait(800);
    const ok = page.getByRole('button', { name: '확인', exact: true }).filter({ visible: true });
    if (await ok.count()) await ok.last().click({ timeout: 3000 });
    await page.waitForFunction(() => !!window.__bhaCombat && window.__bhaCombat.tick > 5, null, { timeout: 15000 });
    proof.checks.battle = await page.evaluate(() => {
      const s = window.__bhaCombat;
      s.enemy.maxHp *= 50; s.enemy.hp = s.enemy.maxHp; s.player.maxHp *= 3; s.player.hp = s.player.maxHp;
      s.spawnTimer = 1e9; s.enemy.attackTimer = 1e9; s.enemy.actionTimer = 1e9; s.params.timeLimitSeconds = 1e6; s.player.attackTimer = 1e9;
      s.petTimer = 3; // 곧 펫 공격 (실제 규칙의 타이머만 앞당김)
      if (s.petBuff) s.petBuff.timer = 1; // 버프도 곧
      return { petAttack: s.params.petAttack, petBuff: s.params.petBuff, petTraits: s.params.petTraits };
    });
    await page.waitForSelector('.bha-pet--battle.is-pounce', { timeout: 5000 }).catch((e) => proof.errors.push('pounce: ' + e));
    await wait(130);
    proof.checks.petClass = await page.locator('.bha-pet--battle').first().getAttribute('class');
    await shot(page, '05-battle-pet-slam');
    await page.close();
  } catch (err) {
    proof.errors.push(String(err).slice(0, 400));
  } finally {
    fs.writeFileSync(path.join(OUT, 'proof.json'), JSON.stringify(proof, null, 2));
    await browser.close();
    await srv.close?.();
    console.log(JSON.stringify(proof, null, 2));
    process.exit(0);
  }
})();
