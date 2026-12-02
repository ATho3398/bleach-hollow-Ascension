// 기기별 같은 자리 점검 (GDD 14-2 v6.300 ④ '모든 것을 844×390 기기 칸 안 좌표로', C.598):
// Playwright 기기 프리셋(아이폰 2·갤럭시 1·아이패드 1·PC 1920×1080·1366×768 + 세로로 쥔 아이폰)으로 같은 장면
// (방 · 알림 하나 · 확인 창 하나 · 가방 · 무기 탭 · 전투 · 갈래 지도(C.601))을 열고, LCD 안 모든 보이는 요소의 '기기 칸 안 좌표'
// (getBoundingClientRect 를 LCD 왼쪽 위 기준·기기 배율로 나누고, 돌린 기기는 되돌린 값)를 기준 기기(첫 프리셋)와 비교한다.
// ±1px 넘게 다르면 어떤 요소가 어느 기기에서 몇 px 다른지 출력하고 실패(종료 코드 1).
// 같은 컴퓨터의 Chromium 하나로 돌리므로 기기 기본 글꼴 차이는 여기서 안 보인다 — 글꼴은 tests/c593.test.ts 가 서브셋 범위로 따로 본다.
// 실행: npm run ui-audit:devices  [-- --out <폴더>] (UI_AUDIT_URL=<주소> 면 서버를 띄우지 않음, UI_AUDIT_ONLY=iPad,PC 면 기준 + 이름에 그 글이 든 기기만)
const path = require('node:path');
const fs = require('node:fs');
const { chromium, devices } = require('playwright');
const { startServer } = require('../c276-proof.cjs');

const args = process.argv.slice(2);
const outAt = args.indexOf('--out');
const OUT = outAt >= 0 ? path.resolve(args[outAt + 1]) : null;
const TOL = 1;

const pick = (name, extra = {}) => {
  const d = { ...devices[name] };
  delete d.defaultBrowserType; // Chromium 하나로 (자리 계산만 본다)
  return { ...d, ...extra };
};
const PRESETS = [
  ['iPhone 13 가로', pick('iPhone 13 landscape')],
  ['iPhone SE 가로', pick('iPhone SE landscape')],
  ['iPhone 13 세로(돌림)', pick('iPhone 13')],
  ['Galaxy S9+ 가로', pick('Galaxy S9+ landscape')],
  ['iPad 7 가로', pick('iPad (gen 7) landscape')],
  ['PC 1920×1080', { viewport: { width: 1920, height: 1080 }, deviceScaleFactor: 1 }],
  ['PC 1366×768', { viewport: { width: 1366, height: 768 }, deviceScaleFactor: 1 }],
].filter(([n], i) => i === 0 || !process.env.UI_AUDIT_ONLY || process.env.UI_AUDIT_ONLY.split(',').some((q) => n.includes(q))); // UI_AUDIT_ONLY=iPad,PC = 기준 + 그 기기만

// 시간·전투 진행에 따라 바뀌는 것(글 내용이 바뀌는 칸·연출 층·전투 몸)은 비교에서 뺀다 — 자리 규칙이 아니라 시각 차이
const SKIP = [
  '.bha-log', '.bha-fx', '.bha-afx', '.bha-dmg', '.bha-pop', '.bha-float', '[class*="fxlayer"]', '[class*="__fx"]', '.bha-passer',
  '.bha-battle__time', '.bha-v2timer', '.bha-unit', '.bha-foe', '.bha-me', '.bha-char', '.bha-pet', '.bha-walk', '.bha-v2status',
  '.bha-exp__msg', '.bha-room__bubble', '.bha-v2log', 'canvas',
].join(',');

/** 페이지 안: LCD 안 보이는 요소마다 기기 칸 안 사각형 */
function measure(skip) {
  const lcd = document.querySelector('.bha-lcd');
  const dev = document.querySelector('.bha-dev');
  if (!lcd || !dev) return { err: 'LCD 없음' };
  const rot = dev.classList.contains('is-rotated');
  const L = lcd.getBoundingClientRect();
  // 기기 배율: LCD 레이아웃 폭 ÷ 화면 폭(돌렸으면 화면 높이)
  const k = lcd.offsetWidth / (rot ? L.height : L.width);
  const loc = (r) => {
    // 돌린 기기: 기기 위쪽 = 화면 오른쪽 → 기기 x = 화면 y, 기기 y = 화면 오른쪽에서 왼쪽
    const x0 = rot ? r.top - L.top : r.left - L.left;
    const y0 = rot ? L.right - r.right : r.top - L.top;
    const w = rot ? r.height : r.width, h = rot ? r.width : r.height;
    return [x0 * k, y0 * k, w * k, h * k].map((v) => Math.round(v * 10) / 10);
  };
  const out = {};
  const keyOf = (e) => {
    const parts = [];
    for (let n = e; n && n !== lcd; n = n.parentElement) {
      const cls = [...n.classList].filter((c) => c.startsWith('bha-') && !c.startsWith('bha-sel')).sort().join('.');
      const sib = n.parentElement ? [...n.parentElement.children].filter((c) => c.tagName === n.tagName && c.className === n.className) : [n];
      parts.unshift(`${n.tagName.toLowerCase()}${cls ? `.${cls}` : ''}${sib.length > 1 ? `:${sib.indexOf(n)}` : ''}`);
    }
    return parts.join('>');
  };
  for (const e of lcd.querySelectorAll('*')) {
    if (e.closest(skip)) continue;
    if (e.closest('svg') && e.tagName.toLowerCase() !== 'svg') continue;
    const r = e.getBoundingClientRect();
    if (r.width <= 0 || r.height <= 0) continue; // 크기는 기기 px 로 보지 않는다 — 1px 선은 배율이 1 보다 작은 폰에서 화면 px 로 1 미만
    const cs = getComputedStyle(e);
    if (cs.visibility === 'hidden' || cs.opacity === '0') continue;
    out[keyOf(e)] = loc(r);
  }
  return { k, rot, n: Object.keys(out).length, rects: out };
}

/** 모든 연출을 끝(유한)·처음(무한) 자리에 멈춘다 — 기기마다 잰 시각이 달라도 같은 프레임 */
async function freeze(page) {
  await page.evaluate(() => {
    for (const a of document.getAnimations()) {
      try {
        const t = a.effect?.getComputedTiming?.();
        if (t && Number.isFinite(t.endTime)) a.finish();
        else { a.pause(); a.currentTime = 0; }
      } catch { /* */ }
    }
  });
  await page.waitForTimeout(80);
}

/** map = true 면 갈래 지도 모험 중간 저장(수동 · 3칸 간 뒤 · 고르기 기다림)으로 시작 — '갈래 지도' 장면 (C.601) */
async function boot(page, url, map = false) {
  await page.goto(`${url}?test=1`);
  await page.evaluate(() => localStorage.clear());
  await page.evaluate(async (map) => {
    const g = await import('/src/game.ts');
    const tut = await import('/src/engine/tutorial.ts');
    const tm = await import('/src/engine/testMode.ts');
    const slots = await import('/src/saveSlots.ts');
    const store = tm.testStorage(localStorage);
    const now = Date.UTC(2026, 11, 1, 3, 0, 0);
    const s = g.newSaveData('hollow', now);
    s.name = '시험';
    s.gender = 'male';
    s.help.tutorialSeen = true;
    for (const id of tut.GUIDE_IDS) s.help.guides[id] = 'done';
    tm.fillAllUnlocked(s);
    if (map) {
      const E = await import('/src/engine/expedition/index.ts');
      const deck = ['prey-nest-a', 'prey-nest-a', 'elite-den-a', 'rest-a', 'env-fog'];
      const exp = E.createExpedition({ factionId: 'hollow', seed: 4242, runId: 1, hunger: 20, condition: 90, deck, build: s.build, evolution: s.evolution, difficulty: 1, branch: { auto: false } });
      E.pickBranchTiles(exp, ['rest-a']);
      // 첫 갈림길까지 걷는다 (C.604 사각 미로 — 갈림길이 아니면 엔진이 걷고, 갈림길에서 카드 창)
      for (let k = 0; k < 400 && exp.phase !== 'ended'; k++) {
        if (exp.phase === 'moving') {
          if (E.branchChoices(exp).length >= 2) break;
          E.advance(exp);
        } else if (exp.phase === 'battle') { const b = E.startBattle(exp); b.enemy.hp = 0; b.status = 'won'; E.finishBattle(exp, b); }
        else if (exp.phase === 'absorb') E.chooseRelease(exp);
        else if (exp.phase === 'rest') E.finishRest(exp);
        else if (exp.phase === 'nest-choice') E.chooseContinue(exp);
        else if (exp.phase === 'event') { if (!E.resolveEvent(exp, 0).ok) E.resolveEvent(exp, null); }
      }
      exp.hpFraction = 0.8;
      exp.risk = 10;
      exp.breakthrough = null;
      exp.events = [];
      s.activeExpedition = E.serializeExpedition(exp, 1);
      s.lastScreen = 'expedition';
    }
    slots.writeSlotSave(store, s, 1);
    slots.touchSlot(store, 1, now);
    localStorage.setItem('bha-fullscreen-start', '0');
  }, map);
  await page.goto(`${url}?test=1`);
  await page.waitForTimeout(1500);
  const c = page.getByRole('button', { name: '이어하기' });
  if (await c.count()) await c.evaluate((e) => e.click());
  await page.waitForTimeout(3000);
  await page.waitForFunction(() => !document.querySelector('.bha-toast'), null, { timeout: 15000 }).catch(() => {});
  await page.evaluate(() => document.fonts.ready);
}

const click = async (page, sel, ms = 900) => {
  await page.locator(sel).first().evaluate((e) => e.click());
  await page.waitForTimeout(ms);
};
const closeLayers = async (page) => {
  await page.evaluate(() => document.querySelectorAll('.bha-lcd .bha-overlay, .bha-lcd .bha-toast').forEach((e) => e.remove()));
};

/** 장면 이름 → 여는 일 (방에서 시작) */
const SCENES = [
  ['방', async () => {}],
  ['알림', async (page) => {
    await page.evaluate(async () => {
      const n = await import('/src/ui/bha/nest.ts');
      n.showToast({ eyebrow: '점검', title: '알림 자리 시험 — 같은 글' }, 0, 60000);
    });
    await page.waitForTimeout(900);
  }],
  ['확인 창', async (page) => {
    await closeLayers(page);
    await page.evaluate(async () => {
      const c = await import('/src/ui/confirmDialog.ts');
      c.confirmDialog({ title: '확인 창 자리 시험', body: '기기마다 이 창과 버튼이 같은 자리에 있어야 한다.', onYes: () => {} });
    });
    await page.waitForTimeout(700);
  }],
  ['가방', async (page) => {
    await closeLayers(page);
    await click(page, '.bha-prop--chest', 1200);
  }],
  ['무기 탭', async (page) => {
    // 가방 '무기' 탭 (C.595 weaponView — 마스터AT 요청으로 점검 대상에 추가). 시험 세이브(모두 열림)라 무기 탭이 열려 있다
    await page.locator('.bha-lcd .bha-itemtab').filter({ hasText: /^무기/ }).first().evaluate((e) => e.click());
    await page.waitForTimeout(900);
  }],
  ['전투', async (page, url) => {
    // 수련장 → 훈련 인형 → 적 설정 창 [확인] (원정 조우는 걷는 시간이 기기마다 달라 같은 장면을 못 맞춘다)
    await boot(page, url);
    await click(page, '.bha-prop--altar', 1500);
    await page.locator('.bha-thall__card').nth(2).evaluate((e) => e.click());
    await page.waitForTimeout(1500);
    await page.locator('.bha-lcd .bha-overlay').getByRole('button', { name: '확인', exact: true }).first().evaluate((e) => e.click());
    await page.locator('.bha-battle').waitFor({ timeout: 20000 });
    await page.waitForTimeout(2500);
  }],
  ['갈래 지도', async (page, url) => {
    // 일반 모험 = 사각 미로(GDD 6-17, C.604) — 수동 모드 첫 갈림길의 카드 창 (C.601 → C.604)
    await boot(page, url, true);
    await page.locator('[data-branch-sheet]').waitFor({ timeout: 15000 });
    await page.waitForTimeout(600);
  }],
];

(async () => {
  const srv = process.env.UI_AUDIT_URL ? { url: process.env.UI_AUDIT_URL, stop: () => {} } : await startServer();
  const browser = await chromium.launch();
  const data = {}; // 장면 → 기기 → rects
  const meta = {};
  try {
    for (const [dn, ctx] of PRESETS) {
      const page = await (await browser.newContext(ctx)).newPage();
      page.on('pageerror', (e) => console.log(`  [${dn}] 페이지 오류: ${e.message}`));
      await boot(page, srv.url);
      for (const [sn, open] of SCENES) {
        try {
          await open(page, srv.url);
          await freeze(page);
          const m = await page.evaluate(measure, SKIP);
          (data[sn] ??= {})[dn] = m.rects ?? {};
          (meta[sn] ??= {})[dn] = { k: m.k, rotated: m.rot, n: m.n, err: m.err };
        } catch (e) {
          (meta[sn] ??= {})[dn] = { err: String(e.message || e).slice(0, 200) };
          console.log(`  [${dn}] ${sn} 못 엶: ${String(e.message || e).slice(0, 120)}`);
        }
      }
      await page.context().close();
      console.log(`잼: ${dn}`);
    }
  } finally {
    await browser.close();
    srv.stop();
  }

  // 비교: 기준 = 첫 프리셋. 기준에 있는 요소가 다른 기기에서 없거나 ±TOL 넘게 다르면 실패
  const base = PRESETS[0][0];
  const fails = [];
  const summary = {};
  for (const [sn] of SCENES) {
    const ref = data[sn]?.[base] ?? {};
    summary[sn] = { elements: Object.keys(ref).length, devices: {} };
    for (const [dn] of PRESETS.slice(1)) {
      const got = data[sn]?.[dn];
      let worst = 0, bad = 0, missing = 0;
      if (!got) { summary[sn].devices[dn] = { error: meta[sn]?.[dn]?.err ?? '못 잼' }; fails.push({ scene: sn, device: dn, key: '(장면)', diff: 'error' }); continue; }
      for (const [key, r] of Object.entries(ref)) {
        const g = got[key];
        if (!g) { missing++; fails.push({ scene: sn, device: dn, key, diff: 'missing' }); continue; }
        const d = Math.max(...r.map((v, i) => Math.abs(v - g[i])));
        worst = Math.max(worst, d);
        if (d > TOL) { bad++; fails.push({ scene: sn, device: dn, key, diff: Math.round(d * 10) / 10, base: r, got: g }); }
      }
      const extra = Object.keys(got).filter((k) => !(k in ref)).length;
      for (const k of Object.keys(got).filter((q) => !(q in ref))) fails.push({ scene: sn, device: dn, key: `(기준에 없는 요소) ${k}`, diff: "extra" });
      summary[sn].devices[dn] = { worstPx: Math.round(worst * 10) / 10, over: bad, missing, extra, k: meta[sn][dn].k, rotated: meta[sn][dn].rotated };
    }
  }
  const result = { tolerancePx: TOL, base, presets: PRESETS.map(([n, c]) => ({ name: n, viewport: c.viewport, dpr: c.deviceScaleFactor, touch: !!c.hasTouch })), summary, fails: fails.slice(0, 400), failCount: fails.length };
  if (OUT) {
    fs.mkdirSync(OUT, { recursive: true });
    fs.writeFileSync(path.join(OUT, 'devices-compare.json'), JSON.stringify(result, null, 2));
  }
  for (const [sn, s] of Object.entries(summary)) {
    console.log(`\n■ ${sn} — 요소 ${s.elements}개`);
    for (const [dn, d] of Object.entries(s.devices)) console.log(`  ${dn}: ${d.error ? `오류 ${d.error}` : `최대 ${d.worstPx}px · 넘음 ${d.over} · 없음 ${d.missing} · 더 있음 ${d.extra}`}`);
  }
  if (fails.length) {
    console.log(`\n실패 ${fails.length}건 (±${TOL}px 넘음·요소 다름). 앞 40건:`);
    for (const f of fails.slice(0, 40)) console.log(`  [${f.scene}] ${f.device}: ${f.diff}${typeof f.diff === 'number' ? 'px' : ''} ${f.key}${f.base ? ` 기준 ${f.base.join(',')} → ${f.got.join(',')}` : ''}`);
    process.exitCode = 1;
  } else console.log(`\n통과: 모든 장면·기기에서 기기 칸 안 좌표 ±${TOL}px 안`);
})();
