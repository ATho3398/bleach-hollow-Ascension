// C.617 proof (GDD 13-2 v6.333 튜토리얼 갈림길 안내 + 보물 방): 1배 844×390.
// 01 튜토리얼 갈림길 안내 카드(사용자 문구) · 02 안내를 닫은 뒤 갈림길 카드 2장 · 03 갈림길 바로 다음 칸 보물 방 창(구급상자 1개 · 첫 끼니 1개)
// 실행: node scripts/c617-proof.cjs [저장 폴더]
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('playwright');
const { startServer } = require('./c276-proof.cjs');

const OUT = path.resolve(process.argv[2] || path.join(__dirname, '..', 'docs/captures/c617'));
const PC = { viewport: { width: 844, height: 390 }, deviceScaleFactor: 1 };
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const TILES = { 'prey-nest-a': 2, 'elite-den-a': 1, 'rest-a': 1, 'env-fog': 1, 'env-training': 1, echo: 1 };

/** mode: 'plan' = 2단계 몸·타일 · 'tutorial' = 첫 모험 튜토리얼 미로 갈림길 · 'feed' = 튜토리얼 귀환 → 빈사 치료 → 온천 → 먹이 안내 차례 */
async function seed(page, url, mode) {
  await page.goto(`${url}?test=1`);
  await page.evaluate(() => localStorage.clear());
  const info = await page.evaluate(async ({ TILES, mode }) => {
    const g = await import('/src/game.ts');
    const slots = await import('/src/saveSlots.ts');
    const tut = await import('/src/engine/tutorial.ts');
    const tm = await import('/src/engine/testMode.ts');
    const E = await import('/src/engine/expedition/index.ts');
    const R = await import('/src/recoverTutorial.ts');
    const store = tm.testStorage(localStorage);
    const now = Date.now();
    const s = g.newSaveData('hollow', now);
    s.name = '호영';
    s.gender = 'male';
    let out = null;
    if (mode === 'plan') {
      s.help.tutorialSeen = true;
      for (const id of tut.GUIDE_IDS) s.help.guides[id] = 'done';
      s.evolution.tierIndex = 1;
      s.tiles.unlocked = true;
      s.tiles.collection = { ...TILES };
    } else if (mode === 'tutorial') {
      s.help.tutorialSeen = true;
      const exp = E.createExpedition({ factionId: 'hollow', seed: 7, runId: 1, hunger: s.nest.hunger, condition: s.nest.condition, deck: [], build: s.build, evolution: s.evolution, tutorial: true, branch: { dungeon: 'tutorial' } });
      for (let k = 0; k < 10 && exp.phase === 'moving' && E.branchChoices(exp).length === 0; k++) E.advance(exp);
      s.activeExpedition = E.serializeExpedition(exp, 1);
      s.lastScreen = 'expedition';
      out = { at: exp.branch.at, cards: E.branchChoices(exp).length };
    } else {
      s.help.tutorialSeen = true;
      const exp = E.createExpedition({ factionId: 'hollow', seed: 7, runId: 1, hunger: s.nest.hunger, condition: s.nest.condition, deck: [], build: s.build, evolution: s.evolution, tutorial: true, branch: { dungeon: 'tutorial' } });
      for (let k = 0; k < 40 && exp.phase !== 'ended'; k++) {
        if (exp.phase === 'moving') { const ch = E.branchChoices(exp); if (ch.length) E.enterBranchNode(exp, ch[0]); else E.advance(exp); }
        else if (exp.phase === 'battle') { const b = E.startBattle(exp); b.enemy.hp = 0; b.status = 'won'; E.finishBattle(exp, b); }
        else if (exp.phase === 'absorb') E.chooseAbsorb(exp, null);
      }
      g.recordExpedition(s, exp, now);
      g.claimTutorialGoals(s, now);
      R.recoverCure(s, now);
      R.recoverSpa(s, now);
      out = { step: R.recoverStep(s), food: Object.fromEntries(Object.entries(s.shared.food).filter(([, n]) => n > 0)), gold: s.shared.tradeCoins };
    }
    slots.writeSlotSave(store, s, 1);
    slots.touchSlot(store, 1, now);
    return out;
  }, { TILES, mode });
  await page.goto(`${url}?test=1`);
  await wait(1500);
  const cont = page.getByRole('button', { name: '이어하기' });
  if (await cont.count()) await cont.click({ timeout: 5000 });
  await wait(2500);
  return info;
}

async function toDepart(page) {
  for (let t = 0; t < 12; t++) {
    if (await page.locator('[data-screen="expedition-plan"]').count()) return true;
    await page.getByRole('button', { name: /건너뛰기/ }).first().click({ timeout: 300 }).catch(() => {});
    await wait(300);
    await page.locator('.bha-prop--outside, .bha-worldmap [data-place="adventure"]').first().click({ timeout: 2000 }).catch(() => {});
    await wait(900);
    await page.getByRole('button', { name: /^(확인|나간다)$/ }).first().click({ timeout: 300 }).catch(() => {});
  }
  return false;
}

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const srv = await startServer();
  const browser = await chromium.launch();
  const proof = { shots: [], errors: [], checks: {} };
  const shot = async (page, name, ms = 300) => { await wait(ms); await page.screenshot({ path: path.join(OUT, `${name}.png`) }); proof.shots.push(`${name}.png`); };
  const page = await browser.newPage(PC);
  page.on('pageerror', (e) => proof.errors.push(e.message));
  try {
    proof.checks.seed = await seed(page, srv.url, 'tutorial');
    const guide = page.locator('[data-tutorial="first-junction"]');
    // 원정 시작 때 다른 안내가 먼저 떠 있으면 넘긴다 — 갈림길 안내가 뜨면 멈춘다
    for (let i = 0; i < 12 && !(await guide.count()); i++) {
      if (await page.locator('.bha-tut').count()) await page.getByRole('button', { name: /걷기 시작|다음|확인|알겠어요/ }).first().click({ timeout: 800 }).catch(() => {});
      await wait(500);
    }
    await guide.waitFor({ timeout: 8000 });
    proof.checks.guide = await page.evaluate(() => ({
      text: document.querySelector('[data-tutorial="first-junction"] .bha-tut__card')?.textContent ?? null,
      cards: document.querySelectorAll('.bha-mazecard').length,
      steps: window.__bhaExp?.branch?.visited?.length ?? null,
    }));
    await shot(page, '01-junction-guide', 600);
    await wait(1500); // 안내 [알겠어요] 누름 막힘 시간
    await guide.getByRole('button', { name: /알겠어요/ }).click({ timeout: 3000 });
    await wait(500);
    proof.checks.afterGuide = await page.evaluate(() => ({ guide: !!document.querySelector('[data-tutorial="first-junction"]'), cards: document.querySelectorAll('.bha-mazecard').length, steps: window.__bhaExp?.branch?.visited?.length ?? null }));
    await shot(page, '02-junction-cards');
    await page.locator('.bha-mazecard').first().click();
    await page.locator('[data-event="treasure"]').waitFor({ timeout: 8000 });
    proof.checks.treasure = await page.evaluate(() => ({
      loot: document.querySelector('[data-event="treasure"] .bha-event__loot')?.textContent ?? null,
      cell: window.__bhaExp?.branch?.at ?? null,
      pending: window.__bhaExp?.eventPending?.treasure ?? null,
    }));
    await shot(page, '03-treasure-room', 600);
    await page.locator('[data-event="treasure"]').getByRole('button', { name: '챙긴다' }).click({ timeout: 3000 });
    await wait(400);
    proof.checks.afterTake = await page.evaluate(() => ({ supplies: window.__bhaExp?.branch?.supplies ?? null, msg: document.querySelector('.bha-exp__msg')?.textContent ?? null, phase: window.__bhaExp?.phase ?? null }));
  } catch (err) {
    proof.errors.push(String((err && err.stack) || err).slice(0, 600));
  } finally {
    await browser.close();
    srv.stop?.();
  }
  fs.writeFileSync(path.join(OUT, 'proof.json'), JSON.stringify(proof, null, 2));
  console.log(JSON.stringify(proof, null, 2));
  process.exit(0);
})();
