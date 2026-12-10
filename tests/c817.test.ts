// C.817 방 발밑 가볍게 (GDD 3절 v6.536): [이름 글자][얇은 막대 6px][작은 숫자] — 검은 판 없음 · 발 중심 · 아래 끝 안 잘림
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
const read = (p: string) => readFileSync(p, 'utf8');

describe('C.817 방 발밑 한 줄', () => {
  const css = read('src/ui/bha/room.css');
  const sb = read('src/ui/bha/statusBox.ts');
  it('검은 판·이름 띠 없음 — 글자 테두리(바탕 색 토큰)만', () => {
    const hp = css.slice(css.indexOf('.bha-room__hp {'), css.indexOf('}', css.indexOf('.bha-room__hp {')));
    expect(hp).not.toContain('background');
    expect(hp).toContain('--foot-ink: 1px 0 0 var(--bha-bg-0)');
    expect(css).toContain('text-shadow: var(--foot-ink);');
  });
  it('얇은 막대(thin) + 막대 밖 작은 숫자 n/n', () => {
    expect(sb).toContain("meter({ kind: 'player', label: '체력', icon: 'i-heal', value: now, max, thin: true, zoneLow: 0.3, danger })");
    expect(sb).toContain("el('span', 'bha-room__hpnum bha-num', `${now}/${max}`)");
  });
  it('발 중심(C.795 footCenterOf 재사용) · 아래 끝에서 잘리지 않게', () => {
    expect(sb).toContain('footCenterOf(cx.getImageData(0, 0, art.width, art.height).data, art.width, art.height)');
    expect(read('src/ui/roomView.ts')).toContain("hpBox.style.setProperty('--foot-dx', `${footOffsetPx(char)}px`);");
    expect(css).toContain('+ var(--foot-dx, 0px))');
    expect(css).toContain('top: min(calc(var(--foot-y, 80%) + var(--bha-sp-2)), calc(100% - var(--bha-sp-6)));');
  });
});
