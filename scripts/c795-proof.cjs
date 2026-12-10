// C.795 proof (GDD 9-3 v6.519): 가방 장비 탭 가운데 캐릭터 = 발 중심이 양옆 칸 사이 가운데 (칼·이펙트가 뻗은 부분은 기준에서 뺌, 넘치면 칸 아래로 깔림).
// 호로·사신 기본 외형 + 칼 긴/짧은 정지 그림 여러 개를 같은 자리에 바꿔 끼워 1배 캡처, 발 중심·이름 중심·칸 사이 중심(px)을 proof.json 에.
// 실행: node scripts/c795-proof.cjs [저장 폴더]
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('playwright');
const { startServer } = require('./c276-proof.cjs');

const OUT = path.resolve(process.argv[2] || path.join(__dirname, '..', 'docs/captures/c795'));
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const LOOKS = {
  shinigami: ['humanoid/still/shinigami-base', 'mugetsu/still/ichigo-mugetsu', 'ichigo/still/ichigo-bloody', 'humanoid/still/shinigami-student-f'],
  hollow: ['humanoid/still/arrancar-base', 'humanoid/still/brute-base', 'beast/still/beast-base', 'humanoid/still/gillian-base'],
};

async function seed(page, url, faction) {
  await page.goto(`${url}?test=1`);
  await page.evaluate(() => localStorage.clear());
  await page.evaluate(async (faction) => {
    const g = await import('/src/game.ts');
    const slots = await import('/src/saveSlots.ts');
    const tut = await import('/src/engine/tutorial.ts');
    const tm = await import('/src/engine/testMode.ts');
    const pet = await import('/src/engine/pet.ts');
    const store = tm.testStorage(localStorage);
    const now = Date.now();
    const s = g.newSaveData(faction, now);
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
    s.shared.items['heal-patch'] = 3; s.shared.items['ev-reset-1'] = 2; s.shared.items['mat-dye'] = 4; s.shared.items['mat-polish'] = 3; s.shared.refineStones = 5; s.training.tickets = 3; s.shared.tradeCoins = 3000;
    const o = s.shared.pets.owned['pet-butterfly']; if (o) { o.up.atk = 6; o.laps = 12; } s.shared.items['battle-potion'] = 2; s.shared.battleItem = 'heal-patch';
    s.nest.hunger = 80; s.nest.condition = 90;
    g.checkUnlocks?.(s, now);
    slots.writeSlotSave(store, s, 1);
    slots.touchSlot(store, 1, now);
  }, faction);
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
  const proof = { shots: [], errors: [], checks: [] };
  try {
    for (const faction of ['shinigami', 'hollow']) {
      const page = await browser.newPage({ viewport: { width: 844, height: 390 }, deviceScaleFactor: 1 });
      page.on('pageerror', (e) => proof.errors.push(`${faction}: ${e.message}`));
      await seed(page, srv.url, faction);
      await page.getByRole('button', { name: '가방' }).first().click({ timeout: 4000 });
      await wait(600);
      await page.locator('.bha-chest-page [role="tab"][data-tab="gear"]').first().click().catch(() => {});
      await wait(1200);
      for (const look of LOOKS[faction]) {
        const r = await page.evaluate(async (look) => {
          const m = await import('/src/ui/bha/itemUi.ts');
          const i = document.querySelector('.bha-eqfigure__img');
          if (!i) return null;
          i.src = `/art/rig/${look}.png`;
          await new Promise((ok) => { if (i.complete && i.naturalWidth) ok(); else i.onload = ok; });
          m.pixelFit(i.parentElement);
          await new Promise((ok) => setTimeout(ok, 150));
          const b = i.getBoundingClientRect();
          const fx = m.footCenterX(i);
          const w = document.querySelector('.bha-eqfigure__who').getBoundingClientRect();
          const [L, R] = [...document.querySelectorAll('.bha-eqcol')].map((c) => c.getBoundingClientRect());
          return { look, foot: Math.round(b.left + fx * b.width / i.naturalWidth), name: Math.round(w.left + w.width / 2), gap: Math.round((L.right + R.left) / 2) };
        }, look);
        proof.checks.push({ faction, ...r });
        const f = `${faction}-${look.split('/').pop()}.png`;
        const clip = await page.locator('.bha-eqdoll').boundingBox();
        await page.screenshot({ path: path.join(OUT, f), clip });
        proof.shots.push(f);
      }
      await page.close();
    }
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
