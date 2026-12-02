// C.624 proof (GDD 13-5 v6.335 튜토리얼 보상 = 노란 알림으로 보이고 준다): 1배 844×390.
// 01 구급상자 사용 → '빈사가 풀렸다!' 카드 (가방에 보상 없음) · 02 [다음] → 노란 알림 '빈사 치료 보상 — …' (그때 지급)
// 03 첫 끼니 먹임 → 결과 카드 '배가 든든해졌다.' (일반 먹이 그대로) · 04 [다음] → 노란 알림 '첫 식사 보상 — 모든 일반 먹이 +3' (그때 지급)
// 실행: node scripts/c624-proof.cjs [저장 폴더]
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('playwright');
const { startServer } = require('./c276-proof.cjs');

const OUT = path.resolve(process.argv[2] || path.join(__dirname, '..', 'docs/captures/c624'));
const PC = { viewport: { width: 844, height: 390 }, deviceScaleFactor: 1 };
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

/** mode: 'dying' = 튜토리얼 귀환 직후(빈사) · 'feed' = 빈사 치료 → 온천 뒤 먹이 안내 차례 */
async function seed(page, url, mode) {
  await page.goto(`${url}?test=1`);
  await page.evaluate(() => localStorage.clear());
  const info = await page.evaluate(async ({ mode }) => {
    const g = await import('/src/game.ts');
    const slots = await import('/src/saveSlots.ts');
    const tm = await import('/src/engine/testMode.ts');
    const E = await import('/src/engine/expedition/index.ts');
    const R = await import('/src/recoverTutorial.ts');
    const store = tm.testStorage(localStorage);
    const now = Date.now();
    const s = g.newSaveData('hollow', now);
    s.name = '호영';
    s.gender = 'male';
    s.help.tutorialSeen = true;
    const exp = E.createExpedition({ factionId: 'hollow', seed: 7, runId: 1, hunger: s.nest.hunger, condition: s.nest.condition, deck: [], build: s.build, evolution: s.evolution, tutorial: true, branch: { dungeon: 'tutorial' } });
    for (let k = 0; k < 60 && exp.phase !== 'ended'; k++) {
      if (exp.phase === 'moving') { const ch = E.branchChoices(exp); if (ch.length) E.enterBranchNode(exp, ch[0]); else E.advance(exp); }
      else if (exp.phase === 'battle') { const b = E.startBattle(exp); b.enemy.hp = 0; b.status = 'won'; E.finishBattle(exp, b); }
      else if (exp.phase === 'absorb') E.chooseAbsorb(exp, null);
      else if (exp.phase === 'event') E.resolveEvent(exp, null);
    }
    g.recordExpedition(s, exp, now);
    g.claimTutorialGoals(s, now);
    if (mode === 'feed') {
      R.recoverCure(s, now);
      R.recoverSpa(s, now);
    }
    slots.writeSlotSave(store, s, 1);
    slots.touchSlot(store, 1, now);
    return { step: R.recoverStep(s) };
  }, { mode });
  await page.goto(`${url}?test=1`);
  await wait(1500);
  const cont = page.getByRole('button', { name: '이어하기' });
  if (await cont.count()) await cont.click({ timeout: 5000 });
  await wait(2500);
  return info;
}

/** 지금 열린 슬롯 세이브의 물건·먹이 개수 */
const bag = (page) => page.evaluate(async () => {
  const slots = await import('/src/saveSlots.ts');
  const g = await import('/src/game.ts');
  const tm = await import('/src/engine/testMode.ts');
  const s = g.loadSave(tm.testStorage(localStorage), slots.slotKey(1));
  const pick = (o, ids) => Object.fromEntries(ids.map((k) => [k, o[k] ?? 0]));
  return {
    items: pick(s.shared.items, ['med-cure', 'med-iv', 'med-energy', 'heal-patch', 'battle-potion', 'heal-salve']),
    food: Object.fromEntries(Object.entries(s.shared.food).filter(([, n]) => n > 0)),
  };
});
const toastText = (page) => page.evaluate(() => [...document.querySelectorAll('.bha-toast')].map((t) => t.textContent.trim()));
const cardText = (page) => page.evaluate(() => document.querySelector('.bha-tut__body')?.textContent.trim() ?? null);

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const srv = await startServer();
  const browser = await chromium.launch();
  const proof = { shots: [], errors: [], checks: {} };
  const shot = async (page, name, ms = 300) => { await wait(ms); await page.screenshot({ path: path.join(OUT, `${name}.png`) }); proof.shots.push(`${name}.png`); };
  const scene = async (name, mode, fn) => {
    const page = await browser.newPage(PC);
    page.on('pageerror', (e) => proof.errors.push(`${name}: ${e.message}`));
    try {
      proof.checks[`${name}-seed`] = await seed(page, srv.url, mode);
      await fn(page);
    } catch (err) {
      proof.errors.push(`${name}: ${String(err && err.message || err)}`);
    }
    await page.close();
  };
  try {
    await scene('cure', 'dying', async (page) => {
      await wait(800);
      await page.locator('.bha-prop--chest').first().click({ timeout: 3000 });
      await wait(1200);
      await page.locator('[data-item="med-cure"]').first().click({ timeout: 3000 });
      await wait(700);
      await page.locator('.bha-itemdialog [data-act="use"]').first().click({ timeout: 3000 });
      await wait(1500);
      proof.checks.cureCard = await cardText(page);
      proof.checks.cureBagBefore = await bag(page);
      await shot(page, '01-cure-card');
      await page.getByRole('button', { name: /다음/ }).first().click({ timeout: 3000 });
      await wait(450);
      proof.checks.cureToast = await toastText(page);
      proof.checks.cureBagAfter = await bag(page);
      await shot(page, '02-cure-reward-toast', 50);
      await wait(3200);
      proof.checks.cureNextCard = await page.evaluate(() => document.querySelector('.bha-tut__title')?.textContent.trim() ?? null); // 알림이 사라진 뒤 다음 카드(온천)
    });
    await scene('feed', 'feed', async (page) => {
      await wait(1500);
      await page.getByRole('button', { name: /다음/ }).first().click({ timeout: 3000 }); // 배부름 카드
      await wait(800);
      await page.locator('.bha-homedock__carebtn--feed').first().click({ timeout: 3000 });
      await wait(800);
      await page.locator('.bha-homedock__food[data-food="tutorial"]').first().click({ timeout: 3000 });
      await wait(3000); // 먹는 연출 뒤 결과 카드
      proof.checks.feedCard = await cardText(page);
      proof.checks.feedBagBefore = await bag(page);
      await shot(page, '03-feed-card');
      await page.getByRole('button', { name: /다음/ }).first().click({ timeout: 3000 });
      await wait(450);
      proof.checks.feedToast = await toastText(page);
      proof.checks.feedBagAfter = await bag(page);
      await shot(page, '04-first-meal-toast', 50);
      await wait(3200);
      proof.checks.feedNextCard = await page.evaluate(() => document.querySelector('.bha-tut__title')?.textContent.trim() ?? null); // 알림이 사라진 뒤 '다음 할 일'
    });
  } catch (err) {
    proof.errors.push(String(err && err.stack || err));
  } finally {
    fs.writeFileSync(path.join(OUT, 'proof.json'), JSON.stringify(proof, null, 2));
    console.log(JSON.stringify(proof, null, 2));
    await browser.close();
    srv.stop?.();
    process.exit(0);
  }
})();
