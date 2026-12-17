// 창 열기 렉 측정 (C.881, GDD 17절 '창 열기 기준'): 빌드 결과(vite preview)를 폰 796×384 터치 · CPU 6배 느리게 돌려, 방에서 여는 창마다
// '누름 → 화면 표시 → 다 뜬 시점'과 긴 작업(>50ms)·스타일/레이아웃/그림 디코드·새로 만든 요소 수를 잰다.
//   첫 프레임 = 브라우저 Event Timing 이 잰 '그 누름 뒤 화면이 실제로 표시된 때'(8ms 단위). rAF 뒤 메시지로 재면 CPU 느림 조건에서 최대 50ms 늦게 찍힌다.
//   다 뜸 = 마지막 DOM 변화·그림 로드·긴 작업이 끝난 때.
// 창마다 3번 연다: 1번째(처음)·2번째(다시) = 시간만, 3번째 = Performance trace 로 내역.
// 한 번 재는 값은 ±30ms 쯤 흔들린다(특히 처음 열기) — 전후 비교는 같은 기계에서 잇달아 재고, trace 의 스타일 재계산 횟수·긴 작업처럼 덜 흔들리는 값을 같이 본다.
// 사용: npm run build && node scripts/perf/open-windows.cjs [결과.json]   (세이브는 dev 서버를 잠깐 띄워 테스트 모드 '전부 열림' 판으로 만든다)
//   PERF_DIAG=1 (원인 찾기 trace) · PERF_ONLY=가방,책장 (이름에 그 글이 든 창만) · PERF_RATE=6 (CPU 배율) · PERF_FACTION=hollow|shinigami · PERF_DPR=3
//   PERF_HOLD=1 (C.888: 3번째 열기 = 다 뜬 뒤 열어 둔 2초의 화면 스레드 일·디코드·래스터)
//   PERF_NOTRACE=1 (3번째 trace 열기 생략 — 처음·다시 시간만)
//   C.895: '다 보임(연출 끝)' = 새로 붙은 창의 열기 애니메이션(CSS animation·transition, 끝이 있는 것)이 끝난 때 — '누름 → 화면 표시'는 창이 아직 투명한 첫 프레임도 '표시'로 친다
//   PERF_STAGES=1 (C.895: trace 를 메인(스타일 요소 수·레이아웃·페인트 넓이·커밋)·컴포지터·래스터·합성(Viz)·GPU 로 쪼갠 표) · PERF_GPU=1 (GPU 켠 모드 — 컨테이너에선 swiftshader)
//   PERF_SCENE=battle (C.895: 스토리 1-2 첫 전투에서 '전투 일시정지' 창 — 방 창 대신)
//   PERF_SAVE_IN=<세이브.json> (C.902: PERF_SAVE_OUT 으로 뽑은 세이브 — dev 서버 안 띄움) · PERF_ROOM_WAIT=0 (C.902: 방이 뜬 뒤 기다림, 기본 2000)
//   PERF_URLS=1 (C.887: 창마다 보이는 그림 주소·원본 크기) · PERF_TRACE_DIR=<폴더> (trace 원본 저장) · PERF_SHOTS=<폴더> (연 뒤 캡처) · PERF_URL=<주소> (이미 떠 있는 빌드본 — 옛 빌드와 비교할 때)
const { spawn } = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('playwright');

const ROOT = path.resolve(__dirname, '../..');
const OUT = process.argv[2] || null;
const RATE = Number(process.env.PERF_RATE || 6);
const FACTION = process.env.PERF_FACTION || 'hollow';
const ONLY = process.env.PERF_ONLY ? process.env.PERF_ONLY.split(',') : null;
const TRACE_DIR = process.env.PERF_TRACE_DIR || null;
// PERF_DIAG=1: 원인 찾기용 trace(강제 스타일·레이아웃을 부른 스택, 무효화 원인, 선택자별 시간) — 느려지므로 시간 비교에는 쓰지 않는다
const DIAG = process.env.PERF_DIAG ? ['disabled-by-default-devtools.timeline.stack', 'disabled-by-default-devtools.timeline.invalidationTracking', 'disabled-by-default-blink.debug'] : [];
const SHOTS = process.env.PERF_SHOTS || null; // 연 뒤 화면 캡처 폴더(잘 열렸는지 눈으로 확인)
const WATCH_MS = Number(process.env.PERF_WATCH || 2200); // 누른 뒤 지켜보는 시간
// PERF_PROFILE=1 (C.885): 3번째 열기를 trace 대신 JS CPU 프로파일로 — '누름 → 화면 표시' 구간의 함수별 시간(포함·자체) 상위 표. 함수 이름을 보려면 줄이지 않은 빌드로:
//   npx vite build --minify false --outDir <폴더> && npx vite preview --outDir <폴더> --port 5198 → PERF_URL=http://localhost:5198/bleach-hollow-Ascension/ PERF_PROFILE=1
const PROFILE = !!process.env.PERF_PROFILE;
// PERF_SETTLE=ms: 느림을 켜기 전에 더 기다림(기본 0). 방이 뜬 1.5초 뒤의 한가할 때 일(그림 미리 디코드·창 미리 만들기, C.883·884)과 누름이 겹치지 않게 재려면 2500
// PERF_EXACT=1: PERF_ONLY 를 이름 전체 일치로 ('상태'가 '상태 설명'까지 고르지 않게)
const SETTLE_MS = Number(process.env.PERF_SETTLE || 0);
const PROFILE_TOP = Number(process.env.PERF_PROFILE_TOP || 28);
// PERF_PROFILE_SPAN=ms: 누른 뒤 이만큼을 본다(기본 = 화면 표시까지) — 그림이 온 뒤의 일(픽셀 훑기·맞춤)까지 볼 때. PERF_PROFILE_FIRST=1: 3번째가 아니라 처음 열기를 프로파일(캐시 없는 첫 열기)
const PROFILE_SPAN = Number(process.env.PERF_PROFILE_SPAN || 0);
const PROFILE_FIRST = !!process.env.PERF_PROFILE_FIRST;
// PERF_HOLD=1 (C.888): 3번째 열기의 trace 를 '다 뜬 뒤(WATCH_MS) 열어 둔 2초'로 — 화면 스레드 일(RunTask 합)·그림 디코드·래스터. 움직이는 그림(펫 webp)이 계속 드는 비용
const HOLD = !!process.env.PERF_HOLD;
const HOLD_MS = 2000;
// C.895
const STAGES = !!process.env.PERF_STAGES;
const SCENE = process.env.PERF_SCENE || 'room';
const GPU_ARGS = process.env.PERF_GPU ? ['--enable-gpu', '--use-angle=swiftshader', '--use-gl=angle', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--enable-gpu-rasterization'] : [];
const STAGE_CATS = STAGES ? ['toplevel', 'cc', 'viz', 'gpu', 'disabled-by-default-devtools.timeline.frame'] : [];

/** 열어 둔 2초 trace 합 (C.888): 화면 스레드 작업 합·디코드(모든 스레드)·래스터(모든 스레드) */
function holdSum(buf) {
  const ev = JSON.parse(buf.toString()).traceEvents || [];
  const thread = new Map();
  for (const e of ev) if (e.ph === 'M' && e.name === 'thread_name') thread.set(`${e.pid}:${e.tid}`, e.args.name);
  let main = 0, decode = 0, decodeN = 0, raster = 0;
  for (const e of ev) {
    if (e.ph !== 'X' || !e.dur) continue;
    const tn = thread.get(`${e.pid}:${e.tid}`) || '';
    const k = PICK[e.name];
    if (k === 'decode') { decode += e.dur / 1000; decodeN++; }
    else if (k === 'raster') raster += e.dur / 1000;
    else if (tn === 'CrRendererMain' && e.name === 'RunTask') main += e.dur / 1000;
  }
  const r = (v) => Math.round(v);
  return { holdMainMs: r(main), holdDecodeMs: r(decode), holdDecodeN: decodeN, holdRasterMs: r(raster) };
}

/** CPU 프로파일에서 [fromUs, toUs] 구간 표본만 모아 함수별 포함·자체 시간(ms) 상위 줄 */
function profileTop(profile, fromUs, toUs, top) {
  const byId = new Map(profile.nodes.map((n) => [n.id, n]));
  const parent = new Map();
  for (const n of profile.nodes) for (const c of n.children || []) parent.set(c, n.id);
  const key = (n) => `${n.callFrame.functionName || '(익명)'} ${path.basename(n.callFrame.url || '')}:${n.callFrame.lineNumber + 1}`;
  const incl = new Map(), self = new Map();
  let t = profile.startTime, total = 0;
  for (let i = 0; i < profile.samples.length; i++) {
    t += profile.timeDeltas[i];
    const dt = (profile.timeDeltas[i + 1] ?? 0) / 1000;
    if (t < fromUs || t > toUs) continue;
    let n = byId.get(profile.samples[i]);
    const fn = n.callFrame.functionName;
    if (fn === '(idle)' || fn === '(program)' || fn === '(root)') continue;
    total += dt;
    self.set(key(n), (self.get(key(n)) || 0) + dt);
    const seen = new Set();
    for (; n; n = byId.get(parent.get(n.id))) { const k = key(n); if (!seen.has(k) && n.callFrame.functionName !== '(root)') { seen.add(k); incl.set(k, (incl.get(k) || 0) + dt); } }
  }
  const rows = [...incl.entries()].sort((a, b) => b[1] - a[1]).slice(0, top).map(([k, v]) => ({ fn: k, incl: Math.round(v), self: Math.round(self.get(k) || 0) }));
  return { total: Math.round(total), rows };
}

function startVite(args, port) {
  const p = spawn(path.join(ROOT, 'node_modules/.bin/vite'), [...args, '--port', String(port), '--strictPort'], { cwd: ROOT, stdio: ['ignore', 'pipe', 'pipe'] });
  const kill = () => { try { p.kill('SIGTERM'); } catch { /* 이미 끝남 */ } };
  process.on('exit', kill); // 도중에 끊겨도 서버가 남아 포트를 잡지 않게
  for (const sig of ['SIGINT', 'SIGTERM']) process.on(sig, () => { kill(); process.exit(1); });
  return new Promise((res, rej) => {
    const t = setTimeout(() => rej(new Error(`vite ${args.join(' ')} 시작 안 됨`)), 30000);
    p.stdout.on('data', (d) => {
      const m = String(d).replace(/\x1b\[[0-9;]*m/g, '').match(/http:\/\/localhost:\d+\/[^\s]*/);
      if (m) { clearTimeout(t); res({ url: m[0], stop: () => p.kill('SIGTERM') }); }
    });
  });
}

/** dev 서버에서 테스트 세이브(전부 열림)를 만들어 localStorage 내용을 돌려준다 — 빌드본에는 모듈을 직접 부를 길이 없어서 */
async function makeSave(browser, faction) {
  const dev = await startVite([], 5196);
  try {
    const ctx = await browser.newContext();
    const page = await ctx.newPage();
    await page.goto(`${dev.url}?test=1`);
    await page.evaluate(() => localStorage.clear());
    await page.evaluate(async ({ faction, scene }) => {
      const slots = await import('/src/saveSlots.ts');
      const tm = await import('/src/engine/testMode.ts');
      const now = Date.now();
      const store = tm.testStorage(localStorage);
      const s = tm.newTestSave(faction, now);
      s.gender = 'male';
      s.help.tutorialSeen = true;
      for (const k of Object.keys(s.help.guides || {})) s.help.guides[k] = 'done';
      s.name = '검수';
      const sh = s.shared;
      sh.tradeCoins = 9999999; sh.jade = 9999999;
      for (const id of ['calm', 'wake', 'med-cure', 'med-iv', 'med-energy', 'sortie-courage', 'sortie-ironskin', 'sortie-luck', 'heal-patch', 'battle-potion', 'heal-salve', 'w-hp-potion', 'battle-haste', 'training-ticket', 'ev-reset-1', 'ev-reset-10', 'ev-reset-all', 'trait-reset', 'ticket-daily', 'ticket-boss', 'ticket-raid']) sh.items[id] = 99;
      for (const id of Object.keys(sh.food || {})) sh.food[id] = 99;
      if (scene === 'battle') {
        // C.895: 스토리 1-2 출발 직후(걷다가 첫 전투) — scripts/c878-capture.cjs 와 같은 판
        const E = await import('/src/engine/expedition/index.ts');
        const G = await import('/src/game.ts');
        tm.setForm(s, 't4:blood:physical', now);
        tm.testClearChapters(s, 1);
        s.rebirth.count = 1;
        const exp = E.createExpedition({ factionId: faction, seed: 4242, runId: G.nextRunId(s), hunger: s.nest.hunger, condition: s.nest.condition, deck: [], build: s.build, evolution: s.evolution, stage: { id: '1-2', diff: 'normal' }, branch: { auto: false } });
        exp.hpFraction = 1;
        E.drainEvents(exp);
        s.activeExpedition = E.serializeExpedition(exp, 1, now);
        s.lastScreen = 'expedition';
      }
      slots.writeSlotSave(store, s, 1);
      slots.touchSlot(store, 1, now);
    }, { faction, scene: SCENE });
    const dump = await page.evaluate(() => Object.fromEntries(Object.keys(localStorage).map((k) => [k, localStorage.getItem(k)])));
    await ctx.close();
    return dump;
  } finally {
    dev.stop();
  }
}

/** 페이지 안: 누름(pointerdown·keydown)마다 기록을 새로 시작한다 */
function install() {
  const P = (window.__open = { armed: false, rec: null });
  const lcd = () => document.querySelector('.bha-lcd') || document.body;
  const count = (n) => (n.nodeType === 1 ? 1 + n.querySelectorAll('*').length : 0);
  const afterFrame = (fn) => requestAnimationFrame(() => { const c = new MessageChannel(); c.port1.onmessage = () => fn(performance.now()); c.port2.postMessage(0); });
  const start = (e) => {
    if (!P.armed) return;
    P.armed = false;
    const r = (P.rec = { t0: e.timeStamp, first: null, firstMut: null, shown: null, lastChange: null, added: 0, removed: 0, imgLoads: 0, lastImg: null, long: [], frames: [], animEnd: null, anims: [] });
    const roots = []; // 이 누름 뒤 붙은 요소 (C.895 — 그 안·그 자체의 열기 연출만 본다)
    performance.mark('bha-open-tap');
    // 프로파일 모드: 누른 때를 CPU 프로파일 표본에서 찾게 이름 있는 함수로 1.5ms 돈다
    if (P.profile) (function bhaTapMark() { const e = performance.now() + 1.5; while (performance.now() < e); })();
    const mo = new MutationObserver((list) => {
      let a = 0;
      for (const m of list) { for (const n of m.addedNodes) { a += count(n); if (n.nodeType === 1 && roots.length < 400) roots.push(n); } for (const n of m.removedNodes) r.removed += count(n); }
      if (!a) return;
      if (r.firstMut === null) r.firstMut = performance.now() - r.t0;
      r.added += a;
      afterFrame((t) => { if (r.first === null) r.first = t - r.t0; r.lastChange = t - r.t0; });
    });
    mo.observe(lcd(), { childList: true, subtree: true });
    const onLoad = (ev) => { if (ev.target && ev.target.tagName === 'IMG') { r.imgLoads++; afterFrame((t) => { r.lastImg = t - r.t0; }); } };
    document.addEventListener('load', onLoad, true);
    // Event Timing: 이 누름(pointerdown·pointerup·click·keydown)의 처리 끝과 '다음 화면이 실제로 표시된 때'(브라우저가 잰 값, 8ms 단위)
    let eo = null;
    try {
      eo = new PerformanceObserver((l) => {
        for (const x of l.getEntries()) {
          if (x.startTime < r.t0 - 1 || !['pointerdown', 'pointerup', 'click', 'keydown', 'keyup'].includes(x.name)) continue;
          const procEnd = x.processingEnd - r.t0, shown = x.startTime + x.duration - r.t0;
          if (!r.shown || procEnd > r.shown.procEnd) r.shown = { procEnd, at: shown };
        }
      });
      eo.observe({ type: 'event', durationThreshold: 16 });
    } catch { /* 없음 */ }
    let po = null;
    try { po = new PerformanceObserver((l) => { for (const x of l.getEntries()) r.long.push([Math.round(x.startTime - r.t0), Math.round(x.duration)]); }); po.observe({ type: 'longtask' }); } catch { /* 없음 */ }
    let last = performance.now();
    let run = true;
    // 연출 끝 (C.895): 새로 붙은 요소(와 그 안)에서 도는, 끝이 있는 CSS 애니메이션·전환이 마지막으로 보인 프레임. 누름 뒤 1초 안에 시작한 것만(방 말풍선 등 제외)
    const opening = () => {
      if (!roots.length || typeof document.getAnimations !== 'function') return [];
      return document.getAnimations().filter((a) => {
        const el = a.effect && a.effect.target;
        if (!el || a.playState !== 'running' || !isFinite(a.effect.getComputedTiming().endTime)) return false;
        return roots.some((n) => n.isConnected && (n === el || n.contains(el)));
      });
    };
    const tick = (t) => {
      if (!run) return;
      r.frames.push(Math.round(t - last)); last = t;
      if (t - r.t0 < 1000 || r.animEnd !== null) {
        const as = opening();
        if (as.length && t - r.t0 < 1000) { r.animEnd = t - r.t0; for (const a of as) { const k = `${a.animationName || a.transitionProperty || '?'} ${Math.round(a.effect.getComputedTiming().endTime)}ms`; if (!r.anims.includes(k) && r.anims.length < 6) r.anims.push(k); } }
        else if (as.length) r.animEnd = t - r.t0;
      }
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
    r.stop = () => { run = false; mo.disconnect(); document.removeEventListener('load', onLoad, true); if (po) po.disconnect(); if (eo) eo.disconnect(); };
  };
  addEventListener('pointerdown', start, true);
  addEventListener('keydown', start, true);
}

const PICK = {
  Layout: 'layout', UpdateLayoutTree: 'style', Paint: 'paint', PrePaint: 'paint', Layerize: 'paint', Commit: 'paint',
  'Decode Image': 'decode', ImageDecodeTask: 'decode', 'Decode LazyPixelRef': 'decode',
  RasterTask: 'raster', FunctionCall: 'script', EventDispatch: 'script', TimerFire: 'script', FireAnimationFrame: 'script', ParseHTML: 'parse',
};
/** trace: 누름 표시(bha-open-tap) 뒤 WATCH_MS 동안 메인 스레드 내역(ms)·횟수 */
function traceSum(buf) {
  const ev = JSON.parse(buf.toString()).traceEvents || [];
  const thread = new Map();
  for (const e of ev) if (e.ph === 'M' && e.name === 'thread_name') thread.set(`${e.pid}:${e.tid}`, e.args.name);
  const mark = ev.filter((e) => e.name === 'bha-open-tap').sort((a, b) => b.ts - a.ts)[0];
  if (!mark) return {};
  const from = mark.ts, to = mark.ts + WATCH_MS * 1000;
  const ms = {}, n = {};
  let decodeAll = 0, decodeN = 0, long = 0, longMax = 0, rasterAll = 0;
  const st = { styleEl: 0, paintArea: 0, commit: 0, comp: 0, viz: 0, gpu: 0, rasterN: 0 }; // C.895 PERF_STAGES
  for (const e of ev) {
    if (e.ph !== 'X' || !e.dur || e.ts < from - 2000 || e.ts > to) continue;
    const tn = thread.get(`${e.pid}:${e.tid}`) || '';
    const k = PICK[e.name];
    if (k === 'decode') { decodeAll += e.dur / 1000; decodeN++; continue; }
    if (k === 'raster') { rasterAll += e.dur / 1000; st.rasterN++; continue; } // 모든 스레드 (C.886 — 그림 쪽 비용 따로)
    if (e.name === 'RunTask' && tn === 'VizCompositorThread') { st.viz += e.dur / 1000; continue; } // 화면 합성(GPU 프로세스) — CPU 느리게의 영향을 받지 않는다
    if (e.name === 'RunTask' && tn === 'CrGpuMain') { st.gpu += e.dur / 1000; continue; }
    if (e.name === 'RunTask' && tn === 'Compositor' && e.pid === mark.pid) { st.comp += e.dur / 1000; continue; }
    if (tn !== 'CrRendererMain') continue;
    if (e.name === 'RunTask' && e.dur > 50000) { long++; longMax = Math.max(longMax, e.dur / 1000); }
    if (e.name === 'UpdateLayoutTree') st.styleEl += (e.args && e.args.elementCount) || 0;
    if (e.name === 'Commit') st.commit += e.dur / 1000;
    if (e.name === 'Paint') { const c = e.args && e.args.data && e.args.data.clip; if (c) st.paintArea += Math.min(796 * 384, Math.abs((c[2] - c[0]) * (c[5] - c[1]))); }
    if (!k) continue;
    // script 는 겹쳐 세지 않게 바깥 것(EventDispatch·TimerFire·FireAnimationFrame)만
    if (k === 'script' && e.name === 'FunctionCall') continue;
    ms[k] = (ms[k] || 0) + e.dur / 1000;
    n[k] = (n[k] || 0) + 1;
  }
  const r = (v) => Math.round(v || 0);
  return { scriptMs: r(ms.script), styleMs: r(ms.style), styleN: n.style || 0, layoutMs: r(ms.layout), layoutN: n.layout || 0, paintMs: r(ms.paint), decodeMs: r(decodeAll), decodeN, rasterMs: r(rasterAll), longTasks: long, longMaxMs: r(longMax),
    ...(STAGES ? { styleEl: st.styleEl, paintKpx: r(st.paintArea / 1000), commitMs: r(st.commit), compMs: r(st.comp), vizMs: r(st.viz), gpuMs: r(st.gpu), rasterN: st.rasterN } : {}) };
}

(async () => {
  const browser = await chromium.launch({ args: GPU_ARGS });
  const save = process.env.PERF_SAVE_IN ? JSON.parse(fs.readFileSync(process.env.PERF_SAVE_IN, 'utf8')) : await makeSave(browser, FACTION); // C.902: 뽑아 둔 세이브 다시 쓰기
  if (process.env.PERF_SAVE_OUT) fs.writeFileSync(process.env.PERF_SAVE_OUT, JSON.stringify(save));
  const server = process.env.PERF_URL ? { url: process.env.PERF_URL, stop() {} } : await startVite(['preview'], 5197);
  const out = { when: new Date().toISOString(), cpuThrottle: RATE, viewport: '796x384 touch', faction: FACTION, rows: [] };
  try {
    const ctx = await browser.newContext({ viewport: { width: 796, height: 384 }, deviceScaleFactor: Number(process.env.PERF_DPR || 3), isMobile: true, hasTouch: true });
    const page = await ctx.newPage();
    page.on('pageerror', (e) => console.log('pageerror', e.message));
    await ctx.addInitScript(install);
    const cdp = await ctx.newCDPSession(page);
    const url = `${server.url}?test=1`;
    await page.goto(url);
    await page.evaluate((d) => { localStorage.clear(); for (const k in d) localStorage.setItem(k, d[k]); }, save);
    await page.goto(url);
    await page.getByRole('button', { name: '이어하기' }).click({ timeout: 8000 });
    await page.locator(SCENE === 'battle' ? '.bha-lcd .bha-battle' : '.bha-lcd .bha-room').first().waitFor({ timeout: 40000 });
    await page.waitForTimeout(Number(process.env.PERF_ROOM_WAIT ?? 2000)); // C.902: 0 = 방이 뜨자마자 여는 첫 창(켠 직후)
    const wait = (ms) => page.waitForTimeout(ms);
    const lcd = page.locator('.bha-lcd');
    const throttle = (on) => cdp.send('Emulation.setCPUThrottlingRate', { rate: on ? RATE : 1 });
    const inRoom = () => page.evaluate(() => {
      const shown = (q) => [...document.querySelectorAll(q)].some((e) => e.getClientRects().length > 0);
      // 방 위를 덮은 창(도움말 등)이 없는가: 방 물건 한가운데를 짚어 그 물건이 나오는지
      const prop = document.querySelector('.bha-lcd .bha-prop--chest');
      const r = prop && prop.getBoundingClientRect();
      const top = r && document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
      return shown('.bha-lcd .bha-room:not(.bha-market):not(.bha-worldmap)') && !shown('.bha-lcd [data-dev-layer]') && !shown('.bha-lcd .bha-homedock__tray') && !!top && !!prop && prop.contains(top);
    });
    /** 방으로 (느림 끔): 뒤로를 눌러 가며 방·창 없음이 될 때까지 (방에서 뒤로 = '처음 화면으로' 확인 창이라, 방이면 누르지 않는다) */
    const home = async () => {
      await throttle(false);
      if (SCENE === 'battle') { // C.895: 전투 = 일시정지 창의 [계속]
        const go = lcd.locator('.bha-overlay').getByRole('button', { name: '계속' });
        if (await go.count()) await go.first().tap({ force: true }).catch(() => {});
        await wait(500);
        return;
      }
      for (let i = 0; i < 8 && !(await inRoom()); i++) {
        const b = page.locator('.bha-lcd [data-space-back]').first();
        const x = page.locator('.bha-lcd button[aria-label="닫기"]').filter({ visible: true }).last();
        if (await b.count()) await b.click({ timeout: 1500 }).catch(() => {});
        else if (i >= 2 && (await x.count())) await x.click({ timeout: 1500, force: true }).catch(() => {}); // 뒤로가 안 듣는 창(도움말 등)은 [닫기]
        else await page.keyboard.press('Escape');
        await wait(450);
      }
      if (!(await inRoom())) { if (SHOTS) await page.screenshot({ path: path.join(SHOTS, `stuck-${Date.now()}.png`) }); throw new Error('방으로 못 돌아옴'); }
      await wait(300);
    };
    const tray = (label) => async () => { await lcd.getByRole('button', { name: '더보기' }).tap(); await wait(500); return page.locator('.bha-homedock__tray').getByRole('button', { name: label, exact: true }); };
    const sel = (s) => async () => page.locator(s).first();
    // 이름 · 여는 길(잴 누름 직전까지 가서 누를 것을 돌려준다)
    const WINDOWS = (SCENE === 'battle' ? [
      ['전투 일시정지', sel('.bha-lcd button[aria-label*="일시정지"]')], // C.895: 전투 창 막
    ] : [
      ['처음 화면 확인', tray('처음 화면')], // C.895: 글 한 줄짜리 확인 창 — 창이 뜰 때마다 드는 전역 비용의 기준
      ['더보기', async () => lcd.getByRole('button', { name: '더보기' })],
      ['식사 줄', sel('.bha-homedock__carebtn--feed')],
      ['소모품', sel('.bha-homedock__carebtn--items')],
      ['대기 보상', sel('.bha-homedock__idle')],
      ['상태', sel('.bha-room__status')],
      ['상태 설명', sel('.bha-room__statusinfo')],
      ['캐릭터', sel('.bha-lcd .bha-char')],
      ['가방', sel('.bha-prop--chest')],
      ['책장', sel('.bha-prop--book')],
      ['수련장', sel('.bha-prop--altar')],
      ['붕옥', sel('.bha-prop--hogyoku')],
      ['월드맵', sel('.bha-prop--outside')],
      ['설정', tray('설정')],
      ['도움말', tray('도움말')],
      ['장터 상점', async () => { await page.locator('.bha-prop--outside').tap(); await wait(900); await page.locator('.bha-worldmap [data-place="market"]').tap(); await wait(3500); return page.locator('.bha-market [data-spot="shop"]').first(); }],
      ['가방 스킨 탭', async () => { await page.locator('.bha-prop--chest').tap(); await wait(900); return page.locator('.bha-lcd .bha-itemtab').filter({ hasText: /^스킨/ }).first(); }],
      ...['진화체', '길리안', '아쥬커스', '아란칼', '초월자', '공격 이펙트', '기기', '꾸밈', '펫'].map((sub) => [`스킨 ${sub}`, async () => { await page.locator('.bha-prop--chest').tap(); await wait(900); await page.locator('.bha-lcd .bha-itemtab').filter({ hasText: /^스킨/ }).first().tap(); await wait(900); return page.locator('.bha-lcd .bha-skinbox .bha-itemtab, .bha-lcd .bha-skinbox button').filter({ hasText: sub }).first(); }]),
      ['펫 창', async () => { await page.locator('.bha-prop--chest').tap(); await wait(900); await page.locator('.bha-lcd .bha-itemtab').filter({ hasText: /^펫/ }).first().tap(); await wait(900); return page.locator('.bha-lcd .bha-itemgrid > *').first(); }], // C.888: 펫 상세 창
      ['가방 펫 탭', async () => { await page.locator('.bha-prop--chest').tap(); await wait(900); return page.locator('.bha-lcd .bha-itemtab').filter({ hasText: /^펫/ }).first(); }],
    ]).filter(([n]) => !ONLY || ONLY.some((q) => (process.env.PERF_EXACT ? n === q : n.includes(q))));

    const openOnce = async (name, go, trace) => {
      await home();
      const target = await go();
      if (!(await target.count())) return null;
      if (SETTLE_MS) await wait(SETTLE_MS); // 느림을 켜기 전에(실제 시간으로) 방이 한가해질 때까지
      await throttle(true);
      await wait(400);
      if (trace && PROFILE) {
        await cdp.send('Profiler.enable');
        await cdp.send('Profiler.setSamplingInterval', { interval: 200 });
        await cdp.send('Profiler.start');
      } else if (trace && !HOLD) await browser.startTracing(page, { categories: ['devtools.timeline', 'disabled-by-default-devtools.timeline', 'blink.user_timing', ...DIAG, ...STAGE_CATS] });
      await page.evaluate((prof) => { window.__open.armed = true; window.__open.profile = prof; }, !!(trace && PROFILE));
      await target.tap({ timeout: 8000, force: true });
      await wait(WATCH_MS);
      let held = null;
      if (trace && HOLD) { await browser.startTracing(page, { categories: ['devtools.timeline', 'disabled-by-default-devtools.timeline'] }); await wait(HOLD_MS); held = holdSum(await browser.stopTracing()); }
      if (SHOTS) await page.screenshot({ path: path.join(SHOTS, `${name.replace(/\s+/g, '_')}.png`) });
      const r = await page.evaluate(() => { const r = window.__open.rec; if (!r) return null; r.stop(); delete r.stop; return r; });
      // 그림 통계 (C.886): 화면의 <img>·캔버스 수, 원본 화소 합(디코드 메모리·시간 몫), 보이는 화소 합, 서로 다른 주소 수
      const pics = await page.evaluate(() => {
        const lcd = document.querySelector('.bha-lcd') || document.body;
        const imgs = [...lcd.querySelectorAll('img')].filter((i) => i.getClientRects().length);
        const cv = [...lcd.querySelectorAll('canvas')].filter((c) => c.getClientRects().length);
        const mp = (n) => Math.round(n / 10000) / 100;
        const list = [...new Map(imgs.map((i) => [i.currentSrc.replace(/^.*\/(art|art-thumb)\//, '$1/'), `${i.naturalWidth}x${i.naturalHeight}`])).entries()].map(([u, s]) => `${u} ${s}`);
        return { list, imgs: imgs.length, urls: new Set(imgs.map((i) => i.currentSrc)).size, natMP: mp(imgs.reduce((a, i) => a + i.naturalWidth * i.naturalHeight, 0)), shownMP: mp(imgs.reduce((a, i) => { const b = i.getBoundingClientRect(); return a + b.width * b.height; }, 0)), canvases: cv.length, canvasMP: mp(cv.reduce((a, c) => a + c.width * c.height, 0)) };
      }).catch(() => null);
      if (process.env.PERF_URLS && pics) console.log(`[${name}] 그림 주소:\n  ${pics.list.join('\n  ')}`); // PERF_URLS=1 (C.887): 보이는 그림 주소·원본 크기
      if (pics) delete pics.list;
      if (trace && PROFILE) {
        const { profile } = await cdp.send('Profiler.stop');
        await throttle(false);
        // 누른 때 = bhaTapMark 가 찍힌 첫 표본
        let from = null, tt = profile.startTime;
        const markIds = new Set(profile.nodes.filter((n) => n.callFrame.functionName === 'bhaTapMark').map((n) => n.id));
        for (let i = 0; i < profile.samples.length && from === null; i++) { tt += profile.timeDeltas[i]; if (markIds.has(profile.samples[i])) from = tt; }
        if (from === null) from = profile.startTime;
        const to = from + (PROFILE_SPAN || (r.shown ? r.shown.at : 400)) * 1000;
        const p = profileTop(profile, from, to, PROFILE_TOP);
        console.log(`\n### ${name} — 누름 → 화면 표시 ${r.shown ? Math.round(r.shown.at) : '?'}ms 중 JS ${p.total}ms (처리 끝 ${r.shown ? Math.round(r.shown.procEnd) : '?'}ms)`);
        console.log('| 함수 | 포함 ms | 자체 ms |\n|---|---|---|');
        for (const x of p.rows) console.log(`| ${x.fn} | ${x.incl} | ${x.self} |`);
      }
      const t = held ? held : trace && !PROFILE ? traceSum(await (async () => { const buf = await browser.stopTracing(); if (TRACE_DIR) fs.writeFileSync(path.join(TRACE_DIR, `${name.replace(/\s+/g, '_')}.json`), buf); return buf; })()) : {};
      await throttle(false);
      if (!r) return null;
      const settled = Math.max(r.shown ? r.shown.at : 0, r.lastChange || 0, r.lastImg || 0, ...r.long.map(([s, d]) => s + d));
      // 첫 프레임: 창이 누름 처리 안에서 그려졌으면(대부분) 브라우저가 잰 '그 누름 뒤 화면 표시 시각', 나중에(타이머) 그려졌으면 그린 뒤 첫 프레임(rAF 뒤 — 조금 늦게 찍힌다)
      //   누름 뒤 0.5초 넘게 지나 생긴 변화는 이 누름과 상관없는 것(방 말풍선 등)으로 보고, 누름 뒤 화면 표시 시각을 쓴다 (캐릭터 누름 = DOM 변화 없이 동작만)
      const sync = r.shown && (r.firstMut === null || r.firstMut <= r.shown.procEnd + 1 || r.firstMut > r.shown.procEnd + 500);
      r.first = sync ? r.shown.at : r.first;
      const visible = r.first === null ? null : Math.round(Math.max(r.first, r.animEnd || 0)); // C.895: 창이 다 보인 때(열기 연출 끝)
      return { first: r.first === null ? null : Math.round(r.first), visible, anims: r.anims, settled: Math.round(settled), added: r.added, imgLoads: r.imgLoads, longN: r.long.length, longMax: Math.max(0, ...r.long.map((x) => x[1])), maxFrame: Math.max(0, ...r.frames.slice(1)), pics, ...t };
    };

    for (const [name, go] of WINDOWS) {
      const a = await openOnce(name, go, PROFILE && PROFILE_FIRST).catch((e) => ({ err: String(e.message).split('\n')[0] }));
      if (!a || a.err) { console.log(`${name}: 건너뜀 ${a ? a.err : '(누를 것 없음)'}`); continue; }
      const b = await openOnce(name, go, false).catch(async (e) => { if (SHOTS) await page.screenshot({ path: path.join(SHOTS, `fail-${Date.now()}.png`) }); console.log(`${name} 2번째: ${String(e.message).split('\n')[0]}`); return null; });
      const c = process.env.PERF_NOTRACE || PROFILE_FIRST ? null : await openOnce(name, go, true).catch(() => null); // PERF_NOTRACE=1: 시간만(옛/새 번갈아 여러 번 잴 때)
      const row = { name, first1: a.first, visible1: a.visible, visible2: b?.visible ?? null, anims: a.anims, settled1: a.settled, long1: a.longN, longMax1: a.longMax, first2: b?.first ?? null, settled2: b?.settled ?? null, long2: b?.longN ?? null, longMax2: b?.longMax ?? null, added: a.added, imgLoads: a.imgLoads, trace: c };
      out.rows.push(row);
      console.log(JSON.stringify(row));
    }
    await home();
    // 표
    const pad = (v, n) => String(v ?? '-').padStart(n);
    console.log('\n| 창 | 처음: 누름 → 표시 / 다 보임(연출 끝) | 다시: 누름 → 표시 / 다 보임 | 열기 연출 |\n|---|---|---|---|');
    for (const r of out.rows) console.log(`| ${r.name} | ${pad(r.first1, 4)} / ${pad(r.visible1, 4)} | ${pad(r.first2, 4)} / ${pad(r.visible2, 4)} | ${(r.anims || []).join(' · ') || '없음'} |`);
    if (STAGES) {
      console.log('\n| 창 | 스크립트 | 스타일 ms(회/요소) | 레이아웃 | 페인트(넓이 천 px²) | 커밋 | 컴포지터 | 래스터(회) | 디코드 | 합성 Viz | GPU |\n|---|---|---|---|---|---|---|---|---|---|---|');
      for (const r of out.rows) { const t = r.trace || {}; console.log(`| ${r.name} | ${t.scriptMs} | ${t.styleMs} (${t.styleN}/${t.styleEl}) | ${t.layoutMs} | ${t.paintMs} (${t.paintKpx}) | ${t.commitMs} | ${t.compMs} | ${t.rasterMs} (${t.rasterN}) | ${t.decodeMs} | ${t.vizMs} | ${t.gpuMs} |`); }
    }
    console.log('\n| 창 | 처음: 첫 프레임 / 다 뜸 (ms) | 긴 작업(최대) | 다시: 첫 프레임 / 다 뜸 | 긴 작업(최대) | 새 요소 | 그림 | 스크립트 | 스타일(회) | 레이아웃(회) | 디코드(회) |');
    console.log('|---|---|---|---|---|---|---|---|---|---|---|');
    for (const r of out.rows) {
      const t = r.trace || {};
      console.log(`| ${r.name} | ${pad(r.first1, 4)} / ${pad(r.settled1, 4)} | ${r.long1}(${r.longMax1}) | ${pad(r.first2, 4)} / ${pad(r.settled2, 4)} | ${r.long2}(${r.longMax2}) | ${r.added} | ${r.imgLoads} | ${t.scriptMs ?? '-'} | ${t.styleMs ?? '-'}(${t.styleN ?? '-'}) | ${t.layoutMs ?? '-'}(${t.layoutN ?? '-'}) | ${t.decodeMs ?? '-'}(${t.decodeN ?? '-'}) |`);
    }
    await ctx.close();
  } finally {
    await browser.close();
    server.stop();
  }
  if (OUT) fs.writeFileSync(OUT, JSON.stringify(out, null, 1));
})();
