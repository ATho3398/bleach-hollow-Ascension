// C.344 (GDD 208장): 상태 바뀔 때 상태창은 그대로 · 알림(말풍선)은 상태창과 겹치지 않는 자리 · 바뀌는 막대·아이콘만 깜빡임.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { readFileSync } from 'node:fs';
import { applyBlink, BLINK_CLASS, blinkGauges, blinkingKeys, changedKeys, GAUGE_BLINK_AFTER, GAUGE_BLINK_PERIOD_MS } from '../src/ui/bha/gaugeBlink';
import { bubbleClear } from '../src/ui/bha/room';
import { ACTION_FILL_MS } from '../src/ui/bha/actionFx';
import { uiSource } from './helpers/uiSource';

const read = (p: string) => readFileSync(p, 'utf8');

/** DOM 없이 깜빡임 부품을 돌리는 아주 작은 가짜 줄·상자 */
class FakeRow {
  dataset: Record<string, string>;
  classes = new Set<string>();
  props = new Map<string, string>();
  constructor(key: string) { this.dataset = { gauge: key }; }
  classList = {
    toggle: (c: string, on: boolean) => (on ? this.classes.add(c) : this.classes.delete(c)),
    remove: (c: string) => this.classes.delete(c),
  };
  style = {
    setProperty: (k: string, v: string) => this.props.set(k, v),
    removeProperty: (k: string) => this.props.delete(k),
  };
}
class FakeHost {
  rows: FakeRow[] = [];
  paint(keys: string[]) { this.rows = keys.map((k) => new FakeRow(k)); } // 다시 그리면 줄이 새로 만들어진다 (replaceChildren)
  querySelectorAll(sel: string) { return sel.includes(BLINK_CLASS) ? this.rows.filter((r) => r.classes.has(BLINK_CLASS)) : this.rows; }
}
const on = (h: FakeHost) => h.rows.filter((r) => r.classes.has(BLINK_CLASS)).map((r) => r.dataset.gauge);

describe('208장 3 바뀌는 값만 깜빡임 (gaugeBlink)', () => {
  // performance 도 가짜로(C.472): 기본 가짜 타이머는 performance.now 를 안 바꿔, 박자(--blink-delay)가 실제 흐른 시간(0.5ms 밑이면 '0ms')에 따라 가끔 깨졌다
  beforeEach(() => vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'setInterval', 'clearInterval', 'setImmediate', 'clearImmediate', 'Date', 'performance'] }));
  afterEach(() => vi.useRealTimers());

  it('changedKeys: 오름·내림 모두, 반올림해 같은 숫자는 아님, 체력은 %', () => {
    const a = { hunger: 40, cond: 70, stab: 52, risk: 10, hp: 0.5 };
    expect(changedKeys(a, { hunger: 70, cond: 65, stab: 52.2, risk: 10, hp: 0.504 })).toEqual(['hunger', 'cond']);
    expect(changedKeys(a, { ...a, risk: 4, hp: 0.62 })).toEqual(['risk', 'hp']);
    expect(changedKeys(undefined, a)).toEqual([]);
  });

  it('바뀐 줄에만 깜빡임 클래스 — 안 바뀐 줄은 그대로, 다시 그려도 이어지고 박자도 이어진다', () => {
    const h = new FakeHost();
    h.paint(['hunger', 'cond', 'stab', 'risk', 'hp']);
    blinkGauges(h as unknown as HTMLElement, ['hunger', 'hp']);
    expect(on(h)).toEqual(['hunger', 'hp']);
    vi.advanceTimersByTime(300);
    h.paint(['hunger', 'cond', 'stab', 'risk', 'hp']); // 차오르는 중 새 줄
    expect(on(h)).toEqual([]);
    applyBlink(h as unknown as HTMLElement);
    expect(on(h)).toEqual(['hunger', 'hp']);
    expect(h.rows[0]!.props.get('--blink-delay')).toBe('-300ms'); // 처음 깜빡인 때부터 300ms 지남 → 박자가 이어진다
    expect(h.rows[1]!.props.has('--blink-delay')).toBe(false);
  });

  it('바뀌는 동안(0.8초) + 끝난 뒤 0.75초 × 3 깜빡이고 끝나면 클래스가 빠진다', () => {
    const h = new FakeHost();
    h.paint(['hunger', 'cond']);
    blinkGauges(h as unknown as HTMLElement, ['cond']);
    expect(GAUGE_BLINK_PERIOD_MS).toBe(750);
    expect(GAUGE_BLINK_AFTER).toBe(3);
    vi.advanceTimersByTime(ACTION_FILL_MS + GAUGE_BLINK_PERIOD_MS * GAUGE_BLINK_AFTER - 10);
    expect(on(h)).toEqual(['cond']);
    vi.advanceTimersByTime(20);
    expect(on(h)).toEqual([]);
    expect(blinkingKeys(h as unknown as HTMLElement)).toEqual([]);
    applyBlink(h as unknown as HTMLElement); // 끝난 뒤 다시 그려도 붙지 않는다
    expect(on(h)).toEqual([]);
  });

  it('깜빡이는 중 또 바뀌면(온천 0.1초마다) 끝 시각만 늦추고 값 이름을 더한다', () => {
    const h = new FakeHost();
    h.paint(['hunger', 'cond', 'hp']);
    blinkGauges(h as unknown as HTMLElement, ['hp'], 0);
    vi.advanceTimersByTime(600);
    blinkGauges(h as unknown as HTMLElement, ['cond'], 0);
    vi.advanceTimersByTime(GAUGE_BLINK_PERIOD_MS * GAUGE_BLINK_AFTER - 10); // C.345: 주기 0.75초 — 끝 시각 = 두 번째 바뀜 + 0.75초 × 3
    expect(on(h)).toEqual(['cond', 'hp']);
    vi.advanceTimersByTime(20);
    expect(on(h)).toEqual([]);
  });

  it('바뀐 것이 없으면 아무 것도 안 한다', () => {
    const h = new FakeHost();
    h.paint(['hunger']);
    blinkGauges(h as unknown as HTMLElement, []);
    expect(on(h)).toEqual([]);
  });
});

describe('208장 0·1·2 값이 바뀔 때 상태창은 숨기지 않고 말풍선은 따로', () => {
  it('말풍선 자리 검사: 상태창·버튼과 겹치면 안 됨, 방 밖으로 나가도 안 됨', () => {
    const scene = { left: 0, top: 0, right: 800, bottom: 300 };
    const status = { left: 350, top: 40, right: 470, bottom: 110 };
    expect(bubbleClear({ left: 360, top: 20, right: 460, bottom: 60 }, scene, [status])).toBe(false); // 머리 위 = 상태창 자리
    expect(bubbleClear({ left: 480, top: 10, right: 600, bottom: 60 }, scene, [status])).toBe(true); // 옆
    expect(bubbleClear({ left: 700, top: 10, right: 820, bottom: 60 }, scene, [status])).toBe(false); // 방 밖
  });

  it('그냥 대화는 상태창 잠깐 숨김(208장 0 정정) · 값이 바뀌는 동안은 숨기지 않고 말풍선을 옆 → 알림 띠로, 차오름 동안만 보이던 .is-filling 삭제', () => {
    const css = read('src/ui/bha/room.css');
    expect(css).toContain('.is-saying > .bha-room__chips { visibility: hidden; }');
    expect(css).not.toContain('.is-filling');
    const room = read('src/ui/roomView.ts');
    expect(room).not.toContain('is-filling');
    expect(room).toContain("const keepStatus = keep || chipRow.classList.contains('is-hud') || Date.now() < statusBusyUntil;"); // C.893: 방 왼쪽 위 HUD 는 말하는 동안에도 숨기지 않는다
    expect(room).toContain("scene.classList.toggle('is-saying', !keepStatus)");
    expect(room).toContain('if (changed.length > 0) markStatusBusy(ACTION_FILL_MS);');
    expect(room).toContain('if (enterChanged.length > 0) markStatusBusy(');
    expect(room).toContain('bubbleClear(r, sceneBox, blockers)');
    expect(room.match(/showToast\(/g)).toHaveLength(1); // GDD 233장 5: 말풍선 자리가 없으면 띠로 돌리지 않고 생략 — C.915 과식 안내 띠 하나만
    expect(room).toContain("if (fed === 'overfed') showToast(");
  });

  it('바뀌는 곳마다 깜빡임 연결 (방 돌보기·들어올 때·가방·온천·걷기 휴식/가방·수련), 동작 줄이기는 테두리', () => {
    const room = read('src/ui/roomView.ts');
    expect(room).toContain('blinkGauges(scene, changed);');
    expect(room).toContain('const enterChanged = changedKeys(enterBefore, shownNow());');
    expect(read('src/ui/bha/statusBox.ts')).toContain('row.dataset.gauge = c.kind');
    expect(read('src/ui/bha/statusBox.ts')).toContain("blinkGauges(box, o.blink ?? changedKeys(o.from, o.to));");
    expect(uiSource('lcdScreens')).toContain('const blink = changedKeys(before, to);');
    // 옛 값(C.344): 수련 결과도 상태창 차오름 statusFillFx({ ... blink }) — C.561(GDD 8-9 v6.242): 화면 위에 떠서 버튼을 가려 없앰(사용자 2026-11-27)
    expect(read('src/ui/trainingView.ts')).not.toMatch(/statusFillFx\(\{/);
    expect(read('src/ui/spaView.ts')).toContain('blinkGauges(scene,');
    const exp = uiSource('expeditionView');
    expect(exp).toContain('blinkGauges(meters, blink);');
    expect(exp).toContain("'hp'));");
    expect(read('src/ui/bha/healBag.ts')).toContain("blinkGauges(hpSlot, ['hp'])");
    const css = read('src/ui/bha/room.css');
    expect(css).toContain(`animation: bha-gauge-blink ${GAUGE_BLINK_PERIOD_MS / 1000}s`);
    expect(css).toMatch(/prefers-reduced-motion: reduce\)[\s\S]*?\.is-changing\[data-gauge\] \{ outline: 1px solid var\(--bha-accent\)/);
  });
});
