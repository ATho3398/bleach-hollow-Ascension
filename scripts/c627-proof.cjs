// C.627 proof (GDD 13-1 튜토리얼 건너뛰기 — 긴급 버그 "내 계정으로 한번 다 깼는데 왜 안떠 건너뛰기"): 1배 844×390, 테스트 모드 아님, dev 가짜 클라우드(`?cloudfake`).
// 계정(Google) 서버 판 = 옛 클라이언트가 올린 꼴(공용 키 없음 · 요약에 마침 칸 없음)에 튜토리얼을 마친 슬롯 1. 처음 쓰는 기기에서 로그인 → 계정 판을 받음
// → 빈 슬롯 2 에 새 게임(종족·이름·성별) → 01 홈 안내 1/3 + 왼쪽 위 [튜토리얼 건너뛰기]
// 실행: node scripts/c627-proof.cjs [저장 폴더]
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('playwright');
const { startServer } = require('./c276-proof.cjs');

const OUT = path.resolve(process.argv[2] || path.join(__dirname, '..', 'docs/captures/c627'));
const PC = { viewport: { width: 844, height: 390 }, deviceScaleFactor: 1 };
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const srv = await startServer();
  const browser = await chromium.launch();
  const proof = { shots: [], errors: [], checks: {} };
  const C = proof.checks;
  const page = await browser.newPage(PC);
  page.on('pageerror', (e) => proof.errors.push(e.message.slice(0, 200)));
  const shot = async (n) => { await page.screenshot({ path: path.join(OUT, `${n}.png`) }); proof.shots.push(`${n}.png`); };
  try {
    await page.goto(srv.url);
    await page.evaluate(() => localStorage.clear());
    // 서버: 'fake-uid' 계정 = 다른 기기에서 튜토리얼을 마친 슬롯 1 (옛 꼴: common 없음 · 요약에 tutorialDone 없음)
    await page.evaluate(async () => {
      const g = await import('/src/game.ts');
      const b = await import('/src/saveBackup.ts');
      const c = await import('/src/cloudSave.ts');
      const t = await import('/src/tutorialSkip.ts');
      const s = g.newSaveData('hollow', 1_700_000_000_000);
      s.name = '호영';
      s.gender = 'male';
      t.skipTutorial(s, 1_700_000_000_000, 7);
      const text = b.serializeSave(s);
      const { tutorialDone, ...oldSummary } = c.summaryOf(s);
      const meta = { v: c.CLOUD_ACCOUNT_VERSION, format: g.SAVE_FORMAT_VERSION, savedAt: 1_700_000_600_000, device: 'pc', build: 'old', base: null,
        slots: [{ slot: 1, savedAt: 1_700_000_000_000, format: g.SAVE_FORMAT_VERSION, summary: oldSummary, hash: c.textHash(text) }], common: {} };
      localStorage.setItem('bha-cloud-fake', JSON.stringify({ user: null, accounts: { 'fake-uid': { meta, slots: [{ slot: 1, format: g.SAVE_FORMAT_VERSION, savedAt: 1_700_000_000_000, text }] } }, legacy: {}, active: {} }));
    });
    await page.goto(`${srv.url}?cloudfake`);
    await wait(1500);
    await page.locator('[data-set="gate-google"]').click();
    await wait(2500);
    C.afterLogin = await page.evaluate(() => ({ owner: localStorage.getItem('bha-cloud-owner'), slot1: !!localStorage.getItem('bleach-hollow-ascension.save'), record: localStorage.getItem('bleach-hollow-ascension.save.tutorialDone') }));
    // 빈 슬롯 2 에 새 게임
    await page.getByRole('button', { name: '새로 시작' }).click({ timeout: 5000 });
    await wait(400);
    await page.locator('.bha-slot[data-slot="2"]').click();
    await page.getByRole('button', { name: '확인' }).click({ timeout: 3000 }).catch(() => {});
    await wait(400);
    await page.locator('.bha-species__card').nth(1).click();
    await wait(300);
    await page.getByRole('button', { name: '네', exact: true }).click();
    await wait(400);
    const nm = page.locator('[data-ident="name"]');
    await nm.fill('권영');
    await nm.press('Enter');
    await wait(300);
    await page.locator('.bha-ident__gender[data-gender="male"]').click();
    await page.locator('.bha-ident .bha-btn--primary').last().click();
    await wait(6000); // 탄생 연출 → 홈 안내
    C.card = await page.evaluate(() => ({ step: document.querySelector('.bha-tut__step')?.textContent.trim() ?? null, title: document.querySelector('.bha-tut__title')?.textContent.trim() ?? null }));
    C.button = await page.evaluate(() => { const b = document.querySelector('[data-tut-skip]'); const r = b?.getBoundingClientRect(); return b ? { text: b.textContent.trim(), x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width), h: Math.round(r.height), visible: !b.hidden } : null; });
    C.slots = await page.evaluate(async () => {
      const slots = await import('/src/saveSlots.ts');
      return slots.allSlotSummaries(localStorage).map((s) => (s.state === 'ok' ? { slot: s.slot, factionId: s.factionId, tutorialDone: s.tutorialDone } : { slot: s.slot, state: s.state }));
    });
    C.loginRowUser = await page.evaluate(() => localStorage.getItem('bha-cloud-owner'));
    await shot('01-logged-in-new-slot-skip');
  } catch (e) {
    proof.errors.push(String(e && e.stack || e));
  } finally {
    fs.writeFileSync(path.join(OUT, 'proof.json'), JSON.stringify(proof, null, 2));
    console.log(JSON.stringify(proof, null, 2));
    await browser.close();
    srv.stop?.();
    process.exit(0);
  }
})();
