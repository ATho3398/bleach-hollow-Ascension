// C.712 proof (GDD 6-7 챕터 적 풀 · 챕터 보스 어려움 첫 클리어 장신구): 1배 PC 844×390.
// 01 4챕터 4-1 전투 · 02 8챕터 8-1 전투 · 03 어려움 1-4(챕터 보스) 스테이지 창 첫 클리어 보상(영옥 + 영웅 장신구). 실행: node scripts/c712-proof.cjs [저장 폴더]
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('playwright');
const { startServer } = require('./c276-proof.cjs');
const OUT = path.resolve(process.argv[2] || path.join(__dirname, '..', 'docs/captures/c712'));
const PC = { viewport: { width: 844, height: 390 }, deviceScaleFactor: 1 };
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
async function loadSave(page, url, fi, tier) {
  await page.goto(url);
  await wait(600);
  await page.evaluate(async ([fi, tier]) => {
    localStorage.clear();
    const g = await import('/src/game.ts');
    const F = await import('/src/data/factions/index.ts');
    const tut = await import('/src/engine/tutorial.ts');
    const s = g.newSaveData(F.FACTIONS[fi].id, Date.now());
    s.name = '권영'; s.help.tutorialSeen = true;
    for (const id of tut.GUIDE_IDS) s.help.guides[id] = 'done';
    for (const id of ['tiles', 'gear', 'battleItem', 'instinct', 'rankBattle', 'pet', 'weapon']) s.shared.unlocks[id] = 0;
    s.hogyoku.tabNotice = false; s.trackNotice = null;
    s.evolution.tierIndex = tier;
    s.evolution.formHistory = tier >= 3 ? ['t2:base', 't3:fire', 't4:fire:physical'] : ['t2:base', 't3:fire'];
    s.evolution.formId = s.evolution.formHistory[s.evolution.formHistory.length - 1];
    s.difficulty.unlocked = tier + 1;
    { const A = await import('/src/engine/adventure.ts'); const D = await import('/src/data/adventure/index.ts'); for (const st of D.STAGES) if (st.chapter <= 7) A.settleStageClear(s.adventure, st.id, 'normal'); for (const id of ['1-1','1-2','1-3']) A.settleStageClear(s.adventure, id, 'hard'); s.nest.hunger = 0; }
    s.tiles.unlocked = true;
    g.writeSave(localStorage, s);
  }, [fi, tier]);
  await page.goto(url);
  await wait(1200);
  await page.getByRole('button', { name: /이어하기/ }).first().click({ timeout: 5000 }).catch(() => {});
  await wait(1200);
}

async function toMap(page) {
  for (let t = 0; t < 12; t++) {
    if (await page.locator('[data-screen="chapter-map"]').count()) return true;
    await page.getByRole('button', { name: /건너뛰기/ }).first().click({ timeout: 300 }).catch(() => {});
    await wait(300);
    await page.locator('.bha-prop--outside, .bha-worldmap [data-place="adventure"]').first().click({ timeout: 2000 }).catch(() => {});
    await wait(900);
    await page.getByRole('button', { name: /^(확인|나간다)$/ }).first().click({ timeout: 300 }).catch(() => {});
  }
  return false;
}
async function toBattle(page, stageId, mode) {
  if (mode === 'hard') { await page.locator('[data-chapter-list]').click(); await wait(300); await page.locator('[data-mode="hard"]').click(); await wait(300); } else { await page.locator('[data-chapter-list]').click(); await wait(300); await page.locator('[data-mode="normal"]').click().catch(() => {}); await wait(300); }
  await page.locator(`[data-chapter="${stageId.split('-')[0]}"]`).click(); await wait(500);
  await page.locator(`[data-stage="${stageId}"]`).first().click(); await wait(400);
}
(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const server = await startServer();
  const browser = await chromium.launch();
  const proof = { errors: [], shots: [], facts: {} };
  try {
    for (const [file, stageId] of [['01-pc-4-1-battle.png', '4-1'], ['02-pc-8-1-battle.png', '8-1']]) {
      const ctx = await browser.newContext(PC); const page = await ctx.newPage();
      page.on('pageerror', (e) => proof.errors.push(`${stageId}: ${e.message}`));
      await loadSave(page, server.url, 0, 3);
      if (!(await toMap(page))) throw new Error('챕터 맵에 못 감');
      await toBattle(page, stageId, 'normal');
      await page.getByRole('button', { name: '출발 준비' }).click(); await wait(1200);
      await page.locator('[data-plan-prep] .bha-dock button, .bha-dock button').filter({ hasText: /^출발$/ }).first().click({ timeout: 5000 });
      await wait(1500);
      let ok = false;
      for (let t = 0; t < 120 && !ok; t++) {
        if (await page.locator('.bha-battle').count()) { ok = true; break; }
        await page.getByRole('button', { name: /^(확인|닫기|계속|건너뛰기|놓아주기)$/ }).first().click({ timeout: 200 }).catch(() => {});
        const card = page.locator('.bha-mazecard, [data-maze-card], [data-branch-card]').first();
        if (await card.count()) await card.click({ timeout: 500 }).catch(() => {});
        await wait(400);
      }
      await wait(1800);
      proof.facts[stageId] = { battle: ok, foe: await page.evaluate(() => document.querySelector('.bha-battle [data-enemy-name], .bha-foe__name, .bha-battle .bha-name')?.textContent ?? null) };
      await page.screenshot({ path: path.join(OUT, file) }); proof.shots.push(file);
      await ctx.close();
    }
    const ctx = await browser.newContext(PC); const page = await ctx.newPage();
    page.on('pageerror', (e) => proof.errors.push(`hard: ${e.message}`));
    await loadSave(page, server.url, 0, 3);
    if (!(await toMap(page))) throw new Error('챕터 맵에 못 감');
    await toBattle(page, '1-4', 'hard'); await wait(400);
    proof.facts.hard = await page.evaluate(() => [...document.querySelectorAll('.bha-chmap__reward [data-reward]')].map((x) => x.dataset.reward));
    await page.screenshot({ path: path.join(OUT, '03-pc-hard-1-4-reward.png') }); proof.shots.push('03-pc-hard-1-4-reward.png');
    await ctx.close();
  } finally {
    await browser.close(); server.stop();
    fs.writeFileSync(path.join(OUT, 'proof.json'), JSON.stringify(proof, null, 2));
    console.log(JSON.stringify(proof, null, 2));
  }
})().catch((e) => { console.error(e); process.exit(1); });
