// C.854 따라 하기 안내 + 뒤로 갔다 돌아오기 실측 (1배 844×390): 타일 안내(가방 → [타일] → [합성] → 재료 → [합성] → 결과)와
// 각 단계에서 뒤로(◀)·닫기 → 숨김 → 다시 들어가면 카드·대상 거리가 같은지. 캡처 5장 이내.
// 실행: node scripts/c854-proof.cjs [저장 폴더] [hollow|shinigami]
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('playwright');
const { startServer } = require('./c276-proof.cjs');
const OUT = path.resolve(process.argv[2] || path.join(__dirname, '..', 'docs/captures/c854'));
const FACTION = process.argv[3] || 'hollow';
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

async function boot(page, url, faction, pending) {
  await page.goto(`${url}?test=1`);
  await page.evaluate(() => localStorage.clear());
  await page.evaluate(async ({ faction, pending }) => {
    const tm = await import('/src/engine/testMode.ts');
    const tut = await import('/src/engine/tutorial.ts');
    const slots = await import('/src/saveSlots.ts');
    const store = tm.testStorage(localStorage);
    const now = Date.now();
    const s = tm.newTestSave(faction, now);
    s.name = '시험'; s.gender = 'male'; s.help.tutorialSeen = true;
    for (const id of tut.GUIDE_IDS) s.help.guides[id] = 'done';
    for (const id of pending) s.help.guides[id] = 'pending';
    delete s.help.guides['tile-synth-grant'];
    for (const k of Object.keys(s.tiles.collection)) s.tiles.collection[k] = 0;
    s.tiles.collection['prey-nest-a'] = 1; s.tiles.collection['elite-den-a'] = 1; s.tiles.collection['rest-a'] = 1;
    s.trackNotice = null;
    slots.writeSlotSave(store, s, 1); slots.touchSlot(store, 1, now);
  }, { faction, pending });
  await page.goto(`${url}?test=1`); await wait(1500);
  await page.getByRole('button', { name: '이어하기' }).click({ timeout: 5000 }); await wait(3000);
}

/** 카드·강조(구멍)·상태 */
const probe = (page) => page.evaluate(() => {
  const layer = document.querySelector('.bha-tut');
  if (!layer) return { open: false };
  const card = layer.querySelector('.bha-tut__card');
  const hole = layer.querySelector('.bha-tut__hole');
  const cr = card.getBoundingClientRect();
  const hr = hole.getBoundingClientRect();
  const vis = getComputedStyle(card).visibility !== 'hidden';
  const overlap = Math.min(cr.right, hr.right) > Math.max(cr.left, hr.left) && Math.min(cr.bottom, hr.bottom) > Math.max(cr.top, hr.top);
  return { open: true, name: layer.dataset.tutorial, stage: layer.dataset.stage ?? null, lost: layer.dataset.tutLost === '1', vis, title: card.querySelector('.bha-tut__title')?.textContent, step: card.querySelector('.bha-tut__step')?.textContent, body: card.querySelector('.bha-tut__body')?.textContent,
    card: [Math.round(cr.left), Math.round(cr.top), Math.round(cr.width)], hole: [Math.round(hr.left), Math.round(hr.top), Math.round(hr.width), Math.round(hr.height)], dx: Math.round(cr.left - hr.left), dy: Math.round(cr.top - hr.top), overlap: vis && overlap };
});

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const server = await startServer();
  const browser = await chromium.launch();
  const errors = [];
  const fails = [];
  const shots = [];
  const check = (ok, msg) => { if (!ok) fails.push(msg); console.log(ok ? '  ✓' : '  ✗', msg); };
  try {
    const page = await browser.newPage({ viewport: { width: 844, height: 390 }, deviceScaleFactor: 1 });
    page.on('pageerror', (e) => errors.push(e.message.slice(0, 200)));
    const shot = async (name) => { await wait(350); const f = `${FACTION}-${name}.png`; await page.screenshot({ path: path.join(OUT, f) }); shots.push(f); };
    const back = async () => { await page.locator('.bha-dev__btn--back').click(); await wait(1100); };
    const log = async (label) => { const p = await probe(page); console.log(label, JSON.stringify(p)); return p; };
    await boot(page, server.url, FACTION, ['tile-intro']);
    // ① 방: [가방] 강조
    let a = await log('1 방');
    check(a.open && a.title?.includes('지형 타일') && a.vis && !a.overlap, '방에서 가방 강조 카드 (안 가림)');
    await shot('1-room-chest');
    await page.locator('.bha-prop--chest').first().click(); await wait(900);
    // 가방이 장비 탭으로 열림 → [타일] 탭 강조
    const b = await log('2 가방');
    check(b.vis && b.stage === '1' && !b.overlap, '가방에서 [타일] 탭 강조');
    // 뒤로 → 방: 카드가 다시 가방을 가리킴(단계 0) 같은 자리
    await back();
    const a2 = await log('2b 뒤로→방');
    check(a2.vis && a2.stage === '0' && a2.dx === a.dx && a2.dy === a.dy, `뒤로 → 방: 가방 단계 같은 거리 (${a.dx},${a.dy}) vs (${a2.dx},${a2.dy})`);
    await page.locator('.bha-prop--chest').first().click(); await wait(900);
    const b2 = await log('2c 다시 가방');
    check(b2.vis && b2.dx === b.dx && b2.dy === b.dy, `다시 가방: [타일] 탭 같은 거리 (${b.dx},${b.dy}) vs (${b2.dx},${b2.dy})`);
    await page.locator('.bha-lcdpage__aside .bha-itemtab[data-tab="tiles"]').click(); await wait(900);
    // ② 타일 종류 = 가진 타일 목록
    const k = await log('3 타일 종류');
    check(k.title?.includes('타일 종류') && k.vis && !k.overlap, '타일 종류 카드가 가진 타일 목록에 붙음');
    // [다음] → 합성
    await page.locator('.bha-tut__card button', { hasText: '다음' }).click(); await wait(900);
    const s1 = await log('4 합성');
    check(s1.title === '합성' && s1.vis && !s1.overlap, '합성 카드 = [합성] 버튼 강조');
    await shot('2-synth-button');
    // [이전] 없음(따라 하기 카드) · 화면 밖(뒤로 → 방)에선 길 안내 단계 0(가방)
    await back();
    const s0 = await log('4b 뒤로→방');
    check(s0.vis && s0.stage === '0', '합성 카드: 방으로 가면 가방부터 다시 안내');
    await page.locator('.bha-prop--chest').first().click(); await wait(900);
    let s2 = await log('4c 다시 가방');
    if (s2.stage === '1') { await page.locator('.bha-lcdpage__aside .bha-itemtab[data-tab="tiles"]').click(); await wait(900); s2 = await log('4d 타일 탭'); }
    check(s2.vis && s2.dx === s1.dx && s2.dy === s1.dy, `합성 버튼 단계 같은 거리 (${s1.dx},${s1.dy}) vs (${s2.dx},${s2.dy})`);
    await page.locator('[data-sc="synth"]').click(); await wait(900);
    const m = await log('5 재료');
    check(m.vis && !m.overlap && (m.body || '').includes('재료'), '합성 창: 같은 타일 강조');
    await shot('3-synth-material');
    for (let i = 0; i < 3; i++) { await page.locator('.bha-tsynth__item:not(.is-off)').first().click(); await wait(400); }
    await wait(400);
    const g = await log('6 [합성]');
    check(g.vis && !g.overlap && (g.body || '').includes('[합성]'), '재료가 차면 [합성] 강조');
    await page.locator('[data-act="synth-go"]').click(); await wait(1500);
    const r = await log('7 결과');
    check(r.title === '합성 결과' && r.vis, '결과 카드 = 창 닫기 안내');
    await page.locator('.bha-tsynth__x').click(); await wait(900);
    const r2 = await log('7b 결과 줄');
    check(r2.vis && !r2.overlap && (r2.body || '').includes('+'), '창을 닫으면 합성한 타일 줄에 붙음');
    await shot('4-synth-result');
    // 결과 줄에서 뒤로 → 숨김 아님(방 단계 0 = 가방), 다시 들어오면 같은 거리
    await back();
    const r3 = await log('7c 뒤로→방');
    check(r3.vis && r3.stage === '0', '결과 카드: 방에서 가방 안내');
    await page.locator('.bha-prop--chest').first().click(); await wait(900);
    let r4 = await log('7d 다시 가방');
    if (r4.stage === '1') { await page.locator('.bha-lcdpage__aside .bha-itemtab[data-tab="tiles"]').click(); await wait(900); r4 = await log('7e 타일 탭'); }
    check(r4.vis && r4.dx === r2.dx && r4.dy === r2.dy, `결과 줄 같은 거리 (${r2.dx},${r2.dy}) vs (${r4.dx},${r4.dy})`);
    await shot('5-after-back-return');
    // [이전] → [다음] 위치 튐 없음
    await page.locator('.bha-tut__card button', { hasText: '이전' }).click(); await wait(800);
    const pk = await log('8 [이전] 타일 종류');
    check(pk.title?.includes('타일 종류') && pk.dx === k.dx && pk.dy === k.dy, `[이전] 타일 종류 같은 자리 (${k.dx},${k.dy}) vs (${pk.dx},${pk.dy})`);
    await page.locator('.bha-tut__card button', { hasText: '다음' }).click(); await wait(900);
    const pn = await log('9 [다음] 합성 건너뜀 → 결과');
    check(pn.title === '합성 결과', '[이전] 뒤 [다음]: 이미 한 합성은 다시 시키지 않음');
    await page.locator('.bha-tut__card button', { hasText: '다음' }).click(); await wait(900);
    const pl = await log('10 가져가기');
    check(pl.title === '가져가기' && pl.vis && !pl.overlap, '가져가기 카드');
    // 숨김: 대상 없는 화면 — 가방 안에서 [소모품] 탭(가져가기 대상 없음, 길 단계 = 타일 탭)… 숨김 시험은 월드맵으로
    await back();
    // 안내가 막는 누름 대신 화면 이동을 직접 (프로그램 click 은 입력 막기를 지나간다) — 대상(가방) 없는 월드맵으로
    await page.evaluate(() => document.querySelector('.bha-prop--outside').click()); await wait(2500);
    const hid = await log('11 월드맵(대상 없음)');
    check(hid.open && hid.lost && !hid.vis, '대상 없는 화면: 안내 숨김');
    await page.locator('[data-place="home"]').first().click(); await wait(2800);
    const back2 = await log('12 방으로 돌아옴');
    check(back2.vis && !back2.lost && back2.stage === '0', '돌아오면 다시 붙음');
    // 크기 바뀜 → 다시 계산 (겹침 없음)
    // 기기 화면 크기가 바뀐 것처럼 LCD 를 줄인다 (창 크기는 헤드리스에서 못 바꿈) → ResizeObserver 로 다시 계산
    await page.evaluate(() => { const h = document.querySelector('.bha-tut')?.parentElement; if (h && h !== document.body) { h.style.width = '760px'; h.style.height = '350px'; } window.dispatchEvent(new Event('resize')); }); await wait(900);
    const rs = await log('13 크기 바뀜');
    check(rs.vis && !rs.overlap, '화면 크기 바뀜: 다시 계산, 안 가림');
    await page.close();
  } catch (e) { errors.push(String(e && e.stack || e)); }
  finally { await browser.close(); server.stop(); }
  fs.writeFileSync(path.join(OUT, `proof-${FACTION}.json`), JSON.stringify({ fails, errors, shots }, null, 2));
  console.log(fails.length ? `실패 ${fails.length}` : '실패 0', '|', errors.length ? errors.join('\n') : '오류 0');
  process.exit(fails.length || errors.length ? 1 : 0);
})();
