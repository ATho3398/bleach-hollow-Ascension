// C.997 (GDD 9-3): 착용 화면 위에 뜬 강화 창을 닫으면 그 창만 닫힌다 · 카드의 배지·숫자·그림이 각자 자리 · 목록 머리는 탭 줄 옆. 실제 화면 실측 = scripts/wear-overlap-proof.cjs
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const read = (p: string): string => readFileSync(p, 'utf8');

describe('착용 화면 위에 뜬 창 — 닫으면 착용 화면으로', () => {
  it('각인 화면은 강화 창을 열 때 자기를 닫지 않는다 (닫고 열면 Esc·뒤로가 가방까지 간다)', () => {
    const ev = read('src/ui/engraveWear.ts');
    expect(ev).not.toContain('page.close()');
    expect(ev).toContain('hd.onPart(p, pg.app, () => pg.draw())'); // 부위 강화 팝업 = 이 화면 위
    expect(ev).toContain('openEngraveEnhance(faction, root, () => { hd.changed(); pg.draw(); })');
  });
  it('부위 강화 팝업은 받은 화면 위에 뜨고, 강화할 때마다 그 화면도 다시 그린다', () => {
    const wv = read('src/ui/weaponView.ts');
    expect(wv).toContain('openEnhancePopup(host, {');
    expect(wv).toContain('after?.();');
  });
  it('펫 화면은 다른 화면으로 갈 때(특성 상점 · 데리고 가기)만 닫는다', () => {
    const closes = read('src/ui/petView.ts').split('\n').filter((l) => l.includes('page.close()'));
    expect(closes).toHaveLength(2);
    expect(closes.every((l) => /goPetTraitShop|choosePet/.test(l))).toBe(true);
  });
});

describe('착용 카드의 자리 (공용)', () => {
  const css = read('src/ui/bha/shop.css'), block = read('src/ui/bha/block-wear.css');
  it('배지는 카드 안 맨 윗줄 — 윗변에 걸치거나 그림 위로 내려오지 않는다', () => {
    const badge = css.match(/\.bha-itemgrid--equip \.bha-itemcard > \.bha-itemcard__badge\.bha-itemcard__badge \{[^}]*\}/)![0];
    expect(badge).toContain('top: var(--bha-sp-1)');
    expect(css).toMatch(/\.bha-itemgrid\.bha-itemgrid--equip > \.bha-itemcard \{ padding: var\(--bha-sp-6\)/);
  });
  it('블록 카드: 속성 로고·강화는 그림 옆 칸 (그림 위에 얹지 않는다)', () => {
    expect(block).toMatch(/\.bha-blkcard > \.bha-itemcard__nums \{ position: static; grid-column: 3;/);
    expect(block).toMatch(/\.bha-blkgrid \.bha-blkcard > \.bha-eldot \{ position: static; grid-column: 3;/);
  });
  it("'장신구 2에 착용' 은 분류 탭 줄 옆, 블록 탭은 그 자리에 정렬 버튼", () => {
    expect(read('src/ui/bha/wear.ts')).toContain('bar.append(tabs, ...(aside ? [aside] : head));');
    expect(css).toContain('.bha-eqbar {');
  });
});

it("'내 상태' 창의 블록 이름 = 지금 진화체에서 바뀐 이름 (흡수 화면·가방과 같게)", () => {
  expect(read('src/ui/absorbStatus.ts')).toContain('absorbBlockName(faction, id, formNow)');
});
