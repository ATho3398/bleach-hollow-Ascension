// 새 게임 → 튜토리얼 → 뒤로 검수 (C.682, GDD 14-4 — 사용자 2026-12-07 "캐릭 첨만들고 튜토 이후에 뒤로가기키가 안먹네 지금보니까. 함 껏다 켜야 먹어").
// 새로 고침 없이 한 흐름으로: 새 슬롯 → 종족·이름 → ① full = 튜토리얼을 끝까지 진행(카드가 가리키는 대상·[다음]을 누름) ② skip = 이 기기에서 튜토리얼을 마친 기록이 있을 때 [튜토리얼 건너뛰기]
// → 방에서 화면 8곳(가방·상태·책장·수련장·월드맵·시장·모험 준비·설정)을 열고 기기 ◀ · Esc · Backspace · 폰 뒤로(popstate) 로 한 단계 돌아오는지 본다.
// 실행: node scripts/back-audit-newgame.cjs [full|skip|both] [--touch]   (C276_URL 이 있으면 그 서버). 결과 = 콘솔 표 + 실패 수(종료 코드 1)
const { chromium } = require('playwright');
const { startServer } = require('./c276-proof.cjs');

const MODE = process.argv[2] && !process.argv[2].startsWith('--') ? process.argv[2] : 'both';
const TOUCH = process.argv.includes('--touch');
const SPECIES = Number(process.env.SPECIES ?? 0); // 종족 카드 차례 (0 = 첫 종족)
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const KEYS = ['back', 'esc', 'bksp', 'pop'];
const OPEN = {
  가방: ['[data-prop=chest]'], 상태: ['.bha-room__status'], 책장: ['[data-prop=book]'], 수련장: ['[data-prop=altar]'], 월드맵: ['[data-prop=outside]'],
  시장: ['[data-prop=outside]', '[data-place=market]'], '모험 준비': ['[data-prop=outside]', '[data-place=adventure]'], 설정: ['[data-dock=more]', '.bha-homedock__tray button:first-child'],
};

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
  const scope = top && top.querySelector('button') ? top : document.querySelector('.bha-lcd');
  const b = [...scope.querySelectorAll('button')].filter(vis).find((x) => /^(다음|확인|계속|닫기|흡수하러 가기|결과 보기|출발|받기|진화|넘어가기|돌아가기|귀환|둥지로|대원실로|방으로)/.test(x.textContent.trim()));
  return b ? pt(b, `버튼 ${b.textContent.trim().slice(0, 10)}`) : null;
}
const state = () => ({ nav: document.documentElement.dataset.bhaNav ?? '', layers: document.querySelectorAll('[data-dev-layer]').length, tut: document.querySelectorAll('.bha-tut').length });

async function run(browser, url, mode) {
  const ctx = await browser.newContext({ viewport: { width: 844, height: 390 }, isMobile: TOUCH, hasTouch: TOUCH });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  const tap = async (x, y) => (TOUCH ? page.touchscreen.tap(x, y) : page.mouse.click(x, y));
  const tapSel = async (sel) => { const bx = await page.locator(sel).first().boundingBox({ timeout: 2000 }).catch(() => null); if (!bx) return false; await tap(bx.x + bx.width / 2, bx.y + bx.height / 2); return true; };
  await page.goto(url);
  await page.evaluate(() => localStorage.clear());
  if (mode === 'skip') await page.evaluate(async () => (await import('/src/saveSlots.ts')).markTutorialDoneHere(localStorage));
  await page.goto(url);
  await wait(1200);
  await page.getByRole('button', { name: '새로 시작' }).click();
  await wait(300);
  await page.locator('.bha-slot').first().click();
  await page.getByRole('button', { name: '확인' }).click();
  await wait(300);
  await page.locator('.bha-species__card').nth(SPECIES).click();
  await wait(300);
  const yes = page.getByRole('button', { name: '네', exact: true });
  if (await yes.count()) await yes.first().click(); else await page.getByRole('button', { name: '시작', exact: true }).click();
  await wait(300);
  await page.locator('[data-ident="name"]').fill('시험');
  await page.locator('.bha-ident__gender').nth(0).click();
  await page.getByRole('button', { name: '시작', exact: true }).click().catch(() => {});
  await wait(2500);
  if (mode === 'skip') {
    for (let i = 0; i < 20 && !(await page.locator('[data-tut-skip]').count()); i++) await wait(500);
    // 안내 카드가 뜬 뒤에 건너뛴다 — 옛 버그는 떠 있던 카드가 등록된 채 지워져 생겼다
    for (let i = 0; i < 20 && !(await page.locator('.bha-tut[data-dev-layer]').count()); i++) await wait(400);
    await page.locator('[data-tut-skip]').first().click({ timeout: 5000 });
    await wait(600);
    await page.getByRole('button', { name: '건너뛰기', exact: true }).last().click({ timeout: 5000 });
    await wait(2500);
  } else {
    let repeat = 0;
    let lastWhy = '';
    let quiet = 0;
    for (let i = 0; i < 1500; i++) {
      // 방에서 안내·창 없이 조용한 때가 6초 이어지면 끝 (회복 안내 등은 방에 돌아온 뒤 조금 있다가 뜬다)
      const calm = await page.evaluate(() => document.documentElement.dataset.bhaNav === 'room' && !document.querySelector('.bha-tut') && !document.querySelector('[data-dev-layer]'));
      quiet = calm ? quiet + 1 : 0;
      if (i > 120 && quiet >= 17) break;
      const p = await page.evaluate(stepInPage);
      // 같은 대상을 여러 번 눌러도 그대로면 기기 ✓ 로 (안내가 기기 초점을 그 대상으로 좁힌다 — 실제 플레이어도 쓰는 길)
      repeat = p && p.why === lastWhy ? repeat + 1 : 0;
      lastWhy = p?.why ?? '';
      if (p && repeat >= 4 && repeat % 2 === 0) await page.keyboard.press('Enter');
      else if (p) await tap(p.x, p.y);
      else if (i % 6 === 5) await page.keyboard.press('Enter');
      await wait(350);
    }
  }
  for (let i = 0; i < 4; i++) await page.locator('[data-dev-layer] button').filter({ hasText: /^(확인|닫기|나중에)$/ }).first().click({ timeout: 400 }).catch(() => {});
  const after = await page.evaluate(state);
  if (after.tut > 0) {
    // 튜토리얼을 다 못 끝냈다 — 안내 중 뒤로 = 대상 깜빡임(규칙)이라 검사하지 않고 어디서 멈췄는지 남긴다
    const card = await page.evaluate(() => { const t = [...document.querySelectorAll('.bha-tut')].pop(); return t ? { only: t.dataset.devOnly ?? null, text: t.querySelector('.bha-tut__card')?.textContent?.replace(/\s+/g, ' ').trim().slice(0, 80) } : null; });
    await page.screenshot({ path: require('node:path').join(require('node:os').tmpdir(), `tut-stuck-${mode}.png`) }).catch(() => {});
    await ctx.close();
    return { after, rows: [], errors: [...errors, `튜토리얼 못 끝냄: ${JSON.stringify(card)}`], stuck: true };
  }
  const rows = [];
  for (const [name, path] of Object.entries(OPEN)) for (const how of KEYS) {
    for (let k = 0; k < 4 && (await page.evaluate(state)).nav !== 'room'; k++) { await page.keyboard.press('Escape'); await wait(700); }
    for (const sel of path) { await tapSel(sel); await wait(sel.includes('place') ? 2300 : 900); }
    const a = await page.evaluate(state);
    if (how === 'back') { if (TOUCH) await page.locator('.bha-dev__btn--back').first().tap({ timeout: 3000 }).catch(() => {}); else await page.locator('.bha-dev__btn--back').first().click({ timeout: 3000 }).catch(() => {}); }
    else if (how === 'esc') await page.keyboard.press('Escape');
    else if (how === 'bksp') await page.keyboard.press('Backspace');
    else await page.evaluate(() => history.back());
    await wait(1100);
    const z = await page.evaluate(state);
    const want = a.nav.split('>').slice(0, -1).join('>');
    rows.push({ mode, name, how, opened: a.nav, after: z.nav, ok: z.nav === want && z.layers === 0 && a.nav !== 'room' });
    if (process.env.V) console.log(JSON.stringify(rows[rows.length - 1]));
  }
  // 튜토리얼 뒤 첫 자유 모험: 월드맵 [모험] → 카드 2장(스토리가 골라져 있음) → 기기 ✓ → 챕터 맵 → 1-1 창 → [출발] (GDD 6-2)
  for (let k = 0; k < 4 && (await page.evaluate(state)).nav !== 'room'; k++) { await page.keyboard.press('Escape'); await wait(700); }
  await tapSel('[data-prop=outside]'); await wait(900);
  await tapSel('[data-place=adventure]'); await wait(2300);
  const hub = await page.evaluate(() => ({ nav: document.documentElement.dataset.bhaNav, cards: [...document.querySelectorAll('.bha-adv-hub [data-hub]')].map((b) => `${b.classList.contains('bha-sel') ? '▶' : ''}${b.innerText.replace(/\s+/g, ' ')}`) }));
  await page.keyboard.press('Enter'); await wait(900);
  await tapSel('.bha-chmap__node.is-cur'); await wait(700);
  await tapSel('.bha-chmap__dialog [data-sc="go"]'); await wait(1800);
  const departed = (await page.evaluate(state)).nav;
  rows.push({ mode, name: `첫 출발 [${hub.cards.join(' | ')}]`, how: '✓', opened: hub.nav, after: departed, ok: /adventure-hub$/.test(hub.nav) && /expedition!$/.test(departed) });
  await ctx.close();
  return { after, rows, errors };
}

(async () => {
  const srv = await startServer();
  const browser = await chromium.launch();
  let fails = 0;
  for (const mode of MODE === 'both' ? ['skip', 'full'] : [MODE]) {
    const r = await run(browser, srv.url, mode);
    console.log(`[${mode}${TOUCH ? ' 터치' : ''}] 튜토리얼 뒤 ${JSON.stringify(r.after)} · 오류 ${r.errors.length}${r.errors.length ? ` — ${r.errors.join(' / ')}` : ''}`);
    if (r.stuck) fails++;
    for (const x of r.rows) { if (!x.ok) fails++; console.log(`  ${x.ok ? 'ok ' : '✗  '} ${x.name} ${x.how}: ${x.opened} → ${x.after}`); }
  }
  await browser.close();
  srv.stop?.();
  console.log(`실패 ${fails}`);
  process.exit(fails ? 1 : 0);
})();
