// C.736 proof: 스토리 모험 바퀴별 고정 맵 (GDD 6-17 v6.466). PC 844×390 1배.
// 걷기 장면 = 엔진으로 원정을 그 장면까지 걸어 원정 중간 저장(activeExpedition)에 넣고 이어하기로 연다(C.733 방식). 전체 지도 = 굳힌 맵을 mazeView 로 다 보이게 그린 것(확인용).
// 실행: C736_DEV=http://localhost:5173/ node scripts/c736-proof.cjs [저장 폴더]
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('playwright');

const DEV = process.env.C736_DEV || 'http://localhost:5173/';
const OUT = path.resolve(process.argv[2] || path.join(__dirname, '..', 'docs/captures/c736'));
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
      return m.cells[exp.branch.at].kind === 'rest' && MZ.mazeChokeCells(m).includes(exp.branch.at);
    };
    const walk = () => {
      for (let g = 0; g < 5000 && exp.phase !== 'ended' && !E.isStageLapEnd(exp); g++) {
        if (exp.phase === 'moving') {
          if (stop()) return;
          if (E.branchChoices(exp).length >= 2) E.enterBranchNode(exp, E.branchChoices(exp)[0]); else E.advance(exp);
        } else if (exp.phase === 'battle') { exp.hpFraction = 1; const b = E.startBattle(exp); C.playCombatBot(b); E.finishBattle(exp, b); exp.risk = 0; exp.riskPeak = 0; exp.breakthrough = null; }
        else if (exp.phase === 'absorb') E.chooseRelease(exp);
        else if (exp.phase === 'rest') E.finishRest(exp);
        else if (exp.phase === 'event') E.botEvent(exp);
        else if (exp.phase === 'nest-choice') E.chooseContinue(exp); // 휴식 칸 창 = 계속 → 그 칸에서 걷기 화면(지도에 휴식 칸·보스방)
      }
    };
    for (let k = 1; k < scene.lap; k++) { walk(); E.chooseContinue(exp); }
    if (scene.stopAtRest) walk();
    exp.hpFraction = Math.max(exp.hpFraction ?? 1, 0.6);
    E.drainEvents(exp);
    s.activeExpedition = E.serializeExpedition(exp, 1, now);
    s.lastScreen = 'expedition';
    slots.writeSlotSave(store, s, 1);
    slots.touchSlot(store, 1, now);
    const m = E.branchMapOf(exp);
    return { d: Object.fromEntries(Object.keys(localStorage).map((k) => [k, localStorage.getItem(k)])), info: { stage: scene.id, run: exp.stage.run, phase: exp.phase, at: exp.branch.at, kind: m.cells[exp.branch.at].kind, goal: m.goal, goalKind: m.goalKind, size: `${m.width}x${m.height}` } };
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

/** 굳힌 맵 전체 (모든 칸 보임) */
async function full(browser, id, lap, file, proof) {
  const page = await browser.newPage(PC);
  page.on('pageerror', (e) => proof.errors.push(`${file}: ${e.message}`));
  await page.goto(`${DEV}?test=1`);
  await wait(1200);
  proof.facts[file] = await page.evaluate(async ({ id, lap }) => {
    const MP = await import('/src/data/adventure/maps/index.ts');
    const MV = await import('/src/ui/bha/mazeView.ts');
    const m = MP.stageLapMaze(id, lap);
    const cell = Math.floor(Math.min(780 / m.width, 330 / m.height));
    document.body.innerHTML = '';
    const wrap = document.createElement('div');
    wrap.style.cssText = 'position:fixed;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:6px;background:var(--bha-bg, #111);color:#ddd;font:14px sans-serif';
    const cap = document.createElement('div');
    cap.textContent = `${id} · ${lap}바퀴 고정 맵 (${m.width}×${m.height}, 목적지 ${m.goalKind === 'boss' ? '보스방' : '출구'})`;
    wrap.append(cap, MV.mazeView({ maze: m, at: m.start, visited: [], known: Object.keys(m.cells), cell }));
    document.body.append(wrap);
    return { size: `${m.width}x${m.height}`, cells: Object.keys(m.cells).length, goalKind: m.goalKind };
  }, { id, lap });
  await wait(300);
  await page.screenshot({ path: path.join(OUT, file) });
  await page.close();
}

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const browser = await chromium.launch();
  const proof = { errors: [], facts: {} };
  const tries = [
    () => shot(browser, { id: '1-1', lap: 1 }, '01-1-1-walk.png', proof),
    () => full(browser, '1-1', 1, '02-1-1-map.png', proof),
    () => shot(browser, { id: '1-3', lap: 2, stopAtRest: true }, '03-1-3-lap2-rest-before-boss.png', proof),
    () => full(browser, '1-3', 2, '04-1-3-lap2-map.png', proof),
    () => shot(browser, { id: '4-5', lap: 1 }, '05-4-5-walk.png', proof),
    () => full(browser, '4-5', 4, '06-4-5-lap4-map.png', proof),
  ];
  for (const f of tries) { try { await f(); } catch (e) { proof.errors.push(String(e).slice(0, 300)); } }
  fs.writeFileSync(path.join(OUT, 'proof.json'), JSON.stringify(proof, null, 2));
  console.log(JSON.stringify(proof, null, 2));
  await browser.close();
})();
