// 이펙트 배치 도구 '펫' 탭 무대 만들기 (C.485 → C.877 몸 형태별): 몸 형태(place.json bodyForms)마다 방 화면 1배 캡처(펫 숨김) +
// 캐릭터 발 가운데·발바닥 줄·키(머리~발바닥) + 펫마다 지금 게임 자리(형태 값 단위 = 펫 발바닥 가운데 − 캐릭터 발 가운데·발바닥 줄, data-pet-anchor).
// 실행: node scripts/pixelfx/tool/pet-capture.cjs → scripts/pixelfx/tool/pet-room-<형태>.png · pet-stage.json
// 무대 캐릭터 = STAGES (형태 → 종족·단계). 키가 바뀌면 place.json bodyForms.refTall 도 이 값으로 맞춘다(--write-ref).
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('playwright');
const { startServer } = require('../../c276-proof.cjs');
const HERE = __dirname;
const ROOT = path.join(HERE, '../../..');
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const STAGES = { hollow: { faction: 'hollow', tier: 0 }, humanoid: { faction: 'shinigami', tier: 3 } };
const pets = JSON.parse(fs.readFileSync(path.join(ROOT, 'src/data/pets/pets.json'), 'utf8')).pets.filter((p) => !p.hidden);

async function seed(page, url, faction, tier, petId) {
  await page.goto(`${url}?test=1`);
  await page.evaluate(() => localStorage.clear());
  await page.evaluate(async ([faction, tier, petId]) => {
    const g = await import('/src/game.ts'); const slots = await import('/src/saveSlots.ts'); const tut = await import('/src/engine/tutorial.ts');
    const tm = await import('/src/engine/testMode.ts'); const pet = await import('/src/engine/pet.ts');
    const store = tm.testStorage(localStorage); const now = Date.now(); const s = g.newSaveData(faction, now);
    s.name = '권영'; s.gender = 'male'; s.help.tutorialSeen = true; for (const id of tut.GUIDE_IDS) s.help.guides[id] = 'done';
    s.evolution.tierIndex = tier; s.shared.unlocks.pet = now; s.shared.unlocks.gear = now; s.shared.unlocks.battleItem = now;
    pet.grantPet(s.shared.pets, petId, now); s.shared.pets.active = petId; s.hogyoku.tabOpen = true; s.nest.hunger = 80; s.nest.condition = 90;
    slots.writeSlotSave(store, s, 1); slots.touchSlot(store, 1, now);
  }, [faction, tier, petId]);
  await page.goto(`${url}?test=1`); await wait(1200);
  const cont = page.getByRole('button', { name: '이어하기' });
  if (await cont.count()) await cont.click({ timeout: 5000 });
  await page.waitForFunction(() => { const b = document.querySelector('.bha-room .bha-pet--buddy'); return b && b.dataset.petAnchor && !b.classList.contains('is-placing'); }, null, { timeout: 15000 });
  await wait(600);
  for (let i = 0; i < 4 && (await page.locator('[data-dev-layer], .bha-tut').count()); i++) { await page.keyboard.press('Escape'); await wait(250); }
}
const readPet = (page) => page.evaluate(() => {
  const b = document.querySelector('.bha-room .bha-pet--buddy');
  const [form, dx, dy] = b.dataset.petAnchor.split(','); const [foot, feet, tall] = b.dataset.charAnchor.split(',').map(Number);
  return { form, dx: Number(dx), dy: Number(dy), foot, feet, tall, key: b.dataset.artKey };
});

(async () => {
  const server = await startServer(); const browser = await chromium.launch(); const out = {};
  try {
    const page = await browser.newPage({ viewport: { width: 844, height: 390 }, deviceScaleFactor: 1 });
    for (const [form, st] of Object.entries(STAGES)) {
      const autos = {};
      let anchor = null;
      for (const p of pets) {
        await seed(page, server.url, st.faction, st.tier, p.id);
        const r = await readPet(page);
        if (r.form !== form) throw new Error(`${form}: 무대 캐릭터 형태가 ${r.form}`);
        autos[r.key] = { dx: r.dx, dy: r.dy };
        const shots = process.argv.indexOf('--shots');
        if (shots > 0 && p.id === (process.env.SHOT_PET || 'pet-kon')) await page.screenshot({ path: path.join(process.argv[shots + 1], `room-${form}.png`) }); // 확인 캡처 (펫 보임)
        if (!anchor) {
          anchor = { foot: r.foot, feet: r.feet, tall: r.tall };
          await page.evaluate(() => { document.querySelector('.bha-room .bha-pet--buddy').style.visibility = 'hidden'; });
          await page.screenshot({ path: path.join(HERE, `pet-room-${form}.png`) });
        }
      }
      out[form] = { faction: st.faction, tier: st.tier, ...anchor, autos };
      console.log(form, JSON.stringify(out[form]));
    }
  } finally { await browser.close(); server.stop(); }
  fs.writeFileSync(path.join(HERE, 'pet-stage.json'), JSON.stringify(out, null, 2) + '\n');
  if (process.argv.includes('--write-ref')) {
    const file = path.join(ROOT, 'src/data/pets/place.json');
    const j = JSON.parse(fs.readFileSync(file, 'utf8'));
    for (const f of Object.keys(out)) j.bodyForms.refTall[f] = Math.round(out[f].tall * 10) / 10;
    fs.writeFileSync(file, JSON.stringify(j, null, 2) + '\n');
    console.log('refTall', j.bodyForms.refTall);
  }
})();
