// C.703 proof (GDD 6-17 자동 — 사용자 2026-12-08 "자동은 모험 준비창에 자동진행 버튼 만들고 그거로 진행. 자동진행 누르면 자동진행에 대한 설정창 띄우고. 설정창에 진행 버튼 하단에 메인고정으로 놔두고 자동 진행 눌러놓은 상태에선 화면 페이드? 걸고 자동 진행 중 보여주고, 일케하면 수동 모험할 때 자동 흡수 설정 이딴거 안봐도 되잖아"): 1배 PC 844×390.
// 01 모험 준비 [자동 진행][출발] · 02 자동 진행 설정 창(아래 [진행]) · 03 자동 진행 중 덮개 · (자동 흡수 기록 auto: true 확인) · 04 수동 흡수 화면(자동 흡수 설정 버튼 없음)
// 실행: node scripts/c703-proof.cjs [저장 폴더]   (C276_URL 이 있으면 그 서버)
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('playwright');
const { startServer } = require('./c276-proof.cjs');
const { seedSave } = require('./back-audit.cjs');

const OUT = path.resolve(process.argv[2] || path.join(__dirname, '..', 'docs/captures/c703'));
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const srv = await startServer();
  const browser = await chromium.launch();
  const proof = { shots: [], errors: [], facts: {} };
  const page = await browser.newPage({ viewport: { width: 844, height: 390 }, deviceScaleFactor: 1 });
  page.on('pageerror', (e) => proof.errors.push(e.message));
  const shot = async (name) => { await wait(400); await page.screenshot({ path: path.join(OUT, `${name}.png`) }); proof.shots.push(`${name}.png`); };
  const q = await seedSave(page, srv.url, 'full');
  const home = async () => {
    await page.goto(`${srv.url}${q}`);
    await page.getByRole('button', { name: '이어하기' }).first().click({ timeout: 6000 });
    await page.waitForFunction(() => document.documentElement.dataset.bhaNav === 'room', null, { timeout: 8000 });
    await wait(1000);
    for (let i = 0; i < 4; i++) await page.locator('[data-dev-layer] button').filter({ hasText: /^(확인|닫기|나중에)$/ }).first().click({ timeout: 400 }).catch(() => {});
    await page.evaluate(() => document.querySelectorAll('.bha-toast').forEach((t) => t.remove()));
  };
  const toPrep = async () => {
    await home();
    await page.locator('[data-prop=outside]').click();
    await wait(900);
    await page.locator('[data-place=adventure]').click();
    await wait(2300);
    await page.locator('[data-stage="1-1"]').first().click();
    await wait(700);
    await page.getByRole('button', { name: '출발 준비' }).last().click();
    await wait(1200);
  };
  const absorbs = () => page.evaluate(() => {
    for (const k of Object.keys(localStorage)) { try { const s = JSON.parse(localStorage.getItem(k)); if (s && s.runLog) { const runs = s.runLog.runs ?? []; const last = runs[runs.length - 1]; const act = s.activeExpedition ? JSON.stringify(s.activeExpedition).match(/"autoOptions"/g)?.length ?? 0 : 0; return { runs: runs.length, lastAbsorbs: (last?.absorbs ?? []).map((a) => ({ auto: !!a.auto, mode: a.mode })), activeAutoMarks: act }; } } catch { /* */ } }
    return null;
  });
  try {
    // ① 자동 진행
    await toPrep();
    proof.facts.prepButtons = await page.evaluate(() => [...document.querySelectorAll('.bha-plan__go button')].map((b) => b.textContent.trim()));
    proof.facts.prepHasAutoAbsorbIcon = await page.locator('[data-auto-absorb-open]').count();
    await shot('01-prep-auto-button');
    await page.locator('[data-auto-start]').click();
    await wait(700);
    proof.facts.dialogButtons = await page.evaluate(() => [...document.querySelectorAll('[data-dev-layer] button')].map((b) => b.textContent.trim()).filter(Boolean));
    await shot('02-auto-settings');
    await page.locator('[data-dev-layer] button').filter({ hasText: /^진행$/ }).click();
    await wait(2500);
    proof.facts.fadeShown = await page.locator('[data-auto-run]:not([hidden])').count();
    await shot('03-auto-running');
    // 자동 흡수가 일어날 때까지 (전투는 자동 전투 — 이기면 흡수가 자동 처리되어 다시 걷는다)
    let seen = null;
    for (let i = 0; i < 240; i++) {
      const nav = await page.evaluate(() => document.documentElement.dataset.bhaNav);
      if (/absorb/.test(nav ?? '') || (await page.locator('.bha-absorbv2').count())) { proof.facts.absorbScreenShownInAuto = true; break; }
      const st = await absorbs();
      const s = JSON.stringify(st);
      if (s !== seen) { seen = s; }
      if (st && (st.activeAutoMarks > 0 || st.lastAbsorbs.some((a) => a.auto))) { proof.facts.autoAbsorbRecord = st; break; }
      // 결과 창 [계속]·전투 결과 넘기기
      await page.locator('[data-back]').first().click({ timeout: 300 }).catch(() => {});
      await wait(500);
    }
    proof.facts.autoAbsorbState = await absorbs();
    // ② 수동 흡수 화면 (새 세이브에서)
    await seedSave(page, srv.url, 'full');
    await toPrep();
    await page.locator('.bha-plan__go button').filter({ hasText: /^출발$/ }).click();
    for (let i = 0; i < 240 && !(await page.locator('.bha-absorbv2').count()); i++) {
      await page.locator('[data-back]').first().click({ timeout: 300 }).catch(() => {});
      const card = page.locator('.bha-mazecard').first();
      if (await card.count()) await card.click({ timeout: 500 }).catch(() => {});
      await wait(500);
    }
    proof.facts.manualAbsorbHeadButtons = await page.evaluate(() => [...document.querySelectorAll('.bha-absorb__head button')].map((b) => b.textContent.trim()));
    proof.facts.manualFadeShown = await page.locator('[data-auto-run]:not([hidden])').count();
    await shot('04-manual-absorb-no-settings');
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
