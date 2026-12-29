// C.994 (GDD 11-3·14-4·14-8 — 사용자 2026-12-29 도감 6건): 다시 보기 중 입력이 뒤 창으로 감 · 도감이 첫 화면으로 인식됨 · 애니 이름 줄 수 · 칭호 문구 · 진화체 상세 그림 크기.
// 실제로 눌러 본 기록 = docs/captures/c994/measure.json (node scripts/c994-proof.cjs)
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { DEX_HERO_DOT, dexHeroScale } from '../src/ui/bha/dexHero';

const read = (p: string) => readFileSync(p, 'utf8');
interface Row { name: string; look: string; sil: boolean; share: number; inside: boolean; paneShare: number }
interface Card { name: string; h: number; nameH: number; artTop: number; cut: boolean }
const M = JSON.parse(read('docs/captures/c994/measure.json')) as {
  replay: Record<string, { rows: Record<string, string[]>; errors: string[] }>;
  tabs: Record<string, { back: Record<string, string[]>; lines: { cards: Card[] }; titles: { hidden: string[]; open: string[] }; errors: string[] }>;
  detail: Record<string, Row[]>;
};
const FACTIONS = ['hollow', 'shinigami'];
const BOOK = 'room>dex|애니메이션|';

describe('다시 보기 재생 = 맨 위 창', () => {
  it('도감 화면(root)에 그리지 않고 등록된 창 안에 그린다 · 누르기 시작에 닫지 않는다', () => {
    const v = read('src/ui/galleryView.ts');
    expect(v).not.toContain("addEventListener('pointerdown'");
    expect(v).toContain('registerLayer(layer, close)');
    expect(v).toContain('view.inert = true');
    expect(read('src/ui/battle/loop.ts')).not.toMatch(/(ov|encounterOverlay)\.addEventListener\('pointerdown'/); // 같은 원인: 전투 조우·속성 띠
  });
  it.each(FACTIONS.flatMap((f) => [`${f}-mouse`, `${f}-touch`]))('%s 실측: 누름·Esc·폰 뒤로·기기 ◀·✓ 모두 재생만 닫고 도감 애니 탭', (k) => {
    const { rows, errors } = M.replay[k]!;
    expect(errors).toEqual([]);
    const plays = Object.entries(rows).filter(([n]) => /^(tap|esc|phone|device|ok): /.test(n));
    expect(new Set(plays.map(([n]) => n.split(':')[0])).size).toBe(5);
    for (const [n, r] of plays) expect(r, n).toEqual([`${BOOK}재생`, BOOK]);
    // 옛 버그: 여기서 방 위에 도감이 다시 그려져 뒤로가 '처음 화면으로'를 띄웠다
    expect(rows['재생 뒤 Esc']).toEqual(['room|방|']);
    expect(rows['방 누름']![0]).toMatch(/^room\|방\|/);
  });
});

describe('도감 5탭', () => {
  it.each(FACTIONS)('%s: 어느 탭이든 뒤로 = 방', (f) => {
    const { back, errors } = M.tabs[f]!;
    expect(errors).toEqual([]);
    const rows = Object.entries(back).filter(([k]) => k.includes(': '));
    expect(rows).toHaveLength(15);
    for (const [k, [open, after]] of rows) {
      expect(open, k).toBe(`room>dex|${k.split(': ')[1]}|`);
      expect(after, k).toBe('room|방|');
    }
  });
  it.each(FACTIONS)('%s: 애니 카드는 높이·이름 줄 수·그림 자리가 모두 같고 안 잘린다', (f) => {
    const { cards } = M.tabs[f]!.lines;
    expect(cards.length).toBeGreaterThan(5);
    expect(new Set(cards.map((c) => `${c.h}/${c.nameH}/${c.artTop}`)).size).toBe(1);
    expect(cards.filter((c) => c.cut)).toEqual([]);
  });
  it.each(FACTIONS)("%s: 칭호 = '장착 효과: …' · 히든 조건 '???'", (f) => {
    const { hidden, open } = M.tabs[f]!.titles;
    expect(hidden).toEqual(['조건 · ???']);
    expect(open.some((t) => t.startsWith('장착 효과: '))).toBe(true);
  });
});

describe('진화체 상세 그림', () => {
  it.each(FACTIONS.flatMap((f) => [`${f}-known`, `${f}-locked`]))('%s: 모든 진화체 몸 높이 ≥ 칸의 80%, 칸 밖으로 안 나감', (k) => {
    const rows = M.detail[k]!;
    expect(rows.length).toBeGreaterThan(30);
    expect(rows.filter((r) => r.share < 0.8 || !r.inside)).toEqual([]);
    expect(rows.every((r) => r.paneShare > 0.5)).toBe(true);
    const locked = k.endsWith('locked');
    expect(rows.filter((r) => r.sil !== locked).length).toBeLessThanOrEqual(locked ? 1 : 0); // 잠긴 세이브도 지금 진화체 하나는 열려 있다
  });
  it('배율: 도트 한 칸이 화면 점 정수 개로 떨어지되, 칸의 82% 아래로 작아지면 크기가 먼저', () => {
    for (const s of [1, 2]) {
      const dots = dexHeroScale(345, 258, { w: 221, h: 324 }, s) * DEX_HERO_DOT * s;
      expect(dots).toBeCloseTo(Math.round(dots));
    }
    for (const o of [{ w: 208, h: 128 }, { w: 296, h: 300 }, { w: 248, h: 224 }]) for (const s of [1, 2, 3]) {
      const k = dexHeroScale(345, 258, o, s);
      expect((o.h * k) / 258).toBeGreaterThanOrEqual(0.8);
      expect(o.w * k).toBeLessThanOrEqual(345);
    }
  });
});
