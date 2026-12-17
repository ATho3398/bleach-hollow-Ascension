// C.893 홈 왼쪽 위 고정 HUD (레이아웃 L8 A) 자리 실측 + 캡처 (1배). 저장 = docs/captures/c893/
// 화면: 홈 호로·사신 × PC 844×390 · 폰 796×384(터치) · 세로로 든 폰 384×796(90° 회전 표시) + 사망([부활] 버튼)·상태이상 2줄·우라하라 와 있음(재화 칸 칩)·튜토리얼 첫 홈
// 잼: HUD 박스(.bha-room__status + ⓘ)와 방 물건·캐릭터·펫·재화 칩·우라하라 칩·[부활] 겹침 넓이, 장면 안에 들어가는지, 옛 발밑 묶음(.bha-room__hp)이 장면에 남았는지
// 실행: node scripts/c893-homehud.cjs
const path = require('node:path');
const fs = require('node:fs');
const { chromium } = require('playwright');
const { startServer } = require('./c276-proof.cjs');

const OUT = path.resolve(__dirname, '../docs/captures/c893');
fs.mkdirSync(OUT, { recursive: true });
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const MODES = {
  pc: { viewport: { width: 844, height: 390 }, touch: false },
  phone: { viewport: { width: 796, height: 384 }, touch: true },
  portrait: { viewport: { width: 384, height: 796 }, touch: true },
};

const mk = (fac, extra = '', tutorial = false) => new Function(`return (async () => {
  const tm = await import('/src/engine/testMode.ts');
  const slots = await import('/src/saveSlots.ts');
  const game = await import('/src/game.ts');
  const store = tm.testStorage(localStorage);
  const now = Date.now();
  const s = ${tutorial ? `game.newSave ? game.newSave('${fac}', now) : tm.newTestSave('${fac}', now)` : `tm.newTestSave('${fac}', now)`};
  s.name = '백련'; s.gender = 'male';
  ${tutorial ? '' : `s.help.tutorialSeen = true; tm.fillAllUnlocked(s, now); tm.setForm(s, 't3:normal', now);`}
  ${extra}
  slots.writeSlotSave(store, s, 1); slots.touchSlot(store, 1, now);
})()`);

const measure = (page) => page.evaluate(async () => {
  // 기기 안 좌표 (C.598 elementLocalBox — 세로 폰 90° 회전·배율이 있어도 장면 CSS px)
  const { elementLocalBox } = await import('/src/ui/bha/viewport.ts');
  const r = (e) => (e ? elementLocalBox(e) : null);
  const scene = document.querySelector('.bha-room__scene');
  const box = document.querySelector('.bha-room__chips.is-hud > .bha-room__status');
  const info = document.querySelector('.bha-room__chips.is-hud > .bha-room__statusinfo');
  if (!scene || !box) return null;
  const hb = r(box), ib = r(info);
  const hud = ib ? { left: Math.min(hb.left, ib.left), top: Math.min(hb.top, ib.top), right: Math.max(hb.right, ib.right), bottom: Math.max(hb.bottom, ib.bottom) } : hb;
  const ov = (a, b) => (a && b ? Math.max(0, Math.min(a.right, b.right) - Math.max(a.left, b.left)) * Math.max(0, Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top)) : 0);
  const sr = r(scene);
  const things = {};
  // 물건 = 보이는 그림(칸 안 contain · 아래 맞춤) + 이름표. 버튼 상자는 그림 위 투명 칸까지 커서 재지 않는다
  const drawn = (img) => {
    const b = r(img);
    if (!img.naturalWidth || !b.width) return b;
    const k = Math.min(b.width / img.naturalWidth, b.height / img.naturalHeight);
    const w = img.naturalWidth * k, h = img.naturalHeight * k;
    const box = { left: b.left + (b.width - w) / 2, top: b.bottom - h };
    // 안 투명한 픽셀 테두리 (그림 파일의 투명 여백 빼기)
    const c = document.createElement('canvas');
    c.width = img.naturalWidth; c.height = img.naturalHeight;
    const g = c.getContext('2d');
    g.drawImage(img, 0, 0);
    const d = g.getImageData(0, 0, c.width, c.height).data;
    let x0 = c.width, y0 = c.height, x1 = -1, y1 = -1;
    for (let y = 0; y < c.height; y++) for (let x = 0; x < c.width; x++) if (d[(y * c.width + x) * 4 + 3] > 16) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
    if (x1 < 0) return null;
    return { left: box.left + x0 * k, right: box.left + (x1 + 1) * k, top: box.top + y0 * k, bottom: box.top + (y1 + 1) * k };
  };
  for (const p of document.querySelectorAll('.bha-room__scene .bha-prop')) {
    const img = p.querySelector('.bha-prop__img');
    things[`prop:${p.dataset.prop}`] = img ? drawn(img) : r(p.querySelector('.bha-prop__shape'));
    things[`tag:${p.dataset.prop}`] = r(p.querySelector('.bha-prop__tag'));
  }
  const body = document.querySelector('.bha-room__scene .bha-char .bha-char__body canvas, .bha-room__scene .bha-char .bha-char__body img');
  things.char = r(body ?? document.querySelector('.bha-room__scene .bha-char'));
  const pet = document.querySelector('.bha-room__scene .bha-char .bha-pet, .bha-room__scene .bha-char [class*="buddy"]');
  if (pet) things.pet = r(pet);
  document.querySelectorAll('.bha-corner > *').forEach((c, i) => (things[`corner${i}${c.matches('[data-wanderer-chip]') ? ':wanderer' : ''}`] = r(c)));
  const revive = document.querySelector('.bha-room__revive');
  if (revive) things.revive = r(revive);
  const resume = document.querySelector('.bha-room__hud button');
  if (resume) things.resume = r(resume);
  const hits = Object.fromEntries(Object.entries(things).map(([k, v]) => [k, Math.round(ov(hud, v))]).filter(([, v]) => v > 0));
  const rows = [...box.children].map((c) => c.className.replace(/bha-room__/g, '').split(' ')[0] + (c.dataset.gauge ? `:${c.dataset.gauge}` : '') + (c.classList.contains('is-state') ? ':state' : '') + (c.matches('.bha-room__hudstates') ? `:${c.children.length}` : ''));
  const sb = document.querySelector('.bha-room__scene').getBoundingClientRect();
  const rot = sb.width < sb.height; // 세로로 든 폰 = 화면을 90° 돌려 표시
  const inside = hud.left >= sr.left - 0.5 && hud.top >= sr.top - 0.5 && hud.right <= sr.right + 0.5 && hud.bottom <= sr.bottom + 0.5;
  const rr = (o) => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, Math.round(v)]));
  return {
    rotated: rot, inside, hits, rows,
    hud: rr({ left: hud.left - sr.left, top: hud.top - sr.top, w: hud.right - hud.left, h: hud.bottom - hud.top }),
    name: document.querySelector('.bha-room__hudname')?.textContent ?? '',
    oldFootHp: !!document.querySelector('.bha-room__scene > .bha-room__hp'),
    oldHeadBox: getComputedStyle(document.querySelector('.bha-room__chips')).transform !== 'none',
  };
});

(async () => {
  const srv = await startServer();
  const browser = await chromium.launch();
  const errors = [];
  const rows = {};
  const run = async (key, mode, setup, shot, opts = {}) => {
    const m = MODES[mode];
    const ctx = await browser.newContext({ viewport: m.viewport, isMobile: m.touch, hasTouch: m.touch, deviceScaleFactor: 1 });
    const page = await ctx.newPage();
    page.on('pageerror', (e) => errors.push(`${key}: ${e.message}`));
    await page.goto(`${srv.url}?test=1`);
    await page.evaluate(() => localStorage.clear());
    await page.evaluate(setup);
    await page.goto(`${srv.url}?test=1`); await wait(1500);
    await page.getByRole('button', { name: '이어하기' }).click({ timeout: 5000 }).catch(() => {}); await wait(2500);
    if (!opts.keepCards) for (let i = 0; i < 4; i++) await page.getByRole('button', { name: /^(확인|닫기|건너뛰기)$/ }).first().click({ timeout: 300 }).catch(() => {});
    await wait(600);
    rows[key] = await measure(page);
    console.log(key, JSON.stringify(rows[key]));
    if (shot) await page.screenshot({ path: path.join(OUT, shot) });
    await ctx.close();
  };
  const wanderer = `game.meetWanderer(s, { seed: 7, runId: 'c893' }, { lap: 1, cell: 1, at: now }); s.shared.wanderer.met = true; (s.help.guides ??= {})['wanderer-intro'] = true;`;
  try {
    for (const fac of ['hollow', 'shinigami']) {
      await run(`${fac}-pc`, 'pc', mk(fac), `${fac}-pc.png`);
      await run(`${fac}-phone`, 'phone', mk(fac), `${fac}-phone.png`);
      await run(`${fac}-portrait`, 'portrait', mk(fac), fac === 'hollow' ? 'hollow-portrait.png' : null);
      await run(`${fac}-wanderer-pc`, 'pc', mk(fac, wanderer), fac === 'hollow' ? 'wanderer-pc.png' : null);
      await run(`${fac}-wanderer-phone`, 'phone', mk(fac, wanderer), fac === 'hollow' ? 'wanderer-phone.png' : null);
    }
    await run('hollow-states-pc', 'pc', mk('hollow', 's.nest.weakened = true; s.nest.tired = true;'), 'states-pc.png');
    await run('hollow-states3-phone', 'phone', mk('hollow', 's.nest.weakened = true; s.nest.tired = true; s.nest.collapsed = true; s.nest.collapsedAt = now;'), null);
    await run('hollow-dead-pc', 'pc', mk('hollow', 's.nest.dead = true;'), 'dead-pc.png');
    await run('shinigami-dead-phone', 'phone', mk('shinigami', 's.nest.dead = true;'), null);
    await run('hollow-longname-pc', 'pc', mk('hollow', "s.name = '가나다라마바사';"), null);
    // 튜토리얼 첫 홈: 새로 시작 → 종족 → 이름 → 첫 방(튜토리얼 안내 카드가 떠 있는 채)
    for (const [fi, fac] of [[0, 'hollow'], [1, 'shinigami']]) {
      for (const mode of ['pc', 'phone']) {
        const m = MODES[mode];
        const key = `tutorial-${fac}-${mode}`;
        const ctx = await browser.newContext({ viewport: m.viewport, isMobile: m.touch, hasTouch: m.touch, deviceScaleFactor: 1 });
        const page = await ctx.newPage();
        page.on('pageerror', (e) => errors.push(`${key}: ${e.message}`));
        await page.goto(srv.url);
        await page.evaluate(() => localStorage.clear());
        await page.goto(srv.url); await wait(1200);
        await page.getByRole('button', { name: '새로 시작' }).click(); await wait(300);
        await page.locator('.bha-slot').first().click();
        await page.getByRole('button', { name: '확인' }).click(); await wait(300);
        await page.locator('.bha-species__card').nth(fi).click(); await wait(300);
        const yes = page.getByRole('button', { name: '네', exact: true });
        if (await yes.count()) await yes.first().click(); else await page.getByRole('button', { name: '시작', exact: true }).click();
        await wait(300);
        await page.locator('[data-ident="name"]').fill('시험');
        await page.locator('.bha-ident__gender').nth(0).click();
        await page.getByRole('button', { name: '시작', exact: true }).click().catch(() => {});
        for (let i = 0; i < 40 && !(await page.locator('.bha-room__chips.is-hud').count()); i++) await wait(250);
        await wait(1500);
        rows[key] = await measure(page);
        console.log(key, JSON.stringify(rows[key]));
        if (mode === 'pc' && fac === 'hollow') await page.screenshot({ path: path.join(OUT, 'tutorial-hollow-pc.png') });
        await ctx.close();
      }
    }
  } catch (e) { errors.push(String((e && e.stack) || e)); }
  finally { await browser.close(); srv.stop(); }
  fs.writeFileSync(path.join(OUT, 'measure.json'), JSON.stringify(rows, null, 2));
  const bad = Object.entries(rows).filter(([, v]) => !v || !v.inside || Object.keys(v.hits).length > 0 || v.oldFootHp || v.oldHeadBox);
  console.log(bad.length ? `문제 ${bad.length}건: ${bad.map(([k]) => k).join(', ')}` : '겹침 0 · 장면 안 · 옛 묶음 없음 — 전부 통과');
  if (errors.length) console.log(errors.join('\n'));
  process.exit(0);
})();
