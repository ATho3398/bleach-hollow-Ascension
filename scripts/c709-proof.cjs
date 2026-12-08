// C.709 proof (GDD 16절 v6.439 — 이어 하지 못한 모험 안내 = 토스트 2.5초, 재화 칩과 안 겹침): 1배 PC 844×390. 01 방 + 안내 토스트(같은 showToast 호출)
// 실행: node scripts/c709-proof.cjs [저장 폴더]
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('playwright');
const { startServer } = require('./c276-proof.cjs');

const OUT = path.resolve(process.argv[2] || path.join(__dirname, '..', 'docs/captures/c709'));
const PC = { viewport: { width: 844, height: 390 }, deviceScaleFactor: 1 };
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const srv = await startServer();
  const browser = await chromium.launch();
  const proof = { shots: [], errors: [], facts: {} };
  const page = await browser.newPage(PC);
  page.on('pageerror', (e) => proof.errors.push(e.message));
  try {
    await page.clock.install({ time: new Date('2026-12-08T12:00:00+09:00') });
    await page.goto(`${srv.url}?test=1`);
    await page.evaluate(() => localStorage.clear());
    await page.evaluate(async () => {
      const tm = await import('/src/engine/testMode.ts');
      const slots = await import('/src/saveSlots.ts');
      const store = tm.testStorage(localStorage);
      const now = Date.now();
      const s = tm.newTestSave('hollow', now);
      s.name = '시험'; s.gender = 'male'; s.help.tutorialSeen = true;
      tm.setForm(s, 't4:blood:physical', now);
      for (const id of ['heal-patch', 'battle-potion', 'heal-salve', 'med-cure', 'med-iv', 'med-energy']) s.shared.items[id] = 2;
      slots.writeSlotSave(store, s, 1);
      slots.touchSlot(store, 1, now);
    });
    await page.goto(`${srv.url}?test=1`);
    await wait(1500);
    await page.getByRole('button', { name: '이어하기' }).first().click({ timeout: 5000 }).catch(() => {});
    await wait(2500);
    for (let i = 0; i < 4; i++) await page.getByRole('button', { name: /^(확인|닫기|건너뛰기)$/ }).first().click({ timeout: 300 }).catch(() => {});
    // 이어 하지 못한 모험 안내 = app.ts showAbandonCard 와 같은 호출(토스트 2.5초)
    await page.evaluate(async () => {
      const n = await import('/src/ui/bha/nest.ts');
      n.showToast({ eyebrow: '모험 실패', title: '새 버전이 나와 모험이 실패로 끝났다.' }, 0, 2500);
    });
    await wait(500);
    proof.facts.toastShown = await page.evaluate(() => !!document.querySelector('.bha-toast'));
    proof.facts.overlap = await page.evaluate(() => {
      const t = document.querySelector('.bha-toast')?.getBoundingClientRect();
      const c = [...document.querySelectorAll('.bha-corner, .bha-room__chips, [class*="corner"]')].map((e) => e.getBoundingClientRect()).filter((r) => r.width > 0 && r.left > 500);
      return t ? c.some((r) => !(t.right <= r.left || t.left >= r.right || t.bottom <= r.top || t.top >= r.bottom)) : null;
    });
    await page.mouse.move(842, 388);
    await page.screenshot({ path: path.join(OUT, '01-room-abandon-toast.png') }); proof.shots.push('01-room-abandon-toast.png');
    await wait(2600);
    proof.facts.goneAfter3s = await page.evaluate(() => !document.querySelector('.bha-toast'));
  } catch (e) { proof.errors.push(String(e.message).split('\n')[0]); }
  finally {
    await browser.close(); srv.close?.();
    fs.writeFileSync(path.join(OUT, 'proof.json'), JSON.stringify(proof, null, 2));
    console.log(JSON.stringify(proof, null, 1));
    process.exit(0);
  }
})();
