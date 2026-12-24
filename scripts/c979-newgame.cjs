// C.979 proof: 새 게임 → 튜토리얼 → 첫 흡수까지 실제로 눌러 흡수 화면의 칸(흐린 노멀 자리 → 덮어씀)과 모험 중 칸을 본다. 실행: node scripts/c979-newgame.cjs
const path = require('node:path');
const fs = require('node:fs');
const { chromium } = require('playwright');
const { startServer } = require('./c276-proof.cjs');
const OUT = path.resolve(__dirname, '../docs/captures/c979');
fs.mkdirSync(OUT, { recursive: true });
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
/** 튜토리얼 한 걸음: 카드가 가리키는 대상(data-dev-only) → 카드 [다음] → 진행 버튼. 누를 자리(화면 좌표)를 돌려준다 */
function stepInPage() {
  const vis = (e) => e && e.getClientRects().length > 0 && !e.disabled;
  const pt = (e, why) => { e.scrollIntoView({ block: 'nearest' }); const r = e.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2, why }; };
  const tut = [...document.querySelectorAll('.bha-tut')].filter((t) => t.isConnected && t.style.display !== 'none').pop();
  if (tut) {
    const sel = tut.dataset.devOnly;
    if (sel) {
      const all = [...document.querySelectorAll(sel)].filter(vis);
      const t = /block\./.test(sel) ? all.find((c) => c.querySelector('.bha-block, [data-uid], img, svg')) ?? all[all.length - 1] : all[0];
      if (t) return pt(t.querySelector('.bha-art, img') ?? t, `대상 ${sel.slice(0, 30)}`); // 물건 단추는 그림 칸을 누른다(단추 상자 가운데가 빈 바닥일 수 있다)
    }
    const nb = [...tut.querySelectorAll('.bha-tut__card button')].filter(vis).filter((b) => !/이전|건너뛰기/.test(b.textContent)).pop();
    if (nb) return pt(nb, `카드 ${nb.textContent.trim().slice(0, 10)}`);
  }
  const top = [...document.querySelectorAll('[data-dev-layer]')].filter((l) => !l.classList.contains('bha-tut')).pop();
  const scope = top && top.querySelector('button') ? top : (document.querySelector('.bha-lcd') ?? document.body);
  const b = [...scope.querySelectorAll('button')].filter(vis).find((x) => /^(다음|확인|계속|닫기|흡수하러 가기|결과 보기|출발|받기|진화|넘어가기|돌아가기|귀환|둥지로|대원실로|방으로)/.test(x.textContent.trim()));
  return b ? pt(b, `버튼 ${b.textContent.trim().slice(0, 10)}`) : null;
}

(async () => {
  const srv = await startServer();
  const browser = await chromium.launch();
  const page = await (await browser.newContext({ viewport: { width: 844, height: 390 } })).newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto(srv.url); await wait(1200);
  await page.getByRole('button', { name: '새로 시작' }).click(); await wait(300);
  await page.locator('.bha-slot').first().click();
  await page.getByRole('button', { name: '확인' }).click(); await wait(300);
  await page.locator('.bha-species__card').nth(0).click(); await wait(300);
  const yes = page.getByRole('button', { name: '네', exact: true });
  if (await yes.count()) await yes.first().click(); else await page.getByRole('button', { name: '시작', exact: true }).click();
  await wait(300);
  await page.locator('[data-ident="name"]').fill('시험');
  await page.locator('.bha-ident__gender').nth(0).click();
  await page.getByRole('button', { name: '시작', exact: true }).click().catch(() => {});
  await wait(2000);
  const log = []; let last = '', repeat = 0, shot = 0, seen = false, done = 0;
  const t0 = Date.now();
  while (Date.now() - t0 < 240000) {
    const st = await page.evaluate(() => ({
      nav: document.documentElement.dataset.bhaNav ?? '',
      card: [...document.querySelectorAll('.bha-tut__card')].pop()?.innerText.replace(/\s+/g, ' ').slice(0, 130) ?? '',
      absorb: !!document.querySelector('[class*="bha-absorb"]'),
      cells: [...document.querySelectorAll('.bha-exp__slot, .bha-absorb__cell, [data-cell-kind]')].map((e) => (e.getAttribute('aria-label') ?? e.title ?? '') + '/' + e.className.replace(/bha-/g, '')),
    })).catch(() => null);
    if (!st) { await wait(300); continue; }
    const key = `${st.nav} | ${st.card} | ${st.cells.join(' ; ')}`;
    if (key !== last) { log.push(`${((Date.now() - t0) / 1000).toFixed(0)}s ${key}`); last = key; }
    if (st.absorb) { seen = true; if (shot < 3 && (shot === 0 || /얻어유|첫 /.test(st.card))) await page.screenshot({ path: path.join(OUT, `newgame-absorb-${shot++}.png`) }); }
    else if (seen && ++done === 12) { await page.screenshot({ path: path.join(OUT, 'newgame-after.png') }); }
    if (done > 14) break;
    const p = await page.evaluate(stepInPage).catch(() => null);
    repeat = p && p.why === log.why ? repeat + 1 : 0; log.why = p?.why;
    if (p && repeat >= 4 && repeat % 2 === 0) await page.keyboard.press('Enter');
    else if (p) await page.mouse.click(p.x, p.y);
    else if (Math.random() < 0.2) await page.keyboard.press('Enter');
    await wait(300);
  }
  const save = await page.evaluate(() => { for (const k of Object.keys(localStorage)) { try { const v = JSON.parse(localStorage[k]); const b = v?.activeExpedition?.exp?.build ?? v?.build; if (b) return { k, build: b }; } catch { /* 세이브 아님 */ } } return null; });
  console.log(log.join('\n')); console.log(JSON.stringify(save)); console.log('오류', errors);
  await browser.close(); srv.stop();
})();
