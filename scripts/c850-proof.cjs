// C.850 proof (GDD 15절 '시작 모습·속성 스킨' v6.565): 1배 844×390 — 01 새 게임 보라 호로 · 02 가방 스킨 탭(못 얻은 속성 스킨 '???' 잠긴 칸) ·
// 03 조건 채운 뒤 홈 진입 = '스킨 획득!' 창 · 04 [장착] 뒤 홈. proof.json = 창 뜬 횟수(다시 홈 = 0)·창 글에 조건 문구 없음
// 실행: node scripts/c850-proof.cjs
const path = require('node:path');
const fs = require('node:fs');
const { chromium } = require('playwright');
const { startServer } = require('./c276-proof.cjs');

const OUT = path.resolve(__dirname, '../docs/captures/c850');
fs.mkdirSync(OUT, { recursive: true });
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

async function enter(page, url) {
  await page.goto(url); await wait(1500);
  await page.getByRole('button', { name: '이어하기' }).click({ timeout: 5000 }); await wait(2500);
  for (let i = 0; i < 3; i++) await page.locator('.bha-confirm .bha-btn').filter({ hasText: /^(나중에|확인)$/ }).first().click({ timeout: 300 }).catch(() => {});
}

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
    facts.newGame = await page.evaluate(async () => {
      const g = await import('/src/game.ts');
      const F = await import('/src/data/factions/index.ts');
      const slots = await import('/src/saveSlots.ts');
      const now = Date.now();
      const s = g.newSaveData('hollow', now);
      const look = g.applyStartLook(s, F.getFaction('hollow'), Math.random()); // 새 게임과 같은 길 (추첨 대신 시작 스킨)
      s.name = '시험'; s.gender = 'male'; s.help.tutorialSeen = true; s.help.guides = {};
      s.runLog.runs.push({ at: now - 600_000 });
      s.nest.bond = 100; s.nest.hunger = 0; s.nest.weakened = false;
      slots.writeSlotSave(localStorage, s, 1); slots.touchSlot(localStorage, 1, now); slots.markTutorialDoneHere(localStorage, now);
      return { look, skin: s.skin };
    });
    await enter(page, url); await wait(600);
    await page.screenshot({ path: path.join(OUT, '01-new-game-violet.png') });

    // 02 가방 > 스킨 > 캐릭터
    await page.getByRole('button', { name: '가방' }).first().click({ timeout: 4000 }); await wait(900);
    await page.locator('[role="tab"]').filter({ hasText: /^스킨/ }).first().click({ timeout: 3000 }); await wait(600);
    await page.locator('[role="tab"]').filter({ hasText: /^캐릭터/ }).first().click({ timeout: 3000 }).catch(() => {}); await wait(800);
    facts.skinTab = await page.evaluate(() => [...document.querySelectorAll('.bha-itemcard')].map((c) => c.innerText.replace(/\n/g, ' ')).slice(0, 12));
    await page.screenshot({ path: path.join(OUT, '02-skin-tab-locked.png') });

    // 03 조건 채움(물·불 누적 흡수 = 기준) → 홈 진입 = 창
    await page.evaluate(async () => {
      const slots = await import('/src/saveSlots.ts');
      const g = await import('/src/game.ts');
      const B = await import('/src/config/balance.ts');
      const n = B.BALANCE.provisional.skinUnlock.elementAbsorbs;
      // 슬롯 1 세이브를 다시 읽어 조건만 채운다
      const s = g.loadSave(localStorage, slots.slotKey(1));
      s.evolution.lifeElementAbsorbs = { water: n, fire: n };
      slots.writeSlotSave(localStorage, s, 1);
    });
    await enter(page, url); await wait(900);
    const dlg = page.locator('.bha-skinunlock');
    facts.popup1 = await dlg.first().innerText({ timeout: 3000 }).catch(() => '');
    await page.screenshot({ path: path.join(OUT, '03-skin-unlock-popup.png') });
    await dlg.locator('[data-act="skin-unlock-equip"], .bha-btn').filter({ hasText: '장착' }).first().click(); await wait(800);
    facts.popup2 = await page.locator('.bha-skinunlock').first().innerText({ timeout: 2000 }).catch(() => '');
    await page.locator('.bha-skinunlock .bha-btn').filter({ hasText: '닫기' }).first().click().catch(() => {}); await wait(900);
    await page.screenshot({ path: path.join(OUT, '04-home-after-equip.png') });
    facts.after = await page.evaluate(async () => {
      const slots = await import('/src/saveSlots.ts');
      const g = await import('/src/game.ts');
      const s = g.loadSave(localStorage, slots.slotKey(1));
      return { skin: s.skin, unlocks: s.runLog.skinUnlocks };
    });
    // 다시 홈 = 창 없음
    await enter(page, url); await wait(1200);
    facts.popupAgain = await page.locator('.bha-skinunlock').count();
    facts.conditionWordsInPopup = /흡수|조건|15/.test(`${facts.popup1} ${facts.popup2}`);
    await page.close();
  } finally {
    await browser.close();
    srv.stop();
  }
  facts.errors = errors;
  fs.writeFileSync(path.join(OUT, 'proof.json'), JSON.stringify(facts, null, 2));
  console.log(JSON.stringify(facts, null, 2));
})();
