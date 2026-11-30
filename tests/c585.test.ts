// C.585 (마스터AT 2026-11-30 C.578 캡처 확인 "왕건(방어구)과 견성겸·사신대행증(장신구) 아이콘이 거의 같아 보임"):
// 그림 없는 장비 = 종류 아이콘 + 등급 색 — 장신구 아이콘을 보석(i-rare, 작은 픽셀에서 방패와 비슷) → 메달(i-title)로. 종류마다 아이콘이 다르다
import { describe, expect, it } from 'vitest';
import { GEAR_KIND_ICONS, GEAR_KINDS } from '../src/data/gear';

describe('장비 종류 아이콘 구분', () => {
  it('장신구 = 메달, 종류마다 다른 아이콘', () => {
    expect(GEAR_KIND_ICONS.accessory).toBe('i-title');
    expect(GEAR_KIND_ICONS.armor).toBe('i-guard');
    expect(new Set(GEAR_KINDS.map((k) => GEAR_KIND_ICONS[k])).size).toBe(GEAR_KINDS.length);
  });
});
