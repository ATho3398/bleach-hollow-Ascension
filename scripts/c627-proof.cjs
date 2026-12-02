// C.627 proof (GDD 16-1 v6.348 '슬롯 줄 이름 = 내가 지은 캐릭터 이름'): 불러오기 화면 1배 844×390.
// 슬롯 1 = 사신 '이치고'(1단계) · 슬롯 2 = 호로 '그림죠'(3단계) · 슬롯 3 = 이름 없는 옛 세이브(호로 2단계 — 단계 이름 그대로).
// 01 불러오기 목록(슬롯 1 골라 오른쪽 상세) · 02 슬롯 2 고름. facts.json = 줄 글. 실행: node scripts/c627-proof.cjs [저장 폴더]
const path = require('node:path');
const fs = require('node:fs');
const { chromium } = require('playwright');
const { startServer } = require('./c276-proof.cjs');
const OUT = path.resolve(process.argv[2] || path.join(__dirname, '..', 'docs/captures/c627'));
fs.mkdirSync(OUT, { recursive: true });
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
(async () => {
  const srv = await startServer();
  const b = await chromium.launch();
  const page = await b.newPage({ viewport: { width: 844, height: 390 }, deviceScaleFactor: 1 });
  page.on('pageerror', (e) => console.log('ERR', e.message));
  await page.goto(srv.url); await wait(400);
  await page.evaluate(async () => {
    localStorage.clear();
    const g = await import('/src/game.ts'); const slots = await import('/src/saveSlots.ts'); const tut = await import('/src/engine/tutorial.ts');
    const mk = (fid, name, tier) => { const s = g.newSaveData(fid, Date.now()); s.name = name; s.gender = 'male'; s.help.tutorialSeen = true; for (const id of tut.GUIDE_IDS) s.help.guides[id] = 'done'; s.evolution.tierIndex = tier; return s; };
    slots.writeSlotSave(localStorage, mk('shinigami', '이치고', 0), 1); slots.touchSlot(localStorage, 1, Date.now() - 3600_000);
    slots.writeSlotSave(localStorage, mk('hollow', '그림죠', 2), 2); slots.touchSlot(localStorage, 2, Date.now() - 600_000);
    slots.writeSlotSave(localStorage, mk('hollow', null, 1), 3); slots.touchSlot(localStorage, 3, Date.now() - 86400_000);
    localStorage.setItem('bha-fullscreen-start', '0');
  });
  await page.goto(srv.url); await wait(1200);
  await page.getByRole('button', { name: /불러오기/ }).first().evaluate((e) => e.click());
  await wait(1200);
  await page.locator('.bha-slot[data-slot="1"]').first().click().catch(() => {});
  await wait(500);
  const rows = await page.evaluate(() => [...document.querySelectorAll('.bha-slot')].map((r) => r.textContent.replace(/\s+/g, ' ').trim()));
  const head = await page.evaluate(() => document.querySelector('.bha-slotpage__sel-main')?.textContent ?? null);
  await page.screenshot({ path: path.join(OUT, '01-load-slot1.png') });
  await page.locator('.bha-slot[data-slot="2"]').first().click().catch(() => {});
  await wait(500);
  const head2 = await page.evaluate(() => document.querySelector('.bha-slotpage__sel-main')?.textContent ?? null);
  await page.screenshot({ path: path.join(OUT, '02-load-slot2.png') });
  fs.writeFileSync(path.join(OUT, 'facts.json'), JSON.stringify({ rows, head, head2 }, null, 2));
  console.log(JSON.stringify({ rows, head, head2 }, null, 1));
  await b.close(); srv.stop();
})();
