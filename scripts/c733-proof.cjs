// C.733 proof: 스테이지 모험 한 모험 = 여러 바퀴 (GDD 6-17 v6.463). PC 844×390 1배.
// dev 서버(C733_DEV)에서 testMode 세이브 + 엔진으로 원정을 그 장면 직전까지 걸어 원정 중간 저장(activeExpedition)에 넣고 이어하기로 연다.
// 실행: C733_DEV=http://localhost:5173/ node scripts/c733-proof.cjs [저장 폴더]
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('playwright');

const DEV = process.env.C733_DEV || 'http://localhost:5173/';
const OUT = path.resolve(process.argv[2] || path.join(__dirname, '..', 'docs/captures/c733'));
const PC = { viewport: { width: 844, height: 390 }, deviceScaleFactor: 1 };
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

/** scene: 'lapend' = 1바퀴 끝 창 · 'lap2' = 2바퀴 출발 직후 걷기 · 'clear' = 보스 처치 직후(다음 걸음에 클리어 결과) */
async function makeStore(browser, scene) {
  const page = await browser.newPage(PC);
  await page.goto(`${DEV}?test=1`);
  await page.evaluate(() => localStorage.clear());
  const dump = await page.evaluate(async (scene) => {
    const tm = await import('/src/engine/testMode.ts');
    const slots = await import('/src/saveSlots.ts');
    const E = await import('/src/engine/expedition/index.ts');
    const C = await import('/src/engine/combat/index.ts');
    const G = await import('/src/game.ts');
    const store = tm.testStorage(localStorage);
    const now = Date.now();
    const s = tm.newTestSave('hollow', now);
    s.name = '시험'; s.gender = 'male'; s.help.tutorialSeen = true;
    tm.setForm(s, 't4:blood:physical', now);
    const exp = E.createExpedition({ factionId: 'hollow', seed: 4242, runId: G.nextRunId(s), hunger: s.nest.hunger, condition: s.nest.condition, deck: [], build: s.build, evolution: s.evolution, stage: { id: '1-3', diff: 'normal' }, branch: { auto: scene === 'lapend' } });
    const walk = (stopBossWon) => {
      for (let g = 0; g < 5000 && exp.phase !== 'ended' && !E.isStageLapEnd(exp); g++) {
        if (exp.phase === 'moving') {
          if (stopBossWon && exp.freeBoss && exp.freeBoss.result && exp.freeBoss.result.won) return;
          if (E.branchChoices(exp).length >= 2) E.enterBranchNode(exp, E.branchChoices(exp)[0]); else E.advance(exp);
        } else if (exp.phase === 'battle') { exp.hpFraction = 1; const b = E.startBattle(exp); C.playCombatBot(b); E.finishBattle(exp, b); exp.risk = 0; exp.riskPeak = 0; exp.breakthrough = null; } // 캡처용: 폭주 연출이 장면을 덮지 않게
        else if (exp.phase === 'absorb') E.chooseRelease(exp);
        else if (exp.phase === 'rest') E.finishRest(exp);
        else if (exp.phase === 'event') E.botEvent(exp);
        else if (exp.phase === 'nest-choice') E.chooseContinue(exp);
      }
    };
    walk(false);
    if (scene === 'lap2') E.chooseContinue(exp);
    if (scene === 'clear') for (let k = 0; k < 12 && exp.phase !== 'ended' && !(exp.freeBoss && exp.freeBoss.result && exp.freeBoss.result.won); k++) { if (E.isStageLapEnd(exp)) E.chooseContinue(exp); walk(true); }
    exp.hpFraction = Math.max(exp.hpFraction ?? 1, 0.6);
    E.drainEvents(exp);
    s.activeExpedition = E.serializeExpedition(exp, 1, now);
    s.lastScreen = 'expedition';
    slots.writeSlotSave(store, s, 1);
    slots.touchSlot(store, 1, now);
    return { d: Object.fromEntries(Object.keys(localStorage).map((k) => [k, localStorage.getItem(k)])), info: { phase: exp.phase, run: exp.stage.run, boss: exp.stage.boss, won: !!(exp.freeBoss && exp.freeBoss.result && exp.freeBoss.result.won) } };
  }, scene);
  await page.close();
  return dump;
}

async function shot(browser, scene, file, proof, waitFor) {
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
  await wait(500);
  const ok = await waitFor(page);
  proof.facts[scene].seen = ok;
  await page.screenshot({ path: path.join(OUT, file) });
  await page.close();
}

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const browser = await chromium.launch();
  const proof = { errors: [], facts: {} };
  const until = async (page, fn, ms = 20000) => { for (let t = 0; t < ms / 100; t++) { const v = await page.evaluate(fn).catch(() => null); if (v) return v; await wait(100); } return null; };
  try {
    // 01 바퀴 끝 창 (수동 — 창이 그대로 머문다). 자동이면 1.5초 뒤 저절로 고르므로 수동 세이브로
    await shot(browser, 'lapend-manual', '01-lap-end.png', proof, (p) => until(p, () => document.querySelector('.bha-lapend .bha-sheet__title')?.textContent));
  } catch (e) { proof.errors.push(String(e).slice(0, 300)); }
  try {
    await shot(browser, 'lap2', '02-walk-lap2.png', proof, (p) => until(p, () => [...document.querySelectorAll('.bha-meter')].map((m) => m.textContent).find((t) => /바퀴 ·/.test(t))));
  } catch (e) { proof.errors.push(String(e).slice(0, 300)); }
  try {
    await shot(browser, 'clear', '03-clear-result.png', proof, (p) => until(p, () => document.querySelector('.bha-result__runline')?.textContent, 40000));
  } catch (e) { proof.errors.push(String(e).slice(0, 300)); }
  try {
    // 04 자동 진행: 바퀴 끝 창 → 1.5초 뒤 체력 60% = [계속] → 2바퀴 걷기
    await shot(browser, 'lapend', '04-auto-after-lapend.png', proof, (p) => until(p, () => [...document.querySelectorAll('.bha-meter')].map((m) => m.textContent).find((t) => /2\/2바퀴 ·/.test(t))));
  } catch (e) { proof.errors.push(String(e).slice(0, 300)); }
  fs.writeFileSync(path.join(OUT, 'proof.json'), JSON.stringify(proof, null, 2));
  console.log(JSON.stringify(proof, null, 2));
  await browser.close();
})();
