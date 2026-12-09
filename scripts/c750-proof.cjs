// C.750 proof: 걷기 '손에 든 타일' 없음 · 조우 순간 지도 유지·'조우!' 없음 · 펫 피해 = 작은 도트 숫자. PC 844×390 1배.
// 실행: C750_DEV=http://localhost:5173/ node scripts/c750-proof.cjs [저장 폴더]
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('playwright');

const DEV = process.env.C750_DEV || 'http://localhost:5173/';
const OUT = path.resolve(process.argv[2] || path.join(__dirname, '..', 'docs/captures/c750'));
const PC = { viewport: { width: 844, height: 390 }, deviceScaleFactor: 1 };
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

async function makeStore(browser) {
  const page = await browser.newPage(PC);
  await page.goto(`${DEV}?test=1`);
  await page.evaluate(() => localStorage.clear());
  const dump = await page.evaluate(async () => {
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
    s.shared.pets.active = Object.keys(s.shared.pets.owned)[0];
    const exp = E.createExpedition({ factionId: 'hollow', seed: 4242, runId: G.nextRunId(s), hunger: s.nest.hunger, condition: s.nest.condition, deck: [], build: s.build, evolution: s.evolution, stage: { id: '1-2', diff: 'normal' }, branch: { auto: true }, pet: P.carriedPet(s.shared.pets) });
    exp.hand.push('rest-a');
    // 전투 바로 앞 칸까지 걷는다: 한 걸음 앞이 전투면 그 직전 상태로 되돌려 저장(자동 끔 — 다음 걸음이 조우)
    let snap = null;
    for (let g = 0; g < 400; g++) {
      E.drainEvents(exp);
      const before = JSON.parse(JSON.stringify(E.serializeExpedition(exp, 1, now)));
      if (exp.phase !== 'moving') break;
      E.advance(exp);
      if (exp.phase === 'battle') { snap = before; break; }
    }
    s.activeExpedition = snap ?? E.serializeExpedition(exp, 1, now);
    s.activeExpedition.exp.branch.auto = false;
    s.lastScreen = 'expedition';
    slots.writeSlotSave(store, s, 1);
    slots.touchSlot(store, 1, now);
    return { d: Object.fromEntries(Object.keys(localStorage).map((k) => [k, localStorage.getItem(k)])), info: { hand: exp.hand.length, pet: exp.pet?.id ?? null } };
  });
  await page.close();
  return dump;
}

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const browser = await chromium.launch();
  const proof = { errors: [], facts: {} };
  const until = async (page, fn, ms = 20000, step = 50) => { for (let t = 0; t < ms / step; t++) { const v = await page.evaluate(fn).catch(() => null); if (v) return v; await wait(step); } return null; };
  try {
    const { d, info } = await makeStore(browser);
    proof.facts.engine = info;
    const page = await browser.newPage(PC);
    page.on('pageerror', (e) => proof.errors.push(e.message));
    await page.goto(`${DEV}?test=1`);
    await page.evaluate((d) => { localStorage.clear(); for (const [k, v] of Object.entries(d)) localStorage.setItem(k, v); }, d);
    await page.goto(`${DEV}?test=1`);
    await wait(1500);
    const cont = page.getByRole('button', { name: '이어하기' });
    if (await cont.count()) await cont.click({ timeout: 5000 }).catch(() => {});
    await wait(1200);
    proof.facts.walk = await page.evaluate(() => ({ onWalk: !!document.querySelector('.bha-exp'), handText: /손에 든 타일/.test(document.body.innerText), hasHandEl: !!document.querySelector('.bha-exp__hand-count'), mapShown: !!document.querySelector('.bha-mazehud') && !document.querySelector('.bha-mazehud').hidden }));
    await page.screenshot({ path: path.join(OUT, '01-walk.png') });
    // 조우 순간: 적이 앞에서 다가오는 동안 (전투 화면 전) — 걷기 화면에 적 그림(.bha-ahead--foe/elite/boss)이 붙는 때
    const met = await until(page, () => document.querySelector('.bha-exp .bha-ahead:not(.bha-ahead--rest) .bha-ahead__fig') ? 1 : null, 30000, 30);
    await wait(500);
    proof.facts.encounter = await page.evaluate(() => ({ mapShown: !!document.querySelector('.bha-mazehud') && !document.querySelector('.bha-mazehud').hidden, shout: /조우!/.test(document.body.innerText), bubble: document.querySelector('.bha-exp__msg') && !document.querySelector('.bha-exp__msg').hidden ? document.querySelector('.bha-exp__msg').textContent : '' }));
    proof.facts.encounter.found = !!met;
    await page.screenshot({ path: path.join(OUT, '02-encounter.png') });
    await until(page, () => !!document.querySelector('.bha-battle-ov--encounter'), 20000, 30);
    await wait(300);
    proof.facts.battleTitle = await page.evaluate(() => document.querySelector('.bha-battle-ov--encounter .bha-battle-ov__title')?.textContent ?? null);
    await page.screenshot({ path: path.join(OUT, '03-battle-encounter.png') });
    // 펫 피해 숫자: 펫이 들이받는 순간 (is-pounce)
    const got = await until(page, () => document.querySelector('.is-pounce') ? 1 : null, 30000, 20);
    await wait(150);
    proof.facts.pet = { pounce: !!got, floats: await page.evaluate(() => [...document.querySelectorAll('.bha-float')].filter((f) => !f.hidden).map((f) => ({ pix: f.classList.contains('is-pix'), text: f.textContent, w: Math.round(f.getBoundingClientRect().width) }))) };
    await page.screenshot({ path: path.join(OUT, '04-pet-damage.png') });
    await page.close();
  } catch (e) { proof.errors.push(String(e).slice(0, 300)); }
  fs.writeFileSync(path.join(OUT, 'proof.json'), JSON.stringify(proof, null, 2));
  console.log(JSON.stringify(proof, null, 2));
  await browser.close();
})();
