// C.702 proof (GDD 6-17 v6.430): 1배 PC 844×390. 01 클리어 결과 창(보스 처치, 5회차 — 제목 '클리어'·'1-1 · 5회차') · 02 보스 안 나온 회차 결과(귀환·'2회차')
// 03 1-1 미로 전체 그림(강적 칸 빨강 — 갈림길의 갈래마다 강적, 목적지 = 끝방). 실행: node scripts/c697-proof.cjs [저장 폴더]
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('playwright');
const { startServer } = require('./c276-proof.cjs');
const OUT = path.resolve(process.argv[2] || path.join(__dirname, '..', 'docs/captures/c702'));
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const srv = await startServer();
  const browser = await chromium.launch();
  const proof = { errors: [], shots: [], facts: {} };
  const page = await browser.newPage({ viewport: { width: 844, height: 390 }, deviceScaleFactor: 1 });
  page.on('pageerror', (e) => proof.errors.push(e.message));
  try {
    await page.goto(srv.url); await wait(1500);
    for (const [file, runNo, want] of [['01-result-clear-boss.png', 5, 'map-clear'], ['02-result-return-no-boss.png', 2, 'returned']]) {
      const fact = await page.evaluate(async ([runNo, want]) => {
        const g = await import('/src/game.ts');
        const E = await import('/src/engine/expedition/index.ts');
        const F = await import('/src/data/factions/index.ts');
        const R = await import('/src/ui/resultView.ts');
        const RI = await import('/src/ui/rewardItems.ts');
        const f = F.getFaction('hollow');
        for (let seed = 1; seed < 400; seed++) {
          const s = g.newSaveData('hollow', Date.now());
          s.evolution.tierIndex = 1;
          const exp = E.createExpedition({ factionId: 'hollow', seed, hunger: 0, condition: 100, deck: [], build: s.build, evolution: s.evolution, stage: { id: '1-1', diff: 'normal', run: runNo }, branch: { auto: false } });
          E.playExpedition(exp, { returnAfterLap: 1, absorb: 'absorb' });
          if (exp.endReason !== want) continue;
          g.recordExpedition(s, exp, Date.now());
          const root = document.querySelector('.bha-stage')?.parentElement ?? document.body;
          R.resultView(root, f, exp, () => {}, undefined, undefined, RI.rewardItemsOf(f, s, RI.expeditionRewardSpecs(exp, f)));
          return { seed, reason: exp.endReason, boss: exp.stage.boss, run: exp.stage.run, title: document.querySelector('.bha-result__title')?.textContent, runline: document.querySelector('.bha-result__runline')?.textContent, reason2: document.querySelector('.bha-result__reason')?.hidden };
        }
        return null;
      }, [runNo, want]);
      proof.facts[file] = fact;
      await wait(700);
      await page.screenshot({ path: path.join(OUT, file) }); proof.shots.push(file);
    }
    // 03 미로 전체 그림 (엔진 그대로, 디버그 그림)
    const svg = await page.evaluate(async () => {
      const M = await import('/src/engine/expedition/maze.ts');
      const D = await import('/src/data/maze/index.ts');
      const m = M.generateMaze(12345, { ...D.groundMazeSpec('outskirts'), goalKind: 'exit' }, M.mazeRules());
      const S = 44, col = { elite: '#d9534f', battle: '#8a8a8a', rest: '#5cb85c', treasure: '#e6c84f', event: '#5b9bd5', start: '#ffffff', exit: '#c9a6ff', path: '#3a3a3a', checkpoint: '#aaa' };
      let out = `<svg xmlns="http://www.w3.org/2000/svg" width="${m.width * S}" height="${m.height * S}" style="background:#151311">`;
      for (const c of Object.values(m.cells)) for (const n of c.next) { const t = m.cells[n]; out += `<line x1="${c.x * S + S / 2}" y1="${c.y * S + S / 2}" x2="${t.x * S + S / 2}" y2="${t.y * S + S / 2}" stroke="#666" stroke-width="3"/>`; }
      for (const c of Object.values(m.cells)) out += `<circle cx="${c.x * S + S / 2}" cy="${c.y * S + S / 2}" r="${c.kind === 'path' ? 5 : 11}" fill="${col[c.kind] ?? '#999'}"/>` + (c.next.length >= 2 ? `<circle cx="${c.x * S + S / 2}" cy="${c.y * S + S / 2}" r="15" fill="none" stroke="#fff" stroke-dasharray="3 3"/>` : '');
      const elites = Object.values(m.cells).filter((c) => c.kind === 'elite').length;
      return { svg: out + '</svg>', elites, forks: Object.values(m.cells).filter((c) => c.next.length >= 2).length, minElite: M.mazeKindRange(m, 'elite').min };
    });
    proof.facts.maze = { elites: svg.elites, forks: svg.forks, minElitePerRoute: svg.minElite };
    await page.setContent(`<body style="margin:0;background:#151311;color:#ddd;font:12px sans-serif"><div style="padding:4px">1-1 미로 (빨강 = 강적 · 흰 점선 = 갈림길 · 보라 = 끝방 · 흰 = 출발)</div>${svg.svg}</body>`);
    await page.setViewportSize({ width: 720, height: 470 });
    await page.screenshot({ path: path.join(OUT, '03-maze-1-1-elites.png') }); proof.shots.push('03-maze-1-1-elites.png');
  } finally {
    await browser.close(); srv.stop();
    fs.writeFileSync(path.join(OUT, 'proof.json'), JSON.stringify(proof, null, 2));
    console.log(JSON.stringify(proof, null, 2));
  }
})().catch((e) => { console.error(e); process.exit(1); });
