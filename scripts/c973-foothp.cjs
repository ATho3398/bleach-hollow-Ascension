// C.973·C.984 홈 발밑 [이름][체력 막대] 실측 + 캡처 (1배). 자리·겹침은 이름까지 묶은 상자로 잰다. 저장 = docs/captures/c984/ (measure.json + 캡처 6장 이내)
// 잼: 상태창 줄 순서·막대 길이·전투력 넘침 / 발밑 막대 = 장면 안 · 폭 96 · 글자가 막대 안 · 발 중심과 차이 · 물건·이름표·펫·HUD·말풍선과 겹침 · 몸 그림(안 투명한 픽셀)을 가린 수
// 화면: 체력 3·4·5자리 × 호로/사신 × PC·폰·세로 폰, 진화체 여럿, 빈사·사망·낮은 체력, 온천 5자리. 최대 체력은 이 스크립트의 개발 서버에서만 homeMaxHp 를 바꿔 자릿수를 맞춘다(게임 코드는 그대로)
// 실행: node scripts/c973-foothp.cjs  (고치기 전 화면만: BEFORE=1)
const path = require('node:path');
const fs = require('node:fs');
const { chromium } = require('playwright');

const OUT = path.resolve(process.env.OUT || path.join(__dirname, '../docs/captures/c984'));
const BEFORE = !!process.env.BEFORE;
fs.mkdirSync(OUT, { recursive: true });
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const MODES = {
  pc: { viewport: { width: 844, height: 390 }, touch: false },
  phone: { viewport: { width: 796, height: 384 }, touch: true },
  portrait: { viewport: { width: 384, height: 796 }, touch: true },
};
/** 개발 서버 — 요청 가로채기(page.route)는 브라우저 캐시를 꺼서 느리다. 그래서 서버에서 바꾼다 */
async function startServer() {
  const { createServer } = await import('vite');
  const srv = await createServer({
    root: path.resolve(__dirname, '..'), logLevel: 'error', server: { port: Number(process.env.PORT || 5972), strictPort: true },
    plugins: [{ name: 'c973-hp', enforce: 'pre', transform: (code, id) => (/\/src\/home\.ts$/.test(id) ? code.replace(/export function homeMaxHp\(save: SaveData\): number \{/, (m) => `${m} if ((globalThis as any).__C973_HP) return (globalThis as any).__C973_HP;`) : undefined) }],
  });
  await srv.listen();
  return { url: srv.resolvedUrls.local[0], stop: () => srv.close() };
}
const setup = (fac, form, extra = '') => `(async () => {
  const tm = await import('/src/engine/testMode.ts');
  const slots = await import('/src/saveSlots.ts');
  const store = tm.testStorage(localStorage);
  const now = Date.now();
  const s = tm.newTestSave('${fac}', now);
  s.name = '백련'; s.gender = 'male'; s.help.tutorialSeen = true;
  tm.fillAllUnlocked(s, now); tm.setForm(s, ${JSON.stringify(form)}, now);
  ${extra}
  slots.writeSlotSave(store, s, 1); slots.touchSlot(store, 1, now);
})()`;

const measure = (page) => page.evaluate(async () => {
  const { elementLocalBox } = await import('/src/ui/bha/viewport.ts');
  const { footCenterOf } = await import('/src/ui/bha/artBoxCore.ts');
  const r = (e) => (e ? elementLocalBox(e) : null);
  const scene = document.querySelector('.bha-room__scene');
  if (!scene) return null;
  const sr = r(scene);
  const box = scene.querySelector('.bha-room__status');
  const out = { hudRows: [...box.children].map((c) => c.dataset.gauge ? `gauge:${c.dataset.gauge}` : c.className.replace(/bha-room__/g, '').split(' ')[0]) };
  out.tracks = [...box.querySelectorAll('.bha-room__gauge:not(.is-state) .bha-room__gaugetrack')].map((t) => Math.round(r(t).width));
  const pw = box.querySelector('.bha-power__num');
  if (pw) {
    out.powerOver = Math.round(r(pw).right - r(box).right); // + = 상자 밖
    const t = pw.textContent; pw.textContent = '8,888,888'; // 7자리도
    out.powerOver7 = Math.round(r(pw).right - r(box).right); pw.textContent = t;
  }
  const bar = scene.querySelector(':scope > .bha-room__hp .bha-meter__track');
  if (!bar) return out;
  const only = r(bar), nameEl = scene.querySelector(':scope > .bha-room__hp > .bha-room__footname');
  const n = nameEl && nameEl.textContent ? r(nameEl) : null;
  const b = n ? { left: n.left, right: only.right, top: Math.min(n.top, only.top), bottom: Math.max(n.bottom, only.bottom) } : { left: only.left, right: only.right, top: only.top, bottom: only.bottom }; // 묶음
  out.text = bar.textContent;
  if (n) { // 이름: 폭 · 글자 오른쪽 끝에서 막대까지 틈 · 말줄임인지
    const g = document.createRange(); g.selectNodeContents(nameEl); const q = g.getBoundingClientRect(), e = nameEl.getBoundingClientRect(), rot = e.height > e.width;
    const k = (rot ? e.height : e.width) / n.width, textEnd = rot ? q.bottom - e.bottom : q.right - e.right;
    out.name = { text: nameEl.textContent, w: Math.round(n.width), gap: Math.round(only.left - n.right - Math.min(0, textEnd / k)), small: nameEl.classList.contains('is-small'), cut: nameEl.scrollWidth > nameEl.clientWidth, fx: nameEl.className };
  }
  out.bar = { w: Math.round(only.width), h: Math.round(only.height), below: Math.round(sr.bottom - b.bottom) };
  out.inside = b.left >= sr.left - 0.5 && b.right <= sr.right + 0.5 && b.bottom <= sr.bottom + 0.5;
  const v = bar.querySelector('.bha-meter__value');
  const rng = document.createRange(); rng.selectNodeContents(v);
  const tr = rng.getBoundingClientRect(), bb = bar.getBoundingClientRect();
  out.textW = Math.round(Math.max(tr.width, tr.height) / (Math.max(bb.width, bb.height) / only.width) * 10) / 10;
  out.innerW = bar.clientWidth;
  { const t = v.textContent; v.textContent = '88888/88888'; rng.selectNodeContents(v); const w = rng.getBoundingClientRect(); // 가장 넓은 5자리
    out.textMax = Math.round(Math.max(w.width, w.height) / (Math.max(bb.width, bb.height) / only.width) * 10) / 10; v.textContent = t; }
  const char = scene.querySelector('.bha-char');
  const art = char.querySelector('.bha-char__body canvas, .bha-char__body img');
  if (art) {
    const w = art.naturalWidth || art.width, h = art.naturalHeight || art.height;
    const c = document.createElement('canvas'); c.width = w; c.height = h;
    const g = c.getContext('2d'); g.drawImage(art, 0, 0);
    const d = g.getImageData(0, 0, w, h).data;
    const a = r(art);
    const k = Math.min(a.width / w, a.height / h); // contain · 아래 맞춤
    const ox = a.left + (a.width - w * k) / 2, oy = a.bottom - h * k;
    let hid = 0, low = -1, x0 = w, x1 = -1;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (d[(y * w + x) * 4 + 3] > 40) {
      low = y; if (x < x0) x0 = x; if (x > x1) x1 = x;
      const X = ox + x * k, Y = oy + y * k;
      if (X > b.left && X < b.right && Y > b.top && Y < b.bottom) hid++;
    }
    out.bodyHidden = Math.round(hid * k * k);
    out.footGap = Math.round(b.top - (oy + (low + 1) * k)); // 그림 맨 아래 → 막대 윗변
    const fx = scene.classList.contains('is-dead') ? (x0 + x1 + 1) / 2 : footCenterOf(d, w, h); // 사망 = 누운 몸 가운데
    if (fx !== null) out.dx = Math.round((b.left + b.right) / 2 - (ox + fx * k));
  }
  const ov = (o) => (o ? Math.round(Math.max(0, Math.min(b.right, o.right) - Math.max(b.left, o.left)) * Math.max(0, Math.min(b.bottom, o.bottom) - Math.max(b.top, o.top))) : 0);
  const things = { hud: r(box), bubble: r(scene.querySelector('.bha-room__bubble:not([hidden])')), pet: r(scene.querySelector('.bha-pet')), dock: r(document.querySelector('.bha-homedock')), revive: r(document.querySelector('.bha-room__revive')) };
  for (const p of scene.querySelectorAll('.bha-prop')) { things[`prop:${p.dataset.prop}`] = r(p.querySelector('.bha-prop__img, .bha-prop__shape')); things[`tag:${p.dataset.prop}`] = r(p.querySelector('.bha-prop__tag')); }
  out.hits = Object.fromEntries(Object.entries(things).map(([k, o]) => [k, ov(o)]).filter(([, n]) => n > 0));
  return out;
});

/** 온천 5자리 · 가려진 화면 회복 창 5자리 · 홈에서 먹일 때 막대가 차오르고 깜빡이는지 */
async function extra(browser, srv, errors) {
  const m = MODES.pc;
  const ctx = await browser.newContext({ viewport: m.viewport, deviceScaleFactor: 1 });
  const open = async (more) => {
    const page = await ctx.newPage();
    page.on('pageerror', (e) => errors.push(`extra: ${e.message}`));
    await page.addInitScript(() => { globalThis.__C973_HP = 88888; });
    await page.goto(`${srv.url}src/version.ts`);
    await page.evaluate(() => localStorage.clear());
    await page.evaluate(setup('hollow', 't4:normal:physical', more));
    await page.goto(`${srv.url}?test=1`);
    await page.getByRole('button', { name: '이어하기' }).click({ timeout: 15000 });
    return page;
  };
  const fit = (page, sel) => page.evaluate((q) => {
    const v = document.querySelector(q); if (!v) return null;
    const g = document.createRange(); g.selectNodeContents(v);
    return { text: v.textContent, textW: Math.round(g.getBoundingClientRect().width), innerW: v.parentElement.clientWidth };
  }, sel);
  const out = {};
  const room = await open("s.nest.hpFraction = 0.2; s.nest.hunger = 60;");
  try {
    await room.locator('.bha-room__scene > .bha-room__hp').waitFor({ timeout: 15000 }); await wait(2000);
    await room.locator('[data-care="feed"]').first().click(); await wait(400);
    await room.evaluate(() => {
      globalThis.__log = []; const t0 = performance.now();
      const f = () => { const h = document.querySelector('.bha-room__scene > .bha-room__hp'); const b = h.querySelector('[data-gauge="hp"]'); __log.push([Math.round(performance.now() - t0), h.textContent, b.classList.contains('is-changing'), h.classList.contains('is-danger')]); if (performance.now() - t0 < 4000) requestAnimationFrame(f); };
      f();
    });
    await room.locator('.bha-homedock__food:not([aria-disabled="true"])').first().click(); await wait(4200);
    const log = await room.evaluate(() => __log);
    const seen = log.filter((x, i) => i === 0 || x[1] !== log[i - 1][1]);
    out.heal = { from: seen[0][1], steps: seen.length, to: seen.at(-1)[1], blinked: log.some((x) => x[2]), blinkEnds: !log.at(-1)[2], dangerFrom: seen[0][3] };
    out.window = await room.evaluate(async () => { // 가려진 화면 회복 창 (.bha-actfx__hp, 140px)
      const { homeHpMeter } = await import('/src/ui/bha/statusBox.ts');
      const w = document.createElement('div'); w.className = 'bha-room__hp bha-actfx__hp'; w.id = 'c973w'; w.append(homeHpMeter(1, 88888)); document.querySelector('.bha-room__scene').append(w); return null;
    }) ?? await fit(room, '#c973w .bha-meter__value');
  } catch (e) { errors.push(`heal: ${e.message.slice(0, 300)}`); }
  await room.close(); // 열어 두면 자동 저장이 다음 세이브를 덮는다
  const spa = await open("(await import('/src/engine/nest.ts')).enterSpa(Object.assign(s.nest, { hpFraction: 0.5, condition: 40, hunger: 20 }), now);");
  try {
    await spa.locator('.bha-spa__hp').waitFor({ timeout: 15000 }); await wait(500);
    out.spa = await fit(spa, '.bha-spa__hp .bha-meter__value');
  } catch (e) { errors.push(`spa: ${e.message.slice(0, 300)}`); }
  await ctx.close();
  console.log('extra', JSON.stringify(out));
  fs.writeFileSync(path.join(OUT, 'extra.json'), JSON.stringify(out, null, 1));
}

(async () => {
  const srv = await startServer();
  const browser = await chromium.launch();
  const errors = [], rows = {};
  const run = async ({ key, mode = 'pc', fac = 'hollow', form = 't3:normal', hp = 2629, extra = '', shot, edge, noname }, ctx) => {
    const page = await ctx.newPage();
    try {
      page.on('pageerror', (e) => errors.push(`${key}: ${e.message}`));
      await page.addInitScript((v) => { globalThis.__C973_HP = v; }, hp);
      await page.goto(`${srv.url}src/version.ts`); // 저장만 쓰는 빈 쪽 (게임을 두 번 안 띄우게)
      await page.evaluate(() => localStorage.clear());
      await page.evaluate(setup(fac, form, extra));
      await page.goto(`${srv.url}?test=1`);
      await page.getByRole('button', { name: '이어하기' }).click({ timeout: 15000 });
      await page.locator('.bha-room__scene .bha-char').first().waitFor({ timeout: 15000 });
      await page.waitForFunction(() => { const a = document.querySelector('.bha-room__scene .bha-char__body canvas, .bha-room__scene .bha-char__body img'); return !a || a.width > 0; }, null, { timeout: 5000 }).catch(() => {});
      await wait(shot ? 3500 : key.startsWith('dead') ? 3000 : 1200); // 캡처는 알림 띠가 사라진 뒤
      if (noname) await page.evaluate(() => document.querySelector('.bha-room__scene > .bha-room__hp > .bha-room__footname').replaceChildren()); // 이름 없는 옛 세이브는 이어할 때 이름을 먼저 정해 방에 못 온다 → 빈 이름 칸만 흉내
      if (edge) await page.evaluate((e) => { // 방 가장자리: 캐릭터를 장면 끝(상자 반폭)까지 옮겨 본다 — 막대는 장면 안에 남아야 한다
        const scene = document.querySelector('.bha-room__scene'), c = scene.querySelector('.bha-char'), x = c.offsetWidth / 2, w = scene.clientWidth;
        const v = `${((e === 'left' ? x : w - x) / w) * 100}%`; c.style.left = v;
        for (let n = c; n && n !== scene.parentElement; n = n.parentElement) if (n.style.getPropertyValue('--char-x')) n.style.setProperty('--char-x', v);
      }, edge);
      rows[key] = await measure(page);
      // 쉬는 동작이 흔들리는 동안 발 중심 차이의 범위
      const dxs = [rows[key].dx]; for (let i = 0; i < 4; i++) { await wait(150); dxs.push((await measure(page)).dx); }
      rows[key].dx = [Math.min(...dxs), Math.max(...dxs)];
      console.log(key, JSON.stringify(rows[key]));
      if (shot || process.env.SHOTS) await page.screenshot({ path: path.join(OUT, shot || `${key}.png`) });
    } catch (e) { errors.push(`${key}: ${String(e.message || e).slice(0, 300)}`); }
    await page.close();
  };
  const jobs = [];
  if (BEFORE) jobs.push({ key: 'before', shot: 'before-hollow-4.png' }, { key: 'before5', hp: 12629 });
  else {
    for (const fac of ['hollow', 'shinigami']) for (const mode of ['pc', 'phone', 'portrait']) for (const hp of [629, 2629, 12629]) {
      const name = `${fac}-${mode}-${String(hp).length}`;
      const shot = { 'hollow-pc-4': 'after-hollow-4.png', 'shinigami-phone-5': 'shinigami-phone-5.png', 'hollow-portrait-4': 'hollow-portrait-4.png', 'shinigami-pc-3': 'shinigami-pc-3.png' }[name];
      jobs.push({ key: name, fac, mode, hp, shot });
    }
    const FORMS = [null, 't2:base', 't3:water', 't3:fire', 't3:earth', 't3:thunder', 't4:normal:physical', 't4:water:special', 't4:fire:physical', 't4:earth:physical', 't4:thunder:special', 't4:blood:physical', 't4:poison:special', 't4:kyo:mixed', 'h4:complete', 'h4:awakened', 'h4:void'];
    for (const fac of ['hollow', 'shinigami']) for (const form of FORMS) jobs.push({ key: `form-${fac}-${form ?? '1'}`, fac, form, hp: 12629, mode: 'phone' });
    for (const fac of ['hollow', 'shinigami']) {
      jobs.push({ key: `dying-${fac}`, fac, form: 't4:normal:physical', hp: 12629, extra: 's.nest.collapsed = true; s.nest.collapsedAt = now; s.nest.hpFraction = 0.1; s.nest.weakened = true;', shot: fac === 'hollow' ? 'hollow-dying-5.png' : undefined });
      for (const mode of ['pc', 'portrait']) jobs.push({ key: `long-${fac}-${mode}`, fac, mode, form: 't4:normal:physical', hp: 12629, extra: "s.name = '검은달의마지막';", shot: `${fac}-${mode}` === 'shinigami-pc' ? 'shinigami-long-5.png' : undefined });
      jobs.push({ key: `long-en-${fac}`, fac, form: 't4:normal:physical', hp: 12629, extra: "s.name = 'WWWWWWWWWWWW';" });
      for (const edge of ['left', 'right']) jobs.push({ key: `edge-${edge}-${fac}`, fac, form: 't4:normal:physical', hp: 12629, extra: "s.name = '검은달의마지막';", edge });
      jobs.push({ key: `trans-${fac}`, fac, hp: 12629, extra: `tm.testGrantTranscendent(s, tm.testTranscendents()[${fac === 'hollow' ? 0 : 1}].id, now);`, shot: fac === 'hollow' ? 'transcendent-5.png' : undefined });
      jobs.push({ key: `noname-${fac}`, fac, hp: 12629, noname: true });
      jobs.push({ key: `dead-long-${fac}`, fac, hp: 12629, extra: "s.name = '검은달의마지막'; s.nest.dead = true; s.nest.hpFraction = 0;" });
      jobs.push({ key: `dead-${fac}`, fac, hp: 2629, extra: 's.nest.dead = true; s.nest.hpFraction = 0;' });
    }
  }
  const only = process.env.ONLY && new RegExp(process.env.ONLY);
  const queue = only ? jobs.filter((j) => only.test(j.key)) : jobs;
  await Promise.all([0, 1, 2, 3].map(async () => { 
    // 같은 기기 모양은 한 창(브라우저 저장소)을 이어 쓴다 — 그림·모듈을 다시 안 받게
    const ctxs = {};
    for (let j; (j = queue.shift()); ) {
      const m = MODES[j.mode ?? 'pc'];
      await run(j, ctxs[j.mode ?? 'pc'] ??= await browser.newContext({ viewport: m.viewport, isMobile: m.touch, hasTouch: m.touch, deviceScaleFactor: 1 }));
    }
  }));
  if (!BEFORE && (!only || only.test('extra'))) await extra(browser, srv, errors);
  await browser.close(); await srv.stop();
  if (!BEFORE && !only) fs.writeFileSync(path.join(OUT, 'measure.json'), JSON.stringify(Object.fromEntries(Object.entries(rows).sort(([a], [b]) => (a < b ? -1 : 1))), null, 1));
  if (errors.length) console.log('오류', errors.join('\n'));
  process.exit(0);
})();
