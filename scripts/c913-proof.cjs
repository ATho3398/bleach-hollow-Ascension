// C.913 '걸음' → '탐색한 방' 캡처 (1배): ① 걷기 화면 미로 막대 '방 m/N'·지도 칩 '탐색 n' (가로 844×390 · 세로 터치 384×796) ② 방 [모험 이어하기] '미로 · 탐색한 방 n개'
// 걷기 장면 = 엔진으로 몇 칸 걸은 원정을 중간 저장(activeExpedition)에 넣고 이어하기로 연다(C.750 방식).
// 실행: node scripts/c913-proof.cjs → docs/captures/c913/
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('playwright');
const { startServer } = require('./c276-proof.cjs');

const OUT = path.resolve(__dirname, '../docs/captures/c913');
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const VPS = [['land', { viewport: { width: 844, height: 390 }, deviceScaleFactor: 1 }], ['port', { viewport: { width: 384, height: 796 }, deviceScaleFactor: 1, isMobile: true, hasTouch: true }]];

async function seed(page, url, screen) {
  await page.goto(`${url}?test=1`);
  await page.evaluate(() => localStorage.clear());
  await page.evaluate(async (screen) => {
    const tm = await import('/src/engine/testMode.ts');
    const slots = await import('/src/saveSlots.ts');
    const E = await import('/src/engine/expedition/index.ts');
    const G = await import('/src/game.ts');
    const store = tm.testStorage(localStorage);
    const now = Date.now();
    const s = tm.newTestSave('hollow', now);
    s.name = '시험'; s.gender = 'male'; s.help.tutorialSeen = true;
    tm.testClearChapters(s, 1);
    const exp = E.createExpedition({ factionId: 'hollow', seed: 4242, runId: G.nextRunId(s), hunger: s.nest.hunger, condition: s.nest.condition, deck: [], build: s.build, evolution: s.evolution, stage: { id: '1-2', diff: 'normal' }, branch: { auto: true } });
    let snap = null;
    for (let g = 0; g < 400; g++) {
      E.drainEvents(exp);
      const before = JSON.parse(JSON.stringify(E.serializeExpedition(exp, 1, now)));
      if (exp.phase !== 'moving') break;
      E.advance(exp);
      if (exp.phase === 'battle') { snap = before; break; }
    }
    s.activeExpedition = snap ?? E.serializeExpedition(exp, 1, now);
    s.activeExpedition.exp.branch.auto = false;
    s.lastScreen = screen;
    slots.writeSlotSave(store, s, 1);
    slots.touchSlot(store, 1, now);
  }, screen);
}

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const srv = await startServer();
  const browser = await chromium.launch();
  const proof = { errors: [], facts: {} };
  try {
    for (const [ori, opt] of VPS) {
      const page = await (await browser.newContext(opt)).newPage();
      page.on('pageerror', (e) => proof.errors.push(`${ori}: ${e.message}`));
      await seed(page, srv.url, 'expedition');
      await page.goto(`${srv.url}?test=1`); await wait(1500);
      await page.getByRole('button', { name: '이어하기' }).click({ timeout: 5000 }).catch(() => {});
      await wait(1500);
      proof.facts[`${ori}-walk`] = await page.evaluate(() => ({ chip: document.querySelector('.bha-mazehud__steps')?.textContent ?? null, meter: [...document.querySelectorAll('.bha-meter')].map((m) => m.textContent).find((t) => t.includes('미로')) ?? null, step: /걸음/.test(document.body.innerText) }));
      await page.screenshot({ path: path.join(OUT, `${ori}-1-walk.png`) });
      if (ori === 'land') {
        await seed(page, srv.url, 'room');
        await page.goto(`${srv.url}?test=1`); await wait(1500);
        await page.getByRole('button', { name: '이어하기' }).click({ timeout: 5000 }).catch(() => {});
        await wait(1500);
        for (let i = 0; i < 4; i++) await page.locator('.bha-confirm .bha-btn, .bha-overlay .bha-btn').filter({ hasText: /^(나중에|닫기|확인|건너뛰기)$/ }).first().click({ timeout: 300 }).catch(() => {});
        proof.facts.room = await page.evaluate(() => ({ resume: /탐색한 방/.test(document.body.innerText), step: /걸음/.test(document.body.innerText) }));
        await page.screenshot({ path: path.join(OUT, `${ori}-2-room-resume.png`) });
      }
      await page.context().close();
    }
  } catch (e) { proof.errors.push(String(e).slice(0, 300)); }
  fs.writeFileSync(path.join(OUT, 'proof.json'), JSON.stringify(proof, null, 2));
  console.log(JSON.stringify(proof, null, 1));
  await browser.close();
  srv.stop?.();
})();
