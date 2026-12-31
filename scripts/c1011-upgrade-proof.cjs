// C.1011 수련 강화 실측 (GDD 8-9): 확인 창 [취소]=그대로 → 불러오기 실패=그대로 → 시작=골드·수련권 바로 저장 → 새로고침해도 안 돌려줌 → 지면 그대로·[다시 도전]에 또 씀 → 이기면 +1 → 모자라면 흐림.
// 실행: node scripts/c1011-upgrade-proof.cjs (SHOT = 저장 폴더). 봇은 c1009-proof 의 것 (화면만 읽어 기기 버튼을 누른다)
const path = require('node:path');
const { chromium } = require('playwright');
const { startServer } = require('./c276-proof.cjs');
const { bot, open } = require('./c1009-proof.cjs');
const OUT = path.resolve(process.env.SHOT || path.join(__dirname, '../docs/captures/c1011'));
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
let bad = 0;
const check = (ok, what) => { if (!ok) bad++; console.log(ok ? 'OK ' : 'NG ', what); };
/** 저장된 값 (화면이 아니라 저장소) */
const saved = (page) => page.evaluate(async () => {
  const [g, tm] = await Promise.all([import('/src/game.ts'), import('/src/engine/testMode.ts')]);
  const s = g.loadSave(tm.testStorage(localStorage));
  return { gold: s.shared.tradeCoins, tickets: s.training.tickets, level: s.training.level, ups: (s.runLog.trainingUpgrades ?? []).length };
});
const toTraining = async (page) => {
  await page.locator('.bha-prop--altar').first().click(); await wait(800);
  await page.locator('[data-hall="train"]').click(); await wait(600);
};
const up = (page) => page.locator('[data-train-upgrade]');
(async () => {
  const srv = await startServer();
  const browser = await chromium.launch();
  try {
    await Promise.all(['hollow', 'shinigami'].map(async (fid) => {
      const page = await browser.newPage({ viewport: { width: 844, height: 390 } });
      page.setDefaultTimeout(12000);
      page.on('pageerror', (e) => check(false, `${fid} 오류 ${e.message.slice(0, 160)}`));
      const shot = (n) => page.screenshot({ path: path.join(OUT, `${n}-${fid}.png`) });
      await open(page, srv.url, fid); await wait(4000);
      await toTraining(page);
      const a = await saved(page);
      await up(page).click(); await wait(400); await shot('5-upgrade-ask');
      check(/3,000/.test(await page.locator('.bha-confirm').innerText()) && /수련권 3장/.test(await page.locator('.bha-confirm').innerText()), `${fid} 확인 창에 드는 것`);
      await page.locator('.bha-confirm .bha-btn', { hasText: '취소' }).click(); await wait(300);
      check(JSON.stringify(await saved(page)) === JSON.stringify(a), `${fid} [취소] = 그대로`);
      await page.route('**/fx/*.json', (r) => r.abort());
      await up(page).click(); await wait(300); await page.locator('.bha-confirm .bha-btn', { hasText: '시작' }).click(); await wait(1200);
      check(await page.locator('.bha-dodge__field').count() === 0 && JSON.stringify(await saved(page)) === JSON.stringify(a), `${fid} 불러오기 실패 = 안 씀`);
      await page.unroute('**/fx/*.json');
      await page.goto(`${srv.url}?test=1`); await page.getByRole('button', { name: /이어하기/ }).first().click(); await wait(5000); await toTraining(page);
      const go = async () => { await up(page).click(); await wait(300); await page.locator('.bha-confirm .bha-btn', { hasText: '시작' }).click(); await page.locator('.bha-dodge__field').waitFor(); await wait(150); };
      await go();
      const b = await saved(page);
      check(b.gold === a.gold - 3000 && b.tickets === a.tickets - 3 && b.level === 0, `${fid} 시작 순간 소모·저장 ${JSON.stringify([a, b])}`);
      await page.keyboard.press('Escape'); await wait(300);
      check(await page.locator('.bha-dodge__field').count() === 1, `${fid} 판 도중 뒤로 막힘`);
      await page.goto(`${srv.url}?test=1`); await page.getByRole('button', { name: /이어하기/ }).first().click(); await wait(5000);
      const c = await saved(page);
      check(c.tickets === b.tickets && c.level === 0 && c.gold === b.gold, `${fid} 새로고침 = 안 돌려줌 ${JSON.stringify(c)}`);
      await toTraining(page);
      check(await up(page).isDisabled() && await page.locator('.bha-tsess__short').count() === 1, `${fid} 수련권 0장 = 흐림·모자란 것 표시`);
      await page.goto(`${srv.url}?test=1`); await wait(800);
      await page.evaluate(async () => {
        const [g, tm] = await Promise.all([import('/src/game.ts'), import('/src/engine/testMode.ts')]);
        const st = tm.testStorage(localStorage), s = g.loadSave(st);
        s.training.tickets = 30; g.writeSave(st, s);
      });
      c.tickets = 30;
      await page.getByRole('button', { name: /이어하기/ }).first().click(); await wait(5000);
      await toTraining(page); await go();
      check(await page.evaluate(() => { const r = document.querySelector('.bha-dodge__lives').getBoundingClientRect(); const e = document.elementsFromPoint(r.x + r.width / 2, r.y + r.height / 2); return !e.some((x) => /corner|chip/.test(String(x.className))); }), `${fid} 목숨을 가리는 재화 표시 없음`);
      const lost = await bot(page, 'idle', 1); await wait(700);
      if (fid === 'hollow') await shot('6-upgrade-lose');
      const again = page.getByRole('button', { name: '다시 도전' });
      check(lost.result === '실패' && await again.count() === 1 && /골드 3,000 · 수련권 3장/.test(await page.locator('.bha-dodge__end').innerText()), `${fid} 진 뒤 [다시 도전]·비용`);
      const d = await saved(page);
      check(d.level === 0 && d.tickets === c.tickets - 3, `${fid} 져도 소모, 레벨 그대로`);
      await again.click(); await wait(500);
      check((await saved(page)).tickets === d.tickets - 3, `${fid} 다시 도전 = 또 소모`);
      let r = await bot(page, 'win', 1);
      for (let i = 0; i < 3 && r.result !== '성공'; i++) { await wait(700); await again.click(); await wait(400); r = await bot(page, 'win', 1); }
      await wait(700);
      if (fid === 'shinigami') await shot('6-upgrade-win');
      const e = await saved(page);
      check(r.result === '성공' && e.level === 1, `${fid} 이기면 +1 (${r.seconds}초) ${JSON.stringify(e)}`);
      await page.locator('.bha-dodge__end button').first().click(); await wait(600);
      check(/6,000/.test(await page.locator('.bha-tsess').innerText()) && /50분/.test(await page.locator('.bha-tsess').innerText()), `${fid} 돌아온 화면 = 1레벨`);
      await page.close();
    }));
  } finally { await browser.close(); await srv.stop(); }
  console.log(bad ? `실패 ${bad}` : '모두 통과');
  process.exit(bad ? 1 : 0);
})();
