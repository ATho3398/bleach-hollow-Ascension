// C.593 (GDD 15-8 v6.302): 벽 깨부수는 연출 = 각성형(노멀 각성) · 4속성형 특수 연출 뺌 · 안정형 짧고 팽팽하게
// 사용자 2026-12-01 "그 벽 연출은, 각성형 말한거였어. 노멀 각성 있잖아. 4속은 나중에 내가 레퍼런스 줄테니까 일단 빼고, 벽 연출 다시잡어."
import { describe, expect, it } from 'vitest';
import { existsSync, readFileSync } from 'node:fs';
import { FACTIONS } from '../src/data/factions';

const sheet = (n: string) => JSON.parse(readFileSync(`public/fx/${n}.json`, 'utf8'));

describe('C.593 특수 진화 연출 손봄', () => {
  it('모든 종족: 각성형 = evolve-awakened, 4속성형 특수 연출 없음(일반 연출)', () => {
    for (const f of FACTIONS) {
      expect(f.evolveFx?.byKind?.awakened, f.id).toEqual({ fx: 'evolve-awakened' });
      expect(f.evolveFx?.byKind?.complete, f.id).toBeUndefined();
    }
    expect(existsSync('public/fx/evolve-complete.png')).toBe(false);
    expect(sheet('evolve-awakened').frame).toEqual([212, 98]);
  });
  it('안정형 시트는 짧아짐 (2.4초, 한 번)', () => {
    const s = sheet('evolve-stable');
    expect(s.loop).toBe(false);
    expect(s.durations.reduce((a: number, b: number) => a + b, 0)).toBeLessThan(2600);
  });
});
