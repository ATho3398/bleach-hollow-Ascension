// C.823 (GDD 4-4·5-7·9-2·9-3 v6.541): 0개여도 탭·칸 그대로 · 특식 줄 그림 1.5배(줄 높이 같음) · 같은 창 다시 열기 = 애니메이션 없음 · 재료 = 블록 카드
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { uiSource } from './helpers/uiSource';

const read = (p: string) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');

describe('① 0개여도 탭·칸 그대로', () => {
  it('판매 분류 칩 = 전부 (가진 것 있는 칩만 거르지 않음)', () => {
    const v = read('src/ui/shopView.ts');
    expect(v).toContain('const groups = SELL_GROUPS;');
    expect(v).not.toContain('all.some((e) => e.group === g)');
  });
  it('장비 탭 소모품 칸: 0개여도 고르기 창 (알림으로 끝내지 않음)', () => {
    const e = read('src/ui/equipView.ts');
    expect(e).not.toContain("title: '넣을 전투 소모품이 없다'");
    expect(e).toContain("body: owned.length === 0 && !cur ? '넣을 전투 소모품이 없습니다.' : '',");
  });
});

describe('① 전투·바퀴 끝 소모품 고르기도 0개면 창 안 \'없음\'', () => {
  it('전투 [소모품] 빈 칸 고르기 · 바퀴 끝 소모품 칸 버튼', () => {
    const b = uiSource('battleView');
    expect(b).toContain("body: options.length === 0 ? '넣을 전투 소모품이 없습니다.'");
    expect(b).not.toContain("title: '넣을 전투 소모품이 없다'");
    const a = uiSource('app');
    expect(a).toContain('canChange: () => !!save,');
    expect(a).toContain("body: opts.length === 0 ? '넣을 전투 소모품이 없습니다.'");
  });
});

describe('② 특식 줄 높이 = 일반 줄', () => {
  // C.914 (GDD 4-4 v6.630, 사용자 2026-12-17 "특식이랑 일반식 식사칸에서 ui 위치 다른데"): 특식 줄 전용 값(그림 51×48·효과 2줄) 삭제 — 세 줄 같은 배치, 효과 한 줄(줄바꿈 없음)이라 높이도 같다
  it('특식 줄 = 일반 줄 배치 · 효과 칸 한 줄 16px', () => {
    const css = read('src/ui/bha/room.css');
    expect(css).toContain('.bha-homedock__foodfx { min-height: var(--bha-sp-6); flex-wrap: nowrap;');
    expect(css).not.toContain('[data-food-kind="special"]');
    expect(read('src/ui/bha/dock.ts')).toContain('row.dataset.foodKind = kind.id;');
  });
});

describe('③ 같은 창 다시 열기 = 애니메이션 없음', () => {
  it('itemDialog instant → is-instant · CSS 애니메이션 없음', () => {
    expect(read('src/ui/bha/itemUi.ts')).toContain("if (s.instant) layer.classList.add('is-instant');");
    expect(read('src/ui/bha/components/components.css')).toContain('.bha-itemdialog.is-instant, .bha-itemdialog.is-instant .bha-modal { animation: none; }');
  });
  it('전설 장비·장비 강화·펫 특성·각인석 창의 다시 열기는 instant', () => {
    expect(read('src/ui/legendGearView.ts')).toContain('openLegendGear(faction, save, uid, changed, i, true)');
    expect(read('src/ui/equipView.ts')).toContain('openGear(faction, save, uid, changed, true)');
    expect(read('src/ui/petView.ts')).toContain('openTrait(faction, save, uid, host(), true)');
    expect(read('src/ui/engraveWear.ts')).toContain('reopen = (at) => openStone(at, true);');
  });
});

describe('④ 재료 = 블록 카드', () => {
  it('카드마다 그림·이름·가진/필요, 모자라면 is-short (위험 색)', () => {
    const c = read('src/ui/bha/costCards.ts');
    expect(c).toContain("const lack = c.have < c.need;");
    expect(c).toContain("num.append(`${short(c.have)}/`, el('wbr'), short(c.need));");
    const css = read('src/ui/bha/shop.css');
    expect(css).toContain('.bha-costcard.is-short .bha-costcard__num { color: var(--bha-danger); }');
    expect(css).toContain('.bha-costcards { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr));'); // C.827: 스크롤 없이 전부(3칸 같은 폭)
    expect(css).not.toMatch(/\.bha-costcards \{[^}]*overflow-x/);
  });
  it('재료를 쓰는 창 = 같은 부품, 옛 한 줄 글 없음', () => {
    const s = read('src/ui/smithView.ts');
    expect(s).not.toMatch(/`재료: \$\{/);
    expect(s.match(/costBody\(/g)?.length).toBe(3);
    expect(read('src/ui/legendGearView.ts')).toContain('costCards([...materialCards(save.shared.items, c.mats), goldCard(save.shared.tradeCoins, c.gold)])');
    expect(read('src/ui/equipView.ts')).not.toContain('`강화 재료: ');
  });
});
