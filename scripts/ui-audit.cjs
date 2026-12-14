// UI 전수조사 (C.770, 사용자 2026-12-09 "ui 슬슬 다시 망가지기 시작하거든?? … 싹 전수조사해"). `npm run ui:audit`
// 모든 화면·상태를 열어 DOM 으로 기계 검사(scripts/ui-audit/layout-checks.cjs)하고 화면마다 1배 캡처를 남긴다.
//  · 화면을 여는 길 두 가지
//    ① 자동 탐색(crawl): 방에서 시작해 맨 위 층의 누를 수 있는 것(탭·버튼·목록 칸·ⓘ)을 하나씩 눌러 새 화면이 열리면 그 화면도 같은 식으로(깊이 제한).
//       같은 화면(지문 = 보이는 bha- 클래스 + 고른 탭 + 제목)은 한 번만. 돌아올 땐 ◀(뒤로) → 안 되면 세이브를 다시 넣고 길을 다시 밟는다.
//    ② 대본(scripts/ui-audit/screens.cjs 의 SCREENS): 시작·원정 걷기·전투·흡수·결과·튜토리얼·빈사·우라하라 등 시간이 흐르거나 순서가 필요한 상태.
//  · 세이브 두 벌 × 두 종족: early(새 게임 직후 — 잠긴 기능·재화 적음, 일반 모드) · late(테스트 모드 전체 해금 + 큰 숫자·많은 물건·가장 긴 이름)
//  · 가로 844×390(1배) 전부 + 세로 폰(390×844 터치, 기기 90° 회전 출력 — GDD 14절)은 late 탐색 한 번씩.
// 결과: docs/ui-audit/report.md(화면별 문제 목록) · docs/ui-audit/report.json · 캡처 docs/ui-audit/shots/(git 에는 안 올림 — .gitignore)
// 의도된 겹침·예외는 scripts/ui-audit/whitelist.cjs 에 이유와 함께 적는다. 화이트리스트 밖 문제가 하나라도 있으면 종료 코드 1.
// 옵션(환경 변수): UI_AUDIT_URL=<떠 있는 주소> · UI_AUDIT_JOBS=late-hollow-land,... (일부만) · UI_AUDIT_DEPTH=3 · UI_AUDIT_BUDGET=150(뿌리마다 화면 수)
//   UI_AUDIT_PAR=3(동시 작업 수) · UI_AUDIT_NOSHOTS=1 · UI_AUDIT_SCRIPTS=0(대본 끔) · UI_AUDIT_QUICK=1(CI 용 짧은 판: late 가로 깊이 2)
//   UI_AUDIT_REPORT_ONLY=1(지난 결과에 지금 화이트리스트를 대어 보고서만 다시)
//   UI_AUDIT_ONLY_SCRIPTS=<정규식>(탐색 없이 이름이 맞는 대본만 — 예 '원정 결과 완주')
const { spawn, fork } = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.resolve(__dirname, '..');
const OUTDIR = path.join(ROOT, 'docs/ui-audit');
const SHOTS = path.join(OUTDIR, 'shots');
const PORT = 5198;
const QUICK = !!process.env.UI_AUDIT_QUICK;

/** 탐색에서 누르지 않는 것: 세션을 깨거나(로그인·새로고침·전체 화면) 시간이 흐르는 상태로 들어가는 것(대본이 맡는다) */
const DENY = [
  '로그아웃', 'Google', '구글', '이메일로', '비밀번호', '전체 화면', '새로고침', '업데이트', '테스트 모드 끄기', '내보내기', '가져오기', '복사',
  '^출발$', '^다시 출발', '도전$', '^도전', '입장$', '^전투 시작', '^싸우기', '^시작하기$', '^처음 화면', '^설치',
  '^\\+\\d+시간', '^테스트$', '^지금 부르기', '^다음 모험에 부르기', '^적용$', '^데이터', '^백업', '^초기화', '^클라우드',
].join('|');

const JOBS = [
  { id: 'late-hollow-land', profile: 'late', faction: 'hollow', portrait: false, scripts: true },
  { id: 'late-shinigami-land', profile: 'late', faction: 'shinigami', portrait: false, scripts: true },
  { id: 'early-hollow-land', profile: 'early', faction: 'hollow', portrait: false, scripts: false },
  { id: 'early-shinigami-land', profile: 'early', faction: 'shinigami', portrait: false, scripts: false },
  { id: 'late-hollow-port', profile: 'late', faction: 'hollow', portrait: true, scripts: false, depth: 2 },
  { id: 'late-shinigami-port', profile: 'late', faction: 'shinigami', portrait: true, scripts: false, depth: 2 },
];

// ───────────────────────── 작업자 (한 작업 = 세이브 한 벌 × 종족 × 방향) ─────────────────────────
async function worker(job, url) {
  const { chromium } = require('playwright');
  const { stableControlsInPage, scrollSpillInPage, layoutInPage, fingerprintInPage, clickablesInPage, markInPage, selectedTabInPage } = require('./ui-audit/layout-checks.cjs');
  const { SCREENS } = require('./ui-audit/screens.cjs');
  const states = []; // { name, fp, shot, issues }
  const errors = [];
  const visited = new Set();
  const noShots = !!process.env.UI_AUDIT_NOSHOTS;
  fs.mkdirSync(SHOTS, { recursive: true });
  const browser = await chromium.launch();
  const ctxOpts = job.portrait ? { viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, isMobile: true, hasTouch: true } : { viewport: { width: 844, height: 390 }, deviceScaleFactor: 1 };
  let page;
  const wait = (ms) => page.waitForTimeout(ms);
  const testOn = job.profile === 'late';
  const base = `${url}${testOn ? '?test=1' : ''}`;

  async function newPage() {
    if (page) await page.context().close().catch(() => {});
    const ctx = await browser.newContext(ctxOpts);
    page = await ctx.newPage();
    page.on('pageerror', (e) => errors.push(`${e.message}`.slice(0, 200)));
  }

  /** 세이브 넣고 이어하기 → 방 (fresh = 새 브라우저 칸, 아니면 같은 칸에서 세이브만 다시) */
  async function load(fresh = true) {
    if (fresh || !page) await newPage();
    await page.goto(base);
    await page.evaluate(() => localStorage.clear());
    await page.evaluate(async ({ profile, faction, testOn }) => {
      const slots = await import('/src/saveSlots.ts');
      const now = Date.now();
      let s, store;
      if (testOn) {
        const tm = await import('/src/engine/testMode.ts');
        store = tm.testStorage(localStorage);
        s = tm.newTestSave(faction, now);
      } else {
        const g = await import('/src/game.ts');
        store = localStorage;
        s = g.newSaveData(faction, now);
      }
      s.gender = 'male';
      s.help.tutorialSeen = true;
      for (const k of Object.keys(s.help.guides || {})) s.help.guides[k] = 'done';
      if (profile === 'late') {
        s.name = '흑월참마검사왕'; // 한글 최대 7자 (NAME_RULE.hangulMax)
        const sh = s.shared;
        sh.tradeCoins = 9999999; sh.jade = 9999999; // 큰 숫자
        for (const id of ['calm', 'wake', 'med-cure', 'med-iv', 'med-energy', 'sortie-courage', 'sortie-ironskin', 'sortie-luck', 'heal-patch', 'battle-potion', 'heal-salve', 'w-hp-potion', 'battle-haste', 'training-ticket', 'ev-reset-1', 'ev-reset-10', 'ev-reset-all', 'trait-reset', 'ticket-daily', 'ticket-boss', 'ticket-raid']) sh.items[id] = 999;
        for (const id of Object.keys(sh.food || {})) sh.food[id] = 999;
      } else {
        s.name = '검수';
      }
      slots.writeSlotSave(store, s, 1);
      slots.touchSlot(store, 1, now);
    }, { profile: job.profile, faction: job.faction, testOn });
    await page.goto(base);
    await page.getByRole('button', { name: '이어하기' }).click({ timeout: 8000 });
    await page.locator('.bha-lcd .bha-room').first().waitFor({ timeout: 8000 }).catch(() => {});
    await wait(1200);
  }

  const fp = () => page.evaluate(fingerprintInPage).catch(() => 'err');
  /** 화면이 가라앉을 때까지(지문이 두 번 같을 때까지, 최대 3초) */
  async function settle() {
    let a = await fp();
    for (let i = 0; i < 10; i++) {
      await wait(260);
      const b = await fp();
      if (a === b) return b;
      a = b;
    }
    return a;
  }

  let shotN = 0;
  const WL = require('./ui-audit/whitelist.cjs');
  async function check(name, force = false) {
    const f = await fp();
    if (!force && visited.has(f)) return false;
    visited.add(f);
    // 들어오는 애니메이션이 끝난 뒤 한 번 더 재서 둘 다 있는 문제만 (움직이는 중에 잡힌 겹침 빼기)
    const a = await page.evaluate(layoutInPage, { minTouch: 24, overlapOk: WL.overlapOkRe }).catch((e) => [{ kind: '검사 실패', key: '', detail: String(e.message).slice(0, 120) }]);
    let issues = a;
    if (a.length) {
      await wait(700);
      const b = await page.evaluate(layoutInPage, { minTouch: 24, overlapOk: WL.overlapOkRe }).catch(() => []);
      const keep = new Set(b.map((i) => `${i.kind}|${i.key}`));
      issues = a.filter((i) => keep.has(`${i.kind}|${i.key}`) || i.kind === '검사 실패');
    }
    // ⑫⑬ 스크롤 칸 (C.809): 안쪽을 여러 자리로 옮겨 보고 되돌림 — 바깥 칸 넘침·막대 자리
    const sp = await page.evaluate(scrollSpillInPage).catch((e) => [{ kind: '검사 실패', key: 'scroll', detail: String(e.message).slice(0, 120) }]);
    issues = issues.concat(sp);
    let shot = null;
    if (!noShots) {
      shot = `${job.id}-${String(++shotN).padStart(3, '0')}-${name.replace(/[^\w가-힣-]+/g, '_').slice(0, 60)}.png`;
      await page.screenshot({ path: path.join(SHOTS, shot) }).catch(() => { shot = null; });
    }
    // ⑭ 버튼 자리 고정 (C.816): 스테퍼 값·탭을 바꿔 가며 묶음 안 버튼 자리를 잰다(원래 상태로 되돌림) — 캡처 뒤에
    if (!process.env.UI_AUDIT_NO_STABLE) {
      const sc = await page.evaluate(stableControlsInPage).catch((e) => [{ kind: '검사 실패', key: 'stable', detail: String(e.message).slice(0, 120) }]);
      issues = issues.concat(sc);
    }
    states.push({ name, shot, issues });
    return true;
  }

  // ── 대본 손잡이: screens.cjs 의 SCREENS 가 부르는 h 를 이 도구의 검사로 잇는다 ──
  function makeH() {
    const h = {
      get page() { return page; },
      faction: job.faction,
      wait: (ms = 350) => wait(ms),
      async click(target, opts = {}) {
        const loc = typeof target === 'string' ? page.locator(target) : target;
        await loc.first().click({ timeout: opts.timeout ?? 4000, force: opts.force });
        await wait(opts.ms ?? 350);
      },
      async btn(name, opts = {}) {
        const scope = opts.within ? page.locator(opts.within) : page.locator('.bha-lcd');
        await h.click(scope.getByRole(opts.role ?? 'button', { name, exact: opts.exact ?? false }), opts);
      },
      async key(k, n = 1) { for (let i = 0; i < n; i++) { await page.keyboard.press(k); await wait(60); } await wait(250); },
      back: () => h.key('Escape'),
      report: () => {},
      async closeLayers() { for (let i = 0; i < 4 && (await h.has('.bha-lcd [data-dev-layer]')); i++) await h.back(); },
      has: async (sel) => (await page.locator(sel).count()) > 0,
      async check(name) { await wait(300); await check(`대본 ${name}`); },
      async explore(name, opts = {}) {
        await h.check(name);
        if (opts.tabs === false) return;
        const TABS = '.bha-lcd [role="tab"], .bha-lcd .bha-itemtab, .bha-lcd .bha-viewtitle__btn';
        const n = Math.min(await page.locator(TABS).filter({ visible: true }).count(), opts.maxTabs ?? 12);
        for (let i = 0; i < n; i++) {
          await page.locator(TABS).filter({ visible: true }).nth(i).click({ timeout: 3000 }).catch(() => {});
          await wait(400);
          await h.check(`${name}/탭${i + 1}`);
          if (await h.has('.bha-viewtitle__list:not([hidden])')) await h.back();
        }
      },
      async stable(screen, action, fn) { try { await fn(); } catch { return false; } await wait(250); await h.check(`${screen}/${action}`); return true; },
      async watch(screen, ms, until = null) {
        for (let t = 0; t < ms; t += 2500) { await wait(2500); if (until && !(await until())) break; await check(`대본 ${screen}/${Math.round(t / 1000)}초`, true); }
      },
      async reach() { return []; },
      async backReacts() {
        const a = await page.locator('.bha-lcd [data-dev-layer]').count();
        await page.locator('.bha-dev__btn--back').first().click({ timeout: 3000 }).catch(() => {});
        await wait(500);
        const b = await page.locator('.bha-lcd [data-dev-layer]').count();
        return b > a ? 'layer' : 'screen';
      },
    };
    return h;
  }

  // ── 자동 탐색 ──
  let budget = 0;
  let replays = 0;
  const maxDepth = Number(process.env.UI_AUDIT_DEPTH || job.depth || (QUICK ? 2 : 4));
  const maxStates = Number(process.env.UI_AUDIT_BUDGET || (QUICK ? 60 : 900));

  async function replay(pathSteps) {
    replays++;
    await load(false);
    for (const st of pathSteps) {
      const ok = await page.evaluate(markInPage, st).catch(() => false);
      if (!ok) return false;
      await press();
      await settle();
    }
    return true;
  }
  async function press() {
    const loc = page.locator('[data-audit-go]').first();
    await loc.click({ timeout: 1500 }).catch(async () => { await loc.evaluate((e) => e.click()).catch(() => {}); });
    await wait(300);
  }

  // 방에서 바로 열리는 화면(깊이 1)마다 따로 몫을 준다 — 앞 가지가 몫을 다 써서 뒤 가지(더보기 메뉴 등)를 못 보는 일이 없게
  const SUB = Number(process.env.UI_AUDIT_SUB || (QUICK ? 12 : 60));
  let sub = { n: 0 };
  async function crawl(pathSteps, name, depth, viaGrps = []) {
    if (budget >= maxStates) return;
    if (depth === 1) sub = { n: 0 };
    if (depth > 1 && sub.n >= SUB) return;
    const here = await settle();
    const fresh = await check(name);
    if (!fresh && depth > 0) return;
    budget++; sub.n++;
    if (depth >= maxDepth) return;
    const list = await page.evaluate(clickablesInPage, DENY).catch(() => []);
    // 같은 모양(클래스) 목록 칸은 두 개까지만 — 칸 100개짜리 목록을 다 누르지 않게. 탭은 전부
    const perClass = new Map();
    // 탭으로 온 화면에서는 같은 탭 줄의 다른 탭을 다시 누르지 않는다(형제 탭은 부모 화면에서 본다 — 여러 개 고르는 토글 줄이 조합으로 폭발하던 것)
    const picks = list.filter((c) => {
      if (c.tab) return !viaGrps.includes(c.grp);
      const cls = c.key.split('|')[0];
      const n = perClass.get(cls) || 0;
      perClass.set(cls, n + 1);
      return n < 2;
    }).slice(0, 36);
    for (const c of picks) {
      if (budget >= maxStates || (depth >= 1 && sub.n >= SUB)) return;
      if ((await fp()) !== here) {
        if (!(await replay(pathSteps))) return;
      }
      const ok = await page.evaluate(markInPage, c).catch(() => false);
      if (!ok) continue;
      const backTab = c.tab ? await page.evaluate(selectedTabInPage).catch(() => null) : null;
      await press();
      const now = await settle();
      // 탭은 옆 칸으로 옮겨 가는 것이라 깊이를 더하지 않는다(탭 → 탭 → 탭 으로 깊이가 쌓여 탭 안 상세 창까지 못 가던 것)
      if (now !== here && !visited.has(now)) await crawl([...pathSteps, c], `${name} › ${c.label || c.key.split('|')[0]}`.slice(0, 160), c.tab ? Math.max(depth, 1) : depth + 1, c.tab ? [...viaGrps, c.grp] : []);
      // 되돌리기: 탭이면 원래 탭을 누르고, 아니면 ◀(뒤로)를 두 번까지 — 그래도 다르면 다음 차례에 세이브를 다시 넣고 길을 밟는다
      if ((await fp()) !== here) {
        if (backTab && (await page.evaluate(markInPage, backTab).catch(() => false))) { await press(); if ((await settle()) === here) continue; }
        for (let k = 0; k < 2 && (await fp()) !== here; k++) { await page.keyboard.press('Escape'); await wait(350); await settle(); }
      }
    }
  }

  try {
    await load();
    // UI_AUDIT_START='가방>소모품' — 이 이름들을 차례로 누른 화면부터 탐색(고친 화면만 다시 볼 때)
    const start = [];
    for (const lab of (process.env.UI_AUDIT_START || '').split('>').filter(Boolean)) {
      const list = await page.evaluate(clickablesInPage, DENY);
      const c = list.find((x) => x.label === lab) || list.find((x) => x.label.includes(lab));
      if (!c) { errors.push(`시작 길 '${lab}' 없음`); break; }
      await page.evaluate(markInPage, c); await press(); await settle();
      start.push(c);
    }
    const onlySc = process.env.UI_AUDIT_ONLY_SCRIPTS ? new RegExp(process.env.UI_AUDIT_ONLY_SCRIPTS) : null; // C.873: 대본 몇 개만(탐색 없이) — 고친 대본 화면만 다시 볼 때
    if (!onlySc) await crawl(start, `${job.portrait ? '세로 ' : ''}방${start.map((c) => ` › ${c.label}`).join('')}`, 0);
    if (job.scripts && process.env.UI_AUDIT_SCRIPTS !== '0') {
      for (const sc of SCREENS.filter((x) => !onlySc || onlySc.test(x.name))) {
        if (sc.fresh) {
          await newPage();
          await page.goto(base);
          await page.evaluate(() => localStorage.clear());
          await page.goto(base);
          await wait(1200);
        } else await load();
        let timer;
        try {
          await Promise.race([sc.run(makeH(), sc.name), new Promise((_, rej) => { timer = setTimeout(() => rej(new Error('4분 넘김')), 240_000); })]);
        } catch (e) {
          errors.push(`대본 '${sc.name}' 멈춤: ${String(e.message).split('\n')[0].slice(0, 160)}`);
          await check(`대본 ${sc.name}/멈춘 자리`).catch(() => {});
        } finally { clearTimeout(timer); }
      }
    }
  } catch (e) {
    errors.push(`작업 멈춤: ${String(e && e.stack || e).slice(0, 300)}`);
  } finally {
    await browser.close().catch(() => {});
  }
  console.log(`  ${job.id}: 화면 ${states.length} · 다시 밟기 ${replays}`);
  return { job, states, errors };
}

// ───────────────────────── 서버 · 보고서 ─────────────────────────
async function startServer() {
  if (process.env.UI_AUDIT_URL) return { url: process.env.UI_AUDIT_URL, stop: () => {} };
  const p = spawn('npx', ['vite', '--port', String(PORT), '--strictPort'], { cwd: ROOT, stdio: 'ignore', detached: true });
  const kill = () => { try { process.kill(-p.pid); } catch { p.kill(); } };
  const url = `http://localhost:${PORT}/`;
  for (let i = 0; i < 80; i++) {
    try { if ((await fetch(url)).ok) return { url, stop: kill }; } catch { /* 아직 */ }
    await new Promise((r) => setTimeout(r, 500));
  }
  kill();
  throw new Error('vite 서버가 뜨지 않았다');
}

function writeReport(results) {
  const WL = require('./ui-audit/whitelist.cjs');
  const rows = new Map(); // kind|key → { kind, key, detail, path, where: [{job, state, shot}] }
  const allowed = new Map();
  let nStates = 0;
  for (const r of results) for (const s of r.states) {
    nStates++;
    for (const i of s.issues) {
      const w = WL.match({ ...i, state: s.name }); // state = 화면 이름 (화이트리스트 state 정규식, C.873)
      const k = `${i.kind}|${i.key}`;
      const m = w ? allowed : rows;
      if (!m.has(k)) m.set(k, { ...i, why: w?.why, where: [] });
      m.get(k).where.push({ job: r.job.id, state: s.name, shot: s.shot });
    }
  }
  const byKind = {};
  for (const v of rows.values()) byKind[v.kind] = (byKind[v.kind] || 0) + 1;
  const lines = [];
  lines.push('# UI 전수조사 보고서');
  lines.push('');
  lines.push(`만든 때: ${new Date().toISOString()} · 도구: \`npm run ui:audit\` (scripts/ui-audit.cjs) · 화이트리스트: scripts/ui-audit/whitelist.cjs`);
  lines.push('');
  lines.push(`- 검사한 화면·상태: **${nStates}** (작업 ${results.length}개: ${results.map((r) => `${r.job.id} ${r.states.length}`).join(' · ')})`);
  lines.push(`- 남은 문제(화이트리스트 밖): **${rows.size}** ${Object.entries(byKind).map(([k, n]) => `${k} ${n}`).join(' · ')}`);
  lines.push(`- 화이트리스트로 뺀 것: ${allowed.size}`);
  const errs = results.flatMap((r) => r.errors.map((e) => `${r.job.id}: ${e}`));
  lines.push(`- 스크립트 오류·멈춤: ${errs.length}`);
  lines.push('');
  if (rows.size) {
    lines.push('## 남은 문제');
    lines.push('');
    for (const v of [...rows.values()].sort((a, b) => a.kind.localeCompare(b.kind))) {
      const w = v.where;
      lines.push(`- **${v.kind}** \`${v.key}\` — ${v.detail}${v.path ? ` · ${v.path}` : ''} · ${w.length}곳: ${w.slice(0, 3).map((x) => `${x.job} '${x.state}'${x.shot ? ` (shots/${x.shot})` : ''}`).join(' / ')}`);
    }
    lines.push('');
  }
  if (allowed.size) {
    lines.push('## 화이트리스트로 뺀 것 (의도된 배치)');
    lines.push('');
    for (const v of allowed.values()) lines.push(`- ${v.kind} \`${v.key}\` — ${v.why} (${v.where.length}곳)`);
    lines.push('');
  }
  if (errs.length) {
    lines.push('## 스크립트 오류·멈춤');
    lines.push('');
    for (const e of [...new Set(errs)].slice(0, 80)) lines.push(`- ${e}`);
    lines.push('');
  }
  lines.push('## 검사한 화면');
  lines.push('');
  for (const r of results) {
    lines.push(`### ${r.job.id} (${r.states.length})`);
    lines.push('');
    for (const s of r.states) lines.push(`- ${s.name}${s.shot ? ` — shots/${s.shot}` : ''}${s.issues.length ? ` · 문제 ${s.issues.length}` : ''}`);
    lines.push('');
  }
  fs.mkdirSync(OUTDIR, { recursive: true });
  fs.writeFileSync(path.join(OUTDIR, 'report.md'), lines.join('\n'));
  fs.writeFileSync(path.join(OUTDIR, 'report.json'), JSON.stringify({ states: nStates, problems: [...rows.values()], allowed: [...allowed.values()].map((v) => ({ kind: v.kind, key: v.key, why: v.why, n: v.where.length })), errors: errs }, null, 1));
  return { nStates, problems: rows.size, allowed: allowed.size, errs: errs.length, byKind };
}

if (process.env.UI_AUDIT_WORKER) {
  // 작업자 프로세스
  const job = JSON.parse(process.env.UI_AUDIT_WORKER);
  worker(job, process.env.UI_AUDIT_URL_W).then((res) => {
    fs.writeFileSync(path.join(OUTDIR, `.job-${job.id}.json`), JSON.stringify(res));
    process.exit(0);
  }).catch((e) => { console.error(e); process.exit(2); });
} else if (process.env.UI_AUDIT_REPORT_ONLY) {
  // 보고서만 다시 (C.809): 지난 결과(.last-results.json)에 지금 화이트리스트를 대어 report.md/json 을 새로 쓴다 — 화면은 다시 안 돈다
  const all = JSON.parse(fs.readFileSync(path.join(OUTDIR, '.last-results.json'), 'utf8'));
  const sum = writeReport(all);
  console.log(`UI 전수조사(보고서만): 화면 ${sum.nStates} · 남은 문제 ${sum.problems} (${Object.entries(sum.byKind).map(([k, n]) => `${k} ${n}`).join(', ')}) · 화이트리스트 ${sum.allowed} · 스크립트 오류 ${sum.errs}`);
  process.exitCode = sum.problems > 0 ? 1 : 0;
} else {
  (async () => {
    const server = await startServer();
    fs.mkdirSync(OUTDIR, { recursive: true });
    if (!process.env.UI_AUDIT_JOBS && !process.env.UI_AUDIT_KEEP) fs.rmSync(SHOTS, { recursive: true, force: true });
    const want = process.env.UI_AUDIT_JOBS ? process.env.UI_AUDIT_JOBS.split(',') : QUICK ? ['late-hollow-land', 'late-shinigami-land'] : JOBS.map((j) => j.id);
    const jobs = JOBS.filter((j) => want.includes(j.id)).map((j) => (QUICK ? { ...j, scripts: false } : j));
    const par = Number(process.env.UI_AUDIT_PAR || 3);
    const results = [];
    const t0 = Date.now();
    try {
      const queue = [...jobs];
      await Promise.all(Array.from({ length: Math.min(par, queue.length) }, async () => {
        while (queue.length) {
          const job = queue.shift();
          console.log(`▶ ${job.id}`);
          await new Promise((res) => {
            const c = fork(__filename, [], { env: { ...process.env, UI_AUDIT_WORKER: JSON.stringify(job), UI_AUDIT_URL_W: server.url }, stdio: 'inherit' });
            c.on('exit', res);
          });
          const f = path.join(OUTDIR, `.job-${job.id}.json`);
          if (fs.existsSync(f)) { results.push(JSON.parse(fs.readFileSync(f, 'utf8'))); fs.rmSync(f); }
          else results.push({ job, states: [], errors: ['작업자 프로세스가 결과 없이 끝남'] });
          console.log(`■ ${job.id} ${((Date.now() - t0) / 60000).toFixed(1)}분`);
        }
      }));
    } finally { server.stop(); }
    // 일부 작업만 돌렸으면 지난 결과(다른 작업)를 합쳐 보고서를 만든다
    const prevF = path.join(OUTDIR, '.last-results.json');
    let all = results;
    if (process.env.UI_AUDIT_JOBS && fs.existsSync(prevF)) {
      const prev = JSON.parse(fs.readFileSync(prevF, 'utf8')).filter((r) => !results.some((x) => x.job.id === r.job.id));
      all = [...prev, ...results];
    }
    fs.writeFileSync(prevF, JSON.stringify(all));
    const sum = writeReport(all);
    console.log(`\nUI 전수조사: 화면 ${sum.nStates} · 남은 문제 ${sum.problems} (${Object.entries(sum.byKind).map(([k, n]) => `${k} ${n}`).join(', ')}) · 화이트리스트 ${sum.allowed} · 스크립트 오류 ${sum.errs}`);
    console.log(`보고서: docs/ui-audit/report.md`);
    process.exitCode = sum.problems > 0 ? 1 : 0;
  })();
}
