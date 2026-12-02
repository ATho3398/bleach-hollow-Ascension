// C.619 proof (GDD 17절 '아이폰 다시 확인' v6.334): 실제 터치(Playwright tap, hasTouch·isMobile, 클릭 흉내 금지)로 잰다. 1배.
// 01 홈 화면 앱처럼 창 = 화면 전체(390×844)인 세로 아이폰 — 안전 영역 env() 는 0(Playwright) 이어도 기기 칸이 상태 바(위 59)·홈 바(아래 34) 밖
// 02 이름 칸 → 두벌식 탭 → [확인] 뒤 키보드 닫힘(다시 안 열림) · 03 성별 → [시작] 뒤 다음 화면
// 그 밖(캡처 없음): 노력치 숫자 칸 [확인] · 슬롯 삭제 확인 칸 '삭제' → [확인] = Enter → 슬롯 지워짐.
// webkit 은 이 환경에 없어 크로미움만. facts.json, 하나라도 어긋나면 종료 코드 1. 실행: node scripts/c619-proof.cjs [저장 폴더]
const path = require('node:path');
const fs = require('node:fs');
const { chromium, devices } = require('playwright');
const { startServer } = require('./c276-proof.cjs');
const OUT = path.resolve(process.argv[2] || path.join(__dirname, '..', 'docs/captures/c619'));
fs.mkdirSync(OUT, { recursive: true });
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
let stepName = '';
const step = (n) => { stepName = n; };
const BARS = { top: 59, bottom: 34 };
const iphone = () => { const d = { ...devices['iPhone 13'], deviceScaleFactor: 1 }; delete d.defaultBrowserType; return d; };

async function seedSave(page, url) {
  await page.goto(url + '?test=1');
  await page.evaluate(async () => {
    localStorage.clear();
    const g = await import('/src/game.ts'); const tut = await import('/src/engine/tutorial.ts'); const tm = await import('/src/engine/testMode.ts'); const slots = await import('/src/saveSlots.ts');
    const store = tm.testStorage(localStorage); const now = Date.now(); const s = g.newSaveData('hollow', now);
    s.name = '시험'; s.gender = 'male'; s.help.tutorialSeen = true; for (const id of tut.GUIDE_IDS) s.help.guides[id] = 'done'; tm.fillAllUnlocked(s);
    slots.writeSlotSave(store, s, 1); slots.touchSlot(store, 1, now); localStorage.setItem('bha-fullscreen-start', '0');
  });
}
const lcdText = (page) => page.evaluate(() => (document.querySelector('.bha-lcd')?.innerText ?? '').replace(/\s+/g, ' ').slice(0, 200));
const vkbOpen = (page) => page.locator('.bha-vkb').count();
async function tapKeys(page, keys) { for (const k of keys) { await page.locator(`.bha-vkb [data-vkb-key="${k}"]`).first().tap(); await wait(80); } }
async function dismissInstall(page) { const ok = page.getByRole('button', { name: '알겠어요' }); if (await ok.count()) { await ok.first().tap(); await wait(400); } }

(async () => {
  const srv = await startServer();
  const b = await chromium.launch();
  const facts = { errors: [] };
  const fail = [];
  try {
    // ── ① 홈 화면 앱처럼: 창 = 화면 전체 ──
    {
      const d = iphone();
      const ctx = await b.newContext({ ...d, viewport: { width: 390, height: 844 }, screen: { width: 390, height: 844 } });
      const page = await ctx.newPage();
      page.on('pageerror', (e) => facts.errors.push(e.message));
      step('① 이어하기');
      await seedSave(page, srv.url);
      await page.goto(srv.url + '?test=1'); await wait(1500);
      await dismissInstall(page);
      facts.titleScreen = await lcdText(page);
      await page.getByRole('button', { name: '이어하기' }).first().tap({ timeout: 5000 }); await wait(3000);
      await dismissInstall(page);
      facts.standalone = await page.evaluate(() => {
        const r = (e) => { const q = e.getBoundingClientRect(); return { top: Math.round(q.top), bottom: Math.round(q.bottom) }; };
        return { inner: [innerWidth, innerHeight], screen: [screen.width, screen.height], lcd: r(document.querySelector('.bha-lcd')), buttons: [...document.querySelectorAll('.bha-dev__btn')].map(r) };
      });
      const all = [facts.standalone.lcd, ...facts.standalone.buttons];
      facts.standalone.clearOfBars = all.every((r) => r.top >= BARS.top && r.bottom <= 844 - BARS.bottom);
      if (!facts.standalone.clearOfBars) fail.push('기기 칸이 상태 바·홈 바 띠 안');
      await page.evaluate((s) => {
        for (const [top, h] of [[0, s.top], [844 - s.bottom, s.bottom]]) {
          const el = document.createElement('div');
          el.className = 'proof-band';
          el.style.cssText = `position:fixed;left:0;right:0;top:${top}px;height:${h}px;outline:2px dashed #ff8c96;outline-offset:-2px;z-index:2147483647;pointer-events:none`;
          document.body.append(el);
        }
      }, BARS);
      await page.screenshot({ path: path.join(OUT, '01-standalone-bars.png') });
      await page.evaluate(() => document.querySelectorAll('.proof-band').forEach((e) => e.remove()));
      step('① 숫자 칸');
      // 노력치 숫자 칸 [확인]
      await page.evaluate(async () => {
        const { evItemDialog } = await import('/src/ui/evItemDialog.ts'); const { getFaction } = await import('/src/data/factions/index.ts');
        const ev = await import('/src/engine/evItems.ts'); const g = await import('/src/game.ts');
        const s = g.newSaveData('hollow', Date.now()); const id = ev.EV_BOOK_IDS[0]; s.shared.items[id] = 12;
        evItemDialog(getFaction('hollow'), s, id, () => {});
      });
      await wait(500);
      await page.locator('.bha-evitem .bha-seg__item', { hasText: '숫자 입력' }).first().tap(); await wait(300);
      await page.locator('[data-ev-number]').first().tap(); await wait(300);
      const numOpened = await vkbOpen(page);
      await tapKeys(page, ['⌫', '5']);
      await page.locator('.bha-vkb [data-vkb-key="확인"]').first().tap(); await wait(800);
      facts.numpad = { opened: numOpened, value: await page.locator('[data-ev-number]').first().inputValue().catch(() => null), openAfterOk: await vkbOpen(page) };
      if (facts.numpad.opened !== 1 || facts.numpad.openAfterOk !== 0) fail.push('숫자 칸 [확인] 뒤 키보드가 남음');
      await ctx.close();
    }
    // ── ② 새 게임 이름·성별 → [시작] (iPhone 13 사파리 크기) ──
    {
      const ctx = await b.newContext(iphone());
      const page = await ctx.newPage();
      page.on('pageerror', (e) => facts.errors.push(e.message));
      await page.goto(srv.url); await page.evaluate(() => { localStorage.clear(); localStorage.setItem('bha-fullscreen-start', '0'); });
      await page.goto(srv.url); await wait(2500);
      step('② 새로 시작');
      await dismissInstall(page);
      await page.getByRole('button', { name: '새로 시작' }).first().tap(); await wait(1200);
      await page.getByRole('button', { name: '확인', exact: true }).first().tap(); await wait(1200);
      await page.locator('.bha-lcd button').filter({ hasText: /호로/ }).first().tap(); await wait(800);
      await page.getByRole('button', { name: '네', exact: true }).first().tap(); await wait(1200);
      step('② 이름 칸');
      await page.locator('input').first().tap(); await wait(400);
      const opened = await vkbOpen(page);
      await tapKeys(page, ['ㄱ', 'ㅏ', 'ㄴ']);
      await page.locator('.bha-vkb [data-vkb-key="확인"]').first().tap(); await wait(1000);
      facts.identity = { opened, value: await page.locator('input').first().inputValue(), openAfterOk: await vkbOpen(page), screen: await lcdText(page) };
      if (opened !== 1 || facts.identity.openAfterOk !== 0 || facts.identity.value !== '간') fail.push('이름 [확인] 뒤 키보드가 남음');
      await page.screenshot({ path: path.join(OUT, '02-name-after-ok.png') });
      step('② 성별·시작');
      await page.getByRole('radio', { name: '남성' }).first().tap(); await wait(400);
      await page.getByRole('button', { name: '시작' }).first().tap(); await wait(2500);
      facts.identity.next = await lcdText(page);
      facts.identity.left = !facts.identity.next.includes('이름·성별 정하기');
      if (!facts.identity.left) fail.push('[시작] 뒤 다음 화면으로 못 감');
      await page.screenshot({ path: path.join(OUT, '03-after-start.png') });
      await ctx.close();
    }
    // ── ③ 슬롯 삭제 확인 칸: '삭제' → [확인] = Enter → 예 ──
    {
      const ctx = await b.newContext(iphone());
      const page = await ctx.newPage();
      page.on('pageerror', (e) => facts.errors.push(e.message));
      await seedSave(page, srv.url);
      await page.goto(srv.url + '?test=1'); await wait(2500);
      await dismissInstall(page);
      step('③ 삭제');
      await page.getByRole('button', { name: '불러오기' }).first().tap(); await wait(1200);
      step('③ 삭제 버튼');
      await page.locator('.bha-lcd [role="option"], .bha-lcd button').filter({ hasText: /슬롯 1/ }).first().tap({ timeout: 5000 }); await wait(500);
      facts.slotScreen = await lcdText(page);
      await page.getByRole('button', { name: '삭제', exact: true }).first().tap({ timeout: 5000 }); await wait(800);
      step('③ 확인 칸');
      await page.locator('input').last().tap({ timeout: 5000 }); await wait(400);
      const opened = await vkbOpen(page);
      await tapKeys(page, ['ㅅ', 'ㅏ', 'ㄱ', 'ㅈ', 'ㅔ']);
      await page.locator('.bha-vkb [data-vkb-key="확인"]').first().tap(); await wait(1200);
      facts.slotDelete = { opened, openAfterOk: await vkbOpen(page), screen: await lcdText(page) };
      facts.slotDelete.deleted = /슬롯 1 비어 있음/.test(facts.slotDelete.screen);
      if (opened !== 1 || facts.slotDelete.openAfterOk !== 0 || !facts.slotDelete.deleted) fail.push('삭제 확인 [확인] 뒤 슬롯이 안 지워짐');
      await ctx.close();
    }
  } catch (e) {
    fail.push(`${stepName}: ${String(e.message ?? e).split('\n')[0]}`);
  } finally {
    facts.fail = fail;
    fs.writeFileSync(path.join(OUT, 'facts.json'), JSON.stringify(facts, null, 2));
    await b.close();
    srv.stop();
  }
  console.log(JSON.stringify(facts, null, 2));
  if (fail.length) process.exit(1);
})();
