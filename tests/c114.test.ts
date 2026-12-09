import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { BOOK_TABS } from '../src/ui/bookView';

const read = (p: string): string => readFileSync(p, 'utf8');

describe('C.114 책장 머리 제목 토글 (GDD 58)', () => {
  it('도감 목록은 진화체 도감 · 칭호 도감 둘 (제목에 지금 도감 이름 + ▾)', () => {
    expect(BOOK_TABS).toEqual([{ id: 'dex', label: '진화체 도감' }, { id: 'titles', label: '칭호 도감' }, { id: 'enemies', label: '적 도감' }, { id: 'illusts', label: '일러스트' }, { id: 'anims', label: '애니메이션' }]); // C.330 적 도감 (GDD 200장 1) · C.570 일러스트·애니메이션 (GDD 14-8)
  });
  it('책장은 제목 토글(viewTitle)로 바꾸고, 머리의 탭 2개 줄(seg)은 더 쓰지 않는다 — 두 도감이 같은 제목 요소를 받는다', () => {
    const book = read('src/ui/bookView.ts');
    expect(book).toContain('viewTitle(');
    expect(book).not.toMatch(/seg\(/);
    expect(read('src/ui/dexView.ts')).toMatch(/title: string \| Node = '진화체 도감'/);
    expect(read('src/ui/titleDexView.ts')).toMatch(/title: string \| Node = '칭호 도감'/);
    // 머리 aside 에는 단계/종류 탭만 남는다 (옛 lead 탭줄 없음)
    // C.171(GDD 100장 #73): 진화체 도감은 단계 탭 대신 한 목록 + 단계 머리줄 — 머리 aside 없음
    // C.363(GDD 220장 2): 진화체 도감 머리 aside = 정렬 버튼 하나
    expect(read('src/ui/dexView.ts')).toContain('aside: [selectLast(sort)]');
    // C.770 (UI 전수조사): 칭호 도감 종류 탭 = 목록 칸 맨 위(머리 줄은 제목 + 재화 칸으로 폭이 모자라 탭이 제목을 덮었다)
    expect(read('src/ui/titleDexView.ts')).toContain('[selectLast(tabs), md.list]');
  });
  it('토글: 같은 도감을 누르면 닫기만, 바깥 누르면 닫힘, 화면이 사라지면 리스너를 푼다', () => {
    const t = read('src/ui/bha/viewtitle.ts');
    expect(t).toContain("if (o.id !== now.id) onPick(o.id);");
    expect(t).toContain("document.addEventListener('pointerdown', outside, true)");
    expect(t).toContain('if (!root.isConnected) return stop();');
    expect(t).toContain("setAttribute('aria-expanded'");
  });
  it('모양은 bha 토큰만(새 색·간격 없음): .bha-viewtitle 규칙에 직접 색 값이 없다', () => {
    const css = read('src/ui/bha/screens-lcd.css');
    const i = css.indexOf('.bha-viewtitle {');
    expect(i).toBeGreaterThan(0);
    const block = css.slice(i);
    expect(block).not.toMatch(/#[0-9a-fA-F]{3,8}\b|rgb\(/);
    expect(block).toContain('.bha-viewtitle__list[hidden]');
  });
});
