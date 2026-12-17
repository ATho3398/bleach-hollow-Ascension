// C.785 일괄 강화 목표 버튼 [<<][<10][<] +n [>][10>][>>] 캡처 (1배, 가로 844×390 · 세로 390×844): 사신·호로. 저장 = docs/captures/c785/
// 실행: node scripts/c785-proof.cjs
const path = require('node:path');
const { chromium } = require('playwright');
const { startServer } = require('./c276-proof.cjs');

const OUT = path.resolve(__dirname, '../docs/captures/c785');
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
/** 예시 상태(L3 시안과 같은 값): 4단계 진화체, 손잡이 +40 · 코등이 +20 · 칼날 +50 · 각인 +40 (100강 눈금)(칸 1 = 레어 각인석) */
const WEAPON = { parts: { handle: 40, guard: 20, blade: 50, engrave: 40 }, engraves: ['eg:aspd:rare'] };

async function open(page, url, faction, gold, stones) {
  await page.goto(`${url}?test=1`);
  await page.evaluate(() => localStorage.clear());
  await page.evaluate(async ({ faction, WEAPON, gold, stones }) => {
    const tm = await import('/src/engine/testMode.ts');
    const slots = await import('/src/saveSlots.ts');
    const store = tm.testStorage(localStorage);
    const now = Date.now();
    const s = tm.newTestSave(faction, now);
    s.name = '시험'; s.gender = 'male'; s.help.tutorialSeen = true;
    tm.setForm(s, 't4:water:physical', now);
    s.weapon = WEAPON;
    s.shared.refineStones = stones; s.shared.tradeCoins = gold;
    slots.writeSlotSave(store, s, 1); slots.touchSlot(store, 1, now);
  }, { faction, WEAPON, gold, stones });
  await page.goto(`${url}?test=1`); await wait(1500);
  await page.getByRole('button', { name: '이어하기' }).click({ timeout: 5000 }); await wait(2500);
  for (let i = 0; i < 4; i++) await page.getByRole('button', { name: /^(확인|닫기|건너뛰기)$/ }).first().click({ timeout: 300 }).catch(() => {});
  await page.getByRole('button', { name: '가방' }).first().click({ timeout: 4000 }); await wait(700);
  await page.locator('.bha-chest-page .bha-lcdpage__aside [role="tab"]', { hasText: '무기' }).first().click(); await wait(800);
}

(async () => {
  const srv = await startServer();
  const browser = await chromium.launch();
  const errors = [];
  try {
    for (const faction of ['shinigami', 'hollow']) for (const portrait of [false, true]) {
      const page = await browser.newPage({ viewport: portrait ? { width: 390, height: 844 } : { width: 844, height: 390 }, deviceScaleFactor: 1 });
      page.on('pageerror', (e) => errors.push(e.message));
      // 호로 = 재료 적음(상한 걸림) · 사신 = 넉넉
      await open(page, srv.url, faction, faction === 'hollow' ? 1240 : 98630, faction === 'hollow' ? 9 : 60);
      const tag = `${faction}-${portrait ? 'portrait' : 'landscape'}`;
      await page.locator('.bha-wpcard[data-part="engrave"]').click(); await wait(700);
      await page.locator('[data-act="weapon-enhance-bulk"]').click(); await wait(400);
      const tgt = () => page.locator('.bha-bulk__num').getAttribute('data-target');
      const seq = [];
      await page.locator('[data-bulk-step="inc10"]').click(); seq.push(['10>', await tgt()]);
      await page.locator('[data-bulk-step="inc"]').click(); seq.push(['>', await tgt()]);
      await page.screenshot({ path: path.join(OUT, `${tag}-1-step.png`) });
      await page.locator('[data-bulk-step="max"]').click(); seq.push(['>>', await tgt()]);
      const dis = await page.locator('[data-bulk-step]').evaluateAll((bs) => bs.map((b) => `${b.dataset.bulkStep}:${b.disabled ? 'x' : 'o'}`).join(' '));
      await page.screenshot({ path: path.join(OUT, `${tag}-2-max.png`) });
      await page.locator('[data-bulk-step="dec10"]').click(); seq.push(['<10', await tgt()]);
      await page.locator('[data-bulk-step="min"]').click(); seq.push(['<<', await tgt()]);
      // 잘림 검사: 버튼 6개가 창 안에 다 들어오나
      const clip = await page.evaluate(() => { const w = document.querySelector('.bha-bulkmodal').getBoundingClientRect(); return [...document.querySelectorAll('[data-bulk-step]')].filter((b) => { const r = b.getBoundingClientRect(); return r.left < w.left || r.right > w.right || r.top < w.top || r.bottom > w.bottom; }).length; });
      console.log(tag, seq.map(([k, v]) => `${k}→${v}`).join(' '), '|', dis, '| 잘린 버튼', clip);
      await page.close();
    }
  } catch (e) { errors.push(String(e && e.stack || e)); }
  finally { await browser.close(); srv.stop(); }
  console.log(errors.length ? errors.join('\n') : '오류 0');
  process.exit(0);
})();
