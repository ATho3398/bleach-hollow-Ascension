// C.694 proof (GDD 13-2 — 사용자 2026-12-08 "튜토리얼, 좀 걸어가다가 위 아래 선택지 나오게 하라니까. 그리고 튜토창 ㅇㅋ만 눌렀는데 선택지 지맘대로 선택함. 그리고 상자도, 선택하고 바로나와버려서 정신없음. 좀 걷다가 상자 나와야지."): 1배 PC 844×390.
// 새 캐릭터 → 튜토리얼 첫 모험: 01 출발 · 02 걷는 중(갈림길 전) · 03 갈림길 안내 → 기기 ✓ 를 빠르게 3번(안내 닫기 + 남는 ✓) → 03b 카드 그대로 기다림 · 04 고른 뒤 걷는 중 · 05 상자
// 실행: node scripts/c694-proof.cjs [저장 폴더]   (C276_URL 이 있으면 그 서버)
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('playwright');
const { startServer } = require('./c276-proof.cjs');

const OUT = path.resolve(process.argv[2] || path.join(__dirname, '..', 'docs/captures/c694'));
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const srv = await startServer();
  const browser = await chromium.launch();
  const proof = { shots: [], errors: [], facts: {} };
  const page = await browser.newPage({ viewport: { width: 844, height: 390 }, deviceScaleFactor: 1 });
  page.on('pageerror', (e) => proof.errors.push(e.message));
  const shot = async (name) => { await page.screenshot({ path: path.join(OUT, `${name}.png`) }); proof.shots.push(`${name}.png`); };
  const st = () => page.evaluate(() => ({ nav: document.documentElement.dataset.bhaNav, guide: document.querySelector('.bha-tut')?.dataset.tutorial ?? null, sheet: !!document.querySelector('[data-branch-sheet]'), chest: !!document.querySelector('.bha-walk__ahead [class*="chest"], .bha-walk__ahead .is-chest, [data-ahead="chest"]'), steps: document.querySelector('.bha-mazehud .bha-num, .bha-exp__mazehud .bha-num')?.textContent ?? null, msg: document.querySelector('.bha-exp__msg')?.textContent ?? '' }));
  try {
    await page.goto(srv.url);
    await page.evaluate(() => localStorage.clear());
    await page.goto(srv.url);
    await wait(1200);
    await page.getByRole('button', { name: '새로 시작' }).click();
    await wait(300);
    await page.locator('.bha-slot').first().click();
    await page.getByRole('button', { name: '확인' }).click();
    await wait(300);
    await page.locator('.bha-species__card').nth(0).click();
    await wait(300);
    const yes = page.getByRole('button', { name: '네', exact: true });
    if (await yes.count()) await yes.first().click();
    await wait(400);
    await page.locator('.bha-ident__gender').nth(0).click();
    await page.locator('[data-ident="done"]').click();
    await wait(2500);
    // 방 안내 → 월드맵 → 모험 (카드가 가리키는 대상을 누른다)
    let t0 = 0;
    for (let i = 0; i < 120; i++) {
      const s = await st();
      if (s.nav?.includes('expedition')) { t0 = Date.now(); break; }
      await page.evaluate(() => { const vis = (e) => e && e.getClientRects().length > 0 && !e.disabled; const tut = [...document.querySelectorAll('.bha-tut')].pop(); if (!tut) return; const sel = tut.dataset.devOnly; if (sel) { const t = [...document.querySelectorAll(sel)].find(vis); if (t) return t.click(); } const nb = [...tut.querySelectorAll('.bha-tut__card button')].filter(vis).filter((b) => !/이전|건너뛰기/.test(b.textContent)).pop(); if (nb) nb.click(); });
      await wait(400);
    }
    // 원정 첫 안내(first-run 등)를 넘기며 걷는다 — 갈림길 안내가 뜰 때까지. 안내가 없고 걷는 중인 장면을 찍는다
    const passCard = () => page.evaluate(() => { const vis = (e) => e && e.getClientRects().length > 0 && !e.disabled; const tut = [...document.querySelectorAll('.bha-tut')].pop(); if (!tut || tut.dataset.tutorial === 'first-junction') return false; const sel = tut.dataset.devOnly; if (sel) { const t = [...document.querySelectorAll(sel)].find(vis); if (t) { t.click(); return true; } } const nb = [...tut.querySelectorAll('.bha-tut__card button')].filter(vis).filter((b) => !/이전|건너뛰기/.test(b.textContent)).pop(); if (nb) { nb.click(); return true; } return false; });
    let departShot = false;
    let walkShot = false;
    let walkStart = 0;
    for (let i = 0; i < 200; i++) {
      const s = await st();
      if (s.guide === 'first-junction') break;
      if (!s.guide && !departShot) { departShot = true; walkStart = Date.now(); await shot('01-depart'); }
      else if (!s.guide && departShot && !walkShot && Date.now() - walkStart > 1500) { walkShot = true; proof.facts.walking = s; await shot('02-walking-before-junction'); }
      if (s.guide) await passCard();
      await wait(200);
    }
    proof.facts.walkToJunctionMs = walkStart ? Date.now() - walkStart : null;
    await wait(800);
    await shot('03-junction-guide');
    // 안내 닫기 + 남는 ✓ 두 번 (빠르게)
    const ok = page.locator('.bha-dev__btn[aria-label="확정"]').first();
    const trace = [];
    const sel = () => page.evaluate(() => { const e = document.querySelector('.bha-sel'); return e ? `${e.className.split(' ')[0]}:${(e.textContent || '').trim().slice(0, 8)}:${e.dataset.devHoldUntil ? Math.round(Number(e.dataset.devHoldUntil) - performance.now()) : '-'}` : null; });
    for (let k = 0; k < 6 && (await st()).guide; k++) { await ok.click(); await wait(120); trace.push(`ok${k} ${JSON.stringify(await st())} sel=${await sel()}`); }
    await ok.click(); await wait(120); trace.push(`extra1 ${JSON.stringify(await st())} sel=${await sel()}`);
    await ok.click(); trace.push(`extra2 ${JSON.stringify(await st())} sel=${await sel()}`);
    proof.facts.trace = trace;
    await wait(1500);
    proof.facts.afterRapidOk = await st();
    await shot('03b-junction-waiting');
    await page.locator('.bha-mazecard').first().click();
    const tPick = Date.now();
    await wait(900);
    proof.facts.afterPick = await st();
    await shot('04-walking-after-pick');
    for (let i = 0; i < 60 && !(await page.evaluate(() => /상자/.test(document.querySelector('.bha-lcd')?.innerText ?? '') || !!document.querySelector('.bha-walk__ahead *'))); i++) await wait(200);
    proof.facts.chestAfterPickMs = Date.now() - tPick;
    await wait(700);
    await shot('05-chest');
  } catch (e) {
    proof.errors.push(String(e.message).split('\n')[0]);
  } finally {
    await browser.close();
    srv.stop?.();
    fs.writeFileSync(path.join(OUT, 'proof.json'), JSON.stringify(proof, null, 2));
    console.log(JSON.stringify(proof));
    process.exit(0);
  }
})();
