// 착용 칸 고르기·카드 비교 실측 (GDD 9-3): 844×390 호로·사신, 장비·각인·펫 — 칸 누르기 → 강조·카드 수치 → 비교 창 → 카드 [착용] → 해제 → 새로고침 뒤 유지
// 실행: node scripts/wear-pick-proof.cjs <저장 폴더> — 화면마다 open·slot2·detail·compare·worn 캡처 + proof.json (before = 칸 고르기 전 화면과 견줄 때)
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('playwright');
const { startServer } = require('./c276-proof.cjs');
const OUT = path.resolve(process.argv[2] || 'docs/captures/wear-pick');
const BEFORE = process.argv[3] === 'before';
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

async function load(page, url) {
  await page.goto(`${url}?test=1`);
  await page.getByRole('button', { name: '이어하기' }).click({ timeout: 20000 });
  await page.locator('.bha-room__hudname').waitFor({ timeout: 15000 }); await wait(4500); // 켤 때 뜨는 알림이 사라진 뒤
  for (let i = 0; i < 4 && (await page.locator('[data-dev-layer], .bha-tut').count()); i++) { await page.keyboard.press('Escape'); await wait(250); }
}
async function seed(page, url, faction) {
  await page.goto(`${url}?test=1`);
  await page.evaluate(async (faction) => {
    localStorage.clear();
    const g = await import('/src/game.ts'), tut = await import('/src/engine/tutorial.ts'), tm = await import('/src/engine/testMode.ts'), slots = await import('/src/saveSlots.ts');
    const gear = await import('/src/engine/gear.ts'), pet = await import('/src/engine/pet.ts');
    const store = tm.testStorage(localStorage), now = Date.now();
    const s = g.newSaveData(faction, now); s.name = '백련'; s.gender = 'male'; s.help.tutorialSeen = true;
    for (const id of tut.GUIDE_IDS) s.help.guides[id] = 'done';
    s.nest.hunger = 30; s.nest.condition = 90; tm.fillAllUnlocked(s);
    let n = 7; const rand = () => (n = (n * 16807) % 2147483647) / 2147483647;
    const G = s.shared.gear; G.items = []; for (const k of Object.keys(G.equipped)) G.equipped[k] = null;
    const add = (o) => gear.grantGear(G, gear.rollGear({ star: 3, ...o }, rand), now);
    const a = add({ kind: 'armor', grade: 'rare', opt: 'def' });
    const x = add({ kind: 'accessory', grade: 'normal', opt: 'atk' }), y = add({ kind: 'accessory', grade: 'epic', epicAccessory: true, opt: 'atk' });
    add({ kind: 'armor', grade: 'legendary', legend: 'lg-ouken' }); add({ kind: 'armor', grade: 'normal', opt: 'hp' });
    add({ kind: 'accessory', grade: 'legendary', legend: 'lg-super-armband' }); add({ kind: 'accessory', grade: 'epic', epicAccessory: true, opt: 'hp' }); add({ kind: 'accessory', grade: 'epic', epicAccessory: true, opt: 'aspd' }); add({ kind: 'accessory', grade: 'normal', opt: 'atk' }); add({ kind: 'accessory', grade: 'normal', opt: 'def' });
    gear.equipGear(G, a.uid); gear.equipGear(G, x.uid, 'acc1'); gear.equipGear(G, y.uid, 'acc2');
    s.weapon.engraves = ['eg:atk:normal', 'eg:atk:epic:2', null];
    s.shared.engraves = { 'eg:atk:legendary:3': 1, 'eg:atk:rare': 2, 'eg:hp:epic': 1, 'eg:aspd:rare:1': 2, 'eg:blockShare:epic': 1, 'eg:def:normal': 3 };
    const ps = s.shared.pets, id = Object.keys(ps.owned)[0]; ps.active = id;
    const kinds = (await import('/src/engine/pet.ts')).PET_TRAIT_KINDS;
    ps.traits = kinds.slice(0, 16).concat(kinds.slice(-6)).map((kind, i) => ({ uid: `tt${i}`, kind, plus: i % 3 }));
    ps.owned[id].slots = ['tt0', 'tt5', null];
    s.shared.tradeCoins = 50000; s.shared.refineStones = 500;
    slots.writeSlotSave(store, s, 1); slots.touchSlot(store, 1, now);
  }, faction);
  await load(page, url);
}
const openGearTab = async (page) => {
  await page.getByRole('button', { name: '가방' }).first().click({ timeout: 4000 }); await wait(600);
  await page.locator('.bha-chest-page [role="tab"][data-tab="gear"]').first().click().catch(() => {}); await wait(900);
};
const SCREENS = {
  gear: { open: openGearTab, slots: ['acc1', 'acc2', 'acc3'] },
  engrave: { open: async (page) => {
    await openGearTab(page); await page.locator('.bha-chest-page [role="tab"][data-tab="weapon"]').first().click(); await wait(700);
    await page.locator('[data-part="engrave"][data-engraves]').first().click(); await wait(900);
  }, slots: ['engrave0', 'engrave1', 'engrave2'] },
  pet: { open: async (page) => {
    await openGearTab(page); await page.locator('.bha-eqslot[data-slot="pet"]').click(); await wait(500);
    await page.locator('.bha-eqright .bha-itemcard.is-worn').first().click(); await wait(900);
  }, slots: ['trait0', 'trait1', 'trait2'] },
};
const state = (page) => page.evaluate(() => {
  const root = [...document.querySelectorAll('.bha-equip-page')].at(-1);
  const over = [...root.querySelectorAll('.bha-itemcard, .bha-eqslot, .bha-eqright__head')].flatMap((c) => {
    const r = c.getBoundingClientRect();
    return [...c.querySelectorAll('.bha-itemcard__name, .bha-itemcard__art, .bha-eqslot__name, .bha-itemcard__art > *')].filter((x) => { const q = x.getBoundingClientRect(); return q.bottom > r.bottom + 1 || q.right > r.right + 1 || q.left < r.left - 1; }).map((x) => `${c.dataset.item ?? c.dataset.slot}:${x.className}`);
  });
  const small = [...root.querySelectorAll('.bha-itemcard__art')].map((a) => [a.closest('[data-item]').dataset.item, Math.round(a.getBoundingClientRect().height), a.scrollHeight - a.clientHeight]);
  return {
    on: [...root.querySelectorAll('.bha-eqslot.is-on')].map((b) => b.dataset.slot),
    head: root.querySelector('.bha-eqright__head')?.textContent ?? null,
    slots: Object.fromEntries([...root.querySelectorAll('.bha-eqslot')].map((b) => [b.dataset.slot, b.getAttribute('aria-label')])),
    power: Object.fromEntries([...root.querySelectorAll('.bha-itemcard')].map((c) => [c.dataset.item, `${c.querySelector('.bha-itemcard__name')?.textContent} ${c.querySelector('.bha-itemcard__power')?.textContent ?? ''}`.trim()])),
    over, artMin: Math.min(...small.map((x) => x[1])), artCut: small.filter((x) => x[2] > 1).map((x) => x[0]),
  };
});
const dialog = (page) => page.evaluate(() => {
  const d = [...document.querySelectorAll('.bha-itemdialog')].at(-1); if (!d) return null;
  const w = innerWidth, hh = innerHeight;
  return { id: d.dataset.itemDialog, text: d.querySelector('.bha-itemmodal__body').innerText.replace(/\n+/g, ' | ').slice(0, 400), vs: d.querySelector('[data-wear-vs]')?.textContent ?? null,
    btns: [...d.querySelectorAll('.bha-itemmodal__acts button')].map((b) => { const r = b.getBoundingClientRect(); return `${b.textContent.trim()}${b.classList.contains('is-disabled') ? '(흐림)' : ''}${r.left < 0 || r.right > w || r.bottom > hh || r.top < 0 || b.scrollWidth > b.clientWidth + 1 ? '(잘림!)' : ''}`; }) };
});
module.exports = { seed, load, SCREENS, state, dialog, wait };

if (require.main === module) (async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const srv = await startServer(), browser = await chromium.launch(), log = { errors: [] };
  try {
    // 여섯 화면(종족 2 × 화면 3)은 서로 독립 — 저장소가 섞이지 않게 각자 새 브라우저 상황에서 같이 돈다
    const one = async (f, name, sc) => {
      const page = await browser.newPage({ viewport: { width: 844, height: 390 }, deviceScaleFactor: 1 });
      page.on('pageerror', (e) => log.errors.push(`${f} ${name}: ${e.message}`));
      const L = (log[`${f}-${name}`] = {});
      const shot = (n) => page.screenshot({ path: path.join(OUT, `${name}-${n}-${f}.png`) });
      await seed(page, srv.url, f); await sc.open(page);
      L.open = await state(page); await shot('open');
      for (const s of sc.slots) {
        await page.locator(`.bha-eqslot[data-slot="${s}"]`).last().click(); await wait(400);
        const st = await state(page); L[s] = { on: st.on, head: st.head, power: st.power, over: st.over, artMin: st.artMin, artCut: st.artCut };
        if (s === sc.slots[1]) await shot('slot2');
      }
      if (!BEFORE) {
        const s = sc.slots[1]; await page.locator(`.bha-eqslot[data-slot="${s}"]`).last().click(); await wait(400);
      }
      const cards = page.locator('.bha-itemgrid--equip').last().locator('.bha-itemcard:not(.is-worn)');
      const id = await cards.first().getAttribute('data-item');
      await cards.first().click(); await wait(600);
      L.detail = await dialog(page); await shot('detail');
      const cmp = page.locator('.bha-itemdialog [data-act="compare"]');
      if (await cmp.count()) { await cmp.click(); await wait(500); L.compare = await dialog(page); await shot('compare'); await page.keyboard.press('Escape'); await wait(300); }
      if (!BEFORE) {
        await page.locator('.bha-itemdialog [data-act="equip"]').last().click(); await wait(600);
        L.worn = { id, ...(await state(page)), pick: await page.locator('[data-slot-pick]').count(), dialog: await dialog(page) }; await shot('worn');
        await page.waitForTimeout(500); await load(page, srv.url); await sc.open(page);
        L.reload = (await state(page)).slots;
        await page.locator('.bha-itemgrid--equip').last().locator('.bha-itemcard.is-worn').last().click(); await wait(400);
        L.wornDetail = await dialog(page);
        await page.locator('.bha-itemdialog [data-act="unequip"]').last().click(); await wait(500);
        L.off = (await state(page)).slots;
      }
      await page.close();
    };
    await Promise.all(['hollow', 'shinigami'].flatMap((f) => Object.entries(SCREENS).map(([name, sc]) => one(f, name, sc).catch((e) => log.errors.push(`${f} ${name}: ${e.message.slice(0, 400)}`)))));
  } finally { fs.writeFileSync(path.join(OUT, 'proof.json'), JSON.stringify(log, null, 1)); await browser.close(); srv.stop(); }
  if (log.errors.length) console.log(log.errors);
})();
