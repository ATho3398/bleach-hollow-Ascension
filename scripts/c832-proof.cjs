// C.832 proof (GDD 9-4): 펫 위치 재조정 — 전투 땅 펫 발바닥 = 캐릭터 발바닥(±2px) · 요루이치·쿠카푸로 바라보는 쪽 = 움직이는 쪽 ·
// 방 펫 캐릭터와 겹침 15% 이하 · 공중 펫 = 어깨~머리 높이, 화면·UI 와 안 겹침. 펫 9종 × (전투·방) × (호로·사신) 표 + 캡처.
// 실행: node scripts/c832-proof.cjs [저장 폴더]   (844×390 1배) — ONLY=pet-yoruichi 처럼 펫 하나만, SCENE=room|battle
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('playwright');
const { startServer } = require('./c276-proof.cjs');

const OUT = path.resolve(process.argv[2] || path.join(__dirname, '..', 'docs/captures/c832'));
const PC = { viewport: { width: 844, height: 390 }, deviceScaleFactor: 1 };
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const PETS = ['pet-yoruichi', 'pet-kukkapuro', 'pet-butterfly', 'pet-gold', 'pet-soul', 'pet-solita', 'pet-chappy', 'pet-kon', 'pet-wakame'].filter((p) => !process.env.ONLY || process.env.ONLY.split(',').includes(p));
const FACTIONS = [['hollow', 0], ['shinigami', 3]];
/** 캡처할 칸 (10장 이내) */
const SHOTS = new Set(['battle-hollow-pet-yoruichi', 'battle-shinigami-pet-yoruichi', 'battle-shinigami-pet-kukkapuro', 'room-shinigami-pet-yoruichi', 'room-shinigami-pet-kukkapuro', 'room-hollow-pet-yoruichi', 'room-hollow-pet-butterfly', 'battle-shinigami-pet-butterfly']);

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
  await wait(1500);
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
    s.spawnTimer = 1e9; s.enemy.attackTimer = 1e9; s.enemy.actionTimer = 1e9; s.params.timeLimitSeconds = 1e6; s.player.attackTimer = 1e9;
    s.petTimer = 1e9;
  });
  await wait(2500);
}

/** 화면 칸 수치: 캐릭터 그림·펫 그림을 화면 크기 그대로 빈 캔버스에 그려(contain·아래 가운데·좌우 반전 반영) 잰다.
 *  펫 발바닥 y = 펫 보이는 점 맨 아래 · 캐릭터 발바닥 y = 몸 기둥 열(세로로 30% 이상 찬 열) 맨 아래 · 겹침 % = 펫 보이는 점 중 캐릭터 보이는 점과 같은 칸 몫 ·
 *  UI 겹침 = 펫 보이는 상자와 버튼·체력 칸 사각형 교차 넓이 · 화면 밖 = 펫 보이는 상자가 844×390 을 넘는 칸 */
const measure = (page, scene) => page.evaluate((scene) => {
  const host = scene === 'room' ? document.querySelector('.bha-char') : document.querySelector('.bha-unit--me .bha-unit__fig');
  const pet = host?.querySelector('.bha-pet');
  const pimg = pet?.querySelector('img.bha-pet__img');
  const art = host ? [...host.querySelectorAll('canvas.bha-rigcanvas, img')].find((e) => !e.closest('.bha-pet') && e.offsetWidth > 0) : null;
  if (!art || !pimg) return { err: `art=${!!art} pet=${!!pimg}` };
  const W = 844, H = 390;
  const mirrored = (el) => { let m = 1; for (let e = el; e && e !== document.body; e = e.parentElement) { const t = getComputedStyle(e).transform; if (t && t !== 'none' && new DOMMatrixReadOnly(t).a < 0) m = -m; } return m < 0; };
  const layer = (el, sw, sh) => {
    const c = document.createElement('canvas'); c.width = W; c.height = H;
    const x = c.getContext('2d'); const r = el.getBoundingClientRect();
    let dx = r.left, dy = r.top, dw = r.width, dh = r.height;
    if (getComputedStyle(el).objectFit === 'contain') { const k = Math.min(r.width / sw, r.height / sh); dw = sw * k; dh = sh * k; dx = r.left + (r.width - dw) / 2; dy = r.top + r.height - dh; }
    x.imageSmoothingEnabled = false;
    if (mirrored(el)) { x.translate(dx + dw, dy); x.scale(-1, 1); x.drawImage(el, 0, 0, dw, dh); } else x.drawImage(el, dx, dy, dw, dh);
    return x.getImageData(0, 0, W, H).data;
  };
  const aw = art instanceof HTMLCanvasElement ? art.width : art.naturalWidth, ah = art instanceof HTMLCanvasElement ? art.height : art.naturalHeight;
  const A = layer(art, aw, ah);
  const P = layer(pimg, pimg.naturalWidth, pimg.naturalHeight);
  let overlap = 0, petPx = 0, pTop = H, pBot = -1, pL = W, pR = -1, aTop = H; const col = new Array(W).fill(0);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const i = (y * W + x) * 4 + 3; const a = A[i] > 60, p = P[i] > 60;
    if (p) { petPx++; if (y < pTop) pTop = y; pBot = y; if (x < pL) pL = x; if (x > pR) pR = x; }
    if (a && p) overlap++;
    if (a) { col[x]++; if (y < aTop) aTop = y; }
  }
  const tall = Math.max(...col) * 0.3; let feet = -1, c0 = -1, c1 = -1;
  for (let x = 0; x < W; x++) if (col[x] >= tall) { if (c0 < 0) c0 = x; c1 = x; }
  for (let y = H - 1; y >= 0 && feet < 0; y--) for (let x = 0; x < W; x++) if (col[x] >= tall && A[(y * W + x) * 4 + 3] > 60) { feet = y; break; }
  // 몸 기둥 열의 맨 위 = 머리 (치켜든 칼·뿔 끝 제외)
  let head = -1;
  for (let y = 0; y < H && head < 0; y++) for (let x = c0; x <= c1; x++) if (A[(y * W + x) * 4 + 3] > 60) { head = y; break; }
  const pbox = { x: pL, y: pTop, w: pR - pL + 1, h: pBot - pTop + 1 };
  const ui = [...document.querySelectorAll('button, [role="button"], .bha-unit__hp, .bha-hpbar, .bha-v2heads, .bha-unit__heads')].filter((e) => !e.closest('.bha-pet') && e.offsetWidth > 0 && getComputedStyle(e).visibility !== 'hidden' && !e.contains(pet) && !e.contains(art) && !e.classList.contains('bha-v2herolib') && !e.closest('.bha-char'));
  let uiHit = 0, uiWho = '';
  for (const e of ui) { const b = e.getBoundingClientRect(); const o = Math.max(0, Math.min(pR + 1, b.right) - Math.max(pL, b.left)) * Math.max(0, Math.min(pBot + 1, b.bottom) - Math.max(pTop, b.top)); if (o > uiHit) { uiHit = o; uiWho = (e.getAttribute('aria-label') || e.className || e.tagName).toString().slice(0, 40); } }
  const off = pL < 0 || pTop < 0 || pR >= W - 1 || pBot >= H - 1 || petPx === 0;
  // 펫이 보는 쪽 = 그림 원본 방향(place facing) × 반전
  const imgFlip = mirrored(pimg);
  const hr = host.getBoundingClientRect();
  return {
    key: pet.dataset.artKey, src: (pimg.getAttribute('src') || '').split('/').pop(), visible: getComputedStyle(pet).visibility !== 'hidden',
    petFeet: pBot, charFeet: feet, feetDiff: pBot - feet, charHead: head, petMidY: Math.round((pTop + pBot) / 2), petBox: pbox,
    overlapPct: petPx ? Math.round((overlap / petPx) * 1000) / 10 : null, uiHit, uiWho, offscreen: off, imgFlip,
    clip: { x: Math.max(0, Math.floor(Math.min(hr.left, pL) - 40)), y: Math.max(0, Math.floor(Math.min(hr.top, pTop) - 30)), width: 0, height: 0, r: Math.ceil(Math.max(hr.right, pR) + 40), b: Math.ceil(Math.max(hr.bottom, pBot) + 20) },
  };
}, scene);

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const srv = await startServer();
  const browser = await chromium.launch();
  const proof = { shots: [], errors: [], rows: [], pounce: {} };
  const SCENE = process.env.SCENE || 'all';
  try {
    for (const [faction, tier] of FACTIONS) for (const petId of PETS) for (const scene of ['battle', 'room']) {
      if (SCENE !== 'all' && SCENE !== scene) continue;
      const tag = `${scene}-${faction}-${petId}`;
      const page = await browser.newPage(PC);
      page.on('pageerror', (e) => proof.errors.push(`${tag}: ${e.message}`));
      try {
        await seed(page, srv.url, faction, tier, petId);
        if (scene === 'battle') await toBattle(page);
        else await wait(1500);
        // 6번(0.2초 간격) 재서 발 차이 범위·겹침 최대 (그림 애니·대기 동작 흔들림 포함)
        const ms = [];
        for (let k = 0; k < 6; k++) { ms.push(await measure(page, scene)); await wait(200); }
        const m = ms[0];
        if (m.petBox) { const fd = ms.map((q) => q.feetDiff); m.feetDiff = `${Math.min(...fd)}~${Math.max(...fd)}`; m.overlapPct = Math.max(...ms.map((q) => q.overlapPct)); m.uiHit = Math.max(...ms.map((q) => q.uiHit)); m.offscreen = ms.some((q) => q.offscreen); }
        if (m.clip) {
          const c = m.clip; c.x = Math.max(0, c.x); c.y = Math.max(0, c.y); c.width = Math.min(844, c.r) - c.x; c.height = Math.min(390, c.b) - c.y; delete c.r; delete c.b;
          if (SHOTS.has(tag) || process.env.ALLSHOTS) { await page.screenshot({ path: path.join(OUT, `${tag}.png`) }); proof.shots.push(`${tag}.png`); }
          delete m.clip;
        }
        // 전투 몸통박치기 방향: 앞으로 튀는 동안 x 가 늘면 오른쪽 — 그림이 보는 쪽과 같은가 (요루이치·쿠카푸로)
        if (scene === 'battle' && (petId === 'pet-yoruichi' || petId === 'pet-kukkapuro')) {
          await page.evaluate(() => {
            window.__atk = []; const t0 = performance.now();
            const tick = () => { const img = document.querySelector('.bha-pet--battle img'); if (img) window.__atk.push(img.getBoundingClientRect().left); if (performance.now() - t0 < 900) requestAnimationFrame(tick); };
            requestAnimationFrame(tick); window.__bhaCombat.petTimer = 0.05;
          });
          await wait(1100);
          const xs = await page.evaluate(() => window.__atk);
          const x0 = xs[0], xMax = Math.max(...xs), xMin = Math.min(...xs);
          proof.pounce[tag] = { moves: xMax - x0 > x0 - xMin ? 'right' : 'left', dxMax: Math.round(Math.max(xMax - x0, x0 - xMin)) };
        }
        proof.rows.push({ tag, ...m });
      } catch (e) { proof.errors.push(`${tag}: ${String(e).slice(0, 300)}`); }
      await page.close();
    }
  } catch (err) {
    proof.errors.push(String(err).slice(0, 400));
  } finally {
    fs.writeFileSync(path.join(OUT, 'proof.json'), JSON.stringify(proof, null, 2));
    await browser.close();
    await srv.stop?.();
    for (const r of proof.rows) console.log(r.tag.padEnd(34), 'feet', r.petFeet, r.charFeet, 'diff', r.feetDiff, 'head', r.charHead, 'mid', r.petMidY, 'ov%', r.overlapPct, 'ui', r.uiHit, r.uiWho, 'off', r.offscreen, 'flip', r.imgFlip, r.src);
    console.log(JSON.stringify(proof.pounce), proof.errors);
    process.exit(0);
  }
})();
