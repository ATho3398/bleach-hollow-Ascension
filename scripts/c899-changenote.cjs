// C.899 바뀐 값 알림 = 장면 가로 가운데 실측 + 캡처 (1배). 저장 = docs/captures/c899/
// 화면: 홈 호로·사신 × PC 844×390 · 폰 796×384(터치) · 세로로 든 폰 384×796(90° 회전) × 알림 1·2·4개(+ 행동 글 = 말하는 동안) · 온천 PC
// 잼: 알림 묶음 가운데 − 장면 가운데(±1px), 알림과 HUD·ⓘ·재화 칩·물건·캐릭터 그림·말풍선 겹침 넓이, 장면 안
// 실행: node scripts/c899-changenote.cjs
const path = require('node:path');
const fs = require('node:fs');
const { chromium } = require('playwright');
const { startServer } = require('./c276-proof.cjs');

const OUT = path.resolve(__dirname, '../docs/captures/c899');
fs.mkdirSync(OUT, { recursive: true });
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const MODES = {
  pc: { viewport: { width: 844, height: 390 }, touch: false },
  phone: { viewport: { width: 796, height: 384 }, touch: true },
  portrait: { viewport: { width: 384, height: 796 }, touch: true },
};
const mk = (fac, extra = '') => new Function(`return (async () => {
  const tm = await import('/src/engine/testMode.ts');
  const slots = await import('/src/saveSlots.ts');
  const store = tm.testStorage(localStorage);
  const now = Date.now();
  const s = tm.newTestSave('${fac}', now);
  s.name = '백련'; s.gender = 'male';
  s.help.tutorialSeen = true; tm.fillAllUnlocked(s, now); tm.setForm(s, 't3:normal', now);
  ${extra}
  slots.writeSlotSave(store, s, 1); slots.touchSlot(store, 1, now);
})()`);

const ITEMS = [
  { key: 'hp', label: '체력', icon: 'i-heal', up: true, good: true, delta: 3, unit: '%' },
  { key: 'hunger', label: '배부름', icon: 'i-hunger', up: true, good: true, delta: 20, unit: '' },
  { key: 'cond', label: '컨디션', icon: 'i-cond', up: true, good: true, delta: 10, unit: '' },
  { key: 'risk', label: '리스크', icon: 'i-risk', up: false, good: true, delta: -5, unit: '' },
];

// 알림 n개를 띄우고(실제 roomView 알림 상자), 말하기(캐릭터 누르기 → say → 알림 자리 다시 잡기)로 자리를 잡게 한다
const show = (page, n, say) => page.evaluate(async ({ items, say }) => {
  const cn = await import('/src/ui/bha/changeNote.ts');
  const note = document.querySelector('.bha-room__scene > .bha-room__change, .bha-spa__scene .bha-room__change, .bha-room__change');
  if (!note) return false;
  cn.showChangeNote(note, items, 20000, { say: say ? '배불러!' : null });
  return true;
}, { items: ITEMS.slice(0, n), say });

const measure = (page) => page.evaluate(async () => {
  const { elementLocalBox } = await import('/src/ui/bha/viewport.ts');
  const { drawnHeadY } = await import('/src/ui/bha/changeNote.ts');
  const r = (e) => (e ? elementLocalBox(e) : null);
  const scene = document.querySelector('.bha-room__scene, .bha-spa__scene');
  const note = document.querySelector('.bha-room__change:not([hidden])');
  if (!scene) return null;
  const sr = r(scene);
  if (!note) return { hidden: true };
  // 묶음 = 보이는 자식(행동 글 + 칩 줄)의 가로 끝
  const parts = [...note.children].filter((c) => !c.hidden && c.offsetWidth > 0 && getComputedStyle(c).display !== 'none').map(r);
  const nb = { left: Math.min(...parts.map((p) => p.left)), right: Math.max(...parts.map((p) => p.right)), top: Math.min(...parts.map((p) => p.top)), bottom: Math.max(...parts.map((p) => p.bottom)) };
  const ov = (a, b) => (a && b ? Math.max(0, Math.min(a.right, b.right) - Math.max(a.left, b.left)) * Math.max(0, Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top)) : 0);
  const things = {};
  things.hud = r(scene.querySelector('.bha-room__chips > .bha-room__status, .bha-room__status'));
  things.info = r(document.querySelector('.bha-room__chips > .bha-room__statusinfo'));
  document.querySelectorAll('.bha-corner > *').forEach((c, i) => (things[`corner${i}`] = r(c)));
  for (const p of scene.querySelectorAll('.bha-prop, button:not(.bha-char)')) things[`btn:${p.dataset.prop ?? p.textContent.trim().slice(0, 6)}`] = r(p);
  const char = scene.querySelector('.bha-char');
  const headY = char ? drawnHeadY(char) : null; // 그린 머리 윗변 (실제 픽셀) — 그 아래 캐릭터 상자 칸
  if (char && headY !== null) { const c = r(char); things.charHead = { left: c.left, right: c.right, top: headY, bottom: c.bottom }; }
  const bubble = document.querySelector('.bha-room__bubble:not([hidden])');
  if (bubble) things.bubble = r(bubble);
  const hits = Object.fromEntries(Object.entries(things).map(([k, v]) => [k, Math.round(ov(nb, v))]).filter(([, v]) => v > 0));
  const rr = (o) => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, Math.round(v * 10) / 10]));
  return {
    chips: note.querySelectorAll('.bha-room__changerow > .bha-chip').length,
    say: !note.querySelector('.bha-room__changesay')?.hidden,
    compact: note.classList.contains('is-compact'),
    centerOff: Math.round(((nb.left + nb.right) / 2 - (sr.left + sr.right) / 2) * 10) / 10,
    inside: nb.left >= sr.left - 0.5 && nb.right <= sr.right + 0.5 && nb.top >= sr.top - 0.5 && nb.bottom <= sr.bottom + 0.5,
    note: rr({ left: nb.left - sr.left, top: nb.top - sr.top, w: nb.right - nb.left, h: nb.bottom - nb.top }),
    hits,
  };
});

(async () => {
  const srv = await startServer();
  const browser = await chromium.launch();
  const errors = [];
  const rows = {};
  const open = async (key, mode, fac, extra = '') => {
    const m = MODES[mode];
    const ctx = await browser.newContext({ viewport: m.viewport, isMobile: m.touch, hasTouch: m.touch, deviceScaleFactor: 1 });
    const page = await ctx.newPage();
    page.on('pageerror', (e) => errors.push(`${key}: ${e.message}`));
    await page.goto(`${srv.url}?test=1`);
    await page.evaluate(() => localStorage.clear());
    await page.evaluate(mk(fac, extra));
    await page.goto(`${srv.url}?test=1`); await wait(1500);
    await page.getByRole('button', { name: '이어하기' }).click({ timeout: 5000 }).catch(() => {}); await wait(2500);
    for (let i = 0; i < 4; i++) await page.getByRole('button', { name: /^(확인|닫기|건너뛰기)$/ }).first().click({ timeout: 300 }).catch(() => {});
    await page.waitForSelector('.bha-room__scene', { timeout: 15000 }).catch(() => {});
    await wait(600);
    return { ctx, page };
  };
  try {
    if (!process.env.ONLY_SPA) for (const fac of ['hollow', 'shinigami']) {
      for (const mode of ['pc', 'phone', 'portrait']) {
        for (const n of [1, 2, 3, 4]) {
          for (const say of [false, true]) {
            const key = `${fac}-${mode}-${n}${say ? '-say' : ''}`;
            const { ctx, page } = await open(key, mode, fac);
            await show(page, n, say);
            // 자리 잡기 = 캐릭터 누르기(교감 대사 → say → 알림 자리 다시) — 말풍선 동시. 말 없는 경우는 창 크기 다시 재기로
            if (say) await page.locator('.bha-room__scene .bha-char').first().click({ timeout: 1000 }).catch(() => {});
            else await page.evaluate(async () => { // 장면 크기를 잠깐 바꿔 ResizeObserver → place() → 알림 자리 다시
              const sc = document.querySelector('.bha-room__scene');
              if (!sc) return;
              sc.style.paddingBottom = '1px';
              await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
              sc.style.paddingBottom = '';
            });
            await wait(500);
            rows[key] = await measure(page);
            console.log(key, JSON.stringify(rows[key]));
            if (mode !== 'portrait' && fac === 'hollow' && (n === 1 || n === 3) && !say) await page.screenshot({ path: path.join(OUT, `${mode}-${n}.png`) });
            if (mode === 'pc' && fac === 'shinigami' && n === 3 && say) await page.screenshot({ path: path.join(OUT, 'shinigami-pc-3-say.png') });
            await ctx.close();
          }
        }
      }
    }
    // 온천: 체력이 차오르는 동안 실제 알림(체력 ▲) — 상태창 아래 높이, 가로 = 장면 가운데
    for (const mode of ['pc', 'phone']) {
      const key = `spa-shinigami-${mode}`;
      const { ctx, page } = await open(key, mode, 'shinigami', 's.nest.hpFraction = 0.3;');
      await page.getByRole('button', { name: '월드맵' }).first().click({ timeout: 4000 }); await wait(1200);
      await page.getByRole('button', { name: '온천' }).first().click({ timeout: 4000 });
      for (let i = 0; i < 40 && !(await page.locator('.bha-spa__scene .bha-room__change:not([hidden])').count()); i++) await wait(250);
      await wait(300);
      rows[key] = await measure(page);
      console.log(key, JSON.stringify(rows[key]));
      if (mode === 'pc') await page.screenshot({ path: path.join(OUT, 'spa-pc.png') });
      await ctx.close();
    }
  } catch (e) { errors.push(String((e && e.stack) || e)); }
  finally { await browser.close(); srv.stop(); }
  const file = path.join(OUT, 'measure.json');
  const all = process.env.ONLY_SPA && fs.existsSync(file) ? { ...JSON.parse(fs.readFileSync(file, 'utf8')), ...rows } : rows;
  fs.writeFileSync(file, JSON.stringify(all, null, 2));
  const bad = Object.entries(rows).filter(([, v]) => !v || v.hidden || !v.inside || Math.abs(v.centerOff) > 1 || Object.keys(v.hits).length > 0);
  console.log(bad.length ? `문제 ${bad.length}건: ${bad.map(([k]) => k).join(', ')}` : '가운데 ±1px · 겹침 0 · 장면 안 — 전부 통과');
  if (errors.length) console.log(errors.join('\n'));
  process.exit(0);
})();
