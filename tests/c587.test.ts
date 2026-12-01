// C.587 — 안정형 특수 진화 연출(은실 핑) · 4속성형 = 벽 깨부숨 · 혈 쇼지 문 다듬음 (GDD 15-8 v6.287)
import { describe, expect, it } from 'vitest';
import { existsSync, readFileSync } from 'node:fs';
import { parseFactionConfig } from '../src/engine/faction';
import hollow from '../src/data/factions/hollow.json';

const sheet = (n: string) => JSON.parse(readFileSync(`public/fx/${n}.json`, 'utf8'));

describe('C.587 특수 진화 연출', () => {
  it('호로 안정형(stable) = evolve-stable 시트 (한 번 재생, 화면 한 장)', () => {
    const f = parseFactionConfig(hollow);
    expect(f.evolveFx?.byKind?.stable).toEqual({ fx: 'evolve-stable' });
    expect(existsSync('public/fx/evolve-stable.png')).toBe(true);
    const s = sheet('evolve-stable');
    expect(s.frame).toEqual([212, 98]);
    expect(s.loop).toBe(false);
  });
  it('혈 시트는 그대로 쓰는 이름 (다시 그림만)', () => {
    const f = parseFactionConfig(hollow);
    // C.594: 4속성형(complete) 특수 연출은 뺐다(사용자 레퍼런스 대기) — 옛 기대 byKind.complete = evolve-complete, 시트 evolve-complete 도 검사
    expect(f.evolveFx?.byKind?.complete).toBeUndefined();
    expect(f.evolveFx?.byForm?.['t4:blood:physical']).toEqual({ fx: 'evolve-blood' });
    expect(sheet('evolve-blood').frame).toEqual([212, 98]);
  });
});
