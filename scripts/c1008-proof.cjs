// C.1008 실측 (GDD 8-5): 844×390 두 종족 — 수련장 → 설명 창 → 필드 → 겨루기(가짜 5번) → 안내 → 진짜 → 성공, 도중 새로 고침으로 이어하기, 소모품 횟수, 세로 폰 끌기
// 실행: node scripts/c1008-proof.cjs (SHOT = 저장 폴더)
const path = require('node:path');
const fs = require('node:fs');
const { chromium } = require('playwright');
const { startServer } = require('./c276-proof.cjs');
const OUT = path.resolve(process.env.SHOT || path.join(__dirname, '../docs/captures/c1008'));
fs.mkdirSync(OUT, { recursive: true });
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
let bad = 0;
const check = (ok, what) => { if (!ok) bad++; console.log(ok ? 'OK ' : 'NG ', what); };

async function enter(page, url) {
  await page.goto(`${url}?test=1`);
  await page.getByRole('button', { name: '이어하기' }).waitFor({ timeout: 25000 }); await wait(350);
  await page.getByRole('button', { name: '이어하기' }).click(); await wait(2200);
}
async function open(browser, url, fid, view) {
  const page = await browser.newPage(view);
  page.setDefaultTimeout(12000);
  page.on('pageerror', (e) => check(false, `${fid} 오류 ${e.message.slice(0, 160)}`));
  await page.goto(`${url}?test=1`);
  await page.evaluate(async (fid) => {
    localStorage.clear();
    const [g, tut, tm, slots, inv] = await Promise.all(['/src/game.ts', '/src/engine/tutorial.ts', '/src/engine/testMode.ts', '/src/saveSlots.ts', '/src/inventory.ts'].map((x) => import(x)));
    const store = tm.testStorage(localStorage), now = Date.now(), s = g.newSaveData(fid, now);
    s.name = '시험'; s.gender = 'male'; s.help.tutorialSeen = true;
    for (const id of tut.GUIDE_IDS) s.help.guides[id] = 'done';
    s.nest.hunger = 30; s.nest.condition = 90; tm.fillAllUnlocked(s); tm.setForm(s, 't4:fire:physical');
    for (const id of inv.BATTLE_ITEM_IDS) s.shared.items[id] = 2;
    s.shared.battleItem = inv.BATTLE_ITEM_IDS[0];
    slots.writeSlotSave(store, s, 1); slots.touchSlot(store, 1, now);
  }, fid);
  await enter(page, url);
  for (let i = 0; i < 4 && (await page.locator('[data-dev-layer], .bha-tut').count()); i++) { await page.keyboard.press('Escape'); await wait(250); }
  await page.locator('.bha-prop--altar').first().click(); await wait(800);
  await page.locator('[data-hall="ascend"]').click(); await wait(350);
  return page;
}
const trialOf = (page) => page.evaluate(async () => {
  const [tm, slots] = await Promise.all(['/src/engine/testMode.ts', '/src/saveSlots.ts'].map((x) => import(x)));
  const st = tm.testStorage(localStorage); const raw = JSON.parse(st.getItem(slots.slotKey(1))); const s = raw.save ?? raw;
  return { t: s.evolution.trial ?? null, asc: !!s.evolution.ascended, log: s.runLog.ascensions ?? [], items: s.shared.items };
});
const shot = (p, n) => p.screenshot({ path: path.join(OUT, `${n}.png`) });
const spot = (p, i) => p.locator(`[data-spot="${i}"]`).evaluate((b) => b.click());
const dialog = (p) => p.locator('.bha-confirm').last().innerText();
/** 겨루기 → 상대 체력 1 → 이길 때까지 (hurt = 내 체력을 이 비율로) */
async function win(p, i, { hurt, onStart } = {}) {
  await spot(p, i); await wait(300);
  const text = (await dialog(p)).split('\n')[0];
  await p.getByRole('button', { name: '겨루기', exact: true }).click();
  await p.waitForFunction(() => window.__bhaCombat && window.__bhaCombat.status === 'playing' && window.__bhaCombat.tick > 12, null, { timeout: 20000 });
  if (onStart) await onStart();
  await p.evaluate((hurt) => { const s = window.__bhaCombat; if (hurt) s.player.hp = s.player.maxHp * hurt; s.enemy.hp = 1; }, hurt);
  for (let k = 0; k < 60 && !(await p.locator('.bha-trial, .bha-resultpage').count()); k++) {
    const b = p.locator('.bha-battle-ov__actions button').first(); if (await b.count()) await b.click({ timeout: 800 }).catch(() => {});
    await wait(300);
  }
  await wait(400);
  return text;
}
const TEXT = {
  hollow: { same: '아이젠의 영압이 느껴진다...', hint: '아이젠의 영압이 더 강하게 느껴진다.', real: '분명한 아이젠의 영압이다!', fake: '자세히 보니 이질적인 영압이다.' },
  shinigami: { same: '익숙한 영압이 느껴진다...', hint: '참백도의 영압이 더 강하게 느껴진다.', real: '분명한 참백도의 영압이다!', fake: '자세히 느껴보니 처음 겪는 낯선 영압이다.' },
};

async function play(browser, url, fid) {
  const T = TEXT[fid];
  const p = await open(browser, url, fid, { viewport: { width: 844, height: 390 } });
  if (fid === 'shinigami') await shot(p, '1-intro');
  await p.getByRole('button', { name: '시작', exact: true }).click(); await wait(900);
  let { t } = await trialOf(p);
  check(t && (await p.locator('.bha-trial__spot').count()) === 12, `${fid} 대상 12개`);
  const boxes = await p.locator('.bha-trial__spot').evaluateAll((bs) => bs.map((b) => { const r = b.getBoundingClientRect(); return [r.left, r.right]; }));
  check(boxes.every((b, i) => i === 0 || b[0] >= boxes[i - 1][1] - 0.5), `${fid} 누르는 범위 안 겹침`);
  await p.evaluate(() => document.querySelectorAll('.bha-trial__answer').forEach((x) => (x.style.visibility = 'hidden')));
  await shot(p, `2-field-${fid}`);
  // 끌기
  const sl = () => p.locator('.bha-trial__row').evaluate((r) => r.scrollLeft);
  const a = await sl(); await p.mouse.move(600, 340); await p.mouse.down(); await p.mouse.move(300, 340, { steps: 8 }); await p.mouse.up(); await wait(300);
  const b = await sl(); check(b - a > 200, `${fid} 끌기 ${a} → ${b}`);
  check(!(await p.locator('.bha-confirm').count()), `${fid} 끌었을 때 창 안 열림`);
  // 기기 버튼(키보드 ▼)으로 끝까지
  for (let i = 0; i < 24 && !(await p.locator('.bha-trial__spot').last().evaluate((x) => x.classList.contains('bha-sel'))); i++) { await p.keyboard.press('ArrowDown'); await wait(90); }
  const last = await p.locator('.bha-trial__spot').last().evaluate((b) => { const r = b.getBoundingClientRect(); return [b.classList.contains('bha-sel'), r.left, r.right]; });
  check(last[0] && last[2] <= 850, `${fid} 기기 버튼으로 끝 대상까지 ${last}`);
  const fakes = [...Array(12).keys()].filter((i) => i !== t.answer);
  check((await win(p, fakes[0], { hurt: 0.5, onStart: async () => {
    if (fid === 'shinigami' || fid === 'hollow') { await wait(900); await shot(p, `3-battle-${fid}`); }
    // 소모품: 한 전투에서 두 번
    await p.evaluate(() => { const s = window.__bhaCombat; s.player.hp = s.player.maxHp * 0.7; });
    await p.locator('button:has-text("소모품")').first().click(); await wait(350);
    await p.evaluate(() => { const s = window.__bhaCombat; s.player.hp = s.player.maxHp * 0.7; });
    await p.locator('button:has-text("소모품")').first().click(); await wait(350);
    console.log(fid, '소모품 버튼', (await p.locator('button:has-text("소모품")').first().innerText()).replace(/\n/g, ' '));
  } })) === T.same, `${fid} 5번 전 문구`);
  let r = await trialOf(p);
  const end = await p.evaluate(() => window.__bhaCombat.player.hp / window.__bhaCombat.player.maxHp);
  if (!r.t) { await shot(p, `x-${fid}`); console.log(JSON.stringify(r.log), await p.evaluate(() => JSON.stringify({ st: window.__bhaCombat.status, hp: window.__bhaCombat.player.hp, e: window.__bhaCombat.enemy.hp }))); }
  check(r.t.itemsLeft === 1 && r.t.fights === 1 && Math.abs(r.t.hp - Math.min(1, end + 0.1)) < 1e-6, `${fid} 가짜 뒤 체력 ${r.t.hp.toFixed(3)} 소모품 ${r.t.itemsLeft} 전투 ${r.t.fights}`);
  // 필드에서 새로 고침 → 이어하기
  await enter(p, url); check((await p.locator('.bha-trial__spot').count()) === 11, `${fid} 다시 켜면 필드 이어하기`);
  // 전투 중 새로 고침 → 그 전투부터
  await spot(p, fakes[1]); await wait(300); await p.getByRole('button', { name: '겨루기', exact: true }).click();
  await p.waitForFunction(() => window.__bhaCombat && window.__bhaCombat.tick > 12);
  await enter(p, url);
  await p.waitForFunction(() => window.__bhaCombat && window.__bhaCombat.tick > 2); check(true, `${fid} 전투 중 끄면 그 전투부터`);
  await p.evaluate(() => { window.__bhaCombat.enemy.hp = 1; });
  for (let k = 0; k < 60 && !(await p.locator('.bha-trial').count()); k++) { const x = p.locator('.bha-battle-ov__actions button').first(); if (await x.count()) await x.click({ timeout: 800 }).catch(() => {}); await wait(300); }
  for (const i of fakes.slice(2, 4)) await win(p, i);
  check(!(await p.locator('.bha-confirm').count()), `${fid} 4번까지 안내 없음`);
  await win(p, fakes[4]); await wait(300);
  check((await dialog(p)).startsWith(T.hint), `${fid} 5번 뒤 안내`); await shot(p, `4-hint-${fid}`);
  await p.getByRole('button', { name: '확인', exact: true }).click(); await wait(300);
  await spot(p, fakes[5]); await wait(300); check((await dialog(p)).startsWith(T.fake), `${fid} 가짜 문구`);
  await p.locator('.bha-confirm button', { hasText: '취소' }).click(); await wait(300);
  await wait(2500);
  await p.evaluate(() => document.querySelectorAll('.bha-trial__answer').forEach((x) => (x.style.visibility = 'hidden')));
  check((await win(p, t.answer)) === T.real, `${fid} 진짜 문구`);
  await wait(800); r = await trialOf(p);
  check(r.asc && !r.t && r.log.length === 1 && r.log[0].won && r.log[0].fights === 6, `${fid} 성공 ${JSON.stringify(r.log)}`);
  await shot(p, `5-result-${fid}`);
  await p.close();
}
async function portrait(browser, url) {
  const p = await open(browser, url, 'shinigami', { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
  await p.getByRole('button', { name: '시작', exact: true }).evaluate((b) => b.click()); await wait(900);
  const sl = () => p.locator('.bha-trial__row').evaluate((r) => r.scrollLeft);
  const box = await p.locator('.bha-trial__row').boundingBox();
  const r = await p.locator('.bha-trial__spot').evaluateAll((bs) => bs.slice(0, 2).map((b) => { const q = b.getBoundingClientRect(); return [q.left + q.width / 2, q.top + q.height / 2]; }));
  const dir = Math.sign(r[1][1] - r[0][1]); // 필드의 오른쪽이 화면 세로 어느 쪽인가
  const cx = box.x + box.width / 2, cy = box.y + box.height / 2;
  const cdp = await p.context().newCDPSession(p);
  const touch = (type, y) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x: cx, y }] });
  const a = await sl();
  await touch('touchStart', cy + dir * 120); for (let i = 1; i <= 8; i++) { await touch('touchMove', cy + dir * (120 - i * 30)); await wait(20); } await touch('touchEnd');
  await wait(300); const b = await sl();
  check(b - a > 150, `세로 폰: 필드 오른쪽 → 왼쪽으로 끌면 오른쪽이 나온다 ${a} → ${b}`);
  await shot(p, '6-portrait');
  await p.locator('.bha-trial__head button').evaluate((x) => x.click()); await wait(300);
  await p.locator('.bha-confirm button', { hasText: '그만두기' }).evaluate((x) => x.click()); await wait(700);
  const s = await trialOf(p); check(!s.t && !s.asc && s.log[0]?.won === false && s.log[0]?.quit === true, `그만두기 = 실패 ${JSON.stringify(s.log)}`);
  await p.close();
}

(async () => {
  const srv = await startServer();
  const browser = await chromium.launch();
  try {
    const only = process.argv[2];
    await Promise.all([
      ...['hollow', 'shinigami'].filter((f) => !only || only === f).map((f) => play(browser, srv.url, f).catch((e) => check(false, `${f} ${e.message.slice(0, 300)}`))),
      ...(!only || only === 'portrait' ? [portrait(browser, srv.url).catch((e) => check(false, `세로 ${e.message.slice(0, 300)}`))] : []),
    ]);
  } finally { await browser.close(); srv.stop(); }
  console.log(bad ? `문제 ${bad}` : '모두 통과'); process.exit(bad ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
