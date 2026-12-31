// C.1009 실측 (미니게임 '피하기', 테스트 화면에서만 연다): 두 종족에서 기기 버튼만으로 성공·실패까지 돌리고, 버튼 누름 → 화면 반영 시간을 잰다. 세로로 든 폰(회전)도.
// 봇은 화면(DOM)만 읽어 게임 모듈의 planDodge 로 길을 잡고 기기 버튼을 진짜로 누른다. 1배. 쓰기: node scripts/c1009-proof.cjs [저장 폴더] [hollow|shinigami|portrait]
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('playwright');
const { startServer } = require('./c276-proof.cjs');
const OUT = path.resolve(process.argv[2] || path.join(__dirname, '../docs/captures/c1015'));

const wait = (ms) => new Promise((r) => setTimeout(r, ms));

/** 테스트 칸(전체 해금)을 심고 방까지 들어간다 */
async function open(page, base, factionId) {
  await page.goto(base);
  await page.evaluate(async ({ factionId }) => {
    localStorage.clear();
    const T = await import('/src/engine/testMode.ts');
    const g = await import('/src/game.ts');
    const s = T.newTestSave(factionId);
    s.name = '권영';
    s.help.tutorialSeen = true;
    for (const id of ['first-run', 'first-run-room', 'birth', 'recover', 'home-intro', 'recover-cure', ...Object.keys(s.help.guides)]) s.help.guides[id] = 'done';
    g.writeSave(T.testStorage(localStorage), s);
  }, { factionId });
  await page.goto(`${base}?test=1`);
  await page.getByRole('button', { name: /이어하기/ }).first().click({ timeout: 15000 });
  await page.locator('.bha-prop--altar').first().waitFor({ timeout: 15000 });
  await wait(600);
  for (let i = 0; i < 6; i++) {
    const b = page.locator('.bha-confirm button, .bha-idle button, .bha-tut button.bha-btn--primary').filter({ visible: true });
    if (!(await b.count())) break;
    await b.last().click({ timeout: 1500 }).catch(() => {});
    await wait(300);
  }
}
/** 더보기 → 테스트 → 바로 전투 → 피하기 (단계를 고르고 시작) */
async function openPanel(page) {
  await page.getByRole('button', { name: /더보기/ }).first().click({ timeout: 5000 });
  await wait(400);
  await page.getByRole('button', { name: '테스트', exact: true }).first().click({ timeout: 5000 });
  await wait(600);
  await page.locator('.bha-test-page .bha-viewtitle, .bha-test-page [aria-haspopup]').first().click({ timeout: 2000 }).catch(() => {});
  await wait(300);
  await page.getByRole('option', { name: '바로 전투' }).or(page.getByRole('menuitemradio', { name: '바로 전투' })).or(page.getByRole('button', { name: '바로 전투' })).first().click({ timeout: 5000 });
  await wait(400);
}
async function start(page, level) {
  const pick = page.locator('[aria-label*="피하기 단계"]').first();
  if (!(await pick.innerText()).includes(`${level}단계`)) {
    await pick.click();
    await page.getByRole('option', { name: `${level}단계` }).first().click();
  }
  await page.getByRole('button', { name: '피하기 시작' }).click();
  await page.locator('.bha-dodge__field').waitFor();
}

/** 화면 안에서 도는 봇: DOM 만 읽어 기기 버튼에 진짜 누름 순서(pointerdown→up→click)를 보낸다. mode = win(오스큐라스 구간에서는 게이지를 아낀다) | idle */
const bot = (page, mode, level) => page.evaluate(async ({ mode, level }) => {
  const T = await import('/src/engine/minigame/dodge.ts');
  const DX = (await import('/src/config/balance.ts')).BALANCE.provisional.minigameDodge;
  const lab = { up: '위', down: '아래', ok: '확정' };
  const btn = (k) => document.querySelector(`.bha-dev__btn[aria-label="${lab[k]}"]`);
  const tap = (k) => { const b = btn(k); const o = { bubbles: true, cancelable: true, pointerId: 1, button: 0, detail: 1 }; b.dispatchEvent(new PointerEvent('pointerdown', o)); b.dispatchEvent(new PointerEvent('pointerup', o)); b.dispatchEvent(new MouseEvent('click', o)); };
  const f = document.querySelector('.bha-dodge__field');
  const num = (n, i) => Number(n.style.transform.match(/-?[\d.]+(?=px)/g)[i]);
  const out = { moves: 0, attacks: 0, maxRow: 0, maxCol: 0, warns: { cero: 0, oscuras: 0 }, stepPx: 0, frames: 0 };
  const t0 = performance.now();
  let cool = 0, was = null, prev = new Map(), prevAt = t0;
  while (!document.querySelector('.bha-dodge__end') && performance.now() - t0 < 60000) {
    await new Promise(requestAnimationFrame);
    const now = performance.now(), t = (now - t0) / 1000;
    const lane = Number(f.querySelector('.bha-dodge__me').dataset.lane);
    const obs = [...f.querySelectorAll('.bha-dodge__bara')].map((n) => ({ n, lane: +n.dataset.lane, x: +n.dataset.x }));
    for (const l of [0, 1, 2]) out.maxRow = Math.max(out.maxRow, obs.filter((o) => o.lane === l && o.x > 0).length);
    for (const o of obs) out.maxCol = Math.max(out.maxCol, obs.filter((q) => Math.abs(q.x - o.x) < 0.2).length);
    // 이어서 흐르나: 한 프레임에 옮긴 칸 ÷ (빠르기 × 프레임 시간)
    const pos = new Map();
    for (const o of obs) { pos.set(o.n, o.x); if (prev.has(o.n) && now - prevAt < 20) { out.frames++; out.stepPx = Math.max(out.stepPx, prev.get(o.n) - o.x); } }
    prev = pos; prevAt = now;
    const w = f.querySelector('.bha-dodge__warn');
    const kind = w.dataset.kind || null;
    if (kind && kind !== was) out.warns[kind]++;
    was = kind;
    if (mode === 'idle' || now < cool) continue;
    const hp = Number(document.querySelector('.bha-dodge__hp').getAttribute('aria-valuenow')) / Number(document.querySelector('.bha-dodge__hp').getAttribute('aria-valuemax'));
    const left = 1 - Number(w.dataset.part || 0);
    const scroll = T.dodgeScroll(level, t);
    const s = { level, t, lane, movedAt: -9, safeUntil: 0, beam: null, baras: obs.map((o) => ({ lane: o.lane, col: o.x + scroll })),
      warn: kind === 'cero' ? { kind, lane: Number(w.dataset.lane), from: t, fireAt: t + left * DX.cero.warnSeconds[level - 1] } : null };
    const p = T.planDodge(s, 0.25, [], Infinity, true, 0.1);
    if (p.move) { tap(p.move); out.moves++; cool = performance.now() + 250; continue; }
    const save = hp <= DX.oscuras.hpShare && kind !== 'oscuras';
    if (f.querySelector('.bha-dodge__charge.is-full') && !save && !(kind === 'oscuras' && left > 0.6)) { tap('ok'); out.attacks++; }
  }
  out.seconds = +((performance.now() - t0) / 1000).toFixed(1);
  out.stepPx = +out.stepPx.toFixed(3);
  out.result = document.querySelector('.bha-dodge__end > h2')?.textContent;
  out.livesLeft = 3 - document.querySelectorAll('.bha-dodge__lives .is-lost').length;
  return out;
}, { mode, level });

/** 진짜 마우스 누름 → 다음 줄 반영까지(ms), 빠른 연타 */
async function latency(page) {
  await page.evaluate(() => {
    const me = document.querySelector('.bha-dodge__me');
    window.__lat = { d: [], n: 0 };
    let at = 0;
    addEventListener('pointerdown', () => { at = performance.now(); }, true);
    new MutationObserver(() => { if (at) { window.__lat.d.push(+(performance.now() - at).toFixed(2)); window.__lat.n++; at = 0; } }).observe(document.querySelector('.bha-dodge__row'), { attributes: true, attributeFilter: ['points'] });
  });
  for (const k of ['위', '아래', '아래', '위', '위', '아래']) {
    const b = await page.locator(`.bha-dev__btn[aria-label="${k}"]`).boundingBox();
    await page.mouse.click(b.x + b.width / 2, b.y + b.height / 2);
  }
  return page.evaluate(() => ({ ms: window.__lat.d }));
}

/** 시계를 멈추고 한 장면씩: 위로 옮기는 도중(연속) · 세 줄의 바라 */
async function frames(browser, url, facts, errors) {
  const ctx = await browser.newContext({ viewport: { width: 844, height: 390 }, deviceScaleFactor: 1 });
  const page = await ctx.newPage();
  page.on('pageerror', (e) => errors.push(`frames: ${e.message.slice(0, 200)}`));
  await page.clock.install();
  await open(page, url, 'hollow');
  await openPanel(page);
  await start(page, 2);
  const shot = (n) => page.screenshot({ path: path.join(OUT, `${n}.png`) });
  await page.clock.pauseAt(Date.now() + 3600_000).catch(() => {});
  const pos = () => page.evaluate(() => { const m = document.querySelector('.bha-dodge__me').style.transform.match(/-?[\d.]+/g); return [Math.round(m[1]), Math.round(m[2])]; });
  const lanes = () => page.evaluate(() => new Set([...document.querySelectorAll('.bha-dodge__bara')].filter((n) => +n.dataset.x > 0.8 && +n.dataset.x < 5.2).map((n) => n.dataset.lane)).size);
  for (let i = 0; i < 200 && (await lanes()) < 3; i++) await page.clock.runFor(17);
  await shot('01-hollow-three-lanes');
  facts.slide = [await pos()];
  await page.locator('.bha-dev__btn[aria-label="위"]').click();
  for (let i = 0; i < 6; i++) { facts.slide.push(await pos()); await shot(`strip-${i}`); await page.clock.runFor(17); }
  await ctx.close();
}

async function run(browser, url, facts, errors, name, viewport, factionId, level, shots) {
  const phone = viewport.height > viewport.width;
  const ctx = await browser.newContext({ viewport, deviceScaleFactor: 1, hasTouch: phone, isMobile: phone });
  const page = await ctx.newPage();
  page.on('pageerror', (e) => errors.push(`${name}: ${e.message.slice(0, 200)}`));
  await open(page, url, factionId);
  await openPanel(page);
  await wait(4500); // 테스트 칸의 '스킨 환불' 알림이 지나가게
  const shot = (n) => page.screenshot({ path: path.join(OUT, `${n}.png`) });
  const F = (facts[name] = { level });
  /** 화면이 sel 이 될 때 찍는다 */
  const when = async (sel, n, ms = 0) => { if (await page.locator(sel).first().waitFor({ timeout: 40000 }).then(() => true, () => false)) { await wait(ms); await shot(n); } };
  await start(page, level);
  const w = bot(page, 'win', level);
  const cues = Object.entries(shots).map(([n, [sel, ms]]) => when(sel, n, ms));
  F.win = await w;
  await Promise.all(cues);
  await wait(600);
  await page.locator('.bha-dev__btn[aria-label="확정"]').click(); // 끝 창 [확인] → 패널로
  await page.getByRole('button', { name: '피하기 시작' }).waitFor({ timeout: 5000 });
  F.toast = await page.locator('.bha-toast__title').last().textContent({ timeout: 1500 }).catch(() => null);
  await start(page, 4);
  F.latency = await latency(page);
  F.idle = await bot(page, 'idle', 4);
  await ctx.close();
}

module.exports = { bot, open }; // C.1011 수련 강화 실측이 같은 봇을 쓴다
if (require.main === module) (async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const server = await startServer();
  const browser = await chromium.launch();
  const facts = {}, errors = [];
  const only = process.argv[3];
  const wide = { width: 844, height: 390 };
  const CERO = '.bha-dodge__warn[data-kind="cero"]', OSC = '.bha-dodge__warn[data-kind="oscuras"]';
  const jobs = [
    ['hollow', wide, 'hollow', 1, { '02-hollow-cero-warn': [CERO, 450] }],
    ['shinigami', wide, 'shinigami', 3, { '03-shinigami-cero-fire': ['.bha-dodge__beam', 170], '04-shinigami-oscuras-warn': [OSC, 330] }],
    ['portrait', { width: 390, height: 844 }, 'hollow', 2, { '05-portrait-phone': [CERO, 300] }],
    ['frames'],
  ].filter((j) => !only || j[0] === only);
  const res = await Promise.allSettled(jobs.map((j) => (j[0] === 'frames' ? frames : run)(browser, server.url, facts, errors, ...j)));
  for (const r of res) if (r.status === 'rejected') errors.push(String(r.reason).slice(0, 400));
  await browser.close();
  server.stop();
  console.log(JSON.stringify({ facts, errors }, null, 1));
  process.exit(errors.length ? 1 : 0);
})();
