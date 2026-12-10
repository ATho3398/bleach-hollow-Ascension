// L7 펫 창(상세 + 강화) 와이어프레임 3안. 고유 특성 강화 = 설명 칸 안 한 줄(수치·주기 같이 오름).
// 강화 줄 = 공격력 · 공격 속도 · 고유 특성. 실행: node docs/layouts/pending/src/pet-wire.cjs
const { chromium } = require('playwright');
const path = require('path');
const OUT = path.join(__dirname, '..');

const b = (x, y, w, h, t = '', cls = '', st = '') =>
  `<div class="b ${cls}" style="left:${x}px;top:${y}px;width:${w}px;height:${h}px;${st}">${t}</div>`;
const css = `
body{margin:0;background:#fff;font:12px 'WenQuanYi Zen Hei',sans-serif;color:#333}
.f{position:relative;width:844px;height:390px;background:#f4f4f4;overflow:hidden;outline:1px solid #999}
.b{position:absolute;box-sizing:border-box;background:#cfcfcf;border:1px solid #888;display:flex;align-items:center;justify-content:center;text-align:center;line-height:1.25;flex-direction:column}
.zone{background:#e8e8e8;border:1px dashed #999;justify-content:flex-start;padding-top:4px}
.lbl{background:none;border:none;font-weight:bold;align-items:flex-start;text-align:left}
.txt{background:none;border:none;align-items:flex-start;text-align:left}
.note{background:none;border:none;font-size:11px;color:#555;align-items:flex-start;text-align:left}
.hero{background:#fafafa;border:3px solid #333}
.pet{background:#bdbdbd;border:2px solid #777}
.btn{background:#8a8a8a;color:#fff;font-weight:bold;border:1px solid #555}
.ghost{background:#eee}
.gauge{background:linear-gradient(90deg,#999 0 40%,#e4e4e4 40%);height:10px}
.chip{background:#eee;border-radius:10px;font-size:11px}
.on{border:3px solid #333}
.step{background:#e4e4e4;font-size:11px}
`;
const UNIQ = '10초마다 최대 체력 4% 회복';
const UNIQ_NEXT = '→ 9.4초마다 4.3%';

const V = {
  // ① 왼쪽 그림 기둥 · 오른쪽 위 고유 특성 큰 카드(설명 안에 강화) · 그 아래 공격력/공격 속도 2줄 · 맨 아래 공통 특성 3칸
  1: () =>
    b(0, 0, 844, 390, '', '', 'background:#ddd;border:none') +
    b(12, 12, 820, 366, '', 'zone', 'background:#f6f6f6;border:2px solid #666') +
    b(24, 20, 240, 22, '펫 이름 · 등급', 'lbl') +
    b(24, 46, 240, 220, '펫 그림 (크게)', 'pet') +
    b(24, 274, 240, 14, '친밀도 Lv n', 'note') + b(24, 290, 240, 10, '', 'gauge') +
    b(24, 308, 240, 18, '가진 골드 n', 'txt') +
    b(276, 20, 544, 112, '', 'hero') +
    b(288, 26, 300, 18, '고유 특성 · 이름   +n / 최대', 'lbl') +
    b(288, 50, 380, 20, UNIQ, 'txt', 'font-size:14px;font-weight:bold') +
    b(288, 74, 380, 18, UNIQ_NEXT, 'txt', 'color:#555') +
    b(288, 100, 380, 10, '', 'gauge') +
    b(690, 52, 118, 56, '강화<br>골드 120', 'btn') +
    [['공격력', '120 → 126'], ['공격 속도', '1.00 → 1.03']].map(([n, v], i) =>
      b(276, 142 + i * 46, 544, 40, '', '', 'background:#eee') +
      b(288, 150 + i * 46, 110, 24, n + '  +n/최대', 'lbl') +
      b(420, 150 + i * 46, 220, 24, v, 'txt') +
      b(700, 148 + i * 46, 108, 28, '강화 · 골드 120', 'btn')).join('') +
    b(276, 238, 544, 18, '공통 특성', 'lbl') +
    [0, 1, 2].map((i) => b(276 + i * 184, 258, 176, 70, '공통 특성 ' + (i + 1))).join('') +
    b(620, 338, 92, 32, '닫기', 'ghost') + b(720, 338, 100, 32, '데리고 가기', 'btn') +
    b(24, 340, 560, 16, '비용 = 강화 버튼 안 · 지금 → 다음 = 같은 줄 오른쪽', 'note'),

  // ② 가운데 펫 무대 + 아래 고유 특성 띠(주인공) · 왼쪽 공격력/공격 속도 세로 카드 · 오른쪽 친밀도 + 공통 특성 3칸
  2: () =>
    b(0, 0, 844, 390, '', '', 'background:#ddd;border:none') +
    b(12, 12, 820, 366, '', 'zone', 'background:#f6f6f6;border:2px solid #666') +
    b(796, 18, 28, 28, 'X') +
    b(300, 20, 244, 20, '펫 이름 · 등급', 'lbl', 'align-items:center') +
    b(300, 44, 244, 170, '펫 그림 (무대)', 'pet') +
    [['공격력', '120', '→ 126'], ['공격 속도', '1.00', '→ 1.03']].map(([n, v, nx], i) =>
      b(24 + i * 134, 20, 126, 194, '', '', 'background:#eee') +
      b(30 + i * 134, 26, 114, 18, n, 'lbl') +
      b(30 + i * 134, 50, 114, 40, v, 'txt', 'font-size:24px;font-weight:bold') +
      b(30 + i * 134, 94, 114, 18, nx, 'note') +
      b(30 + i * 134, 118, 114, 16, '+n / 최대', 'note') +
      b(30 + i * 134, 138, 114, 22, '골드 120', 'chip') +
      b(30 + i * 134, 168, 114, 38, '강화', 'btn')).join('') +
    b(556, 20, 230, 44, '', '', 'background:#eee') + b(564, 24, 200, 14, '친밀도 Lv n', 'note') + b(564, 42, 210, 10, '', 'gauge') +
    b(556, 72, 270, 16, '공통 특성', 'lbl') +
    [0, 1, 2].map((i) => b(556, 92 + i * 42, 270, 38, '공통 특성 ' + (i + 1))).join('') +
    b(24, 224, 802, 96, '', 'hero') +
    b(36, 230, 360, 18, '고유 특성 · 이름   +n / 최대', 'lbl') +
    b(36, 254, 520, 26, UNIQ, 'txt', 'font-size:16px;font-weight:bold') +
    b(36, 284, 300, 18, UNIQ_NEXT, 'txt', 'color:#555') +
    b(36, 306, 520, 8, '', 'gauge') +
    b(660, 236, 152, 70, '강화<br>골드 120', 'btn') +
    b(560, 286, 90, 18, '가진 골드 n', 'note') +
    b(330, 330, 184, 40, '데리고 가기', 'btn') +
    b(24, 340, 290, 30, '비용 = 칩(값 아래) · 다음 값 = 큰 값 밑 작게 · 닫기 = 오른쪽 위 X', 'note'),

  // ③ 고르고 강화(일괄): 왼쪽 그림 + 친밀도 + 공통 특성 · 가운데 강화 목록 3줄(고유 특성이 맨 위 크게) · 오른쪽 고른 줄 상세 + 일괄 단계
  3: () =>
    b(0, 0, 844, 390, '', '', 'background:#ddd;border:none') +
    b(12, 12, 820, 366, '', 'zone', 'background:#f6f6f6;border:2px solid #666') +
    b(24, 20, 200, 20, '펫 이름 · 등급', 'lbl') +
    b(24, 44, 200, 170, '펫 그림 (크게)', 'pet') +
    b(24, 220, 200, 14, '친밀도 Lv n', 'note') + b(24, 236, 200, 10, '', 'gauge') +
    b(24, 254, 200, 16, '공통 특성', 'lbl') +
    [0, 1, 2].map((i) => b(24 + i * 68, 274, 64, 56, '공통 ' + (i + 1))).join('') +
    b(236, 20, 280, 18, '강화', 'lbl') +
    b(236, 42, 280, 98, '', 'hero on') +
    b(246, 48, 260, 18, '고유 특성 · 이름   +n/최대', 'lbl') +
    b(246, 70, 260, 34, UNIQ, 'txt', 'font-weight:bold') +
    b(246, 110, 260, 8, '', 'gauge') +
    [['공격력', '120'], ['공격 속도', '1.00']].map(([n, v], i) =>
      b(236, 148 + i * 46, 280, 40, '', '', 'background:#eee') +
      b(246, 158 + i * 46, 150, 20, n + '  +n/최대', 'lbl') + b(420, 158 + i * 46, 86, 20, v, 'txt')).join('') +
    b(528, 20, 292, 310, '', 'zone') +
    b(538, 26, 272, 18, '고른 줄: 고유 특성', 'lbl') +
    b(538, 52, 272, 40, '지금  ' + UNIQ, 'txt') +
    b(538, 94, 272, 40, '다음  9.4초마다 4.3% (+3 단계)', 'txt', 'font-weight:bold') +
    ['≪', '<10', '<'].map((t, i) => b(538 + i * 40, 146, 36, 30, t, 'step')).join('') +
    b(660, 146, 30, 30, '+3', 'txt', 'font-weight:bold;justify-content:center;align-items:center') +
    ['>', '10>', '≫'].map((t, i) => b(694 + i * 40, 146, 36, 30, t, 'step')).join('') +
    b(538, 190, 272, 20, '합계 골드 360 / 가진 골드 n', 'txt') +
    b(538, 216, 272, 10, '', 'gauge') +
    b(538, 240, 272, 44, '강화 +3', 'btn') +
    b(538, 292, 272, 30, '줄을 누르면 오른쪽 상세가 바뀜', 'note') +
    b(24, 338, 92, 32, '닫기', 'ghost') + b(124, 338, 100, 32, '데리고 가기', 'btn') +
    b(236, 248, 280, 76, '비용 = 오른쪽 합계(일괄 단계 수만큼) · 지금/다음 = 위아래 두 줄 · 일괄 강화 = 무기와 같은 ≪ <10 < +n > 10> ≫', 'note'),
};

(async () => {
  const br = await chromium.launch();
  const pg = await br.newPage({ viewport: { width: 1100, height: 420 }, deviceScaleFactor: 2 });
  for (const k of [1, 2, 3]) {
    const html = V[k]();
    await pg.setContent(`<style>${css}</style><div style="display:inline-flex;gap:24px;align-items:flex-start;padding:4px">
      <div class="f">${html}</div>
      <div style="width:180px;height:390px;position:relative;outline:2px solid #555;border-radius:14px;overflow:hidden;background:#ddd">
        <div style="position:absolute;left:0;top:0;transform-origin:0 0;transform:translate(180px,0) rotate(90deg) scale(0.4621)"><div class="f">${html}</div></div>
      </div>
      <div style="font:11px 'WenQuanYi Zen Hei';color:#555;width:60px;margin-top:4px">세로 폰<br>(90° 회전)</div></div>`);
    await (await pg.$('body > div')).screenshot({ path: path.join(OUT, `pet-${k}.png`) });
  }
  await br.close();
})();
