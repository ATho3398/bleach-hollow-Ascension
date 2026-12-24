// C.899 바뀐 값 알림 = 장면 가로 가운데 (GDD 14-3 v6.612 — 사용자 2026-12-17 "이거 알람 왜 이따구로 뜨냐... 알람은 몇개든 중앙정렬 해야지 하")
// 실측 = scripts/c899-changenote.cjs (docs/captures/c899/measure.json — 홈 호로·사신 × PC·폰·세로 폰 × 알림 1~4개 ± 행동 글, 온천 PC·폰)
import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';

const read = (f: string) => readFileSync(f, 'utf8');
const room = read('src/ui/roomView.ts');
const css = read('src/ui/bha/room.css');
const note = read('src/ui/bha/changeNote.ts');
const measured = JSON.parse(read('docs/captures/c899/measure.json')) as Record<string, { hidden?: boolean; chips: number; centerOff: number; inside: boolean; hits: Record<string, number> }>;

describe('C.899 바뀐 값 알림 가운데 정렬', () => {
  it('홈 알림은 HUD 밖 장면 자식 · 옛 HUD 오른쪽 옆 자리 삭제', () => {
    expect(room).toContain('scene.append(char, hpBox, chipRow, note, bubble);');
    expect(room).not.toContain('chipRow.append(statusBtn, statusInfoBtn, note, probe);');
    expect(css).not.toContain('.bha-room__chips.is-hud > .bha-room__change');
    expect(css).toContain('.bha-room__scene > .bha-room__change { top: var(--note-top, 0px); }');
  });
  it('자리 함수 = 장면 가운데로 맞추고 옆으로 밀지 않음', () => {
    expect(note).toContain('const dx = (sb.left + sb.right) / 2 - (r.left + r.right) / 2;');
    expect(note).not.toContain('slide: true');
  });
  it('실측: 알림 1·2·3·4개(± 행동 글)·온천 모두 묶음 가운데 = 장면 가운데 ±1px · 장면 안 · 겹침 0', () => {
    const keys = Object.keys(measured);
    for (const fac of ['hollow', 'shinigami']) for (const mode of ['pc', 'phone', 'portrait']) for (const n of [1, 2, 4]) for (const s of ['', '-say']) expect(keys).toContain(`${fac}-${mode}-${n}${s}`);
    expect(keys).toContain('spa-shinigami-pc');
    for (const [k, m] of Object.entries(measured)) {
      expect(m.hidden, k).toBeFalsy();
      expect(Math.abs(m.centerOff), k).toBeLessThanOrEqual(1);
      expect(m.inside, k).toBe(true);
      expect(m.hits, k).toEqual({});
    }
  });
});
