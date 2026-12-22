// C.141 (GDD 84장 9 · 85장 11 · 86장): 광기·자아 설명 · 타일 카드·끌어놓기·프리셋 패널 · 상점·보관함 카드 UI
import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { getFaction } from '../src/data/factions';
import { BALANCE } from '../src/config/balance';
import { riskText, riskZones, zoneLines } from '../src/data/help/riskText';
import { GLOSSARY, helpVars, renderHelpText } from '../src/data/help';
import { cellAction, handCounts } from '../src/ui/bha/road';
import { presetPreview } from '../src/ui/bha/tilePresets';
import { nextFocusIndex } from '../src/ui/bha/modalFocus';
import { uiFiles, uiSource } from './helpers/uiSource';

const read = (p: string) => readFileSync(p, 'utf8');
const RX = BALANCE.provisional.risk;

describe('C.141', () => {
  it('84장 9: 광기·자아 설명은 balance 값에서 읽은 숫자로 손해를 적는다 (두 종족)', () => {
    for (const id of ['hollow', 'shinigami']) {
      const f = getFaction(id);
      const t = riskText(f);
      const all = [t.riskTip, ...t.riskDoes, ...zoneLines(riskZones(f)), ...t.riskUp, ...t.riskDown].join('\n');
      for (const n of [RX.frenzyDamageDealt * 100 - 100, RX.frenzyDamageTaken * 100 - 100, RX.frenzyConditionLoss, RX.riskAfterBreakthrough, RX.perVoidBlock, RX.releaseRelief, BALANCE.provisional.tiles.spring.riskRelief]) expect(all).toContain(String(n)); // C.355: 휴식 칸 내림 삭제 → 샘 값
      expect(all).toContain(`+${Math.round(RX.breakthroughSpawnBonus * 100)}%`);
      // C.513 (사용자 2026-11-20 "폭주블록은 광기에 나오는거고"): 옛 기대 '직접 손해가 없고' → 게이지가 찰수록 폭주 블록이 자주 나온다(가득 +15%p)
      expect(t.riskDoes[0]).toContain(`+${Math.round(BALANCE.provisional.expedition.riskGaugeVoidBonusMax * 100)}%p`);
        expect(all).toContain(f.riskGaugeName);
    }
  });
  it('84장 9: 도움말 용어(광기·자아)가 손해 문구로 렌더되고 자리표시자가 남지 않는다', () => {
    for (const id of ['hollow', 'shinigami']) {
      const f = getFaction(id);
      const vars = helpVars(f);
      for (const tid of ['risk-gauge']) { // 'stability' 용어는 C.391 (GDD 239장) 삭제
        const term = GLOSSARY.find((g) => g.id === tid)!;
        const body = renderHelpText(term.body, vars);
        expect(body).toContain('손해');
        expect(body).not.toMatch(/\{[A-Za-z.]+\}/);
        expect(body).toContain(String(RX.frenzyConditionLoss));
      }
    }
  });
  it('84장 9: 광기·자아 설명은 상태 막대 이름 옆 ⓘ 창 (C.176 GDD 104장 2 — 옛 설명 패널 대체)', () => {
    expect(uiSource('lcdScreens')).not.toContain('explain.dataset.riskExplain');
    expect(read('src/ui/bha/nest.ts')).not.toContain("withTip(meter({ kind: 'stab'"); // 영압 안정도 막대 삭제 (C.391)
    expect(read('src/ui/bha/nest.ts')).toMatch(/withTip\(meter\(\{\s*kind: 'risk'/);
    expect(read('src/ui/bha/statusInfo.ts')).toContain('riskText(f)');
  });
  it('85장 11: 손 타일은 카드, 끌어놓기는 눌러 고르기와 같은 규칙(onCell)으로 처리한다', () => {
    const src = read('src/ui/bha/road.ts');
    expect(src).toContain('bha-tilecard');
    // 끌기는 누르는 동안만 window 리스너를 건다 (C.509 — 글자 검사 대신 동작: tests/c509.test.ts gestureListeners)
    expect(src).toContain('onCell(i)'); // 놓기 = 선택 흉내 + 칸 누름
    expect(src).not.toContain('bha-tilechip bha-tilechip--');
    // 놓은 칸을 손 영역에 끌어 놓으면 되돌리기 = 같은 칸을 다시 누른 것
    expect(cellAction({ slot: 'x', editable: true, selection: { kind: 'cell', cell: 3 }, index: 3 })).toBe('return-hand');
    expect(cellAction({ slot: null, editable: false, selection: { kind: 'cell', cell: 3 }, index: 5 })).toBe('move');
    expect(cellAction({ slot: null, editable: false, selection: { kind: 'hand', tileId: 'a' }, index: 5 })).toBe('place');
    expect(handCounts(['a', 'b', 'a'])).toEqual([{ id: 'a', count: 2 }, { id: 'b', count: 1 }]);
    const css = read('src/ui/bha/expedition.css');
    expect(css).toContain('.bha-road__cell.is-drop');
    // C.170 (GDD 100장 #24): 배치판을 display: contents 로 풀어 화면 격자(왼쪽 길 · 오른쪽 손패)에 바로 놓는다
    expect(css).toContain('.bha-lcd .bha-plan .bha-road__wrap { display: contents; }');
  });
  it('85장 11: 프리셋 패널 — 칸 미리보기와 저장·불러오기·덮어쓰기·이름·삭제 버튼, 두 화면이 같이 쓴다', () => {
    const pv = presetPreview([null, 'prey-nest-a', null, 'rest-a', null]);
    expect(pv.map((c) => c.css)).toEqual(['prey', null, 'rest', null]);
    const src = read('src/ui/bha/tilePresets.ts');
    for (const k of ['presetSave', 'presetLoad', 'presetOverwrite', 'presetRename', 'presetDelete']) expect(src).toContain(k);
    expect(read('src/ui/planView.ts')).not.toContain('presetPanel('); // C.794: 모험 준비의 옛 길 배치판·프리셋 판 삭제 (미로 모험, GDD 6-5 v6.518) — 패널 부품만 남음
    // C.171(GDD 100장 #57): 배치·프리셋은 원정 출발 화면에서만, 보관함 타일 탭은 가진 타일 목록·합성만
    expect(uiSource('lcdScreens')).not.toContain('presetPanel(');
    expect(uiSource('lcdScreens')).not.toContain('roadPlanner(');
  });
  it('85장 11: 도움말·화면 문구에 남은 "덱" 칸 안내가 없다 (타일 덱 → 가진 타일)', () => {
    for (const f of ['src/data/help/guides.json', 'src/data/help/screens.json', 'src/data/help/tutorial.json', 'src/data/help/glossary.json', 'src/data/tutorial/lines.json']) expect(read(f)).not.toContain('덱'); // C.918 대사 = lines.json
    for (const [f, w] of [['src/ui/hogyokuView.ts', '타일 덱'], ['src/ui/rebirthView.ts', '타일 덱'], ...uiFiles('expeditionView').flatMap((f) => [[f, "'덱 밖'"], [f, '덱 보관']])]) expect(read(f!)).not.toContain(w!);
  });
  it('86장: 상점은 카테고리 탭 + 카드 격자(2줄이 보이는 높이) + 구매 상세 창(수량·가격 버튼)', () => {
    const src = read('src/ui/shopView.ts');
    for (const k of ['categoryTabs(', 'itemGrid(', 'itemDialog(', "heading: '상품 구매'", 'maxQty']) expect(src).toContain(k);
    expect(src).toContain("tag: cos?.category === 'skin' ? '미리보기'");
    const css = read('src/ui/bha/shop.css');
    expect(css).toMatch(/\.bha-itemgrid \{[^}]*grid-auto-rows: minmax\(118px, auto\)/); // C.300: 2줄 이름이면 칸이 늘어난다(최소 118)
    expect(css).toContain('.bha-itemmodal');
  });
  it('86장: 보관함 물건 탭 = 카테고리 탭(음식·소모품·장비·스킨·타일·기타) + 카드 + 상세 창([사용]/[장착]/[해제])', () => {
    const src = uiSource('lcdScreens');
    expect(src).toContain('categoryTabs(BAG_GROUPS.map('); // C.239 (GDD 159장 24): 소모품 탭 = 음식·약·전투 소모품
    // 장비 탭은 C.150 에 '준비 중' → 장비 카드·상세 창(장착·강화·판매, GDD 91장)
    for (const k of ["label: () => '사용'", "(on ? '장착' : '해제')", 'openGear(faction, save, e.id, changed)']) expect(src).toContain(k);
  });
  it('86장: 상점·보관함 상세 창은 공용 모달 초점 규칙을 쓴다', () => {
    const src = read('src/ui/bha/itemUi.ts');
    expect(src).toContain('trapModalFocus(layer)');
    expect(src).toContain('registerLayer(layer, close)');
    expect(nextFocusIndex(-1, 3, false)).toBe(0);
  });
});
