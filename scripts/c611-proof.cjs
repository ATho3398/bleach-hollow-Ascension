// C.611 proof (GDD 6-17 v6.314 타일 소모품 · 13-2 v6.313 튜토리얼 미로 · 5-8 v6.317 튜토리얼 먹이): 1배 844×390.
// 01 모험 준비 타일(출발하면 사라짐) · 02 튜토리얼 갈림길 카드 2장(힌트 없음·자동 없음) · 03 튜토리얼 보급 칸 획득 한 줄 · 04 먹이 안내 시점 방 먹이 줄(첫 끼니 + 빈사 치료 보상 간식)
// 실행: node scripts/c611-proof.cjs [저장 폴더]
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('playwright');
const { startServer } = require('./c276-proof.cjs');

const OUT = path.resolve(process.argv[2] || path.join(__dirname, '..', 'docs/captures/c611'));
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
    await scene('01', 'plan', async (page) => {
      if (!(await toDepart(page))) throw new Error('모험 준비 화면에 못 감');
      proof.checks.pick = await page.evaluate(() => ({
        head: document.querySelector('[data-branch-pick] .bha-plan__sub')?.textContent ?? null,
        chips: [...document.querySelectorAll('[data-branch-pick] .bha-bmappick__chip')].map((c) => c.dataset.tile),
      }));
      await shot(page, '01-depart-tile-consumable');
    });
    await scene('02', 'tutorial', async (page) => {
      for (let i = 0; i < 6 && (await page.locator('.bha-tut, [data-guide]').count()); i++) { await page.getByRole('button', { name: /걷기 시작|다음|확인/ }).first().click({ timeout: 800 }).catch(() => {}); await wait(400); }
      await page.locator('.bha-mazecard').first().waitFor({ timeout: 8000 });
      proof.checks.tutCards = await page.evaluate(() => ({
        cards: [...document.querySelectorAll('.bha-mazecard')].map((c) => `${c.dataset.dir}:${c.querySelector('.bha-mazecard__hint')?.textContent ?? '-'}:${c.querySelector('.bha-mazecard__goal') ? '쪽' : '-'}`),
        auto: !!document.querySelector('.bha-mazesheet [data-branch-auto]'),
      }));
      await shot(page, '02-tutorial-junction');
      await page.locator('.bha-mazecard').first().click();
      for (let i = 0; i < 20; i++) {
        const t = await page.locator('.bha-exp__msg').textContent().catch(() => '');
        if (/얻었다/.test(t || '')) break;
        await wait(200);
      }
      proof.checks.supplyMsg = await page.locator('.bha-exp__msg').textContent().catch(() => null);
      await shot(page, '03-tutorial-supply', 100);
    });
    await scene('04', 'feed', async (page) => {
      await wait(1500);
      // 회복 안내 '배부름' 카드 → [다음] → 먹이 주기 차례, 독 [먹이] 를 눌러 먹이 줄
      await page.getByRole('button', { name: /다음/ }).first().click({ timeout: 3000 }).catch(() => {});
      await wait(800);
      await page.locator('.bha-homedock__carebtn--feed').first().click({ timeout: 3000 }).catch(() => {});
      await wait(900);
      proof.checks.dockFood = await page.evaluate(() => [...document.querySelectorAll('.bha-homedock__food')].map((b) => `${b.dataset.food}:${b.textContent.trim()}`));
      await shot(page, '04-feed-guide-food');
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
