// C.588 (GDD 15-8 v6.288 — 사용자 2026-12-01 "ㄴㄴ 히든진화 연출은 호로 사신 구분업싱 다 적용해."): 특수(히든) 진화 연출 시트(evolveFx.byKind)를
// 모든 종족 설정에 같은 키·같은 시트로 — 앞으로 한 종족에만 넣으면 이 시험이 실패한다. 종족 분기 코드 없이 데이터만
import { existsSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { FACTIONS, getFaction } from '../src/data/factions';
import { FORM_KINDS } from '../src/data/schema';

describe('히든 진화 연출 = 종족 구분 없이', () => {
  it('모든 종족 evolveFx.byKind 가 같은 키·같은 시트 (호로 기준)', () => {
    const ref = getFaction('hollow').evolveFx?.byKind;
    // C.593: 4속성형(complete) 빼고 각성형(awakened) 추가 — 옛 기대 ['complete', 'hunter', 'restraint', 'stable', 'void']
    expect(Object.keys(ref ?? {}).sort()).toEqual(['awakened', 'hunter', 'restraint', 'stable', 'void']);
    for (const f of FACTIONS) expect(f.evolveFx?.byKind, f.id).toEqual(ref);
  });
  it('키 = 진화체 종류(label.kind) · 시트 파일이 있다', () => {
    for (const f of FACTIONS) {
      for (const [kind, v] of Object.entries(f.evolveFx?.byKind ?? {})) {
        expect((FORM_KINDS as readonly string[]).includes(kind), `${f.id} ${kind}`).toBe(true);
        expect(existsSync(`public/fx/${v.fx}.png`) && existsSync(`public/fx/${v.fx}.json`), v.fx).toBe(true);
      }
    }
  });
  it('사신의 하얘짐(whiten)은 일반 연출에만 — 특수 시트가 있으면 일반 경로(pxCfg)를 타지 않는다', () => {
    expect(getFaction('shinigami').evolveFx?.whiten).toBeDefined();
    const src = readFileSync('src/ui/evolutionPanel.ts', 'utf8');
    expect(src).toContain('const pxCfg = !special && evoFx');
    expect(src).not.toMatch(/'hollow'|'shinigami'/); // 연출 고르기에 종족 분기 없음
  });
});
