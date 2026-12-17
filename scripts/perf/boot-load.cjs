// 켤 때 로딩 측정 (C.902, GDD 17절): 빌드본 주소(PERF_URL)를 폰 796×384 터치 · 화소 3배 · CPU 4배로 열어
//   처음 접속(새 브라우저 판 — 캐시·서비스 워커 없음) · 두 번째 접속(다시 불러오기 — 캐시 있음)마다 '주소 열기 → 처음 화면 [이어하기] 보임' 시간,
//   그리고 새 빌드면 window.__bhaBoot(받은 그림 수·최대 대기 넘김·디코드 메모리)을 5회 중앙값으로 적는다.
// 사용: node scripts/perf/boot-load.cjs <세이브.json> [결과.json]   (세이브 = open-windows.cjs 의 PERF_SAVE_OUT)
//   + 이어서 [이어하기] → 방·화면 안 그림 다 그려짐(roomMs, 주소 열기부터)
//   PERF_URL=http://localhost:5302/ · PERF_PAUSE=8000(처음 → 두 번째 사이) · PERF_RUNS=5 · PERF_RATE=4 · PERF_DPR=3 · PERF_SHOT=<폴더> (로딩 화면 캡처 phone/pc 1배)
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('playwright');

const SAVE = JSON.parse(fs.readFileSync(process.argv[2], 'utf8'));
const OUT = process.argv[3] || null;
const URL0 = process.env.PERF_URL || 'http://localhost:5302/';
const RUNS = Number(process.env.PERF_RUNS || 5);
const RATE = Number(process.env.PERF_RATE || 4);
const SHOT = process.env.PERF_SHOT || null;
const med = (a) => { const s = [...a].sort((x, y) => x - y); return s.length ? s[Math.floor(s.length / 2)] : null; };

async function openOnce(page, reload) {
  const t0 = Date.now();
  if (reload) await page.reload({ waitUntil: 'commit' });
  else await page.goto(`${URL0}?test=1`, { waitUntil: 'commit' });
  await page.getByRole('button', { name: '이어하기' }).waitFor({ timeout: 60000 });
  const ms = Date.now() - t0;
  const boot = await page.evaluate(() => window.__bhaBoot ?? null);
  // 이어서 바로 [이어하기] → 방이 뜨고 화면 안 그림이 다 그려질 때까지 (옛 빌드는 그림을 이때 받는다 — 끝에서 끝 비교)
  await page.getByRole('button', { name: '이어하기' }).click();
  await page.locator('.bha-lcd .bha-room').first().waitFor({ timeout: 60000 });
  await page.waitForFunction(() => [...document.querySelectorAll('.bha-lcd img')].every((i) => i.complete), null, { timeout: 60000, polling: 50 });
  const roomMs = Date.now() - t0;
  return { ms, roomMs, boot };
}

(async () => {
  const browser = await chromium.launch();
  const rows = { cold: [], warm: [] };
  try {
    for (let i = 0; i < RUNS; i++) {
      const ctx = await browser.newContext({ viewport: { width: 796, height: 384 }, deviceScaleFactor: Number(process.env.PERF_DPR || 3), isMobile: true, hasTouch: true });
      await ctx.addInitScript((d) => { if (!localStorage.getItem('__seeded')) { for (const k in d) localStorage.setItem(k, d[k]); localStorage.setItem('__seeded', '1'); } }, SAVE);
      const page = await ctx.newPage();
      const cdp = await ctx.newCDPSession(page);
      await cdp.send('Emulation.setCPUThrottlingRate', { rate: RATE });
      rows.cold.push(await openOnce(page, false));
      await page.waitForTimeout(Number(process.env.PERF_PAUSE || 8000)); // 서비스 워커 설치·그림 캐시가 끝나게 (두 번째 접속 = 나중에 다시 켬)
      rows.warm.push(await openOnce(page, true));
      if (SHOT && i === 0) {
        fs.mkdirSync(SHOT, { recursive: true });
        for (const [name, vp] of [['loading-phone', { width: 796, height: 384 }], ['loading-pc', { width: 1280, height: 720 }]]) {
          const c2 = await browser.newContext({ viewport: vp, deviceScaleFactor: 1 });
          await c2.addInitScript((d) => { for (const k in d) localStorage.setItem(k, d[k]); }, SAVE);
          const p2 = await c2.newPage();
          await c2.route('**/art/**', async (r) => { await new Promise((res) => setTimeout(res, 300)); await r.continue(); }); // 로딩을 길게 — 캡처용
          await p2.goto(`${URL0}?test=1`);
          await p2.locator('.bha-boot .bha-meter').waitFor({ timeout: 20000 });
          await p2.waitForTimeout(700);
          await p2.screenshot({ path: path.join(SHOT, `${name}.png`) });
          await c2.close();
        }
      }
      await ctx.close();
    }
  } finally {
    await browser.close();
  }
  const sum = (k) => ({
    ms: med(rows[k].map((r) => r.ms)),
    all: rows[k].map((r) => r.ms),
    roomMs: med(rows[k].map((r) => r.roomMs)),
    roomAll: rows[k].map((r) => r.roomMs),
    boot: rows[k][0]?.boot ? {
      total: rows[k][0].boot.total, timedOut: rows[k].filter((r) => r.boot?.timedOut).length,
      loadMs: med(rows[k].map((r) => Math.round(r.boot.ms))),
      pinned: rows[k][0].boot.mem.pinned, pinnedMB: +(rows[k][0].boot.mem.pinnedBytes / 1048576).toFixed(1),
      cards: rows[k][0].boot.memCards.pinned, cardsMB: +(rows[k][0].boot.memCards.pinnedBytes / 1048576).toFixed(1),
    } : null,
  });
  const res = { url: URL0, rate: RATE, runs: RUNS, cold: sum('cold'), warm: sum('warm') };
  console.log(JSON.stringify(res, null, 1));
  if (OUT) fs.writeFileSync(OUT, JSON.stringify(res, null, 1));
})();
