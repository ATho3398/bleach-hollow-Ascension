// L5 재시안: ②안(가운데 큰 1번 + 둘레 4칸) 배치 그대로, 진화체 메인 블록(1번, 뺄 수 없음)만 강조하는 3안.
// 실행: node docs/layouts/pending/src/l5b-wire.cjs
const { chromium } = require('playwright');
const path = require('path');
const OUT = path.join(__dirname, '..');

const b = (x, y, w, h, t = '', cls = '', st = '') =>
  `<div class="b ${cls}" style="left:${x}px;top:${y}px;width:${w}px;height:${h}px;${st}">${t}</div>`;
const ln = (x1, y1, x2, y2, cls = '') => {
  const L = Math.hypot(x2 - x1, y2 - y1), a = (Math.atan2(y2 - y1, x2 - x1) * 180) / Math.PI;
  return `<div class="ln ${cls}" style="left:${x1}px;top:${y1}px;width:${L}px;transform:rotate(${a}deg)"></div>`;
};
const css = `
body{margin:0;background:#fff;font:12px 'WenQuanYi Zen Hei',sans-serif;color:#333}
.f{position:relative;width:844px;height:390px;background:#f4f4f4;overflow:hidden;outline:1px solid #999}
.b{position:absolute;box-sizing:border-box;background:#cfcfcf;border:1px solid #888;display:flex;align-items:center;justify-content:center;text-align:center;line-height:1.2;flex-direction:column}
.bar{background:#dedede;border:none;border-bottom:1px solid #999}
.zone{background:#e8e8e8;border:1px dashed #999;justify-content:flex-start;padding-top:4px}
.lbl{background:none;border:none;font-weight:bold;align-items:flex-start}
.note{background:none;border:none;font-size:11px;color:#555;align-items:flex-start;text-align:left}
.on{border:3px solid #333}
.empty{background:#f8f8f8;border:2px dashed #888;color:#777}
.full{background:#b4b4b4;border:2px solid #666;color:#fff;font-weight:bold}
.main{background:#7a7a7a;color:#fff;font-weight:bold}
.ln{position:absolute;height:0;border-top:2px dashed #888;transform-origin:0 0}
.ln.solid{border-top:4px solid #555}
.tag{background:#333;color:#fff;border:none;font-size:11px;font-weight:bold}
.ring{border-radius:50%;background:none}
.dots{background-image:radial-gradient(#bbb 1px,transparent 1.5px);background-size:8px 8px;background-color:#ececec}
`;
const top = () =>
  b(0, 0, 844, 34, '', 'bar') +
  ['장비', '무기', '슬롯', '재료'].map((t, i) => b(10 + i * 62, 6, 56, 22, t, t === '슬롯' ? 'on' : '')).join('') +
  b(728, 6, 100, 22, '재화');
const traits = () =>
  b(436, 42, 396, 340, '', 'zone') + b(446, 46, 200, 18, '내 특성 카드', 'lbl') +
  [...Array(12)].map((_, i) => b(452 + (i % 4) * 92, 74 + Math.floor(i / 4) * 98, 84, 90, '특성')).join('');
const head = () => b(12, 42, 414, 340, '', 'zone') + b(22, 46, 140, 18, '블록 장착', 'lbl') + b(300, 46, 116, 18, '본체 슬롯 3 / 5', 'lbl');
const side = (n, x, y) =>
  n <= 3 ? b(x, y, 70, 70, `${n}<br>블록 그림`, 'full') : b(x, y, 70, 70, `${n}<br>＋<br>비어 있음`, 'empty');
const SIDES = [[2, 64, 90], [3, 304, 90], [4, 64, 270], [5, 304, 270]];
const cx = 219, cy = 214;

const V = {
  // ① 굵은 겹테두리 + 위 '메인' 띠 + 자물쇠(뺄 수 없음)
  1: () => {
    let s = head();
    SIDES.forEach(([, x, y]) => (s += ln(cx, cy, x + 35, y + 35)));
    SIDES.forEach(([n, x, y]) => (s += side(n, x, y)));
    s += b(cx - 66, cy - 66, 132, 132, '', '', 'background:none;border:6px double #222');
    s += b(cx - 55, cy - 55, 110, 110, '진화체<br>메인 블록 그림', 'main', 'border:2px solid #333');
    s += b(cx - 40, cy - 80, 80, 20, '메인', 'tag');
    s += b(cx + 34, cy + 34, 24, 24, '🔒', '', 'background:#fff;border:2px solid #333;border-radius:50%');
    s += b(22, 350, 394, 16, '굵은 겹테두리 + 위 띠 + 자물쇠(뺄 수 없음) · 둘레 2~5는 얇은 틀', 'note');
    return s;
  },
  // ② 뒤에 동심원 후광 + 아래 이름표, 둘레 칸은 흐리게 작게
  2: () => {
    let s = head();
    s += b(cx - 100, cy - 100, 200, 200, '', 'ring', 'border:1px solid #aaa;background:#e0e0e0');
    s += b(cx - 82, cy - 82, 164, 164, '', 'ring', 'border:2px solid #999;background:#d6d6d6');
    SIDES.forEach(([n, x, y]) => (s += `<div style="opacity:.75">${side(n, x + (x < cx ? -8 : 8), y + (y < cy ? -8 : 8))}</div>`));
    s += b(cx - 55, cy - 55, 110, 110, '진화체<br>메인 블록 그림', 'main', 'border:3px solid #333');
    s += b(cx - 70, cy + 64, 140, 22, '🔒 진화체 이름 · 고정', 'tag');
    s += b(22, 350, 394, 16, '뒤에 원형 후광 + 아래 이름표(고정) · 둘레 칸은 흐리게', 'note');
    return s;
  },
  // ③ 메인 칸에서 굵은 실선이 둘레로 뻗음(체인 시작점) + 받침 원판 + 귀퉁이 장식
  3: () => {
    let s = head();
    s += b(cx - 92, cy - 92, 184, 184, '', 'ring dots', 'border:2px solid #888');
    SIDES.forEach(([, x, y]) => (s += ln(cx, cy, x + 35, y + 35, 'solid')));
    SIDES.forEach(([n, x, y]) => (s += side(n, x, y)));
    s += b(cx - 55, cy - 55, 110, 110, '진화체<br>메인 블록 그림', 'main', 'border:3px solid #222');
    [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([dx, dy]) =>
      (s += b(cx + dx * 60 - 7, cy + dy * 60 - 7, 14, 14, '', '', 'background:#222;border:none;transform:rotate(45deg)')));
    s += b(cx - 26, cy + 30, 52, 18, '🔒 고정', 'tag');
    s += b(22, 350, 394, 16, '점무늬 받침 원판 + 귀퉁이 마름모 + 굵은 실선(체인 시작) · 칸 안 고정 표시', 'note');
    return s;
  },
};

(async () => {
  const br = await chromium.launch();
  const pg = await br.newPage({ viewport: { width: 1100, height: 420 }, deviceScaleFactor: 2 });
  for (const k of [1, 2, 3]) {
    const html = top() + V[k]() + traits();
    await pg.setContent(`<style>${css}</style><div style="display:flex;gap:24px;align-items:flex-start;padding:4px">
      <div class="f">${html}</div>
      <div style="width:180px;height:390px;position:relative;outline:2px solid #555;border-radius:14px;overflow:hidden;background:#ddd">
        <div style="position:absolute;left:0;top:0;transform-origin:0 0;transform:translate(180px,0) rotate(90deg) scale(0.4621)"><div class="f">${html}</div></div>
      </div>
      <div style="font:11px 'WenQuanYi Zen Hei';color:#555;width:60px;margin-top:4px">세로 폰<br>(90° 회전)</div></div>`);
    await (await pg.$('body > div')).screenshot({ path: path.join(OUT, `blockslot-B${k}.png`) });
  }
  await br.close();
})();
