// C.891 튜토리얼 통과 검사 (GDD 13-5 v6.603 — 사용자 2026-12-15 "튜토 구급상자 파트에서 막힌다는 의견이 들어옴. 체크").
// 새 세이브 → 종족(호로·사신) → 튜토리얼을 처음부터 끝까지 실제 화면 조작으로 진행한다(카드가 가리키는 대상·[다음]을 누름 — back-audit-newgame.cjs 봇과 같은 규칙).
// 방식 2가지: PC 844×390 마우스 클릭 · 폰 796×384 터치. 4가지 모두 튜토리얼 카드가 남지 않고 방으로 돌아와야 통과.
// 옛 막힘(C.854 대상 없는 화면 숨김): 마지막 구급상자를 쓰면 가방 칸이 사라져 '빈사가 풀렸다! [다음]' 카드가 숨은 채 멈췄다.
// 실행: node scripts/c891-tutorial-pass.cjs [캡처 폴더]   (C276_URL 이 있으면 그 서버). 결과 = 콘솔 표 + 실패 수(종료 코드 1)
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('playwright');
const { startServer } = require('./c276-proof.cjs');

const OUT = process.argv[2] ? path.resolve(process.argv[2]) : null;
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const MODES = [
  { id: 'pc', viewport: { width: 844, height: 390 }, touch: false },
  { id: 'phone', viewport: { width: 796, height: 384 }, touch: true },
];

/** 튜토리얼 한 걸음 (back-audit-newgame.cjs stepInPage 와 같음) */
function stepInPage() {
  const vis = (e) => e && e.getClientRects().length > 0 && !e.disabled;
  const pt = (e, why) => { e.scrollIntoView({ block: 'nearest' }); const r = e.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2, why }; };
  const tut = [...document.querySelectorAll('.bha-tut')].filter((t) => t.isConnected && t.style.display !== 'none').pop();
  if (tut) {
    const sel = tut.dataset.devOnly;
    if (sel) {
      const all = [...document.querySelectorAll(sel)].filter(vis);
      const t = /block\./.test(sel) ? all.find((c) => c.querySelector('.bha-block, [data-uid], img, svg')) ?? all[all.length - 1] : all[0];
      if (t) return pt(t.querySelector('.bha-art, img') ?? t, `대상 ${sel.slice(0, 30)}`);
    }
    const nb = [...tut.querySelectorAll('.bha-tut__card button')].filter(vis).filter((b) => !/이전|건너뛰기/.test(b.textContent)).pop();
    if (nb) return pt(nb, `카드 ${nb.textContent.trim().slice(0, 10)}`);
  }
  const top = [...document.querySelectorAll('[data-dev-layer]')].filter((l) => !l.classList.contains('bha-tut')).pop();
  const scope = top && top.querySelector('button') ? top : document.querySelector('.bha-lcd');
  if (!scope) return null; // 화면이 바뀌는 사이
  const b = [...scope.querySelectorAll('button')].filter(vis).find((x) => /^(다음|확인|계속|닫기|흡수하러 가기|결과 보기|출발|받기|진화|넘어가기|돌아가기|귀환|둥지로|대원실로|방으로)/.test(x.textContent.trim()));
  return b ? pt(b, `버튼 ${b.textContent.trim().slice(0, 10)}`) : null;
}

async function run(browser, url, fi, mode) {
  const ctx = await browser.newContext({ viewport: mode.viewport, isMobile: mode.touch, hasTouch: mode.touch, deviceScaleFactor: 1 });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  const tap = async (x, y) => (mode.touch ? page.touchscreen.tap(x, y) : page.mouse.click(x, y));
  await page.goto(url);
  await page.evaluate(() => localStorage.clear());
  await page.goto(url);
  await wait(1200);
  await page.getByRole('button', { name: '새로 시작' }).click();
  await wait(300);
  await page.locator('.bha-slot').first().click();
  await page.getByRole('button', { name: '확인' }).click();
  await wait(300);
  await page.locator('.bha-species__card').nth(fi).click();
  await wait(300);
  const yes = page.getByRole('button', { name: '네', exact: true });
  if (await yes.count()) await yes.first().click(); else await page.getByRole('button', { name: '시작', exact: true }).click();
  await wait(300);
  await page.locator('[data-ident="name"]').fill('시험');
  await page.locator('.bha-ident__gender').nth(0).click();
  await page.getByRole('button', { name: '시작', exact: true }).click().catch(() => {});
  await wait(2500);
  let repeat = 0;
  let lastWhy = '';
  let quiet = 0;
  let cureShot = false;
  let sawCure = false;
  for (let i = 0; i < 1500; i++) {
    const calm = await page.evaluate(() => document.documentElement.dataset.bhaNav === 'room' && !document.querySelector('.bha-tut') && !document.querySelector('[data-dev-layer]'));
    quiet = calm ? quiet + 1 : 0;
    if (i > 120 && quiet >= 17) break;
    // 구급상자 결과 카드('빈사가 풀렸다!')가 보이는가 — 옛 막힘 자리
    const cure = await page.evaluate(() => { const c = [...document.querySelectorAll('.bha-tut__card')].pop(); return !!c && c.style.visibility !== 'hidden' && /빈사가 풀렸다/.test(c.textContent ?? ''); });
    if (cure) {
      sawCure = true;
      if (OUT && !cureShot && fi === 0) { await wait(400); await page.screenshot({ path: path.join(OUT, `cure-${mode.id}.png`) }); }
      cureShot = true;
    }
    const p = await page.evaluate(stepInPage);
    repeat = p && p.why === lastWhy ? repeat + 1 : 0;
    lastWhy = p?.why ?? '';
    if (p && repeat >= 4 && repeat % 2 === 0) await page.keyboard.press('Enter');
    else if (p) await tap(p.x, p.y);
    else if (i % 6 === 5) await page.keyboard.press('Enter');
    await wait(350);
  }
  const left = await page.evaluate(() => { const t = [...document.querySelectorAll('.bha-tut')].pop(); return t ? t.querySelector('.bha-tut__card')?.textContent?.replace(/\s+/g, ' ').trim().slice(0, 80) ?? '?' : null; });
  const nav = await page.evaluate(() => document.documentElement.dataset.bhaNav ?? '');
  await ctx.close();
  return { ok: !left && nav === 'room' && sawCure, sawCure, left, nav, errors };
}

(async () => {
  if (OUT) fs.mkdirSync(OUT, { recursive: true });
  const srv = await startServer();
  const browser = await chromium.launch();
  const jobs = [];
  for (const fi of [0, 1]) for (const mode of MODES) jobs.push({ fi, mode });
  // 두 판씩 같이 (네 판을 한꺼번에 돌리면 느린 기계에서 연출 시간이 밀린다)
  const res = [];
  for (let k = 0; k < jobs.length; k += 2) {
    res.push(...(await Promise.all(jobs.slice(k, k + 2).map((j) => run(browser, srv.url, j.fi, j.mode).then((r) => ({ ...j, ...r }), (e) => ({ ...j, ok: false, errors: [String(e).split('\n')[0]] }))))));
  }
  let fails = 0;
  for (const r of res) {
    if (!r.ok) fails++;
    console.log(`${r.ok ? 'ok ' : '✗  '} ${r.fi === 0 ? '호로' : '사신'} ${r.mode.id}: 구급상자 결과 카드 ${r.sawCure ? '봄' : '못 봄'} · 끝 화면 ${r.nav}${r.left ? ` · 남은 카드 '${r.left}'` : ''} · 오류 ${r.errors.length}${r.errors.length ? ` — ${r.errors.join(' / ')}` : ''}`);
  }
  await browser.close();
  srv.stop?.();
  console.log(`실패 ${fails}`);
  process.exit(fails ? 1 : 0);
})();
