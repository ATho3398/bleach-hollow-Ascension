// C.928 — 검수504(docs/qa/qa-1220.md) 고칠 점 2·8
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { evNum } from '../src/statDisplay';
import { uiSource } from './helpers/uiSource';

const src = (p: string) => readFileSync(p, 'utf8');

describe('C.928 고칠 점 2: 소수 노력치는 정수로 표시', () => {
  it('evNum 은 부동소수 오차 없이 정수 글자', () => {
    expect(evNum(496.40999999999985)).toBe('496');
    expect(evNum(1101.61)).toBe('1102');
    expect(evNum(12)).toBe('12');
  });
  it('능력치 칸·aria-label·노력치 합 줄이 evNum 을 쓴다 (날 숫자 +${ev[k]} 없음)', () => {
    const nest = src('src/ui/bha/nest.ts');
    const body = nest.slice(nest.indexOf('export function statsBlock'), nest.indexOf('export function statRow'));
    expect(body).not.toContain('+${ev[k]}');
    expect(body).toContain('노력치 +${evNum(ev[k])} · 계승 +${evNum(c)}');
    const lcd = uiSource('lcdScreens');
    expect(lcd).toContain('`${evNum(counted)} / ${cap.total}`');
    expect(lcd).not.toContain('Math.round(counted * 100) / 100');
  });
});

describe('C.928 고칠 점 8: 장비 안내(따라 하기)에도 [건너뛰기]', () => {
  it('runGearGuide 의 각본 카드가 skip: true', () => {
    const app = uiSource('app');
    const body = app.slice(app.indexOf('function runGearGuide'), app.indexOf('let birthOpen'));
    expect(body).toMatch(/step: `장비 안내 [^`]*`, act: acts\[scene\.id\], skip: true/);
  });
});
