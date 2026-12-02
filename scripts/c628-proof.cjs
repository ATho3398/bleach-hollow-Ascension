// C.628 proof (GDD 14절 '아이폰 = 가로로 들고 하기' v6.348): Playwright 크로미움, 1배, 누름 = tap.
// 01 아이폰 13 세로 = '가로로 돌려 주세요' 화면(기기 숨김·자리 비움) · 02 가로로 돌림(844×390) = 방, 노치·홈 바 안전 영역(측정 상자 패딩 주입 — 왼·오른 47·아래 21, 점선)
// 밖에 기기 칸 · 03 가로 이름 칸 tap = 게임 안 키보드 없음(OS 키보드 자리, readonly 아님)
// 그 밖(캡처 없음): 전투 중 세로로 돌리면 전투 시계 멈춤 + 일시정지 → 가로로 돌아오면 안내 꺼짐 · 갤럭시(Galaxy S9+) 세로 = 안내 없이 지금처럼 돌려 그림(회귀).
// facts.json, 하나라도 어긋나면 종료 코드 1. webkit 은 이 환경에 없어 크로미움만. 실행: node scripts/c628-proof.cjs [저장 폴더]
const path = require('node:path');
const fs = require('node:fs');
const { chromium, devices } = require('playwright');
const { startServer } = require('./c276-proof.cjs');
const OUT = path.resolve(process.argv[2] || path.join(__dirname, '..', 'docs/captures/c628'));
fs.mkdirSync(OUT, { recursive: true });
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const preset = (n) => { const d = { ...devices[n], deviceScaleFactor: 1 }; delete d.defaultBrowserType; return d; };
const SAFE_LAND = { left: 47, right: 47, bottom: 21 };
let stepName = '';
const step = (n) => { stepName = n; };

async function seedSave(page, url) {
  await page.goto(url + '?test=1');
  await page.evaluate(async () => {
    localStorage.clear();
    const g = await import('/src/game.ts'); const tut = await import('/src/engine/tutorial.ts'); const tm = await import('/src/engine/testMode.ts'); const slots = await import('/src/saveSlots.ts');
    const store = tm.testStorage(localStorage); const now = Date.now(); const s = g.newSaveData('hollow', now);
    s.name = '시험'; s.gender = 'male'; s.help.tutorialSeen = true; for (const id of tut.GUIDE_IDS) s.help.guides[id] = 'done';
    s.nest.hunger = 30; s.nest.condition = 90; tm.fillAllUnlocked(s); tm.setForm(s, 't3:fire');
    slots.writeSlotSave(store, s, 1); slots.touchSlot(store, 1, now); localStorage.setItem('bha-fullscreen-start', '0');
  });
}
const state = (page) => page.evaluate(async () => {
  const away = (await import('/src/ui/bha/appAway.ts')).isAppAway();
  const gate = document.querySelector('.bha-turn');
  const dev = document.querySelector('.bha-dev');
  return { gateShown: !!gate && !gate.hidden, turning: document.documentElement.classList.contains('bha-turning'), devVisible: !!dev && getComputedStyle(dev).visibility !== 'hidden', rotated: !!dev?.classList.contains('is-rotated'), away, text: gate?.innerText.replace(/\s+/g, ' ') ?? '' };
});
async function dismissInstall(page) { const ok = page.getByRole('button', { name: '알겠어요' }); if (await ok.count()) { await ok.first().tap(); await wait(400); } }

(async () => {
  const srv = await startServer();
  const b = await chromium.launch();
  const facts = { errors: [] };
  const fail = [];
  const check = (cond, msg) => { if (!cond) fail.push(msg); };
  try {
    // ── 아이폰 13: 세로 → 가로 → 전투 중 세로 → 가로 ──
    {
      step('아이폰 세로');
      const ctx = await b.newContext(preset('iPhone 13'));
      const page = await ctx.newPage();
      page.on('pageerror', (e) => facts.errors.push(e.message));
      await seedSave(page, srv.url);
      await page.goto(srv.url + '?test=1'); await wait(2500);
      facts.portrait = await state(page);
      check(facts.portrait.gateShown && facts.portrait.turning && !facts.portrait.devVisible && facts.portrait.away, '세로 아이폰에 안내가 안 뜸/게임이 안 멈춤');
      await page.screenshot({ path: path.join(OUT, '01-iphone-portrait-turn.png') });
      step('아이폰 가로');
      await page.setViewportSize({ width: 844, height: 390 }); await wait(1200);
      facts.landscape = await state(page);
      check(!facts.landscape.gateShown && facts.landscape.devVisible && !facts.landscape.rotated && !facts.landscape.away, '가로 아이폰에서 게임이 안 나옴');
      await dismissInstall(page);
      await page.getByRole('button', { name: '이어하기' }).first().tap({ timeout: 8000 }); await wait(3000);
      await dismissInstall(page);
      await page.addStyleTag({ content: `.bha-dev__probe { padding: 0 ${SAFE_LAND.right}px ${SAFE_LAND.bottom}px ${SAFE_LAND.left}px !important; }` });
      await page.evaluate(() => window.dispatchEvent(new Event('resize'))); await wait(600);
      facts.landSafe = await page.evaluate(() => {
        const r = (e) => { const q = e.getBoundingClientRect(); return { left: Math.round(q.left), right: Math.round(q.right), bottom: Math.round(q.bottom) }; };
        return { lcd: r(document.querySelector('.bha-lcd')), buttons: [...document.querySelectorAll('.bha-dev__btn')].map(r), vw: innerWidth, vh: innerHeight };
      });
      const all = [facts.landSafe.lcd, ...facts.landSafe.buttons];
      facts.landSafe.clear = all.every((r) => r.left >= SAFE_LAND.left && r.right <= facts.landSafe.vw - SAFE_LAND.right && r.bottom <= facts.landSafe.vh - SAFE_LAND.bottom);
      check(facts.landSafe.clear, '가로 아이폰에서 기기 칸이 노치·홈 바 안');
      await page.evaluate((s) => {
        for (const [st] of [[`left:0;top:0;bottom:0;width:${s.left}px`], [`right:0;top:0;bottom:0;width:${s.right}px`], [`left:0;right:0;bottom:0;height:${s.bottom}px`]]) {
          const d = document.createElement('div');
          d.className = 'proof-band';
          d.style.cssText = `position:fixed;${st};outline:2px dashed #ff8c96;outline-offset:-2px;z-index:2147483647;pointer-events:none`;
          document.body.append(d);
        }
      }, SAFE_LAND);
      await page.screenshot({ path: path.join(OUT, '02-iphone-landscape-room.png') });
      await page.evaluate(() => document.querySelectorAll('.proof-band').forEach((e) => e.remove()));
      step('전투 중 세로');
      await page.locator('.bha-dev__btn').filter({ hasText: '' }).first(); // (자리 확인용)
      await page.evaluate(async () => {
        // 테스트 모드 '바로 전투'와 같은 길: 더보기 → 테스트 → 바로 전투
      });
      await page.getByRole('button', { name: /더보기/ }).first().tap({ timeout: 5000 }); await wait(500);
      await page.getByRole('button', { name: '테스트', exact: true }).first().tap({ timeout: 5000 }); await wait(800);
      await page.locator('.bha-test-page .bha-viewtitle, .bha-test-page [aria-haspopup]').first().tap({ timeout: 2000 }).catch(() => {});
      await wait(300);
      await page.getByRole('option', { name: '바로 전투' }).or(page.getByRole('menuitemradio', { name: '바로 전투' })).or(page.getByRole('button', { name: '바로 전투' })).first().tap({ timeout: 5000 }); await wait(600);
      await page.getByRole('button', { name: '전투 들어가기' }).first().tap({ timeout: 5000 }); await wait(800);
      const ok = page.getByRole('button', { name: '확인', exact: true }).filter({ visible: true });
      if (await ok.count()) await ok.last().tap({ timeout: 3000 });
      await page.waitForFunction(() => !!window.__bhaCombat && window.__bhaCombat.tick > 5, null, { timeout: 15000 });
      await page.setViewportSize({ width: 390, height: 844 }); await wait(400);
      const t0 = await page.evaluate(() => window.__bhaCombat.tick);
      await wait(1500);
      const t1 = await page.evaluate(() => window.__bhaCombat.tick);
      facts.battle = { portrait: await state(page), tickBefore: t0, tickAfter: t1 };
      check(facts.battle.portrait.gateShown && t1 === t0, '전투 중 세로로 돌려도 전투 시계가 흐름');
      await page.setViewportSize({ width: 844, height: 390 }); await wait(800);
      facts.battle.back = await state(page);
      facts.battle.pausedText = await page.evaluate(() => (document.querySelector('.bha-lcd')?.innerText ?? '').replace(/\s+/g, ' ').slice(0, 160));
      check(!facts.battle.back.gateShown && facts.battle.back.devVisible && !facts.battle.back.away, '가로로 돌아와도 안내가 남음');
      await ctx.close();
    }
    // ── 아이폰 가로 새 게임 이름 칸 = OS 키보드 ──
    {
      step('가로 이름 칸');
      const ctx = await b.newContext({ ...preset('iPhone 13'), viewport: { width: 844, height: 390 } });
      const page = await ctx.newPage();
      page.on('pageerror', (e) => facts.errors.push(e.message));
      await page.goto(srv.url); await page.evaluate(() => { localStorage.clear(); localStorage.setItem('bha-fullscreen-start', '0'); });
      await page.goto(srv.url); await wait(2500);
      await dismissInstall(page);
      await page.getByRole('button', { name: '새로 시작' }).first().tap(); await wait(1200);
      await page.getByRole('button', { name: '확인', exact: true }).first().tap(); await wait(1200);
      await page.locator('.bha-lcd button').filter({ hasText: /호로/ }).first().tap(); await wait(800);
      await page.getByRole('button', { name: '네', exact: true }).first().tap(); await wait(1200);
      await page.locator('input').first().tap(); await wait(500);
      facts.landInput = await page.evaluate(() => { const i = document.querySelector('input'); return { vkb: document.querySelectorAll('.bha-vkb').length, readOnly: i.readOnly, inputMode: i.inputMode, focused: document.activeElement === i }; });
      check(facts.landInput.vkb === 0 && !facts.landInput.readOnly && facts.landInput.focused, '가로 아이폰 이름 칸에 게임 안 키보드가 뜸');
      await page.screenshot({ path: path.join(OUT, '03-iphone-landscape-name-os-keyboard.png') });
      await ctx.close();
    }
    // ── 갤럭시 세로 회귀 ──
    {
      step('갤럭시 세로');
      const ctx = await b.newContext(preset('Galaxy S9+'));
      const page = await ctx.newPage();
      page.on('pageerror', (e) => facts.errors.push(e.message));
      await seedSave(page, srv.url);
      await page.goto(srv.url + '?test=1'); await wait(2500);
      facts.galaxy = await state(page);
      check(!facts.galaxy.gateShown && facts.galaxy.devVisible && facts.galaxy.rotated && !facts.galaxy.away, '갤럭시 세로가 돌려 그림이 아님');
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
  console.log(JSON.stringify({ fail, errors: facts.errors }, null, 1));
  if (fail.length) process.exit(1);
})();
