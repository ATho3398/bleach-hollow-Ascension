// C.840 캡처 (1배 844×390): 01 장비·무기 해금 전 대기 보상 창(장비 줄 없음, 새 기준량) · 02 스테이지 다시 클리어 결과 창(영옥 1 — 반복 지급)
// 실행: node scripts/c840-proof.cjs
const path = require('node:path');
const fs = require('node:fs');
const { chromium } = require('playwright');
const { startServer } = require('./c276-proof.cjs');

const OUT = path.resolve(__dirname, '../docs/captures/c840');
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
    const url = srv.url;
    await page.goto(url);
    await page.evaluate(() => localStorage.clear());
    await page.evaluate(async () => {
      const g = await import('/src/game.ts');
      const slots = await import('/src/saveSlots.ts');
      const now = Date.now();
      // 일반 세이브(테스트 칸은 열 때마다 전체 해금) · 2단계 · 장비·무기 해금 전 · 튜토리얼 끝
      const s = g.newSaveData('hollow', now);
      s.name = '시험'; s.gender = 'male'; s.help.tutorialSeen = true; s.help.guides = {};
      s.evolution.tierIndex = 1;
      s.shared.unlocks.tiles = 0; s.shared.unlocks.battleItem = 0; // 2단계에 열리는 것은 이미 열림(안내 카드 없이)
      s.runLog.runs.push({ at: now - 7 * 3600_000 });
      s.nest.bond = 100; s.nest.hunger = 0; s.nest.weakened = false;
      s.idlePending = { from: now - 6 * 3600_000, hours: 6, activeHours: 6 };
      slots.writeSlotSave(localStorage, s, 1); slots.touchSlot(localStorage, 1, now); slots.markTutorialDoneHere(localStorage, now);
    });
    await page.goto(url); await wait(1500);
    await page.getByRole('button', { name: '이어하기' }).click({ timeout: 5000 }); await wait(2500);
    await page.getByText('건너뛰기').first().click({ timeout: 800 }).catch(() => {}); await wait(400);
    for (let i = 0; i < 4; i++) await page.locator('.bha-confirm .bha-btn').filter({ hasText: /^(나중에|닫기|확인)$/ }).first().click({ timeout: 300 }).catch(() => {});
    await page.getByRole('button', { name: '대기 보상' }).first().click({ timeout: 3000 }).catch(() => {}); await wait(900);
    facts.idle = (await page.locator('.bha-confirm').first().innerText().catch(() => '')).replace(/\n/g, ' | ').slice(0, 300);
    await page.screenshot({ path: path.join(OUT, '01-idle-before-gear-unlock.png') });

    await page.goto(url); await wait(1500);
    facts.result = await page.evaluate(async () => {
      const g = await import('/src/game.ts');
      const E = await import('/src/engine/expedition/index.ts');
      const F = await import('/src/data/factions/index.ts');
      const R = await import('/src/ui/resultView.ts');
      const RI = await import('/src/ui/rewardItems.ts');
      const f = F.getFaction('hollow');
      for (let seed = 1; seed < 400; seed++) {
        const s = g.newSaveData('hollow', Date.now());
        s.evolution.tierIndex = 1;
        g.recordExpedition(s, Object.assign(E.createExpedition({ factionId: 'hollow', seed: 999, hunger: 0, condition: 100, deck: [], build: s.build, evolution: s.evolution, stage: { id: '1-1', diff: 'normal' }, branch: true }), { phase: 'ended', outcome: 'returned', endReason: 'map-clear', lapsCompleted: 1 }), Date.now()); // 첫 클리어 먼저
        const exp = E.createExpedition({ factionId: 'hollow', seed, hunger: 0, condition: 100, deck: [], build: s.build, evolution: s.evolution, stage: { id: '1-1', diff: 'normal', run: 5 }, branch: { auto: false } });
        E.playExpedition(exp, { returnAfterLap: 1, absorb: 'absorb' });
        if (exp.endReason !== 'map-clear') continue;
        const j0 = s.shared.jade;
        g.recordExpedition(s, exp, Date.now());
        const root = document.querySelector('.bha-stage')?.parentElement ?? document.body;
        R.resultView(root, f, exp, () => {}, undefined, undefined, RI.rewardItemsOf(f, s, RI.expeditionRewardSpecs(exp, f)));
        return { seed, first: exp.stageSettled?.firstClear, jade: exp.stageSettled?.jade, wallet: s.shared.jade - j0, bossFirstJade: exp.bossFirstJade ?? 0, gearFinds: (exp.gearFinds ?? []).length };
      }
      return null;
    });
    await wait(700);
    await page.screenshot({ path: path.join(OUT, '02-stage-reclear-result.png') });
    await page.close();
  } catch (e) { errors.push(String((e && e.stack) || e)); }
  finally { await browser.close(); srv.stop(); }
  console.log(JSON.stringify(facts, null, 1));
  if (errors.length) console.log(errors.join('\n'));
  process.exit(0);
})();
