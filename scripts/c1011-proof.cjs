// C.1011 실측 (GDD 8-9): 844×390 두 종족 — 배분·횟수 미리보기 → 시작 → 남은 시간(수련 화면·카드·방 이름표) → 모험 막힘 → 꺼 둔 동안 완료 → 결과 창 한 번 → 새로고침해도 다시 안 뜸.
// 실행: node scripts/c1011-proof.cjs (SHOT = 저장 폴더)
const path = require('node:path');
const fs = require('node:fs');
const { chromium } = require('playwright');
const { startServer } = require('./c276-proof.cjs');
const OUT = path.resolve(process.env.SHOT || path.join(__dirname, '../docs/captures/c1011'));
fs.mkdirSync(OUT, { recursive: true });
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
let bad = 0;
const check = (ok, what) => { if (!ok) bad++; console.log(ok ? 'OK ' : 'NG ', what); };

/** 테스트 칸 세이브를 읽어 고쳐 쓴다 (처음 화면에서만) */
const edit = (page, fn, arg) => page.evaluate(async ({ body, arg }) => {
  const [g, tm, slots, tut] = await Promise.all(['/src/game.ts', '/src/engine/testMode.ts', '/src/saveSlots.ts', '/src/engine/tutorial.ts'].map((x) => import(x)));
  const store = tm.testStorage(localStorage);
  return new Function('g', 'tm', 'slots', 'store', 'tut', 'arg', `return (${body})(g, tm, slots, store, tut, arg)`)(g, tm, slots, store, tut, arg);
}, { body: fn.toString(), arg });

async function enter(page, url) {
  await page.goto(`${url}?test=1`);
  await page.getByRole('button', { name: '이어하기' }).waitFor({ timeout: 20000 }); await wait(500);
  await page.getByRole('button', { name: '이어하기' }).click(); await wait(1200);
}
const text = (page) => page.evaluate(() => document.body.innerText);
const altar = (page) => page.locator('.bha-prop--altar').first();

(async () => {
  const srv = await startServer();
  const browser = await chromium.launch();
  try {
    await Promise.all([['hollow', [['atk', 6]]], ['shinigami', [['hp', 1], ['int', 2], ['def', 1], ['aspd', 1], ['bspd', 1]]]].map(async ([fid, alloc]) => {
      const page = await browser.newPage({ viewport: { width: 844, height: 390 } });
      page.setDefaultTimeout(12000);
      page.on('pageerror', (e) => check(false, `${fid} 오류 ${e.message.slice(0, 160)}`));
      const shot = (n) => page.screenshot({ path: path.join(OUT, `${n}-${fid}.png`) });
      await page.goto(`${srv.url}?test=1`);
      await edit(page, (g, tm, slots, store, tut, fid) => {
        localStorage.clear();
        const now = Date.now(), s = g.newSaveData(fid, now);
        s.name = '시험'; s.gender = 'male'; s.help.tutorialSeen = true;
        for (const id of tut.GUIDE_IDS) s.help.guides[id] = 'done';
        tm.fillAllUnlocked(s); tm.setForm(s, 't4:fire:physical');
        Object.assign(s.training, { points: 20, completed: false, completedAt: null });
        s.nest.hunger = 20; s.nest.condition = 90;
        slots.writeSlotSave(store, s, 1); slots.touchSlot(store, 1, now);
      }, fid);
      await enter(page, srv.url);
      for (let i = 0; i < 4 && (await page.locator('[data-dev-layer], .bha-tut').count()); i++) { await page.keyboard.press('Escape'); await wait(250); }
      await wait(4500); // 처음 알림이 지나간 뒤
      await altar(page).click(); await wait(700);
      await page.locator('[data-hall="train"]').click(); await wait(600);
      const fit = async (what) => {
        const over = await page.evaluate(() => [...document.querySelectorAll('.bha-tsess, .bha-tsess__list, .bha-tsess__side, .bha-tsess__row, .bha-tsess__line, .bha-tsess__need')].filter((e) => e.scrollHeight > e.clientHeight + 4 || e.scrollWidth > e.clientWidth + 1).map((e) => `${e.className} ${e.scrollWidth}/${e.clientWidth} ${e.scrollHeight}/${e.clientHeight}`));
        check(over.length === 0, `${fid} ${what} 넘침 없음 ${over}`);
      };
      const plus = (stat, n) => (async () => { for (let i = 0; i < n; i++) await page.locator(`[data-stat="${stat}"] .bha-tsess__step`).last().click(); })();
      check(await page.locator('[data-go]').isDisabled(), `${fid} 점수를 안 나눴으면 [시작] 흐림`);
      for (const [stat, n] of alloc) await plus(stat, n);
      await page.getByRole('button', { name: '횟수 늘리기' }).click();
      check(await page.locator('[data-stat="hp"] .bha-tsess__step').last().isDisabled(), `${fid} 6점을 다 쓰면 + 흐림`);
      await fit('배분'); await shot('1-alloc');
      const want = await page.evaluate(() => ({ power: document.querySelector('[data-train-power]').innerText, rows: [...document.querySelectorAll('.bha-tsess__val')].map((e) => e.innerText.match(/→ (\d+)/)?.[1] ?? e.innerText.match(/\d+/)[0]) }));
      await page.locator('[data-go]').click(); await wait(900);
      check(/^(2:00:00|1:59:\d\d)$/.test((await page.locator('[data-train-clock]').innerText()).trim()), `${fid} 시작 → 남은 시간`);
      await fit('진행 중'); await shot('2-running');
      await page.keyboard.press('Escape'); await wait(700);
      check(/남은 시간 (2:00:00|1:59:\d\d)/.test(await page.locator('[data-hall="train"]').innerText()), `${fid} 카드 남은 시간`);
      await page.locator('[data-hall="practice"]').click(); await wait(400);
      check(/수련이 끝난 뒤에/.test(await text(page)) && await page.locator('[data-screen="training-hall"]').count() === 1, `${fid} 훈련 인형 막힘`);
      await page.keyboard.press('Escape'); await wait(900);
      check(/^수련 1:59:\d\d$/.test((await altar(page).locator('.bha-prop__tag').innerText()).trim()), `${fid} 방 이름표`);
      await wait(4000); await shot('3-room');
      await page.locator('.bha-prop--outside').first().click(); await wait(900);
      await page.locator('[data-place="adventure"]').first().click(); await wait(1500); // 걸어간 뒤 알림
      check(/수련이 끝난 뒤에/.test(await text(page)), `${fid} 모험 막힘`);
      // 앱을 껐다가 3시간 뒤에 연다
      await page.goto(`${srv.url}?test=1`); await wait(800);
      const before = await edit(page, (g, tm, slots, store) => {
        const s = slots.readSlotSave ? slots.readSlotSave(store, 1) : g.loadSave(store);
        s.lastSeenAt -= 10800000; s.nest.lastTickMs -= 10800000; s.training.active.tickMs -= 10800000;
        slots.writeSlotSave(store, s, 1);
        return { tickets: s.training.tickets, ev: { ...s.evolution.ev } };
      });
      await enter(page, srv.url);
      for (let i = 0; i < 40 && !(await page.locator('[data-train-result]').count()); i++) {
        const other = page.locator('.bha-confirm:not(:has([data-train-result])) .bha-modal button').first();
        if (await other.count()) await other.click().catch(() => {});
        await wait(250);
      }
      const res = page.locator('[data-train-result]');
      check(await res.count() === 1, `${fid} 결과 창`);
      const t = (await res.innerText()).replace(/\n/g, ' ');
      check(/전투력 [\d,]+ → [\d,]+ \(\+[\d,]+\)/.test(t) && /−40/.test(t), `${fid} ${t}`);
      const num = (x) => x.replace(/[\s,]/g, '').replace('전투력', '');
      check(num(t).includes(num(want.power)), `${fid} 전투력 미리보기 = 결과 ${want.power.replace(/\n/g, ' ')}`);
      await shot('4-result');
      await page.locator('.bha-confirm .bha-modal button').first().click(); await wait(400);
      check((await altar(page).locator('.bha-prop__tag').innerText()).trim() !== '' && !/수련 \d/.test(await altar(page).innerText()), `${fid} 이름표 돌아옴`);
      await altar(page).click(); await wait(600); await page.locator('[data-hall="train"]').click(); await wait(500);
      const now = await page.evaluate(() => [...document.querySelectorAll('.bha-tsess__val')].map((e) => e.innerText.match(/\d+/)[0]));
      check(JSON.stringify(now) === JSON.stringify(want.rows), `${fid} 능력치 미리보기 = 실제 ${now}`);
      await enter(page, srv.url); await wait(3500);
      check(await page.locator('[data-train-result]').count() === 0, `${fid} 다시 열어도 결과 없음`);
      await page.close();
      void before;
    }));
  } finally { await browser.close(); await srv.stop(); }
  console.log(bad ? `실패 ${bad}` : '모두 통과');
  process.exit(bad ? 1 : 0);
})();
