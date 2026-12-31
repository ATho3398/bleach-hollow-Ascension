// C.658 (GDD 7-6 v6.385) 블록 칸 새 디자인 — 사용자 2026-12-05 "내가 픽셀 fx세션에서 만든 블록 새로운 디자인 테두리랑, 안에 그림들 … 게임에 넣으라고" · "아직 그림 없는건 비워놔도 돼"
import { describe, expect, it } from 'vitest';
import { existsSync, readFileSync } from 'node:fs';
import BLOCK_ART from '../src/data/blockArt.json';
import { FACTIONS } from '../src/data/factions';
import { FORM_RELEASES } from '../src/data/evolution/releases';
import { blockArtUrl, blockTileColor, isBlockArt } from '../src/ui/bha/blockTile';

const read = (p: string) => readFileSync(p, 'utf8');

describe('C.658 블록 칸 그림', () => {
  it('처음 확정 11장은 배치값 그대로 있고(후보 fist·mist·soro 는 넣지 않는다), 그림마다 굽힌 파일과 원본이 있다', () => {
    expect(Object.keys(BLOCK_ART.place).slice(0, 11).sort()).toEqual(['hollow-fire-mixed-release', 'hollow-fire-physical-release', 'hollow-gyo-basic', 'hollow-jo-basic', 'hollow-tan-basic', 'niebla', 'shinigami-cham-basic', 'shinigami-fire-mixed-release', 'shinigami-fire-physical-release', 'shinigami-fire-special-release', 'shinigami-gwi-basic']);
    for (const [k, p] of Object.entries(BLOCK_ART.place) as [string, { src?: string }][]) {
      expect(existsSync(`public/art/block-${k}.webp`), k).toBe(true);
      expect(existsSync(`docs/design/${p.src ?? `user-art/block-icons/${k}`}.png`), k).toBe(true);
    }
    for (const k of ['fist', 'mist-a', 'soro']) expect(isBlockArt(k)).toBe(false);
  });
  it('그림 키는 종족 설정에서: 계열 기본 블록 families[].blockArt — 사신 권 = 주먹 충격 고리(C.1014)', () => {
    for (const f of FACTIONS) for (const fam of f.families) if (fam.blockArt !== undefined) expect(isBlockArt(fam.blockArt)).toBe(true);
    const shin = FACTIONS.find((f) => f.id === 'shinigami')!;
    expect(shin.families.find((x) => x.id === 'family-b')!.blockArt).toBe('shinigami-earth-gwon'); // C.1014
    expect(blockArtUrl(undefined)).toBeNull();
    expect(blockArtUrl('hollow-jo-basic')).toMatch(/art\/block-hollow-jo-basic\.webp$/);
  });
  it('해방 블록 그림 = 그 해방(releases.json blockArt): 니에블라 · 불 해방 5개(C.812·C.813)는 그대로', () => {
    const hits = Object.values(FORM_RELEASES).flatMap((r) => Object.values(r)).filter((r) => r?.blockArt).slice(0, 6);
    expect(hits.map((r) => [r!.name, r!.blockArt])).toEqual([['니에블라', 'niebla'], ['소로', 'hollow-fire-physical-release'], ['봉수대', 'shinigami-fire-physical-release'], ['석양홍', 'shinigami-fire-special-release'], ['브라사', 'hollow-fire-mixed-release'], ['천일야장도', 'shinigami-fire-mixed-release']]);
  });
  it('색 = 기존 토큰만: 속성 = --bha-attr-<id>, 역할 = 역할 토큰', () => {
    expect(blockTileColor('fire')).toContain('--bha-attr-fire');
    expect(blockTileColor('guard')).toBe('var(--bha-guard)');
    const css = read('src/ui/bha/block-tile.css');
    expect(css).not.toMatch(/#[0-9a-f]{3,8}\b/i);
  });
  it('블록 안 계열 글자 없음 · 전투·장착 칸·흡수 후보가 같은 함수', () => {
    expect(read('src/ui/bha/v2/battle.ts')).not.toContain('bha-block__glyph');
    expect(read('src/ui/buildPanel.ts')).toContain('blockTileEl(');
    expect(read('src/ui/absorbView.ts')).toContain("traitBlockTile(faction, id, 'md', formNow)"); // C.801 카드형 = md(62) 그림
    expect(read('src/ui/bha/v2/battle.ts')).toContain("blockTileColor(spec.kind ?? 'normal')"); // 체인 판 = 그 블록 속성 색
  });
});
