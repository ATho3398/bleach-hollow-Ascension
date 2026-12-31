// C.700 (GDD 7-6 v6.428 — 사용자 2026-12-08 "기본 속성 스킬들 있잖아. 탄 교 조. 얘네도 그때 만든 블록 이미지 넣으면 되는데. 블록 색만 바뀌는거지 안에 그림은 그대로 넣으면 댐."):
// 계열 기본 그림 = 종족 설정 families[].blockArt — C.998 부터는 노멀 블록과 배정표에 없는 블록만 쓴다. 그림 없는 계열(사신 권)은 글자(C.665)
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { getFaction } from '../src/data/factions';
import { traitBlockArt } from '../src/ui/blockArt';
import { isBlockArt } from '../src/ui/bha/blockTile';
import { uiSource } from './helpers/uiSource';

const read = (p: string) => readFileSync(p, 'utf8');

describe('계열 기본 그림', () => {
  it('전투 바·장착 칸·후보 카드가 같은 배정 함수(blockArt.ts)를 쓰고, 배정표에 없는 블록은 계열 그림으로 내려간다', () => {
    expect(uiSource('battleView')).toContain('pickBlockArt(bf, {');
    expect(read('src/ui/buildPanel.ts')).toContain('traitBlockArt(faction, id, formId)');
    expect(traitBlockArt(getFaction('hollow'), 't-normal-a')).toBe('hollow-jo-basic');
  });
  it('종족 설정: 호로 조·교·탄 그림 있음 · 사신 참·귀 있음, 권 = 주먹 충격 고리(C.1014 임시)', () => {
    const art = (fid: string) => Object.fromEntries(getFaction(fid).families.map((f) => [f.abbr, f.blockArt ?? null]));
    const h = art('hollow');
    expect(['조', '교', '탄'].every((k) => isBlockArt(h[k]))).toBe(true);
    const s = art('shinigami');
    expect(isBlockArt(s['참']) && isBlockArt(s['귀'])).toBe(true);
    expect(s['권']).toBe('shinigami-earth-gwon');
  });
});
