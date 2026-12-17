// 아이템(장비 외) 그림 규격 64×64 · 긴 쪽 64칸 꽉 채움 (GDD 9-1 v6.574 — 사용자 2026-12-14 "ㄴㄴ 아이템은 이제 64픽셀로 뽑을거임")
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { ART_CANVAS, artSpecWarnings } from '../src/studio/png';

const rgba = (w: number, h: number, box: { x0: number; y0: number; x1: number; y1: number }) => {
  const d = new Uint8Array(w * h * 4);
  for (let y = box.y0; y <= box.y1; y++) for (let x = box.x0; x <= box.x1; x++) d[(y * w + x) * 4 + 3] = 255;
  return d;
};

describe('아이템 그림 64칸 규격', () => {
  it('64×64 · 긴 쪽 64칸이면 경고 없음 (가로로 긴 그림도)', () => {
    expect(ART_CANVAS).toBe(64);
    expect(artSpecWarnings(64, 64, rgba(64, 64, { x0: 0, y0: 10, x1: 63, y1: 40 }), false)).toEqual([]);
    expect(artSpecWarnings(64, 64, rgba(64, 64, { x0: 20, y0: 0, x1: 40, y1: 63 }), false)).toEqual([]);
  });
  it('긴 쪽이 64칸을 못 채우면 경고 (장비는 캔버스만 본다)', () => {
    const small = rgba(64, 64, { x0: 10, y0: 10, x1: 49, y1: 49 });
    expect(artSpecWarnings(64, 64, small, false).join()).toContain('긴 쪽 40칸');
    expect(artSpecWarnings(64, 64, small, true)).toEqual([]);
  });
  it('캔버스가 64×64 가 아니면 경고 (옛 34×32 도 올릴 수는 있다)', () => {
    expect(artSpecWarnings(34, 32, null, false).join()).toContain('64×64 아님');
  });
  it('작은 칸 그림은 칸 맞춤(contain) — 옛 34×32·새 64×64 가 같은 칸에 비율 그대로', () => {
    const shop = readFileSync('src/ui/bha/shop.css', 'utf8');
    expect(shop).toMatch(/\.bha-itemart--food \{[^}]*object-fit: contain/);
    expect(shop).toMatch(/\.bha-itemart--item \{[^}]*object-fit: contain/);
    expect(readFileSync('src/ui/bha/room.css', 'utf8')).toMatch(/\.bha-homedock__foodart \{[^}]*object-fit: contain/);
  });
});
