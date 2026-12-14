// C.852 proof (마스터 검수 C.850): 가방 스킨 탭 카드 — '착용 중' 배지와 [해제]/[장착] 줄이 겹치지 않음. 1배 844×390.
// 01 캐릭터 탭(보라 호로 착용 중 + 잠긴 칸). proof.json = 스킨 하위 탭마다 카드의 배지·버튼 줄 사각형과 겹침 여부
// 실행: node scripts/c852-proof.cjs
const path = require('node:path');
const fs = require('node:fs');
const { chromium } = require('playwright');
const { startServer } = require('./c276-proof.cjs');

const OUT = path.resolve(__dirname, '../docs/captures/c852');
fs.mkdirSync(OUT, { recursive: true });
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

const measure = (page) => page.evaluate(() => [...document.querySelectorAll('.bha-skinbox .bha-itemcard')].map((c) => {
  const r = (e) => { if (!e) return null; const b = e.getBoundingClientRect(); return [Math.round(b.x * 10) / 10, Math.round(b.y * 10) / 10, Math.round(b.width * 10) / 10, Math.round(b.height * 10) / 10]; };
  const a = c.querySelector('.bha-itemcard__badge'), f = c.querySelector('.bha-itemcard__foot');
  const ra = a?.getBoundingClientRect(), rf = f?.getBoundingClientRect();
  const hit = !!(ra && rf && ra.left < rf.right && rf.left < ra.right && ra.top < rf.bottom && rf.top < ra.bottom);
  return { name: c.querySelector('.bha-itemcard__name')?.textContent, card: r(c), badge: r(a), foot: r(f), overlap: hit };
}));

(async () => {
  const srv = await startServer();
  const browser = await chromium.launch();
  const errors = [];
  const facts = { tabs: {} };
  try {
    const page = await browser.newPage({ viewport: { width: 844, height: 390 }, deviceScaleFactor: 1 });
    page.on('pageerror', (e) => errors.push(e.message));
    const url = srv.url;
    await page.goto(url);
    await page.evaluate(() => localStorage.clear());
    await page.evaluate(async () => {
      const g = await import('/src/game.ts');
      const F = await import('/src/data/factions/index.ts');
      const slots = await import('/src/saveSlots.ts');
      const now = Date.now();
      const s = g.newSaveData('hollow', now);
      g.applyStartLook(s, F.getFaction('hollow'), 0.5);
      s.name = '시험'; s.gender = 'male'; s.help.tutorialSeen = true; s.help.guides = {};
      s.runLog.runs.push({ at: now - 600_000 });
      s.nest.bond = 100; s.nest.hunger = 0; s.nest.weakened = false;
      slots.writeSlotSave(localStorage, s, 1); slots.touchSlot(localStorage, 1, now); slots.markTutorialDoneHere(localStorage, now);
    });
    await page.goto(url); await wait(1500);
    await page.getByRole('button', { name: '이어하기' }).click({ timeout: 5000 }); await wait(2500);
    for (let i = 0; i < 3; i++) await page.locator('.bha-confirm .bha-btn').filter({ hasText: /^(나중에|확인)$/ }).first().click({ timeout: 300 }).catch(() => {});
    await page.getByRole('button', { name: '가방' }).first().click({ timeout: 4000 }); await wait(900);
    await page.locator('[role="tab"]').filter({ hasText: /^스킨/ }).first().click({ timeout: 3000 }); await wait(600);
    const subs = await page.locator('.bha-skinbox [role="tablist"]').first().locator('[role="tab"]').allInnerTexts();
    for (let i = 0; i < subs.length; i++) {
      await page.locator('.bha-skinbox [role="tablist"]').first().locator('[role="tab"]').nth(i).click(); await wait(700);
      const label = subs[i].replace(/\s+/g, ' ').trim();
      facts.tabs[label] = await measure(page);
      if (i === 0) await page.screenshot({ path: path.join(OUT, '01-skin-character.png') });
    }
    facts.anyOverlap = Object.values(facts.tabs).flat().some((c) => c.overlap);
    await page.close();
  } finally {
    await browser.close();
    srv.stop();
  }
  facts.errors = errors;
  fs.writeFileSync(path.join(OUT, 'proof.json'), JSON.stringify(facts, null, 2));
  console.log(JSON.stringify({ anyOverlap: facts.anyOverlap, tabs: Object.fromEntries(Object.entries(facts.tabs).map(([k, v]) => [k, v.filter((c) => c.badge).map((c) => [c.name, c.badge, c.foot, c.overlap])])), errors }, null, 1));
})();
