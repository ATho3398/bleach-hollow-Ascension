// C.843 proof: 스토리 모험 = 모험 전체 8~20걸음 외길 맵 (GDD 6-17 v6.558) — 스테이지 모든 바퀴를 한 장에. PC 844×390 1배. (C.736 proof 바탕)
// 걷기 장면 = 엔진으로 원정을 그 장면까지 걸어 원정 중간 저장(activeExpedition)에 넣고 이어하기로 연다(C.733 방식). 전체 지도 = 굳힌 맵을 mazeView 로 다 보이게 그린 것(확인용).
// 실행: C745_DEV=http://localhost:5173/ node scripts/c736-proof.cjs [저장 폴더]
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('playwright');

const DEV = process.env.C745_DEV || 'http://localhost:5173/';
const OUT = path.resolve(process.argv[2] || path.join(__dirname, '..', 'docs/captures/c843'));
const PC = { viewport: { width: 844, height: 390 }, deviceScaleFactor: 1 };
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

/** scene = { id, lap, stopAtRest } — lap 바퀴 출발(또는 마지막 바퀴 보스 앞 휴식 칸)에서 저장 */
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
    const MZ = await import('/src/engine/expedition/maze.ts');
    const store = tm.testStorage(localStorage);
    const now = Date.now();
    const s = tm.newTestSave('hollow', now);
    s.name = '시험'; s.gender = 'male'; s.help.tutorialSeen = true;
    tm.setForm(s, 't4:blood:physical', now);
    const exp = E.createExpedition({ factionId: 'hollow', seed: 4242, runId: G.nextRunId(s), hunger: s.nest.hunger, condition: s.nest.condition, deck: [], build: s.build, evolution: s.evolution, stage: { id: scene.id, diff: 'normal' }, branch: { auto: false } });
    const stop = () => {
      if (!scene.stopAtRest || (exp.stage.run ?? 1) < scene.lap) return false;
      const m = E.branchMapOf(exp);
      return m.cells[exp.branch.at].kind === 'rest' && MZ.mazeStepsToGoal(m, exp.branch.at).min <= 3;
    };
    let choices = 0, steps = 0;
    const walk = () => {
      for (let g = 0; g < 5000 && exp.phase !== 'ended' && !E.isStageLapEnd(exp); g++) {
        if (exp.phase === 'moving') {
          if (stop()) return;
          if (scene.steps && (exp.stage.run ?? 1) >= scene.lap && exp.branch.visited.length > scene.steps) return;
          if (E.branchChoices(exp).length >= 2) choices++;
          steps++;
          if (E.branchChoices(exp).length >= 2) E.enterBranchNode(exp, E.branchChoices(exp)[0]); else E.advance(exp);
        } else if (exp.phase === 'battle') { exp.hpFraction = 1; const b = E.startBattle(exp); C.playCombatBot(b); E.finishBattle(exp, b); exp.risk = 0; exp.riskPeak = 0; exp.breakthrough = null; }
        else if (exp.phase === 'absorb') E.chooseRelease(exp);
        else if (exp.phase === 'rest') E.finishRest(exp);
        else if (exp.phase === 'event') E.botEvent(exp);
        else if (exp.phase === 'nest-choice') E.chooseContinue(exp); // 휴식 칸 창 = 계속 → 그 칸에서 걷기 화면(지도에 휴식 칸·보스방)
      }
    };
    for (let k = 1; k < scene.lap; k++) { walk(); E.chooseContinue(exp); }
    if (scene.stopAtRest || scene.steps) walk();
    exp.hpFraction = Math.max(exp.hpFraction ?? 1, 0.6);
    E.drainEvents(exp);
    s.activeExpedition = E.serializeExpedition(exp, 1, now);
    s.lastScreen = 'expedition';
    slots.writeSlotSave(store, s, 1);
    slots.touchSlot(store, 1, now);
    const m = E.branchMapOf(exp);
    return { d: Object.fromEntries(Object.keys(localStorage).map((k) => [k, localStorage.getItem(k)])), info: { choicesSeen: choices, movingSteps: steps, stage: scene.id, run: exp.stage.run, phase: exp.phase, at: exp.branch.at, kind: m.cells[exp.branch.at].kind, goal: m.goal, goalKind: m.goalKind, size: `${m.width}x${m.height}` } };
  }, scene);
  await page.close();
  return dump;
}

async function shot(browser, scene, file, proof) {
  const { d, info } = await makeStore(browser, scene);
  proof.facts[file] = { engine: info };
  const page = await browser.newPage(PC);
  page.on('pageerror', (e) => proof.errors.push(`${file}: ${e.message}`));
  await page.goto(`${DEV}?test=1`);
  await page.evaluate((d) => { localStorage.clear(); for (const [k, v] of Object.entries(d)) localStorage.setItem(k, v); }, d);
  await page.goto(`${DEV}?test=1`);
  await wait(1500);
  const cont = page.getByRole('button', { name: '이어하기' });
  if (await cont.count()) await cont.click({ timeout: 5000 }).catch(() => {});
  for (let t = 0; t < 100; t++) { const v = await page.evaluate(() => [...document.querySelectorAll('.bha-mazehud, .bha-mazesheet')].length).catch(() => 0); if (v) break; await wait(100); }
  await wait(600);
  proof.facts[file].hud = await page.evaluate(() => [...document.querySelectorAll('.bha-meter')].map((m) => m.textContent).find((t) => /바퀴/.test(t)) ?? null);
  await page.screenshot({ path: path.join(OUT, file) });
  await page.close();
}

/** 스테이지 모든 바퀴 굳힌 맵 (모든 칸 보임) */
async function full(browser, id, _lap, file, proof) {
  const page = await browser.newPage(PC);
  page.on('pageerror', (e) => proof.errors.push(`${file}: ${e.message}`));
  await page.goto(`${DEV}?test=1`);
  await wait(1200);
  proof.facts[file] = await page.evaluate(async ({ id }) => {
    const MP = await import('/src/data/adventure/maps/index.ts');
    const MV = await import('/src/ui/bha/mazeView.ts');
    const A = await import('/src/data/adventure/index.ts');
    const st = A.getStage(id);
    const maps = Array.from({ length: st.laps }, (_, i) => MP.stageLapMaze(id, i + 1));
    const W = Math.max(...maps.map((m) => m.width)), H = Math.max(...maps.map((m) => m.height));
    const cell = Math.floor(Math.min(800 / (W * maps.length + maps.length), 300 / H));
    document.body.innerHTML = '';
    const wrap = document.createElement('div');
    wrap.style.cssText = 'position:fixed;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:8px;background:var(--bha-bg, #111);color:#ddd;font:14px sans-serif';
    const cap = document.createElement('div');
    const steps = maps.map((m) => Object.keys(m.cells).length - 1);
    const kinds = maps.flatMap((m) => Object.values(m.cells).map((c) => c.kind));
    cap.textContent = `${id} · ${st.laps}바퀴 × ${steps[0]}걸음 = 모험 전체 ${steps.reduce((a, b) => a + b, 0)}걸음 · 전투 ${kinds.filter((k) => k === 'battle' || k === 'elite').length} · 휴식 ${kinds.filter((k) => k === 'rest').length} (왼쪽부터 1바퀴)`;
    const row = document.createElement('div');
    row.style.cssText = 'display:flex;gap:12px;align-items:center';
    for (const m of maps) row.append(MV.mazeView({ maze: m, at: m.start, visited: [], known: Object.keys(m.cells), cell }));
    wrap.append(cap, row);
    document.body.append(wrap);
    return { laps: st.laps, steps, total: steps.reduce((a, b) => a + b, 0), goal: maps.map((m) => m.goalKind) };
  }, { id });
  await wait(300);
  await page.screenshot({ path: path.join(OUT, file) });
  await page.close();
}

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const browser = await chromium.launch();
  const proof = { errors: [], facts: {} };
  const tries = [
    () => full(browser, '1-1', 0, '01-1-1-all.png', proof),
    () => full(browser, '1-4', 0, '02-1-4-all.png', proof),
    () => full(browser, '2-1', 0, '03-2-1-all.png', proof),
  ];
  for (const f of tries) { try { await f(); } catch (e) { proof.errors.push(String(e).slice(0, 300)); } }
  fs.writeFileSync(path.join(OUT, 'proof.json'), JSON.stringify(proof, null, 2));
  console.log(JSON.stringify(proof, null, 2));
  await browser.close();
})();
