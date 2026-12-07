// C.686 빈 이름 = 무작위 이름 (GDD 13절, 사용자 2026-12-07 "그리고 이름 없이 시작하면 걍 랜덤이름으로 ㄱㄱ. 랜덤이름 30개 만들어서 걍 그중 골라서 되게 해. 호로는 스페인식 사신은 일본실")
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { checkName, pickRandomName } from '../src/engine/playerName';
import { FACTIONS } from '../src/data/factions';

const ROOT = join(__dirname, '..');
const read = (p: string): string => readFileSync(join(ROOT, p), 'utf8');
const ref = read('docs/reference/bleach-original-names.json');

describe('종족 설정 randomNames', () => {
  it.each(FACTIONS.map((f) => [f.id, f] as const))('%s: 30개 · 중복 없음 · 이름 규칙 통과 · 원작 이름 목록에 없음', (_id, f) => {
    const list = f.randomNames ?? [];
    expect(list).toHaveLength(30);
    expect(new Set(list).size).toBe(30);
    for (const n of list) {
      expect(checkName(n).ok, n).toBe(true);
      expect(ref.includes(`"${n}"`), n).toBe(false);
    }
  });
  it('두 종족 목록이 겹치지 않는다', () => {
    const [a, b] = FACTIONS.map((f) => new Set(f.randomNames ?? []));
    for (const n of a!) expect(b!.has(n), n).toBe(false);
  });
});

describe('pickRandomName', () => {
  it('목록 안에서 고르고, 규칙에 안 맞는 이름은 건너뛴다', () => {
    expect(pickRandomName(['솜브라', '루세로'], () => 0)).toBe('솜브라');
    expect(pickRandomName(['솜브라', '루세로'], () => 0.99)).toBe('루세로');
    expect(pickRandomName(['아 이', '1번', '루나'], () => 0)).toBe('루나');
    expect(pickRandomName([], () => 0)).toBeNull();
    expect(pickRandomName(undefined)).toBeNull();
  });
});

describe('이름 화면: 빈 이름으로 시작', () => {
  const v = read('src/ui/identityView.ts');
  it('설정의 바꾸기(edit)는 빈 이름을 받지 않고, 새 게임·첫 정하기는 무작위 이름으로 시작', () => {
    expect(v).toContain("const randomOk = o.mode !== 'edit' && pickRandomName(f.randomNames) !== null;");
    expect(v).toContain('done.disabled = !(c.ok || blank()) || picked === null;');
    expect(v).toMatch(/if \(blank\(\) && picked !== null\) \{\s*const r = pickRandomName\(f\.randomNames\);/);
  });
  it('종족 분기 없음 — 목록은 종족 설정에서', () => {
    expect(v).not.toMatch(/hollow|shinigami/);
  });
});
