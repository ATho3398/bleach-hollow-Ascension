// C.607 (GDD 17절 v6.313 — 사용자 2026-12-02 "그리고 테스트모드에서, 진화랑 진화체 나눠놓은 이유가 없어. 이거 통일시키고, 진화할 때, 내가 원하는 진화체로 진화할 수 있게 바꿔."):
// 테스트 패널 '진화' 하나 — 진화체를 고르면 지금 단계보다 높으면 진짜 진화(그 진화체로, 조건 무시, 연출은 귀환 진화와 같은 playEvolveCut), 낮거나 같으면 바로 바꾸기.
// 진짜 게임 진화 판정(forceFormId 없이)은 그대로.
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { readSplit } from './helpers/splitSource';
import { FORM_TABLE } from '../src/data/evolution';
import { performEvolution } from '../src/game';
import { stepsNeeded } from '../src/engine/evolution/evolution';
import { newTestSave, setForm, testEvolveMode, testEvolveNext, testEvolveTo, testPrepareEvolve } from '../src/engine/testMode';
import { uiFiles, uiSource } from './helpers/uiSource';

const T0 = Date.UTC(2026, 11, 2, 3);
const formsAt = (tier: number) => FORM_TABLE.filter((f) => f.tier === tier && !f.retired);

describe('패널 하나로 합침', () => {
  const panel = readFileSync('src/ui/testModePanel.ts', 'utf8');
  it("탭 = '진화' 하나 (옛 '진화체'·'진화' 두 탭, '다음 진화' 버튼 없음)", () => {
    expect(panel).toContain("{ id: 'form', label: '진화' }");
    expect(panel).not.toContain("label: '진화체' }");
    expect(panel).not.toContain("id: 'evolve'");
    expect(panel).not.toContain('function evolveTab');
    expect(panel).not.toContain("label: '다음 진화'");
    expect(panel).not.toContain('testEvolveNext');
  });
  it('목록 = 다음 단계 진화체(맨 위) + 전체 · 방법 줄(진화 연출 / 바로 바꾸기) · 진화는 hd.onEvolveTo(연출)로', () => {
    expect(panel).toContain('다음 진화 · ${t + 2}단계');
    expect(panel).toContain("'바로 바꾸기 (연출 없음)'");
    expect(panel).toContain('return hd.onEvolveTo(id)');
  });
  it('화면: 테스트 진화 = 귀환 진화와 같은 연출(playEvolveCut — 3번 터치 취소 창 포함) · 사본으로 미리 그리고 애니 끝에 진짜 진화', () => {
    const app = uiSource('app');
    const at = app.slice(app.indexOf('onEvolveTo: (formId) =>'), app.indexOf('onEvolveTo: (formId) =>') + 1400);
    expect(at).toContain('const preview = structuredClone(s);');
    expect(at).toContain('playEvolveCut(faction, preview, fromTier, pr, commit, fromArt, { onCommit: commit, onCancel:');
    expect(at).toContain('testEvolveTo(s, formId);');
    expect(app).not.toContain('onEvolved:');
  });
});

describe('원하는 진화체로 진화', () => {
  it('3단계 몸 → 고른 4단계 히든 진화체로 진화 (판정 조건 무시) · 슬롯 +1 · 런 로그 test 표시', () => {
    const s = newTestSave('hollow', T0);
    const t3 = formsAt(3).find((f) => !f.hidden)!;
    setForm(s, t3.id, T0);
    const target = formsAt(4).find((f) => f.hidden)!;
    expect(testEvolveMode(s, target.id)).toBe('evolve');
    const slots = s.build.slots.length;
    const r = testEvolveTo(s, target.id, T0 + 1);
    expect(r.ok).toBe(true);
    expect(s.evolution.formId).toBe(target.id);
    expect(s.evolution.tierIndex).toBe(3);
    expect(s.build.slots.length).toBe(slots + 1);
    expect(s.formDex).toContain(target.id);
    const rec = s.runLog.tiers.evolutions.at(-1)!;
    expect(rec).toMatchObject({ toFormId: target.id, fromFormId: t3.id, test: true });
  });
  it('4단계 일반 진화체마다 고른 대로 (같은 3단계 몸에서)', () => {
    const t3 = formsAt(3).find((f) => !f.hidden)!;
    for (const target of formsAt(4).filter((f) => !f.hidden)) {
      const s = newTestSave('shinigami', T0);
      setForm(s, t3.id, T0);
      expect(testEvolveTo(s, target.id, T0 + 1).ok, target.id).toBe(true);
      expect(s.evolution.formId).toBe(target.id);
    }
  });
  it('두 단계 이상 위 = 먼저 바로 아래 단계 몸으로 바꾼 뒤 진화 (1단계 → 4단계)', () => {
    const s = newTestSave('hollow', T0);
    setForm(s, null, T0);
    const target = formsAt(4)[0]!;
    const pre = structuredClone(s);
    expect(testPrepareEvolve(pre, target.id, T0)).toBe(true);
    expect(pre.evolution.tierIndex).toBe(2); // 3단계 몸
    expect(testEvolveTo(s, target.id, T0 + 1).ok).toBe(true);
    expect(s.evolution.formId).toBe(target.id);
  });
  it('사본으로 미리 진화한 결과 = 진짜 진화 결과 (연출과 세이브가 같은 진화체·같은 외형)', () => {
    const s = newTestSave('hollow', T0);
    setForm(s, formsAt(3)[0]!.id, T0);
    const target = formsAt(4).find((f) => f.hidden)!;
    const preview = structuredClone(s);
    const pr = testEvolveTo(preview, target.id, T0);
    const r = testEvolveTo(s, target.id, T0);
    expect(pr.ok && r.ok).toBe(true);
    expect(s.evolution.formId).toBe(preview.evolution.formId);
    expect(s.evolution.look).toEqual(preview.evolution.look);
    expect(s.evolution.ability).toBe(preview.evolution.ability);
  });
  it('지금 단계보다 낮거나 같은 진화체 = 바로 바꾸기(연출 없음) — testEvolveTo 는 진화하지 않는다', () => {
    const s = newTestSave('hollow', T0);
    const t4 = formsAt(4)[0]!;
    setForm(s, t4.id, T0);
    expect(testEvolveMode(s, formsAt(4)[1]!.id)).toBe('swap');
    expect(testEvolveMode(s, formsAt(3)[0]!.id)).toBe('swap');
    expect(testEvolveMode(s, null)).toBe('swap');
    const n = s.runLog.tiers.evolutions.length;
    expect(testEvolveTo(s, formsAt(3)[0]!.id, T0).ok).toBe(false);
    expect(s.runLog.tiers.evolutions.length).toBe(n);
    expect(s.evolution.formId).toBe(t4.id);
  });
});

describe('테스트 모드 밖 영향 없음', () => {
  it('forceFormId 없는 진화 = 판정대로 (test 표시 없음) — 같은 몸, 같은 결과', () => {
    const s = newTestSave('hollow', T0);
    setForm(s, formsAt(3).find((f) => !f.hidden)!.id, T0);
    const a = structuredClone(s);
    const b = structuredClone(s);
    const ra = testEvolveNext(a, T0); // 옛 '다음 진화' 엔진 = 걸음 채우고 판정대로
    b.evolution.steps = stepsNeeded(b.evolution)!;
    const rb = performEvolution(b, T0); // 귀환 진화와 같은 부르기 (opts 없음)
    expect(ra.ok && rb.ok).toBe(true);
    expect(b.evolution.formId).toBe(a.evolution.formId);
    expect(a.runLog.tiers.evolutions.at(-1)!.test).toBeUndefined();
    expect(b.runLog.tiers.evolutions.at(-1)!.test).toBeUndefined();
  });
  it('진짜 게임 진화 경로(귀환·연출)는 forceFormId 를 넘기지 않는다 — testMode 만', () => {
    const files = ['src/game.ts', ...uiFiles('app'), 'src/engine/evolution/evolution.ts'];
    for (const f of files) {
      const src = readSplit(f);
      const uses = src.match(/forceFormId:/g) ?? [];
      expect(uses.length, f).toBe(0);
    }
    expect(readFileSync('src/engine/testMode.ts', 'utf8')).toContain('performEvolution(save, nowMs, save.nest, { forceFormId: formId })');
  });
  it('없는 진화체 id 면 진화하지 않는다', () => {
    const s = newTestSave('hollow', T0);
    setForm(s, null, T0);
    expect(testEvolveTo(s, 'nope', T0).ok).toBe(false);
    expect(s.evolution.tierIndex).toBe(0);
  });
});
