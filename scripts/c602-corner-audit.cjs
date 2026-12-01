// C.602 점검: 오른쪽 위 재화 칩(.bha-corner)이 화면의 버튼·탭·제목을 가리는지 — 방 물건 · 월드맵 장소 · 장터 가게 · 그 안 탭을 차례로 열어 잰다. 1배 844×390.
// 겹치면(4px² 넘게) 화면 이름·겹친 요소·칩이 떠 있는지(is-float) 출력하고 캡처. 실행: node scripts/c602-corner-audit.cjs [저장 폴더]
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('playwright');
const { startServer } = require('./c276-proof.cjs');

const OUT = path.resolve(process.argv[2] || path.join(__dirname, '..', 'docs/captures/c602/audit'));
const PC = { viewport: { width: 844, height: 390 }, deviceScaleFactor: 1 };
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

async function boot(page, url, fid) {
  await page.goto(url); await wait(500);
  await page.evaluate(async (fid) => {
    localStorage.clear();
    const g = await import('/src/game.ts');
    const tut = await import('/src/engine/tutorial.ts');
    const tm = await import('/src/engine/testMode.ts');
    const st = await import('/src/data/story/index.ts');
    const s = g.newSaveData(fid, Date.now());
    s.name = '시험'; s.gender = 'male'; s.help.tutorialSeen = true; s.lastSeenAt = Date.now();
    for (const id of tut.GUIDE_IDS) s.help.guides[id] = 'done';
    s.evolution.tierIndex = 3; s.evolution.formHistory = ['t2:base', 't3:fire', 't4:fire:physical']; s.evolution.formId = 't4:fire:physical';
    s.difficulty.unlocked = 4; s.tower.best = 10; s.rebirth.count = 1; s.shared.tradeCoins = 123456; s.shared.jade = 789;
    tm.fillAllUnlocked(s);
    const p = (s.story[fid] ??= g.newStoryProgress());
    for (const c of st.STORY_CHAPTERS) for (const e of st.chapterContent(fid, c.id).episodes) p.cleared[st.episodeKey(c.id, e.id)] = 1;
    s.hogyoku.tabNotice = false; s.trackNotice = null;
    g.writeSave(localStorage, s);
  }, fid);
  await page.goto(url); await wait(1000);
  await page.getByRole('button', { name: /이어하기/ }).first().click({ timeout: 5000 }).catch(() => {});
  await wait(1500);
  for (let i = 0; i < 4; i++) await page.getByRole('button', { name: /^(확인|닫기|건너뛰기)$/ }).first().click({ timeout: 300 }).catch(() => {});
}

function measureInPage() {
  const c = document.querySelector('.bha-corner');
  if (!c) return null;
  const cr = c.getBoundingClientRect();
  const app = document.querySelector('.bha-stage > .bha-app');
  const vis = (e) => { const r = e.getBoundingClientRect(); const s = getComputedStyle(e); return r.width > 0 && r.height > 0 && s.visibility !== 'hidden' && s.display !== 'none' && Number(s.opacity) > 0.05; };
  const top = (e) => { const r = e.getBoundingClientRect(); const x = Math.max(r.left, cr.left) + 1, y = Math.max(r.top, cr.top) + 1; const at = document.elementFromPoint(x, y); return at && c.contains(at); };
  const hits = [...document.querySelectorAll('.bha-stage button, .bha-stage [role="tab"], .bha-stage a, .bha-stage h1, .bha-stage h2, .bha-stage .bha-title, .bha-stage .bha-tab')]
    .filter((e) => !c.contains(e) && !e.closest('.bha-overlay') && vis(e))
    .map((e) => { const r = e.getBoundingClientRect(); const w = Math.min(r.right, cr.right) - Math.max(r.left, cr.left); const h = Math.min(r.bottom, cr.bottom) - Math.max(r.top, cr.top); return { e, area: w > 0 && h > 0 ? w * h : 0 }; })
    .filter((x) => x.area > 4)
    .map((x) => ({ text: (x.e.getAttribute('aria-label') || x.e.textContent || x.e.className).trim().replace(/\s+/g, ' ').slice(0, 30), area: Math.round(x.area), coveredByChip: top(x.e) }));
  return { screen: app?.dataset.screen ?? null, float: c.classList.contains('is-float'), hits };
}

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const srv = await startServer();
  const browser = await chromium.launch();
  const report = [];
  const page = await browser.newPage(PC);
  page.on('pageerror', (e) => report.push({ error: e.message.slice(0, 160) }));
  const check = async (label) => {
    await wait(700);
    const m = await page.evaluate(measureInPage);
    const row = { label, ...(m ?? { screen: null, float: null, hits: [] }) };
    report.push(row);
    if (m && m.hits.length) await page.screenshot({ path: path.join(OUT, `${report.length.toString().padStart(2, '0')}-${label.replace(/[^\w가-힣]+/g, '_')}.png`) });
    // 화면 안 탭(role=tab)도 하나씩 눌러 본다
    const tabs = await page.locator('.bha-stage [role="tab"]:visible').count();
    for (let t = 0; t < Math.min(tabs, 8); t++) {
      await page.locator('.bha-stage [role="tab"]:visible').nth(t).click({ timeout: 800 }).catch(() => {});
      await wait(400);
      const mt = await page.evaluate(measureInPage);
      if (mt && mt.hits.length) {
        report.push({ label: `${label} · 탭 ${t + 1}`, ...mt });
        await page.screenshot({ path: path.join(OUT, `${report.length.toString().padStart(2, '0')}-${label.replace(/[^\w가-힣]+/g, '_')}-tab${t + 1}.png`) });
      }
    }
  };
  for (const fid of ['hollow', 'shinigami']) {
    await boot(page, srv.url, fid);
    await check(`${fid} 방`);
    const props = await page.locator('.bha-room__scene .bha-prop').evaluateAll((bs) => bs.map((b) => [...b.classList].find((c) => c.startsWith('bha-prop--'))));
    for (const p of props) {
      if (p === 'bha-prop--outside') continue;
      await boot(page, srv.url, fid);
      await page.locator(`.bha-room__scene .${p}`).first().click({ timeout: 1500 }).catch(() => {});
      await check(`${fid} 방 ${p.slice(10)}`);
    }
    for (const place of ['market', 'rank', 'adventure', 'tower', 'spa']) {
      await boot(page, srv.url, fid);
      await page.locator('.bha-prop--outside').first().click({ timeout: 2000 }).catch(() => {});
      await wait(900);
      if (place === 'market') await check(`${fid} 월드맵`);
      await page.locator(`[data-place="${place}"]`).first().click({ timeout: 2000 }).catch(() => {});
      await wait(2500);
      await check(`${fid} ${place}`);
      if (place === 'market') {
        const spots = await page.locator('[data-spot]').evaluateAll((bs) => bs.map((b) => b.dataset.spot));
        for (const sp of spots) {
          await page.locator(`[data-spot="${sp}"]`).first().click({ timeout: 1500 }).catch(() => {});
          await check(`${fid} 장터 ${sp}`);
          await page.keyboard.press('Escape').catch(() => {});
          await page.locator('.bha-dev-btn--back, [data-dev="back"]').first().click({ timeout: 500 }).catch(() => {});
          await wait(800);
          if (!(await page.locator('[data-spot]').count())) { await boot(page, srv.url, fid); await page.locator('.bha-prop--outside').first().click().catch(() => {}); await wait(900); await page.locator('[data-place="market"]').first().click().catch(() => {}); await wait(2500); }
        }
      }
    }
  }
  fs.writeFileSync(path.join(OUT, 'report.json'), JSON.stringify(report, null, 1));
  for (const r of report) if (r.error || (r.hits && r.hits.length)) console.log(JSON.stringify(r));
  console.log(`checked ${report.length}`);
  await browser.close(); srv.stop();
})();
