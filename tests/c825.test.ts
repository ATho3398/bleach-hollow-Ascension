// C.825 방 발밑 (GDD 3절 v6.543 — 사용자 "홈에서 현재체력/전체체력 이건 무조건 체력바 안에 넣어 … 길고 두껍게"):
// 이름(외곽선 글자) 위 + 길고 두꺼운 막대(숫자 'n/n' 막대 안 가운데, 도트 글꼴·외곽선) · 검은 판 없음 · 폭 고정 · 발 중심 · 아래 끝 안 잘림 (C.817 얇은 막대·밖 숫자 대체)
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
const read = (p: string) => readFileSync(p, 'utf8');

describe('C.825 방 발밑 체력 막대', () => {
  const css = read('src/ui/bha/room.css');
  const sb = read('src/ui/bha/statusBox.ts');
  const box = css.slice(css.indexOf('.bha-room__hp {'), css.indexOf('}', css.indexOf('.bha-room__hp {')));
  it('숫자는 막대 안(inside) — 밖 숫자 칸 없음', () => {
    expect(sb).toContain("meter({ kind: 'player', label: '체력', icon: 'i-heal', value: now, max, compact: true, inside: true, zoneLow: 0.3, danger, valueText: `${now}/${max}` })");
    expect(sb).not.toContain('bha-room__hpnum');
    expect(css).toContain('font-family: var(--bha-px-font, var(--bha-font-num));');
  });
  it('두껍게(C.841 부터 짧게 — 폭 88 고정): 높이 16 · 도트 테두리·계단 모서리만, 검은 판 없음', () => {
    expect(css).toContain('.bha-room__hp:not(.bha-actfx__hp) > .bha-meter { flex: 0 0 88px; min-width: 0; }');
    expect(box).not.toContain('background');
    expect(css).toContain('height: 16px; border-radius: 0; border: var(--bha-px, 2px) solid var(--bha-bg-0);');
    expect(css).toContain('clip-path: var(--bha-px-notch, none);');
  });
  it('이름 = 막대 왼쪽 외곽선 글자(C.841 한 줄) · 30% 아래 위험 색', () => {
    expect(box).toContain('flex-direction: row;');
    expect(css).toContain('.bha-room__hp.is-danger > .bha-meter { --c: var(--bha-danger); }');
  });
  it('발 중심 · 아래 끝 안 잘림 (CSS 그대로 — 방 발밑 묶음은 C.893 왼쪽 위 HUD 로 옮겨 없음)', () => {
    expect(read('src/ui/roomView.ts')).not.toContain("el('div', 'bha-room__hp')");
    expect(box).toContain('+ var(--foot-dx, 0px))');
    expect(box).toContain('calc(100% - var(--bha-sp-6) - var(--bha-sp-2))');
  });
});
