// C.738 proof: 무한 모험 (GDD 6-18 v6.465). PC 844×390 1배.
// dev 서버(C738_DEV)에서 testMode 세이브(4단계 몸) — 챕터 맵 [무한 모험] 잠김(환생 0)·열림(환생 1) · 무한 준비(난이도 ▼▲) ·
// 엔진으로 무한 원정을 그 장면 직전까지 걸어 원정 중간 저장에 넣고 이어하기: 2바퀴 걷기('n바퀴') · 보스 처치 뒤 바퀴 끝 창 → [귀환] → 결과 창.
// 실행: C738_DEV=http://localhost:5173/ node scripts/c738-proof.cjs [저장 폴더]
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('playwright');

const DEV = process.env.C738_DEV || 'http://localhost:5173/';
const OUT = path.resolve(process.argv[2] || path.join(__dirname, '..', 'docs/captures/c738'));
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
  const until = async (page, fn, ms = 20000) => { for (let t = 0; t < ms / 100; t++) { const v = await page.evaluate(fn).catch(() => null); if (v) return v; await wait(100); } return null; };
  try {
    const page = await open(browser, 'map0', proof);
    await toChapterMap(page);
    proof.facts.map0.button = await page.evaluate(() => { const b = document.querySelector('[data-chapter-endless]'); return b ? { text: b.textContent, locked: b.dataset.chapterEndless } : null; });
    await page.locator('[data-chapter-endless]').first().click().catch(() => {}); await wait(500);
    proof.facts.map0.stillMap = await page.evaluate(() => !!document.querySelector('[data-screen="chapter-map"]'));
    await page.screenshot({ path: path.join(OUT, '01-chapter-map-locked.png') });
    await page.close();
  } catch (e) { proof.errors.push(String(e).slice(0, 300)); }
  try {
    const page = await open(browser, 'map1', proof);
    await toChapterMap(page);
    proof.facts.map1.button = await page.evaluate(() => { const b = document.querySelector('[data-chapter-endless]'); return b ? { text: b.textContent, locked: b.dataset.chapterEndless } : null; });
    await page.screenshot({ path: path.join(OUT, '02-chapter-map-open.png') });
    await page.locator('[data-chapter-endless]').first().click(); await wait(1500);
    await page.locator('[data-level-down]').first().click(); await wait(1200); // 5 → 4
    proof.facts.map1.prep = await page.evaluate(() => ({ head: document.querySelector('[data-stage-head]')?.textContent, level: document.querySelector('[data-endless-level]')?.textContent, autoStart: !!document.querySelector('[data-auto-start]'), rects: ['[data-level-down]', '.bha-plan__levelnum', '[data-level-up]'].map((q) => { const e = document.querySelector(q); const r = e.getBoundingClientRect(); const cs = getComputedStyle(e); return [q, Math.round(r.left), Math.round(r.width), cs.position, cs.margin, cs.minWidth]; }) }));
    await page.evaluate(() => document.activeElement && document.activeElement.blur());
    await page.screenshot({ path: path.join(OUT, '03-endless-prep.png') });
    await page.close();
  } catch (e) { proof.errors.push(String(e).slice(0, 300)); }
  try {
    const page = await open(browser, 'lap2', proof);
    proof.facts.lap2.meter = await until(page, () => [...document.querySelectorAll('.bha-meter')].map((m) => m.textContent).find((t) => /바퀴 ·/.test(t)));
    await page.screenshot({ path: path.join(OUT, '04-walk-lap2.png') });
    await page.close();
  } catch (e) { proof.errors.push(String(e).slice(0, 300)); }
  try {
    const page = await open(browser, 'boss', proof);
    proof.facts.boss.title = await until(page, () => document.querySelector('.bha-lapend .bha-sheet__title')?.textContent);
    await page.screenshot({ path: path.join(OUT, '05-boss-lap-end.png') });
    await page.getByRole('button', { name: /귀환/ }).first().click(); await wait(800);
    proof.facts.boss.result = await until(page, () => document.querySelector('.bha-result__runline')?.textContent, 30000);
    await wait(800);
    await page.screenshot({ path: path.join(OUT, '06-result.png') });
    await page.close();
  } catch (e) { proof.errors.push(String(e).slice(0, 300)); }
  fs.writeFileSync(path.join(OUT, 'proof.json'), JSON.stringify(proof, null, 2));
  console.log(JSON.stringify(proof, null, 2));
  await browser.close();
})();
