// C.732 proof: 자동 진행 버그·잠금 5건 (GDD 6-17 v6.462). PC 844×390 1배.
// 세이브는 dev 서버(C725_DEV)에서 testMode 로 만들고 localStorage 째 배포 빌드(C725_URL = vite preview)로 옮겨 찍는다.
// 실행: C725_DEV=http://localhost:5173/ C725_URL=http://localhost:4173/ node scripts/c732-proof.cjs [저장 폴더]
// 01 갈림길 카드(출구 쪽 없음) · 02 자동 진행 중 전투(잠금 + 중지) · 03 환생 0회 모험 준비(잠긴 자동 진행) · 04 설정 창(모두 선택/해제) · 05 설정 창 모두 해제 뒤
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('playwright');

const DEV = process.env.C725_DEV || 'http://localhost:5173/';
const URL_ = process.env.C725_URL || 'http://localhost:4173/';
const OUT = path.resolve(process.argv[2] || path.join(__dirname, '..', 'docs/captures/c732'));
const PC = { viewport: { width: 844, height: 390 }, deviceScaleFactor: 1 };
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

async function makeStore(browser, rebirths) {
  const page = await browser.newPage(PC);
  await page.goto(`${DEV}?test=1`);
  await page.evaluate(() => localStorage.clear());
  const dump = await page.evaluate(async (rb) => {
    const tm = await import('/src/engine/testMode.ts');
    const slots = await import('/src/saveSlots.ts');
    const store = tm.testStorage(localStorage);
    const now = Date.now();
    const s = tm.newTestSave('hollow', now);
    s.name = '시험'; s.gender = 'male'; s.help.tutorialSeen = true;
    tm.setForm(s, 't4:blood:physical', now);
    tm.testClearChapters(s, 1);
    s.rebirth.count = rb;
    slots.writeSlotSave(store, s, 1);
    slots.touchSlot(store, 1, now);
    return Object.fromEntries(Object.keys(localStorage).map((k) => [k, localStorage.getItem(k)]));
  }, rebirths);
  await page.close();
  return dump;
}

async function toPlan(browser, rebirths, proof, tag) {
  const dump = await makeStore(browser, rebirths);
  const page = await browser.newPage(PC);
  page.on('pageerror', (e) => proof.errors.push(`${tag}: ${e.message}`));
  await page.goto(`${URL_}?test=1`);
  await page.evaluate((d) => { localStorage.clear(); for (const [k, v] of Object.entries(d)) localStorage.setItem(k, v); }, dump);
  await page.goto(`${URL_}?test=1`);
  await wait(1500);
  const cont = page.getByRole('button', { name: '이어하기' });
  if (await cont.count()) await cont.click({ timeout: 5000 });
  await wait(2500);
  for (let i = 0; i < 4; i++) await page.getByRole('button', { name: /^(확인|닫기|건너뛰기)$/ }).first().click({ timeout: 300 }).catch(() => {});
  await page.locator('.bha-prop--outside').first().click(); await wait(900);
  await page.locator('.bha-worldmap [data-place="adventure"]').first().click(); await wait(1800);
  await page.locator('.bha-chmap__node').filter({ hasText: '2-1' }).first().click({ timeout: 8000 }); await wait(700);
  await page.getByRole('button', { name: '출발 준비' }).first().click(); await wait(1500);
  return page;
}

const expState = (page) => page.evaluate(() => {
  const e = window.__bhaExp; const b = e && e.branch;
  return b ? { phase: e.phase, auto: b.auto, visited: b.visited.length, hp: e.hpFraction ?? 1, cards: document.querySelectorAll('.bha-mazecard').length, goalTags: document.querySelectorAll('.bha-mazecard__goal').length, sheet: !!document.querySelector('.bha-lapend') } : null;
});

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const browser = await chromium.launch();
  const proof = { errors: [] };

  // ③ 환생 0회 — 잠긴 [자동 진행]: 눌러도 설정 창이 안 열린다
  {
    const page = await toPlan(browser, 0, proof, 'rb0');
    const btn = page.locator('[data-auto-start]').first();
    proof.locked = { attr: await btn.getAttribute('data-auto-start'), text: (await btn.textContent()).trim() };
    await page.screenshot({ path: path.join(OUT, '03-plan-rebirth0-locked.png') });
    await btn.click({ force: true }); await wait(600);
    proof.locked.dialogOpened = await page.locator('[data-dialog-id="auto-run"], .bha-autoabs__group').count();
    // ① 수동 출발 → 첫 갈림길 카드 (출구 쪽 표시 없음)
    await page.getByRole('button', { name: /^출발$/ }).first().click();
    let fork = null;
    if (process.env.SKIP_FORK) { await page.close(); fork = 'skipped'; }
    for (let t = 0; t < 2400 && !fork; t++) { // 수동 출발 → 첫 갈림길 (전투는 이기고 흡수는 놓아주기)
      const s = await expState(page);
      if (s && s.phase === 'battle') { await wait(200); }
      if (s && s.cards > 0) { fork = s; await wait(500); await page.screenshot({ path: path.join(OUT, '01-junction-no-exit.png') }); }
      // 전투가 열리면 이 단계 증명엔 필요 없으니 그냥 기다린다(자동 공격으로 끝남) — 흡수 화면은 놓아주기
      await page.getByRole('button', { name: /하러 가기|^계속$|결과 보기/ }).first().click({ timeout: 50 }).catch(() => {});
      await page.locator('button:has-text("놓아주기")').last().click({ timeout: 50 }).catch(() => {});
      await wait(100);
    }
    proof.fork = fork;
    if (fork !== 'skipped') await page.close();
  }

  if (process.env.ONLY_FORK) { await browser.close(); console.log(JSON.stringify(proof)); return; }
  // ④ 환생 1회 — 설정 창 [모두 선택][모두 해제] → ② 자동 진행 중 전투 잠금 → 휴식 칸 통과 관찰
  {
    const page = await toPlan(browser, 1, proof, 'rb1');
    const btn = page.locator('[data-auto-start]').first();
    proof.unlockedAttr = await btn.getAttribute('data-auto-start');
    await btn.click(); await wait(700);
    await page.screenshot({ path: path.join(OUT, '04-settings-bulk.png') });
    await page.locator('[data-auto-absorb-none="흡수할 속성"]').click(); await wait(200);
    proof.afterNone = await page.locator('[data-auto-absorb][aria-checked="true"]').count();
    await page.screenshot({ path: path.join(OUT, '05-settings-none-elements.png') });
    await page.locator('[data-auto-absorb-all="흡수할 속성"]').click(); await wait(200);
    proof.afterAll = await page.locator('[data-auto-absorb][aria-checked="true"]').count();
    await page.getByRole('button', { name: /^진행$/ }).first().click(); await wait(500);
    // 전투 화면이 열리면 잠금 캡처 + 눌러도 안 되는지
    let shot = false;
    const log = [];
    let last = '';
    const t0 = Date.now();
    for (let t = 0; t < 2400; t++) {
      const lock = await page.locator('[data-auto-run="battle"]').count();
      if (lock && !shot) {
        await wait(2200);
        await page.screenshot({ path: path.join(OUT, '02-battle-autolock.png') });
        shot = true;
        // 블록 칸·일시정지를 눌러 본다 — 덮개가 받아서 아무 일도 없어야 한다
        const before = await page.evaluate(() => document.querySelectorAll('.bha-overlay').length);
        await page.mouse.click(150, 330); await page.mouse.click(660, 40); await page.mouse.click(620, 325); await wait(300); // 블록 칸 · 일시정지 · 기술 블록 ([중지] 자리는 피한다)
        await page.keyboard.press('Escape'); await wait(300);
        proof.pressBlocked = { overlaysBefore: before, overlaysAfter: await page.evaluate(() => document.querySelectorAll('.bha-overlay').length), stillLocked: await page.locator('[data-auto-run="battle"]').count() };
      }
      const s = await expState(page);
      const key = s ? `${s.phase}${s.sheet ? '+sheet' : ''}` : (lock ? 'battle-screen' : 'other');
      if (key !== last) { log.push({ ms: Date.now() - t0, key, visited: s && s.visited, hp: s && Math.round(s.hp * 100) }); last = key; }
      if (s && s.phase === 'ended') break;
      if (!s && !lock && Date.now() - t0 > 5000) { const r = await page.locator('.bha-result, [data-result]').count(); if (r) { log.push({ ms: Date.now() - t0, key: 'result-screen' }); break; } }
      if (shot && log.some((l, i) => l.key === 'nest-choice' && log.slice(i + 1).some((m) => m.key === 'moving'))) break;
      await wait(100);
      if (Date.now() - t0 > 240000) break;
    }
    proof.autoLog = log;
    proof.restPassed = log.some((l, i) => l.key === 'nest-choice' && log.slice(i + 1).some((m) => m.key === 'moving'));
    proof.sheetShownInAuto = log.some((l) => l.key.includes('+sheet'));
    await page.close();
  }

  await browser.close();
  fs.writeFileSync(path.join(OUT, 'proof.json'), JSON.stringify(proof, null, 2));
  console.log(JSON.stringify(proof, null, 2));
})();
