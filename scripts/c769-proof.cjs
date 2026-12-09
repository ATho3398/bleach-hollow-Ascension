// C.769 테스트 모드에서도 '임시'·가칭·미정 표시 없음 캡처 (1배 844×390, ?test=1): 01 전투(옛 '○ 임시' 칩 자리) · 02 상점 · 03 설정 정보. 화면 글 '임시|가칭|미정' 개수도 찍는다. 저장 = docs/captures/c769/
// 실행: node scripts/c769-proof.cjs
const path = require('node:path');
const fs = require('node:fs');
const { chromium } = require('playwright');
const { startServer } = require('./c276-proof.cjs');

const OUT = path.resolve(__dirname, '../docs/captures/c769');
fs.mkdirSync(OUT, { recursive: true });
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

(async () => {
  const srv = await startServer();
  const browser = await chromium.launch();
  const errors = [];
  const facts = {};
  try {
    const page = await browser.newPage({ viewport: { width: 844, height: 390 }, deviceScaleFactor: 1 });
    page.on('pageerror', (e) => errors.push(e.message));
    const shot = async (name) => { await wait(400); const n = await page.evaluate(() => (document.body.innerText.match(/임시|가칭|미정/g) || []).length); await page.screenshot({ path: path.join(OUT, `${name}.png`) }); console.log('saved', name, "'임시|가칭|미정' =", n); };
    const url = srv.url;
    await page.goto(`${url}?test=1`);
    await page.evaluate(() => localStorage.clear());
    facts.engine = await page.evaluate(async () => {
      const tm = await import('/src/engine/testMode.ts');
      const slots = await import('/src/saveSlots.ts');
      const E = await import('/src/engine/expedition/index.ts');
      const G = await import('/src/game.ts');
      const C = await import('/src/engine/combat/index.ts');
      const store = tm.testStorage(localStorage);
      const now = Date.now();
      const s = tm.newTestSave('hollow', now);
      s.name = '시험'; s.gender = 'male'; s.help.tutorialSeen = true;
      tm.setForm(s, 't4:blood:physical', now);
      tm.testClearChapters(s, 1);
      s.rebirth.count = 1;
      const exp = E.createExpedition({ factionId: 'hollow', seed: 4243, runId: G.nextRunId(s), hunger: s.nest.hunger, condition: s.nest.condition, deck: [], build: s.build, evolution: s.evolution, stage: { id: '1-1', diff: 'normal', mode: 'endless', level: 1 }, branch: { auto: false } });
      let wins = 0;
      for (let g = 0; g < 3000 && exp.phase !== 'ended'; g++) {
        if (exp.phase === 'moving') { if (E.advance(exp) === null && exp.phase === 'moving' && E.branchChoices(exp).length > 0) E.enterBranchNode(exp, E.branchChoices(exp)[0]); }
        else if (exp.phase === 'battle') { if (wins >= 2) break; exp.hpFraction = 1; const b = E.startBattle(exp); C.playCombatBot(b); E.finishBattle(exp, b); if (b.status === 'won') wins++; exp.risk = 0; exp.riskPeak = 0; exp.breakthrough = null; }
        else if (exp.phase === 'absorb') E.chooseRelease(exp);
        else if (exp.phase === 'rest') E.finishRest(exp);
        else if (exp.phase === 'event') E.botEvent(exp);
        else if (exp.phase === 'nest-choice') E.chooseContinue(exp);
      }
      exp.hpFraction = 0.8;
      E.drainEvents(exp);
      s.activeExpedition = E.serializeExpedition(exp, 1, now);
      s.lastScreen = 'expedition';
      slots.writeSlotSave(store, s, 1);
      slots.touchSlot(store, 1, now);
      return { phase: exp.phase, wins, gold: (exp.goldLoot || []).reduce((a, g) => a + g.amount, 0) };
    });
    await page.goto(`${url}?test=1`); await wait(1500);
    await page.getByRole('button', { name: '이어하기' }).click({ timeout: 5000 }).catch(() => {});
    for (let t = 0; t < 80; t++) { if (await page.evaluate(() => !!window.__bhaCombat)) break; await page.mouse.click(422, 195).catch(() => {}); await wait(200); }
    await wait(5000);
    await shot('01-battle');
    // 상점·설정: 새 세이브
    const seed = async () => {
      await page.goto(`${url}?test=1`);
      await page.evaluate(() => localStorage.clear());
      await page.evaluate(async () => {
        const tm = await import('/src/engine/testMode.ts');
        const slots = await import('/src/saveSlots.ts');
        const store = tm.testStorage(localStorage);
        const now = Date.now();
        const s = tm.newTestSave('hollow', now);
        s.name = '시험'; s.gender = 'male'; s.help.tutorialSeen = true;
        tm.setForm(s, 't4:blood:physical', now);
        slots.writeSlotSave(store, s, 1); slots.touchSlot(store, 1, now);
      });
      await page.goto(`${url}?test=1`); await wait(1500);
      await page.getByRole('button', { name: '이어하기' }).click({ timeout: 5000 }); await wait(2500);
      for (let i = 0; i < 4; i++) await page.getByRole('button', { name: /^(확인|닫기|건너뛰기)$/ }).first().click({ timeout: 300 }).catch(() => {});
    };
    await seed();
    await page.locator('.bha-prop--outside').first().click(); await wait(900);
    await page.locator('.bha-worldmap [data-place="market"]').first().click(); await wait(1500);
    await page.locator('.bha-market [data-spot="shop"]').first().click(); await wait(1500);
    await shot('02-shop');
    await seed();
    await page.getByRole('button', { name: '더보기' }).first().click(); await wait(500);
    await page.locator('.bha-homedock__tray').getByRole('button', { name: '설정' }).first().click(); await wait(900);
    await page.locator('.bha-settings__tabs [role="tab"]').last().click().catch(() => {}); await wait(600);
    await shot('03-settings-info');
    await page.close();
  } catch (e) { errors.push(String(e && e.stack || e)); }
  finally { await browser.close(); srv.stop(); }
  console.log(JSON.stringify(facts));
  if (errors.length) console.log(errors.join('\n'));
  process.exit(0);
})();
