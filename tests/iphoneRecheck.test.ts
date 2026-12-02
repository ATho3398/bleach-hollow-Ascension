// 아이폰 다시 확인 (GDD 17절 v6.334 사용자 2026-12-02 "아이폰 전체화면 아직 못고침? 왜 그대로지?" · "자체 키보드 … 확인도 안눌리고, 넘어가지도 않음"):
// ① 안전 영역을 0 으로 읽어도 아이폰 홈 화면 앱(창 = 화면 전체)에서는 상태 바·홈 바만큼 비운다 ② 자체 키보드는 실제 누름에서만 열리고 [확인] = 닫고 Enter.
// 실제 터치(tap) 흐름은 scripts/c616-proof.cjs(Playwright iPhone 13 hasTouch, 실패면 종료 코드 1)가 잰다.
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { computeFit, IOS_BARS, iosBarFallback, isIosLike } from '../src/ui/bha/viewport';

const ZERO = { top: 0, right: 0, bottom: 0, left: 0 };
const IPHONE_UA = 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1';
const src = (p: string) => readFileSync(p, 'utf8');

describe('① 상태 바·홈 바 방어 값', () => {
  it('아이폰 판정: iPhone UA · 아이패드 데스크톱 UA(MacIntel + 터치) · 안드로이드 아님', () => {
    expect(isIosLike({ userAgent: IPHONE_UA })).toBe(true);
    expect(isIosLike({ userAgent: 'Mozilla/5.0 (Macintosh)', platform: 'MacIntel', maxTouchPoints: 5 })).toBe(true);
    expect(isIosLike({ userAgent: 'Mozilla/5.0 (Linux; Android 14; SM-S918N)', platform: 'Linux armv8l', maxTouchPoints: 5 })).toBe(false);
    expect(isIosLike({ userAgent: 'Mozilla/5.0 (Macintosh)', platform: 'MacIntel', maxTouchPoints: 0 })).toBe(false);
  });
  it('세로 아이폰 홈 화면 앱(창 = 화면 390×844)에서 안전 영역 0 → 위 59·아래 34', () => {
    const s = iosBarFallback(ZERO, { ios: true, innerW: 390, innerH: 844, screenW: 390, screenH: 844 });
    expect(s).toEqual({ top: IOS_BARS.notchTop, right: 0, bottom: IOS_BARS.notchBottom, left: 0 });
  });
  it('읽은 값이 더 크면 그 값 (다이내믹 아일랜드 등)', () => {
    const s = iosBarFallback({ top: 62, right: 0, bottom: 40, left: 0 }, { ios: true, innerW: 393, innerH: 852, screenW: 393, screenH: 852 });
    expect(s.top).toBe(62);
    expect(s.bottom).toBe(40);
  });
  it('홈 버튼 기종(긴 변 < 812) = 위 20 · 아래 0', () => {
    const s = iosBarFallback(ZERO, { ios: true, innerW: 375, innerH: 667, screenW: 375, screenH: 667 });
    expect(s.top).toBe(IOS_BARS.plainTop);
    expect(s.bottom).toBe(0);
  });
  it('사파리 안(창이 화면보다 작음)·가로·안드로이드는 그대로', () => {
    expect(iosBarFallback(ZERO, { ios: true, innerW: 390, innerH: 664, screenW: 390, screenH: 844 })).toEqual(ZERO);
    expect(iosBarFallback(ZERO, { ios: true, innerW: 844, innerH: 390, screenW: 390, screenH: 844 })).toEqual(ZERO);
    expect(iosBarFallback(ZERO, { ios: false, innerW: 412, innerH: 915, screenW: 412, screenH: 915 })).toEqual(ZERO);
  });
  it('방어 값으로 맞춘 기기 칸(돌려 그림)이 상태 바·홈 바 밖에 있다', () => {
    const safe = iosBarFallback(ZERO, { ios: true, innerW: 390, innerH: 844, screenW: 390, screenH: 844 });
    const f = computeFit(390, 844, null, safe);
    expect(f.rotated).toBe(true);
    // 돌려 놓은 기기: ox = 화면 위에서 아래로 잰 여백, 기기 길이 = 844 × scale
    const top = f.ox!;
    const bottom = f.ox! + f.w * f.scale;
    expect(top).toBeGreaterThanOrEqual(IOS_BARS.notchTop);
    expect(bottom).toBeLessThanOrEqual(844 - IOS_BARS.notchBottom);
  });
  it('기기(device.ts)가 읽은 안전 영역에 방어 값을 씌워 배율을 계산한다', () => {
    const d = src('src/ui/bha/device.ts');
    expect(d).toContain('iosBarFallback(read, { ios: isIosLike(navigator)');
    expect(d).toMatch(/computeFit\(vp\.w, vp\.h, crop, safe\)/);
  });
  it('index.html 메타 그대로 (viewport-fit=cover · black-translucent)', () => {
    const h = src('index.html');
    expect(h).toContain('viewport-fit=cover');
    expect(h).toContain('apple-mobile-web-app-status-bar-style" content="black-translucent"');
  });
});

describe('② 자체 키보드 [확인]', () => {
  const v = src('src/ui/bha/vkeyboard.ts');
  it('초점(focusin)으로는 열지 않는다 — 실제 누름(click)만', () => {
    expect(v).not.toMatch(/addEventListener\('focusin'/);
    expect(v).toMatch(/addEventListener\('click', onPress, true\)/);
  });
  it('[확인] = 닫고(ok) 칸에 Enter keydown·keyup, 닫은 칸은 잠깐 다시 열지 않는다', () => {
    expect(v).toContain("key('확인', () => close('ok')");
    expect(v).toMatch(/if \(how === 'ok'\) pressEnter\(f\)/);
    expect(v).toMatch(/new KeyboardEvent\(type, \{ key: 'Enter'/);
    expect(v).toMatch(/hold\.f === f && performance\.now\(\) < hold\.until/);
  });
  it('기기 ◀(레이어 취소)는 Enter 없이 닫기', () => {
    expect(v).toContain("registerLayer(layer, () => close('cancel'))");
  });
  it('Enter 를 받는 화면: 이름(다음·시작) · 삭제 확인(예) · 프리셋 이름(확인)', () => {
    expect(src('src/ui/identityView.ts')).toMatch(/e\.key === 'Enter'[\s\S]{0,80}go\(\)/);
    expect(src('src/ui/confirmDialog.ts')).toMatch(/e\.key !== 'Enter'\) return;[\s\S]{0,80}yes\(\)/);
    expect(src('src/ui/bha/tilePresets.ts')).toMatch(/done\(e\.key === 'Enter'\)/);
  });
});
