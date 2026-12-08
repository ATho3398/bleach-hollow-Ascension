// L3 무기 강화 시안 캡처 (1배 844×390): 실제 게임 가방 '무기' 탭을 띄우고 weapon-mock.js 로 본문만 시안으로 바꿔 찍는다.
// 숫자는 지어내지 않고 게임 함수(src/weapon.ts weaponPartText · engine/weapon.ts weaponEnhanceCost · 종족 설정 이름)로 계산한다.
// 실행: node docs/layouts/pending/src/weapon-capture.cjs   (저장 = docs/layouts/pending/weapon-*.png)
const path = require('node:path');
const { chromium } = require('playwright');
const { startServer } = require('../../../../scripts/c276-proof.cjs');

const OUT = path.resolve(__dirname, '..');
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
/** 시안 예시 상태: 4단계 진화체, 손잡이 +4 · 코등이 +2 · 칼날 +5 · 각인 +4(칸 1 = 레어 각인석) */
const WEAPON = { parts: { handle: 4, guard: 2, blade: 5, engrave: 4 }, engraves: ['eg:aspd:rare'] };

async function open(page, url, faction) {
  await page.goto(`${url}?test=1`);
  await page.evaluate(() => localStorage.clear());
  await page.evaluate(async ({ faction, WEAPON }) => {
    const tm = await import('/src/engine/testMode.ts');
    const slots = await import('/src/saveSlots.ts');
    const store = tm.testStorage(localStorage);
    const now = Date.now();
    const s = tm.newTestSave(faction, now);
    s.name = '시험'; s.gender = 'male'; s.help.tutorialSeen = true;
    tm.setForm(s, 't4:water:physical', now);
    s.weapon = WEAPON;
    s.shared.refineStones = 9; s.shared.tradeCoins = 1240;
    slots.writeSlotSave(store, s, 1); slots.touchSlot(store, 1, now);
  }, { faction, WEAPON });
  await page.goto(`${url}?test=1`); await wait(1500);
  await page.getByRole('button', { name: '이어하기' }).click({ timeout: 5000 }); await wait(2500);
  for (let i = 0; i < 4; i++) await page.getByRole('button', { name: /^(확인|닫기|건너뛰기)$/ }).first().click({ timeout: 300 }).catch(() => {});
  await page.getByRole('button', { name: '가방' }).first().click({ timeout: 4000 }); await wait(700);
  await page.locator('.bha-chest-page .bha-lcdpage__aside [role="tab"]', { hasText: '무기' }).first().click(); await wait(800);
  await page.addScriptTag({ path: path.join(__dirname, 'weapon-mock.js') });
  // 시안 데이터 = 게임 함수로 계산 (칼 그림·무기 능력 칸은 지금 화면의 것을 복제)
  await page.evaluate(async ({ faction }) => {
    const W = await import('/src/weapon.ts');
    const E = await import('/src/engine/weapon.ts');
    const { statName } = await import('/src/data/elements/index.ts');
    const { icon } = await import('/src/ui/bha/dom.ts');
    const F = (await import(`/src/data/factions/${faction}.json?import`)).default;
    const tm = await import('/src/engine/testMode.ts');
    const s = tm.newTestSave(faction, Date.now());
    tm.setForm(s, 't4:water:physical', Date.now());
    s.weapon = window.__WEAPON;
    const st = (k) => statName(k, faction);
    const haveTxt = document.querySelector('.bha-hgfoot .bha-hgcap')?.textContent ?? '';
    const m = haveTxt.match(/골드 (\d+).*?(\d+)$/);
    const parts = {};
    for (const p of E.WEAPON_PARTS) {
      const lv = s.weapon.parts[p];
      parts[p] = { name: F.weaponParts[p], lv, now: W.weaponPartText(s, p, st), next: W.weaponPartText(s, p, st, lv + 1), cost: E.weaponEnhanceCost(lv) };
    }
    const open = E.engraveSlotsAt(s.weapon.parts.engrave);
    const lv = E.WEAPON_PARTS.reduce((a, p) => a + s.weapon.parts[p], 0);
    window.__D = {
      weaponName: F.weaponName, stoneName: F.refineStoneName, max: W.WEAPON_MAX_LEVEL, parts, sum: lv,
      slots: `${s.weapon.engraves.length}/3`,
      have: { gold: m ? m[1] : '?', stones: m ? m[2] : '?' },
      engr: [1, 5, 10].map((at, i) => i < open
        ? (s.weapon.engraves[i] ? { grade: s.weapon.engraves[i].split(':')[2], label: W.engraveEffectText(s.weapon.engraves[i], faction) } : { label: '비어 있음' })
        : { locked: true, label: `+${at}` }),
      svg: document.querySelector('.bha-wpboard__art').cloneNode(true),
      ability: document.querySelector('.bha-wpability').cloneNode(true),
      icon,
    };
  }, { faction });
}

(async () => {
  const srv = await startServer();
  const browser = await chromium.launch();
  const errors = [];
  try {
    const shots = [
      ['shinigami', 'A', 'main', null, 'weapon-A-main'], ['shinigami', 'A', 'detail', 'blade', 'weapon-A-detail'],
      ['shinigami', 'B', 'main', null, 'weapon-B-main'], ['shinigami', 'B', 'detail', 'engrave', 'weapon-B-detail'],
      ['shinigami', 'C', 'main', null, 'weapon-C-main'], ['shinigami', 'C', 'detail', 'blade', 'weapon-C-detail'],
      ['hollow', process.env.HOLLOW || 'C', 'detail', 'handle', 'weapon-hollow'],
    ].filter((x) => !process.env.ONLY || x[4].includes(process.env.ONLY));
    for (const [faction, v, mode, part, name] of shots) {
      const page = await browser.newPage({ viewport: { width: 844, height: 390 }, deviceScaleFactor: 1 });
      page.on('pageerror', (e) => errors.push(`${name}: ${e.message}`));
      await page.addInitScript((w) => { window.__WEAPON = w; }, WEAPON);
      await open(page, srv.url, faction);
      await page.evaluate(({ v, mode, part }) => window.weaponMock(v, mode, window.__D, part), { v, mode, part });
      await wait(400);
      await page.screenshot({ path: path.join(OUT, `${name}.png`) });
      console.log('saved', name);
      await page.close();
    }
  } catch (e) { errors.push(String(e && e.stack || e)); }
  finally { await browser.close(); srv.stop(); }
  if (errors.length) console.log(errors.join('\n'));
  process.exit(0);
})();
