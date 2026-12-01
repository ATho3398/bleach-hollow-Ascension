// C.599 (GDD 17절 '아이폰 두 가지' v6.301 → v6.307): ① 돌려 그릴 때 상태 바·홈 바 안전 영역 ② 게임 안 가로 키보드(두벌식 한글·숫자 패드).
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { backspace, typeAll, typeDigit, typeKey } from '../src/ui/bha/hangulIme';
import { isNumericField, lockField } from '../src/ui/bha/vkeyboard';
import { computeFit, toLocal } from '../src/ui/bha/viewport';

const src = (p: string) => readFileSync(p, 'utf8');

describe('두벌식 한글 조합', () => {
  const t = (keys: string) => typeAll(keys).text;
  it('기본 음절·겹받침·받침 넘김', () => {
    expect(t('ㄷㅏㄹㄱ')).toBe('닭');
    expect(t('ㅇㅏㄴㅈㅏ')).toBe('안자');
    expect(t('ㄷㅏㄹㄱㅏ')).toBe('달가');
    expect(t('ㅎㅏㄴㄱㅡㄹ')).toBe('한글');
    expect(t('ㄱㅏㅂㅅㅇㅣ')).toBe('값이');
    expect(t('ㅇㅏㄴㅎㅏ')).toBe('안하');
    expect(t('ㄱㅏㄱㅏ')).toBe('가가');
  });
  it('겹모음·쌍자음', () => {
    expect(t('ㄱㅗㅏ')).toBe('과');
    expect(t('ㅇㅜㅣ')).toBe('위');
    expect(t('ㅇㅡㅣ')).toBe('의');
    expect(t('ㄲㅗㅊ')).toBe('꽃');
    expect(t('ㅆㅏㅇ')).toBe('쌍');
    expect(t('ㅇㅏㄸ')).toBe('아ㄸ'); // ㄸ 은 받침이 못 됨 → 새 글자
    expect(t('ㅇㅏㅆ')).toBe('았');
  });
  it('홀로 선 자모·자모 아닌 글자는 조합을 끝낸다', () => {
    expect(t('ㅏ')).toBe('ㅏ');
    expect(t('ㄱ')).toBe('ㄱ');
    expect(t('ㄱㅏ ㄴㅏ')).toBe('가 나');
    expect(t('ㄱㅏaㅏ')).toBe('가aㅏ');
  });
  it('지우기 = 마지막 자모 하나씩', () => {
    let st = typeAll('ㄷㅏㄹㄱ');
    st = backspace(st);
    expect(st.text).toBe('달');
    st = backspace(st);
    expect(st.text).toBe('다');
    st = backspace(st);
    expect(st.text).toBe('ㄷ');
    st = backspace(st);
    expect(st).toEqual({ text: '', composing: false });
    expect(backspace(typeAll('ㄱㅗㅏ')).text).toBe('고');
    // 조합이 끝난 글자는 통째로
    expect(backspace(typeKey(typeAll('ㄱㅏ'), ' ')).text).toBe('가');
    expect(backspace({ text: '가나', composing: false }).text).toBe('가');
  });
});

describe('숫자 패드', () => {
  it('상한을 넘으면 상한, 상한 자릿수를 넘으면 안 받음, 앞의 0 뗌', () => {
    expect(typeDigit('1', '2', 99)).toBe('12');
    expect(typeDigit('9', '9', 50)).toBe('50');
    expect(typeDigit('50', '1', 50)).toBe('50');
    expect(typeDigit('0', '7', 99)).toBe('7');
    expect(typeDigit('12', 'a', 99)).toBe('12');
    expect(typeDigit('123', '4', null)).toBe('1234');
  });
  it('숫자 칸 판정: type=number 또는 원래 inputmode numeric', () => {
    expect(isNumericField({ type: 'number', dataset: {} })).toBe(true);
    expect(isNumericField({ type: 'text', dataset: { vkbMode: 'numeric' } })).toBe(true);
    expect(isNumericField({ type: 'text', dataset: {}, inputMode: 'decimal' })).toBe(true);
    expect(isNumericField({ type: 'text', dataset: {} })).toBe(false);
  });
});

describe('돌려 그릴 때만 자체 키보드 (OS 키보드 막기)', () => {
  const fake = (mode = '', ro = false) => {
    const attrs: Record<string, string> = mode ? { inputmode: mode } : {};
    return {
      dataset: {} as DOMStringMap, inputMode: mode, readOnly: ro,
      getAttribute: (k: string) => attrs[k] ?? null,
      removeAttribute: (k: string) => { delete attrs[k]; },
    } as unknown as HTMLInputElement;
  };
  it('돌림 = readonly + inputmode none, 풀리면 원래대로', () => {
    const f = fake('numeric');
    lockField(f, true);
    expect(f.readOnly).toBe(true);
    expect(f.inputMode).toBe('none');
    expect(f.dataset.vkb).toBe('1');
    lockField(f, true); // 두 번 잠가도 원래 값을 덮지 않음
    expect(f.dataset.vkbMode).toBe('numeric');
    lockField(f, false);
    expect(f.readOnly).toBe(false);
    expect(f.inputMode).toBe('numeric');
    expect(f.dataset.vkb).toBeUndefined();
  });
  it('가로(돌리지 않음)는 손대지 않음 — 원래 readonly 칸은 그대로', () => {
    const f = fake('', true);
    lockField(f, false);
    expect(f.dataset.vkb).toBeUndefined();
    lockField(f, true);
    lockField(f, false);
    expect(f.readOnly).toBe(true);
  });
  it('기기에 달려 있고, 돌림 판정은 기기 맞춤(currentFit)', () => {
    const d = src('src/ui/bha/device.ts');
    expect(d).toContain('installVirtualKeyboard({ isRotated: () => currentFit().rotated, watch: dev });');
    expect(src('src/main.ts')).toContain("import './ui/bha/vkeyboard.css';");
  });
});

describe('상태 바·홈 바 안전 영역 (세로로 쥔 아이폰)', () => {
  it('위 상태 바·아래 홈 바 자리를 빼고 그 안에 기기 칸 — LCD·버튼이 그 띠에 안 걸침', () => {
    const vw = 390, vh = 844, safe = { top: 47, right: 0, bottom: 34, left: 0 };
    const f = computeFit(vw, vh, null, safe);
    expect(f.rotated).toBe(true);
    // 기기 칸(0,0 ~ w,h)의 화면 자리: 화면 y 로 [47, 844−34] 안
    const corners = [[0, 0], [f.w, 0], [0, f.h], [f.w, f.h]];
    const ys: number[] = [];
    for (const [lx, ly] of corners) {
      // 기기 좌표 → 화면: toLocal 의 역 (돌림: 화면 y = ox + lx·s, 화면 x = vw − oy − ly·s)
      ys.push((f.ox ?? 0) + lx! * f.scale);
      const back = toLocal(f, vw - (f.oy ?? 0) - ly! * f.scale, (f.ox ?? 0) + lx! * f.scale);
      expect(back.x).toBeCloseTo(lx!, 5);
    }
    expect(Math.min(...ys)).toBeGreaterThanOrEqual(47 - 1e-6);
    expect(Math.max(...ys)).toBeLessThanOrEqual(844 - 34 + 1e-6);
  });
  it('홈 화면 추가(전체 화면)도 상태 바 아래까지 그리고 inset 을 받는다', () => {
    const html = src('index.html');
    expect(html).toContain('viewport-fit=cover');
    expect(html).toContain('<meta name="apple-mobile-web-app-status-bar-style" content="black-translucent" />');
  });
});
