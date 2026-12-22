// C.867 (GDD 7-4): 전투 화면 — 체인3 사용 횟수 칩 삭제, 블록 역할 범례 자리 = 리스크 게이지 칩(지금/최대), 적 속성 = 적 체력 막대 앞 동그란 속성 그림
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { uiSource } from './helpers/uiSource';

const read = (p: string) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');

describe('C.867 전투 화면 정리', () => {
  const b = uiSource('battleView');
  it('체인3 사용 횟수 칩·결과 창 체인3 횟수가 없다', () => {
    expect(b).not.toContain('chain3Chip');
    expect(b).not.toMatch(/s\.chain3Count > 0 \? ` · \$\{labels\.chain\}/);
  });
  it('블록 역할 범례 대신 리스크 게이지 칩이 블록 바 위 줄에, 위 막대에는 없다', () => {
    expect(b).not.toContain("el('div', 'bha-legend')");
    expect(b).not.toContain('bar.prepend(rc)');
    expect(b).toContain('legendRow.append(rc)');
    expect(b).toContain('`/${BALANCE.provisional.risk.limit}`');
    expect(b).not.toMatch(/riskGauge.*'광기'|'호로화'/); // 종족 이름은 설정에서
  });
  it('적 속성 칩이 위 줄에 없고 적 체력 막대 앞에 동그라미만', () => {
    expect(b).toContain('topRow.append(foeHead, bar)');
    expect(b).toContain('enemyHp.root.prepend(foeElDot)');
    expect(read('src/ui/bha/battle-scene.css')).toMatch(/\.bha-v2hp > \.bha-v2hp__el \{ position: absolute; right: calc\(100% \+/);
  });
});
