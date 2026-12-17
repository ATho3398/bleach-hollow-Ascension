// C.821 (GDD 9-1, 사용자 2026-12-10 "퀸시제복 도트 왜 안바꿈? 내가 새로 줬잖아" · "이게 퀸시 제복"): 퀸시 제복(방어구 마방 spr) 노말~영웅 = 사용자 그림 그대로
import { readdirSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { gearIconId } from '../src/ui/equipView';
import { iconImage } from '../src/ui/bha/dom';
import { GEAR_KIND_ICONS } from '../src/data/gear';

describe('퀸시 제복 그림', () => {
  it('마방 방어구 노말~영웅 = gear-armor-spr · 파일 public/art/gear-armor-spr.png', () => {
    for (const g of ['normal', 'rare', 'epic']) expect(gearIconId('armor', g, undefined, undefined, 'spr')).toBe('gear-armor-spr');
    expect(iconImage('gear-armor-spr', readdirSync('public/art'))?.src).toMatch(/art\/gear-armor-spr\.png$/);
    // 아란칼 의복·사신 도복(양방 = 기본 사신복)은 그대로
    expect(gearIconId('armor', 'rare', undefined, undefined, 'hp')).toBe('gear-armor-hp');
    expect(gearIconId('armor', 'rare', undefined, undefined, 'both')).toBe('gear-armor');
    expect(gearIconId('armor', 'legendary', 'lg-ouken', undefined, 'spr')).toBe(GEAR_KIND_ICONS.armor);
  });
  it('사용자 파일 그대로(다시 도트화 안 함) · 원본 보관', () => {
    const a = readFileSync('public/art/gear-armor-spr.png'), b = readFileSync('docs/design/user-art/gear-1210/quincy-uniform-user-2026-12-10.png');
    expect(a.equals(b)).toBe(true);
    expect([a.readUInt32BE(16), a.readUInt32BE(20)]).toEqual([64, 64]);
  });
});
