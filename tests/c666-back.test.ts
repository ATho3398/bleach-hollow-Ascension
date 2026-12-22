// C.666 뒤로 전수 검수 (사용자 2026-12-06 "상태에서 뒤로가기가 안먹는다. 이거 외에도 안먹는 경우 싹다검수돌려", GDD 14-4 뒤로 규칙)
// ① 폰·브라우저 뒤로: 덫 기록은 사용자 조작 안에서만 쌓고, 뒤로 처리 뒤에는 forward 로 같은 덫에 돌아간다(크롬 '조작 없이 쌓은 기록 건너뛰기' 대응)
// ② Backspace = Esc 와 같은 뒤로 ③ 덮개 층에 붙는 창·말풍선은 모두 기기 레이어로 등록(뒤로 = 그것만 닫기) — 빠진 파일을 잡는다 ④ 화면 스택 표지
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { ScreenStack } from '../src/ui/bha/select';
import { uiSource } from './helpers/uiSource';

const ROOT = join(__dirname, '..');
const read = (p: string): string => readFileSync(join(ROOT, p), 'utf8');
const walk = (dir: string): string[] =>
  readdirSync(join(ROOT, dir)).flatMap((n) => {
    const p = join(dir, n);
    return statSync(join(ROOT, p)).isDirectory() ? walk(p) : p.endsWith('.ts') ? [p] : [];
  });

describe('C.666 폰·브라우저 뒤로 (popstate 덫)', () => {
  const app = uiSource('app');
  const trap = app.slice(app.indexOf('let trapWanted'), app.indexOf('/** 홈(방)으로: 스택을 비우고'));
  it('덫은 사용자 조작(userActivation) 안에서만 쌓는다 — 조작 없는 pushState 금지', () => {
    expect(trap).toContain('userActivation');
    expect(trap).toMatch(/addEventListener\(ev, tryArmBackTrap, true\)/);
    expect(trap).toContain("'pointerup'");
    expect(trap).toContain("'keydown'");
  });
  it('뒤로 처리 뒤에는 새 기록을 쌓지 않고 forward 로 덫에 돌아간다', () => {
    const pop = trap.slice(trap.indexOf("addEventListener('popstate'"));
    expect(pop).toContain('dev.cancel()');
    expect(pop).toContain('history.forward()');
    expect(pop).not.toContain('pushState');
    expect(pop).toMatch(/history\.state\?\.bhaTrap === trapId\) return/);
    expect(trap).toContain('pushState({ bhaTrap: trapId }');
  });
});

describe('C.666 키보드 뒤로', () => {
  it('Backspace = Esc (글자 입력 중엔 지우기)', () => {
    const dev = read('src/ui/bha/device.ts');
    expect(dev).toMatch(/e\.key === 'Escape' \|\| \(e\.key === 'Backspace' && !typing/);
  });
});

describe('C.666 덮개 층 창은 모두 뒤로 등록', () => {
  // 덮개 층(getOverlayHost)에 붙이는 것 중 뒤로로 닫히지 않아도 되는 것: 알림 띠(토스트)·방 상태 연출 박스(누를 것 없음)
  const PASSIVE = new Set(['src/ui/bha/nest.ts', 'src/ui/bha/statusBox.ts', 'src/ui/bha/toastLow.ts', 'src/ui/tutorialGoalsView.ts', 'src/ui/titleDexView.ts', 'src/ui/bha/overlayHost.ts',
    'src/ui/app/tutorialSkip.ts' /* [튜토리얼 건너뛰기] 버튼 하나 — 창이 아니다, 확인 창(confirmDialog)이 스스로 등록 */]);
  const files = walk('src/ui').filter((f) => read(f).includes('getOverlayHost()') && !PASSIVE.has(f.replace(/\\/g, '/')));
  it('대상 파일이 있다', () => expect(files.length).toBeGreaterThan(10));
  it.each(files)('%s — registerLayer 로 기기 레이어 등록', (f) => {
    expect(read(f)).toMatch(/registerLayer\(/);
  });
  it('보상 바둑판 말풍선(rewardGrid) = 레이어 등록 + 기기 버튼 누름은 바깥 누름 아님', () => {
    const g = read('src/ui/bha/rewardGrid.ts');
    expect(g).toContain('registerLayer(t, close)');
    expect(g).toContain('isDeviceButtonPress(t)');
  });
});

describe('C.666 화면 스택 표지 (scripts/back-audit.cjs)', () => {
  it('push·replace·pop 마다 onChange(아래 → 위 id, 잠긴 화면 = id!)', () => {
    const s = new ScreenStack();
    const seen: string[] = [];
    s.onChange = (ids) => seen.push(ids.join('>'));
    s.reset({ id: 'room', home: true, render: () => {} });
    s.push({ id: 'care', render: () => {} });
    s.replace({ id: 'battle', locked: true, render: () => {} });
    s.pop();
    expect(seen).toEqual(['room', 'room>care', 'room>battle!', 'room']);
    expect(s.ids).toEqual(['room']);
  });
  it('검수 스크립트가 기기 ◀ · Esc · 폰 뒤로 셋을 본다', () => {
    const a = read('scripts/back-audit.cjs');
    expect(a).toContain("'--keys=back,esc,pop'");
    expect(a).toContain('data-dev-layer');
    expect(a).toContain('bhaNav');
  });
});
