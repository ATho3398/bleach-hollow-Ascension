// L8 홈 상태창 위치 와이어프레임 3안. 방 물건 자리 = 종족 설정 layout(%, 머리줄 44px·아래 버튼 줄 56px 사이 방 영역 기준).
// 실행: node docs/layouts/pending/src/homehud-wire.cjs
const { chromium } = require('playwright');
const path = require('path');
const OUT = path.join(__dirname, '..');

const b = (x, y, w, h, t = '', cls = '', st = '') =>
  `<div class="b ${cls}" style="left:${x}px;top:${y}px;width:${w}px;height:${h}px;${st}">${t}</div>`;
const css = `
body{margin:0;background:#fff;font:12px 'WenQuanYi Zen Hei',sans-serif;color:#333}
.f{position:relative;width:844px;height:390px;background:#f4f4f4;overflow:hidden;outline:1px solid #999}
.b{position:absolute;box-sizing:border-box;background:#cfcfcf;border:1px solid #888;display:flex;align-items:center;justify-content:center;text-align:center;line-height:1.2;flex-direction:column;font-size:11px}
.bar{background:#dedede;border:none;border-bottom:1px solid #999}
.dock{background:#dedede;border:none;border-top:1px solid #999}
.prop{background:#e2e2e2;border:1px solid #999;color:#555}
.char{background:#b0b0b0;border:2px solid #666;border-radius:40% 40% 8% 8%}
.hud{background:#fafafa;border:3px solid #333;font-weight:bold}
.gauge{background:linear-gradient(90deg,#888 0 60%,#e4e4e4 60%);border:1px solid #777}
.lane{background:repeating-linear-gradient(90deg,transparent 0 10px,rgba(0,0,0,.05) 10px 20px);border:1px dashed #999;color:#777;align-items:flex-end;justify-content:flex-end;padding:2px 6px}
.hit{background:none;border:3px dashed #222;}
.warn{background:#222;color:#fff;border:none;font-weight:bold;font-size:11px}
.ok{background:#fff;color:#333;border:1px solid #333;font-size:11px}
.note{background:rgba(255,255,255,.85);border:none;font-size:11px;color:#444;align-items:flex-start;text-align:left;padding:2px 4px}
.floor{background:#ececec;border:none;border-top:1px solid #bbb}
`;
// 방 영역: y 44 ~ 334 (높이 290)
const RX = (p) => (844 * p) / 100, RY = (p) => 44 + (290 * p) / 100;
const prop = (name, px, py, w, h) => b(RX(px) - w / 2, RY(py) - h, w, h, name, 'prop');
const room = () =>
  b(0, RY(55), 844, 334 - RY(55), '', 'floor') +
  b(0, 0, 844, 44, '', 'bar') + b(10, 10, 120, 24, '메뉴 · 머리줄') +
  ['재화 1', '재화 2', '재화 3'].map((t, i) => b(560 + i * 92, 10, 86, 24, t, '', 'border-radius:12px')).join('') +
  // 우라하라 수레가 지나가는 먼 줄(캐릭터 뒤, 바닥선 조금 위 · 왼쪽 밖 → 오른쪽 밖)
  b(0, RY(55) - 96, 844, 96, '우라하라 수레가 지나가는 줄(왼쪽 밖 → 오른쪽 밖)', 'lane') +
  prop('월드맵 문', 9, 78, 60, 110) + prop('가방', 28.2, 91.2, 60, 46) + prop('붕옥', 71.8, 91.2, 44, 44) +
  prop('책장', 80.8, 63.8, 70, 120) + prop('수련장', 91.1, 89, 70, 56) +
  b(RX(50) - 40, RY(80) - 130, 80, 130, '캐릭터', 'char') +
  b(RX(50) + 44, RY(80) - 34, 30, 30, '펫', 'prop', 'border-radius:50%') +
  b(0, 334, 844, 56, '', 'dock') +
  ['먹이', '쓰다듬기', '휴식', '가방', '출발'].map((t, i) => b(170 + i * 102, 340, 94, 44, t)).join('');

const V = {
  // A 좌측 상단 고정 HUD: 세로로 쌓기
  A: () => {
    const x = 10, y = 52;
    return room() +
      b(x, y, 210, 128, '', 'hud') +
      b(x + 10, y + 6, 190, 18, '이름 · 단계', '', 'background:none;border:none;justify-content:flex-start;font-weight:bold') +
      b(x + 10, y + 26, 190, 16, '전투력 n', '', 'background:none;border:none;justify-content:flex-start') +
      ['체력', '배부름', '컨디션', '리스크'].map((t, i) =>
        b(x + 10, y + 48 + i * 19, 44, 14, t, '', 'background:none;border:none;justify-content:flex-start') + b(x + 56, y + 50 + i * 19, 144, 10, '', 'gauge')).join('') +
      b(x - 2, RY(55) - 96, 224, 128 + y - (RY(55) - 96) + 2, '', 'hit') +
      b(x + 120, RY(55) - 18, 104, 18, '⚠ 수레 줄과 겹침', 'warn') +
      b(232, 56, 150, 18, '✓ 문 · 펫 · 책장 안 겹침', 'ok') +
      b(300, 296, 360, 34, 'A: 왼쪽 위 고정 HUD(세로 쌓기). 수레가 지나갈 때 HUD 아래쪽과 겹침 → 수레 줄을 HUD 밑으로 내리거나 HUD 위에 둠', 'note');
  },
  // B 좌측 상단 가로 얇은 띠: 초상 네모 + 막대 가로 한 줄
  B: () => {
    const x = 10, y = 50;
    return room() +
      b(x, y, 520, 40, '', 'hud') +
      b(x + 4, y + 4, 32, 32, '초상', '', 'background:#bbb') +
      b(x + 40, y + 4, 110, 16, '이름 · 단계', '', 'background:none;border:none;justify-content:flex-start;font-weight:bold') +
      b(x + 40, y + 21, 110, 14, '전투력 n', '', 'background:none;border:none;justify-content:flex-start') +
      ['체력', '배부름', '컨디션', '리스크'].map((t, i) =>
        b(x + 156 + i * 90, y + 6, 84, 12, t, '', 'background:none;border:none;justify-content:flex-start;font-size:10px') + b(x + 156 + i * 90, y + 22, 84, 10, '', 'gauge')).join('') +
      b(540, 60, 190, 18, '✓ 수레 줄 · 문 · 펫 · 책장 안 겹침', 'ok') +
      b(540, 82, 200, 18, '띠 높이 40 · 머리줄 바로 밑', 'note') +
      b(300, 296, 360, 34, 'B: 왼쪽 위 가로 띠(초상 + 막대 한 줄). 방 그림을 가장 적게 가림', 'note');
  },
  // C 지금처럼 머리 위(비교용)
  C: () => {
    const cx = RX(50), top = RY(80) - 130;
    return room() +
      b(cx - 90, top - 62, 180, 56, '', 'hud') +
      b(cx - 80, top - 58, 160, 16, '이름', '', 'background:none;border:none;font-weight:bold') +
      b(cx - 80, top - 40, 160, 10, '', 'gauge') +
      b(cx - 80, top - 26, 70, 14, '전투력 n', '', 'background:none;border:none;justify-content:flex-start') +
      b(cx - 6, top - 24, 86, 8, '', 'gauge') +
      b(cx - 94, top - 66, 188, top - 66 < RY(55) - 96 ? 64 : 64, '', 'hit') +
      b(cx + 98, top - 60, 116, 18, '⚠ 수레 줄과 겹침', 'warn') +
      b(cx + 98, top - 38, 150, 18, '⚠ 말풍선 자리와 다툼', 'warn') +
      b(300, 296, 360, 34, 'C: 지금(머리 위 가운데). 수레가 캐릭터 뒤로 지날 때 상태창과 겹치고, 말풍선 자리를 늘 비켜야 함', 'note');
  },
};

(async () => {
  const br = await chromium.launch();
  const pg = await br.newPage({ viewport: { width: 1100, height: 420 }, deviceScaleFactor: 2 });
  for (const k of ['A', 'B', 'C']) {
    const html = V[k]();
    await pg.setContent(`<style>${css}</style><div style="display:inline-flex;gap:24px;align-items:flex-start;padding:4px">
      <div class="f">${html}</div>
      <div style="width:180px;height:390px;position:relative;outline:2px solid #555;border-radius:14px;overflow:hidden;background:#ddd">
        <div style="position:absolute;left:0;top:0;transform-origin:0 0;transform:translate(180px,0) rotate(90deg) scale(0.4621)"><div class="f">${html}</div></div>
      </div>
      <div style="font:11px 'WenQuanYi Zen Hei';color:#555;width:60px;margin-top:4px">세로 폰<br>(90° 회전)</div></div>`);
    await (await pg.$('body > div')).screenshot({ path: path.join(OUT, `homehud-${k}.png`) });
  }
  await br.close();
})();
