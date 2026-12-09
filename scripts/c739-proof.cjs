// C.739 proof: 무한 모험 준비 — 화면 안 [돌아가기] · 난이도 칩 [◀] 난이도 n [▶] = 그림 칸 오른쪽 아래 (GDD 6-18 v6.469). PC 844×390 1배.
// (장면 만들기는 C.738 proof 그대로)
// dev 서버(C739_DEV)에서 testMode 세이브(4단계 몸) — 챕터 맵 [무한 모험] 잠김(환생 0)·열림(환생 1) · 무한 준비(난이도 ▼▲) ·
// 엔진으로 무한 원정을 그 장면 직전까지 걸어 원정 중간 저장에 넣고 이어하기: 2바퀴 걷기('n바퀴') · 보스 처치 뒤 바퀴 끝 창 → [귀환] → 결과 창.
// 실행: C739_DEV=http://localhost:5173/ node scripts/c738-proof.cjs [저장 폴더]
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('playwright');

const DEV = process.env.C739_DEV || 'http://localhost:5173/';
const OUT = path.resolve(process.argv[2] || path.join(__dirname, '..', 'docs/captures/c739'));
const PC = { viewport: { width: 844, height: 390 }, deviceScaleFactor: 1 };
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

/** scene: 'map0' 환생 0 · 'map1' 환생 1(열린 최고 5) · 'lap2' 무한 3 2바퀴 걷기 · 'boss' 보스 처치 뒤 바퀴 끝 창(수동) */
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
    const B = await import('/src/config/balance.ts');
    const store = tm.testStorage(localStorage);
    const now = Date.now();
    const s = tm.newTestSave('hollow', now);
    s.name = '시험'; s.gender = 'male'; s.help.tutorialSeen = true;
    tm.setForm(s, 't4:blood:physical', now);
    tm.testClearChapters(s, 1);
    s.rebirth.count = scene === 'map0' ? 0 : 1;
    s.endless.open = 5;
    s.endless.levels = { 1: { laps: 4, boss: 1 }, 2: { laps: 3, boss: 0 }, 3: { laps: 3, boss: 0 }, 4: { laps: 3, boss: 0 } };
    s.endless.levels['3'] = { laps: 2, boss: 0 };
    let info = null;
    if (scene === 'lap2' || scene === 'boss') {
      const EXW = B.BALANCE.provisional.endless;
      const g0 = EXW.lapGrowth;
      EXW.lapGrowth = 0; // 캡처용: 장면까지 걷는 동안만 바퀴 누적 끔(이어하기 뒤는 게임 값)
      const exp = E.createExpedition({ factionId: 'hollow', seed: 7919, runId: G.nextRunId(s), hunger: s.nest.hunger, condition: s.nest.condition, deck: [], build: s.build, evolution: s.evolution, stage: { id: '1-1', diff: 'normal', mode: 'endless', level: 3 }, branch: { auto: false } });
      const walk = () => {
        for (let g = 0; g < 5000 && exp.phase !== 'ended' && !E.isStageLapEnd(exp); g++) {
          if (exp.phase === 'moving') { if (E.branchChoices(exp).length >= 2) E.enterBranchNode(exp, E.branchChoices(exp)[0]); else E.advance(exp); }
          else if (exp.phase === 'battle') { exp.hpFraction = 1; const b = E.startBattle(exp); C.playCombatBot(b); E.finishBattle(exp, b); exp.risk = 0; exp.riskPeak = 0; exp.breakthrough = null; }
          else if (exp.phase === 'absorb') E.chooseRelease(exp);
          else if (exp.phase === 'rest') E.finishRest(exp);
          else if (exp.phase === 'event') E.botEvent(exp);
          else if (exp.phase === 'nest-choice') E.chooseContinue(exp);
        }
      };
      walk();
      if (scene === 'lap2') E.chooseContinue(exp);
      if (scene === 'boss') for (let k = 0; k < 12 && exp.phase !== 'ended' && !(exp.stage.bossKills ?? 0); k++) { if (E.isStageLapEnd(exp)) E.chooseContinue(exp); walk(); }
      EXW.lapGrowth = g0;
      exp.hpFraction = Math.max(exp.hpFraction ?? 1, 0.6);
      E.drainEvents(exp);
      s.activeExpedition = E.serializeExpedition(exp, 1, now);
      s.lastScreen = 'expedition';
      info = { phase: exp.phase, run: exp.stage.run, level: exp.stage.level, bossKills: exp.stage.bossKills ?? 0, lapEnd: E.isStageLapEnd(exp) };
    }
    slots.writeSlotSave(store, s, 1);
    slots.touchSlot(store, 1, now);
    return { d: Object.fromEntries(Object.keys(localStorage).map((k) => [k, localStorage.getItem(k)])), info };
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
  await wait(800);
  return page;
}

async function toChapterMap(page) {
  for (let i = 0; i < 4; i++) await page.getByRole('button', { name: /^(확인|닫기|건너뛰기)$/ }).first().click({ timeout: 300 }).catch(() => {});
  await page.locator('.bha-prop--outside').first().click(); await wait(900);
  await page.locator('.bha-worldmap [data-place="adventure"]').first().click(); await wait(1800);
}


(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const browser = await chromium.launch();
  const proof = { errors: [], facts: {} };
  const facts = () => ({
    screen: document.querySelector('[data-screen]')?.dataset.screen,
    head: [...document.querySelectorAll('.bha-plan > .bha-head > *')].map((e) => e.textContent.trim() || e.className),
    level: document.querySelector('[data-endless-level]')?.textContent,
    downDisabled: document.querySelector('[data-level-down]')?.disabled,
    upDisabled: document.querySelector('[data-level-up]')?.disabled,
    chipInArt: !!document.querySelector('.bha-plan__art > .bha-plan__level'),
    chip: (() => { const c = document.querySelector('.bha-plan__level'); const a = document.querySelector('.bha-plan__art'); if (!c || !a) return null; const r = c.getBoundingClientRect(); const q = a.getBoundingClientRect(); return { right: Math.round(q.right - r.right), bottom: Math.round(q.bottom - r.bottom), w: Math.round(r.width), h: Math.round(r.height), artW: Math.round(q.width), artH: Math.round(q.height) }; })(),
    back: !!document.querySelector('[data-plan-back]'),
  });
  try {
    const page = await open(browser, 'map1', proof);
    await toChapterMap(page);
    await page.locator('[data-chapter-endless]').first().click(); await wait(1500);
    proof.facts.map1.open5 = await page.evaluate(facts);
    for (let i = 0; i < 4; i++) { await page.locator('[data-level-down]').first().click(); await wait(700); }
    await page.evaluate(() => document.activeElement && document.activeElement.blur());
    proof.facts.map1.level1 = await page.evaluate(facts);
    await page.screenshot({ path: path.join(OUT, '01-endless-prep-level1.png') });
    await page.locator('[data-level-up]').first().click(); await wait(1200);
    await page.evaluate(() => document.activeElement && document.activeElement.blur());
    proof.facts.map1.level2 = await page.evaluate(facts);
    await page.screenshot({ path: path.join(OUT, '02-endless-prep-level2.png') });
    await page.locator('[data-plan-back]').first().click(); await wait(1500);
    proof.facts.map1.afterBack = await page.evaluate(() => document.querySelector('[data-screen]')?.dataset.screen);
    await page.screenshot({ path: path.join(OUT, '03-back-chapter-map.png') });
    // 스토리 모험 준비도 같은 [돌아가기]
    await page.locator('.bha-chmap__node, [data-stage]').first().click().catch(() => {}); await wait(800);
    await page.getByRole('button', { name: /출발 준비/ }).first().click({ timeout: 3000 }).catch(() => {}); await wait(1500);
    await page.evaluate(() => document.activeElement && document.activeElement.blur());
    proof.facts.story = await page.evaluate(facts);
    await page.screenshot({ path: path.join(OUT, '04-story-prep.png') });
    await page.goBack().catch(() => {});
    await page.close();
  } catch (e) { proof.errors.push(String(e).slice(0, 300)); }
  fs.writeFileSync(path.join(OUT, 'proof.json'), JSON.stringify(proof, null, 2));
  console.log(JSON.stringify(proof, null, 2));
  await browser.close();
})();
