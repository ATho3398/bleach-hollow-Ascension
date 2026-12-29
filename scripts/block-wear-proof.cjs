// 가방 블록 탭 proof (GDD 8-3 A안): 착용(교체) → 자리 바꾸기 → 밖으로 끌어도 그대로 → 노멀 다시 착용 → 새로고침 뒤 유지, 서브 칸이 비지 않음, 글자 잘림·칸 넘침 검사, 캡처. 실행: OUT=c<번호> node scripts/block-wear-proof.cjs
const path = require('node:path');
const fs = require('node:fs');
const { chromium } = require('playwright');
const { startServer } = require('./c276-proof.cjs');
const OUT = path.resolve(__dirname, '../docs/captures', process.env.OUT ?? 'block-wear');
fs.mkdirSync(OUT, { recursive: true });
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const EL = ['water', 'fire', 'earth', 'thunder'];
const ALL = [...EL.flatMap((e) => ['a', 'b', 'c'].map((f) => `t-${e}-${f}`)), 't-blood', 't-poison', 't-kyo', 'boss-sand-maw', 'boss-canyon-king', 'boss-forest-lord'];
const CASES = [
  { key: 'hollow-t1-0', fid: 'hollow', form: null, tier: 0, own: [], blank: false },
  { key: 'shinigami-t1-0', fid: 'shinigami', form: null, tier: 0, own: [], blank: false },
  { key: 'hollow-t4-8', fid: 'hollow', form: 't4:fire:physical', tier: 3, own: ['boss-canyon-king', 't-water-c', 't-thunder-b', 't-earth-a', 't-poison', 't-water-a', 'boss-forest-lord'], blank: true, play: true },
  { key: 'shinigami-t4-many', fid: 'shinigami', form: 't4:water:physical', tier: 3, own: ALL, blank: true, play: true },
  { key: 'shinigami-t4-normal', fid: 'shinigami', form: 't4:normal:physical', tier: 3, own: ALL, blank: true },
  { key: 'hollow-t3-many', fid: 'hollow', form: 't3:fire', tier: 2, own: ALL, blank: false, play: true },
];
const go = async (page, url) => {
  await page.goto(`${url}?test=1`); await wait(1200);
  await page.getByRole('button', { name: '이어하기' }).click({ timeout: 8000 }); await wait(1500);
  for (let i = 0; i < 3; i++) await page.getByRole('button', { name: /^(확인|닫기|건너뛰기)$/ }).first().click({ timeout: 300 }).catch(() => {});
  await page.locator('[data-prop=chest]').first().click(); await wait(800);
  await page.getByRole('tab', { name: /블록/ }).first().click(); await wait(500);
};
const seed = (page, c) => page.evaluate(async (c) => {
  const [slots, tm, ab, kit] = await Promise.all([import('/src/saveSlots.ts'), import('/src/engine/testMode.ts'), import('/src/engine/absorb/index.ts'), import('/src/game/kit.ts')]);
  localStorage.clear();
  const now = Date.now();
  const store = tm.testStorage(localStorage);
  const s = tm.newTestSave(c.fid, now);
  s.name = '검수'; s.gender = 'male'; s.help.tutorialSeen = true;
  for (const k of Object.keys(s.help.guides || {})) s.help.guides[k] = 'done';
  s.evolution.tierIndex = c.tier; s.evolution.formId = c.form;
  s.build = ab.newBuild();
  if (c.blank) s.shared.blankBlock = now; else delete s.shared.blankBlock;
  kit.syncTrackFormMain(s);
  for (const id of c.own) ab.gainTrait(s.build, id, 'owned');
  c.own.forEach((id, i) => { if (id.startsWith('t-')) s.build.enhance[id.split('-')[1]] = 1 + i * 4; });
  slots.writeSlotSave(store, s, 1); slots.touchSlot(store, 1, now);
}, c);
const look = (page) => page.evaluate(() => {
  const app = document.querySelector('.bha-chest-page');
  const cut = [...app.querySelectorAll('.bha-blkslot__share, .bha-eqslot__name, .bha-blkcard .bha-itemcard__name, .bha-blkcard .bha-itemcard__foot, .bha-blkinfo, .bha-blkinfo__name')].filter((e) => e.scrollWidth > e.clientWidth + 1 && getComputedStyle(e).display !== 'inline').map((e) => `${e.className}:${e.textContent}`);
  const over = [...app.querySelectorAll('.bha-blkcard, .bha-blkslot')].flatMap((b) => { const r = b.getBoundingClientRect(); return [...b.children].filter((k) => !k.matches('.bha-itemcard__badge, svg')).filter((k) => { const q = k.getBoundingClientRect(); return q.width && (q.left < r.left - 1 || q.right > r.right + 1 || q.top < r.top - 1 || q.bottom > r.bottom + 1); }).map((k) => `${b.title}>${k.className}`); });
  const cards = [...app.querySelectorAll('.bha-blkcard')];
  const row = (sel) => [...new Set(cards.map((c) => { const e = c.querySelector(sel); return e ? Math.round(e.getBoundingClientRect().top - c.getBoundingClientRect().top) : null; }))];
  return {
    slots: [...app.querySelectorAll('.bha-blkslot')].map((e) => `${e.dataset.kind}${e.classList.contains('is-on') ? '*' : ''} ${e.innerText.replace(/\n+/g, '|')}`),
    foot: app.querySelector('.bha-eqfoot').innerText.replace(/\n+/g, ' '), cards: cards.length,
    sizes: [...new Set(cards.map((c) => { const r = c.getBoundingClientRect(); return `${Math.round(r.width)}x${Math.round(r.height)}`; }))], nameTop: row('.bha-itemcard__name'), footTop: row('.bha-itemcard__foot'), artTop: row('.bha-itemcard__art'), cut, over,
  };
});
(async () => {
  const srv = await startServer();
  const browser = await chromium.launch();
  const errors = [];
  const runs = {};
  const run = async (c) => {
    const ctx = await browser.newContext({ viewport: { width: 844, height: 390 }, deviceScaleFactor: 1 });
    const page = await ctx.newPage();
    page.on('pageerror', (e) => errors.push(`${c.key}: ${e.message}`));
    const r = (runs[c.key] = {});
    const shot = (n) => page.screenshot({ path: path.join(OUT, `${c.key}-${n}.png`) });
    const act = (a) => page.locator(`.bha-eqfoot [data-act="${a}"]`).click().then(() => wait(250));
    const card = (id) => page.locator(`[data-item="${id}"]`).click().then(() => wait(250));
    const slot = (i) => page.locator(`.bha-blkslot[data-slot="${i}"]`).click().then(() => wait(250));
    try {
      await page.goto(`${srv.url}?test=1`);
      await seed(page, c);
      await go(page, srv.url); await wait(2600); // 시작 알림이 사라진 뒤
      r.start = await look(page);
      await shot('1');
      if (c.play) {
        const n = await page.locator('.bha-blkslot--main[data-kind="main"]').count(); // 메인이 있으면 서브 칸 번호가 1부터
        const ids = ['boss-forest-lord', 't-water-c', 't-poison'];
        await card(ids[0]); r.pick = await look(page); await shot('2-pick');
        await act('equip'); r.wear = (await look(page)).slots;
        await slot(n + 1); await card(ids[1]); await act('equip');
        await slot(n); await card(ids[2]); await act('equip'); r.swap = (await look(page)).slots;
        await act('detail'); r.detail = await page.locator('.bha-itemdialog').innerText(); await shot('3-detail');
        r.noOff = !/해제|다른 칸으로/.test(r.detail);
        await page.keyboard.press('Escape'); await wait(250);
        const from = await page.locator(`.bha-blkslot[data-slot="${n}"]`).boundingBox(), to = await page.locator(`.bha-blkslot[data-slot="${n + 2}"]`).boundingBox(), out = await page.locator('.bha-blkgrid').boundingBox();
        const drag = async (a, b) => { await page.mouse.move(a.x + 40, a.y + 30); await page.mouse.down(); await page.mouse.move(a.x + 60, a.y + 40, { steps: 3 }); await page.mouse.move(b.x + 40, b.y + 30, { steps: 5 }); await page.mouse.up(); await wait(300); };
        await drag(from, to); r.dragMove = (await look(page)).slots;
        await drag(to, out); r.dragOff = (await look(page)).slots;
        r.stays = JSON.stringify(r.dragOff) === JSON.stringify(r.dragMove);
        await slot(n + 1); await card('t-normal-b'); r.normal = await look(page); await shot('5-normal'); if (await page.locator('.bha-eqfoot [data-act="equip"]').isEnabled()) await act('equip'); r.normalOn = (await look(page)).slots;
        if (c.blank) { await slot(n); await card('blank'); r.blankPick = await look(page); await shot('4-blank'); await act('equip'); }
        r.last = (await look(page)).slots;
        await go(page, srv.url); r.reload = (await look(page)).slots;
        const plain = (l) => JSON.stringify(l.map((x) => x.replace('*', '').replace('선택|', ''))); r.kept = plain(r.last) === plain(r.reload); // 고른 칸 표시는 빼고
      } else {
        r.wornBtn = await page.locator('.bha-eqfoot').innerText();
        await card('blank'); r.blank = (await look(page)).foot; await act('detail'); r.detail = await page.locator('.bha-itemdialog').innerText();
        await page.keyboard.press('Escape'); await wait(200);
        const m = page.locator('.bha-blkslot--main'); await m.click(); await wait(200); r.main = await page.locator('.bha-itemdialog').innerText();
      }
    } catch (e) { errors.push(`${c.key}: ${e.message.slice(0, 400)}`); }
    await ctx.close();
  };
  const only = process.env.ONLY?.split(',');
  const list = CASES.filter((c) => !only || only.includes(c.key));
  await run(list[0]); // 첫 접속이 vite 변환을 데운다
  await Promise.all(list.slice(1).map(run));
  await browser.close();
  srv.stop();
  fs.writeFileSync(path.join(require('node:os').tmpdir(), 'block-wear-proof.json'), JSON.stringify(runs, null, 1));
  for (const [k, r] of Object.entries(runs)) {
    const bad = Object.values(r).filter((v) => v?.cards !== undefined && (v.cut.length || v.over.length || v.sizes.length > 1 || v.nameTop.length > 1 || v.footTop.length > 1));
    console.log(k, r.start?.sizes, 'kept' in r ? `새로고침 유지 ${r.kept}` : '', bad.length ? JSON.stringify(bad[0]) : '잘림·넘침·어긋남 0', 'stays' in r ? `해제 없음 ${r.noOff} · 밖으로 끌어도 그대로 ${r.stays}` : '', `빈 서브 칸 ${Object.values(r).flatMap((v) => (Array.isArray(v) ? v : v?.slots ?? [])).filter((x) => /^(basic|empty|null)/.test(x)).length}`);
  }
  console.log(errors);
})();
