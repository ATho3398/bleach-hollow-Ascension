// C.677 (GDD 9-3·9-4·5-2·15-1 v6.404, 사용자 2026-12-07 "펫도, 스텟만 띄우고, 강화하기 버튼 만들어서 그거 누르면 펫 강화창으로 옮겨." ·
// "장비창에서 왼쪽 캐릭터창 빈공간 뭐냐; 잘 배치 다시해" · "스킨창 ㅈ만해서 뭘보라고:; 이미지 박스만하게 보여줘; 세로로 긴 비율로 바꾸고. 한 3:4정도?")
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { uiSource } from './helpers/uiSource';

const read = (p: string) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');

describe('펫 상세 창 / 펫 강화 창', () => {
  const src = read('src/ui/petView.ts');
  it('C.793: 상세 + 강화 한 창 — [강화하기]·강화 창·[뒤로] 없음', () => {
    expect(src).not.toContain("label: () => '강화하기'");
    expect(src).not.toMatch(/export function openPetUpgrade\(/);
    expect(src).toContain("heading: '펫 강화'"); // C.820: [펫 강화] = 일괄 강화 창 (옛 단계별 강화 창과 다름 — [취소] 는 펫 창으로)
    expect(src).not.toContain("label: () => '뒤로'");
  });
  it('빈 공통 특성 칸 설명 글 없음', () => {
    expect(src).not.toContain('비어 있음 — 눌러서');
  });
});

describe('장비 탭 왼쪽 판 · 스킨 카드', () => {
  const css = read('src/ui/bha/shop.css');
  it('왼쪽 판이 높이를 다 쓰고 칸이 세로로 늘어난다', () => {
    expect(css).toMatch(/\.bha-equip-page \.bha-eqdoll \{ flex: 1 1 auto;/);
    expect(css).toMatch(/\.bha-equip-page \.bha-eqslot \{ flex: 1 1 0;/);
  });
  it('스킨 카드 = 5열, 줄 높이 = 칸 폭 × 4/3', () => {
    expect(css).toContain('.bha-skinbox .bha-itemgrid { grid-template-columns: repeat(5, minmax(0, 1fr)); grid-auto-rows: calc((100cqw - 2 * var(--bha-sp-1) - 4 * var(--bha-sp-3)) / 5 * 4 / 3);');
  });
  it('가방 스킨 탭·장비 탭 캐릭터가 pixelFit 을 쓴다', () => {
    expect(uiSource('lcdScreens')).toContain('pixelFit(box)');
    expect(read('src/ui/equipView.ts')).toContain('pixelFit(figureArt as HTMLElement)');
  });
});
