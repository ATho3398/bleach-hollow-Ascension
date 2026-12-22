// C.294 (GDD 187장, 코딩206): 전투 [막기] 왼쪽 블록 생성 게이지 이름표 = '블록' (옛 '생성'·'다음 블록'). 봉인 = '봉인' + 남은 초 그대로
import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { uiSource } from './helpers/uiSource';

const read = (p: string) => readFileSync(p, 'utf8');

describe('블록 게이지 이름 (187장)', () => {
  // C.914 (GDD 7절 v6.630, 사용자 2026-12-17 "블록 생성 속도 뜨는거 … 전투화면에서 없애"): 전투 생성 게이지 알약 삭제 — 옛 '이름표 = 블록/봉인' 기대 대체
  it('전투 생성 게이지 없음', () => {
    const v = uiSource('battleView');
    expect(v).not.toContain('bha-v2role--spawn');
    expect(v).not.toContain('spawnGaugeOf');
    expect(v).not.toContain("'다음 블록')");
  });
  it('도움말에도 생성 게이지 없음 (C.914)', () => {
    const g = read('src/data/help/glossary.json');
    expect(g).not.toContain("'블록' 게이지"); // C.914: 전투 생성 게이지 삭제 — 도움말에서도 뺐다
    expect(g).not.toContain("'생성' 게이지");
  });
});
