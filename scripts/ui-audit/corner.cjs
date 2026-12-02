// 오른쪽 위 재화 칩 고정 점검 (GDD 14-4 v6.319, C.612 — 사용자 2026-12-02 "그 어디 들어갈 떄마다, 오른쪽 위에 재화 위치 조금씩 바뀌는거 진짜 싫어. 이거 위치 무조건 고정시켜."):
// ① 화면 훑기(844×390, 두 종족): 방·방 물건마다·월드맵·장소(장터·서열·모험 준비·특수던전·온천)·장터 가게마다·화면 안 탭마다 열어
//    칩 상자(.bha-corner)의 기기 칸 안 자리(LCD 오른쪽 끝에서 상자 오른쪽 끝까지·위·높이)를 재고 첫 화면과 ±0px(0.05 반올림)로 비교 + 칩이 버튼·탭·제목과 겹치는지.
// ② 기기 7종(iPhone 2·세로 iPhone·Galaxy·iPad·PC 1920×1080·1366×768) × 칩 있는 화면 몇 개(방·가방·장터 가게·수련장·특수던전·모험 준비)에서 같은 비교.
// 다르거나 겹치면 화면·기기·px 를 출력하고 실패(종료 코드 1). 결과 = <폴더>/corner-audit.json (가장 넓은 칩 상자 폭 포함).
// 실행: node scripts/ui-audit/corner.cjs [저장 폴더] (CORNER_SKIP_DEVICES=1 이면 ① 만, CORNER_SKIP_SCREENS=1 이면 ② 만 — 둘을 UI_AUDIT_URL 하나로 나란히 돌리면 빠름)
const fs = require('node:fs');
const path = require('node:path');
const { chromium, devices } = require('playwright');
const { startServer } = require('../c276-proof.cjs');

const OUT = path.resolve(process.argv[2] || path.join(__dirname, '..', '..', 'docs/captures/c612/audit'));
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const TOL = 0.05;
const pick = (n) => { const d = { ...devices[n] }; delete d.defaultBrowserType; return d; };
const PRESETS = [
  ['iPhone 13 가로', pick('iPhone 13 landscape')], ['iPhone SE 가로', pick('iPhone SE landscape')], ['iPhone 13 세로(돌림)', pick('iPhone 13')],
  ['Galaxy S9+ 가로', pick('Galaxy S9+ landscape')], ['iPad 7 가로', pick('iPad (gen 7) landscape')],
  ['PC 1920×1080', { viewport: { width: 1920, height: 1080 }, deviceScaleFactor: 1 }], ['PC 1366×768', { viewport: { width: 1366, height: 768 }, deviceScaleFactor: 1 }],
];

async function boot(page, url, fid) {
  await page.goto(url); await wait(400);
  await page.evaluate(async (fid) => {
    localStorage.clear();
    const g = await import('/src/game.ts'); const tut = await import('/src/engine/tutorial.ts'); const tm = await import('/src/engine/testMode.ts'); const st = await import('/src/data/story/index.ts');
    const s = g.newSaveData(fid, Date.now());
    s.name = '시험'; s.gender = 'male'; s.help.tutorialSeen = true; s.lastSeenAt = Date.now();
    for (const id of tut.GUIDE_IDS) s.help.guides[id] = 'done';
    s.evolution.tierIndex = 3; s.evolution.formHistory = ['t2:base', 't3:fire', 't4:fire:physical']; s.evolution.formId = 't4:fire:physical';
    s.difficulty.unlocked = 4; s.tower.best = 10; s.rebirth.count = 1; s.shared.tradeCoins = 1234567; s.shared.jade = 98765;
    tm.fillAllUnlocked(s);
    const p = (s.story[fid] ??= g.newStoryProgress());
    for (const c of st.STORY_CHAPTERS) for (const e of st.chapterContent(fid, c.id).episodes) p.cleared[st.episodeKey(c.id, e.id)] = 1;
    s.hogyoku.tabNotice = false; s.trackNotice = null;
    s.shared.wanderer = { visit: { at: Date.now(), runId: 0, tier: 1, stock: [] } }; // 우라하라 칩도 같이 (가장 넓은 칩 상자)
    localStorage.setItem('bha-fullscreen-start', '0');
    g.writeSave(localStorage, s);
  }, fid);
  await page.goto(url); await wait(900);
  // 폰 프리셋은 설치 안내 띠('나중에')가 진짜 누름을 가로채므로 DOM click 으로
  await page.getByRole('button', { name: /이어하기/ }).first().evaluate((e) => e.click(), null, { timeout: 5000 }).catch(() => {});
  await wait(1400);
  for (let i = 0; i < 4; i++) await page.getByRole('button', { name: /^(확인|닫기|건너뛰기|알겠어요|나중에)$/ }).first().evaluate((e) => e.click(), null, { timeout: 300 }).catch(() => {});
}

/** 페이지 안: 칩 상자의 기기 칸 안 자리 + 겹침 */
function measureInPage() {
  const c = document.querySelector('.bha-corner');
  if (!c) return null;
  const lcd = document.querySelector('.bha-lcd');
  const rot = document.querySelector('.bha-dev')?.classList.contains('is-rotated');
  const L = lcd.getBoundingClientRect();
  const k = lcd.offsetWidth / (rot ? L.height : L.width);
  const cr = c.getBoundingClientRect();
  // 기기 칸 안: 돌렸으면 기기 x = 화면 y, 기기 y = 화면 오른쪽에서
  const right = rot ? (L.bottom - cr.bottom) * k : (L.right - cr.right) * k;
  const top = rot ? (L.right - cr.right) * k : (cr.top - L.top) * k;
  const h = (rot ? cr.width : cr.height) * k, w = (rot ? cr.height : cr.width) * k;
  const r1 = (v) => Math.round(v * 10) / 10;
  const app = document.querySelector('.bha-stage > .bha-app');
  const vis = (e) => { const r = e.getBoundingClientRect(); const s = getComputedStyle(e); return r.width > 0 && r.height > 0 && s.visibility !== 'hidden' && s.display !== 'none' && Number(s.opacity) > 0.05; };
  const hits = [...document.querySelectorAll('.bha-stage button, .bha-stage [role="tab"], .bha-stage a, .bha-stage h1, .bha-stage h2, .bha-stage .bha-title, .bha-stage .bha-tab, .bha-stage .bha-lcdpage__title')]
    // 방·지도 물건(.bha-prop)은 그림 상자가 투명 모서리까지 크다 — 이름표(.bha-prop__tag)로 잰다 (칩은 누름 통과라 그림을 눌러도 물건이 눌린다)
    .map((e) => (e.classList.contains('bha-prop') ? e.querySelector('.bha-prop__tag') ?? e : e))
    .filter((e) => !c.contains(e) && !e.closest('.bha-overlay') && vis(e))
    .map((e) => { const r = e.getBoundingClientRect(); const ww = Math.min(r.right, cr.right) - Math.max(r.left, cr.left); const hh = Math.min(r.bottom, cr.bottom) - Math.max(r.top, cr.top); return { e, area: ww > 0 && hh > 0 ? ww * hh * k * k : 0 }; })
    .filter((x) => x.area > 4)
    .map((x) => ({ text: (x.e.getAttribute('aria-label') || x.e.textContent || x.e.className).trim().replace(/\s+/g, ' ').slice(0, 30), area: Math.round(x.area) }));
  return { screen: app?.dataset.screen ?? null, kind: c.dataset.kind ?? null, chips: c.children.length, box: [r1(right), r1(top), r1(h)], width: r1(w), scroll: document.querySelector('.bha-lcd__view')?.scrollTop ?? 0, hits };
}

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const srv = process.env.UI_AUDIT_URL ? { url: process.env.UI_AUDIT_URL, stop: () => {} } : await startServer();
  const browser = await chromium.launch();
  const rows = [];
  const fails = [];
  let ref = null;
  const record = (row) => {
    rows.push(row);
    if (!row.box) return;
    if (!ref) ref = row;
    const d = Math.max(...row.box.map((v, i) => Math.abs(v - ref.box[i])));
    if (d > TOL) fails.push({ what: '자리', where: row.label, device: row.device, diffPx: Math.round(d * 10) / 10, box: row.box, ref: ref.box, refAt: ref.label });
    if (row.hits.length) fails.push({ what: '겹침', where: row.label, device: row.device, hits: row.hits });
  };
  // ── ① 화면 훑기 ──
  const page = await browser.newPage({ viewport: { width: 844, height: 390 }, deviceScaleFactor: 1 });
  page.on('pageerror', (e) => rows.push({ error: e.message.slice(0, 160) }));
  const check = async (label, device = '844×390') => {
    await wait(600);
    const m = await page.evaluate(measureInPage);
    record({ label, device, ...(m ?? { screen: null, box: null, hits: [] }) });
    const tabs = await page.locator('.bha-stage [role="tab"]:visible').count();
    for (let t = 0; t < Math.min(tabs, 8); t++) {
      await page.locator('.bha-stage [role="tab"]:visible').nth(t).click({ timeout: 800 }).catch(() => {});
      await wait(350);
      const mt = await page.evaluate(measureInPage);
      if (mt) record({ label: `${label} · 탭 ${t + 1}`, device, ...mt });
    }
  };
  for (const fid of process.env.CORNER_SKIP_SCREENS ? [] : ['hollow', 'shinigami']) {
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
      await wait(2200);
      await check(`${fid} ${place}`);
      if (place === 'market') {
        const spots = await page.locator('[data-spot]').evaluateAll((bs) => bs.map((b) => b.dataset.spot));
        for (const sp of spots) {
          await page.locator(`[data-spot="${sp}"]`).first().click({ timeout: 1500 }).catch(() => {});
          await check(`${fid} 장터 ${sp}`);
          await page.keyboard.press('Escape').catch(() => {});
          await wait(700);
          if (!(await page.locator('[data-spot]').count())) { await boot(page, srv.url, fid); await page.locator('.bha-prop--outside').first().click().catch(() => {}); await wait(900); await page.locator('[data-place="market"]').first().click().catch(() => {}); await wait(2200); }
        }
      }
    }
  }
  await page.close();
  // ── ② 기기 7종 ──
  if (!process.env.CORNER_SKIP_DEVICES) {
    for (const [dn, ctx] of PRESETS) {
      const pg = await (await browser.newContext(ctx)).newPage();
      const m = async (label) => { await wait(600); const r = await pg.evaluate(measureInPage); record({ label, device: dn, ...(r ?? { box: null, hits: [] }) }); };
      const room = async () => boot(pg, srv.url, 'hollow');
      await room(); await m('방');
      await pg.locator('.bha-prop--chest').first().evaluate((e) => e.click()).catch(() => {}); await m('가방');
      await room(); await pg.locator('.bha-prop--altar').first().evaluate((e) => e.click()).catch(() => {}); await m('수련장');
      for (const place of ['adventure', 'tower', 'market']) {
        await room(); await pg.locator('.bha-prop--outside').first().evaluate((e) => e.click()).catch(() => {}); await wait(900);
        await pg.locator(`[data-place="${place}"]`).first().evaluate((e) => e.click()).catch(() => {}); await wait(2200);
        await m(place);
        if (place === 'market') { await pg.locator('[data-spot]').first().evaluate((e) => e.click()).catch(() => {}); await m('장터 가게'); }
      }
      await pg.context().close();
      console.log(`잼: ${dn}`);
    }
  }
  await browser.close(); srv.stop();
  const measured = rows.filter((r) => r.box);
  // 칩이 하나도 안 잰 기기·화면 = 점검이 못 돈 것 → 실패로 센다 (조용히 통과하지 않게)
  for (const r of rows) if (r.label && !r.box && !r.error) fails.push({ what: '못 잼(칩 없음)', where: r.label, device: r.device });
  const widest = measured.reduce((a, r) => (r.width > a.width ? r : a), { width: 0 });
  const res = { tolerancePx: TOL, reference: ref && { label: ref.label, box: ref.box }, measured: measured.length, noCorner: rows.filter((r) => !r.box && !r.error).map((r) => r.label), widest: { width: widest.width, at: widest.label, chips: widest.chips }, fails, errors: rows.filter((r) => r.error), rows };
  fs.writeFileSync(path.join(OUT, 'corner-audit.json'), JSON.stringify(res, null, 1));
  console.log(`잰 화면 ${measured.length} · 기준 ${ref?.label} [오른쪽 여백, 위, 높이] = ${ref?.box?.join(', ')} · 가장 넓은 상자 ${widest.width}px (${widest.label})`);
  for (const f of fails.slice(0, 40)) console.log(JSON.stringify(f));
  if (fails.length) { console.log(`실패 ${fails.length}건`); process.exitCode = 1; } else console.log('통과: 모든 화면·기기에서 칩 상자 같은 자리, 겹침 0');
})();
