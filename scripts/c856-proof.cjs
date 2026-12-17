// C.856 proof (GDD 6-11·6-17 v6.569): 스토리 모험 = 도중 귀환 없음(바퀴 끝 창 없이 다음 바퀴 · 일시정지 [귀환하기] 자리 = 같은 크기 빈 칸) · 무한 모험 = 바퀴 끝 [귀환][계속] 그대로.
// PC 844×390 1배. 실행: C856_DEV=http://localhost:5173/ node scripts/c856-proof.cjs [저장 폴더]
// 01 스토리 바퀴 끝(창 없이 '2/2바퀴 출발!') · 02 무한 바퀴 끝 창 · 03 스토리 일시정지 창 + proof.json(일시정지·전투 일시정지 버튼 자리: 스토리 = 무한과 같은 x·폭)
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('playwright');

const DEV = process.env.C856_DEV || 'http://localhost:5173/';
const OUT = path.resolve(process.argv[2] || path.join(__dirname, '..', 'docs/captures/c856'));
const PC = { viewport: { width: 844, height: 390 }, deviceScaleFactor: 1 };
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

/** scene: 'story-goal' 스토리 1-2 1바퀴 끝방 한 칸 앞 · 'story' 스토리 1-2 출발 직후 · 'endless-end' 무한 1바퀴 끝 창 · 'endless' 무한 출발 직후 */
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
    const endless = scene.startsWith('endless');
    const stage = endless ? { id: '1-1', diff: 'normal', mode: 'endless', level: 1 } : { id: '1-2', diff: 'normal' };
    const exp = E.createExpedition({ factionId: 'hollow', seed: 4242, runId: G.nextRunId(s), hunger: s.nest.hunger, condition: s.nest.condition, deck: [], build: s.build, evolution: s.evolution, stage, branch: { auto: false } });
    const step = () => {
      if (exp.phase === 'moving') { const ch = E.branchChoices(exp); if (ch.length >= 2) E.enterBranchNode(exp, ch[0]); else E.advance(exp); }
      else if (exp.phase === 'battle') { exp.hpFraction = 1; const b = E.startBattle(exp); C.playCombatBot(b); E.finishBattle(exp, b); exp.risk = 0; exp.riskPeak = 0; exp.breakthrough = null; }
      else if (exp.phase === 'absorb') E.chooseRelease(exp);
      else if (exp.phase === 'rest') E.finishRest(exp);
      else if (exp.phase === 'event') E.botEvent(exp);
      else if (exp.phase === 'nest-choice' && !E.isStageLapEnd(exp)) E.chooseContinue(exp); // 휴식 칸 창(무한) = 계속
    };
    if (scene === 'story-goal') {
      const goal = E.branchMapOf(exp).goal;
      for (let g = 0; g < 2000 && exp.phase !== 'ended'; g++) {
        if (exp.phase === 'moving' && E.branchMapOf(exp).cells[exp.branch.at].next.includes(goal)) break;
        step();
      }
    }
    if (scene === 'endless-end') for (let g = 0; g < 2000 && exp.phase !== 'ended' && !E.isStageLapEnd(exp); g++) step();
    exp.hpFraction = 1;
    E.drainEvents(exp);
    s.activeExpedition = E.serializeExpedition(exp, 1, now);
    s.lastScreen = 'expedition';
    slots.writeSlotSave(store, s, 1);
    slots.touchSlot(store, 1, now);
    return { d: Object.fromEntries(Object.keys(localStorage).map((k) => [k, localStorage.getItem(k)])), info: { phase: exp.phase, run: exp.stage.run, lapEnd: E.isStageLapEnd(exp) } };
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
/** 일시정지 창 버튼 자리 (보이는 것·빈 칸 모두) */
const rects = (page, sel) => page.evaluate((sel) => [...document.querySelectorAll(sel)].map((b) => { const r = b.getBoundingClientRect(); return { t: b.textContent.trim(), x: Math.round(r.left), w: Math.round(r.width), vacant: b.classList.contains('is-vacant'), visible: getComputedStyle(b).visibility !== 'hidden' }; }), sel);
const until = async (page, fn, ms = 20000) => { for (let t = 0; t < ms / 100; t++) { const v = await page.evaluate(fn).catch(() => null); if (v) return v; await wait(100); } return null; };

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const browser = await chromium.launch();
  const proof = { errors: [], facts: {} };
  try {
    const page = await open(browser, 'story-goal', proof);
    const f = proof.facts['story-goal'];
    f.departMsg = await until(page, () => { const t = document.querySelector('.bha-exp')?.innerText ?? ''; return /2\/2바퀴 출발!/.test(t) ? '2/2바퀴 출발!' : null; }, 30000);
    await page.screenshot({ path: path.join(OUT, '01-story-lap-end.png') });
    f.sheet = await page.evaluate(() => !!document.querySelector('.bha-lapend'));
    await page.close();
  } catch (e) { proof.errors.push('story-goal ' + String(e).slice(0, 300)); }
  try {
    const page = await open(browser, 'endless-end', proof);
    await until(page, () => !!document.querySelector('.bha-lapend'));
    proof.facts['endless-end'].buttons = await rects(page, '.bha-lapend .bha-grid2 .bha-btn');
    await page.screenshot({ path: path.join(OUT, '02-endless-lap-end.png') });
    await page.close();
  } catch (e) { proof.errors.push('endless-end ' + String(e).slice(0, 300)); }
  for (const scene of ['story', 'endless']) {
    try {
      const page = await open(browser, scene, proof);
      await page.locator('.bha-exp__pausebtn').click(); await wait(500);
      proof.facts[scene].pause = await rects(page, '.bha-exp__pause .bha-win-foot .bha-btn');
      if (scene === 'story') await page.screenshot({ path: path.join(OUT, '03-story-pause.png') });
      await page.getByRole('button', { name: '계속' }).first().click({ timeout: 1000 }).catch(() => {});
      if (await until(page, () => !!document.querySelector('.bha-battle'), 60000)) {
        await wait(1500);
        await page.getByRole('button', { name: '일시정지' }).first().click(); await wait(500);
        proof.facts[scene].battlePause = await rects(page, '.bha-battle-ov__actions .bha-btn');
      }
      await page.close();
    } catch (e) { proof.errors.push(scene + ' ' + String(e).slice(0, 300)); }
  }
  const same = (a, b) => !!a && !!b && a.length === b.length && a.every((r, i) => r.x === b[i].x && r.w === b[i].w);
  proof.samePauseSlots = same(proof.facts.story?.pause, proof.facts.endless?.pause);
  proof.sameBattlePauseSlots = same(proof.facts.story?.battlePause, proof.facts.endless?.battlePause);
  fs.writeFileSync(path.join(OUT, 'proof.json'), JSON.stringify(proof, null, 2));
  console.log(JSON.stringify(proof, null, 2));
  await browser.close();
})();
