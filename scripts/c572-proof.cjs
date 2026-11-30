// C.572 proof (픽셀FX — 진화 연출 손보기 + 특수 진화 허무·사냥꾼): 1배 844×390 캡처.
//  A. 일반 진화(호로, 귀환 → C.568 부터 묻지 않고 바로 진화): 진화 전 모습은 해방 동작 · 애니가 끝나면 새 진화체를 띄워 둔 채 '화면을 누르면 계속' → 누르면 결과.
//  B. 특수 진화(호로 h4:void 허무형 · h4:hunter 사냥꾼): evolutionView 를 바로 열어 화면 가득 시트(모델 숨김) → 끝나면 새 진화체 + 누르면 계속.
// 실행: node scripts/c572-proof.cjs [저장 폴더]
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('playwright');
const { startServer } = require('./c276-proof.cjs');

const OUT = path.resolve(process.argv[2] || path.join(__dirname, '..', 'docs/captures/c572'));
const PC = { viewport: { width: 844, height: 390 }, deviceScaleFactor: 1 };
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

/** 진화 기준에 닿은 3단계 호로 + 원정 중간 저장 (c497·c539 와 같음) → 이어하기 → 귀환 */
async function seedEvolve(page, url) {
  await page.goto(url);
  await page.evaluate(() => localStorage.clear());
  await page.evaluate(async () => {
    const g = await import('/src/game.ts');
    const slots = await import('/src/saveSlots.ts');
    const ex = await import('/src/engine/expedition/index.ts');
    const snap = await import('/src/engine/expedition/snapshot.ts');
    const ev = await import('/src/engine/evolution/index.ts');
    const ab = await import('/src/engine/absorb/build.ts');
    const tut = await import('/src/engine/tutorial.ts');
    const now = Date.now();
    const s = g.newSaveData('hollow', now);
    s.name = '시험';
    s.gender = 'male';
    s.help.tutorialSeen = true;
    for (const id of tut.GUIDE_IDS) s.help.guides[id] = 'done';
    const e = s.evolution;
    e.tierIndex = 2;
    e.formHistory = ['t2:base', 't3:water'];
    e.formId = 't3:water';
    e.steps = ev.stepsNeeded(e);
    while (s.build.slots.length < 4) s.build.slots.push(null);
    ab.gainTrait(s.build, 't-water-a');
    s.nest.hunger = 20;
    s.nest.condition = 80;
    g.checkUnlocks?.(s, now);
    const exp = ex.createExpedition({ factionId: 'hollow', seed: 11, runId: g.nextRunId(s), hunger: 20, condition: 80, deck: [], build: s.build, evolution: s.evolution, risk: s.nest.risk });
    s.activeExpedition = snap.serializeExpedition(exp, 1, now);
    s.lastScreen = 'expedition';
    slots.writeSlotSave(localStorage, s, 1);
    slots.touchSlot(localStorage, 1, now);
  });
  await page.goto(url);
  await wait(1500);
  await page.getByRole('button', { name: '이어하기' }).click({ timeout: 5000 });
  await wait(2500);
  for (let i = 0; i < 4 && (await page.locator('[data-dev-layer], .bha-tut').count()); i++) { await page.keyboard.press('Escape'); await wait(250); }
  await page.locator('.bha-exp__pausebtn').first().click({ timeout: 5000 });
  await wait(400);
  await page.locator('.bha-exp__abort').first().click({ timeout: 5000 });
  await wait(500);
  const yes = page.locator('.bha-confirm').getByRole('button', { name: '귀환하기' }).filter({ visible: true });
  if (await yes.count()) await yes.last().click({ timeout: 3000 });
  await wait(1800);
}

/** 특수 진화 연출만 바로: 게임 화면 틀(기기) 안의 앱 자리에 evolutionView 를 연다 */
async function openSpecial(page, url, formId) {
  await page.goto(url);
  await wait(1200);
  await page.evaluate(async (fid) => {
    const fac = (await import('/src/data/factions/index.ts')).getFaction('hollow');
    const evo = await import('/src/data/evolution/index.ts');
    const panel = await import('/src/ui/evolutionPanel.ts');
    const room = await import('/src/engine/faction.ts');
    const battle = await import('/src/ui/bha/battle.ts');
    const art = battle.heroArtOf(room.roomOf(fac), 'hollow', 3, null);
    const fromArt = battle.heroArtOf(room.roomOf(fac), 'hollow', 2, null);
    const host = document.querySelector('.bha-stage')?.parentElement ?? document.body; // 기기 화면 안 (게임과 같은 자리)
    window.__done = false;
    panel.evolutionView(host, fac, 2, 3, evo.getForm(fid), () => { window.__done = true; }, 4, { elements: [], ability: null, art, fromArt });
  }, formId);
}

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const srv = await startServer();
  const browser = await chromium.launch();
  const proof = { shots: [], errors: [], checks: {} };
  const shot = async (page, name) => { await page.screenshot({ path: path.join(OUT, `${name}.png`) }); proof.shots.push(`${name}.png`); };
  try {
    // A. 일반 진화
    {
      const page = await browser.newPage(PC);
      page.on('pageerror', (e) => proof.errors.push(`normal: ${e.message}`));
      await seedEvolve(page, srv.url);
      // C.568 부터 묻지 않고 바로 진화: 귀환 결과 화면이 있으면 넘기고 연출을 기다린다
      for (let i = 0; i < 20 && !(await page.locator('.bha-evolve__px').count()); i++) {
        const go = page.locator('.bha-lcd button.bha-btn--primary').filter({ visible: true });
        if (i > 2 && (await go.count())) await go.last().click({ timeout: 2000 }).catch(() => {});
        await wait(500);
      }
      if (!(await page.locator('.bha-evolve__px').count())) await shot(page, '00-where');
      await page.locator('.bha-evolve__px').waitFor({ timeout: 8000 });
      await wait(900);
      await shot(page, '01-normal-release');
      await wait(3600);
      proof.checks.normalHold = await page.locator('.bha-evolve__tapgo').isVisible();
      proof.checks.normalHint = await page.locator('.bha-evolve__taphint').innerText().catch(() => null);
      proof.checks.normalResultHiddenWhileHold = await page.locator('.bha-evolve__result').isHidden();
      await shot(page, '02-normal-hold');
      await wait(1500);
      proof.checks.normalStillHoldAfter5s = await page.locator('.bha-evolve__result').isHidden();
      await page.locator('.bha-evolve__tapgo').click();
      await wait(500);
      proof.checks.normalResultAfterTap = await page.locator('.bha-evolve__result').isVisible();
      await shot(page, '03-normal-result');
      await page.close();
    }
    // B. 특수 진화
    for (const [fid, name, times] of [['h4:void', 'void', [1300, 2500]], ['h4:hunter', 'hunter', [1500, 2400, 3000]]]) {
      const page = await browser.newPage(PC);
      page.on('pageerror', (e) => proof.errors.push(`${name}: ${e.message}`));
      await openSpecial(page, srv.url, fid);
      await page.locator('.bha-evolve__pxfull').waitFor({ timeout: 8000 });
      const t0 = Date.now();
      proof.checks[`${name}Sheet`] = await page.locator('.bha-evolve__pxfull').getAttribute('data-fx');
      proof.checks[`${name}ModelHidden`] = await page.locator('.bha-evolve__fig.is-hidden').count();
      for (const ms of times) {
        await wait(Math.max(0, ms - (Date.now() - t0)));
        await shot(page, `${name}-${ms}`);
      }
      await wait(Math.max(0, 4300 - (Date.now() - t0)));
      proof.checks[`${name}Hold`] = await page.locator('.bha-evolve__tapgo').isVisible();
      proof.checks[`${name}ModelShown`] = (await page.locator('.bha-evolve__fig.is-hidden').count()) === 0;
      if (name === 'hunter') await shot(page, `${name}-hold`);
      await page.close();
    }
  } catch (e) {
    proof.errors.push(String(e && e.stack || e));
  } finally {
    fs.writeFileSync(path.join(OUT, 'proof.json'), JSON.stringify(proof, null, 2));
    await browser.close();
    srv.stop();
    console.log(JSON.stringify(proof, null, 2));
  }
})();
