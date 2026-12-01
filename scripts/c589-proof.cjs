// C.589 proof (GDD 6-16 v6.289 장비 재료 던전 = 제련석 + 재료 22종): 1배 844×390.
// 01 요일던전 화요일 '장비 재료 던전' 상세 — 보상 줄 '제련석 n개 · 장비 재료 n개(무작위)' · 02 정산 화면(★3 클리어) — 보상 줄에 제련석·재료 이름
// 정산 화면은 실제 전투 대신 게임 안에서 settleSpecialRun → specialResultView 를 그대로 부른다(판 기록은 가짜 3승)
// 실행: node scripts/c589-proof.cjs [저장 폴더]
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('playwright');
const { startServer } = require('./c276-proof.cjs');

const OUT = path.resolve(process.argv[2] || path.join(__dirname, '..', 'docs/captures/c589'));
const PC = { viewport: { width: 844, height: 390 }, deviceScaleFactor: 1 };
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const TUE = Date.UTC(2026, 11, 1, 3); // KST 2026-12-01(화) 12:00 — 화 = 정제·장신구·장비 재료

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const srv = await startServer();
  const browser = await chromium.launch();
  const proof = { shots: [], errors: [], checks: {} };
  try {
    const page = await browser.newPage(PC);
    page.on('pageerror', (e) => proof.errors.push(e.message.slice(0, 200)));
    await page.clock.setFixedTime(new Date(TUE));
    await page.goto(srv.url); await wait(600);
    await page.evaluate(async () => {
      localStorage.clear();
      const g = await import('/src/game.ts');
      const st = await import('/src/data/story/index.ts');
      const tut = await import('/src/engine/tutorial.ts');
      const s = g.newSaveData('hollow', Date.now());
      s.name = '시험'; s.gender = 'male'; s.help.tutorialSeen = true; s.lastSeenAt = Date.now();
      for (const id of tut.GUIDE_IDS) s.help.guides[id] = 'done';
      s.evolution.tierIndex = 2; s.evolution.formHistory = ['t2:base', 't3:fire']; s.evolution.formId = 't3:fire';
      s.difficulty.unlocked = 3; s.tower.best = 1;
      for (const id of ['tiles', 'gear', 'battleItem', 'instinct', 'rankBattle']) s.shared.unlocks[id] = 0;
      const p = (s.story.hollow ??= g.newStoryProgress());
      for (const c of st.STORY_CHAPTERS) for (const e of st.chapterContent('hollow', c.id).episodes) p.cleared[st.episodeKey(c.id, e.id)] = 1;
      s.hogyoku.tabNotice = false; s.trackNotice = null;
      g.writeSave(localStorage, s);
    });
    await page.goto(srv.url); await wait(1200);
    await page.getByRole('button', { name: /이어하기/ }).first().click({ timeout: 5000 }); await wait(1800);
    await page.locator('.bha-prop--outside').first().click(); await wait(900);
    await page.locator('.bha-worldmap [data-place="tower"]').first().click(); await wait(1000);
    await page.locator('[data-sdg-tabs] button').filter({ hasText: '요일던전' }).first().click(); await wait(900);
    await page.locator('.bha-sdg__item[data-key="daily:gearMat"]').click(); await wait(500);
    proof.checks.detail = await page.evaluate(() => (document.querySelector('.bha-sdg__stage, .bha-sdg')?.textContent ?? '').replace(/\s+/g, ' ').match(/[^·]*제련석[^]*?무작위\)/)?.[0] ?? null);
    await page.screenshot({ path: path.join(OUT, '01-gearmat-dungeon-reward-line.png') }); proof.shots.push('01-gearmat-dungeon-reward-line.png');
    proof.checks.result = await page.evaluate(async () => {
      const g = await import('/src/game.ts');
      const v = await import('/src/ui/specialDungeonView.ts');
      const fa = await import('/src/data/factions/index.ts');
      const s = g.loadSave(localStorage);
      const fake = (i) => ({ status: 'won', lossReason: null, tick: 140 + i * 37, enemy: { def: { id: 'e' + i } }, player: { hp: 60, maxHp: 100 }, params: { playerStartHpFraction: 1, tickSeconds: 0.1 } });
      const run = { mode: 'daily', target: 'gearMat', star: 3, battles: [fake(0), fake(1), fake(2)], total: 3, quit: false };
      const res = g.settleSpecialRun(s, run, Date.now());
      const root = document.getElementById('app');
      root.replaceChildren();
      v.specialResultView(root, fa.getFaction('hollow'), s, { ...run, name: '장비 재료 던전' }, res, { onBack: () => {} });
      return v.specialRewardText(res, fa.getFaction('hollow'));
    });
    await wait(700);
    await page.screenshot({ path: path.join(OUT, '02-gearmat-result.png') }); proof.shots.push('02-gearmat-result.png');
    await page.close();
  } catch (e) {
    proof.errors.push(String(e && e.stack || e).slice(0, 500));
  } finally {
    fs.writeFileSync(path.join(OUT, 'proof.json'), JSON.stringify(proof, null, 2));
    console.log(JSON.stringify(proof, null, 2));
    await browser.close();
    srv.stop();
  }
})();
