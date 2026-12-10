// C.819 proof (GDD 9-4): 펫 — 전투 서 있는 자세(걷기 그림 한 장) · 공격 땅과 평행 · 방 첫 프레임부터 제자리 · 방 펫 자리(붕옥·가방 버튼 겹침 0) · 펫 = 캐릭터 뒤.
// 실행: node scripts/c816-proof.cjs [저장 폴더]   (844×390 1배)
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('playwright');
const { startServer } = require('./c276-proof.cjs');

const OUT = path.resolve(process.argv[2] || path.join(__dirname, '..', 'docs/captures/c819'));
const PC = { viewport: { width: 844, height: 390 }, deviceScaleFactor: 1 };
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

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

/** 방 펫·버튼 사각형 · 캐릭터와 z 순서 */
const roomInfo = (page) => page.evaluate(() => {
  const r = (e) => { if (!e) return null; const b = e.getBoundingClientRect(); return { x: Math.round(b.left), y: Math.round(b.top), w: Math.round(b.width), h: Math.round(b.height) }; };
  const pet = document.querySelector('.bha-char .bha-pet');
  const img = pet?.querySelector('img');
  const hog = document.querySelector('[data-prop="hogyoku"], .bha-prop--hogyoku');
  const bag = [...document.querySelectorAll('button')].find((b) => (b.getAttribute('aria-label') || b.textContent || '').trim().startsWith('가방'));
  const ov = (a, b) => (a && b ? Math.max(0, Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x)) * Math.max(0, Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y)) : null);
  const pr = r(img), hr = r(hog), br = r(bag);
  const body = [...document.querySelectorAll('.bha-char canvas.bha-rigcanvas, .bha-char img')].find((e) => !e.closest('.bha-pet'));
  const zPet = pet ? getComputedStyle(pet).zIndex : null;
  // 캐릭터와 겹친 화면 점에서 위에 그려진 것이 무엇인가 (elementFromPoint 는 pointer-events 영향 → 그리기 순서만 비교)
  return { roomFit: pet?.dataset.roomFit, pet: pr, hogyoku: hr, bag: br, overlapHogyoku: ov(pr, hr), overlapBag: ov(pr, br), translate: pet?.style.translate, zPet, body: r(body) };
});

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const srv = await startServer();
  const browser = await chromium.launch();
  const proof = { shots: [], errors: [], room: {}, entry: {}, battle: {} };
  const shot = async (page, name, clip) => { await page.screenshot({ path: path.join(OUT, `${name}.png`), ...(clip ? { clip } : {}) }); proof.shots.push(`${name}.png`); };
  const fresh = async () => { const p = await browser.newPage(PC); p.on('pageerror', (e) => proof.errors.push(e.message)); return p; };
  const MODE = process.env.MODE || 'all';
  try {
    if (MODE === 'all' || MODE === 'room') for (const [faction, tier, petId, name] of [['hollow', 0, 'pet-yoruichi', 'hollow-cat'], ['hollow', 0, 'pet-kukkapuro', 'hollow-dog'], ['shinigami', 3, 'pet-yoruichi', 'shini-cat'], ['shinigami', 3, 'pet-kukkapuro', 'shini-dog'], ['hollow', 1, 'pet-yoruichi', 'gillian-cat'], ['hollow', 3, 'pet-kukkapuro', 'arrancar-dog'], ['shinigami', 0, 'pet-yoruichi', 'shini0-cat']].filter((r) => !process.env.ONLY || r[3].includes(process.env.ONLY))) {
      const page = await fresh();
      // 방 진입 직후 좌표 기록: 이어하기 누른 순간부터 매 프레임 펫 img 사각형
      await seed(page, srv.url, faction, tier, petId);
      proof.room[name] = await roomInfo(page);
      await shot(page, `room-${name}`);
      // 다른 화면 → 방 돌아오기: 가방 열고 닫기 
      await page.evaluate(() => {
        window.__petLog = [];
        const t0 = performance.now();
        let seen = null;
        const tick = () => {
          const img = document.querySelector('.bha-char .bha-pet img');
          if (img && img.isConnected) {
            if (seen !== img) { seen = img; window.__petLog.push({ new: true, t: Math.round(performance.now() - t0) }); }
            const b = img.getBoundingClientRect();
            const vis = getComputedStyle(img.closest('.bha-pet')).visibility !== 'hidden' && getComputedStyle(img.closest('.bha-pet')).opacity !== '0' && b.width > 0;
            const last = window.__petLog[window.__petLog.length - 1];
            const rec = { t: Math.round(performance.now() - t0), x: Math.round(b.left), y: Math.round(b.top), vis };
            if (!last || last.x !== rec.x || last.y !== rec.y || last.vis !== rec.vis) window.__petLog.push(rec);
          }
          if (performance.now() - t0 < 6000) requestAnimationFrame(tick);
        };
        requestAnimationFrame(tick);
      });
      await page.getByRole('button', { name: '가방' }).first().click({ timeout: 4000 }).catch((e) => proof.errors.push('bag: ' + e));
      await wait(700);
      await page.keyboard.press('Escape');
      await wait(5500);
      proof.entry[name] = await page.evaluate(() => window.__petLog);
      await page.close();
    }
    if (MODE === 'all' || MODE === 'battle') for (const [faction, tier, petId, name] of [['hollow', 0, 'pet-yoruichi', 'cat'], ['shinigami', 3, 'pet-kukkapuro', 'dog']]) {
      const page = await fresh();
      await seed(page, srv.url, faction, tier, petId);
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
      await wait(1500);
      const petBox = () => page.evaluate(() => {
        const p = document.querySelector('.bha-pet--battle'); const img = p?.querySelector('img');
        const b = img.getBoundingClientRect(); const fig = p.parentElement.getBoundingClientRect();
        // 보이는 발바닥 y (그림 맨 아래 불투명 줄, 화면 px)
        const c = document.createElement('canvas'); c.width = img.naturalWidth; c.height = img.naturalHeight;
        const x = c.getContext('2d'); x.drawImage(img, 0, 0); const d = x.getImageData(0, 0, c.width, c.height).data;
        let low = -1; for (let y = 0; y < c.height; y++) for (let i = 0; i < c.width; i++) if (d[(y * c.width + i) * 4 + 3] > 60) low = y;
        return { feetY: +(b.top + (low + 1) * b.height / c.height).toFixed(1), x: +b.left.toFixed(1), bottom: +b.bottom.toFixed(1), src: img.getAttribute('src').split('/').pop(), z: getComputedStyle(p).zIndex, cls: p.className, clip: { x: Math.max(0, Math.floor(fig.left - 60)), y: Math.max(0, Math.floor(fig.top - 20)), width: Math.ceil(fig.width + 140), height: Math.ceil(fig.height + 40) } };
      });
      const idle = await petBox();
      proof.battle[name] = { idle };
      await shot(page, `battle-${name}-stand`, idle.clip);
      // 공격: 타이머만 앞당김 → 공격 동안 매 프레임 기록
      await page.evaluate(() => {
        window.__atk = [];
        const t0 = performance.now();
        const tick = () => {
          const img = document.querySelector('.bha-pet--battle img'); const b = img.getBoundingClientRect();
          window.__atk && window.__atk.push({ t: Math.round(performance.now() - t0), x: +b.left.toFixed(1), bottom: +b.bottom.toFixed(1), pounce: img.closest('.bha-pet').classList.contains('is-pounce') });
          if (performance.now() - t0 < 2500) requestAnimationFrame(tick);
        };
        requestAnimationFrame(tick);
        window.__bhaCombat.petTimer = 0.05;
      });
      await page.waitForSelector('.bha-pet--battle.is-pounce', { timeout: 5000 }).catch((e) => proof.errors.push('pounce: ' + e));
      await wait(150);
      await shot(page, `battle-${name}-attack-mid`, idle.clip);
      await wait(2400);
      const atk = await page.evaluate(() => (window.__atk || []).filter((a) => a.pounce));
      const xs = atk.map((a) => a.x), bs = atk.map((a) => a.bottom);
      proof.battle[name].attack = { frames: atk.length, xMin: Math.min(...xs), xMax: Math.max(...xs), bottomMin: Math.min(...bs), bottomMax: Math.max(...bs), idleBottom: idle.bottom };
      await page.close();
    }
  } catch (err) {
    proof.errors.push(String(err).slice(0, 400));
  } finally {
    fs.writeFileSync(path.join(OUT, 'proof.json'), JSON.stringify(proof, null, 2));
    await browser.close();
    await srv.close?.();
    console.log(JSON.stringify(proof, null, 1));
    process.exit(0);
  }
})();
