// C.884 캡처: 테스트 모드 + 모든 스킨 보유 세이브 → 가방 > 스킨 > 캐릭터 > 진화체 > 호로 칸. 폰 796×384 1배.
// 실행: node scripts/c884-skin-hollow.cjs <파일 이름(예 01-before.png)>
const path = require('node:path');
const fs = require('node:fs');
const { chromium } = require('playwright');
const { startServer } = require('./c276-proof.cjs');

const OUT = path.resolve(__dirname, '../docs/captures/c884');
fs.mkdirSync(OUT, { recursive: true });
const name = process.argv[2] || 'shot.png';
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
(async () => {
  const srv = await startServer();
  const browser = await chromium.launch();
  const errors = [];
  try {
    const page = await browser.newPage({ viewport: { width: 796, height: 384 }, deviceScaleFactor: 1 });
    page.on('pageerror', (e) => errors.push(e.message));
    await page.goto(srv.url);
    await page.evaluate(async () => {
      localStorage.clear();
      const g = await import('/src/game.ts');
      const F = await import('/src/data/factions/index.ts');
      const S = await import('/src/data/skins/index.ts');
      const shop = await import('/src/data/shop/index.ts');
      const now = Date.now();
      const s = g.newSaveData('hollow', now);
      g.applyStartLook(s, F.getFaction('hollow'), 0.5);
      s.name = '시험'; s.gender = 'male'; s.help.tutorialSeen = true; s.help.guides = {};
      s.runLog.runs.push({ at: now - 600_000 });
      s.nest.bond = 100; s.nest.hunger = 0; s.nest.weakened = false;
      for (const d of S.skinsFor('hollow')) if (!s.shared.cosmetics.includes(shop.skinItemId(d.id))) s.shared.cosmetics.push(shop.skinItemId(d.id));
      localStorage.setItem('bha-save-test', JSON.stringify(s));
      localStorage.setItem('bha-test-mode', '1');
    });
    await page.goto(srv.url); await wait(1500);
    await page.getByRole('button', { name: '이어하기' }).click({ timeout: 5000 }).catch(() => {}); await wait(2500);
    for (let i = 0; i < 3; i++) await page.locator('.bha-confirm .bha-btn').filter({ hasText: /^(나중에|확인)$/ }).first().click({ timeout: 300 }).catch(() => {});
    await page.getByRole('button', { name: '가방' }).first().click({ timeout: 4000 }); await wait(900);
    await page.locator('[role="tab"]').filter({ hasText: /^스킨/ }).first().click({ timeout: 3000 }); await wait(600);
    await page.locator('[role="tab"]').filter({ hasText: /^캐릭터/ }).first().click({ timeout: 3000 }).catch(() => {}); await wait(900);
    const cards = await page.evaluate(() => [...document.querySelectorAll('.bha-skinpick .bha-itemcard')].map((c) => `${c.querySelector('.bha-itemcard__name')?.textContent}|${c.querySelector('.bha-itemcard__detail')?.textContent ?? ''}`));
    await page.screenshot({ path: path.join(OUT, name) });
    console.log(JSON.stringify({ cards, errors }));
  } finally { await browser.close(); process.exit(0); }
})();
