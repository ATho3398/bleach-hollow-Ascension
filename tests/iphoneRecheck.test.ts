// 아이폰 다시 확인 (GDD 17절 v6.334 사용자 2026-12-02 "아이폰 전체화면 아직 못고침? 왜 그대로지?" · "자체 키보드 … 확인도 안눌리고, 넘어가지도 않음"):
// ① 안전 영역을 0 으로 읽어도 아이폰 홈 화면 앱(창 = 화면 전체)에서는 상태 바·홈 바만큼 비운다 ② 자체 키보드는 실제 누름에서만 열리고 [확인] = 닫고 Enter.
// 실제 터치(tap) 흐름은 scripts/c619-proof.cjs(Playwright iPhone 13 hasTouch, 실패면 종료 코드 1)가 잰다.
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const src = (p: string) => readFileSync(p, 'utf8');

// ① 세로 아이폰 상태 바 방어 여백(iosBarFallback)은 C.620 에서 정리 — 아이폰은 세로에서 게임을 그리지 않고 '가로로 돌려 주세요' (tests/turnGate.test.ts)
describe('① index.html 메타', () => {
  it('viewport-fit=cover · black-translucent 그대로', () => {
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
