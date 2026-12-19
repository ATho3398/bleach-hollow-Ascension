// C.696 (사용자 2026-12-08 "이거 포식 4개 설명할 때, 4번만 위치 살짝 오른쪽으로 이동되거든? 4번째도 1~3번 설명하는 위치에 맞춰서 배치")
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { GUIDES } from '../src/data/help';

describe('첫 흡수 갈래 설명 카드 = 같은 자리', () => {
  it('갈래 2~4번(속성·능력치·놓아주기) 카드는 앞 카드 자리(stickPrev), 첫 갈래 카드는 제 자리를 고른다', () => {
    const g = GUIDES['first-absorb'];
    const by = (id: string) => g.find((s) => s.id === id)!;
    expect(by('mode-both').stickPrev).toBeFalsy();
    for (const id of ['mode-trait', 'mode-stat', 'mode-none']) expect(by(id).stickPrev, id).toBe(true);
  });
  it('가로 배치: stickPrev 면 앞 카드 자리·폭을 그대로 쓰고(대상과 겹치면 다시 고름), 꼬리만 대상을 가리킨다', () => {
    const t = readFileSync(join(__dirname, '..', 'src/ui/tutorialOverlay.ts'), 'utf8');
    expect(t).toContain('const stick = scene.stickPrev && prev && !(keep && rectsOverlap(prev.rect, keep))');
    expect(t).toContain("const p = stick ? { width: stick.rect.width, left: stick.rect.left, top: stick.rect.top, side: stick.side ?? 'center' } : full && full.clear ? full : placeCardFit(");
  });
});
