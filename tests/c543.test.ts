/** C.543 도움말에 블록 바 방향(맨 왼쪽·맨 오른쪽)을 못 박은 말이 없다 — [블록 생성 위치 반전](C.541)과 상관없이 맞는 말 (GDD 7절 v6.209).
 *  콤보 블록 문구 검사는 C.988 에서 콤보 블록과 함께 삭제 */
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

describe('C.543 블록 바 방향 문구', () => {
  it('도움말·튜토리얼 데이터에 블록 바 방향을 못 박은 말이 없다', () => {
    for (const file of ['glossary.json', 'guides.json', 'screens.json', 'tutorial.json']) {
      const text = readFileSync(`src/data/help/${file}`, 'utf8');
      expect(text, file).not.toMatch(/블록 바 맨 (왼|오른)쪽/);
    }
  });
});
