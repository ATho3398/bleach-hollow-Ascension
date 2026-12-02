// C.633 proof (GDD 6-17 v6.347 새 보물 상자 도트 · 6-12 v6.350 획득 보상 바둑판 2차): 1배 844×390.
// 01 상자 조우 — 새 상자(닫힘) · 02 때림 → 열림(뚜껑 젖힘 + 빛 그림) · 03 결과 바둑판 + 칸 옆 말풍선 · 04 대기 보상 창(골드·먹이 = 칸, 나머지 = 글 줄)
// 실행: node scripts/c633-proof.cjs [저장 폴더]
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('playwright');
const { startServer } = require('./c276-proof.cjs');

const OUT = path.resolve(process.argv[2] || path.join(__dirname, '..', 'docs/captures/c633'));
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
  const shot = async (page, name, ms = 0) => { if (ms) await wait(ms); await page.screenshot({ path: path.join(OUT, `${name}.png`) }); proof.shots.push(`${name}.png`); };
  const page = await browser.newPage(PC);
  page.on('pageerror', (e) => proof.errors.push(e.message));
  try {
    proof.checks.seed = await seed(page, srv.url, 'tutorial');
    const guide = page.locator('[data-tutorial="first-junction"]');
    for (let i = 0; i < 12 && !(await guide.count()); i++) {
      if (await page.locator('.bha-tut').count()) await page.getByRole('button', { name: /걷기 시작|다음|확인|알겠어요/ }).first().click({ timeout: 800 }).catch(() => {});
      await wait(500);
    }
    await guide.waitFor({ timeout: 8000 });
    await wait(1500);
    await guide.getByRole('button', { name: /알겠어요/ }).click({ timeout: 3000 });
    await wait(400);
    await page.locator('.bha-mazecard').first().click();
    // 01 상자 조우: 상자가 다가와 선 순간(때리기 전)
    await page.locator('.bha-ahead--chest.is-arrived').waitFor({ timeout: 8000 });
    proof.checks.arrived = await page.evaluate(() => ({ phase: window.__bhaExp?.phase, ev: window.__bhaExp?.eventPending?.event, walking: !!document.querySelector('.bha-walk.is-walking'), sheet: !!document.querySelector('.bha-lootsheet'), msg: document.querySelector('.bha-exp__msg')?.textContent ?? null }));
    await shot(page, '01-chest-closed');
    // 02 때림 → 열림
    await page.locator('.bha-ahead--chest.is-hit').waitFor({ timeout: 6000 });
    proof.checks.hit = await page.evaluate(() => ({ spark: document.querySelectorAll('.bha-walk .bha-pxfx[data-fx="hit-spark"]').length, strike: !!document.querySelector('.bha-walker.is-strike') }));
    await page.locator('.bha-ahead--chest.is-open').waitFor({ timeout: 6000 });
    await shot(page, '02-chest-open', 180);
    proof.checks.openSrc = await page.evaluate(() => document.querySelector('.bha-ahead--chest .bha-ahead__img')?.getAttribute('src'));
    proof.checks.opened = await page.evaluate(() => ({ hit: !!document.querySelector('.bha-ahead--chest.is-hit'), open: !!document.querySelector('.bha-ahead--chest.is-open'), sparkStill: document.querySelectorAll('.bha-walk .bha-pxfx').length }));
    // 03 결과 바둑판
    await page.locator('.bha-lootsheet').waitFor({ timeout: 6000 });
    await wait(700);
    proof.checks.grid = await page.evaluate(() => [...document.querySelectorAll('.bha-lootsheet .bha-rewards__cell')].map((c) => `${c.dataset.reward}|${c.getAttribute('aria-label')}`));
    // 03 결과 바둑판 + 칸 옆 말풍선
    await page.locator('.bha-lootsheet .bha-rewards__cell').first().click();
    await page.locator('[data-reward-tip]').waitFor({ timeout: 4000 });
    await wait(300);
    proof.checks.tip = await page.evaluate(() => document.querySelector('[data-reward-tip]')?.textContent?.replace(/\s+/g, ' ') ?? null);
    await shot(page, '03-loot-grid-bubble');
    await page.mouse.click(40, 40);
    await wait(300);
    await page.locator('.bha-lootsheet').getByRole('button', { name: '확인' }).click({ timeout: 3000 });
    await wait(500);
    proof.checks.after = await page.evaluate(() => ({ phase: window.__bhaExp?.phase, supplies: window.__bhaExp?.branch?.supplies ?? null, msg: document.querySelector('.bha-exp__msg')?.textContent ?? null, sheet: !!document.querySelector('.bha-lootsheet') }));
    // 04 대기 보상 창
    proof.checks.idle = await page.evaluate(async () => {
      const g = await import('/src/game.ts');
      const iv = await import('/src/ui/idleView.ts');
      const fa = await import('/src/data/factions/index.ts');
      const s = g.newSaveData('hollow', Date.now());
      s.idlePending = { from: Date.now() - 6 * 3600e3, hours: 6, activeHours: 6 };
      iv.showIdlePanel(s, fa.getFaction('hollow'), () => null);
      return [...document.querySelectorAll('.bha-idlebox .bha-rewards__cell')].map((c) => c.getAttribute('aria-label'));
    });
    await wait(700);
    await shot(page, '04-idle-reward-grid');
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
