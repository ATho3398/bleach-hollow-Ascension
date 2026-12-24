// C.973 홈 체력 = 캐릭터 발밑 막대 (GDD 3-2 — 사용자 2026-12-24 "체력바는 상태창에서 빼고 캐릭 밑으로 옮기라니까")
// 실제 자리·폭·겹침 실측은 scripts/c973-foothp.cjs (docs/captures/c973/measure.json — 체력 3·4·5자리 × 호로·사신 × PC·폰·세로 폰, 진화체 17가지씩, 빈사·사망)
import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';

const read = (f: string) => readFileSync(f, 'utf8');
const room = read('src/ui/roomView.ts');
const sb = read('src/ui/bha/statusBox.ts');
interface Row { hudRows: string[]; tracks: number[]; powerOver: number; powerOver7: number; text: string; bar: { w: number; h: number; below: number }; inside: boolean; textW: number; textMax: number; innerW: number; bodyHidden: number; footGap: number; dx: [number, number]; hits: Record<string, number> }
const measured = Object.entries(JSON.parse(read('docs/captures/c973/measure.json')) as Record<string, Row>);

describe('C.973 홈 발밑 체력 막대', () => {
  it('상태창(HUD)에 체력 줄이 없다 — 막대 3줄, 길이가 눌리지 않고 전투력은 7자리도 상자 안', () => {
    expect(sb).not.toContain('paintHudHp');
    for (const [k, m] of measured) {
      expect(m.hudRows.slice(0, 5), k).toEqual(['hudname', 'bha-power', 'gauge:hunger', 'gauge:cond', 'gauge:risk']);
      expect(m.hudRows, k).not.toContain('gauge:hp');
      expect(Math.min(...m.tracks), k).toBeGreaterThanOrEqual(60);
      expect(Math.max(m.powerOver, m.powerOver7), k).toBeLessThanOrEqual(0);
    }
  });
  it('발밑 막대 하나(이름 없음) · 숫자 현재/최대는 막대 안 · 차오름 연출도 같은 막대', () => {
    expect(room).toContain('paintFootHp(hpBox, null, f, maxHp);');
    expect(room).toContain('scene.append(char, hpBox, chipRow, note, bubble);');
    expect(room).toContain('if (!hpBox.isConnected && t < 1) return;');
    for (const [k, m] of measured) expect(m.text, k).toMatch(/^\d+\/\d+$/);
  });
  it('막대 폭은 자릿수와 상관없이 96 — 가장 넓은 5자리(88888/88888)도 외곽선까지 안에', () => {
    expect(new Set(measured.map(([, m]) => m.text.split('/')[1]!.length))).toEqual(new Set([3, 4, 5]));
    for (const [k, m] of measured) {
      expect(m.bar.w, k).toBe(96);
      expect(m.bar.h, k).toBe(16);
      expect(Math.max(m.textW, m.textMax) + 2, k).toBeLessThanOrEqual(m.innerW);
    }
  });
  it('실측: 장면 안 · 몸을 가리지 않음 · 물건·이름표·펫·HUD·말풍선·독·[부활]과 겹침 0', () => {
    expect(measured.length).toBeGreaterThanOrEqual(56);
    for (const [k, m] of measured) {
      expect(m.inside, k).toBe(true);
      expect(m.bodyHidden, k).toBe(0);
      expect(m.hits, k).toEqual({});
      expect(Math.max(...m.dx.map(Math.abs)), k).toBeLessThanOrEqual(5); // 가운데 = 발 중심(쉬는 동작 흔들림 몇 px), 사망 = 누운 몸 가운데
    }
  });
});
