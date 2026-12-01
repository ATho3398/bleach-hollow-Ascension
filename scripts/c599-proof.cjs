// C.599 proof (GDD 17절 '아이폰 두 가지' v6.301 → v6.307): 세로로 쥔 아이폰(돌려 그림)에서
// 01 상태 바(위 47px)·홈 바(아래 34px) 자리를 비우고 기기 칸을 그 안에 — 안전 영역은 Playwright 가 env() 를 못 흉내 내 측정 상자(.bha-dev__probe) 패딩을 주입해 흉내,
//    캡처에는 그 띠를 점선으로 표시(게임 화면 아님) · 02 숫자 패드(노력치 아이템 '숫자 입력' 칸, 상한 확인) · 03 두벌식 한글 키보드(슬롯 삭제 확인 창 입력 칸, ㄷㅏㄹㄱ → 닭).
// 가로 폰에서는 칸을 눌러도 자체 키보드가 안 뜨는지도 잰다. facts.json. 실행: node scripts/c599-proof.cjs [저장 폴더]. 실기기(사파리·홈 화면 추가) 확인은 사용자 몫.
const path = require('node:path');
const fs = require('node:fs');
const { chromium, devices } = require('playwright');
const { startServer } = require('./c276-proof.cjs');
const OUT = path.resolve(process.argv[2] || path.join(__dirname, '..', 'docs/captures/c599'));
fs.mkdirSync(OUT, { recursive: true });
const SAFE = { top: 47, bottom: 34 };
const preset = (n) => { const d = { ...devices[n], deviceScaleFactor: 1 }; delete d.defaultBrowserType; return d; };

async function boot(page, url) {
  await page.goto(url + '?test=1');
  await page.evaluate(() => localStorage.clear());
  await page.evaluate(async () => {
    const g = await import('/src/game.ts'); const tut = await import('/src/engine/tutorial.ts'); const tm = await import('/src/engine/testMode.ts'); const slots = await import('/src/saveSlots.ts');
    const store = tm.testStorage(localStorage); const now = Date.now(); const s = g.newSaveData('hollow', now);
    s.name = '시험'; s.gender = 'male'; s.help.tutorialSeen = true; for (const id of tut.GUIDE_IDS) s.help.guides[id] = 'done'; tm.fillAllUnlocked(s);
    slots.writeSlotSave(store, s, 1); slots.touchSlot(store, 1, now); localStorage.setItem('bha-fullscreen-start', '0');
  });
  await page.goto(url + '?test=1');
  await page.waitForTimeout(1500);
  const c = page.getByRole('button', { name: '이어하기' });
  if (await c.count()) await c.evaluate((e) => e.click());
  await page.waitForTimeout(3000);
  await page.waitForFunction(() => !document.querySelector('.bha-toast'), null, { timeout: 12000 }).catch(() => {});
  const ok = page.getByRole('button', { name: '알겠어요' }); // 아이폰 UA 의 홈 화면 설치 안내
  if (await ok.count()) { await ok.first().evaluate((e) => e.click()); await page.waitForTimeout(500); }
}
const rects = (page) => page.evaluate(() => {
  const r = (e) => { const q = e.getBoundingClientRect(); return { top: Math.round(q.top), bottom: Math.round(q.bottom), left: Math.round(q.left), right: Math.round(q.right) }; };
  return { lcd: r(document.querySelector('.bha-lcd')), buttons: [...document.querySelectorAll('.bha-dev__btn')].map(r), vh: innerHeight };
});

(async () => {
  const srv = await startServer();
  const b = await chromium.launch();
  const facts = {};
  // ── 세로 아이폰 + 안전 영역 흉내 ──
  const page = await (await b.newContext(preset('iPhone 13'))).newPage();
  page.on('pageerror', (e) => console.log('ERR', e.message));
  await boot(page, srv.url);
  facts.before = await rects(page);
  await page.addStyleTag({ content: `.bha-dev__probe { padding: ${SAFE.top}px 0 ${SAFE.bottom}px 0 !important; }` });
  await page.evaluate(() => window.dispatchEvent(new Event('resize')));
  await page.waitForTimeout(500);
  facts.safe = SAFE;
  facts.after = await rects(page);
  const all = [facts.after.lcd, ...facts.after.buttons];
  facts.clearOfBars = all.every((r) => r.top >= SAFE.top && r.bottom <= facts.after.vh - SAFE.bottom);
  await page.evaluate((s) => {
    for (const [top, h] of [[0, s.top], [innerHeight - s.bottom, s.bottom]]) {
      const d = document.createElement('div');
      d.className = 'proof-band';
      d.style.cssText = `position:fixed;left:0;right:0;top:${top}px;height:${h}px;outline:2px dashed #ff8c96;outline-offset:-2px;z-index:2147483647;pointer-events:none`;
      document.body.append(d);
    }
  }, SAFE);
  await page.screenshot({ path: path.join(OUT, '01-rotated-iphone-safe-area.png') });
  await page.evaluate(() => document.querySelectorAll('.proof-band').forEach((e) => e.remove()));
  // ── 숫자 패드 ──
  await page.evaluate(async () => {
    const { evItemDialog } = await import('/src/ui/evItemDialog.ts'); const { getFaction } = await import('/src/data/factions/index.ts');
    const ev = await import('/src/engine/evItems.ts'); const g = await import('/src/game.ts');
    const s = g.newSaveData('hollow', Date.now()); const id = ev.EV_BOOK_IDS[0]; s.shared.items[id] = 12;
    evItemDialog(getFaction('hollow'), s, id, () => {});
  });
  await page.waitForTimeout(500);
  await page.locator('.bha-evitem .bha-seg__item', { hasText: '숫자 입력' }).first().evaluate((e) => e.click());
  await page.waitForTimeout(300);
  await page.locator('[data-ev-number]').first().evaluate((e) => { e.focus(); e.click(); });
  await page.waitForTimeout(300);
  const tapKey = async (k) => { await page.locator(`.bha-vkb [data-vkb-key="${k}"]`).first().evaluate((e) => e.click()); await page.waitForTimeout(60); };
  await tapKey('⌫'); await tapKey('9'); await tapKey('9');
  facts.numpad = await page.evaluate(() => ({ layer: document.querySelector('.bha-vkb')?.dataset.vkbLayer ?? null, value: document.querySelector('[data-ev-number]').value, readOnly: document.querySelector('[data-ev-number]').readOnly, inputMode: document.querySelector('[data-ev-number]').inputMode, max: document.querySelector('[data-ev-number]').max }));
  await page.screenshot({ path: path.join(OUT, '02-numpad.png') });
  await page.evaluate(() => document.querySelectorAll('.bha-lcd .bha-overlay, .bha-vkb').forEach((e) => e.remove()));
  // ── 한글 키보드 ──
  await page.evaluate(async () => {
    const { confirmDialog } = await import('/src/ui/confirmDialog.ts');
    confirmDialog({ title: '슬롯 1 삭제', body: '되돌릴 수 없다.', typeToConfirm: { word: '삭제', hint: '“삭제” 를 입력하면 지워진다' }, danger: true, onYes: () => {} });
  });
  await page.waitForTimeout(500);
  await page.locator('[data-confirm-input]').first().evaluate((e) => { e.focus(); e.click(); });
  await page.waitForTimeout(300);
  for (const k of ['ㄷ', 'ㅏ', 'ㄹ', 'ㄱ']) await tapKey(k);
  facts.hangul = await page.evaluate(() => ({ layer: document.querySelector('.bha-vkb')?.dataset.vkbLayer ?? null, value: document.querySelector('[data-confirm-input]').value, shown: document.querySelector('.bha-vkb__text')?.textContent }));
  await page.screenshot({ path: path.join(OUT, '03-hangul-keyboard.png') });
  await page.context().close();
  // ── 가로 폰: 자체 키보드 안 뜸 ──
  const p2 = await (await b.newContext(preset('iPhone 13 landscape'))).newPage();
  await boot(p2, srv.url);
  await p2.evaluate(async () => {
    const { confirmDialog } = await import('/src/ui/confirmDialog.ts');
    confirmDialog({ title: '슬롯 1 삭제', typeToConfirm: { word: '삭제', hint: '입력' }, onYes: () => {} });
  });
  await p2.waitForTimeout(400);
  await p2.locator('[data-confirm-input]').first().evaluate((e) => { e.focus(); e.click(); });
  await p2.waitForTimeout(300);
  facts.landscape = await p2.evaluate(() => ({ vkb: !!document.querySelector('.bha-vkb'), readOnly: document.querySelector('[data-confirm-input]').readOnly }));
  await p2.context().close();
  await b.close();
  srv.stop();
  fs.writeFileSync(path.join(OUT, 'facts.json'), JSON.stringify(facts, null, 2));
  console.log(JSON.stringify(facts));
})();
