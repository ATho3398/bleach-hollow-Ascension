// C.767 무한 모험 전투 시간 제한 캡처 (1배 844×390): 무한 모험 전투 타이머 → 마지막 30초 경고 색 → 시간 초과 '모험 실패' 창 → 결과 창. 저장 = docs/captures/c767/
// 실행: node scripts/c767-proof.cjs
const path = require('node:path');
const fs = require('node:fs');
const { chromium } = require('playwright');
const { startServer } = require('./c276-proof.cjs');

const OUT = path.resolve(__dirname, '../docs/captures/c767');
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
    const shot = async (name) => { await wait(300); await page.screenshot({ path: path.join(OUT, `${name}.png`) }); console.log('saved', name); };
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
    // 전투 화면이 열릴 때까지 (경고 연출 넘김)
    for (let t = 0; t < 80; t++) { if (await page.evaluate(() => !!window.__bhaCombat && !!document.querySelector('[data-battle="time-fail"]'))) break; await page.mouse.click(422, 195).catch(() => {}); await wait(200); }
    // 아무도 쓰러지지 않게: 적 체력 크게, 내 체력 = 지금 체력 그대로 (피해 없이)
    await page.evaluate(() => { const s = window.__bhaCombat; s.enemy.maxHp *= 1e6; s.enemy.hp = s.enemy.maxHp; s.player.maxHp *= 1e6; s.player.hp = s.player.maxHp * 0.62; });
    await wait(1500);
    facts.timer = await page.evaluate(() => { const t = document.querySelector('[data-battle="time-fail"]'); return { text: t?.textContent, urgent: t?.classList.contains('is-urgent') }; });
    await shot('01-endless-timer');
    // 남은 33초 → 28초 (마지막 30초 경고)
    await page.evaluate(() => { const s = window.__bhaCombat; s.tick = Math.round((120 - 33) / s.params.tickSeconds); });
    await wait(5200);
    facts.warn = await page.evaluate(() => { const t = document.querySelector('[data-battle="time-fail"]'); return { text: t?.textContent, urgent: t?.classList.contains('is-urgent') }; });
    await shot('02-endless-timer-warn30');
    await page.evaluate(() => { const s = window.__bhaCombat; s.tick = Math.round((120 - 1) / s.params.tickSeconds); });
    await wait(2500);
    facts.overlay = await page.evaluate(() => document.querySelector('.bha-battle-ov')?.textContent);
    await shot('03-time-over-fail');
    await page.getByRole('button', { name: '결과 보기' }).click({ timeout: 4000 }); await wait(2500);
    facts.result = await page.evaluate(() => document.body.innerText.slice(0, 400));
    await shot('04-result-time-over');
    await page.close();
  } catch (e) { errors.push(String(e && e.stack || e)); }
  finally { await browser.close(); srv.stop(); }
  console.log(JSON.stringify(facts, null, 1));
  if (errors.length) console.log('ERRORS\n' + errors.join('\n'));
  process.exit(0);
})();
