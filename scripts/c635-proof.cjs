// C.635 proof (확인 창 넘침 고침): 1배 844×390. 바둑판이 든 확인 창 셋 — 버튼 줄이 늘 창 안에 보이는지 잰다(checks.fit).
// 01 대기 보상 창(골드·먹이 칸 + 글 한 줄) · 02 도중 귀환 카드(칸 많은 경우 — 내용 칸 스크롤) · 03 타일 뽑기
// 실행: node scripts/c635-proof.cjs [저장 폴더]
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('playwright');
const { startServer } = require('./c276-proof.cjs');

const OUT = path.resolve(process.argv[2] || path.join(__dirname, '..', 'docs/captures/c635'));
const PC = { viewport: { width: 844, height: 390 }, deviceScaleFactor: 1 };
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const TUE = Date.UTC(2026, 11, 1, 3); // KST 화요일 낮 — 요일던전 장비 재료

async function seedHome(page, url) {
  await page.goto(url); await wait(600);
  await page.evaluate(async () => {
    localStorage.clear();
    const g = await import('/src/game.ts');
    const tut = await import('/src/engine/tutorial.ts');
    const s = g.newSaveData('hollow', Date.now());
    s.name = '시험'; s.gender = 'male'; s.help.tutorialSeen = true; s.lastSeenAt = Date.now();
    for (const id of tut.GUIDE_IDS) s.help.guides[id] = 'done';
    s.evolution.tierIndex = 2; s.evolution.formHistory = ['t2:base', 't3:fire']; s.evolution.formId = 't3:fire';
    s.difficulty.unlocked = 3; s.tower.best = 1;
    for (const id of ['tiles', 'gear', 'battleItem', 'instinct', 'rankBattle', 'pet']) s.shared.unlocks[id] = 0;
    s.shared.food.sushi = 2; s.shared.tradeCoins = 1200;
    s.hogyoku.tabNotice = false; s.trackNotice = null;
    g.writeSave(localStorage, s);
  });
  await page.goto(url); await wait(1200);
  await page.getByRole('button', { name: /이어하기/ }).first().click({ timeout: 5000 }); await wait(1800);
}

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const srv = await startServer();
  const browser = await chromium.launch();
  const proof = { shots: [], errors: [], checks: { fit: {} } };
  const shot = async (page, name) => { await page.screenshot({ path: path.join(OUT, `${name}.png`) }); proof.shots.push(`${name}.png`); };
  const fit = (page) => page.evaluate(() => {
    const m = [...document.querySelectorAll('.bha-confirm .bha-modal')].at(-1);
    const a = m?.querySelector('.bha-modal__actions');
    if (!m || !a) return null;
    const mr = m.getBoundingClientRect(); const ar = a.getBoundingClientRect();
    return { actionsInside: ar.bottom <= mr.bottom + 0.5 && ar.top >= mr.top, actionsOnScreen: ar.bottom <= innerHeight + 0.5, modalH: Math.round(mr.height), scrolls: (() => { const c = m.querySelector('.bha-modal__content'); return c ? c.scrollHeight > c.clientHeight + 1 : null; })() };
  });
  const close = (page) => page.evaluate(() => document.querySelectorAll('.bha-overlay').forEach((n) => n.remove()));
  try {
    const page = await browser.newPage(PC);
    page.on('pageerror', (e) => proof.errors.push(e.message.slice(0, 200)));
    await page.clock.setFixedTime(new Date(TUE));
    await seedHome(page, srv.url);
    await close(page);
    // 01 대기 보상
    await page.evaluate(async () => {
      const g = await import('/src/game.ts');
      const iv = await import('/src/ui/idleView.ts');
      const fa = await import('/src/data/factions/index.ts');
      const s = g.newSaveData('hollow', Date.now());
      s.idlePending = { from: Date.now() - 6 * 3600e3, hours: 6, activeHours: 6 };
      iv.showIdlePanel(s, fa.getFaction('hollow'), () => null);
    });
    await wait(800);
    proof.checks.fit.idle = await fit(page);
    await shot(page, '01-idle-panel');
    await close(page);
    // 02 도중 귀환 카드 (칸 많음)
    await page.evaluate(async () => {
      const g = await import('/src/game.ts');
      const E = await import('/src/engine/expedition/index.ts');
      const fa = await import('/src/data/factions/index.ts');
      const { confirmDialog } = await import('/src/ui/confirmDialog.ts');
      const { rewardGrid } = await import('/src/ui/bha/rewardGrid.ts');
      const R = await import('/src/ui/rewardItems.ts');
      const { abortSummaryLine } = await import('/src/ui/resultView.ts');
      const s = g.loadSave(localStorage);
      const f = fa.getFaction('hollow');
      const exp = E.createExpedition({ factionId: 'hollow', seed: 5, runId: 9, hunger: 30, condition: 90, deck: [], build: s.build, evolution: s.evolution, difficulty: 3 });
      Object.assign(exp, { phase: 'ended', outcome: 'returned', endReason: 'abort', lap: 3, lapsCompleted: 2 });
      exp.goldLoot = [{ amount: 420, lap: 1 }];
      exp.foodLoot = ['sushi', 'roast', 'hearty', 'fizz', 'mushroom', 'basic'].map((food) => ({ food, lap: 1 }));
      exp.acquired = ['prey-nest-a', 'rest-a', 'elite-den-a', 'env-fog'].map((tileId) => ({ tileId, lap: 1 }));
      exp.gearFinds = [{ roll: { kind: 'armor', grade: 'epic', star: 3, stats: { hp: 40 }, special: null }, lap: 1, from: 'elite' }, { roll: { kind: 'shoes', grade: 'rare', star: 3, stats: { aspd: 4 }, special: null }, lap: 2, from: 'normal' }];
      exp.petFinds = [{ petId: 'pet-kon', lap: 2 }];
      exp.ticketFinds = [{ lap: 2, from: 'elite', enemyId: 'x' }];
      confirmDialog({ title: '귀환했다', body: abortSummaryLine(exp, f), content: rewardGrid(R.rewardItemsOf(f, s, R.expeditionRewardSpecs(exp, f))), yes: '확인', single: true, onYes: () => {} });
    });
    await wait(900);
    proof.checks.fit.abort = await fit(page);
    await shot(page, '02-abort-card-many');
    await close(page);
    // 03 타일 뽑기
    await page.evaluate(async () => {
      const gv = await import('/src/ui/guideView.ts');
      const fa = await import('/src/data/factions/index.ts');
      gv.tileDrawCard(fa.getFaction('hollow'), 'env-training', 2, () => {});
    });
    await wait(2600);
    proof.checks.fit.tileDraw = await page.evaluate(() => {
      const m = [...document.querySelectorAll('.bha-overlay .bha-modal')].at(-1);
      const a = m?.querySelector('.bha-modal__actions');
      if (!m || !a) return null;
      const mr = m.getBoundingClientRect(); const ar = a.getBoundingClientRect();
      return { actionsInside: ar.bottom <= mr.bottom + 0.5, actionsOnScreen: ar.bottom <= innerHeight + 0.5 };
    });
    await shot(page, '03-tile-draw');
    await page.close();
  } catch (e) {
    proof.errors.push(String((e && e.stack) || e).slice(0, 600));
  } finally {
    fs.writeFileSync(path.join(OUT, 'proof.json'), JSON.stringify(proof, null, 2));
    console.log(JSON.stringify(proof, null, 2));
    await browser.close();
    srv.stop();
    process.exit(0);
  }
})();
