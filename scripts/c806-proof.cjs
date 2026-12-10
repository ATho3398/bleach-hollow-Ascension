// C.806 proof (GDD 9-4 v6.529): 모험 걷기 화면 펫 자리 — 땅 펫 발바닥 = 캐릭터 발바닥 줄, 캐릭터 뒤쪽(오른쪽)·겹침 0, 공중 펫은 높이 그대로.
// 호로(브루트·길리안·아란칼) · 사신(기본·혈쇄 이치고 큰 칼) × 요루이치·쿠카푸로·지옥나비, 걷는 중, 844×390 1배 (캐릭터 부근만 잘라).
// 수치: 펫 보이는 발바닥 y · 캐릭터 발바닥 y(몸 기둥 맨 아래) · 겹침 = 두 그림의 실제 보이는 점이 같은 화면 칸에 겹친 수(px). 실행: node scripts/c806-proof.cjs [저장 폴더]
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('playwright');
const { startServer } = require('./c276-proof.cjs');

const OUT = path.resolve(process.argv[2] || path.join(__dirname, '..', 'docs/captures/c806'));
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const BODIES_ALL = [
  ['hollow', 'brute', { tier: 0 }], ['hollow', 'gillian', { tier: 1 }], ['hollow', 'arrancar', { tier: 3 }],
  ['shinigami', 'base', { tier: 3 }], ['shinigami', 'bloodchain', { tier: 3, skin: 'trskin:ichigo:bloodchain' }],
];
const PETS_ALL = ['pet-yoruichi', 'pet-kukkapuro', 'pet-butterfly'];
const BODIES = process.env.C803_ONLY ? BODIES_ALL.filter((b) => b[1] === process.env.C803_ONLY) : BODIES_ALL;
const PETS = process.env.C803_PET ? [process.env.C803_PET] : PETS_ALL;

async function seed(page, url, faction, body, petId) {
  await page.goto(`${url}?test=1`);
  await page.evaluate(() => localStorage.clear());
  await page.evaluate(async ([faction, body, petId]) => {
    const g = await import('/src/game.ts');
    const slots = await import('/src/saveSlots.ts');
    const tut = await import('/src/engine/tutorial.ts');
    const tm = await import('/src/engine/testMode.ts');
    const pet = await import('/src/engine/pet.ts');
    const E = await import('/src/engine/expedition/index.ts');
    const store = tm.testStorage(localStorage);
    const now = Date.now();
    const s = g.newSaveData(faction, now);
    s.name = '테스트'; s.gender = 'male'; s.help.tutorialSeen = true;
    for (const id of tut.GUIDE_IDS) s.help.guides[id] = 'done';
    s.evolution.tierIndex = body.tier;
    if (body.skin) s.skin = body.skin;
    s.shared.unlocks.pet = now;
    pet.grantPet(s.shared.pets, petId, now);
    s.shared.pets.active = petId;
    const exp = E.createExpedition({ factionId: faction, seed: 11, runId: 1, hunger: 80, condition: 90, deck: [], build: s.build, evolution: s.evolution, pet: { id: petId, level: 1 } });
    s.activeExpedition = E.serializeExpedition(exp, 1);
    s.lastScreen = 'expedition';
    slots.writeSlotSave(store, s, 1);
    slots.touchSlot(store, 1, now);
  }, [faction, body, petId]);
  await page.goto(`${url}?test=1`);
  await wait(1500);
  const cont = page.getByRole('button', { name: '이어하기' });
  if (await cont.count()) await cont.click({ timeout: 5000 });
  await wait(2200);
  for (let i = 0; i < 4 && (await page.locator('[data-dev-layer], .bha-tut').count()); i++) { await page.keyboard.press('Escape'); await wait(250); }
}

/** 화면 칸 수치 (브라우저가 정한 화면 사각형 기준 — 펫 자리 셈과 따로): 캐릭터 그림(캔버스·img, contain·아래 가운데)과 펫 그림(반전 반영)을
 *  각각 화면 크기 그대로 빈 캔버스에 그려, 보이는 점이 같은 칸에 겹친 수 · 펫 보이는 발바닥 y · 캐릭터 몸 기둥 발바닥 y 를 잰다 */
const measure = (page) => page.evaluate(() => {
  const walker = document.querySelector('.bha-walker');
  const art = walker?.querySelector(':scope > .bha-walker__body > canvas.bha-rigcanvas, :scope > .bha-walker__body > img.bha-walker__img');
  const pimg = walker?.querySelector('.bha-pet img');
  if (!art || !pimg) return null;
  const W = 844, H = 390;
  const layer = (el, sw, sh, contain, flip) => {
    const c = document.createElement('canvas'); c.width = W; c.height = H;
    const x = c.getContext('2d'); const r = el.getBoundingClientRect();
    let dx = r.left, dy = r.top, dw = r.width, dh = r.height;
    if (contain) { const k = Math.min(r.width / sw, r.height / sh); dw = sw * k; dh = sh * k; dx = r.left + (r.width - dw) / 2; dy = r.top + r.height - dh; }
    x.imageSmoothingEnabled = false;
    if (flip) { x.translate(dx + dw, dy); x.scale(-1, 1); x.drawImage(el, 0, 0, dw, dh); } else x.drawImage(el, dx, dy, dw, dh);
    return x.getImageData(0, 0, W, H).data;
  };
  const aw = art instanceof HTMLCanvasElement ? art.width : art.naturalWidth, ah = art instanceof HTMLCanvasElement ? art.height : art.naturalHeight;
  const A = layer(art, aw, ah, true, false);
  const P = layer(pimg, pimg.naturalWidth, pimg.naturalHeight, false, getComputedStyle(pimg).transform !== 'none' && new DOMMatrixReadOnly(getComputedStyle(pimg).transform).a < 0);
  let overlap = 0, petFeet = -1; const col = new Array(W).fill(0);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const i = (y * W + x) * 4 + 3; const a = A[i] > 60, p = P[i] > 60; if (a && p) overlap++; if (p) petFeet = y; if (a) col[x]++; }
  const tall = Math.max(...col) * 0.3; let bodyFeet = -1;
  for (let y = H - 1; y >= 0 && bodyFeet < 0; y--) for (let x = 0; x < W; x++) if (col[x] >= tall && A[(y * W + x) * 4 + 3] > 60) { bodyFeet = y; break; }
  const air = !!document.querySelector('.bha-walker .bha-pet[data-art-key]') && ['pet.hell-butterfly', 'pet.bone-crow', 'pet.shadow-bat', 'pet.lost-soul', 'pet.solita-vista'].includes(document.querySelector('.bha-walker .bha-pet').dataset.artKey);
  const wr = walker.getBoundingClientRect();
  return { overlap, petFeetY: petFeet, bodyFeetY: bodyFeet, feetDiff: air ? null : petFeet - bodyFeet, air, clip: { x: Math.max(0, Math.floor(wr.left - 120)), y: Math.max(0, Math.floor(wr.top - 60)), width: Math.min(W - Math.max(0, Math.floor(wr.left - 120)), Math.ceil(wr.width + 240)), height: Math.min(H - Math.max(0, Math.floor(wr.top - 60)), Math.ceil(wr.height + 100)) } };
});

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const srv = await startServer();
  const browser = await chromium.launch();
  const proof = { shots: [], errors: [], checks: [] };
  try {
    for (const [faction, bodyName, body] of BODIES) for (const petId of PETS) {
      const page = await browser.newPage({ viewport: { width: 844, height: 390 }, deviceScaleFactor: 1 });
      page.on('pageerror', (e) => proof.errors.push(`${faction}-${bodyName} ${petId}: ${e.message}`));
      await seed(page, srv.url, faction, body, petId);
      await wait(1500);
      const tag = `${faction}-${bodyName}-${petId.replace('pet-', '')}`;
      // 걷는 중 몸동작이 한 장면에 멈춰 있게 잠깐 멈춤 없이 바로 잰다 (펫 자리는 정지 모습 기준)
      // 걷는 몸동작 여러 장면(0.15초 간격 8번)에서 재서 겹침은 가장 큰 값, 발바닥 차이는 장면마다 값 범위
      let r = null; const ov = [], fd = [];
      for (let k = 0; k < 8; k++) { const q = await measure(page); if (q) { r = r ?? q; ov.push(q.overlap); if (q.feetDiff !== null) fd.push(q.feetDiff); } await wait(150); }
      if (r) { r.overlap = Math.max(...ov); r.feetDiff = fd.length ? [Math.min(...fd), Math.max(...fd)] : null; }
      if (r) { await page.screenshot({ path: path.join(OUT, `${tag}.png`), clip: r.clip }); proof.shots.push(`${tag}.png`); delete r.clip; }
      proof.checks.push({ tag, ...r });
      await page.close();
    }
  } catch (err) {
    proof.errors.push(String(err && err.stack || err));
  } finally {
    fs.writeFileSync(path.join(OUT, 'proof.json'), JSON.stringify(proof, null, 2));
    await browser.close();
    await srv.close?.();
    console.log(JSON.stringify(proof, null, 1));
    process.exit(0);
  }
})();
