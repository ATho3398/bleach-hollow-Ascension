// C.754 proof: 펫 피해 숫자 = 내 피해 숫자와 같은 도트 스킨·약 69% 크기·적 옆구리 자리(머리·내 숫자와 안 겹침). PC 844×390 1배.
// 01 = 내 피해 숫자와 펫 숫자가 같이 떠 있는 순간(첫 펫) · 02 = 미역대사(pet-wakame) '따라 쓰기' 피해
// 실행: C754_DEV=http://localhost:5173/ node scripts/c754-proof.cjs [저장 폴더]
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('playwright');

const DEV = process.env.C754_DEV || 'http://localhost:5173/';
const OUT = path.resolve(process.argv[2] || path.join(__dirname, '..', 'docs/captures/c754'));
const PC = { viewport: { width: 844, height: 390 }, deviceScaleFactor: 1 };
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

async function makeStore(browser, petId) {
  const page = await browser.newPage(PC);
  await page.goto(`${DEV}?test=1`);
  await page.evaluate(() => localStorage.clear());
  const dump = await page.evaluate(async (petId) => {
    const tm = await import('/src/engine/testMode.ts');
    const slots = await import('/src/saveSlots.ts');
    const E = await import('/src/engine/expedition/index.ts');
    const G = await import('/src/game.ts');
    const P = await import('/src/engine/pet.ts');
    const store = tm.testStorage(localStorage);
    const now = Date.now();
    const s = tm.newTestSave('hollow', now);
    s.name = '시험'; s.gender = 'male'; s.help.tutorialSeen = true;
    tm.setForm(s, 't4:blood:physical', now);
    tm.testClearChapters(s, 1);
    s.rebirth.count = 1;
    tm.fillAllPets(s, now);
    s.shared.pets.active = petId ?? Object.keys(s.shared.pets.owned)[0];
    const exp = E.createExpedition({ factionId: 'hollow', seed: 4242, runId: G.nextRunId(s), hunger: s.nest.hunger, condition: s.nest.condition, deck: [], build: s.build, evolution: s.evolution, stage: { id: '1-2', diff: 'normal' }, branch: { auto: true }, pet: P.carriedPet(s.shared.pets) });
    let snap = null;
    for (let g = 0; g < 400; g++) {
      E.drainEvents(exp);
      const before = JSON.parse(JSON.stringify(E.serializeExpedition(exp, 1, now)));
      if (exp.phase !== 'moving') break;
      E.advance(exp);
      if (exp.phase === 'battle') { snap = before; break; }
    }
    s.activeExpedition = snap ?? E.serializeExpedition(exp, 1, now);
    slots.writeSlotSave(store, s, 1);
    s.lastScreen = 'expedition';
    slots.writeSlotSave(store, s, 1);
    slots.touchSlot(store, 1, now);
    return { d: Object.fromEntries(Object.keys(localStorage).map((k) => [k, localStorage.getItem(k)])), info: { pet: exp.pet?.id ?? null } };
  }, petId);
  await page.close();
  return dump;
}

async function open(browser, petId, proof, key) {
  const { d, info } = await makeStore(browser, petId);
  proof.facts[key] = { engine: info };
  const page = await browser.newPage(PC);
  page.on('pageerror', (e) => proof.errors.push(`${key}: ${e.message}`));
  await page.goto(`${DEV}?test=1`);
  await page.evaluate((d) => { localStorage.clear(); for (const [k, v] of Object.entries(d)) localStorage.setItem(k, v); }, d);
  await page.goto(`${DEV}?test=1`);
  await wait(1500);
  const cont = page.getByRole('button', { name: '이어하기' });
  if (await cont.count()) await cont.click({ timeout: 5000 }).catch(() => {});
  return page;
}
/** 떠 있는 도트 숫자: 펫/내 것, 캔버스 그림 상자 + 적 머리 상자와 겹침 */
const measure = (page) => page.evaluate(() => {
  const r = (e) => { const b = e.getBoundingClientRect(); return { x: Math.round(b.left), y: Math.round(b.top), w: Math.round(b.width), h: Math.round(b.height) }; };
  const head = document.querySelector('.bha-battle .bha-foe, [class*="bha-foe"]');
  return [...document.querySelectorAll('.bha-float.is-pix')].filter((f) => !f.hidden).map((f) => ({ pet: 'pet' in f.dataset, box: r(f) }));
});

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const browser = await chromium.launch();
  const proof = { errors: [], facts: {} };
  const until = async (page, fn, ms = 20000, step = 20) => { for (let t = 0; t < ms / step; t++) { const v = await page.evaluate(fn).catch(() => null); if (v) return v; await wait(step); } return null; };
  try {
    const page = await open(browser, null, proof, 'both');
    await until(page, () => !!document.querySelector('.bha-battle'), 30000);
    // 펫 숫자와 내 숫자가 같이 떠 있는 순간
    const got = await until(page, () => { const fs = [...document.querySelectorAll('.bha-float.is-pix')].filter((f) => !f.hidden && !('pixDone' in f.dataset)); return fs.some((f) => 'pet' in f.dataset) && fs.some((f) => !('pet' in f.dataset)) ? 1 : null; }, 60000, 15);
    await wait(90);
    proof.facts.both.found = !!got;
    proof.facts.both.floats = await measure(page);
    await page.screenshot({ path: path.join(OUT, '01-pet-and-mine.png') });
    await page.close();
  } catch (e) { proof.errors.push('both ' + String(e).slice(0, 300)); }
  try {
    const page = await open(browser, 'pet-wakame', proof, 'echo');
    await until(page, () => !!document.querySelector('.bha-battle'), 30000);
    const got = await until(page, () => document.querySelector('.is-echo') && [...document.querySelectorAll('.bha-float.is-pix')].some((f) => !f.hidden && 'pet' in f.dataset) ? 1 : null, 90000, 15);
    await wait(90);
    proof.facts.echo.found = !!got;
    proof.facts.echo.floats = await measure(page);
    await page.screenshot({ path: path.join(OUT, '02-wakame-echo.png') });
    await page.close();
  } catch (e) { proof.errors.push('echo ' + String(e).slice(0, 300)); }
  fs.writeFileSync(path.join(OUT, 'proof.json'), JSON.stringify(proof, null, 2));
  console.log(JSON.stringify(proof, null, 2));
  await browser.close();
})();
