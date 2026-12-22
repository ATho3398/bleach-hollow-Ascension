// C.882 (GDD 17절 '창 열기 성능', 사용자 2026-12-15 "창 켤때 아직 렉걸림." 후속):
// ⓐ 상태 화면 아래쪽(피해 묶음·특성·진화 정보)을 첫 화면 뒤에 붙임(afterFirstPaint)
// ⓒ 방 캐릭터 종이인형: 대기 동작만 돌 때 그리지 않는 프레임은 깨우지 않음(looping) · 불투명한 창에 완전히 가려지면 그리기 쉼(coveredByLayer)
import './helpers/rigMotions';
import { readFileSync } from 'node:fs';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { afterFirstPaint } from '../src/ui/bha/afterPaint';
import { coveredByLayer, createRigPlayer, RIG_IDLE_WAIT_SLACK_MS } from '../src/ui/bha/rigAnim';
import { HUMANOID, MOTIONS, MOTION_SETS, resolveMotions } from '../src/data/art/rig/pose';
import { uiSource } from './helpers/uiSource';

const read = (p: string) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');

afterEach(() => vi.unstubAllGlobals());

describe('afterFirstPaint', () => {
  it('requestAnimationFrame 이 없으면 바로 부른다', () => {
    vi.stubGlobal('requestAnimationFrame', undefined);
    const fn = vi.fn();
    afterFirstPaint(fn);
    expect(fn).toHaveBeenCalledTimes(1);
  });
  it('다음 프레임 콜백 안에서 바로가 아니라, 그 뒤 메시지 작업에서 부른다', () => {
    const frames: (() => void)[] = [];
    const ports: (() => void)[] = [];
    vi.stubGlobal('requestAnimationFrame', (cb: () => void) => frames.push(cb));
    vi.stubGlobal('MessageChannel', class {
      port1: { onmessage: (() => void) | null; close: () => void } = { onmessage: null, close: () => {} };
      port2 = { postMessage: () => ports.push(() => this.port1.onmessage?.()) };
    });
    const fn = vi.fn();
    afterFirstPaint(fn);
    expect(fn).not.toHaveBeenCalled();
    frames.shift()!();
    expect(fn).not.toHaveBeenCalled(); // rAF 안 = 첫 프레임을 그리기 전
    ports.shift()!();
    expect(fn).toHaveBeenCalledTimes(1);
  });
  it('상태 화면: 아래쪽 묶음만 첫 화면 뒤에, 순서는 그대로(노력치 줄 뒤 피해 묶음, 맨 뒤 진화 정보)', () => {
    const src = uiSource('lcdScreens');
    const body = src.slice(src.indexOf('export function careView'), src.indexOf('function basisPanel'));
    expect(body).toContain('const lowerParts = ()');
    expect(body).toContain('rightScroll.append(stats);');
    expect(body).not.toContain('rightScroll.append(stats, evoPanel);');
    const later = body.slice(body.indexOf('const late = lateParts<ChildNode>({')); // C.885: 늦게 붙는 조각 묶음(보관했다 다시 붙일 때도 같은 순서)
    expect(later.indexOf('evLineP.after(extraBox)')).toBeGreaterThan(0);
    expect(later.indexOf('rightScroll.append(evoPanel)')).toBeGreaterThan(later.indexOf('evLineP.after(extraBox)'));
    expect(later).toContain('afterPaint: afterFirstPaint,');
    expect(later).toContain('connected: () => rightScroll.isConnected,');
  });
});

describe('종이인형 대기 프레임', () => {
  const ms = resolveMotions(HUMANOID, MOTIONS, MOTION_SETS, HUMANOID.looks[Object.keys(HUMANOID.looks)[0]!]!.body);
  it('looping = 반복 동작(대기)만 돌 때만 — 한 번 동작(타격 시각) 중에는 아님', () => {
    const p = createRigPlayer(HUMANOID, ms, () => {}, () => 0);
    expect(p.looping).toBe(false);
    p.setLoop('idle');
    expect(p.looping).toBe(true);
    const r = p.play('attack', {});
    if (r) {
      expect(p.looping).toBe(false);
      p.advance(r.durationMs + 50);
      expect(p.looping).toBe(true);
    }
    p.setPaused(true);
    expect(p.looping).toBe(false);
  });
  it('기다리는 여유는 한 화면 주기(16.7ms)보다 짧다', () => {
    expect(RIG_IDLE_WAIT_SLACK_MS).toBeGreaterThan(0);
    expect(RIG_IDLE_WAIT_SLACK_MS).toBeLessThan(16.7);
  });
});

describe('coveredByLayer', () => {
  /** 가짜 문서: 점마다 맨 위 요소를 돌려주는 함수, 요소 = { parent, style, layer } */
  type Fake = { parentElement: Fake | null; layer?: boolean; opacity?: string; bg?: string; closest(q: string): Fake | null; contains(o: unknown): boolean };
  const node = (parent: Fake | null, o: Partial<Fake> = {}): Fake => {
    const n: Fake = {
      parentElement: parent,
      ...o,
      closest(q) {
        expect(q).toBe('[data-dev-layer]');
        for (let x: Fake | null = n; x; x = x.parentElement) if (x.layer) return x;
        return null;
      },
      contains: (other) => other === n,
    };
    return n;
  };
  const docOf = (hasLayer: boolean, topAt: (x: number, y: number) => Fake | null) => ({
    querySelector: () => (hasLayer ? {} : null),
    elementFromPoint: topAt,
    defaultView: { getComputedStyle: (n: Fake) => ({ opacity: n.opacity ?? '1', backgroundColor: n.bg ?? 'rgba(0, 0, 0, 0)' }) },
  }) as unknown as Document;
  const target = { getBoundingClientRect: () => ({ left: 0, top: 0, width: 60, height: 60 }), contains: () => false } as unknown as Element;

  it('창 층이 없으면 안 가림', () => {
    expect(coveredByLayer(target, docOf(false, () => null))).toBe(false);
  });
  it('불투명한 판(배경색 알파 1)이 모든 점을 덮으면 가림', () => {
    const layer = node(null, { layer: true });
    const panel = node(layer, { bg: 'rgb(20, 16, 12)' });
    const text = node(panel);
    expect(coveredByLayer(target, docOf(true, () => text))).toBe(true);
  });
  it('반투명 막(배경 알파 < 1)만 덮었거나 opacity < 1 이면 안 가림 — 뒤 캐릭터가 비쳐 보인다', () => {
    const layer = node(null, { layer: true, bg: 'rgba(0, 0, 0, 0.6)' });
    expect(coveredByLayer(target, docOf(true, () => layer))).toBe(false);
    const fading = node(null, { layer: true, bg: 'rgb(0, 0, 0)', opacity: '0.5' });
    expect(coveredByLayer(target, docOf(true, () => fading))).toBe(false);
  });
  it('한 점이라도 창 층 밖(방이 보임)이면 안 가림 — 더보기 줄 위로 머리가 보이는 경우', () => {
    const layer = node(null, { layer: true, bg: 'rgb(0, 0, 0)' });
    const room = node(null);
    expect(coveredByLayer(target, docOf(true, (_x, y) => (y < 20 ? room : layer)))).toBe(false);
  });
});
