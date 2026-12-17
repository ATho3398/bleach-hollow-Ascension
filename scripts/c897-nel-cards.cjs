// C.897 네루 얼굴 칸 캡처 (GDD 14-6 v6.610): 새 세이브(호로)로 튜토리얼을 진행하며 처음 뜨는 카드 3종을 찍는다 — 전투 각본 카드·첫 안내(first-run)·홈 소개(home-intro).
// 방식: PC 844×390 · 폰 796×384, 1배. 실행: node scripts/c897-nel-cards.cjs docs/captures/c897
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
  const want = { script: 'battle', 'first-run': 'guide', 'home-intro': 'home' };
  const shot = {};
  for (let i = 0; i < 1500 && Object.keys(shot).length < 3; i++) {
    const cur = await page.evaluate(() => { const t = [...document.querySelectorAll('.bha-tut')].pop(); const c = t?.querySelector('.bha-tut__card'); return t && c && c.style.visibility !== 'hidden' ? { name: t.dataset.tutorial, text: c.textContent.replace(/\s+/g, ' ').trim().slice(0, 60), face: !!c.querySelector('.bha-tut__speaker'), h: Math.round(c.getBoundingClientRect().height) } : null; });
    const key = cur && want[cur.name];
    if (key && !shot[key]) { await wait(500); shot[key] = cur; if (OUT) await page.screenshot({ path: path.join(OUT, `${key}-${mode.id}.png`) }); }
    const p = await page.evaluate(stepInPage);
    repeat = p && p.why === lastWhy ? repeat + 1 : 0;
    lastWhy = p?.why ?? '';
    if (p && repeat >= 4 && repeat % 2 === 0) await page.keyboard.press('Enter');
    else if (p) await tap(p.x, p.y);
    else if (i % 6 === 5) await page.keyboard.press('Enter');
    await wait(350);
  }
  await ctx.close();
  return { shot, errors };
}

(async () => {
  if (OUT) fs.mkdirSync(OUT, { recursive: true });
  const srv = await startServer();
  const browser = await chromium.launch();
  const res = await Promise.all(MODES.map((m) => run(browser, srv.url, 0, m).then((r) => ({ mode: m.id, ...r }))));
  for (const r of res) { console.log(r.mode, JSON.stringify(r.shot), '오류', r.errors.length, r.errors.slice(0, 2).join(' / ')); }
  if (OUT) fs.writeFileSync(path.join(OUT, 'cards.json'), JSON.stringify(res, null, 1));
  await browser.close();
  srv.stop?.();
})();
