// C.732 (GDD 6-17 자동 v6.462, 마스터AW — 사용자 2026-12-08): 자동 진행 버그·잠금 5건
// ① 휴식 칸·체크포인트 '귀환할까?' 창 = 자동 진행이면 체력 기준 자동 선택(30% 미만 귀환) · 이벤트 = 봇 선택 ② 갈림길 카드 '출구 쪽' 삭제
// ③ 자동 진행 중 전투 입력 잠금 + [중지] ④ 자동 진행 = 환생 1회부터 ⑤ 설정 창 [모두 선택] [모두 해제]
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { BALANCE } from '../src/config/balance';
import {
  advance, autoNestChoice, autoRunUnlocked, botEventChoice, branchMapOf, chooseContinue, chooseReturn, createExpedition, finishBattle, finishRest,
  resolveEvent, setBranchAuto, startBattle, autoAbsorb, type ExpeditionState,
} from '../src/engine/expedition';
import { chooseRelease } from '../src/engine/expedition';
import { uiSource } from './helpers/uiSource';

const src = (p: string) => readFileSync(new URL(`../src/${p}`, import.meta.url), 'utf8');
const AR = BALANCE.provisional.autoRun;

describe('C.732 ④ 자동 진행 = 환생 1회부터', () => {
  it('balance 한 곳 — 환생 0회 잠김, 1회부터 열림', () => {
    expect(AR.minRebirths).toBe(1);
    expect(autoRunUnlocked(0)).toBe(false);
    expect(autoRunUnlocked(1)).toBe(true);
    expect(autoRunUnlocked(3)).toBe(true);
  });
  it('모험 준비: 잠기면 자물쇠 + 짧은 표시, 눌러도 설정 창이 안 열린다 (app 도 같은 조건)', () => {
    const plan = src('ui/planView.ts') + src('ui/bha/departRow.ts'); // C.839
    expect(plan).toContain("icon: lock ? 'i-lock' : 'i-loop'");
    expect(plan).toContain('if (!lock) onAuto(');
    const app = uiSource('app');
    expect(app).toContain('const autoLocked = !autoRunUnlocked(s.rebirth.count);'); // C.844·C.845: 설정 = 창 안 칸, [자동 진행] = 바로 출발
    expect(app).toContain("autoLocked: `환생 ${BALANCE.provisional.autoRun.minRebirths}회`");
  });
});

describe('C.732 ① 휴식 칸·체크포인트 자동 선택', () => {
  it('체력 30% 미만 = 귀환, 이상 = 계속 (빈사는 보이는 체력 기준)', () => {
    expect(AR.returnHpBelow).toBe(0.3);
    expect(autoNestChoice({ hpFraction: 0.29 })).toBe('return');
    expect(autoNestChoice({ hpFraction: 0.3 })).toBe('continue');
    expect(autoNestChoice({ hpFraction: 1 })).toBe('continue');
  });

  /** 화면(expeditionView autoChoose · app afterBattle)과 같은 자동 진행 흐름: 갈림길 = 엔진 무작위, 전투 = 이김(체력 −15%), 흡수 = 자동 흡수, 휴식 = 귀환/계속 자동, 이벤트 = 봇 */
  function autoRun(exp: ExpeditionState, onNest: (e: ExpeditionState, pick: 'return' | 'continue') => void): void {
    for (let g = 0; g < 5000 && exp.phase !== 'ended'; g++) {
      if (exp.phase === 'moving') {
        if (advance(exp) === null && exp.phase === 'moving') throw new Error('자동 진행이 갈림길에서 멈췄다');
      } else if (exp.phase === 'battle') {
        const b = startBattle(exp);
        b.enemy.hp = 0;
        b.status = 'won';
        finishBattle(exp, b);
        exp.hpFraction = Math.max(0.05, (exp.hpFraction ?? 1) - 0.15);
      } else if (exp.phase === 'absorb') {
        if (!autoAbsorb(exp, { elements: [], families: [], stats: [] }).ok) chooseRelease(exp);
      } else if (exp.phase === 'rest') finishRest(exp);
      else if (exp.phase === 'nest-choice') {
        const pick = autoNestChoice(exp);
        onNest(exp, pick);
        if (pick === 'return') chooseReturn(exp);
        else chooseContinue(exp);
      } else if (exp.phase === 'event') {
        expect(resolveEvent(exp, botEventChoice(exp)).ok).toBe(true);
      }
    }
  }

  it('자동 진행으로 휴식 칸을 지나 계속 간다 (체력 넉넉) — 휴식 뒤에도 걸음이 늘어난다', () => {
    let passed = 0;
    let checked = 0;
    for (let seed = 1; seed <= 40; seed++) {
      const exp = createExpedition({ factionId: 'hollow', seed, hunger: 10, condition: 100, deck: [], branch: { auto: true } });
      expect(exp.branch?.auto).toBe(true);
      let stepsAtRest = -1;
      autoRun(exp, (e, pick) => {
        e.hpFraction = 0.9; // 휴식 칸에서 체력 넉넉 → 계속
        expect(autoNestChoice(e)).toBe('continue');
        if (pick === 'continue' && stepsAtRest < 0) stepsAtRest = e.branch!.visited.length;
      });
      expect(exp.phase).toBe('ended');
      if (stepsAtRest >= 0) {
        checked++;
        if (exp.branch!.visited.length > stepsAtRest) passed++;
      }
    }
    expect(checked).toBeGreaterThan(10);
    expect(passed).toBe(checked);
  });

  it('체력이 30% 아래면 휴식 칸에서 자동 귀환한다', () => {
    let returned = 0;
    for (let seed = 1; seed <= 40; seed++) {
      const exp = createExpedition({ factionId: 'hollow', seed, hunger: 10, condition: 100, deck: [], branch: { auto: true } });
      let pickedReturn = false;
      autoRun(exp, (e, _pick) => {
        e.hpFraction = 0.2; // 휴식 칸에 닿았을 때 체력 20%
        pickedReturn = autoNestChoice(e) === 'return';
      });
      expect(exp.phase).toBe('ended');
      if (pickedReturn && branchMapOf(exp)!.cells[exp.branch!.at]?.kind !== undefined) returned++;
    }
    expect(returned).toBeGreaterThan(10);
  });

  it('화면: 자동 진행이면 귀환/계속·이벤트 창을 안 띄우고 잠깐 뒤 고른다 — [중지]면 걸어 둔 고르기를 지운다', () => {
    const v = uiSource('expeditionView');
    expect(v).toContain("const autoPick = !!exp.branch?.auto && (exp.phase === 'nest-choice' || (exp.phase === 'event' && !chestEv));");
    expect(v).toContain("if (autoNestChoice(exp) === 'return') doReturn();");
    expect(v).toContain('pickEvent(botEventChoice(exp));');
    expect(v).toContain("if (exp.phase === 'nest-choice' || (exp.phase === 'event' && (chest === null || chest === 'result'))) clock.cancel();");
    // 휴식 끝·체크포인트·이벤트 도착·다시 연 화면에서 모두 부른다
    expect(v.match(/autoChoose\(\);/g)!.length).toBeGreaterThanOrEqual(4);
  });

  it('[중지] 하면 수동 — 자동이 꺼진 원정은 엔진이 갈림길에서 기다린다', () => {
    const exp = createExpedition({ factionId: 'hollow', seed: 5, hunger: 10, condition: 100, deck: [], branch: { auto: true } });
    setBranchAuto(exp, false);
    expect(exp.branch?.auto).toBe(false);
  });
});

describe('C.732 ② 갈림길 카드 출구 쪽 표시 없음', () => {
  it('목적지가 출구(끝방)면 toward 를 끈다', () => {
    const v = uiSource('expeditionView');
    expect(v).toContain("toward: !tut && m.goalKind !== 'exit' && towardGoal(m, b.at, to)");
    expect(v).not.toContain("return '출구';");
  });
});

describe('C.732 ③ 자동 진행 중 전투 입력 잠금', () => {
  it('battleView: 덮개 + [중지] · 스킬창·머리 버튼·내 쪽 inert · 뒤로 = 아무것도 · 결과 창 저절로', () => {
    const b = uiSource('battleView');
    expect(b).toContain("const lock = el('div', 'bha-battle-autolock');");
    expect(b).toContain('const locked: HTMLElement[] = [controls, bar, units];');
    expect(b).toContain('const offLock = registerLayer(lock, () => {});');
    expect(b).toContain('if (autoOn) autoResultTimer = window.setTimeout(() => { if (autoOn) finish(); }, AUTO_RESULT_MS);');
    const app = uiSource('app');
    expect(app).toContain('...(exp.branch?.auto ? { autoRun: { onStop: () => { setBranchAuto(exp, false); saveProgress(exp); }, blocks: () => branchAutoBlocksOn(exp), onBlocks: (on: boolean) => setAutoBlocksLive(exp, on) } } : {}),'); // C.864 자동 블록 스위치
    // 폭주 연출도 자동 진행이면 저절로 [계속]
    expect(app).toContain('breakthroughView(root, faction, exp.risk, resume, exp.branch?.auto ? 2000 : undefined);');
    expect(src('ui/breakthroughView.ts')).toContain('if (autoMs !== undefined) window.setTimeout(() => { if (go.isConnected) go1(); }, autoMs);');
    const css = src('ui/bha/battle-scene.css');
    expect(css).toContain('.bha-battle-autolock { position: absolute; inset: 0; z-index: var(--bha-z-modal);');
  });
});

describe('C.732 ⑤ 설정 창 모두 선택·모두 해제', () => {
  it('속성 줄·블록 종류 줄·능력치 줄 각각 작은 버튼 2개', () => {
    const v = src('ui/autoAbsorbView.ts');
    expect(v).toContain("const all = button({ label: '모두 선택', size: 'small', onClick: () => setAll(true) });");
    expect(v).toContain("const none = button({ label: '모두 해제', size: 'small', onClick: () => setAll(false) });");
    for (const l of ['흡수할 속성', '흡수할 블록 종류', '흡수할 능력치']) expect(v).toContain(`chipGroup('${l}'`);
  });
});
