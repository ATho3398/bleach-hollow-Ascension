// C.973 홈 체력 = 캐릭터 발밑 막대 (GDD 3-2 — 사용자 2026-12-24 "체력바는 상태창에서 빼고 캐릭 밑으로 옮기라니까")
// C.984 발밑 = [이름][막대] 한 묶음 (사용자 2026-12-28 "아니 체력바 옆에 이름 어디갓어 하")
// 실제 자리·폭·겹침 실측은 scripts/c973-foothp.cjs (docs/captures/c984/measure.json — 체력 3·4·5자리 × 호로·사신 × PC·폰·세로 폰, 진화체 17가지씩, 빈사·사망, 긴 이름·초월자·이름 없음·방 가장자리). 자리·겹침 = 묶음 기준
import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';

const read = (f: string) => readFileSync(f, 'utf8');
const room = read('src/ui/roomView.ts');
const sb = read('src/ui/bha/statusBox.ts');
interface Row { hudRows: string[]; tracks: number[]; powerOver: number; powerOver7: number; text: string; name?: { text: string; w: number; gap: number; cut: boolean; small: boolean }; bar: { w: number; h: number; below: number }; inside: boolean; textW: number; textMax: number; innerW: number; bodyHidden: number; footGap: number; dx: [number | null, number | null]; hits: Record<string, number> }
const measured = Object.entries(JSON.parse(read('docs/captures/c984/measure.json')) as Record<string, Row>);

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
  it('발밑 [이름][막대] 한 줄 · 이름은 막대 바로 앞에서 끝남(틈 4) · 숫자 현재/최대는 막대 안 · 차오름 연출도 같은 막대', () => {
    expect(room).toContain('paintFootHp(hpBox, footName, f, maxHp);');
    expect(room).toContain('scene.append(char, hpBox, chipRow, note, bubble);');
    expect(room).toContain('if (!hpBox.isConnected && t < 1) return;');
    for (const [k, m] of measured) {
      expect(m.text, k).toMatch(/^\d+\/\d+$/);
      if (k.startsWith('noname')) { expect(m.name, k).toBeUndefined(); continue; } // 이름 없으면 막대만
      expect(m.name!.gap, k).toBe(4);
      expect(m.name!.w, k).toBeLessThanOrEqual(84);
      expect(m.name!.cut, k).toBe(k.startsWith('long-en')); // 한글 7자까지는 다 보인다, 가장 넓은 영어 12자만 말줄임
    }
    expect(room).toContain('fitFootName(footName);');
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
      expect(m.bodyHidden ?? 0, k).toBeLessThanOrEqual(k.startsWith('trans') ? 12 : 0); // 아이젠 그림은 신발 끝이 그림자보다 아래라 몇 칸 닿는다
      if (k.startsWith('edge')) continue; // 장면 끝으로 억지로 민 자리: 안 잘리는지만 본다
      // 사망해 누우면 몸 가운데가 가방 쪽이라 이름 앞 글자가 가방 그림 위에 놓인다(이름이 앞 층 — 읽힌다)
      expect(Object.keys(m.hits).filter((h) => !(k.startsWith('dead') && h === 'prop:chest')), k).toEqual([]);
      expect(Math.max(...m.dx.map((d) => Math.abs(d ?? 0))), k).toBeLessThanOrEqual(5); // 묶음 가운데 = 발 중심(쉬는 동작 흔들림 몇 px), 사망 = 누운 몸 가운데
    }
  });
});

describe('C.984 그림자·온천 물결 = 도트 타원 (GDD 15절 — 사용자 2026-12-28 "그림자랑 온천 물결 네모된거 수정")', () => {
  const css = read('src/ui/bha/pixel-skin.css');
  const sec = css.slice(css.indexOf('8-16)'));
  it('세 그림자가 같은 도트 계단으로 깎인다 — 네모도 매끈한 타원도 아님', () => {
    expect(sec).toContain(':is(.bha-char__shadow, .bha-hero__shadow, .bha-walker__shadow)');
    expect(sec).toContain('clip-path: polygon(');
    expect(sec).not.toMatch(/border-radius: (?!0)/);
  });
  it('물결 두 고리 = 도트 줄로 그림 · 앞뒤 반 자르기는 spa.css 그대로 · 새 색 없음', () => {
    expect(sec).toMatch(/\.bha-spa__ripple::after \{\s*--ink/);
    expect(sec.slice(sec.indexOf('물결 고리'))).not.toContain('clip-path:');
    expect(sec).not.toMatch(/#[0-9a-f]{3,8}\b|rgba?\(/i);
  });
});
