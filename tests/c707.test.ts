// C.707 (GDD 9-1 v6.437): 무기 각인 잠긴 칸 = 자물쇠 + '+n' 만 — '+n 에 열림' 설명 글 없음 (마스터AW, 설명 글 금지 상시 지시)
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

describe('각인 잠긴 칸 글', () => {
  it("'에 열림' 글이 무기 화면에 없다", () => {
    expect(readFileSync(new URL('../src/ui/weaponView.ts', import.meta.url), 'utf8')).not.toMatch(/에 열림`/);
  });
});
