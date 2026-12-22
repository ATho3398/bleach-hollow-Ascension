// C.682 (사용자 2026-12-07 "캐릭 첨만들고 튜토 이후에 뒤로가기키가 안먹네 지금보니까. 함 껏다 켜야 먹어", GDD 14-4):
// [튜토리얼 건너뛰기]가 떠 있던 안내 카드를 문서에서 지우기만 해 기기에 등록된 레이어가 남았고, 그 뒤 모든 뒤로가 그 죽은 카드로 가서 새로 고침 전까지 무반응이었다.
// ① 기기가 문서에 없는 레이어를 뒤로·다시 세기 전에 치운다(공용 안전망) ② 건너뛰기는 안내를 제대로 닫는다(등록·입력 막기·타이머 해제) ③ 다시 같은 길이 생기지 않게 검사
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { uiSource } from './helpers/uiSource';

const ROOT = join(__dirname, '..');
const read = (p: string): string => readFileSync(join(ROOT, p), 'utf8');
const walk = (dir: string): string[] =>
  readdirSync(join(ROOT, dir)).flatMap((n) => {
    const p = join(dir, n);
    return statSync(join(ROOT, p)).isDirectory() ? walk(p) : p.endsWith('.ts') ? [p] : [];
  });

describe('C.682 기기: 죽은 레이어가 뒤로를 붙잡지 않는다', () => {
  const dev = read('src/ui/bha/device.ts');
  it('pruneLayers = 문서에 없는 레이어를 목록에서 뺀다', () => {
    expect(dev).toMatch(/function pruneLayers\(\): void \{\s*for \(let i = layers\.length - 1; i >= 0; i--\) if \(!layers\[i\]!\.el\.isConnected\) layers\.splice\(i, 1\);/);
  });
  it('뒤로(cancel·keyCancel)와 다시 세기(refresh) 앞에서 치운다', () => {
    for (const fn of ['function cancel(): void {', 'function keyCancel(): void {', 'function refresh(): void {']) {
      const at = dev.indexOf(fn);
      expect(at).toBeGreaterThan(0);
      expect(dev.slice(at, at + 200)).toContain('pruneLayers();');
    }
  });
  it('숨겨진(display:none) 튜토리얼 안내는 뒤로를 붙잡지 않는다', () => {
    expect(dev).toContain("l.el.hasAttribute('data-tut-guard') && l.el.style.display !== 'none'");
  });
});

describe('C.682 튜토리얼 건너뛰기 = 안내를 제대로 닫기', () => {
  it('dismissAllTutorials 가 떠 있는 안내의 teardown(등록·가드·타이머 해제)을 부른다', () => {
    const t = read('src/ui/tutorialOverlay.ts');
    expect(t).toContain('export function dismissAllTutorials(): void');
    expect(t).toMatch(/const teardown = \(\) => \{\s*liveTeardowns\.delete\(teardown\);/);
    expect(t).toContain('liveTeardowns.add(teardown);');
    const td = t.slice(t.indexOf('const teardown = () => {'), t.indexOf('const finish = '));
    for (const k of ['unregister();', 'unguard();', 'layer.remove();']) expect(td).toContain(k);
  });
  it('app 의 건너뛰기는 카드를 지우기 전에 dismissAllTutorials', () => {
    const a = uiSource('app');
    const at = a.indexOf('skipTutorial(save, Date.now());');
    const seg = a.slice(at, at + 600);
    expect(seg.indexOf('dismissAllTutorials();')).toBeGreaterThan(0);
    expect(seg.indexOf('dismissAllTutorials();')).toBeLessThan(seg.indexOf(".bha-tut')) n.remove()"));
  });
  it('src/ui 어디서도 등록된 레이어(.bha-tut)를 dismissAllTutorials 없이 문서에서 지우지 않는다', () => {
    for (const f of walk('src/ui').filter((f) => !f.endsWith('tutorialOverlay.ts'))) {
      const src = read(f);
      if (!/querySelectorAll\('\.bha-tut'\)\) n\.remove\(\)/.test(src)) continue;
      expect(src, f).toContain('dismissAllTutorials();');
    }
  });
});

describe('C.682 검수 스크립트', () => {
  it('새 게임 → 튜토리얼(끝까지/건너뛰기) → 뒤로 4종 × 화면 8곳', () => {
    const s = read('scripts/back-audit-newgame.cjs');
    for (const k of ["'skip'", "'full'", "['back', 'esc', 'bksp', 'pop']", 'markTutorialDoneHere', '[data-tut-skip]']) expect(s).toContain(k);
  });
});
