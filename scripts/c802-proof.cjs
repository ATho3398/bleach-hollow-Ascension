// C.802 proof (GDD 9-4 v6.526) — 걷기 화면 펫 = 캐릭터가 보는 쪽(왼쪽)을 봄 ·: 모험 걷는 동안 걷기 그림이 있는 펫(요루이치·쿠카푸로) = 걷기 그림, 멈추면(일시정지) 기본 그림 — 바꿀 때 몸 가운데·발바닥이 같은 자리(튀지 않음).
// 호로·사신 × 요루이치·쿠카푸로 × 걷는 중/멈춤, 844×390 1배 — 걷기 화면 캐릭터 부근만 잘라. 실행: node scripts/c802-proof.cjs [저장 폴더]
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('playwright');
const { startServer } = require('./c276-proof.cjs');

const OUT = path.resolve(process.argv[2] || path.join(__dirname, '..', 'docs/captures/c802'));
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

async function seed(page, url, faction, petId) {
  await page.goto(`${url}?test=1`);
  await page.evaluate(() => localStorage.clear());
  await page.evaluate(async ([faction, petId]) => {
    const g = await import('/src/game.ts');
    const slots = await import('/src/saveSlots.ts');
    const tut = await import('/src/engine/tutorial.ts');
    const tm = await import('/src/engine/testMode.ts');
    const pet = await import('/src/engine/pet.ts');
    const E = await import('/src/engine/expedition/index.ts');
    const store = tm.testStorage(localStorage);
    const now = Date.now();
    const s = g.newSaveData(faction, now);
    s.name = '테스트'; s.gender = 'male'; s.help.tutorialSeen = true;
    for (const id of tut.GUIDE_IDS) s.help.guides[id] = 'done';
    s.shared.unlocks.pet = now;
    pet.grantPet(s.shared.pets, petId, now);
    s.shared.pets.active = petId;
    const exp = E.createExpedition({ factionId: faction, seed: 11, runId: 1, hunger: 80, condition: 90, deck: [], build: s.build, evolution: s.evolution, pet: { id: petId, level: 1 } });
    s.activeExpedition = E.serializeExpedition(exp, 1);
    s.lastScreen = 'expedition';
    slots.writeSlotSave(store, s, 1);
    slots.touchSlot(store, 1, now);
  }, [faction, petId]);
  await page.goto(`${url}?test=1`);
  await wait(1500);
  const cont = page.getByRole('button', { name: '이어하기' });
  if (await cont.count()) await cont.click({ timeout: 5000 });
  await wait(2000);
  for (let i = 0; i < 4 && (await page.locator('[data-dev-layer], .bha-tut').count()); i++) { await page.keyboard.press('Escape'); await wait(250); }
}

/** 펫 보이는 몸(cardFit 상자)의 화면 가운데 x·발바닥 y */
const petBody = (page) => page.evaluate(async () => {
  const m = await import('/src/ui/bha/pet.ts');
  const box = document.querySelector('.bha-walker .bha-pet');
  const img = box?.querySelector('img');
  if (!img) return null;
  const r = img.getBoundingClientRect();
  const b = m.petCardBox(img.getAttribute('src'));
  const k = r.width / img.naturalWidth;
  const flip = getComputedStyle(img).transform !== 'none';
  const cx = b ? (flip ? img.naturalWidth - (b.x + b.w / 2) : b.x + b.w / 2) : img.naturalWidth / 2;
  return { flip, src: img.getAttribute('src').split('/').pop(), walking: box.classList.contains('is-walk-art'), cx: Math.round(r.left + cx * k), bottom: Math.round(r.top + (b ? b.y + b.h : img.naturalHeight) * k) };
});

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const srv = await startServer();
  const browser = await chromium.launch();
  const proof = { shots: [], errors: [], checks: [] };
  try {
    for (const faction of ['hollow', 'shinigami']) for (const petId of ['pet-yoruichi', 'pet-kukkapuro']) {
      const page = await browser.newPage({ viewport: { width: 844, height: 390 }, deviceScaleFactor: 1 });
      page.on('pageerror', (e) => proof.errors.push(`${faction} ${petId}: ${e.message}`));
      await seed(page, srv.url, faction, petId);
      // 걷는 중 (펫 자리 이동 연출이 끝나게 잠깐 기다림)
      let walk = null;
      for (let t = 0; t < 20 && !(walk && walk.walking); t++) { await wait(200); walk = await petBody(page); }
      const clip = async () => { const w = await page.locator('.bha-walker').boundingBox(); return w ? { x: Math.max(0, w.x - 60), y: Math.max(0, w.y - 30), width: Math.min(300, 844 - Math.max(0, w.x - 60)), height: Math.min(w.height + 60, 390 - Math.max(0, w.y - 30)) } : undefined; };
      const tag = `${faction}-${petId.replace('pet-', '')}`;
      await page.screenshot({ path: path.join(OUT, `${tag}-1-walk.png`), clip: await clip() }); proof.shots.push(`${tag}-1-walk.png`);
      // 멈춤 = 일시정지
      await page.locator('[data-act="pause"], .bha-exp [aria-label*="일시정지"], button:has-text("일시정지")').first().click({ timeout: 2000 }).catch(async () => { await page.keyboard.press('Space'); });
      let idle = null;
      for (let t = 0; t < 20 && !(idle && !idle.walking); t++) { await wait(200); idle = await petBody(page); }
      const shotClip = await clip();
      await page.screenshot({ path: path.join(OUT, `${tag}-2-stop.png`), clip: shotClip }); proof.shots.push(`${tag}-2-stop.png`);
      proof.checks.push({ tag, walk, idle, dx: walk && idle ? walk.cx - idle.cx : null, dy: walk && idle ? walk.bottom - idle.bottom : null });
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
