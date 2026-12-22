// C.498 (GDD 12-1·8-9 v6.129, 사용자 2026-11-19): ① 방 ··· 더보기 = [캐릭터 변경] 한 칸 → 캐릭터 카드 창(호로·사신·연 초월자, 데이터 순서)
// ③ (C.501) 방 먹이 줄 (4-4 v6.130) = 맨 왼쪽 [종류](특식 → 일반 → 보급) + 그 종류 먹이 가로 한 줄, 닫을 때 종류 기억
// ② 수련장 훈련 인형을 누르면 [전투 들어가기] 중간 화면 없이 곧장 전투 + 적 설정 창 (나가기 = 수련장 — 화면은 밑에 깔림)
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { FACTIONS } from '../src/data/factions';
import { TRANSCENDENTS } from '../src/data/transcendents';
import { testGrantTranscendent } from '../src/engine/testMode';
import { newSaveData, newTrack, switchTrack, trackIdOf } from '../src/game';
import { CHARACTER_LOCK_TEXT, CHARACTER_PICK_LABEL, characterCards } from '../src/ui/characterPicker';
import { BALANCE } from '../src/config/balance';
import { FOOD_IDS } from '../src/engine/faction';
import { foodTypeOf } from '../src/engine/foodPref';
import { FOOD_KIND_KEY, FOOD_KIND_START, FOOD_KINDS, foodKindOf, foodKindOfFood, loadFoodKind, nextFoodKind, saveFoodKind } from '../src/ui/bha/foodRows';
import { uiSource } from './helpers/uiSource';

const read = (p: string) => readFileSync(p, 'utf8');
const [F0, F1] = [FACTIONS[0]!, FACTIONS[1]!];

function twoChars() {
  const now = 1_000;
  const s = newSaveData(F0.id, now);
  s.otherTracks.push({ ...newTrack(F1.id, now, 1), parkedAt: now });
  return s;
}

describe('C.498 캐릭터 카드 목록 (characterCards)', () => {
  it('한 종족만 열렸으면 = 지금 캐릭터 카드 + 다음 종족 잠긴 카드(여는 조건 한 줄), 초월자 카드 없음', () => {
    const cards = characterCards(newSaveData(F0.id, 1_000));
    expect(cards.map((c) => [c.key, c.current, c.locked])).toEqual([[F0.id, true, false], [F1.id, false, true]]);
    expect(cards[1]!.sub).toBe(CHARACTER_LOCK_TEXT);
    expect(cards[1]!.name).toBe(F1.name);
    expect(cards[0]!.sub).toBe(`1단계 ${F0.tierNames[0]}`); // 단계 이름 = 종족 설정 tierNames
  });

  it('지금 캐릭터가 둘째 종족이어도 순서 = 종족 데이터 순서 → 초월자 데이터 순서, 안 연 초월자는 없다', () => {
    const s = twoChars();
    const picked = [TRANSCENDENTS[2]!, TRANSCENDENTS[0]!];
    for (const d of picked) expect(testGrantTranscendent(s, d.id, 2_000)).toBe('added');
    expect(switchTrack(s, F1.id, 3_000)).toBe(true);
    const cards = characterCards(s);
    expect(cards.map((c) => c.key)).toEqual([F0.id, F1.id, `tr:${TRANSCENDENTS[0]!.id}`, `tr:${TRANSCENDENTS[2]!.id}`]);
    expect(cards.filter((c) => c.current).map((c) => c.key)).toEqual([F1.id]);
    expect(cards.some((c) => c.locked)).toBe(false);
    // 초월자 = 진화 없는 트랙 → 단계 줄 대신 트랙 종류 이름, 이름 = 초월자 이름
    const tr = cards[2]!;
    expect(tr.name).toBe(TRANSCENDENTS[0]!.name);
    expect(tr.sub).not.toMatch(/단계/);
  });

  it('카드 키 = 기존 전환 흐름의 트랙 키 — 그 키로 switchTrack 하면 그 캐릭터가 지금 캐릭터', () => {
    const s = twoChars();
    testGrantTranscendent(s, TRANSCENDENTS[0]!.id, 2_000);
    switchTrack(s, F0.id, 2_500);
    for (const c of characterCards(s).filter((x) => !x.current && !x.locked)) {
      expect(switchTrack(s, c.key, 3_000)).toBe(true);
      expect(trackIdOf(s)).toBe(c.key);
    }
  });

  it('잠긴 카드는 가상 3번째 종족이라도 데이터만 본다 (종족 id 분기 없음)', () => {
    const extra = [...FACTIONS, { id: 'third', name: '셋째' }];
    const cards = characterCards(twoChars(), extra, []);
    // 캐릭터 칸(twoTrack.maxTracks)이 다 찼으면 더 열 수 없으니 잠긴 카드도 없다
    expect(cards.map((c) => c.key)).toEqual([F0.id, F1.id]);
  });
});

describe('C.498 화면 연결', () => {
  const room = read('src/ui/roomView.ts');
  const app = uiSource('app');
  const picker = read('src/ui/characterPicker.ts');

  it('더보기 = [캐릭터 변경] 한 칸 (옛 캐릭터마다 줄·플레이어 문구 "트랙" 없음)', () => {
    expect(CHARACTER_PICK_LABEL).toBe('캐릭터 변경');
    expect(room).toContain("{ label: CHARACTER_PICK_LABEL, icon: 'i-swap', onClick: hd.onCharacters }");
    expect(room).not.toMatch(/트랙`, icon: 'i-swap'/);
    expect(room).not.toContain('save.otherTracks : []');
    // 창 안 플레이어 문구(따옴표 안 글)에 '트랙'이 없다
    const strings = [...picker.replace(/\/\/.*$/gm, '').replace(/\/\*[\s\S]*?\*\//g, '').matchAll(/'([^']*)'/g)].map((m) => m[1]!);
    expect(strings.filter((t) => t.includes('트랙'))).toEqual([]);
  });

  it('카드 창 = ✕ 닫기 + [닫기] + 뒤로(registerLayer) + 초점 가두기, 종족 id 분기 없음', () => {
    expect(picker).toContain("icon: 'i-close'");
    expect(picker).toContain('registerLayer(layer, close)');
    expect(picker).toContain('trapModalFocus(layer)');
    expect(picker).toContain('enableDragScrollX(strip)');
    expect(picker).not.toMatch(/=== '(hollow|shinigami)'/);
  });

  it('카드를 누르면 기존 전환 흐름(switchTrack → 저장 → 방 다시)', () => {
    expect(app).toContain('onCharacters: () => characterPickerDialog(s, switchTo)');
    expect(app).toMatch(/const switchTo = \(fid: string\): void => \{\s*if \(!canSwitchFaction\(s\) \|\| !switchTrack\(s, fid\)\) return;\s*persist\(\);\s*nestScreen\(\);/);
  });

  it('훈련 인형(방 수련장 물건)을 누르면 수련장 화면을 밑에 깔고 곧장 적 설정 창 전투', () => {
    // 옛 값(C.498, GDD 8-9 v6.129 '누르면 바로 설정 창'): "askDying(s, () => { open('practice', () => practiceScreen(faction)); practiceArena(faction); })" +
    // "practiceEntryView(root, faction, ... title: trainingHead(faction, 'practice') })" — 지키던 결정 = 방 물건 → [전투 들어가기] 중간 화면 없이 곧장 설정 창.
    // C.542(GDD 8-9 v6.205, 사용자 2026-11-26): 방 물건 → 특수던전식 목록(훈련 인형 골라짐) → [시작] = 같은 설정 창 전투. 중간 [전투 들어가기] 화면은 여전히 없음
    // C.561(GDD 8-9 v6.242): 방 물건 → 카드 3장 → 훈련 인형 카드 = 같은 설정 창 전투. 옛 값(C.542) "askDying(s, () => { resetTrainingHallPick(); open('practice', () => practiceScreen(faction)); })"
    expect(app).toContain("askDying(s, () => open('practice', () => practiceScreen(faction)))");
    expect(app).toContain('onPractice: () => practiceArena(faction),');
    expect(app).not.toContain('practiceEntryView(');
  });
});

describe('C.501 방 먹이 줄 종류 (GDD 4-4 v6.130)', () => {
  it('종류 = 특식 → 일반 → 보급 (데이터 순서), 이름 두 종족 공통, 처음 = 일반', () => {
    expect(FOOD_KINDS.map((k) => k.name)).toEqual(['특식', '일반', '보급']);
    expect(foodKindOf(FOOD_KIND_START).name).toBe('일반');
  });
  it('모든 먹이는 정확히 한 종류에 — 보급 = 싸구려, 특식 = 특식(첫 끼니 빼고), 일반 = 일반 + 첫 끼니', () => {
    const all = FOOD_KINDS.flatMap((k) => k.foods);
    expect([...all].sort()).toEqual([...FOOD_IDS].sort());
    expect(new Set(all).size).toBe(all.length);
    const tut = BALANCE.provisional.tutorialRecover.food;
    for (const id of FOOD_IDS) {
      const want = id === tut ? 'normal' : foodTypeOf(id);
      expect(foodKindOfFood(id)!.id, id).toBe(want);
    }
  });
  it('[종류]를 누르면 다음 종류, 끝이면 처음으로 돈다', () => {
    expect(nextFoodKind('special').id).toBe('normal');
    expect(nextFoodKind('normal').id).toBe('cheap');
    expect(nextFoodKind('cheap').id).toBe('special');
  });
  it('기억 = 기기 저장 키, 없거나 모르는 값·막힌 저장소면 처음 종류', () => {
    const m = new Map<string, string>();
    const store = { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v) };
    expect(loadFoodKind(store)).toBe(FOOD_KIND_START);
    saveFoodKind('cheap', store);
    expect(m.get(FOOD_KIND_KEY)).toBe('cheap');
    expect(loadFoodKind(store)).toBe('cheap');
    m.set(FOOD_KIND_KEY, 'nope');
    expect(loadFoodKind(store)).toBe(FOOD_KIND_START);
    const broken = { getItem: () => { throw new Error('blocked'); }, setItem: () => { throw new Error('blocked'); } };
    expect(loadFoodKind(broken)).toBe(FOOD_KIND_START);
    expect(() => saveFoodKind('special', broken)).not.toThrow();
  });
  it('독: [종류] 버튼이 펼친 줄 첫 칸(기기 초점 순서 맨 앞), 먹이 칸은 가로 넘김 줄, 닫을 때 기억, 안내 먹이가 있으면 그 종류로', () => {
    const dock = read('src/ui/bha/dock.ts');
    expect(dock).toContain('trayBtns.push(kindBtn);');
    expect(dock).toContain('enableDragScrollX(row);');
    expect(dock).toContain("if (was === 'food' && next !== 'food') saveFoodKind(foodKind);");
    expect(dock).toContain("if (next === 'food' && was !== 'food' && o.guideFoodActive?.() && o.foodCount(guideFood) > 0) foodKind = foodKindOfFood(guideFood)?.id ?? foodKind;"); // C.508: 안내가 첫 끼니를 짚는 동안만
    // 튜토리얼 안내가 짚는 칸 = 먹이 줄 안의 그 먹이 칸 (선택자 그대로)
    expect(read('src/data/help/tutorial.json')).toContain('@.bha-homedock__tray--food .bha-homedock__food[data-food=\\"{foodId}\\"]');
    expect(dock).not.toMatch(/=== '(hollow|shinigami)'/);
  });
});

describe('C.502 캐릭터 카드 초월자 그림', () => {
  it('초월자 카드는 그 초월자 진짜 그림만(transcendentArt) — 진화체 그림을 빌리지 않는다', () => {
    const picker = read('src/ui/characterPicker.ts');
    expect(picker).toContain('if (!t.transcendentId) return trackArt(t);');
    expect(picker).toContain('return transcendentArt(true, tryGetTranscendent(t.transcendentId));');
    // transcendentArt = 데이터 art 키 그림·조각 모델일 때만 그림, 아니면 아이콘 자리 표시
    const hv = read('src/ui/hogyokuView.ts');
    expect(hv).toMatch(/if \(art\?\.src && \(art\.src\.includes\(MOSAIC_MARK\) \|\| \(def\?\.art && art\.src\.includes/);
    expect(TRANSCENDENTS.some((d) => !d.art && !d.model)).toBe(true); // 그림 없는 초월자가 아직 있다 (유하바하 등) — 그 카드는 자리 표시
  });
});

describe('C.504 이치고 카드 = 입은 초월자 모델의 진짜 그림', () => {
  it('입은 인간형 스킨·초월자 외형 그림 키가 실제로 풀리면(종이인형 = 그 인형) 방과 같은 그림, 자리 표시로 떨어지면 transcendentArt', () => {
    const picker = read('src/ui/characterPicker.ts');
    expect(picker).toContain('if (wornLookIsReal(t)) return trackArt(t);');
    expect(picker).toContain('transcendentSkinOfLook(t.skin)?.skin.art ?? transcendentOfLook(t.skin)?.art');
    expect(picker).toContain('if (rig) return art.rig?.look === rig && !!art.src;');
  });
});
