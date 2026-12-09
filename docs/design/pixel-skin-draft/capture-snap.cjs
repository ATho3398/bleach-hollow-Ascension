// 픽셀 스킨 시안 2: '도트 1칸 = 정수 기기 px' 배율 맞춤 시제품 캡처 (사용자 2026-12-09 "여백 좀 늘려도 돼 … 여백 남는 부분을 게임 배경 색이랑 같은 색으로").
// 게임 코드는 그대로 두고, 캡처 때만 기기 transform 을 맞춘 배율로 덮어쓴다(실제 패치는 viewport.ts computeFit 에 같은 계산).
// 맞춤 규칙: 도트 1칸 = 2 CSS px. 기기 px/칸 = 2 × 배율 × 기기 밀도 → 내림 정수 n, 새 배율 = n ÷ (2 × 밀도). 가운데 자리도 기기 px 정수로.
// 실행: node docs/design/pixel-skin-draft/capture-snap.cjs → shots/snap-*.png
const path = require('node:path');
const fs = require('node:fs');
const { chromium } = require('playwright');
const { startServer } = require('../../../scripts/c276-proof.cjs');
const { openBattle, wait } = require('./battle-setup.cjs');

const OUT = path.join(__dirname, 'shots');
fs.mkdirSync(OUT, { recursive: true });

const CASES = [
  { name: 'frac-s23', viewport: { width: 780, height: 360 }, dsf: 3 },      // 갤럭시 S23 류 (배율 0.924)
  { name: 'frac-p7', viewport: { width: 915, height: 412 }, dsf: 2.625 },   // 픽셀 7 류 (배율 1.056)
  { name: 'frac-tab', viewport: { width: 1000, height: 520 }, dsf: 1.5 },   // 밀도 1.5 태블릿·창 (배율 1.185)
  { name: 'frac-portrait', viewport: { width: 360, height: 780 }, dsf: 3 }, // 세로로 든 S23 류
];

const skinOn = (page) => page.evaluate(async () => {
  const l = document.createElement('link');
  l.rel = 'stylesheet'; l.href = '/docs/design/pixel-skin-draft/pixel-skin.css';
  document.head.append(l);
  await new Promise((r) => { l.onload = r; l.onerror = r; });
  document.documentElement.dataset.bhaSkin = 'pixel';
  await document.fonts.ready;
});

// 지금 transform 에서 배율·회전을 읽어 맞춘 배율로 다시 놓는다
const snap = (page) => page.evaluate(() => {
  const dev = document.querySelector('.bha-dev');
  const m = new DOMMatrix(getComputedStyle(dev).transform);
  const s = Math.hypot(m.a, m.b);
  const rotated = Math.abs(m.b) > Math.abs(m.a);
  const dpr = devicePixelRatio, vw = innerWidth, vh = innerHeight;
  const w = dev.offsetWidth, h = dev.offsetHeight; // 기기 논리 크기
  const n = Math.max(1, Math.floor(2 * s * dpr + 1e-6));
  const s2 = n / (2 * dpr);
  const snapPx = (v) => Math.round(v * dpr) / dpr;
  const long = rotated ? vh : vw, short = rotated ? vw : vh;
  const ox = snapPx((long - w * s2) / 2), oy = snapPx((short - h * s2) / 2);
  // 몸체 층(여백 채움)은 실제 패치에선 맞춘 배율로 다시 잰다 — 시안에선 화면 끝까지 넉넉히 덮는다
  const fill = dev.querySelector('.bha-tama__fill');
  if (fill) { const pad = Math.ceil(Math.max(vw, vh) / s2); Object.assign(fill.style, { left: `${-pad}px`, top: `${-pad}px`, width: `${w + 2 * pad}px`, height: `${h + 2 * pad}px`, right: 'auto', bottom: 'auto', display: 'block' }); }
  dev.style.transform = rotated ? `translate(${vw - oy}px, ${ox}px) rotate(90deg) scale(${s2})` : `translate(${ox}px, ${oy}px) scale(${s2})`;
  return { before: +(2 * s * dpr).toFixed(3), after: n, scaleBefore: +s.toFixed(4), scaleAfter: +s2.toFixed(4), shrink: `${((1 - s2 / s) * 100).toFixed(1)}%` };
});

(async () => {
  const srv = await startServer();
  const browser = await chromium.launch();
  const errors = [];
  const facts = {};
  try {
    for (const c of CASES) {
      const ctx = await browser.newContext({ viewport: c.viewport, deviceScaleFactor: c.dsf, isMobile: true, hasTouch: true });
      const page = await ctx.newPage();
      page.on('pageerror', (e) => errors.push(`${c.name}: ${e.message}`));
      await openBattle(page, srv.url, 'hollow');
      await skinOn(page); await wait(300);
      await page.evaluate(() => document.getAnimations().forEach((a) => a.pause()));
      await page.screenshot({ path: path.join(OUT, `snap-${c.name}-before.png`) });
      facts[c.name] = await snap(page); await wait(150);
      await page.screenshot({ path: path.join(OUT, `snap-${c.name}-after.png`) });
      console.log(c.name, JSON.stringify(facts[c.name]));
      await ctx.close();
    }
    fs.writeFileSync(path.join(OUT, 'snap-facts.json'), JSON.stringify(facts, null, 2));
  } finally {
    await browser.close(); srv.stop();
    console.log('errors', errors.length, errors.slice(0, 5));
  }
})();
