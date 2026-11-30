// C.572 (GDD 15-8 v6.261, 픽셀FX 담당): 진화 연출 — 진화 전 해방 동작 · 끝나면 새 진화체 띄워 두고 눌러야 결과 · 특수 진화 연출 허무형·사냥꾼.
// 사용자 2026-11-30 "진화하고서, 진화체 계속 띄워놔. 화면 눌러야 연출 끝나게 … 진화하기 전에도 그 해방 모션 보여주면서 애니 띄우고. 진화체별 진화 애니 … 일단 허무랑 사냥꾼부터"
import { describe, expect, it } from 'vitest';
import { existsSync, readFileSync } from 'node:fs';
import { parseFactionConfig } from '../src/engine/faction';
import { FORM_TABLE } from '../src/data/evolution';
import hollow from '../src/data/factions/hollow.json';
import { PATCH_LABEL } from '../src/version';

const read = (p: string) => readFileSync(p, 'utf8');

describe('C.572 특수 진화 연출 (evolveFx.byKind)', () => {
  it('호로 = 허무형(void)·사냥꾼(hunter) 시트, 시트 파일이 있고 그 종류의 4단계 진화체가 있다', () => {
    const f = parseFactionConfig(hollow);
    // C.577: 절제형·4속성형이 늘었다 — 옛 기대 toEqual({ void, hunter })
    expect(f.evolveFx?.byKind).toMatchObject({ void: { fx: 'evolve-void' }, hunter: { fx: 'evolve-hunter' } });
    for (const [kind, { fx }] of Object.entries(f.evolveFx!.byKind!)) {
      expect(existsSync(`public/fx/${fx}.png`)).toBe(true);
      const s = JSON.parse(read(`public/fx/${fx}.json`));
      expect(s.frame).toEqual([212, 98]);
      expect(s.loop).toBe(false);
      expect(FORM_TABLE.some((x) => x.tier === 4 && x.label.kind === kind)).toBe(true);
    }
  });
  it('잘못된 byKind 는 막는다', () => {
    expect(() => parseFactionConfig({ ...hollow, evolveFx: { ...hollow.evolveFx, byKind: { void: { nope: 1 } } } })).toThrow(/evolveFx\.byKind/);
  });
});

describe('C.572 진화 화면 연결', () => {
  const ev = read('src/ui/evolutionPanel.ts');
  it('애니가 끝나면 기다림(누르면 결과) — 3.6초 자동 결과 없음', () => {
    expect(ev).toContain("'화면을 누르면 계속'");
    expect(ev).toContain('timers.add(enterHold, 3600)');
    expect(ev).not.toContain('timers.add(showResult, 3600)');
  });
  it('진짜 진화는 기다림에 들어갈 때 한 번, 기다림 중엔 3번 터치 취소 안 셈', () => {
    expect(ev).toMatch(/holding = true;\n\s+commit\(\);/);
    expect(ev).toContain('if (cutDone || asking || holding || !tap(performance.now())) return;');
  });
  it('진화 전 모습 = 해방 동작, 특수 진화는 모델 숨김 + 화면 가득', () => {
    expect(ev).toContain("animOf(r)?.play('release')");
    expect(ev).toContain("evoFx.byKind?.[form.label.kind]");
    expect(ev).toContain("'bha-evolve__pxfull'");
    expect(ev).not.toMatch(/=== ['"](hollow|shinigami)['"]/); // 종족 분기 없음
  });
  it('패치 번호', () => {
    expect(Number(PATCH_LABEL.slice(2))).toBeGreaterThanOrEqual(572);
  });
});
