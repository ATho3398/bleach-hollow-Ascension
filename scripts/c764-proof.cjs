// C.764 전투력·권장 전투력 캡처 (1배 844×390): 방 상태 박스 전투력 줄 → 바뀐 몫 +n 떠오름 → 능력치 창 맨 위 → 탑 다음 층 권장 전투력 → 일반 모험 스테이지 창. 저장 = docs/captures/c764/
// 실행: node scripts/c764-proof.cjs
const path = require('node:path');
const fs = require('node:fs');
const { chromium } = require('playwright');
const { startServer } = require('./c276-proof.cjs');

const OUT = path.resolve(__dirname, '../docs/captures/c764');
fs.mkdirSync(OUT, { recursive: true });
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

(async () => {
  const srv = await startServer();
  const browser = await chromium.launch();
  const errors = [];
  try {
    const page = await browser.newPage({ viewport: { width: 844, height: 390 }, deviceScaleFactor: 1 });
    page.on('pageerror', (e) => errors.push(e.message));
    const shot = async (name, ms = 300) => { await wait(ms); await page.screenshot({ path: path.join(OUT, `${name}.png`) }); console.log('saved', name); };
    const url = srv.url;
    await page.goto(`${url}?test=1`);
    await page.evaluate(() => localStorage.clear());
    await page.evaluate(async () => {
      const tm = await import('/src/engine/testMode.ts');
      const slots = await import('/src/saveSlots.ts');
      const store = tm.testStorage(localStorage);
      const now = Date.now();
      const s = tm.newTestSave('shinigami', now);
      s.name = '시험'; s.gender = 'male'; s.help.tutorialSeen = true;
      tm.fillAllUnlocked(s, now);
      tm.setForm(s, 't3:normal', now);
      tm.setCustomStats(s, { hp: 110, atk: 120, int: 90, def: 95, spr: 90, aspd: 80, bspd: 80 });
      slots.writeSlotSave(store, s, 1); slots.touchSlot(store, 1, now);
    });
    await page.goto(`${url}?test=1`); await wait(1500);
    await page.getByRole('button', { name: '이어하기' }).click({ timeout: 5000 }); await wait(2500);
    for (let i = 0; i < 4; i++) await page.getByRole('button', { name: /^(확인|닫기|건너뛰기)$/ }).first().click({ timeout: 300 }).catch(() => {});
    await shot('01-room-power');
    // 바뀐 몫 떠오름: 기억한 값을 낮춰 두고(진화·흡수 뒤와 같은 상황) 상태 화면 → 방으로 다시
    await page.evaluate(async () => {
      const m = await import('/src/ui/bha/combatPower.ts');
      const n = Number(document.querySelector('[data-combat-power]')?.getAttribute('data-combat-power') ?? 0);
      m.powerDelta('shinigami', n - 312);
    });
    await page.locator('.bha-room__status').first().click(); await wait(500);
    console.log('delta?', await page.evaluate(() => [...document.querySelectorAll('[data-power-delta]')].map((e) => e.outerHTML).join(' | ')), await page.evaluate(() => performance.getEntriesByType('resource').map((r) => r.name).filter((n) => n.includes('combatPower')).join(' ')));
    await shot('02-status-power-delta', 50);
    await page.keyboard.press('Escape'); await wait(900);
    await page.evaluate(async () => {
      const m = await import('/src/ui/bha/combatPower.ts');
      const n = Number(document.querySelector('[data-combat-power]')?.getAttribute('data-combat-power') ?? 0);
      m.powerDelta('shinigami', n + 140);
    });
    await page.getByRole('button', { name: '가방' }).first().click({ timeout: 4000 }); await wait(700);
    await page.keyboard.press('Escape'); await wait(700);
    await shot('03-room-power-minus', 50);
    // 월드맵 → 탑 · 모험(스테이지 창)
    await page.getByRole('button', { name: '월드맵' }).first().click({ timeout: 4000 }); await wait(1200);
    await page.getByRole('button', { name: '특수던전' }).first().click({ timeout: 4000 }); await wait(1500);
    await shot('04-tower-rec-power');
    const tabs = await page.evaluate(() => [...document.querySelectorAll('[role="tab"], button')].map((b) => (b.textContent || '').trim()).filter(Boolean).slice(0, 40).join(' / '));
    console.log('tabs', tabs);
    await page.getByRole('tab', { name: /보스/ }).first().click({ timeout: 3000 }).catch(() => console.log('no boss tab')); await wait(1000);
    await shot('05-bossrush-rec-power');
    await page.keyboard.press('Escape'); await wait(1000);
    await page.getByRole('button', { name: '모험' }).first().click({ timeout: 4000 }); await wait(1500);
    const n = page.locator('.bha-chmap__node, [data-stage]').first();
    await n.click({ timeout: 3000 }).catch(() => console.log('no stage node')); await wait(900);
    await shot('06-stage-rec-power');
    await page.close();
  } catch (e) { errors.push(String(e && e.stack || e)); }
  finally { await browser.close(); srv.stop(); }
  if (errors.length) console.log(errors.join('\n'));
  process.exit(0);
})();
