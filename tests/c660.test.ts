// C.660 (GDD 9-1·12-2 v6.387, 사용자 2026-12-05 "이어주는 선들이 각도 있는게 별로야. 직각 선으로 표시해. 무조건 꺾임 1번 있는 선으로. 붕옥도 마찬가지."): 공용 꺾임 1번 직각 선
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { elbowPathD } from '../src/ui/bha/elbowLine';

const read = (p: string) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');
const pts = (d: string) => { const n = d.match(/-?\d+(\.\d+)?/g)!.map(Number); return [[n[0], n[1]], [n[2], n[3]], [n[4], n[5]]]; };

describe('꺾임 1번 직각 선', () => {
  it('점 3개(꺾임 1번), 두 토막이 가로·세로', () => {
    expect(pts(elbowPathD(10, 20, 50, 60, 'h'))).toEqual([[10, 20], [50, 20], [50, 60]]);
    expect(pts(elbowPathD(10, 20, 50, 60, 'v'))).toEqual([[10, 20], [10, 60], [50, 60]]);
  });
  it('무기 탭·붕옥 화면이 같은 함수를 쓴다 (옛 비스듬한 line 없음)', () => {
    for (const f of ['src/ui/weaponView.ts', 'src/ui/hogyokuView.ts']) {
      expect(read(f)).toContain("from './bha/elbowLine'");
      expect(read(f)).not.toMatch(/createElementNS\(SVG, 'line'\)|add\('line'/);
    }
  });
});
