// C.838 펫 (GDD 9-4): 방 펫 붕옥 한계 = 물건 그림·이름표(단추 여백 아님) · 겹침 흔들림 여유 · 모험 걷기 공중 펫 = 어깨~머리
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { PET_AIR_HEIGHT, ROOM_PET_MAX_OVERLAP, ROOM_PET_OVERLAP_MARGIN } from '../src/data/pets';

const p = readFileSync('src/ui/bha/pet.ts', 'utf8');

describe('C.838 펫 자리', () => {
  it('방 물건 한계 = 안에 보이는 그림·이름표 하나하나', () => {
    expect(p).toContain("p.querySelectorAll<HTMLElement>('img, canvas, svg, span, b, small')].filter((e) => !e.querySelector('img, canvas, svg'))");
  });
  it('겹침 = 한도 − 여유 (provisional 데이터)', () => {
    expect(p).toContain('> ROOM_PET_MAX_OVERLAP - ROOM_PET_OVERLAP_MARGIN;');
    // C.869: 한도 0(몸에 안 겹침, 사용자 2026-12-14) — 여유도 0
    expect(ROOM_PET_OVERLAP_MARGIN).toBe(0);
    expect(ROOM_PET_MAX_OVERLAP).toBe(0);
  });
  it('모험 걷기 공중 펫 = 방·전투와 같은 airHeight', () => {
    expect(p).toContain('map.y(body.head) + (map.y(body.feet) - map.y(body.head)) * PET_AIR_HEIGHT');
    expect(p).not.toContain('pl.air ? pl.dy');
    expect(PET_AIR_HEIGHT).toBeGreaterThan(0);
  });
  it('종족·펫 이름 분기 없음', () => {
    expect(p).not.toMatch(/hollow|shinigami|yoruichi|kukkapuro|butterfly|hogyoku/);
  });
});
