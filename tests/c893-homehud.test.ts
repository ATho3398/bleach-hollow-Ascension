// C.893 홈 상태창 = 왼쪽 위 고정 HUD (레이아웃 L8 A, GDD 14-4 v6.604 — 사용자 2026-12-17 "A로 해 우라하라 위치 옮기고.")
// 실제 자리·겹침 실측은 scripts/c893-homehud.cjs (docs/captures/c893/measure.json — 홈 호로·사신 × PC·폰·세로 폰, 튜토리얼 첫 홈, 사망·상태이상·우라하라 와 있음 — 겹침 0)
import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';

const read = (f: string) => readFileSync(f, 'utf8');
const room = read('src/ui/roomView.ts');
const css = read('src/ui/bha/room.css');
const measured = JSON.parse(read('docs/captures/c893/measure.json')) as Record<string, { inside: boolean; hits: Record<string, number>; rows: string[]; oldFootHp: boolean; oldHeadBox: boolean; hud: { left: number; top: number } }>;

describe('C.893 홈 왼쪽 위 HUD (L8 A)', () => {
  it('HUD 자리 = 장면 왼쪽 위(재화 칩과 같은 높이) · 머리 위 옮기기 없음', () => {
    expect(room).toContain("el('div', 'bha-room__chips is-hud')");
    expect(css).toMatch(/\.bha-room__chips\.is-hud \{\s*left: var\(--bha-sp-5\); top: calc\(var\(--bha-sp-4\) \+ var\(--bha-sp-3\)\); transform: none;/);
    expect(room).toContain("if (chipRow.classList.contains('is-hud')) return; // 왼쪽 위 고정 HUD");
    expect(css).toContain('.is-saying > .bha-room__chips.is-hud { visibility: visible; }');
  });
  it('위에서 이름 · 단계 / 전투력 / 체력·배부름·컨디션·리스크 4줄 — 옛 발밑 이름·체력 묶음 없음', () => {
    expect(room).toContain("paintStatusBox(statusBtn, chips, hudName, '상태 보기: ', powerLine);");
    expect(room).toContain('powerLine.after(hpRow);');
    expect(room).not.toContain("el('div', 'bha-room__hp')");
    expect(room).not.toContain('paintFootHp(');
  });
  it('실측: 모든 화면에서 HUD 순서·장면 안·물건/캐릭터/재화·우라하라 칩/[부활]과 겹침 0', () => {
    const keys = Object.keys(measured);
    expect(keys.length).toBeGreaterThanOrEqual(19);
    for (const k of ['hollow-pc', 'shinigami-pc', 'hollow-phone', 'shinigami-phone', 'hollow-portrait', 'shinigami-portrait', 'tutorial-hollow-pc', 'tutorial-shinigami-phone', 'hollow-wanderer-pc', 'hollow-dead-pc']) expect(keys, k).toContain(k);
    for (const [k, m] of Object.entries(measured)) {
      expect(m.inside, k).toBe(true);
      expect(m.hits, k).toEqual({});
      expect(m.oldFootHp, k).toBe(false);
      expect(m.oldHeadBox, k).toBe(false);
      expect(m.rows.slice(0, 6), k).toEqual(['hudname', 'bha-power', 'gauge:hp', 'gauge:hunger', 'gauge:cond', 'gauge:risk']);
      expect(m.hud, k).toMatchObject({ left: 12, top: 14 }); // 기기 안 좌표 — PC·폰·세로 폰 같은 자리
    }
  });
});
