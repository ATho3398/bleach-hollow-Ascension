// C.917 드랍 골드 롤백 캡처 (1배, 가로 844×390 · 세로 터치 384×796): 1-1 노멀 모험 결과 화면(획득 골드 = 옛 값 39)
// 실행: node scripts/c917-proof.cjs → docs/captures/c917/
const path = require('node:path');
const fs = require('node:fs');
const { chromium } = require('playwright');
const { startServer } = require('./c276-proof.cjs');
const OUT = path.resolve(__dirname, '../docs/captures/c917');
fs.mkdirSync(OUT, { recursive: true });
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const VPS = [['land', { viewport: { width: 844, height: 390 }, deviceScaleFactor: 1 }], ['port', { viewport: { width: 384, height: 796 }, deviceScaleFactor: 1, isMobile: true, hasTouch: true }]];
(async () => {
  const srv = await startServer();
  const browser = await chromium.launch();
  const facts = {}; const errors = [];
  try {
    for (const [ori, opt] of VPS) {
      const ctx = await browser.newContext(opt);
      const page = await ctx.newPage();
      page.on('pageerror', (e) => errors.push(`${ori}: ${e.message}`));
      await page.goto(srv.url); await wait(1500);
      facts[ori] = await page.evaluate(async () => {
        const E = await import('/src/engine/expedition/index.ts');
        const G = await import('/src/game.ts');
        const R = await import('/src/ui/resultView.ts');
        const F = await import('/src/data/factions/index.ts');
        const RI = await import('/src/ui/rewardItems.ts');
        const s = G.newSaveData('hollow', Date.now());
        const exp = E.createExpedition({ factionId: 'hollow', seed: 5000, runId: 1, hunger: 0, condition: 100, deck: [], build: s.build, evolution: s.evolution, stage: { id: '1-1', diff: 'normal' }, branch: { auto: true } });
        E.playExpedition(exp, { returnAfterLap: 1, absorb: 'absorb', absorbWanted: () => true });
        const lcd = document.querySelector('.bha-lcd') ?? document.body;
        const root = lcd.querySelector('.bha-lcd__view') ?? lcd;
        const fac = F.getFaction('hollow');
        R.resultView(root, fac, exp, () => {}, { newTraits: 0, evolvedTo: null, evolveGate: null, newTitles: [] }, undefined, RI.rewardItemsOf(fac, s, RI.expeditionRewardSpecs(exp, fac)));
        return { end: exp.endReason, gold: (exp.goldLoot ?? []).reduce((a, g) => a + g.amount, 0), goldAvailable: E.goldAvailable(exp) };
      });
      await wait(700);
      await page.screenshot({ path: path.join(OUT, `${ori}-result-gold.png`) });
      await ctx.close();
    }
  } finally { await browser.close(); srv.stop?.(); }
  fs.writeFileSync(path.join(OUT, 'measure.json'), JSON.stringify({ facts, errors }, null, 2));
  console.log(JSON.stringify({ facts, errors }));
})();
