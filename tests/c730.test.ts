// C.730 (GDD 9-1 v6.460, L3 — 사용자 2026-12-08 결정 'B 메인 + A 상세 팝업'): 무기 강화 화면 배치
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { uiSource } from './helpers/uiSource';

const read = (p: string) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');
const view = read('src/ui/weaponView.ts') + read('src/ui/bha/enhancePopup.ts'); // C.824: 팝업 틀·비용 칩 = 공용 강화 팝업으로 옮김
const css = read('src/ui/bha/screens-lcd.css');

describe('무기 탭 L3 배치', () => {
  it('메인 = 부위 카드 4장 + 지시선(꺾임 1번) + 가로 칼 + 무기 능력 칸, 칼 부위 영역도 누름', () => {
    expect(view).toContain("h('button', `bha-wpcard");
    expect(view).toContain("elbowLine('bha-wpfield__lead'");
    expect(view).toContain('weaponSilhouette({ onPart })'); // C.761: 종족 칼 그림(weaponArt)이 없을 때 실루엣
    expect(view).toContain('weaponAbilityBox(faction, save)');
    expect(view).toMatch(/r\.addEventListener\('click', \(\) => pick\(p\)\)/);
  });
  it('부위 상세 = 가운데 팝업(확대 그림 + 상세), 닫기 = X · 덮개 · 뒤로(기기 레이어)', () => {
    expect(view).toContain('weaponSilhouette({ zoom: p })');
    expect(view).toContain("registerLayer(wrap, () => close())");
    expect(view).toContain('scrim.onclick = close');
    expect(view).toContain("icon: 'i-close'");
  });
  it('강화해도 팝업은 열린 채 숫자만 다시 그린다 (탭 전체 다시 그리기 없음)', () => {
    expect(view).not.toContain('rerender');
    expect(view).toMatch(/info\.replaceWith\(next\)/);
  });
  it('각인 칸 3개는 각인 창(그림 없는 한 열, C.796)에만, 부족 칩은 기존 경고 칩', () => {
    expect(view).toContain('box.append(head, engraveSlots(faction, save, changed));');
    expect(view).toContain("win.classList.add('bha-wpwin--plain')");
    expect(view).toContain("' bha-chip--warn'");
  });
  it('종족 분기 없음 · 이름은 종족 설정', () => {
    expect(view).not.toMatch(/'hollow'|'shinigami'/);
    expect(view).toContain('faction.weaponName');
    expect(view).toContain('faction.refineStoneName');
  });
  it('강조 클래스가 게임 포커스(.is-focus)와 겹치지 않고, 확대 SVG 는 max-width: none', () => {
    expect(view).not.toContain('is-focus');
    expect(css).toMatch(/\.bha-wpzoom__art \{[^}]*max-width: none/);
    expect(css).toMatch(/\.bha-wpsword__art \{[^}]*max-width: none/);
  });
  it('가방 무기 탭 = 한 열', () => {
    expect(uiSource('lcdScreens')).toContain("chestUi.tab === 'pet' || chestUi.tab === 'weapon'");
  });
});
