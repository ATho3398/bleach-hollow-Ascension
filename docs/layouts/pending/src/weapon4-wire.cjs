// L4 무기 탭 와이어프레임 (회색 도형 + 라벨만). 실행: node docs/layouts/pending/src/weapon4-wire.cjs
const { chromium } = require('playwright');
const path = require('path');
const OUT = path.join(__dirname, '..');

// b(x,y,w,h,label,opts) = 사각형, c(x,y,d,label) = 원
const b = (x, y, w, h, t = '', o = {}) =>
  `<div class="b ${o.cls || ''}" style="left:${x}px;top:${y}px;width:${w}px;height:${h}px;${o.st || ''}">${t}</div>`;
const c = (x, y, d, t = '', o = {}) =>
  `<div class="b c ${o.cls || ''}" style="left:${x}px;top:${y}px;width:${d}px;height:${d}px;${o.st || ''}">${t}</div>`;
const tag = (x, y, t, o = {}) => b(x, y, 64, 18, t, { cls: 'tag ' + (o.cls || '') });

const top = () =>
  b(0, 0, 844, 34, '', { cls: 'bar' }) +
  ['장비', '무기', '재료', '기타'].map((t, i) => b(10 + i * 62, 6, 56, 22, t, { cls: i === 1 ? 'on' : '' })).join('') +
  b(620, 6, 100, 22, '재화 1') + b(728, 6, 100, 22, '재화 2');

const ability = (x, y, w, h) => b(x, y, w, h, '무기 능력', { cls: 'zone' });
const engrave = (x, y, vertical) => {
  const s = ['+10', '+50 🔒', '+100 🔒'];
  return vertical
    ? b(x, y, 150, 104, '', { cls: 'zone' }) + b(x + 6, y + 4, 138, 16, '각인', { cls: 'lbl' }) +
        s.map((t, i) => b(x + 8, y + 24 + i * 26, 134, 22, t)).join('')
    : b(x, y, 240, 50, '', { cls: 'zone' }) + b(x + 6, y + 2, 60, 16, '각인', { cls: 'lbl' }) +
        s.map((t, i) => b(x + 8 + i * 77, y + 22, 70, 22, t)).join('');
};
const detailBody = (x, y, w, name) =>
  b(x, y, w, 22, `${name} · +n / 100`, { cls: 'h' }) +
  b(x, y + 30, w, 10, '', { cls: 'gauge' }) +
  b(x, y + 50, (w - 30) / 2, 40, '지금 효과') + b(x + (w - 30) / 2, y + 50, 30, 40, '→', { cls: 'lbl' }) +
  b(x + (w + 30) / 2, y + 50, (w - 30) / 2, 40, '다음 효과') +
  b(x, y + 100, 70, 24, '재료 칩', { cls: 'chip' }) + b(x + 78, y + 100, 70, 24, '재료 칩', { cls: 'chip' }) +
  b(x + w - 110, y + 132, 110, 34, '[강화]', { cls: 'btn' });

const S = {};

// ① 가로 조립 칼 + 부위별 +n/100 표, 누르면 가운데 팝업
const a1 = () =>
  top() +
  engrave(594, 44, false) +
  b(110, 152, 150, 26, '손잡이(막대)') + c(266, 130, 70, '코등이(원)') + b(342, 148, 400, 34, '칼날(막대)') +
  tag(153, 196, '+n/100') + tag(269, 206, '+n/100') + tag(510, 196, '+n/100') +
  b(20, 44, 220, 22, '무기 이름 · 부위 합', { cls: 'lbl' }) +
  ability(20, 300, 804, 80);
S['1-main'] = a1();
S['1-detail'] =
  a1() + b(0, 0, 844, 390, '', { cls: 'dim' }) +
  b(152, 40, 540, 310, '', { cls: 'pop' }) + b(664, 48, 20, 20, 'X') +
  b(168, 70, 210, 230, '', { cls: 'zone' }) + c(213, 125, 120, '코등이 확대') +
  detailBody(396, 76, 280, '코등이');

// ② 부위 3칸 진열(코등이 원 · 칼날/손잡이 세로) + 오른쪽 각인·무기 능력, 누르면 아래에서 판이 올라옴
const a2 = (sel) => {
  const slot = (x, t, inner, on) =>
    b(x, 46, 150, 300, '', { cls: 'zone' + (on ? ' sel' : '') }) + inner + b(x + 10, 52, 130, 18, t, { cls: 'lbl' }) + tag(x + 43, 320, '+n/100');
  return top() +
    slot(16, '손잡이', b(76, 90, 30, 210, '손잡이'), sel === 0) +
    slot(176, '코등이', c(201, 140, 100, '코등이(원)'), sel === 1) +
    slot(336, '칼날', b(396, 80, 30, 230, '칼날'), sel === 2) +
    engrave(500, 46, true).replace(/width:150px/, 'width:150px') +
    b(658, 46, 172, 104, '무기 이름 · 부위 합', { cls: 'zone' }) +
    ability(500, 160, 330, 186);
};
S['2-main'] = a2(-1);
S['2-detail'] =
  a2(1) + b(0, 0, 844, 390, '', { cls: 'dim' }) +
  b(0, 200, 844, 190, '', { cls: 'pop' }) + b(380, 206, 84, 6, '', { cls: 'grip' }) + b(812, 210, 20, 20, 'X') +
  c(40, 230, 120, '코등이 확대') + detailBody(200, 222, 600, '코등이');

// ③ 왼쪽 세로 칼 + 오른쪽 고른 부위 상세(팝업 없이 한 화면에서 강화)
const a3 = (sel) => {
  const on = (i) => (sel === i ? 'sel' : '');
  const names = ['칼날', '코등이', '손잡이', '각인'];
  return top() +
    b(16, 42, 210, 340, '', { cls: 'zone' }) +
    b(106, 50, 30, 190, '칼날', { cls: on(0) }) + c(81, 240, 80, '코등이', { cls: on(1) }) +
    b(108, 322, 26, 54, '손잡이', { cls: on(2) }) +
    tag(150, 130, '+n/100') + tag(150, 270, '+n/100') + tag(150, 340, '+n/100') +
    names.map((t, i) => b(240 + i * 92, 44, 86, 26, t, { cls: 'chip ' + on(i) })).join('') +
    b(240, 78, 590, 222, '', { cls: 'zone' }) +
    (sel === 3
      ? b(254, 88, 560, 22, '각인 · 열린 칸 1 / 3', { cls: 'h' }) +
        ['+10 열림', '+50 🔒', '+100 🔒'].map((t, i) => b(254 + i * 190, 122, 180, 90, t)).join('') +
        b(254, 222, 70, 24, '재료 칩', { cls: 'chip' }) + b(704, 254, 110, 34, '[각인]', { cls: 'btn' })
      : detailBody(254, 90, 560, names[sel])) +
    ability(240, 308, 590, 74);
};
S['3-main'] = a3(0);
S['3-detail'] = a3(3);

const css = `
body{margin:0;background:#fff;font:12px 'WenQuanYi Zen Hei',sans-serif;color:#333}
#f{position:relative;width:844px;height:390px;background:#f4f4f4;overflow:hidden;outline:1px solid #999}
.b{position:absolute;box-sizing:border-box;background:#cfcfcf;border:1px solid #888;display:flex;align-items:center;justify-content:center;text-align:center;line-height:1.2}
.c{border-radius:50%}
.bar{background:#dedede;border:none;border-bottom:1px solid #999}
.zone{background:#e8e8e8;border:1px dashed #999;align-items:flex-start;padding-top:4px}
.lbl{background:none;border:none;justify-content:flex-start;font-weight:bold}
.h{background:none;border:none;border-bottom:1px solid #888;justify-content:flex-start;font-weight:bold;font-size:13px}
.tag{background:#fff;font-size:11px}
.gauge{background:#ddd}
.chip{background:#eee;border-radius:12px}
.btn{background:#9a9a9a;color:#fff;font-weight:bold}
.on,.sel{border:3px solid #333!important}
.dim{background:rgba(0,0,0,.45);border:none}
.pop{background:#fafafa;border:2px solid #555}
.grip{background:#999;border:none;border-radius:3px}
`;

(async () => {
  const br = await chromium.launch();
  const pg = await br.newPage({ viewport: { width: 844, height: 390 }, deviceScaleFactor: 2 });
  for (const [k, html] of Object.entries(S)) {
    await pg.setContent(`<style>${css}</style><div id="f">${html}</div>`);
    await pg.screenshot({ path: path.join(OUT, `weapon4-${k}.png`) });
  }
  await br.close();
})();
