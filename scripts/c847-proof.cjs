// C.847 proof: ① 월드맵 장소 그림이 보이는지(사용자 신고 '그림이 전부 사라짐, 이름표·자물쇠만') — 호로·사신 × 새 게임(early)·진행 세이브 × 처음·챕터 맵 갔다 온 뒤.
//   장소마다 보이는 그림 요소(구운 캔버스, 없으면 원본 img)가 있고 크기 > 0 · 숨김 아님 · 불투명 픽셀 > 0 (구운 캔버스가 비면 원본 img 가 보여야 함 — artOutline bakedIsBlank)
// ② 자동 진행 잠김 = 설정 칸을 같은 자리·크기의 네모 판으로 가리고 가운데 자물쇠 + '환생 1회 후 해금' (스테이지 창, 사신 환생 0)
// 캡처(1배 844×390): 01 월드맵 호로 · 02 월드맵 사신 · 03 잠긴 스테이지 창(사신). 실행: node scripts/c847-proof.cjs
const path = require('node:path');
const fs = require('node:fs');
const { chromium } = require('playwright');
const { startServer } = require('./c276-proof.cjs');

const OUT = path.resolve(__dirname, '../docs/captures/c847');
fs.mkdirSync(OUT, { recursive: true });
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

async function boot(page, url, fid, profile, rebirth) {
  const test = profile === 'late';
  const base = `${url}${test ? '?test=1' : ''}`;
  await page.goto(base);
  await page.evaluate(() => localStorage.clear());
  await page.evaluate(async ({ fid, test, rebirth }) => {
    const slots = await import('/src/saveSlots.ts');
    const now = Date.now();
    let s, store;
    if (test) {
      const tm = await import('/src/engine/testMode.ts');
      store = tm.testStorage(localStorage);
      s = tm.newTestSave(fid, now);
      tm.setForm(s, fid === 'hollow' ? 't4:blood:physical' : 't4:fire:physical', now);
      tm.testClearChapters(s, 1);
      s.tiles.unlocked = true;
      s.rebirth.count = rebirth;
    } else {
      const g = await import('/src/game.ts');
      store = localStorage;
      s = g.newSaveData(fid, now);
    }
    s.name = '검수'; s.gender = 'male'; s.help.tutorialSeen = true;
    for (const k of Object.keys(s.help.guides || {})) s.help.guides[k] = 'done';
    slots.writeSlotSave(store, s, 1); slots.touchSlot(store, 1, now);
  }, { fid, test, rebirth });
  await page.goto(base); await wait(1500);
  await page.getByRole('button', { name: '이어하기' }).click({ timeout: 8000 }); await wait(2000);
  for (let i = 0; i < 4; i++) await page.getByRole('button', { name: /^(확인|닫기|건너뛰기)$/ }).first().click({ timeout: 300 }).catch(() => {});
  await page.locator('.bha-prop--outside').first().click(); await wait(2500);
}

/** 장소마다 보이는 그림: 구운 캔버스(원본 img 가 is-baked 로 숨었을 때) 또는 원본 img — 크기·숨김·불투명 픽셀 */
const placeArt = (page) => page.evaluate(() => [...document.querySelectorAll('.bha-worldmap [data-place]')].filter((b) => !b.hidden).map((b) => {
  const img = b.querySelector('.bha-prop__img');
  const cv = b.querySelector('canvas.bha-art-baked');
  const useCanvas = !!(img && img.classList.contains('is-baked') && cv && cv.isConnected);
  const shown = useCanvas ? cv : img;
  if (!shown) return { place: b.dataset.place, ok: false, why: 'no art element' };
  const r = shown.getBoundingClientRect();
  const st = getComputedStyle(shown);
  let opaque = 0;
  try {
    const c = document.createElement('canvas'); c.width = 32; c.height = 32;
    const g = c.getContext('2d'); g.drawImage(shown, 0, 0, 32, 32);
    const d = g.getImageData(0, 0, 32, 32).data;
    for (let i = 3; i < d.length; i += 4) if (d[i] > 0) opaque++;
  } catch (e) { opaque = -1; }
  const hiddenByImg = img && !useCanvas && st.visibility === 'hidden';
  const ok = r.width > 0 && r.height > 0 && st.visibility !== 'hidden' && st.display !== 'none' && opaque > 0 && !hiddenByImg && (!img || img.naturalWidth > 0);
  return { place: b.dataset.place, ok, via: useCanvas ? 'canvas' : 'img', w: Math.round(r.width), h: Math.round(r.height), opaque, locked: b.classList.contains('is-locked') };
}));

(async () => {
  const srv = await startServer();
  const browser = await chromium.launch();
  const proof = { errors: [], worldmap: {}, lock: {} };
  for (const [fid, profile] of [['hollow', 'early'], ['shinigami', 'early'], ['hollow', 'late'], ['shinigami', 'late']]) {
    const key = `${fid}-${profile}`;
    const ctx = await browser.newContext({ viewport: { width: 844, height: 390 }, deviceScaleFactor: 1 });
    const page = await ctx.newPage();
    page.on('pageerror', (e) => proof.errors.push(`${key}: ${e.message}`));
    try {
      await boot(page, srv.url, fid, profile, 0);
      const first = await placeArt(page);
      if (profile === 'early') await page.screenshot({ path: path.join(OUT, fid === 'hollow' ? '01-worldmap-hollow.png' : '02-worldmap-shinigami.png') });
      await page.locator('.bha-worldmap [data-place="adventure"]').click(); await wait(2500);
      const screen = await page.evaluate(() => document.querySelector('[data-screen]')?.dataset.screen);
      let back = null;
      if (screen === 'chapter-map') {
        if (profile === 'late' && fid === 'shinigami') {
          // ② 잠긴 자동 진행 설정 칸 (환생 0)
          await page.locator('[data-chapter-prev]').click().catch(() => {}); await wait(500);
          await page.locator('.bha-chmap__node:not([disabled])').first().click(); await wait(700);
          await page.evaluate(() => document.activeElement && document.activeElement.blur());
          proof.lock = await page.evaluate(() => {
            const r = (e) => { if (!e) return null; const b = e.getBoundingClientRect(); return [Math.round(b.x), Math.round(b.y), Math.round(b.width), Math.round(b.height)]; };
            const panel = document.querySelector('.bha-chmap__dialog [data-auto-run-panel]');
            const cover = panel?.querySelector('[data-auto-run-lock]');
            return { panel: r(panel), cover: r(cover), text: cover?.textContent.trim(), lockIcon: !!cover?.querySelector('svg'), opacity: panel && getComputedStyle(panel).opacity, autoBtn: document.querySelector('.bha-chmap__dialog [data-auto-start]')?.dataset.autoStart, autoBtnText: document.querySelector('.bha-chmap__dialog [data-auto-start]')?.textContent.trim(), buttons: [...document.querySelectorAll('.bha-chmap__dialog [data-depart-row] > .bha-btn')].map(r) };
          });
          await page.screenshot({ path: path.join(OUT, '03-stage-auto-locked-shinigami.png') });
          await page.locator('[data-stage-close]').click(); await wait(400);
        }
        await page.locator('[data-chapter-world]').click(); await wait(2500);
        back = await placeArt(page);
      }
      proof.worldmap[key] = { first, screen, back, allOk: [...first, ...(back ?? [])].every((x) => x.ok) };
    } catch (e) { proof.errors.push(`${key}: ${e.message}`); }
    await ctx.close();
  }
  await browser.close();
  srv.stop();
  fs.writeFileSync(path.join(OUT, 'proof.json'), JSON.stringify(proof, null, 2));
  for (const [k, v] of Object.entries(proof.worldmap)) console.log(k, v.allOk, v.screen, JSON.stringify(v.first.map((x) => [x.place, x.via, x.w, x.opaque, x.locked])));
  console.log('lock', JSON.stringify(proof.lock));
  console.log('errors', proof.errors);
})();
