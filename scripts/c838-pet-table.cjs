// 펫 자리 표 (GDD 9-4): 방(·전투) 화면에서 모든 펫(땅·공중) × 호로·사신 큰 몸·작은 몸 — 캐릭터 부근을 잘라 한 장 표로.
// 실행: node scripts/c838-pet-table.cjs [저장 폴더] [room|battle]   (844×390 1배, 잘라 붙인 표 = table-<화면>.png, 좌표 = table-<화면>.json)
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('playwright');
const { startServer } = require('./c276-proof.cjs');

const OUT = path.resolve(process.argv[2] || path.join(__dirname, '..', 'docs/captures/c838'));
const SCREEN = process.argv[3] || 'room';
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const PETS = ['pet-yoruichi', 'pet-kukkapuro', 'pet-chappy', 'pet-kon', 'pet-wakame', 'pet-butterfly', 'pet-gold', 'pet-soul', 'pet-solita']; // pet-seek(그림자 박쥐)는 숨은 펫(hidden, 얻을 수 없음)이라 뺌
const BODIES = (process.env.BODIES || 'hollow:0,hollow:1,shinigami:3').split(',').map((b) => b.split(':')).map(([f, t]) => [f, Number(t)]);
const PET_ONLY = process.env.PETS ? process.env.PETS.split(',') : PETS;

async function seed(page, url, faction, tier, petId) {
  await page.goto(`${url}?test=1`);
  await page.evaluate(() => localStorage.clear());
  await page.evaluate(async ([faction, tier, petId]) => {
    const g = await import('/src/game.ts');
    const slots = await import('/src/saveSlots.ts');
    const tut = await import('/src/engine/tutorial.ts');
    const tm = await import('/src/engine/testMode.ts');
    const pet = await import('/src/engine/pet.ts');
    const store = tm.testStorage(localStorage);
    const now = Date.now();
    const s = g.newSaveData(faction, now);
    s.name = '테스트'; s.gender = 'male'; s.help.tutorialSeen = true;
    for (const id of tut.GUIDE_IDS) s.help.guides[id] = 'done';
    s.evolution.tierIndex = tier;
    s.shared.unlocks.pet = now; s.shared.unlocks.gear = now; s.shared.unlocks.battleItem = now;
    pet.grantPet(s.shared.pets, petId, now);
    s.shared.pets.active = petId;
    s.hogyoku.tabOpen = true;
    s.nest.hunger = 80; s.nest.condition = 90;
    slots.writeSlotSave(store, s, 1);
    slots.touchSlot(store, 1, now);
  }, [faction, tier, petId]);
  await page.goto(`${url}?test=1`);
  await wait(1200);
  const cont = page.getByRole('button', { name: '이어하기' });
  if (await cont.count()) await cont.click({ timeout: 5000 });
  await wait(2200);
  for (let i = 0; i < 4 && (await page.locator('[data-dev-layer], .bha-tut').count()); i++) { await page.keyboard.press('Escape'); await wait(250); }
}

async function seedWalk(page, url, faction, tier, petId) {
  await page.goto(`${url}?test=1`);
  await page.evaluate(() => localStorage.clear());
  await page.evaluate(async ([faction, tier, petId]) => {
    const g = await import('/src/game.ts'); const slots = await import('/src/saveSlots.ts'); const tut = await import('/src/engine/tutorial.ts');
    const tm = await import('/src/engine/testMode.ts'); const pet = await import('/src/engine/pet.ts'); const E = await import('/src/engine/expedition/index.ts');
    const store = tm.testStorage(localStorage); const now = Date.now(); const s = g.newSaveData(faction, now);
    s.name = '테스트'; s.gender = 'male'; s.help.tutorialSeen = true; for (const id of tut.GUIDE_IDS) s.help.guides[id] = 'done';
    s.evolution.tierIndex = tier; s.shared.unlocks.pet = now; pet.grantPet(s.shared.pets, petId, now); s.shared.pets.active = petId;
    const exp = E.createExpedition({ factionId: faction, seed: 11, runId: 1, hunger: 80, condition: 90, deck: [], build: s.build, evolution: s.evolution, pet: { id: petId, level: 1 } });
    s.activeExpedition = E.serializeExpedition(exp, 1); s.lastScreen = 'expedition';
    slots.writeSlotSave(store, s, 1); slots.touchSlot(store, 1, now);
  }, [faction, tier, petId]);
  await page.goto(`${url}?test=1`);
  await wait(1200);
  const cont = page.getByRole('button', { name: '이어하기' });
  if (await cont.count()) await cont.click({ timeout: 5000 });
  await wait(2500);
  for (let i = 0; i < 4 && (await page.locator('[data-dev-layer], .bha-tut').count()); i++) { await page.keyboard.press('Escape'); await wait(250); }
}

async function toBattle(page) {
  await page.getByRole('button', { name: /더보기/ }).first().click({ timeout: 3000 });
  await wait(400);
  await page.getByRole('button', { name: '테스트', exact: true }).first().click({ timeout: 3000 });
  await wait(700);
  await page.locator('.bha-test-page .bha-viewtitle, .bha-test-page [aria-haspopup]').first().click({ timeout: 2000 }).catch(() => {});
  await wait(300);
  await page.getByRole('option', { name: '바로 전투' }).or(page.getByRole('menuitemradio', { name: '바로 전투' })).or(page.getByRole('button', { name: '바로 전투' })).first().click({ timeout: 3000 });
  await wait(600);
  await page.getByRole('button', { name: '전투 들어가기' }).first().click({ timeout: 3000 });
  await wait(800);
  const ok = page.getByRole('button', { name: '확인', exact: true }).filter({ visible: true });
  if (await ok.count()) await ok.last().click({ timeout: 3000 });
  await page.waitForFunction(() => !!window.__bhaCombat && window.__bhaCombat.tick > 5, null, { timeout: 15000 });
  await page.evaluate(() => {
    const s = window.__bhaCombat;
    s.enemy.maxHp *= 50; s.enemy.hp = s.enemy.maxHp; s.player.maxHp *= 3; s.player.hp = s.player.maxHp;
    s.spawnTimer = 1e9; s.enemy.attackTimer = 1e9; s.enemy.actionTimer = 1e9; s.params.timeLimitSeconds = 1e6; s.player.attackTimer = 1e9; s.petTimer = 1e9;
  });
  await wait(1500);
}

/** 캐릭터 그림·펫 그림 화면 수치: 캐릭터 보이는 상자·발바닥(몸 기둥)·펫 보이는 상자(그 순간 프레임) */
const measure = (page, hostSel) => page.evaluate((hostSel) => {
  const host = document.querySelector(hostSel);
  const art = [...host.querySelectorAll('canvas.bha-rigcanvas, img')].find((e) => !e.closest('.bha-pet'));
  const pimg = host.querySelector('.bha-pet img');
  if (!art || !pimg) return null;
  const vis = (el, sw, sh, contain) => {
    const W = 844, H = 390; const c = document.createElement('canvas'); c.width = W; c.height = H;
    const x = c.getContext('2d'); const r = el.getBoundingClientRect();
    let dx = r.left, dy = r.top, dw = r.width, dh = r.height;
    const cs = getComputedStyle(el); const pos = (cs.objectPosition || '50% 50%').split(' ').map((v) => (v.endsWith('%') ? parseFloat(v) / 100 : 0.5));
    if (contain && cs.objectFit === 'contain') { const k = Math.min(r.width / sw, r.height / sh); dw = sw * k; dh = sh * k; dx = r.left + (r.width - dw) * pos[0]; dy = r.top + (r.height - dh) * pos[1]; }
    const tf = getComputedStyle(el).transform; const flip = tf !== 'none' && new DOMMatrixReadOnly(tf).a < 0;
    if (flip) { x.translate(dx + dw, dy); x.scale(-1, 1); x.drawImage(el, 0, 0, dw, dh); } else x.drawImage(el, dx, dy, dw, dh);
    const d = x.getImageData(0, 0, W, H).data; let x0 = W, y0 = H, x1 = -1, y1 = -1;
    for (let y = 0; y < H; y++) for (let i = 0; i < W; i++) if (d[(y * W + i) * 4 + 3] > 60) { if (i < x0) x0 = i; if (i > x1) x1 = i; if (y < y0) y0 = y; if (y > y1) y1 = y; }
    return { x0, y0, x1, y1, d };
  };
  const aw = art.width || art.naturalWidth, ah = art.height || art.naturalHeight;
  const A = vis(art, aw, ah, true);
  const P = vis(pimg, pimg.naturalWidth, pimg.naturalHeight, false);
  // 캐릭터 발바닥 줄 = 몸 기둥 열(세로로 보이는 칸이 가장 긴 열의 30% 이상) 맨 아래 (C.806 와 같은 판정) · 펫이 캐릭터에 가려진 몫
  const W = 844, H = 390; const col = new Array(W).fill(0);
  for (let y = 0; y < H; y++) for (let i = 0; i < W; i++) if (A.d[(y * W + i) * 4 + 3] > 60) col[i]++;
  const tall = Math.max(...col) * 0.3; let feet = -1;
  for (let y = H - 1; y >= 0 && feet < 0; y--) for (let i = 0; i < W; i++) if (col[i] >= tall && A.d[(y * W + i) * 4 + 3] > 60) { feet = y; break; }
  let pn = 0, cov = 0;
  for (let k = 3; k < A.d.length; k += 4) if (P.d[k] > 60) { pn++; if (A.d[k] > 60) cov++; }
  const hogEl = document.querySelector('[data-prop="hogyoku"]');
  // 붕옥 겹침 = 펫 보이는 점 중 붕옥 그림·이름표 사각형 안에 든 수(px)
  const hogParts = hogEl ? [...hogEl.querySelectorAll('img, canvas, svg, span, b, small')].map((e) => e.getBoundingClientRect()).filter((q) => q.width > 0 && q.height > 0) : [];
  let hog = hogEl ? 0 : null;
  if (hogEl) for (let k = 0; k < W * H; k++) if (P.d[k * 4 + 3] > 60) { const x = k % W, y = (k / W) | 0; if (hogParts.some((q) => x >= q.left && x < q.right && y >= q.top && y < q.bottom)) hog++; }
  const hpEl = document.querySelector('.bha-unit--me .bha-unit__hp'); const hp = hpEl?.getBoundingClientRect();
  const hpOverlap = hp ? Math.max(0, Math.min(P.x1 + 1, hp.right) - Math.max(P.x0, hp.left)) * Math.max(0, Math.min(P.y1 + 1, hp.bottom) - Math.max(P.y0, hp.top)) : null;
  const foeEl = document.querySelector('.bha-unit:not(.bha-unit--me) .bha-unit__fig'); const fr = foeEl?.getBoundingClientRect();
  const foeOverlap = fr ? Math.max(0, Math.min(P.x1 + 1, fr.right) - Math.max(P.x0, fr.left)) * Math.max(0, Math.min(P.y1 + 1, fr.bottom) - Math.max(P.y0, fr.top)) : null;
  const tf = getComputedStyle(pimg).transform; const petFlip = tf !== 'none' && new DOMMatrixReadOnly(tf).a < 0;
  delete A.d; delete P.d;
  const hidden = getComputedStyle(pimg.closest('.bha-pet')).visibility === 'hidden';
  const z = getComputedStyle(pimg.closest('.bha-pet')).zIndex;
  return { char: A, pet: P, charFeet: feet, feetDiff: P.y1 - feet, covered: pn ? +(cov / pn).toFixed(3) : null, hogyoku: hog, hpOverlap, foeOverlap, petFlip, src: pimg.getAttribute('src').split('/').pop(), hidden, z, key: pimg.closest('.bha-pet').dataset.artKey, anchor: pimg.closest('.bha-pet').dataset.petAnchor ?? null, formPlace: pimg.closest('.bha-pet').dataset.formPlace ?? null };
}, hostSel);

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const srv = await startServer();
  const browser = await chromium.launch();
  const rows = []; const errors = [];
  try {
    for (const [faction, tier] of BODIES) for (const petId of PET_ONLY) {
      const page = await browser.newPage({ viewport: { width: 844, height: 390 }, deviceScaleFactor: 1 });
      page.on('pageerror', (e) => errors.push(e.message));
      try {
        if (SCREEN === 'walk') await seedWalk(page, srv.url, faction, tier, petId);
        else await seed(page, srv.url, faction, tier, petId);
        if (SCREEN === 'battle') await toBattle(page);
        const hostSel = SCREEN === 'battle' ? '.bha-unit--me .bha-unit__fig' : SCREEN === 'walk' ? '.bha-walker' : '.bha-char';
        await wait(600);
        // 여러 장면 표본 (대기·날갯짓·걷기 동작): 발바닥 차이 범위
        const samples = [];
        for (let i = 0; i < 6; i++) { const q = await measure(page, hostSel); if (q) samples.push(q); await wait(170); }
        const m = samples[0] ?? null;
        if (m) { const ds = samples.map((q) => q.feetDiff); m.feetDiffMin = Math.min(...ds); m.feetDiffMax = Math.max(...ds); m.coveredMax = Math.max(...samples.map((q) => q.covered ?? 0)); }
        const cx = m ? Math.round((m.char.x0 + m.char.x1) / 2) : 422;
        const by = m ? m.char.y1 : 260;
        const clip = { x: Math.max(0, Math.min(844 - 300, cx - 140)), y: Math.max(0, Math.min(390 - 220, by - 190)), width: 300, height: 220 };
        const file = `${SCREEN}-${faction}${tier}-${petId}.png`;
        await page.screenshot({ path: path.join(OUT, '_' + file), clip });
        const row = { faction, tier, petId, file: '_' + file, ...m };
        if (SCREEN === 'battle' && m) {
          await page.evaluate(() => {
            window.__atk = []; const t0 = performance.now();
            const tick = () => { const img = document.querySelector('.bha-pet--battle img'); if (img) { const b = img.getBoundingClientRect(); window.__atk.push({ x: b.left, bottom: b.bottom, on: img.closest('.bha-pet').classList.contains('is-pounce') }); } if (performance.now() - t0 < 1500) requestAnimationFrame(tick); };
            requestAnimationFrame(tick); window.__bhaCombat.petTimer = 0.05;
          });
          await page.waitForSelector('.bha-pet--battle.is-pounce', { timeout: 5000 }).catch(() => {});
          await wait(200);
          await page.screenshot({ path: path.join(OUT, '_atk-' + file), clip });
          await wait(1400);
          const atk = await page.evaluate(() => (window.__atk || []).filter((a) => a.on));
          if (atk.length) row.attack = { frames: atk.length, xMin: +Math.min(...atk.map((a) => a.x)).toFixed(1), xMax: +Math.max(...atk.map((a) => a.x)).toFixed(1), bottomMin: +Math.min(...atk.map((a) => a.bottom)).toFixed(1), bottomMax: +Math.max(...atk.map((a) => a.bottom)).toFixed(1) };
          row.atkFile = '_atk-' + file;
        }
        rows.push(row);
      } catch (e) { errors.push(`${faction}${tier} ${petId}: ${String(e).slice(0, 200)}`); }
      await page.close();
    }
  } finally {
    fs.writeFileSync(path.join(OUT, `table-${SCREEN}.json`), JSON.stringify({ errors, rows }, null, 1));
    await browser.close();
    await srv.close?.();
    console.log(JSON.stringify({ errors, n: rows.length }));
    process.exit(0);
  }
})();
