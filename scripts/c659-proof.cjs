// C.659 proof (GDD 9-4 v6.386 펫 고유 특성 정정): 1배 PC 844×390 + 폰 796×384.
// 01~04 펫 상세 — 요루이치·까마귀·미역대사·지옥나비 (PC) · 05 미역대사 폰 · 06 전투 미역대사 따라 쓰기 순간 · 07 전투 까마귀 방어막이 막는 순간
// 실행: node scripts/c659-proof.cjs [저장 폴더]
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('playwright');
const { startServer } = require('./c276-proof.cjs');

const OUT = path.resolve(process.argv[2] || path.join(__dirname, '..', 'docs/captures/c659'));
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
    for (const id of ['pet-gold', 'pet-butterfly', 'pet-soul', 'pet-solita', 'pet-kukkapuro', 'pet-yoruichi', 'pet-chappy', 'pet-kon', 'pet-wakame']) pet.grantPet(ps, id, now);
    ps.owned['pet-wakame'].laps = 35;
    ps.owned['pet-wakame'].up = { atk: 2, spd: 1, uval: 4, uspd: 2 };
    ps.owned['pet-yoruichi'].up = { atk: 0, spd: 0, uval: 0, uspd: 3 };
    const a = pet.addPetTrait(ps, 'revive'); const b = pet.addPetTrait(ps, 'heal'); const c = pet.addPetTrait(ps, 'elem:fire');
    ps.traits.find((t) => t.uid === b).plus = 5; ps.traits.find((t) => t.uid === c).plus = 2;
    ps.owned['pet-wakame'].slots = [a, b, null];
    pet.addPetTrait(ps, 'stat:atk');
    ps.active = window.__petActive || 'pet-wakame';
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
    await page.getByRole('button', { name: '가방' }).first().click({ timeout: 4000 });
    await wait(800);
    await page.getByRole('tab', { name: /^장비/ }).or(page.getByRole('button', { name: /^장비/ })).first().click({ timeout: 4000 });
    await wait(400);
    await page.locator('[role="tab"], button').filter({ hasText: /^펫/ }).first().click({ timeout: 4000 }).catch((e) => proof.errors.push('pet tab: ' + e));
    await wait(500);
    const names = { 'pet-yoruichi': '요루이치', 'pet-gold': '까마귀', 'pet-wakame': '미역대사', 'pet-butterfly': '지옥나비' };
    let i = 1;
    for (const [id, name] of Object.entries(names)) {
      await page.locator('.bha-itemcard').filter({ hasText: name }).first().click({ timeout: 4000 }).catch((e) => proof.errors.push(name + ': ' + e));
      await wait(600);
      proof.checks[id] = await page.locator(`[data-item-dialog="pet-${id}"]`).innerText().catch((e) => 'none: ' + e);
      await shot(page, `0${i++}-detail-${id === 'pet-gold' ? 'crow' : id.slice(4)}`);
      await page.keyboard.press('Escape'); await wait(400);
    }
    await page.close();

    page = await fresh(PHONE);
    await seed(page, srv.url);
    await page.getByRole('button', { name: '가방' }).first().click({ timeout: 4000 });
    await wait(800);
    await page.getByRole('tab', { name: /^장비/ }).or(page.getByRole('button', { name: /^장비/ })).first().click({ timeout: 4000 });
    await wait(400);
    await page.locator('[role="tab"], button').filter({ hasText: /^펫/ }).first().click({ timeout: 4000 }).catch(() => {});
    await wait(500);
    await page.locator('.bha-itemcard').filter({ hasText: '미역대사' }).first().click({ timeout: 4000 }).catch((e) => proof.errors.push('phone: ' + e));
    await wait(600);
    await shot(page, '05-detail-wakame-phone');
    await page.close();

    const battle = async (petId) => {
      const pg = await fresh();
      await pg.addInitScript((id) => { window.__petActive = id; }, petId);
      await seed(pg, srv.url);
      await pg.getByRole('button', { name: /더보기/ }).first().click({ timeout: 3000 });
      await wait(400);
      await pg.getByRole('button', { name: '테스트', exact: true }).first().click({ timeout: 3000 });
      await wait(700);
      await pg.locator('.bha-test-page .bha-viewtitle, .bha-test-page [aria-haspopup]').first().click({ timeout: 2000 }).catch(() => {});
      await wait(300);
      await pg.getByRole('option', { name: '바로 전투' }).or(pg.getByRole('menuitemradio', { name: '바로 전투' })).or(pg.getByRole('button', { name: '바로 전투' })).first().click({ timeout: 3000 });
      await wait(600);
      await pg.getByRole('button', { name: '전투 들어가기' }).first().click({ timeout: 3000 });
      await wait(800);
      const ok = pg.getByRole('button', { name: '확인', exact: true }).filter({ visible: true });
      if (await ok.count()) await ok.last().click({ timeout: 3000 });
      await pg.waitForFunction(() => !!window.__bhaCombat && window.__bhaCombat.tick > 5, null, { timeout: 15000 });
      await pg.evaluate(() => {
        const s = window.__bhaCombat;
        s.enemy.maxHp *= 50; s.enemy.hp = s.enemy.maxHp; s.player.maxHp *= 3; s.player.hp = s.player.maxHp;
        s.spawnTimer = 1e9; s.enemy.attackTimer = 1e9; s.enemy.actionTimer = 1e9; s.params.timeLimitSeconds = 1e6; s.player.attackTimer = 1e9; s.petTimer = 1e9;
      });
      return pg;
    };
    // 06 미역대사 따라 쓰기: 횟수 2 쌓인 뒤(실제 타이머만 앞당김) 블록 사용 — 별도 이펙트 + 추가 피해
    page = await battle('pet-wakame');
    proof.checks.echo = await page.evaluate(() => { const s = window.__bhaCombat; return { petBuff: s.params.petBuff }; });
    await page.evaluate(() => { const s = window.__bhaCombat; s.petBuff ??= { timer: 1, left: 0, statOn: false, procs: 0 }; s.petBuff.timer = 1; });
    await wait(400);
    await page.evaluate(() => { const s = window.__bhaCombat; s.petBuff.timer = 1; });
    await wait(400);
    proof.checks.echoStacks = await page.evaluate(() => window.__bhaCombat.petBuff?.stacks ?? null);
    const cell = page.locator('.bha-tray [data-uid], .bha-cell[data-uid], [data-uid]').first();
    await cell.click({ timeout: 3000 }).catch((e) => proof.errors.push('use: ' + e));
    await page.waitForSelector('.bha-pet--battle.is-echo', { timeout: 4000 }).catch((e) => proof.errors.push('echo: ' + e));
    await wait(200);
    proof.checks.echoAfter = await page.evaluate(() => window.__bhaCombat.petBuff?.stacks ?? null);
    await shot(page, '06-battle-wakame-echo');
    await page.close();
    // 07 까마귀 방어막: 방어막이 쌓인 뒤 적 일반 공격 1번 → 무효('방어막!')
    page = await battle('pet-gold');
    await page.evaluate(() => { const s = window.__bhaCombat; s.petBuff ??= { timer: 1, left: 0, statOn: false, procs: 0 }; s.petBuff.timer = 1; });
    await wait(400);
    const hp0 = await page.evaluate(() => { const s = window.__bhaCombat; s.enemy.attackTimer = 2; return s.player.hp; });
    await page.waitForFunction(() => (window.__bhaCombat.petBuff?.stacks ?? 1) === 0, null, { timeout: 5000 }).catch((e) => proof.errors.push('ward: ' + e));
    await wait(150);
    proof.checks.ward = await page.evaluate((h) => ({ hpSame: window.__bhaCombat.player.hp === h }), hp0);
    await shot(page, '07-battle-crow-ward');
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
