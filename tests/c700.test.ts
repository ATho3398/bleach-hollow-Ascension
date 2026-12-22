// C.700 (GDD 7-6 v6.428 — 사용자 2026-12-08 "기본 속성 스킬들 있잖아. 탄 교 조. 얘네도 그때 만든 블록 이미지 넣으면 되는데. 블록 색만 바뀌는거지 안에 그림은 그대로 넣으면 댐."):
// 계열 블록 안 그림 = 계열마다 하나 고정(종족 설정 families[].blockArt), 색만 속성. 그림 없는 계열(사신 권)은 글자(C.665)
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { getFaction } from '../src/data/factions';
import { isBlockArt } from '../src/ui/bha/blockTile';
import { uiSource } from './helpers/uiSource';

const read = (p: string) => readFileSync(p, 'utf8');

describe('계열 그림 = 기본·속성 블록 공통', () => {
  it('전투 바·장착 칸·후보 카드 모두 계열(family)로 그림을 고른다 (기본 블록 여부 안 봄)', () => {
    expect(uiSource('battleView')).toContain('const art = b.family ? bf.families.find((f) => f.id === b.family)?.blockArt : undefined;');
    expect(read('src/ui/buildPanel.ts')).toContain('const art = t.family ? faction.families.find((f) => f.id === t.family)?.blockArt : undefined;');
  });
  it('종족 설정: 호로 조·교·탄 그림 있음 · 사신 참·귀 있음, 권 없음(확정 그림 없음 → 글자)', () => {
    const art = (fid: string) => Object.fromEntries(getFaction(fid).families.map((f) => [f.abbr, f.blockArt ?? null]));
    const h = art('hollow');
    expect(['조', '교', '탄'].every((k) => isBlockArt(h[k]))).toBe(true);
    const s = art('shinigami');
    expect(isBlockArt(s['참']) && isBlockArt(s['귀'])).toBe(true);
    expect(s['권']).toBeNull();
  });
});
