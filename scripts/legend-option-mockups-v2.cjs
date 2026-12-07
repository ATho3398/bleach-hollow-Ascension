// 전설 장비 공통 효과 3줄 [변환][세공][강화] 상세 창 3안 목업 v2 (마스터 2026-12-07 정정 — 줄마다 범위 글 삭제 · [효과 상세정보] 버튼 하나 · 옛 '강화 +1' 버튼 뺌. 사용자 "그냥 효과 상세정보 하나 버드ㅡㄴ 만들어서 그거 누르면 공통 효과들 뭐있고, 수치는 몇부터 몇까지 뜨는지를 써놓으면 되잔으아") — 실제 상세 창을 연 뒤 내용만 바꿈, 값은 예시 · 기반 C.663 (GDD 9-2·5-3 v6.390 대장장이): 1배 PC 844×390.
// 주의: 공통 효과 상세정보 창은 엔진 브랜치(claude/legend-opts-engine)의 legendOptRange·legendOptPool 을 쓴다 — 그 브랜치에서 실행
// 01 대장장이 잠김 · 02 열림(호로·사신) · 03 제작 미리 보기 · 04 소모품 제작 · 05 가방 전설 강화 재료 · 06/07 장비 상점 [장비]/[장신구]
// 실행: node scripts/c663-proof.cjs [저장 폴더]
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('playwright');
const { startServer } = require('./c276-proof.cjs');

const OUT = path.resolve(process.argv[2] || path.join(__dirname, '..', 'docs/captures/legend-option-mockups/v2'));
const PC = { viewport: { width: 844, height: 390 }, deviceScaleFactor: 1 };
const PHONE = { viewport: { width: 796, height: 384 }, deviceScaleFactor: 1, isMobile: true, hasTouch: true };
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

async function seed(page, url, factionId, opt = {}) {
  await page.goto(`${url}?test=1`);
  await page.evaluate(() => localStorage.clear());
  await page.evaluate(async ({ factionId, opt }) => {
    const tm = await import('/src/engine/testMode.ts');
    const slots = await import('/src/saveSlots.ts');
    const gear = await import('/src/engine/gear.ts');
    const store = tm.testStorage(localStorage);
    const now = Date.now();
    const s = tm.newTestSave(factionId, now);
    s.name = '시험';
    s.gender = 'male';
    s.help.tutorialSeen = true;
    tm.setForm(s, factionId === 'shinigami' ? 't4:water:physical' : 't4:blood:physical', now);
    if (opt.ascended) { s.evolution.ascended = true; s.shared.unlocks.smith = now; s.shared.unlocks.accessory = now; } else { delete s.shared.unlocks.smith; }
    if (opt.mats) for (const m of ['mat-amber', 'mat-glue', 'mat-dye', 'mat-abrasive', 'mat-gem-shiny', 'mat-metal-light']) s.shared.items[m] = 30;
    let k = 0;
    const rand = () => [0.31, 0.62, 0.15, 0.87, 0.44][k++ % 5];
    const add = (o) => gear.grantGear(s.shared.gear, gear.rollGear(o, rand), now);
    const armor = add({ kind: 'armor', grade: 'epic', star: 4, opt: 'dodge' });
    add({ kind: 'armor', grade: 'rare', star: 4, opt: 'both' });
    add({ kind: 'armor', grade: 'normal', star: 3, opt: 'def' });
    const fire = add({ kind: 'accessory', grade: 'normal', star: 4, opt: 'el:fire' });
    const block = add({ kind: 'accessory', grade: 'epic', star: 4, opt: 'block', epicAccessory: true });
    add({ kind: 'accessory', grade: 'normal', star: 4, opt: 'allStat' });
    const lg = add({ kind: 'accessory', grade: 'legendary', star: 4, legend: 'lg-substitute-badge' });
    lg.plus = 2;
    add({ kind: 'armor', grade: 'legendary', star: 4, legend: 'lg-onmitsu-gaiters' });
    gear.equipGear(s.shared.gear, armor.uid);
    gear.equipGear(s.shared.gear, fire.uid, 'acc1');
    gear.equipGear(s.shared.gear, block.uid, 'acc2');
    gear.equipGear(s.shared.gear, lg.uid, 'acc3');
    slots.writeSlotSave(store, s, 1);
    slots.touchSlot(store, 1, now);
    window.__uids = { armor: armor.uid, fire: fire.uid, lg: lg.uid };
  }, { factionId, opt });
  await page.goto(`${url}?test=1`);
  await wait(1500);
  const cont = page.getByRole('button', { name: '이어하기' });
  if (await cont.count()) await cont.click({ timeout: 5000 });
  await wait(2500);
  for (let i = 0; i < 4; i++) await page.getByRole('button', { name: /^(확인|닫기|건너뛰기)$/ }).first().click({ timeout: 300 }).catch(() => {});
}

async function openEquip(page) {
  await page.getByRole('button', { name: '가방' }).first().click({ timeout: 4000 });
  await wait(700);
  await page.locator('.bha-chest-page .bha-lcdpage__aside [role="tab"]', { hasText: '장비' }).first().click();
  await wait(700);
}

async function mock(page, v) {
  await page.evaluate(async (v) => {
    const { icon } = await import('/src/ui/bha/dom.ts').catch(() => ({}));
    const layer = document.querySelector('.bha-itemdialog');
    const modal = layer.querySelector('.bha-itemmodal');
    const right = modal.querySelector('.bha-itemmodal__right');
    const acts = modal.querySelector('.bha-itemmodal__actions, .bha-win-foot');
    modal.style.width = 'min(800px, 98%)'; modal.style.height = 'min(372px, 100%)';
    const mk = (tag, style, text, cls) => { const e = document.createElement(tag); if (style) e.style.cssText = style; if (text != null) e.textContent = text; if (cls) e.className = cls; return e; };
    const G = { normal: 'var(--bha-text-2)', rare: 'var(--bha-heal)', epic: 'var(--bha-seal)', legendary: 'var(--bha-rare)' };
    const L = [
      { name: '체력', val: '+212', base: '+188', range: '120 ~ 280', grade: 'legendary', up: 3, cut: '노멀 120~184 · 레어 184~232 · 영웅 232~264 · 전설 264~280' },
      { name: '회피', val: '+2.6%', base: '+2.6%', range: '1.2% ~ 2.8%', grade: 'epic', up: 0, cut: '노멀 1.2~1.84 · 레어 1.84~2.32 · 영웅 2.32~2.64 · 전설 2.64~2.8%' },
      { name: '받는 피해', val: '−2.3%', base: '−2.2%', range: '1.8% ~ 4.2%', grade: 'normal', up: 1, cut: '노멀 1.8~2.76 · 레어 2.76~3.48 · 영웅 3.48~3.96 · 전설 3.96~4.2%' },
    ];
    const cost = { conv: '재료 2종×2 · 골드 300', refine: '재료 2종×2 · 골드 300', up: '재료 2종×2 · 골드 400' };
    const btn = (t, kind = 'ghost', small = true) => mk('button', small ? 'min-height:0;height:28px;padding:0 var(--bha-sp-3);font-size:var(--bha-fs-xs);flex:none;' : 'flex:1 1 0;min-height:0;', t, `bha-btn bha-btn--${kind}`);
    const infoBtn = (style = '') => { const b = mk('button', `min-height:0;height:28px;padding:0 var(--bha-sp-4);font-size:var(--bha-fs-xs);flex:none;${style}`, 'ⓘ 효과 상세정보', 'bha-btn bha-btn--ghost'); b.dataset.optInfo = ''; return b; };
    const uniq = () => { const b = mk('div', 'display:flex;flex-direction:column;gap:2px;padding:var(--bha-sp-2) var(--bha-sp-3);border-radius:var(--bha-r-sm);background:var(--bha-bg-1);box-shadow:0 0 0 1px var(--bha-rare);'); b.append(mk('small', 'color:var(--bha-rare);font-size:var(--bha-fs-xs);font-weight:var(--bha-fw-bold);', '고유 효과'), mk('span', 'font-size:var(--bha-fs-sm);color:var(--bha-text-2);', '준비 중 (사용자 설계)')); return b; };
    const head = mk('small', 'color:var(--bha-text-2);font-size:var(--bha-fs-xs);', '전설 방어구 · ★4 · 대장장이 재료: 가벼운 가죽 12 · 부드러운 가죽 9 · 질긴 가죽 7 · 질긴 실 15 · 골드 5051');
    const wrap = mk('div', `display:flex;flex-direction:column;gap:var(--bha-sp-${v === 1 ? 2 : 3});height:100%;min-height:0;`);
    if (v === 1) {
      // ① 줄 목록형: 고유 효과 위 · 공통 효과 3행(등급색 테두리 칸 + 값 + 강화 +n + ⓘ) · 행 끝에 [변환][세공][강화]
      const h1 = mk('div', 'display:flex;align-items:center;justify-content:space-between;'); h1.append(mk('b', 'font-size:var(--bha-fs-xs);color:var(--bha-text-2);', '공통 효과 3줄'), infoBtn());
      wrap.append(head, uniq(), h1);
      for (const l of L) {
        const r = mk('div', `display:flex;align-items:center;gap:var(--bha-sp-3);padding:var(--bha-sp-1) var(--bha-sp-3);border-radius:var(--bha-r-sm);background:var(--bha-bg-1);box-shadow:inset 3px 0 0 ${G[l.grade]},0 0 0 1px var(--bha-line-1);`);
        r.append(mk('b', `flex:0 0 72px;font-size:var(--bha-fs-sm);color:${G[l.grade]};`, l.name), mk('b', `flex:0 0 64px;font-family:var(--bha-font-num);color:${G[l.grade]};`, l.val), mk('small', 'flex:0 0 80px;white-space:nowrap;color:var(--bha-text-2);font-size:var(--bha-fs-xs);', `강화 +${l.up}/10`), mk('span', 'flex:1 1 auto;'));
        r.append(btn('변환'), btn('세공'), btn(`강화`, 'primary'));
        wrap.append(r);
      }
    } else if (v === 2) {
      // ② 카드 3열: 줄마다 카드(이름 · 큰 값 등급색 · 강화 +n · 범위) + 카드 아래 버튼 3개
      const h2 = mk('div', 'display:flex;align-items:center;gap:var(--bha-sp-3);'); const u2 = uniq(); u2.style.flex = '1 1 auto'; h2.append(u2, infoBtn('height:40px;'));
      wrap.append(head, h2);
      const row = mk('div', 'display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:var(--bha-sp-3);flex:1 1 auto;min-height:0;');
      for (const l of L) {
        const c = mk('div', `display:flex;flex-direction:column;gap:var(--bha-sp-1);padding:var(--bha-sp-3);border-radius:var(--bha-r-sm);background:var(--bha-bg-1);box-shadow:0 0 0 1px ${G[l.grade]},inset 0 1px 0 var(--bha-hi);min-width:0;`);
        const top = mk('div', 'display:flex;justify-content:space-between;align-items:baseline;');
        top.append(mk('b', `font-size:var(--bha-fs-sm);`, l.name), mk('small', 'color:var(--bha-text-2);font-size:var(--bha-fs-xs);', `+${l.up}/10`));
        c.append(top, mk('b', `font-family:var(--bha-font-num);font-size:var(--bha-fs-lg);color:${G[l.grade]};`, l.val));
        const bs = mk('div', 'display:flex;gap:var(--bha-sp-1);margin-top:auto;');
        for (const [t, k] of [['변환', 'ghost'], ['세공', 'ghost'], ['강화', 'primary']]) { const b = btn(t, k); b.style.flex = '1 1 0'; b.style.padding = '0'; bs.append(b); }
        c.append(bs); row.append(c);
      }
      wrap.append(row);
    } else {
      // ③ 고르고 다루기: 왼쪽 = 고유 효과 + 공통 효과 3줄(누르면 고름, 등급색) / 오른쪽 = 고른 줄 상세(범위·색 구간 막대) + 큰 버튼 3개(비용 같이)
      wrap.append(head);
      const grid = mk('div', 'display:grid;grid-template-columns:5fr 6fr;gap:var(--bha-sp-4);flex:1 1 auto;min-height:0;');
      const left = mk('div', 'display:flex;flex-direction:column;gap:var(--bha-sp-2);min-width:0;');
      left.append(uniq());
      L.forEach((l, i) => {
        const r = mk('button', `display:flex;align-items:center;gap:var(--bha-sp-3);padding:var(--bha-sp-2) var(--bha-sp-3);border:0;border-radius:var(--bha-r-sm);background:${i === 0 ? 'var(--bha-bg-3)' : 'var(--bha-bg-1)'};box-shadow:0 0 0 ${i === 0 ? 2 : 1}px ${i === 0 ? 'var(--bha-accent)' : 'var(--bha-line-1)'},inset 3px 0 0 ${G[l.grade]};color:var(--bha-text-1);font:inherit;text-align:left;`);
        r.append(mk('b', `flex:1 1 auto;font-size:var(--bha-fs-sm);color:${G[l.grade]};`, l.name), mk('b', `font-family:var(--bha-font-num);color:${G[l.grade]};`, l.val), mk('small', 'flex:0 0 40px;text-align:right;color:var(--bha-text-2);font-size:var(--bha-fs-xs);', `+${l.up}`));
        left.append(r);
      });
      left.append(infoBtn('align-self:flex-start;margin-top:auto;'));
      const l = L[0];
      const det = mk('div', 'display:flex;flex-direction:column;gap:var(--bha-sp-2);padding:var(--bha-sp-3);border-radius:var(--bha-r-sm);background:var(--bha-bg-1);box-shadow:0 0 0 1px var(--bha-line-1);min-width:0;');
      det.append(mk('b', `font-size:var(--bha-fs-sm);`, `공통 효과 1 · ${l.name} ${l.val}`), mk('small', 'color:var(--bha-text-2);font-size:var(--bha-fs-xs);', `세공 값(색 = 범위 안 위치) × 강화 +${l.up} (×1.05씩)`));
      const bar = mk('div', 'position:relative;display:grid;grid-template-columns:40fr 30fr 20fr 10fr;height:10px;border-radius:1px;overflow:visible;');
      for (const g of ['normal', 'rare', 'epic', 'legendary']) bar.append(mk('i', `background:${G[g]};opacity:.75;`));
      bar.append(mk('b', 'position:absolute;top:-3px;bottom:-3px;left:85%;width:2px;background:var(--bha-text-1);'));
      det.append(bar);
      const bs = mk('div', 'display:flex;flex-direction:column;gap:var(--bha-sp-2);margin-top:auto;');
      for (const [t, c, k] of [['변환 — 다른 효과로', cost.conv + ' · 강화 0으로', 'ghost'], ['세공 — 기본 수치 다시', cost.refine, 'ghost'], ['강화 +4', cost.up, 'primary']]) {
        const b = mk('button', 'display:flex;justify-content:space-between;align-items:center;min-height:0;height:30px;padding:0 var(--bha-sp-3);font-size:var(--bha-fs-xs);', null, `bha-btn bha-btn--${k}`);
        b.append(mk('b', '', t), mk('small', 'opacity:.8;', c)); bs.append(b);
      }
      det.append(bs);
      grid.append(left, det);
      wrap.append(grid);
    }
    right.replaceChildren(wrap);
    right.style.cssText = 'flex:1 1 auto;min-height:0;display:flex;flex-direction:column;';
    modal.querySelectorAll('.bha-itemmodal__art').forEach((e) => { e.style.display = 'none'; });
    modal.querySelectorAll('.bha-itemmodal__acts button').forEach((b) => { if (/^(강화|최대 강화)/.test(b.textContent.trim())) b.remove(); });
    const acts2 = modal.querySelector('.bha-itemmodal__acts'); if (acts2) acts2.dataset.n = String(acts2.querySelectorAll('button').length);
  }, v);
  await wait(400);
}

async function infoWindow(page) {
  await page.evaluate(async () => {
    const gear = await import('/src/engine/gear.ts');
    const inv = await import('/src/inventory.ts');
    const { itemDialog } = await import('/src/ui/bha/itemUi.ts');
    const { icon } = await import('/src/ui/bha/dom.ts');
    const mk = (tag, style, text) => { const e = document.createElement(tag); if (style) e.style.cssText = style; if (text != null) e.textContent = text; return e; };
    const star = 4;
    const name = (kind, key) => inv.gearLinesText(gear.legendOptRange(kind, star, key).max, { id: 'hollow' }).replace(/ [+−][\d.]+%?p?/g, '').split(' · ')[0];
    const val = (lines) => inv.gearLinesText(lines, { id: 'hollow' }).replace(/^.*? (?=[+−])/, '').split(' · ')[0];
    const sect = (title, kind) => {
      const box = mk('div', 'display:flex;flex-direction:column;gap:var(--bha-sp-1);min-width:0;');
      box.append(mk('b', 'font-size:var(--bha-fs-xs);color:var(--bha-text-2);', title));
      const g = mk('div', `display:grid;grid-template-columns:repeat(${kind === 'armor' ? 1 : 2},minmax(0,1fr));gap:0 var(--bha-sp-5);`);
      for (const key of gear.legendOptPool(kind)) {
        const r = gear.legendOptRange(kind, star, key);
        const row = mk('div', 'display:flex;justify-content:space-between;gap:var(--bha-sp-3);padding:1px 0;border-bottom:1px solid var(--bha-line-1);font-size:var(--bha-fs-xs);');
        row.append(mk('span', 'color:var(--bha-text-2);white-space:nowrap;', key === 'allStat' ? '올스탯(5종 각각)' : name(kind, key)), mk('b', 'font-family:var(--bha-font-num);white-space:nowrap;', `${val(r.min)} ~ ${val(r.max)}`));
        g.append(row);
      }
      box.append(g);
      return box;
    };
    const legendRow = mk('div', 'display:flex;gap:var(--bha-sp-4);font-size:var(--bha-fs-xs);color:var(--bha-text-2);flex-wrap:wrap;');
    for (const [t, c] of [['노멀 하위 40%', 'var(--bha-text-2)'], ['레어 다음 30%', 'var(--bha-heal)'], ['영웅 다음 20%', 'var(--bha-seal)'], ['전설 상위 10%', 'var(--bha-rare)']]) { const x = mk('span', `color:${c};font-weight:var(--bha-fw-bold);`, `■ ${t}`); legendRow.append(x); }
    const top = mk('small', 'font-size:var(--bha-fs-xs);color:var(--bha-text-2);', `★${star} 기준 기본 수치 범위(세공으로 뜨는 값, 강화 전). 강화는 단계마다 ×1.05 · 최대 +10. 3줄은 서로 다른 효과`);
    const grid = mk('div', 'display:grid;grid-template-columns:2fr 5fr;gap:var(--bha-sp-5);');
    grid.append(sect('방어구 공통 효과', 'armor'), sect('장신구 공통 효과', 'accessory'));
    const wrap = mk('div', 'display:flex;flex-direction:column;gap:var(--bha-sp-2);');
    wrap.append(top, legendRow, grid);
    itemDialog({ heading: '전설 장비', name: '공통 효과 상세정보', art: (() => { const s = document.createElement('span'); s.append(icon('i-rare')); return s; })(), desc: '', content: [wrap], actions: [], cls: 'bha-petmodal' });
  });
  await wait(500);
}

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const srv = await startServer();
  const browser = await chromium.launch();
  const proof = { shots: [], errors: [], checks: {} };
  const shot = async (page, name) => { await wait(300); await page.screenshot({ path: path.join(OUT, `${name}.png`) }); proof.shots.push(`${name}.png`); };
  try {
    for (const v of [0, 1, 2, 3]) {
      const page = await browser.newPage(PC);
      page.on('pageerror', (e) => proof.errors.push(e.message));
      await seed(page, srv.url, 'hollow', { ascended: true, mats: true });
      await openEquip(page);
      await page.locator('.bha-eqright .bha-itemcard', { hasText: '은밀기동' }).first().click();
      await wait(600);
      if (!v) { await page.close(); continue; }
      await mock(page, v);
      await shot(page, `0${v}-plan-${v}`);
      if (v === 3) { await infoWindow(page); await shot(page, '04-info-window'); }
      await page.close();
    }
  } catch (err) {
    proof.errors.push(String(err).slice(0, 400));
  } finally {
    fs.writeFileSync(path.join(OUT, 'proof.json'), JSON.stringify(proof, null, 2));
    await browser.close();
    srv.stop();
    console.log(JSON.stringify(proof, null, 2));
  }
})();
