// 아이폰 = 가로로 들고 하기 (GDD 14절 v6.348 사용자 2026-12-02 "그럼 아이폰 한정으로 폰을 가로로 돌려서 하게 만들면 되겠네"):
// 아이폰을 세로로 쥐면 '가로로 돌려 주세요' 화면 + 게임 멈춤(자리 비움 'turn'), 가로면 바로 게임. 갤럭시·아이패드·PC 그대로.
// 실제 화면 흐름(세로 → 가로 → 세로, 갤럭시 회귀)은 scripts/c628-proof.cjs(Playwright, 실패면 종료 코드 1).
import { readFileSync } from 'node:fs';
import { afterEach, describe, expect, it } from 'vitest';
import { isAppAway, onAppAway, resetAppAwayForTest, setAppAway } from '../src/ui/bha/appAway';
import { isIphoneLike, needsTurn, TURN_LINES } from '../src/ui/bha/turnGate';
import { computeFit } from '../src/ui/bha/viewport';

const src = (p: string) => readFileSync(p, 'utf8');
const UA = {
  iphone: 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1',
  ipadDesktop: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Safari/605.1.15',
  ipadOld: 'Mozilla/5.0 (iPad; CPU OS 15_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/15.0 Mobile/15E148 Safari/604.1',
  galaxy: 'Mozilla/5.0 (Linux; Android 14; SM-S918N) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0 Mobile Safari/537.36',
};

afterEach(() => resetAppAwayForTest());

describe('판정', () => {
  it('아이폰만 — 아이패드·갤럭시는 아님', () => {
    expect(isIphoneLike({ userAgent: UA.iphone })).toBe(true);
    expect(isIphoneLike({ userAgent: UA.ipadDesktop })).toBe(false);
    expect(isIphoneLike({ userAgent: UA.ipadOld })).toBe(false);
    expect(isIphoneLike({ userAgent: UA.galaxy })).toBe(false);
  });
  it('세로일 때만 안내, 가로는 게임', () => {
    expect(needsTurn(true, 390, 844)).toBe(true);
    expect(needsTurn(true, 844, 390)).toBe(false);
    expect(needsTurn(false, 412, 915)).toBe(false);
  });
  it('갤럭시 세로는 지금처럼 돌려 그림(회귀)', () => {
    expect(computeFit(412, 915).rotated).toBe(true);
  });
});

describe('멈춤 = 자리 비움 까닭 여러 개', () => {
  it('돌리기 안내(turn)·탭 숨김(hidden) 중 하나라도 있으면 자리 비움, 둘 다 풀려야 돌아옴', () => {
    const seen: boolean[] = [];
    onAppAway((a) => seen.push(a));
    setAppAway(true, 'turn');
    expect(isAppAway()).toBe(true);
    setAppAway(true); // 탭 숨김
    setAppAway(false, 'turn');
    expect(isAppAway()).toBe(true);
    setAppAway(false);
    expect(isAppAway()).toBe(false);
    expect(seen).toEqual([true, false]);
  });
});

describe('기기 연결·화면', () => {
  it('기기가 맞춤 때마다 안내를 켜고 끈다(PC 제외), C.619 세로 아이폰 방어 여백은 정리', () => {
    const d = src('src/ui/bha/device.ts');
    expect(d).toContain('turnGate.set(!pc && needsTurn(iphone, vp.w, vp.h))');
    expect(d).not.toContain('iosBarFallback');
    expect(src('src/ui/bha/viewport.ts')).not.toContain('iosBarFallback');
  });
  it('안내 = 폰 그림 + 돌리는 표시 + 담백한 문구 2줄, 켜면 bha-turning + 자리 비움 turn', () => {
    const t = src('src/ui/bha/turnGate.ts');
    expect(TURN_LINES).toEqual(['가로로 돌려서 하세요', '세로 방향 고정이 켜져 있으면 제어 센터에서 끄세요']);
    expect(t).toContain("classList.toggle('bha-turning', on)");
    expect(t).toContain("setAppAway(on, 'turn')");
    expect(t).not.toMatch(/faction|hollow|shinigami/);
  });
  it('CSS: 안내 중엔 기기를 숨기고, 토큰만 쓴다 · 움직임 줄이기면 돌림 멈춤', () => {
    const c = src('src/ui/bha/device.css');
    expect(c).toMatch(/html\.bha-turning \.bha-dev[^{]*\{[^}]*visibility: hidden/);
    const block = c.slice(c.indexOf('.bha-turn {'), c.indexOf('/* turn-end */'));
    expect(block.length).toBeGreaterThan(50);
    expect(block).not.toMatch(/#[0-9a-f]{3,6}\b|rgb\(|\d+px/i);
    expect(block).toMatch(/html\[data-calm\] \.bha-turn__phone/);
  });
});
