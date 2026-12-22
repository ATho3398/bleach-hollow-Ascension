// C.879 (GDD 6-17 자동 ②-3 v6.592, 사용자 2026-12-15 "자동진행 ㄴㄴ"): 자동 진행 모험이 끝나면 결과 화면에서 멈춘다 — 옛 C.864 2.5초 뒤 같은 모험 자동 재출발·결과 줄 [중지] 삭제
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { uiSource } from './helpers/uiSource';

const src = (p: string): string => readFileSync(new URL(`../src/${p}`, import.meta.url), 'utf8');

describe('C.879 자동 진행 끝 → 재출발 없음', () => {
  it('app: 재출발 타이머·같은 모험 다시 출발 코드 없음', () => {
    const app = uiSource('app');
    expect(app).not.toContain('AUTO_NEXT_MS');
    expect(app).not.toMatch(/next:\s*\{\s*ms:/);
    expect(app).toContain('function autoRunAfter(exp: ExpeditionState, evolve: boolean): ResultAuto | undefined');
  });
  it('결과 화면: 종료 사유 한 줄만 ([중지]·곧 다시 출발 없음)', () => {
    const v = src('ui/resultView.ts');
    expect(v).not.toContain('곧 다시 출발');
    expect(v).not.toContain("autoStop = 'result'");
    expect(v).toMatch(/export interface ResultAuto \{\n  stop\?: string;\n\}/);
  });
});
