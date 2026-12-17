// 픽셀 스킨 시안용: 실제 게임 전투 화면을 여는 도우미 (c769-proof 의 세이브 만들기를 종족 인자로 바꾼 것)
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

async function openBattle(page, url, faction) {
  await page.goto(`${url}?test=1`);
  await page.evaluate(() => localStorage.clear());
  await page.evaluate(async (fid) => {
    const tm = await import('/src/engine/testMode.ts');
    const slots = await import('/src/saveSlots.ts');
    const E = await import('/src/engine/expedition/index.ts');
    const G = await import('/src/game.ts');
    const C = await import('/src/engine/combat/index.ts');
    const store = tm.testStorage(localStorage);
    const now = Date.now();
    const s = tm.newTestSave(fid, now);
    s.name = '시험'; s.gender = 'male'; s.help.tutorialSeen = true;
    tm.setForm(s, fid === 'hollow' ? 't4:blood:physical' : 't3:normal', now);
    tm.testClearChapters(s, 1);
    s.rebirth.count = 1;
    const exp = E.createExpedition({ factionId: fid, seed: 4243, runId: G.nextRunId(s), hunger: s.nest.hunger, condition: s.nest.condition, deck: [], build: s.build, evolution: s.evolution, stage: { id: '1-1', diff: 'normal', mode: 'endless', level: 1 }, branch: { auto: false } });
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
  }, faction);
  await page.goto(`${url}?test=1`); await wait(1500);
  await page.getByRole('button', { name: '이어하기' }).click({ timeout: 5000 }).catch(() => {});
  for (let t = 0; t < 80; t++) { if (await page.evaluate(() => !!window.__bhaCombat)) break; await page.mouse.click(422, 195).catch(() => {}); await wait(200); }
  await wait(4000);
}
module.exports = { openBattle, wait };
