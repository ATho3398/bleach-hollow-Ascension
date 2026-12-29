// C.995 캡처 (GDD 6-4·9-1 v6.709): 844×390 — 각인 화면(새 각인석·분류) · 상세 · 타일 고르기 · 특수 방 창(실제 모험). 실행: node scripts/c995-capture.cjs
const path = require('node:path');
const fs = require('node:fs');
const { chromium } = require('playwright');
const { startServer } = require('./c276-proof.cjs');
const OUT = path.resolve(__dirname, '../docs/captures/c995');
fs.mkdirSync(OUT, { recursive: true });
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
async function boot(page, url, fid, tile = null) {
  await page.goto(`${url}?test=1`);
  await page.evaluate(async ({ fid, tile }) => {
    localStorage.clear();
    const g = await import('/src/game.ts'), tut = await import('/src/engine/tutorial.ts'), tm = await import('/src/engine/testMode.ts'), slots = await import('/src/saveSlots.ts');
    const W = await import('/src/engine/weapon.ts'), T = await import('/src/data/tiles/index.ts');
    const store = tm.testStorage(localStorage), now = Date.now();
    const s = g.newSaveData(fid, now); s.name = '백련'; s.gender = 'male'; s.help.tutorialSeen = true;
    for (const id of tut.GUIDE_IDS) s.help.guides[id] = 'done';
    s.nest.hunger = 0; s.nest.condition = 100; tm.fillAllUnlocked(s); tm.testClearChapters(s, 2); s.rebirth.count = 1;
    s.weapon.engraves = ['eg:opener:legendary', 'eg:chainShield:epic:2', null];
    s.shared.engraves = {}; W.ENGRAVE_EFFECTS.forEach((e, i) => { s.shared.engraves[W.engraveId(e, ['normal', 'rare', 'epic', 'legendary'][i % 4])] = 1 + (i % 3); });
    s.tiles.collection = {}; T.deckTilesFor(fid).filter((t) => t.kind === 'feature' && !t.upgradeOf).forEach((t) => { s.tiles.collection[t.id] = 5; });
    if (tile) { const E = await import('/src/engine/expedition/index.ts');
    for (let seed = 1; seed < 400; seed++) {
      const exp = E.createExpedition({ factionId: fid, seed, runId: 1, hunger: 0, condition: 100, deck: [], build: s.build, evolution: s.evolution, stage: { id: '2-3', diff: 'normal' }, branch: true, gearDrops: true, tileVariants: true });
      exp.branch.picked = [`room-${tile}`]; exp.branch.auto = true;
      for (let g = 0; g < 200 && exp.phase !== 'ended' && !(exp.phase === 'event' && exp.eventPending.event === tile); g++) {
        if (exp.phase === 'moving') E.advance(exp);
        else if (exp.phase === 'battle') { const b = E.startBattle(exp); b.enemy.hp = 0; b.status = 'won'; E.finishBattle(exp, b); }
        else if (exp.phase === 'absorb') E.chooseRelease(exp);
        else if (exp.phase === 'rest') E.finishRest(exp);
        else if (exp.phase === 'event') E.resolveEvent(exp, E.botEventChoice(exp));
        else if (exp.phase === 'nest-choice') E.chooseContinue(exp);
      }
      if (exp.phase !== 'event' || exp.eventPending.event !== tile) continue;
      exp.branch.auto = false;
      s.activeExpedition = E.serializeExpedition(exp, 1); s.lastScreen = 'expedition';
      break;
    }
    if (!s.activeExpedition) throw new Error('방을 못 만남'); }
    slots.writeSlotSave(store, s, 1); slots.touchSlot(store, 1, now);
  }, { fid, tile });
  if (tile) return;
  await page.goto(`${url}?test=1`);
  await page.getByRole('button', { name: '이어하기' }).click({ timeout: 20000 });
  await page.locator('.bha-room__hudname').waitFor({ timeout: 15000 }); await wait(3500);
  for (let i = 0; i < 4 && (await page.locator('[data-dev-layer], .bha-tut').count()); i++) { await page.keyboard.press('Escape'); await wait(250); }
}
const shot = (page, n) => page.screenshot({ path: path.join(OUT, `${n}.png`) });
async function engrave(page, fid) {
  await page.getByRole('button', { name: '가방' }).first().click({ timeout: 4000 }); await wait(600);
  await page.locator('.bha-chest-page [role="tab"][data-tab="gear"]').first().click().catch(() => {}); await wait(800);
  await page.locator('.bha-chest-page [role="tab"][data-tab="weapon"]').first().click(); await wait(700);
  await page.locator('[data-part="engrave"][data-engraves]').first().click(); await wait(900);
  await shot(page, `01-engraves-${fid}`);
  await page.locator('.bha-itemcard[data-item*="hurtBlock"], .bha-itemcard[data-item*="critNext"]').first().click(); await wait(700);
  await shot(page, `02-engrave-detail-${fid}`);
}
async function room(page, fid, tile, picks) {
  await page.locator('.bha-prop--outside').first().click(); await wait(900);
  await page.locator('.bha-worldmap [data-place="adventure"]').first().click(); await wait(2000);
  await page.getByText('스토리 모험', { exact: true }).first().click(); await wait(1800);
  for (let i = 0; i < 12; i++) { // 이벤트 칸이 있는(= 타일을 가져갈 수 있는) 첫 스테이지
    await page.locator('.bha-chmap__node:not([disabled])').nth(i).click({ timeout: 5000 }); await wait(500);
    if (await page.locator('.bha-chmap__dialog [data-tile-slot]').count()) break;
    await page.locator('[data-stage-close]').click(); await wait(400);
  }
  await page.locator('.bha-chmap__dialog [data-tile-slot]').first().click(); await wait(400);
  await page.locator('[data-act="pick-clear"]').click().catch(() => {});
  for (let i = 0; i < picks; i++) await page.locator(`.bha-tpick__card[data-tile="room-${tile}"]`).click();
  await wait(300);
  if (fid === 'hollow') await shot(page, '03-tile-pick-hollow');
}
/** boot(tile) 이 만든 중간 저장(특수 방에 막 들어선 모험)을 [이어하기] → 창 캡처 → 첫 선택 */
async function saved(page, url, fid, tile) {
  await page.goto(`${url}?test=1`);
  await page.getByRole('button', { name: '이어하기' }).click({ timeout: 20000 });
  const sheet = page.locator(`[data-event="${tile}"]`);
  await sheet.waitFor({ timeout: 15000 }); await wait(800);
  await shot(page, `04-room-${tile}-${fid}`);
  const text = (await sheet.innerText()).replace(/\n+/g, ' | ');
  await sheet.locator('.bha-event__choices button').first().click(); await wait(600);
  return { text, closed: (await sheet.count()) === 0, after: await page.evaluate(() => document.querySelector('.bha-app')?.innerText.replace(/\n+/g, ' | ').slice(0, 200)) };
}
(async () => {
  const srv = await startServer();
  const browser = await chromium.launch();
  const out = { errors: [], text: {} };
  await Promise.all([['hollow', 'riddle'], ['shinigami', 'seal']].map(async ([fid, tile]) => {
    const page = await (await browser.newContext({ viewport: { width: 844, height: 390 }, deviceScaleFactor: 1 })).newPage();
    page.on('pageerror', (e) => out.errors.push(`${fid}: ${e.message}`));
    try {
      if (fid === 'hollow') { await boot(page, srv.url, fid); if (!process.env.ROOMS) await engrave(page, fid); }
      if (fid === 'hollow') { await boot(page, srv.url, fid); await room(page, fid, tile, 5); }
      await boot(page, srv.url, fid, tile);
      out.text[tile] = await saved(page, srv.url, fid, tile);
    } catch (e) { out.errors.push(`${fid}: ${e.message.slice(0, 400)}`); await page.screenshot({ path: `${process.env.SCRATCH || OUT}/err-${fid}.png` }); }
  }));
  console.log(JSON.stringify(out, null, 1));
  await browser.close(); srv.close?.(); process.exit(0);
})();
