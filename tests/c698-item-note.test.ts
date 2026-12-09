// C.698 (사용자 2026-12-08 "모험에서 사용 가능, 빈사 치료, 쇠약 치료 이렇게만 써."): 둥지 독 소모품 줄 아래 글 = 쓰는 곳·'○○ 치료'만, 못 쓰는 사유 글 없음(흐림으로만)
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { getFaction } from '../src/data/factions';
import { newSaveData } from '../src/game';
import { HEAL_ROOM_LOCK, inventoryOf } from '../src/inventory';

const hollow = getFaction('hollow');

describe('둥지 소모품 줄 아래 글', () => {
  it('모험 전용 문구 = 모험에서 사용 가능(회복 물건은 C.760부터 방에서도 씀 → 잠금 없음) · 약 = ○○ 치료 (상태가 아니어도 같은 글)', () => {
    expect(HEAL_ROOM_LOCK).toBe('모험에서 사용 가능');
    const s = newSaveData('hollow', 1);
    s.nest.hpFraction = 0.5;
    for (const id of ['heal-patch', 'med-cure', 'med-iv', 'med-energy']) s.shared.items[id] = 1;
    const inv = inventoryOf(s, hollow);
    expect(inv.find((e) => e.id === 'heal-patch')!.lock).toBeNull(); // C.760
    const locks = ['med-cure', 'med-iv', 'med-energy'].map((id) => inv.find((e) => e.id === id)!.lock);
    expect(locks.every((l) => l === null || /^\S+ 치료$/.test(l))).toBe(true);
    expect(locks.some((l) => l && /아니다/.test(l))).toBe(false);
  });
  it('독 카드 아래 글 = brief (사유 글 안 씀)', () => {
    const dock = readFileSync('src/ui/bha/dock.ts', 'utf8');
    expect(dock).toContain("b.append(name, el('small', '', q.brief));");
  });
});
