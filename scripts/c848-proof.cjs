// C.848 proof (GDD 6-17·8-1 v6.563): ① 1-1 지도(모든 바퀴, 강적 0) ② 1챕터 중간(1-2 클리어 귀환, 걸음 채움) 결과 화면 '1챕터를 모두 클리어하면 진화할 수 있다'
// ③ 1-4(보스) 클리어 귀환 뒤 방 진화 연출. PC 844×390 1배. 실행: C745_DEV=http://localhost:5173/ node scripts/c848-proof.cjs [저장 폴더]
// ②는 엔진으로 1-1·1-2 를 봇으로 깨고 recordExpedition 한 뒤 같은 결과 화면 함수(resultView)를 LCD 안에 그린다(관문 문구 = app 과 같은 evolutionWaitsForChapter·evolveGateHint).
// ③은 1-1~1-4 를 봇으로 깨고(진화 연출 차례 holdEvolution) 슬롯에 저장 → 이어하기로 방에 들어가 진화 연출.
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('playwright');

const DEV = process.env.C745_DEV || 'http://localhost:5173/';
const OUT = path.resolve(process.argv[2] || path.join(__dirname, '..', 'docs/captures/c848'));
const PC = { viewport: { width: 844, height: 390 }, deviceScaleFactor: 1 };
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

/** 1-1 모든 바퀴 굳힌 맵 (모든 칸 보임) */
async function full(browser, id, file, proof) {
  const page = await browser.newPage(PC);
  page.on('pageerror', (e) => proof.errors.push(`${file}: ${e.message}`));
  await page.goto(DEV);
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
    const kinds = maps.flatMap((m) => Object.values(m.cells).map((c) => c.kind));
    const elite = (id2) => Array.from({ length: A.getStage(id2).laps }, (_, i) => Object.values(MP.stageLapMaze(id2, i + 1).cells).filter((c) => c.kind === 'elite').length).reduce((a, b) => a + b, 0);
    cap.textContent = `${id} · ${st.laps}바퀴 · 전투 ${kinds.filter((k) => k === 'battle').length} · 강적 ${kinds.filter((k) => k === 'elite').length} · 보스 ${kinds.filter((k) => k === 'boss').length} (1챕터 강적 1-1 ${elite('1-1')} · 1-2 ${elite('1-2')} · 1-3 ${elite('1-3')} · 1-4 ${elite('1-4')})`;
    const row = document.createElement('div');
    row.style.cssText = 'display:flex;gap:12px;align-items:center';
    for (const m of maps) row.append(MV.mazeView({ maze: m, at: m.start, visited: [], known: Object.keys(m.cells), cell }));
    wrap.append(cap, row);
    document.body.append(wrap);
    return { elites: { '1-1': elite('1-1'), '1-2': elite('1-2'), '1-3': elite('1-3'), '1-4': elite('1-4') }, kinds: kinds.join(',') };
  }, { id });
  await wait(300);
  await page.screenshot({ path: path.join(OUT, file) });
  await page.close();
}

/** 새 세이브로 upto 까지 봇 클리어 (홀드 진화) — 세이브·마지막 원정 */
const CHAIN = async (upto) => {
  const E = await import('/src/engine/expedition/index.ts');
  const G = await import('/src/game.ts');
  const B = await import('/src/config/balance.ts');
  const s = G.newSaveData('hollow', Date.now());
  s.name = '시험'; s.gender = 'male'; s.help.tutorialSeen = true;
  for (const g of ['birth', 'home-intro', 'first-run', 'recover', 'first-run-room']) G.finishGuide(s, g); // 튜토리얼 끝 — 진화는 방 연출로(holdEvolution)
  let last = null;
  const log = [];
  for (const id of ['1-1', '1-2', '1-3', '1-4'].slice(0, upto)) {
    for (let t = 0; t < 10; t++) {
      const exp = E.createExpedition({ factionId: 'hollow', seed: 900 + t + id.length * 31 + Number(id[2]) * 101, runId: G.nextRunId(s), hunger: 0, condition: 100, deck: [], build: s.build, evolution: s.evolution, stage: { id, diff: 'normal' }, branch: { auto: true } });
      E.playExpedition(exp, { returnAfterLap: 1, absorb: 'absorb', minContinueHp: B.BALANCE.provisional.autoRun.returnHpBelow });
      G.recordExpedition(s, exp, Date.now(), { holdEvolution: true });
      last = exp;
      log.push({ id, end: exp.endReason, steps: s.evolution.steps, tier: s.evolution.tierIndex, gated: G.firstEvolutionGated(s), waits: G.evolutionWaitsForChapter(s), pending: !!s.evolution.pending });
      if (exp.endReason === 'map-clear') break;
    }
  }
  return { s, last, log };
};

async function gateResult(browser, file, proof) {
  const page = await browser.newPage(PC);
  page.on('pageerror', (e) => proof.errors.push(`${file}: ${e.message}`));
  await page.goto(DEV);
  await wait(1500);
  proof.facts[file] = await page.evaluate(async (chainSrc) => {
    const chain = eval(`(${chainSrc})`);
    const { s, last, log } = await chain(2);
    const R = await import('/src/ui/resultView.ts');
    const GL = await import('/src/ui/bha/growthLogic.ts');
    const G = await import('/src/game.ts');
    const F = await import('/src/data/factions/index.ts');
    const B = await import('/src/config/balance.ts');
    const E = await import('/src/engine/expedition/index.ts');
    const lcd = document.querySelector('.bha-lcd') ?? document.body;
    const root = lcd.querySelector('.bha-lcd__view') ?? lcd;
    const growth = { newTraits: E.summarize(last).keptTraits.length, evolvedTo: null, evolveGate: G.evolutionWaitsForChapter(s) ? GL.evolveGateHint(B.BALANCE.provisional.evolution.firstGateChapter) : null, newTitles: [] };
    R.resultView(root, F.getFaction('hollow'), last, () => {}, growth);
    return { log, growth, root: root.className };
  }, CHAIN.toString());
  await wait(600);
  proof.facts[file].note = await page.evaluate(() => document.querySelector('.bha-result__evolve')?.textContent ?? null);
  await page.screenshot({ path: path.join(OUT, file) });
  await page.close();
}

async function evolveAfterCh1(browser, file, proof) {
  const page = await browser.newPage(PC);
  page.on('pageerror', (e) => proof.errors.push(`${file}: ${e.message}`));
  await page.goto(DEV);
  await page.evaluate(() => localStorage.clear());
  await page.goto(DEV);
  await wait(1200);
  proof.facts[file] = await page.evaluate(async (chainSrc) => {
    const chain = eval(`(${chainSrc})`);
    const { s, log } = await chain(4);
    const slots = await import('/src/saveSlots.ts');
    s.lastScreen = 'room';
    slots.writeSlotSave(localStorage, s, 1);
    slots.touchSlot(localStorage, 1, Date.now());
    return { log, pending: s.evolution.pending ?? null };
  }, CHAIN.toString());
  await page.goto(DEV);
  await wait(1500);
  const cont = page.getByRole('button', { name: '이어하기' });
  if (await cont.count()) await cont.first().click({ timeout: 5000 }).catch(() => {});
  for (let t = 0; t < 30; t++) { if (await page.evaluate(() => !!document.querySelector('[class*="evolv"], [class*="evo-"]'))) break; await wait(200); }
  await wait(1200);
  proof.facts[file].evoEl = await page.evaluate(() => [...document.querySelectorAll('[class*="evolv"], [class*="evo-"]')].map((e) => e.className).slice(0, 5));
  proof.facts[file].screen = await page.evaluate(() => document.documentElement.dataset.bhaNav ?? null);
  await page.screenshot({ path: path.join(OUT, file) });
  await page.close();
}

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const browser = await chromium.launch();
  const proof = { errors: [], facts: {} };
  const tries = [
    () => full(browser, '1-1', '01-1-1-map.png', proof),
    () => gateResult(browser, '02-ch1-gate.png', proof),
    () => evolveAfterCh1(browser, '03-ch1-clear-evolve.png', proof),
  ];
  for (const f of tries) { try { await f(); } catch (e) { proof.errors.push(String(e).slice(0, 300)); } }
  fs.writeFileSync(path.join(OUT, 'proof.json'), JSON.stringify(proof, null, 2));
  console.log(JSON.stringify(proof, null, 2).slice(0, 3000));
  await browser.close();
})();
