// C.171 (GDD 100장, 사용자 "적 그림이랑 이미지는 빼고, 나머지 진행"): 안쪽 화면 UI/UX 점검 반영 — 이름 표시 함수 · 개발용 문구는 테스트 모드만 · 용어 통일 · 화면별 정리
import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { plainText, shownName } from '../src/ui/displayName';
import { getFaction } from '../src/data/factions';
import { TUTORIAL_SCENES } from '../src/data/help';
import { FLOAT_SPOTS, HURT_SPOTS } from '../src/ui/bha/battle';
import { actionChipOf, bagGroupOf, cardDetailOf } from '../src/ui/lcdScreens';
import { absorbModeText } from '../src/ui/absorbView';
import { HEAL_ROOM_LOCK, inventoryOf, petEffectText } from '../src/inventory';
import { goldRows } from '../src/shop';
import { newSaveData } from '../src/game';
import { uiSource } from './helpers/uiSource';

const read = (p: string) => readFileSync(p, 'utf8');
const H = getFaction('hollow');
const S = getFaction('shinigami');

describe('이름 표시 함수 하나 (#5·10·28·82)', () => {
  it('밑줄 → 공백, 데이터 이름은 그대로', () => {
    expect(shownName('아란칼_노멀_조')).toBe('아란칼 노멀 조');
    expect(shownName('수석 대원_노멀_참')).toBe('수석 대원 노멀 참');
    expect(shownName('길리안')).toBe('길리안');
  });
  it("'(가칭)'·'[임시]' 는 늘 뗀다 (C.769 — 테스트 모드 포함, devText 스위치 삭제)", () => {
    expect(shownName('그랜드피셔(가칭)')).toBe('그랜드피셔');
    expect(plainText('[임시] 노멀 속성')).toBe('노멀 속성');
    expect(read('src/ui/displayName.ts')).not.toMatch(/export (const|function) (devText|setDevText)/);
  });
  it('방 이름표·사진·도감·전투·탑·카드가 모두 같은 함수를 거친다', () => {
    for (const f of ['src/ui/photoView.ts', 'src/ui/dexView.ts', 'src/ui/towerView.ts', 'src/ui/bha/itemUi.ts', 'src/ui/rankView.ts', 'src/ui/practiceView.ts']) expect(read(f), f).toContain('shownName(');
    expect(uiSource('battleView')).toContain('shownName(');
  });
});

describe('개발용 문구는 테스트 모드에서만 (시급 10)', () => {
  it("'○ 임시' 칩·임시 태그는 없다 (C.765 — 테스트 모드 포함), 개발 문구 스위치(devText)도 없다 (C.769)", () => {
    expect(read('src/ui/bha/dom.ts')).not.toContain('provisionalTag');
    expect(read('src/ui/bha/v2/components.ts')).not.toContain('v2TempChip');
    expect(read('src/ui/testMode.ts')).not.toContain('setDevText');
    // 직접 만든 임시 태그 없이 공용 함수만
    expect(read('src/ui/bha/nest.ts')).not.toContain("'bha-tag bha-tag--provisional'");
    expect(read('src/ui/bha/dock.ts')).not.toContain("'bha-tag bha-tag--provisional'");
  });
  it("칭호 도감에 '조건 공개 예정' 없음 — 히든만 '???' (11-3), 설정 > 정보에 '임시 수치 있음' 줄 없음(C.765)", () => {
    const t = read('src/ui/titleDexView.ts');
    expect(t).not.toContain('공개 예정');
    expect(t).toContain("TITLE_CONDITION_SECRET = '???'");
    expect(t).not.toContain('TITLE_NOTE'); // C.247 (GDD 168장 4): 개발 메모 줄 삭제
    expect(read('src/ui/settingsView.ts')).not.toContain('임시 수치');
    expect(t).not.toContain('조건은 임시다');
  });
  it("상인 품목 효과 글에 '(가칭)' 이 없다", () => {
    expect(read('src/shop.ts')).not.toMatch(/탭 \(가칭\)/);
  });
});

describe("용어 '포식'·'배부름' (#46·58·81)", () => {
  it('보관함·상점 음식 = 배부름 +n, 펫 효과·도움말도 배부름', () => {
    const save = newSaveData('hollow', 1);
    save.shared.food.snack = 2;
    const food = inventoryOf(save, H).find((e) => e.id === 'food-snack')!;
    expect(food.detail).toMatch(/^배부름 \+\d+/);
    expect(goldRows(save, H).find((r) => r.id.includes('snack'))?.effect ?? '배부름').toMatch(/^배부름 \+\d+/);
    // 펫 효과 '배부름' 줄(pet-belly)은 C.569 에 펫과 같이 삭제
    expect(read('src/data/help/screens.json')).not.toContain('허기·컨디션');
  });
  it('포식 갈래 문구는 한 곳(absorbModeText)에서 화면·첫 포식 안내가 같이 읽는다 (#47)', () => {
    const m = absorbModeText(H);
    // C.236 (GDD 158장 6): 갈래 이름 = 종족 설정 absorbModeNames
    expect(m.both.label).toBe(H.absorbModeNames.both);
    expect(m.trait.sub).toBe('속성 블록만 얻습니다. 능력치는 오르지 않습니다.'); // GDD 163장 2: 설명 칸 첫 줄
    expect(absorbModeText(S).none.label).toBe(S.absorbModeNames.none);
    expect(read('src/ui/absorbView.ts')).toContain('absorbModeText(faction)[m].sub'); // GDD 163장: 설명 칸 첫 줄도 같은 곳
    expect(read('src/ui/guideView.ts')).toContain('absorbModePicker(faction, exp'); // 첫 포식 연습 화면도 같은 갈래 버튼·설명 칸
    expect(read('src/ui/guideView.ts')).not.toContain('그 속성 쪽으로 자란다');
  });
});

describe('전투 (#36~40·42)', () => {
  it('피해 숫자는 맞은 쪽 머리 위: 적 = 왼쪽, 나 = 오른쪽 (#38, C.216 GDD 138장 좌우 반전)', () => {
    for (const s of FLOAT_SPOTS) expect(s.left).toBeLessThanOrEqual(30);
    for (const s of HURT_SPOTS) expect(s.left).toBeGreaterThanOrEqual(60);
  });
  it('범례 줄에 해방 설명이 없고 해방 버튼 툴팁으로 (#37), 빈 예고 띠는 안 보임 (#36), 승리 버튼은 행동 (#42)', () => {
    const b = uiSource('battleView');
    expect(b).toContain('legendRow.append(libChip);'); // C.183: 상태 칩은 범례 줄에서 빼 필드 아래 가운데로
    expect(b).toContain('libBtn.title = hintFull;');
    expect(b).toContain('하러 가기');
    expect(read('src/ui/bha/battle-scene.css')).toContain('.bha-hgauge.is-idle { visibility: hidden;');
    // C.197 (GDD 122장 2): 전투 중 ▲▼ 숨김은 대체됨 — 늘 보인다
    expect(read('src/ui/bha/device.ts')).not.toContain('up.style.visibility');
  });
  it('튜토리얼 4단계, 본문 2줄 이내, 체인 설명은 블록 3개가 모인 뒤 (#40)', () => {
    expect(TUTORIAL_SCENES.map((s) => s.id)).toEqual(['tray', 'try', 'chain', 'liberation']);
    expect(TUTORIAL_SCENES[1]!.minBlocks).toBe(3);
    expect(read('src/ui/tutorialOverlay.ts')).toContain("blocks < (scene.minBlocks ?? 0)");
    expect(uiSource('battleView')).toContain('tutorial?.trayCount(count);');
  });
});

describe('포식 (#44~53)', () => {
  const a = read('src/ui/absorbView.ts');
  it('설명 표 삭제, 갈래 버튼은 왼쪽, 오른쪽은 슬롯 목록 (#44·45)', () => {
    expect(a).not.toContain('info([');
    // GDD 163장 → 183장 S11(리디자인 v2): 왼쪽 판 = 상대, 오른쪽 = 갈래 버튼 + 설명 칸, 아래 줄 = [○○하기] (DOM 순서 갈래 → 버튼 그대로)
    expect(a).toContain('const [modes, desc, go] = [picker.actions, picker.desc, picker.go];');
    expect(a).toContain("const side: HTMLElement[] = [modes, desc];");
  });
  it('후보 0개 머리 · 기본 선택 = 첫 후보 · 다시 뽑기 숫자 하나 · 교체 단계 새 특성 카드 · 필요한 단계만 (#49~53)', () => {
    expect(a).toContain("'새 블록 없음 — 강화만'"); // 193장 14 (C.312): 흡수로 얻는 전투 블록 = '블록'
    expect(a).toContain('(first as HTMLElement | null)?.focus');
    expect(a).not.toContain('다시 뽑기 · ${n}장'); // C.648: 다시 뽑기권 삭제
    // C.312 (GDD 193장 13): 옛 3단계 교체 화면(candCard article·STEP_LABELS 3개)은 2단계 한 화면으로 합쳐졌다 — [포기]는 그대로 아래 줄 오른쪽 고정 자리
    expect(a).toContain("lab.append('포기', el('span', 'bha-btn__sub', `블록 없이 ${act}`));");
    expect(a).toContain("const STEP_LABELS = ['갈래', '블록'] as const;");
  });
});

describe('보관함·상점 (#54~65)', () => {
  it('스킨 하위 탭 줄이 카드 격자에 눌리지 않는다 (시급 1)', () => {
    expect(read('src/ui/bha/shop.css')).toContain('.bha-itemtabs { flex: none;');
  });
  it("캐릭터 스킨 카드엔 '스킨' 반복 줄 없음, 카드 아래 동작 칩 (#59·61)", () => {
    expect(cardDetailOf({ category: 'skin', detail: '보유', cosmeticCategory: 'skin' })).toBe('');
    expect(cardDetailOf({ category: 'skin', detail: '보유', cosmeticCategory: 'aura' })).not.toBe('');
    expect(actionChipOf({ action: 'use' })).toBeUndefined(); // C.648: 쓸 수 있으면 '사용' 칩 없음
    expect(actionChipOf({ action: 'equip' })).toBe('착용');
    expect(actionChipOf({ action: 'take' })).toBe('데리고 가기');
    expect(actionChipOf({ action: 'use', lock: HEAL_ROOM_LOCK })).toBe('모험 중'); // GDD 176장 16
  });
  it("물건 분류에 '타일' 없음 · 타일 탭은 목록·합성만 (#56·57), 슬롯 머리 숫자 = 남는 수 (#55)", () => {
    const l = uiSource('lcdScreens');
    expect(bagGroupOf({ id: 'tile-x', category: 'tile' })).toBeNull(); // C.239: 소모품 탭에 타일 없음
    expect(l).toContain('dataset.ownedTiles');
    expect(read('src/ui/blockWear.ts')).toContain('count: owned.filter((id) => inBlockTab(id, t.id)).length'); // 머리 숫자 대신 분류 탭마다 가진 수
  });
  it("상점: 가득이면 '가득' · 가진 꾸밈은 상점에서 바로 착용 · 탭 숫자 '판매 n'/'보유 n' (#63~65)", () => {
    const s = read('src/ui/shopView.ts');
    expect(s).toContain("full ? '가득'");
    expect(s).toContain('owned ? toggleWear(row) : openDetail(row)');
    expect(s).toContain('`판매 ${');
    expect(uiSource('lcdScreens')).toContain('`보유 ${');
  });
});

describe('훈련장·책장·상태 (#67~75·83·84)', () => {
  it('수련 카드 보상·비용은 칩, 테두리는 선택 전용 (#67·68), 테스트 적은 테스트 모드만 (#70)', () => {
    // 옛 값(C.239, GDD 159장 44): 수련 카드에 대표 효과 칩 하나 "chips.append(chip(rewards.find((x) => x.includes('노력치')) ?? rewards[0]!, 'guard'));"
    // C.561(GDD 8-9 v6.242): 종목 카드 대신 왼쪽 목록 + 오른쪽 보상·비용 줄 (증감은 한 줄 글)
    expect(read('src/ui/trainingView.ts')).toContain("el('b', 'bha-tsess__up', `(+${b - a})`)"); // C.1011: 능력치 줄 '지금 → 끝난 뒤 (+n)'
    expect(read('src/ui/bha/training.css')).not.toContain(':hover, .bha-train__card.bha-sel');
    // C.471: 훈련 인형 적 목록 = 기본 훈련 인형 + 도감 본 적, 테스트 적은 테스트 모드(isTestMode — C.769 devText 삭제)만
    expect(read('src/engine/practiceArena.ts')).toContain('e.testOnly ? includeTest');
    expect(uiSource('app')).toContain('practiceArenaSource(faction, s0.enemyDex, maxStar, isTestMode())');
  });
  it('제목 토글 아래 설명줄 4px (#69·74), 진화체 도감은 한 목록 + 단계 머리줄 (#73)', () => {
    expect(read('src/ui/bha/screens-lcd.css')).toContain('.bha-lcdpage__title:has(.bha-viewtitle) + .bha-lcdpage__sub { margin-top: var(--bha-sp-2); }');
    const d = read('src/ui/dexView.ts');
    expect(d).not.toContain('seg(');
    expect(d).toContain('caption');
    expect(read('src/ui/titleDexView.ts')).toContain("logo: logoMark(faction, 'bha-logo--md')");
  });
  it('상태: 장비 칸이 왼쪽 상태 아래, 능력치 2열 (#83·84)', () => {
    expect(uiSource('lcdScreens')).toContain('[weakSlot, status, gear]'); // C.440 (GDD 5절 v6.044): 상태 화면 스킨 목록 삭제 — 캐릭터 스킨은 가방에서만 // C.406 (GDD 241-C 9): '가진 것' 칸 삭제 · // C.176: 광기·자아 설명 패널 → ⓘ 창
    expect(read('src/ui/bha/screens-lcd.css')).toContain('.bha-care-page .bha-stats { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr));');
  });
});
