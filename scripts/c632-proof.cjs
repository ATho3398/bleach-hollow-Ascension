// C.632 proof (GDD 6-12 v6.350 공용 '획득 보상' 바둑판 · 6-17 v6.347 보물 상자): 1배 844×390.
// 01 모험 결산(귀환) — 모험 요약 맨 위 획득 보상 바둑판(골드·먹이·타일·장비·펫·수련권) · 02 칸 눌러 옆 말풍선 상세(장비 = 등급 테두리)
// 03 보물 상자 결과 = 같은 바둑판(튜토리얼 미로 보물 방, 칸 눌러 말풍선) · 04 특수던전 결과(요일던전 ★3 클리어) = 같은 바둑판
// 결산·특수던전 화면은 실제 모험·전투 대신 게임 안에서 결과 화면 함수를 그대로 부른다(얻은 것은 시험 값). 보물 상자는 실제 원정 흐름
// 실행: node scripts/c632-proof.cjs [저장 폴더]
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('playwright');
const { startServer } = require('./c276-proof.cjs');

const OUT = path.resolve(process.argv[2] || path.join(__dirname, '..', 'docs/captures/c632'));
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
  const proof = { shots: [], errors: [], checks: {} };
  const shot = async (page, name) => { await page.screenshot({ path: path.join(OUT, `${name}.png`) }); proof.shots.push(`${name}.png`); };
  try {
    // 01·02 모험 결산
    {
      const page = await browser.newPage(PC);
      page.on('pageerror', (e) => proof.errors.push(`A: ${e.message.slice(0, 200)}`));
      await page.clock.setFixedTime(new Date(TUE));
      await seedHome(page, srv.url);
      proof.checks.result = await page.evaluate(async () => {
        const g = await import('/src/game.ts');
        const E = await import('/src/engine/expedition/index.ts');
        const fa = await import('/src/data/factions/index.ts');
        const { resultView } = await import('/src/ui/resultView.ts');
        const R = await import('/src/ui/rewardItems.ts');
        const s = g.loadSave(localStorage);
        const f = fa.getFaction('hollow');
        const exp = E.createExpedition({ factionId: 'hollow', seed: 5, runId: 9, hunger: 30, condition: 90, deck: [], build: s.build, evolution: s.evolution, difficulty: 3 });
        exp.phase = 'ended'; exp.outcome = 'returned'; exp.endReason = 'returned'; exp.lap = 2; exp.lapsCompleted = 2;
        exp.goldLoot = [{ amount: 180, lap: 1 }, { amount: 145, lap: 2 }];
        exp.foodLoot = [{ food: 'sushi', lap: 1 }, { food: 'sushi', lap: 2 }, { food: 'roast', lap: 2 }];
        exp.acquired = [{ tileId: 'prey-nest-a', lap: 1 }, { tileId: 'rest-a', lap: 2 }];
        exp.permTile = 'env-training';
        exp.gearFinds = [
          { roll: { kind: 'armor', grade: 'epic', star: 3, stats: { hp: 40, def: 6 }, special: null }, lap: 1, from: 'elite' },
          { roll: { kind: 'shoes', grade: 'rare', star: 3, stats: { aspd: 4 }, special: null }, lap: 2, from: 'normal' },
        ];
        exp.petFinds = [{ petId: 'pet-kon', lap: 2 }];
        exp.ticketFinds = [{ lap: 2, from: 'elite', enemyId: 'x' }];
        const root = document.querySelector('.bha-lcd__view') ?? document.getElementById('app');
        root.replaceChildren();
        resultView(root, f, exp, () => {}, { newTraits: 0, evolvedTo: null, newTitles: [] }, undefined, R.rewardItemsOf(f, s, R.expeditionRewardSpecs(exp, f)));
        return [...document.querySelectorAll('.bha-rewards__cell')].map((c) => c.getAttribute('aria-label'));
      });
      await wait(900);
      await shot(page, '01-result-reward-grid');
      await page.locator('.bha-rewards__cell[data-reward^="gear:armor"]').click();
      await page.locator('[data-reward-tip]').waitFor({ timeout: 3000 });
      await wait(250);
      proof.checks.tip = await page.evaluate(() => document.querySelector('[data-reward-tip]')?.textContent?.replace(/\s+/g, ' ') ?? null);
      await shot(page, '02-result-cell-detail');
      // 밖 누르면 닫힘
      await page.mouse.click(60, 60); await wait(200);
      proof.checks.tipClosed = await page.evaluate(() => !document.querySelector('[data-reward-tip]'));
      await page.close();
    }
    // 03 보물 상자
    {
      const page = await browser.newPage(PC);
      page.on('pageerror', (e) => proof.errors.push(`B: ${e.message.slice(0, 200)}`));
      await page.goto(`${srv.url}?test=1`);
      await page.evaluate(() => localStorage.clear());
      await page.evaluate(async () => {
        const g = await import('/src/game.ts');
        const slots = await import('/src/saveSlots.ts');
        const tm = await import('/src/engine/testMode.ts');
        const E = await import('/src/engine/expedition/index.ts');
        const store = tm.testStorage(localStorage);
        const now = Date.now();
        const s = g.newSaveData('hollow', now);
        s.name = '호영'; s.gender = 'male'; s.help.tutorialSeen = true;
        const exp = E.createExpedition({ factionId: 'hollow', seed: 7, runId: 1, hunger: s.nest.hunger, condition: s.nest.condition, deck: [], build: s.build, evolution: s.evolution, tutorial: true, branch: { dungeon: 'tutorial' } });
        for (let k = 0; k < 10 && exp.phase === 'moving' && E.branchChoices(exp).length === 0; k++) E.advance(exp);
        E.enterBranchNode(exp, E.branchChoices(exp)[0]); // 갈림길 다음 칸 = 보물 방 (이벤트 단계로 저장 → 화면이 상자 조우부터)
        s.activeExpedition = E.serializeExpedition(exp, 1);
        s.lastScreen = 'expedition';
        slots.writeSlotSave(store, s, 1);
        slots.touchSlot(store, 1, now);
      });
      await page.goto(`${srv.url}?test=1`); await wait(1500);
      const cont = page.getByRole('button', { name: '이어하기' });
      if (await cont.count()) await cont.click({ timeout: 5000 });
      await page.locator('.bha-lootsheet').waitFor({ timeout: 15000 });
      await wait(700);
      await page.locator('.bha-lootsheet .bha-rewards__cell').first().click();
      await page.locator('[data-reward-tip]').waitFor({ timeout: 3000 });
      await wait(250);
      proof.checks.chest = await page.evaluate(() => ({ cells: [...document.querySelectorAll('.bha-lootsheet .bha-rewards__cell')].map((c) => c.getAttribute('aria-label')), tip: document.querySelector('[data-reward-tip]')?.textContent?.replace(/\s+/g, ' ') ?? null }));
      await shot(page, '03-chest-reward-grid');
      await page.close();
    }
    // 04 특수던전 결과
    {
      const page = await browser.newPage(PC);
      page.on('pageerror', (e) => proof.errors.push(`C: ${e.message.slice(0, 200)}`));
      await page.clock.setFixedTime(new Date(TUE));
      await seedHome(page, srv.url);
      proof.checks.special = await page.evaluate(async () => {
        const g = await import('/src/game.ts');
        const v = await import('/src/ui/specialDungeonView.ts');
        const fa = await import('/src/data/factions/index.ts');
        const s = g.loadSave(localStorage);
        const fake = (i) => ({ status: 'won', lossReason: null, tick: 140 + i * 37, enemy: { def: { id: 'e' + i } }, player: { hp: 60, maxHp: 100 }, params: { playerStartHpFraction: 1, tickSeconds: 0.1 } });
        const run = { mode: 'daily', target: 'gearMat', star: 3, battles: [fake(0), fake(1), fake(2)], total: 3, quit: false };
        const res = g.settleSpecialRun(s, run, Date.now());
        res.gold = 260; res.materials = { shard: 3 }; // 시험 값: 칸 종류를 넓혀 보인다
        const root = document.getElementById('app');
        root.replaceChildren();
        v.specialResultView(root, fa.getFaction('hollow'), s, { ...run, name: '장비 재료 던전' }, res, { onBack: () => {} });
        return [...document.querySelectorAll('.bha-rewards__cell')].map((c) => c.getAttribute('aria-label'));
      });
      await wait(900);
      await shot(page, '04-special-result-grid');
      await page.close();
    }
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
