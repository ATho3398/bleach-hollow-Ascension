// C.159 (GDD 98장 A1~A4): 수련장 머리 제목 토글 · 보관함 슬롯 오른쪽 창 · 대기 보상 시계 버튼 · 방 물건 크기
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import hollow from '../src/data/factions/hollow.json';
import shinigami from '../src/data/factions/shinigami.json';
import { uiSource } from './helpers/uiSource';

const read = (p: string) => readFileSync(p, 'utf8');

describe('C.159 A2 보관함 슬롯 오른쪽 창', () => {
  it('두 열/한 열 전환(오른쪽 열 hidden)을 슬롯 탭 분기보다 먼저 맞춘다', () => {
    const t = uiSource('lcdScreens');
    const hide = t.indexOf('page.right.hidden = oneCol');
    const slots = t.indexOf("if (chestUi.tab === 'slots')");
    expect(hide).toBeGreaterThan(0);
    expect(hide).toBeLessThan(slots);
    expect(t.match(/page\.right\.hidden = /g)).toHaveLength(3); // C.675: 잠김 화면(장비·무기 / 타일)도 한 열
  });
});

describe('C.159 A3 대기 보상 시계 버튼', () => {
  it('방 위 줄에서 빠지고 독 ⋯ 옆 버튼이 된다', () => {
    expect(read('src/ui/roomView.ts')).not.toContain("label: '대기 보상'");
    const d = read('src/ui/bha/dock.ts');
    expect(d).toContain("dataset.sc = 'idle-reward'");
    expect(d).toContain('iconOnly: true');
  });
});

describe('C.159 A4 방 물건 크기', () => {
  it('수련장 = 옛 진급 시험 자리 크기(C.394), 책장·가방은 사용자 배치(C.263·C.268), 모험(문)은 그대로 — 두 종족 같은 값', () => {
    for (const f of [hollow, shinigami]) {
      const l = (f as any).room.layout;
      expect(l.altar.scale).toBe(1.03); // C.394 (GDD 241-C 3): 수련장이 옛 진급 시험 자리·크기로
      for (const p of ['book', 'chest']) expect(l[p].scale).toBe((hollow as any).room.layout[p].scale);
      expect(l.outside.scale).toBe(1); // C.215: 옛 모험 문 → 밖으로 (GDD 137장 3)
    }
  });
});
