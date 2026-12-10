// L5 블록 장착 칸 · L6 적 도감 티어 테두리 — 와이어프레임(회색 도형 + 라벨). 실행: node docs/layouts/pending/src/l5l6-wire.cjs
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
.full{background:#a8a8a8;border:2px solid #555;color:#fff;font-weight:bold}
.ln{position:absolute;height:0;border-top:2px dashed #777;transform-origin:0 0}
.arr{background:none;border:none;font-size:16px;color:#555}
.chip{background:#eee;border-radius:10px;font-size:11px}
.sil{background:#9a9a9a;border-radius:40% 40% 10% 10%;border:none}
.art{background:#bdbdbd;border:1px solid #777;font-size:10px}
.stripe{background:repeating-linear-gradient(45deg,#e4e4e4 0 6px,#d2d2d2 6px 8px)}
.dots{background-image:radial-gradient(#bbb 1px,transparent 1.5px);background-size:8px 8px;background-color:#ececec}
`;
const top = (tab) =>
  b(0, 0, 844, 34, '', 'bar') +
  ['장비', '무기', '슬롯', '재료'].map((t, i) => b(10 + i * 62, 6, 56, 22, t, t === tab ? 'on' : '')).join('') +
  b(728, 6, 100, 22, '재화');

// ---------- L5 블록 장착 칸 ----------
// 찬 칸 = 1·2·3, 빈 칸 = 4·5
const slot = (x, y, s, n, big) =>
  n <= 3
    ? b(x, y, s, s, `${n}<br>블록 그림`, 'full' + (big ? ' on' : ''))
    : b(x, y, s, s, `${n}<br>＋<br>비어 있음`, 'empty');
const traits = () =>
  b(436, 42, 396, 340, '', 'zone') + b(446, 46, 200, 18, '내 특성 카드', 'lbl') +
  [...Array(12)].map((_, i) => b(452 + (i % 4) * 92, 74 + Math.floor(i / 4) * 98, 84, 90, '특성')).join('');
const panelHead = () => b(12, 42, 414, 340, '', 'zone') + b(22, 46, 140, 18, '블록 장착', 'lbl') + b(300, 46, 116, 18, '본체 슬롯 3 / 5', 'lbl');

const L5 = {
  // ① 한 줄 5칸 + 체인 화살표
  1: () => {
    let s = panelHead() + b(22, 92, 394, 16, '체인 순서 →', 'note');
    for (let i = 0; i < 5; i++) {
      s += slot(26 + i * 78, 128, 64, i + 1);
      if (i < 4) s += b(26 + i * 78 + 64, 150, 14, 20, '›', 'arr');
    }
    s += b(26, 214, 384, 40, '고른 칸 정보(블록 이름 · 효과 한 줄)', 'zone');
    s += b(26, 262, 384, 16, '빈 칸을 누르면 오른쪽 카드가 강조', 'note');
    return top('슬롯') + s + traits();
  },
  // ② 가운데 큰 칸(1번) + 네 귀퉁이 4칸
  2: () => {
    const cx = 219, cy = 214;
    let s = panelHead();
    s += ln(cx, cy, 99, 124) + ln(cx, cy, 339, 124) + ln(cx, cy, 99, 304) + ln(cx, cy, 339, 304);
    s += slot(cx - 55, cy - 55, 110, 1, true);
    [[2, 64, 90], [3, 304, 90], [4, 64, 270], [5, 304, 270]].forEach(([n, x, y]) => (s += slot(x, y, 70, n)));
    s += b(22, 350, 394, 16, '가운데 = 1번(체인 시작) · 둘레 = 2~5', 'note');
    return top('슬롯') + s + traits();
  },
  // ③ 지그재그 체인 길(위 3 · 아래 2), 칸을 잇는 선이 체인 순서
  3: () => {
    const pts = [[40, 108], [118, 200], [196, 108], [274, 200], [352, 108]].map(([x, y]) => [x - 10, y]);
    let s = panelHead();
    for (let i = 0; i < 4; i++) s += ln(pts[i][0] + 36, pts[i][1] + 36, pts[i + 1][0] + 36, pts[i + 1][1] + 36);
    pts.forEach(([x, y], i) => (s += slot(x, y, 72, i + 1)));
    s += b(26, 296, 384, 40, '고른 칸 정보(블록 이름 · 효과 한 줄)', 'zone');
    s += b(22, 350, 394, 16, '선 = 체인 순서 1 → 5', 'note');
    return top('슬롯') + s + traits();
  },
};

// ---------- L6 적 도감 티어 테두리 ----------
// 일반 · 강적 · 보스(강적·보스는 등급 호로→길리안→아쥬커스→바스트로데, 도감에서만 보임)
const corner = (x, y, w, h, size, thick) =>
  [[0, 0, 'top', 'left'], [w - size, 0, 'top', 'right'], [0, h - size, 'bottom', 'left'], [w - size, h - size, 'bottom', 'right']]
    .map(([dx, dy, v, hz]) => `<div class="b" style="left:${x + dx}px;top:${y + dy}px;width:${size}px;height:${size}px;background:none;border:none;border-${v}:${thick}px solid #333;border-${hz}:${thick}px solid #333"></div>`)
    .join('');
const pips = (x, y, n) => [...Array(4)].map((_, i) => b(x + i * 12, y, 9, 9, '', '', `border-radius:50%;background:${i < n ? '#444' : '#f4f4f4'};border:1px solid #444`)).join('');
const inner = (x, y, w, h, caught, name) =>
  caught
    ? b(x + w / 2 - 30, y + 26, 60, 58, '적 그림', 'art') + b(x, y + h - 26, w, 18, name, 'lbl', 'align-items:center')
    : b(x + w / 2 - 26, y + 28, 52, 56, '', 'sil') + b(x, y + h - 26, w, 18, '???', 'lbl', 'align-items:center');

const W = 104, H = 124;
const L6card = {
  // ① 테두리 굵기·겹줄 단계: 일반 1줄 → 강적 2줄 + 귀퉁이 → 보스 굵은 2줄 + 큰 귀퉁이 + 줄무늬 바탕
  1: (x, y, tier, caught, name) => {
    const st = [
      ['', 'border:1px solid #888'],
      ['dots', 'border:4px double #555'],
      ['stripe', 'border:6px double #222'],
    ][tier];
    return b(x, y, W, H, '', st[0], st[1] + ';background-color:' + (tier ? '' : '#e8e8e8')) +
      (tier === 1 ? corner(x - 3, y - 3, W + 6, H + 6, 12, 3) : '') +
      (tier === 2 ? corner(x - 6, y - 6, W + 12, H + 12, 22, 5) : '') +
      inner(x, y, W, H, caught, name);
  },
  // ② 같은 틀 + 머리띠·등급 점: 일반 = 없음 · 강적 = 위 띠 + 등급 점 1~4 · 보스 = 위·아래 띠 + 왕관 자리
  2: (x, y, tier, caught, name, grade = 0) => {
    let s = b(x, y, W, H, '', tier === 2 ? 'dots' : '', tier ? 'border:2px solid #333;background-color:#e8e8e8' : 'border:1px solid #888;background:#e8e8e8');
    if (tier >= 1) s += b(x, y, W, 16, tier === 1 ? '강적' : '보스', '', 'background:#777;color:#fff;border:none;font-size:10px');
    if (tier >= 1) s += pips(x + W - 52, y + 20, grade);
    if (tier === 2) s += b(x + W / 2 - 14, y - 12, 28, 14, '왕관', '', 'background:#444;color:#fff;font-size:9px;border:none') + b(x, y + H - 6, W, 6, '', '', 'background:#777;border:none');
    return s + inner(x, y + 6, W, H - 8, caught, name);
  },
  // ③ 틀 모양 단계: 일반 = 네모 · 강적 = 모서리 깎은 팔각 · 보스 = 방패형(위 꼭지 + 아래 뾰족) + 바깥 빛 테두리
  3: (x, y, tier, caught, name) => {
    const clip = [
      'none',
      'polygon(12px 0,calc(100% - 12px) 0,100% 12px,100% calc(100% - 12px),calc(100% - 12px) 100%,12px 100%,0 calc(100% - 12px),0 12px)',
      'polygon(50% 0,100% 10%,100% 82%,50% 100%,0 82%,0 10%)',
    ][tier];
    const out = tier ? b(x - 4, y - 4, W + 8, H + 8, '', '', `background:${tier === 2 ? '#333' : '#666'};border:none;clip-path:${clip}`) : '';
    return out + b(x, y, W, H, '', tier === 2 ? 'stripe' : '', `clip-path:${clip};border:${tier ? 'none' : '1px solid #888'};background-color:#e8e8e8`) + inner(x, y + (tier === 2 ? 4 : 0), W, H - 8, caught, name);
  },
};
const tierName = ['일반', '강적', '보스'];
const L6 = (k, notes) => {
  let s = top('') + b(0, 0, 844, 34, '', 'bar') + b(10, 6, 120, 22, '도감 · 적', 'on');
  s += b(16, 40, 100, 16, '잡기 전', 'lbl') + b(16, 206, 100, 16, '잡은 뒤', 'lbl');
  const grades = [0, 2, 4];
  for (let t = 0; t < 3; t++) {
    const x0 = 40 + t * 270;
    s += b(x0, 56, 240, 16, `${tierName[t]} n/전체`, 'note');
    s += L6card[k](x0 + 8, 78, t, false, '', 0);
    s += L6card[k](x0 + 128, 78, t, false, '', 0);
    s += L6card[k](x0 + 8, 228, t, true, tierName[t] + ' 이름', grades[t]);
    s += L6card[k](x0 + 128, 228, t, true, tierName[t] + ' 이름', t ? grades[t] - 1 : 0);
  }
  s += b(10, 364, 824, 22, notes, 'note');
  return s;
};

const shots = {
  'blockslot-1': L5[1](), 'blockslot-2': L5[2](), 'blockslot-3': L5[3](),
  'enemydex-1': L6(1, '색 제안(토큰): 일반 = --bha-line-2 · 강적 = --bha-chain3 · 보스 = --bha-rare · 바탕 무늬 = --bha-bg-2/--bha-bg-3 — 새 색 없음'),
  'enemydex-2': L6(2, '색 제안(토큰): 띠 강적 = --bha-danger · 보스 = --bha-rare · 등급 점 = --bha-special-a (점 수 = 호로 1 · 길리안 2 · 아쥬커스 3 · 바스트로데 4) — 새 색 없음'),
  'enemydex-3': L6(3, '색 제안(토큰): 일반 = --bha-line-2 · 강적 = --bha-chain3 · 보스 = --bha-rare + 바깥 빛 --bha-sp-hi — 새 색 없음'),
};

(async () => {
  const br = await chromium.launch();
  const pg = await br.newPage({ viewport: { width: 1100, height: 420 }, deviceScaleFactor: 2 });
  for (const [k, html] of Object.entries(shots)) {
    const rot = k.startsWith('blockslot');
    // 블록 칸은 오른쪽에 세로 폰 회전 모습(같은 화면을 90° 돌림, 0.46배)을 같이 둔다
    const page = rot
      ? `<div style="display:flex;gap:24px;align-items:flex-start;padding:4px">
           <div class="f">${html}</div>
           <div style="width:180px;height:390px;position:relative;outline:2px solid #555;border-radius:14px;overflow:hidden;background:#ddd">
             <div style="position:absolute;left:0;top:0;transform-origin:0 0;transform:translate(180px,0) rotate(90deg) scale(0.4621)"><div class="f">${html}</div></div>
           </div>
           <div style="font:11px 'WenQuanYi Zen Hei';color:#555;width:60px;margin-top:4px">세로 폰<br>(90° 회전)</div>
         </div>`
      : `<div style="padding:4px;display:inline-block"><div class="f">${html}</div></div>`;
    await pg.setContent(`<style>${css}</style>${page}`);
    const el = await pg.$('body > div');
    await el.screenshot({ path: path.join(OUT, `${k}.png`) });
  }
  await br.close();
})();
