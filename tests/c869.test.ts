// C.869: 전설 공통 효과 표기(등급 이름 없이 효과 이름 + 수치) · 그림 칸 테두리 안 · 펫 몸 겹침 0 · 요루이치 대기 방향 의도 (GDD 9-1·9-4 v6.583)
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { ROOM_PET_MAX_OVERLAP, ROOM_PET_OVERLAP_MARGIN } from '../src/data/pets';

const legend = readFileSync('src/ui/legendGearView.ts', 'utf8');
const itemUi = readFileSync('src/ui/bha/itemUi.ts', 'utf8');
const pet = readFileSync('src/ui/bha/pet.ts', 'utf8');
const gdd = readFileSync('docs/gdd/09-gear-pets.md', 'utf8');

describe('C.869', () => {
  it('전설 공통 효과 오른쪽 칸·확인 칸 머리 = 효과 이름 + 수치 (등급 이름 없음)', () => {
    expect(legend).not.toContain('`${GEAR_GRADE_NAMES[g]} ${valueText(');
    expect(legend).toContain("bha-lgright__val ${gradeCls(g)}`, `${optLabel(it.kind, o.key, faction.id)} ${valueText(");
    expect(gdd).toContain("'<효과 이름> <수치>'");
  });
  it('아래 맞춤 그림은 칸 테두리(도트 1칸) 안', () => {
    expect(itemUi).toContain('const bh = full - Math.max(0, Math.min(artInset(box), full - o.h * z));');
    expect(itemUi).toContain('const k = Math.min(bw / o.w, full / o.h);'); // 배율은 칸 전체 — 그림이 작아지지 않음
  });
  it('펫 몸 겹침 0 — 방 한도 0 · 전투도 겹치면 비킴', () => {
    expect(ROOM_PET_MAX_OVERLAP).toBe(0);
    expect(ROOM_PET_OVERLAP_MARGIN).toBe(0);
    expect(pet).toContain('petOverlap(pm, geo, frame, body, sx, lift) > 0');
    expect(pet).not.toMatch(/faction(Id)? === '(hollow|shinigami)'/);
  });
  it('요루이치 대기 = 늘 오른쪽(주인 반대쪽)은 의도 (기획서에 적어 둠, C.992)', () => {
    expect(gdd).toContain('요루이치 대기 = 늘 오른쪽');
  });
});
