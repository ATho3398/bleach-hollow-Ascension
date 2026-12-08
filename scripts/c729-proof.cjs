// C.729 proof (GDD 9-1·14-4 v6.459 장비 그림 — 슈퍼 부대장 완장·대장 하오리·기본 사신복) · 기반 C.723 proof
// C.723 proof (GDD 14-4 v6.453 그림 아이콘 — 방 오른쪽 위 골드·영옥 칩, 상점) · 기반 C.710 proof (GDD 4-4 v6.440 먹이 도트 — 방 식사 줄 특식·일반·보급 3장) · 기반 C.708 proof (GDD 4절 v6.438 먹이 이름 두 종족 공통 — 호로 방 식사 줄 특식) · 기반 C.650 (GDD 9-4 v6.377 펫 개편 · 5-2 펫 스킨): 1배 PC 844×390 + 폰 796×384.
// 01 펫 상세(PC) — 강화 4줄·고유 특성·공통 특성 3칸 · 02 같은 창(폰) · 03 공통 특성 칸 고르기 창 · 04 가방 스킨 탭 '펫' 분류 · 05 전투 중 펫 몸통박치기 순간(버프 빛남)
// 실행: node scripts/c650-proof.cjs [저장 폴더]
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('playwright');
const { startServer } = require('./c276-proof.cjs');

const OUT = path.resolve(process.argv[2] || path.join(__dirname, '..', 'docs/captures/c729'));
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
    for (const f of ['feast', 'tonic', 'flesh', 'elixir', 'purify', 'relic', 'basic', 'sushi', 'roast', 'hearty', 'fizz', 'mushroom', 'tutorial', 'snack', 'scrap']) s.shared.food[f] = 3;
    s.nest.hunger = 30;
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
    // 장비 그림을 실제 카드 그림 자리(.bha-itemart)로 그려 한 줄에 놓고 찍는다
    proof.checks.gear = await page.evaluate(async () => {
      const ev = await import('/src/ui/equipView.ts');
      const box = document.createElement('div');
      box.id = 'c726-strip';
      box.style.cssText = 'position:fixed;left:12px;top:12px;z-index:99999;display:flex;gap:10px;padding:10px;background:var(--bha-panel,#222)';
      const rows = [['accessory', 'legendary', 'lg-super-armband'], ['armor', 'legendary', 'lg-captain-haori'], ['armor', 'normal'], ['armor', 'rare'], ['armor', 'epic'], ['armor', 'legendary', 'lg-ouken'], ['accessory', 'epic'], ['accessory', 'epic', undefined, '부대장 완장']];
      for (const r of rows) box.append(ev.gearArt(r[0], r[1], r[2], r[3]));
      document.body.append(box);
      await new Promise((r) => setTimeout(r, 600));
      return [...box.querySelectorAll('svg')].map((x) => [x.dataset.iconImg ?? 'sprite', Math.round(x.getBoundingClientRect().width), x.querySelector('image')?.getAttribute('href') ?? null]);
    });
    const strip = await page.locator('#c726-strip').boundingBox();
    await page.screenshot({ path: path.join(OUT, '01-gear-art.png'), clip: strip });
    proof.shots.push('01-gear-art.png');
  } catch (err) {
    proof.errors.push(String(err).slice(0, 400));
  } finally {
    fs.writeFileSync(path.join(OUT, 'proof.json'), JSON.stringify(proof, null, 2));
    await browser.close();
    srv.stop();
    console.log(JSON.stringify(proof, null, 2));
  }
})();
