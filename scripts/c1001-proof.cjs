// C.1001 고유 블록 새 이름 실측 (GDD 8-7): 844×390 두 종족 — 메인 칸·상세 창·무기 능력·도감 줄·흡수 후보 카드(1·3·4장)와 왼쪽 칸에 이름 27개를 차례로 넣어
// 칸 밖 넘침·'…'·단어 중간 꺾임 0 인지, 뜻 줄 한자가 갈무리11 로 그려지는지. 실행: node scripts/c1001-proof.cjs (SHOT = 저장 폴더)
const path = require('node:path');
const fs = require('node:fs');
const { chromium } = require('playwright');
const { startServer } = require('./c276-proof.cjs');
const { seed, load, SCREENS, wait } = require('./wear-pick-proof.cjs');
const OUT = path.resolve(process.env.SHOT || path.join(__dirname, '../docs/captures/c1001'));
fs.mkdirSync(OUT, { recursive: true });
const FORM = { hollow: 't4:fire:mixed', shinigami: 't4:fire:special' };
let bad = 0;
/** sel 글자를 이름마다 바꿔 넣고 box(칸) 안인지·꺾임을 잰다 */
const fit = (p, fid, where, sel, box, gloss = false) => p.evaluate(async ({ fid, sel, box, gloss }) => {
  const [fb, ev, art] = await Promise.all([import('/src/engine/evolution/formBlock.ts'), import('/src/data/evolution/index.ts'), import('/src/ui/blockArt.ts')]);
  await document.fonts.ready;
  const n = [...document.querySelectorAll(sel)].filter((e) => e.getClientRects().length).at(-1); if (!n) return { out: ['자리 없음 ' + sel] };
  const keep = [...n.childNodes].filter((c) => c.nodeType !== 3), was = n.lastChild.textContent, out = []; let lines = 0, count = 0;
  const g = gloss ? n.parentElement.querySelector('.bha-gloss') : null, gWas = g?.textContent;
  for (const f of ev.FORM_TABLE.filter((x) => x.tier === 4 && !x.retired)) {
    const id = fb.formMainTraitId(f.id, fid), name = fb.blockDisplayName(fid, id, f.id), t = document.createTextNode(name);
    n.replaceChildren(...keep, t); count++;
    if (g) g.textContent = art.blockGlossText({ id: fid }, id, f.id);
    const R = n.closest(box).getBoundingClientRect(), r = document.createRange();
    let off = 0;
    for (const w of name.split(' ')) { r.setStart(t, off); r.setEnd(t, off + w.length); const tops = new Set([...r.getClientRects()].map((x) => Math.round(x.top))); if (tops.size > 1) out.push(`${name}: '${w}' 중간 꺾임`); off += w.length + 1; }
    r.selectNodeContents(t); const rs = [...r.getClientRects()]; lines = Math.max(lines, new Set(rs.map((x) => Math.round(x.top))).size);
    for (const x of [...rs, ...(g ? g.getClientRects() : [])]) if (x.left < R.left - .6 || x.right > R.right + .6 || x.top < R.top - 1 || x.bottom > R.bottom + 1) { out.push(`${name}: 칸 밖`); break; }
    if (n.scrollWidth > n.clientWidth + 1 && getComputedStyle(n).overflow !== 'visible') out.push(`${name}: 잘림`);
    if (n.scrollHeight > n.clientHeight + 2 && getComputedStyle(n).overflow !== 'visible') out.push(`${name}: 세로 잘림`);
  }
  if (n.closest(box).scrollHeight > n.closest(box).clientHeight + 1 && getComputedStyle(n.closest(box)).overflowY === 'hidden') out.push('칸 안 세로 넘침');
  n.replaceChildren(...keep, document.createTextNode(was)); if (g) g.textContent = gWas;
  return { count, lines, box: Math.round(n.closest(box).getBoundingClientRect().width), font: g ? getComputedStyle(g).fontFamily.split(',')[0] + getComputedStyle(g).fontWeight + '/' + getComputedStyle(g).fontSize : undefined, out };
}, { fid, sel, box, gloss }).then((r) => { if (r.out.length) bad++; console.log(fid, where, JSON.stringify(r)); });
const wear = async (b, url, fid) => {
  const p = await b.newPage({ viewport: { width: 844, height: 390 } });
  p.on('pageerror', (e) => { bad++; console.log(fid, e.message); });
  await seed(p, url, fid);
  await p.evaluate(async ({ fid, form }) => {
    const [sl, tm, ab, kit] = await Promise.all(['/src/saveSlots.ts', '/src/engine/testMode.ts', '/src/engine/absorb/index.ts', '/src/game/kit.ts'].map((x) => import(x)));
    const st = tm.testStorage(localStorage), s = tm.newTestSave(fid, Date.now()); s.name = '검수'; s.gender = 'male'; s.help.tutorialSeen = true;
    for (const k of Object.keys(s.help.guides || {})) s.help.guides[k] = 'done';
    tm.setForm(s, form); s.build = ab.newBuild(); kit.syncTrackFormMain(s); for (const id of ['t-water-a', 't-earth-b', 'boss-sand-maw']) ab.gainTrait(s.build, id);
    sl.writeSlotSave(st, s, 1); sl.touchSlot(st, 1, Date.now());
  }, { fid, form: FORM[fid] });
  await load(p, url); await SCREENS.gear.open(p);
  await p.locator('.bha-chest-page [role="tab"][data-tab="slots"]').first().click(); await wait(700);
  await fit(p, fid, '메인 칸', '.bha-blkslot--main > .bha-eqslot__name', '.bha-blkslot--main');
  await p.locator('.bha-blkslot--main').click(); await wait(400);
  await fit(p, fid, '블록 상세', '.bha-itemdialog .bha-itemmodal__name', '.bha-itemmodal', true);
  if (fid === 'hollow') await p.screenshot({ path: path.join(OUT, `${fid}-detail.png`) });
  // 무기 능력 칸
  await p.keyboard.press('Escape'); await wait(300);
  await p.locator('.bha-chest-page [role="tab"][data-tab="weapon"]').first().click(); await wait(900);
  await fit(p, fid, '무기 능력', '.bha-ownblk__cell:first-child .bha-ownblk__text > b', '.bha-wpability', true);
  await p.screenshot({ path: path.join(OUT, `${fid}-weapon.png`) });
  await p.close();
};
const absorb = async (b, url, fid) => {
  const p = await b.newPage({ viewport: { width: 844, height: 390 } });
  p.on('pageerror', (e) => { bad++; console.log(fid, e.message); });
  await p.goto(url); await p.getByRole('button', { name: '새로 시작' }).waitFor({ timeout: 20000 }); await wait(500);
  for (const extra of [[], ['boss-sand-maw', 't-water-b'], ['boss-sand-maw', 't-water-b', 't-earth-c']]) {
    await p.evaluate(async ({ fid, form, extra }) => {
      const [x, g, ab, en, rng, F, V, fb, th] = await Promise.all(['/src/engine/expedition/index.ts', '/src/game.ts', '/src/engine/absorb/index.ts', '/src/data/enemies/index.ts', '/src/engine/rng.ts', '/src/data/factions/index.ts', '/src/ui/absorbView.ts', '/src/engine/evolution/formBlock.ts', '/src/ui/bha/theme.ts'].map((q) => import(q)));
      const s = g.newSaveData(fid, Date.now()); s.evolution.tierIndex = 3; s.evolution.formId = form; fb.syncFormMain(s.build, form, fid);
      const main = fb.formMainTraitId(form, fid);
      const exp = x.createExpedition({ factionId: fid, seed: 5, hunger: 80, condition: 90, risk: 20, deck: [], build: s.build, evolution: s.evolution });
      const foe = en.ENEMIES.find((e) => e.class !== 'elite' && !e.id.startsWith('test'));
      exp.absorbOffer = ab.buildOffer(rng.createRng(3), foe, exp.build, { status: 'won', finisher: null, chain3Count: 0, weakChain3Count: 0 });
      exp.absorbOffer.candidates = [main, ...extra]; exp.phase = 'absorb'; th.applyTheme(F.getFaction(fid));
      const lcd = document.querySelector('.bha-lcd') ?? document.body;
      V.absorbView(lcd.querySelector('.bha-lcd__view') ?? lcd, F.getFaction(fid), exp, () => {});
    }, { fid, form: FORM[fid], extra });
    if (process.env.DEBUG) await p.screenshot({ path: path.join(OUT, `dbg-${fid}-${extra.length}.png`) });
    await p.locator('.bha-absorb__left .bha-slot__name').first().waitFor({ timeout: 5000 }).catch(() => {});
    await fit(p, fid, `흡수 왼쪽 칸(후보 ${extra.length + 1})`, '.bha-absorb__left .bha-slot:first-child .bha-slot__name', '.bha-slot');
    await p.locator('[data-absorb-go]').first().click({ timeout: 5000 }); await p.locator('.bha-cand--card').first().waitFor({ timeout: 5000 }); await wait(250);
    await p.evaluate(() => { const c = document.querySelector('.bha-cand--card'); c.dataset.own = '1'; });
    await fit(p, fid, `흡수 카드 ${extra.length + 1}장`, '.bha-cand--card[data-own] .bha-cand__name', '.bha-cand--card');
    if (extra.length === 3 && fid === 'hollow') await p.screenshot({ path: path.join(OUT, 'hollow-absorb4.png') });
  }
  await p.close();
};
(async () => {
  const srv = await startServer(), b = await chromium.launch();
  await Promise.all(['hollow', 'shinigami'].flatMap((f) => [wear, absorb].map((fn) => fn(b, srv.url, f).catch((e) => { bad++; console.log(f, fn.name, String(e.stack).slice(0, 500)); }))));
  await b.close(); srv.stop();
  console.log(bad ? `문제 ${bad}` : '문제 0');
})();
