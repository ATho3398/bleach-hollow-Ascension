// C.723 (GDD 14-4 v6.453): 그림 아이콘 — 골드 = 엽전 · 영옥 = 보라 보석 · 제련석 = 갈색 보석
import { describe, expect, it } from 'vitest';
import { readdirSync } from 'node:fs';
import raw from '../src/data/art/iconImages.json';
import { iconImage } from '../src/ui/bha/dom';

const files = readdirSync('public/art');

describe('C.723 그림 아이콘', () => {
  it('세 아이콘 모두 그림 파일이 있다', () => {
    expect(Object.keys(raw.icons).slice(0, 3)).toEqual(['v2-coin', 'v2-gem', 'v2-refine']);
    expect(iconImage('v2-coin', files)?.src).toMatch(/art\/icon-gold\.png$/);
    expect(iconImage('v2-gem', files)?.src).toMatch(/art\/icon-jade\.png$/);
    expect(iconImage('v2-refine', files)?.src).toMatch(/art\/icon-refine\.png$/);
  });
  it('그림 파일이 없으면 주소 null + 대신 쓸 스프라이트, 그림 아이콘이 아니면 null', () => {
    expect(iconImage('v2-refine', [])).toEqual({ src: null, size: 25, fallback: 'v2-anvil' });
    expect(iconImage('i-hunger', files)).toBeNull();
  });
});
