// C.744 proof: 미로 모험 일시정지 [귀환하기] (GDD 6절 중간 귀환 v6.469). PC 844×390 1배.
// 실행: C744_DEV=http://localhost:5173/ node scripts/c744-proof.cjs [저장 폴더]
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('playwright');

const DEV = process.env.C744_DEV || 'http://localhost:5173/';
const OUT = path.resolve(process.argv[2] || path.join(__dirname, '..', 'docs/captures/c744'));
const PC = { viewport: { width: 844, height: 390 }, deviceScaleFactor: 1 };
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

/** scene: 'walk' 스토리 1-1 출발 직후 · 'junction' 갈림길 카드 창 · 'auto' 자동 진행 중 걷기 · 'endless' 무한 모험 걷기 */
async function makeStore(browser, scene) {
  const page = await browser.newPage(PC);
  await page.goto(`${DEV}?test=1`);
  await page.evaluate(() => localStorage.clear());
  const dump = await page.evaluate(async (scene) => {
    const tm = await import('/src/engine/testMode.ts');
    const slots = await import('/src/saveSlots.ts');
    const E = await import('/src/engine/expedition/index.ts');
    const G = await import('/src/game.ts');
    const C = await import('/src/engine/combat/index.ts');
    const store = tm.testStorage(localStorage);
    const now = Date.now();
    const s = tm.newTestSave('hollow', now);
    s.name = '시험'; s.gender = 'male'; s.help.tutorialSeen = true;
    tm.setForm(s, 't4:blood:physical', now);
    tm.testClearChapters(s, 1);
    s.rebirth.count = 1;
    const stage = scene === 'endless' ? { id: '1-1', diff: 'normal', mode: 'endless', level: 1 } : { id: '1-2', diff: 'normal' };
    const exp = E.createExpedition({ factionId: 'hollow', seed: 4242, runId: G.nextRunId(s), hunger: s.nest.hunger, condition: s.nest.condition, deck: [], build: s.build, evolution: s.evolution, stage, branch: { auto: scene === 'auto' } });
    if (scene === 'junction') {
      for (let g = 0; g < 2000 && exp.phase !== 'ended' && !(exp.phase === 'moving' && E.branchChoices(exp).length >= 2); g++) {
        if (exp.phase === 'moving') E.advance(exp);
        else if (exp.phase === 'battle') { exp.hpFraction = 1; const b = E.startBattle(exp); C.playCombatBot(b); E.finishBattle(exp, b); exp.risk = 0; exp.riskPeak = 0; exp.breakthrough = null; }
        else if (exp.phase === 'absorb') E.chooseRelease(exp);
        else if (exp.phase === 'rest') E.finishRest(exp);
        else if (exp.phase === 'event') E.botEvent(exp);
        else if (exp.phase === 'nest-choice') E.chooseContinue(exp);
      }
    }
    E.drainEvents(exp);
    s.activeExpedition = E.serializeExpedition(exp, 1, now);
    s.lastScreen = 'expedition';
    slots.writeSlotSave(store, s, 1);
    slots.touchSlot(store, 1, now);
    return { d: Object.fromEntries(Object.keys(localStorage).map((k) => [k, localStorage.getItem(k)])), info: { phase: exp.phase, choices: E.branchChoices(exp).length, auto: !!exp.branch.auto } };
  }, scene);
  await page.close();
  return dump;
}

async function open(browser, scene, proof) {
  const { d, info } = await makeStore(browser, scene);
  proof.facts[scene] = { engine: info };
  const page = await browser.newPage(PC);
  page.on('pageerror', (e) => proof.errors.push(`${scene}: ${e.message}`));
  await page.goto(`${DEV}?test=1`);
  await page.evaluate((d) => { localStorage.clear(); for (const [k, v] of Object.entries(d)) localStorage.setItem(k, v); }, d);
  await page.goto(`${DEV}?test=1`);
  await wait(1500);
  const cont = page.getByRole('button', { name: '이어하기' });
  if (await cont.count()) await cont.click({ timeout: 5000 }).catch(() => {});
  await wait(1000);
  return page;
}
const pauseFoot = (page) => page.evaluate(() => [...document.querySelectorAll('.bha-exp__pause .bha-win-foot .bha-btn')].filter((b) => !b.hidden).map((b) => b.textContent.trim()));

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const browser = await chromium.launch();
  const proof = { errors: [], facts: {} };
  const until = async (page, fn, ms = 20000) => { for (let t = 0; t < ms / 100; t++) { const v = await page.evaluate(fn).catch(() => null); if (v) return v; await wait(100); } return null; };
  try {
    const page = await open(browser, 'walk', proof);
    await page.locator('.bha-exp__pausebtn').click(); await wait(500);
    proof.facts.walk.pauseButtons = await pauseFoot(page);
    await page.screenshot({ path: path.join(OUT, '01-walk-pause.png') });
    await page.locator('.bha-exp__pause .bha-exp__abort').click(); await wait(500);
    proof.facts.walk.confirm = await page.evaluate(() => document.querySelector('[role="dialog"] .bha-confirm, .bha-confirm')?.textContent ?? document.querySelectorAll('[role="dialog"]')[1]?.textContent);
    await page.screenshot({ path: path.join(OUT, '02-confirm.png') });
    await page.getByRole('button', { name: '귀환하기' }).last().click(); await wait(2500);
    proof.facts.walk.after = await page.evaluate(() => document.body.innerText.slice(0, 200));
    await page.screenshot({ path: path.join(OUT, '03-abort-card.png') });
    await page.close();
  } catch (e) { proof.errors.push('walk ' + String(e).slice(0, 300)); }
  try {
    const page = await open(browser, 'junction', proof);
    proof.facts.junction.pauseVisible = await page.evaluate(() => { const b = document.querySelector('[data-junction-pause]'); return !!b && b.getBoundingClientRect().width > 0; });
    await page.screenshot({ path: path.join(OUT, '04-junction.png') });
    await page.locator('[data-junction-pause]').click(); await wait(500);
    proof.facts.junction.pauseButtons = await pauseFoot(page);
    await page.close();
  } catch (e) { proof.errors.push('junction ' + String(e).slice(0, 300)); }
  try {
    const page = await open(browser, 'auto', proof);
    proof.facts.auto.fade = await page.evaluate(() => !document.querySelector('.bha-exp__autofade')?.hidden);
    await page.screenshot({ path: path.join(OUT, '05-auto.png') });
    await page.locator('.bha-exp__pausebtn').click(); await wait(500);
    proof.facts.auto.pauseButtons = await pauseFoot(page);
    proof.facts.auto.fadeAfter = await page.evaluate(() => !document.querySelector('.bha-exp__autofade')?.hidden);
    await page.screenshot({ path: path.join(OUT, '06-auto-pause.png') });
    await page.close();
  } catch (e) { proof.errors.push('auto ' + String(e).slice(0, 300)); }
  try {
    const page = await open(browser, 'endless', proof);
    await page.locator('.bha-exp__pausebtn').click(); await wait(400);
    proof.facts.endless.pauseButtons = await pauseFoot(page);
    await page.locator('.bha-exp__pausebtn').click().catch(() => {}); // 계속
    await page.getByRole('button', { name: '계속' }).first().click({ timeout: 500 }).catch(() => {});
    proof.facts.endless.battle = await until(page, () => !!document.querySelector('.bha-battle'), 60000);
    await wait(1500);
    await page.getByRole('button', { name: '일시정지' }).first().click(); await wait(500);
    proof.facts.endless.battlePause = await page.evaluate(() => [...document.querySelectorAll('.bha-battle-ov__actions .bha-btn')].map((b) => b.textContent.trim()));
    await page.screenshot({ path: path.join(OUT, '07-battle-pause.png') });
    await page.getByRole('button', { name: '귀환' }).first().click(); await wait(400);
    await page.screenshot({ path: path.join(OUT, '08-battle-confirm.png') });
    await page.getByRole('button', { name: '귀환하기' }).last().click(); await wait(2500);
    await page.screenshot({ path: path.join(OUT, '09-battle-abort-card.png') });
    await page.close();
  } catch (e) { proof.errors.push('endless ' + String(e).slice(0, 300)); }
  fs.writeFileSync(path.join(OUT, 'proof.json'), JSON.stringify(proof, null, 2));
  console.log(JSON.stringify(proof, null, 2));
  await browser.close();
})();
