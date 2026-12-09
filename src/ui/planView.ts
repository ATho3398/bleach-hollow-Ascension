// 카드 배치 단계 (GDD 17-1): 원정을 시작하기 직전, 덱의 지형 타일을 12칸 길에 놓는다. 길 순서가 보이는 두 곳 중 하나(다른 하나는 바퀴 끝 팝업).
// 엔진 상태는 이 화면이 닫힐 때까지 저장하지 않는다 — 취소하면 이어하던 원정은 그대로 남는다.
import { recPowerLine } from './bha/combatPower';
import { endlessRA } from '../engine/endless';
import { beginPlanning, chooseDifficulty, chooseGround, finishPlanning, pickBranchTiles, setBranchAuto, type ExpeditionState } from '../engine/expedition';
import { foeFacesGrid } from './enemyFaces';
import { difficultyLabels, difficultyText, groundBgId, groundName, type FactionConfig } from '../engine/faction';
import { clampStreak, difficultyGoldMultiplier, difficultyRewardMultiplier, isPeakDifficulty, MAX_DIFFICULTY, MAX_EXPEDITION_DIFFICULTY, recommendedDifficulty, streakEnemyFactor } from '../engine/difficulty';
import { GROUNDS, type GroundDef } from '../data/grounds';
import { elementName } from '../data/elements';
import { getTile, synergyName, tileName } from '../data/tiles';
import { tileCss, tileIconId } from './bha/expedition';
import { button, el, icon, mountApp } from './bha/dom';
import { edgeCue, enableDragScrollY } from './bha/dragScroll';
import { groundSceneBg, sceneBgEl } from './bha/sceneBg';
import { applyTilePreset, cellsOfPlan, type PresetResult, type TilePreset } from '../tilePresets';
import { roadPlanner } from './bha/road';
import { presetPanel } from './bha/tilePresets';
import { infoTip, type InfoGroup } from './bha/infoTip';
import { confirmDialog } from './confirmDialog';
import { multPct, numLine } from '../data/help/textFormat';
import { BALANCE } from '../config/balance';

export interface PlanViewHandlers {
  /** [출발]: 배치가 끝났다 (손은 이미 비웠다). 원정 시작 */
  onStart: (placed: number) => void;
  onHelp: () => void;
  /** [자동 진행] (GDD 6-17 자동, C.703 — 사용자 2026-12-08 "자동은 모험 준비창에 자동진행 버튼 만들고 그거로 진행"): 있으면 [출발] 옆 버튼.
   *  누르면 자동 진행 설정 창을 띄우고, 창의 [진행]이 go() 를 부르면 갈림길·흡수 자동으로 출발한다 (갈래 지도 모험만) */
  onAutoStart?: (go: () => void) => void;
  /** [자동 진행] 잠김 (GDD 6-17 자동, C.732 — 사용자 2026-12-08 "1회 환생해야 자동전투 가능하게 하라니까"): 있으면 버튼 = 자물쇠 + 짧은 표시(예 '환생 1회'), 눌러도 설정 창이 열리지 않는다 */
  autoLocked?: string;
  /** 연 원정 난이도 ★ 최대 (GDD 32-1, 세이브 difficulty.unlocked). 없으면 1 */
  unlockedDifficulty?: number;
  /** 연속 클리어 (GDD 32-1 10번, 세이브 difficulty.streak): 그 ★를 고르면 "★3 · 연속 4" 와 적·보상 가산을 보인다 */
  streak?: { star: number; count: number };
  /** 스테이지 모험 (C.692): 챕터 맵에서 고른 스테이지 '3-5 · 노멀' — 있으면 ★ 줄·다른 사냥터를 숨기고 이 제목을 보인다(스테이지·사냥터는 원정에 이미 정해짐) */
  stageTitle?: string;
  /** 무한 모험 난이도 (GDD 6-18, C.738): 있으면 머리 제목 옆 [▼] 난이도 n [▲] — 1 ~ open, 고르면 onPick(새 난이도) */
  /** 무한 모험 (GDD 6-18): 지금 난이도 · 추천 난이도(같으면 '추천' 표시, C.751) · 고르기 */
  endless?: { level: number; recommended: number; onPick: (level: number) => void; /** 내 전투력 (GDD 8-1 v6.495, C.764) — 있으면 칩 위에 '권장 전투력 n' */ myPower?: number };
  /** 화면 안 [돌아가기] (C.739): 머리 줄 왼쪽 — 없으면 버튼 없음(배치만 하는 창은 [닫기]) */
  onBack?: () => void;
  /** 스테이지 모험의 챕터 이름 (C.720): 사냥터 칸·그림 이름을 사냥터 대신 챕터 이름으로 */
  stageChapterName?: string;
  /** 자주 나오는 적 얼굴 바둑판의 속성 (스테이지 챕터 속성 치우침 — 없으면 사냥터 속성) */
  foeElements?: readonly string[];
  /** 첫 진화 전 타일 잠김 (GDD 64장 1번): 배치 대신 "첫 진화 후 열림" 안내, 길은 빈 길 */
  tilesLocked?: boolean;
  /** 길에 놓을 수 있는 최대 칸 수 (GDD 85장 11번 8칸 + 상점 배치 칸). 없으면 제한 없음 */
  placeLimit?: number;
  /** 출발 체력 (GDD 193장 2, 0~1 — departHpOf): [출발] 띠 왼쪽 '체력 n%', 문턱 아래면 [출발] 때 확인 창. 없으면 숨김 */
  hpFraction?: number;
  /** 처음 열 탭 (없으면 [준비]). 타일 안내(tile-plan, GDD 213장)가 뜰 때는 [타일 배치] — 안내가 가리키는 가진 타일·길·프리셋 판이 그 탭에만 보인다 */
  startMode?: 'prep' | 'place';
  /** true 면 체력 확인 창을 띄우지 않는다 (빈사 — 홈에서 빈사 확인 창을 이미 거쳤다) */
  hpNoWarn?: boolean;
  /** 배치만 하는 창 (GDD 241-D 7 가방 [타일 배치하러 가기]): [타일 배치] 탭 고정, [준비] 탭·[출발] 없음 — 아래 띠 = [닫기]. 프리셋 저장·불러오기는 그대로 */
  placeOnly?: { onClose: () => void };
  /** 배치 프리셋 (GDD 85장 11번): 이 종족 프리셋 목록·저장. 없으면 프리셋 줄을 숨긴다 */
  presets?: {
    list: () => { index: number; preset: TilePreset }[];
    /** index 를 주면 덮어쓴다 */
    save: (cells: (string | null)[], name: string, index?: number) => PresetResult;
    rename: (index: number, name: string) => boolean;
    remove: (index: number) => boolean;
  };
}

/** ★ 버튼 글자: ★n, '다 키운 몸' ★ 는 이름을 붙인다 (GDD 6-8 v6.367, 문구 = 종족 설정 difficulty.peak) */
export function difficultyButtonText(faction: FactionConfig, star: number): string {
  return isPeakDifficulty(star) ? `${difficultyText(faction, star)} ${difficultyLabels(faction).peak}` : difficultyText(faction, star);
}

/** 그 ★ 의 적 기준 말: "n단계(이름)", '다 키운 몸' ★ = 종족 설정 difficulty.peakFoe ({tier}·{name} = 마지막 단계) */
export function difficultyFoeText(faction: FactionConfig, star: number): string {
  if (isPeakDifficulty(star)) return difficultyLabels(faction).peakFoe.replace('{tier}', String(MAX_DIFFICULTY)).replace('{name}', faction.tierNames[MAX_DIFFICULTY - 1] ?? '');
  return `${star}단계(${faction.tierNames[star - 1] ?? ''})`;
}

/** 난이도 한 줄 설명 (GDD 193장 11): 숫자 대신 말 — "★3 · 연속 4번째 · 권장 — 적이 3단계(아쥬커스)보다 조금 세고 보상이 늘어난다".
 *  가산 % 는 설명 칸 ⓘ(difficultyDetail)로 (ui-review 관점 1, GDD 32-1 5·10·11번 값은 데이터에서) */
export function difficultyInfo(faction: FactionConfig, star: number, tierIndex: number, streak = 0): string {
  const L = difficultyLabels(faction);
  const n = clampStreak(streak);
  const more = difficultyRewardMultiplier(star, n) > 1 || difficultyGoldMultiplier(star, n) > 1;
  const enemy = streakEnemyFactor(n);
  const rec = star === recommendedDifficulty(tierIndex) ? ` · ${L.recommended}` : '';
  const head = `${difficultyButtonText(faction, star)}${n > 0 ? ` · 연속 ${n}번째` : ''}${rec}`;
  const foe = `적이 ${difficultyFoeText(faction, star)}${enemy > 1 ? '보다 조금 세' : '만큼 세'}`;
  return `${head} — ${foe}${more ? '고 보상이 늘어난다' : '다'}`;
}

/** 난이도 ⓘ (GDD 193장 11): 한 줄 설명이 말로 줄인 가산 수치 (text-style 3절 수치 줄) */
export function difficultyDetail(faction: FactionConfig, star: number, streak = 0): InfoGroup {
  const n = clampStreak(streak);
  const food = difficultyRewardMultiplier(star, n);
  const gold = difficultyGoldMultiplier(star, n);
  const enemy = streakEnemyFactor(n);
  const lines = [numLine('적 기준', difficultyFoeText(faction, star), enemy > 1 ? multPct(enemy) : '')];
  lines.push(numLine(`${faction.foodGroupName}·노력치`, food > 1 ? multPct(food) : '그대로'));
  lines.push(numLine('골드', gold > 1 ? multPct(gold) : '그대로'));
  if (n > 0) lines.push(numLine('연속', `${n}번째`));
  lines.push('같은 ★을 연속으로 클리어하면 적과 보상이 조금씩 는다');
  return { title: difficultyButtonText(faction, star), lines };
}

/** 사냥터 적 강도를 말로 (GDD 193장 11): 체력·공격 배율 평균 */
function groundStrengthWords(g: GroundDef): string {
  const avg = (g.strength.hp + g.strength.attack) / 2;
  if (avg >= 1.2) return '적이 꽤 세다';
  if (avg > 1.02) return '적이 조금 세다';
  if (avg < 0.98) return '적이 조금 약하다';
  return '';
}

/** 사냥터 한 줄 설명: 종족 설정 설명 + 자주 나오는 속성 + 적 강도(말로, 숫자는 ⓘ) (데이터에서 조합, GDD 24-2 · 193장 11) */
export function groundInfo(faction: FactionConfig, g: GroundDef): string {
  const desc = faction.huntingGrounds?.[g.id]?.desc;
  const st = groundStrengthWords(g);
  return `${desc ? `${desc} ` : ''}${groundElementsText(faction, g)}${st ? ` · ${st}` : ''}`;
}

/** 사냥터 목록 작은 글자 (GDD 6-2 v6.216): "자주 나오는 속성 물·불" — 속성 이름은 종족 표시 이름 */
export function groundElementsText(faction: Pick<FactionConfig, 'id'>, g: GroundDef): string {
  return `자주 나오는 속성 ${g.elements.map((id) => elementName(id, faction.id)).join('·')}`;
}

/** 사냥터 ⓘ (GDD 193장 11): 적 체력·공격 % */
export function groundDetail(faction: FactionConfig, g: GroundDef): InfoGroup {
  const hp = Math.round(g.strength.hp * 100);
  const atk = Math.round(g.strength.attack * 100);
  return { title: groundName(faction, g.id, GROUNDS.indexOf(g)), lines: [numLine('적', `체력 ${hp}%`, `공격 ${atk}%`)] };
}

/** 출발 체력 경고 문턱 (GDD 193장 2): 이 비율 아래로 [출발]을 누르면 확인 창 */
export function lowDepartHp(hpFraction: number | undefined): boolean {
  return hpFraction !== undefined && hpFraction < BALANCE.provisional.nest.care.departWarnHp;
}

export function planView(root: HTMLElement, faction: FactionConfig, exp: ExpeditionState, tierIndex: number, h: PlanViewHandlers): void {
  /** 갈래 지도 출발 전 고른 타일 (GDD 6-17 '최대 5개') */
  const branchPicked: string[] = [...(exp.branch?.picked ?? [])];
  /** 갈래 지도: 가진 타일 칩(종류별 ×n) — 누를 때마다 하나 더 고르기, 다 고른 종류를 다시 누르면 그 종류 빼기. 최대 picksMax */
  const branchPickRow = (): HTMLElement => {
    const max = BALANCE.provisional.maze.picksMax;
    const box = el('div', 'bha-bmappick__box');
    const head = el('p', 'bha-plan__sub bha-plan__line');
    const count = el('b', 'bha-num');
    // 미로 타일 = 소모품 (GDD 6-17 v6.314, C.611): 가져간 타일은 출발할 때 사라지고, 그 종류 특수 방이 더 잘(또는 상위 방으로) 나온다
    head.append('가져갈 타일 ', count); // 설명 줄 삭제 (C.724 — 마스터AW 12-08 '가져갈 타일 0/5' 만)
    const row = el('div', 'bha-bmappick');
    const owned = new Map<string, number>();
    for (const id of exp.deck) owned.set(id, (owned.get(id) ?? 0) + 1);
    const chips: HTMLButtonElement[] = [];
    const paint = () => {
      count.textContent = `${branchPicked.length}/${max}`;
      for (const c of chips) {
        const id = c.dataset.tile!;
        const n = branchPicked.filter((x) => x === id).length;
        c.classList.toggle('is-on', n > 0);
        c.setAttribute('aria-pressed', String(n > 0));
        c.querySelector('.bha-bmappick__n')!.textContent = n > 0 ? `${n}/${owned.get(id)}` : `×${owned.get(id)}`;
      }
    };
    for (const [id, have] of owned) {
      const t = getTile(id);
      if (!BALANCE.provisional.maze.rooms.boostByKind[t.kind]) continue; // 미로에 방이 없는 타일(메아리 등)은 못 가져감
      const c = el('button', `bha-tilechip bha-tilechip--${tileCss(t.kind)} bha-bmappick__chip`);
      c.type = 'button';
      c.dataset.tile = id;
      c.append(icon(tileIconId(tileCss(t.kind)), 'sm'), el('span', '', tileName(id, faction.id)), el('span', 'bha-bmappick__n bha-num', `×${have}`));
      c.onclick = () => {
        const n = branchPicked.filter((x) => x === id).length;
        if (n >= have || branchPicked.length >= max) {
          for (let i = branchPicked.length - 1; i >= 0; i--) if (branchPicked[i] === id) branchPicked.splice(i, 1);
        } else branchPicked.push(id);
        paint();
      };
      chips.push(c);
      row.append(c);
    }
    if (owned.size === 0) row.append(el('span', 'bha-faint', '가진 타일이 없다 — 이벤트 칸은 떠돌이 적'));
    box.dataset.branchPick = '';
    box.append(head, row);
    edgeCue(row); // 넘친 쪽 끝 흐리게 — 잘린 칩 글자가 보이지 않게 (C.601)
    paint();
    return box;
  };
  beginPlanning(exp, h.placeLimit);
  // 첫 진화 전 타일 잠김(GDD 64장 1번)이면 바둑판을 아예 만들지 않는다 (C.170, GDD 100장 #23: 한 줄 안내 + 바로 [출발])
  // 갈래 지도 (GDD 6-17, C.597): 길 배치판·프리셋 대신 '이번 모험 타일 최대 5개' 고르기 줄 — 이벤트 칸을 밟으면 고른 타일 중 하나
  const branchMode = !!exp.branch;
  const planner = h.tilesLocked || branchMode ? null : roadPlanner({ exp, tileName: (id) => tileName(id, faction.id), synergyName: (id) => synergyName(id, faction.id), onPlaced: () => paintCount() });

  const title = el('h2', 'bha-plan__title');
  title.append(icon('i-deck'), branchMode ? '이번 모험 타일 고르기' : '길에 타일 놓기');

  // 리디자인 v2 (GDD 183장, S06·S07): 머리 44 = 제목('스토리 모험 · 스테이지', C.734 옛 [자유 모험|스토리] 탭 삭제) · 빈 칸 · [준비|타일 배치] · 도움말 / 왼쪽 = 사냥터 줄 · 난이도 줄 · 설명(고정 높이, 안에서 스크롤 + '▼ 더 있음') · 길 미리보기 /
  // 오른쪽 = 배치 프리셋 판 / 아래 = [출발] 띠(.bha-dock). 타일 배치 탭 = 길(전체 폭 한 줄) + 가진 타일(4열, [출발] 위만 스크롤 + 더 있음)
  // 모험 준비 [준비] 탭 = 특수던전식 목록 (GDD 6-2 v6.216, C.547 — 사용자 2026-11-27 "모험도 그 특수던전처럼 ui바꿔야된다니까"):
  // 틀·CSS 는 주간던전·보스전·수련장 화면(bha-sdg)을 그대로 쓴다. 왼쪽 = 사냥터 3곳 목록(이름 + 작은 글자 자주 나오는 속성, 잠긴 곳 자물쇠·흐림),
  // 오른쪽 = 사냥터 무대 배경 그림 + 이름 + 설명 + 난이도 ★ + 길 미리보기 + [출발] 줄. 잠긴 곳을 고르면 그림 위 'n단계에 열린다' + [출발] 흐림 (GDD 24-2).
  // 고른 행을 한 번 더 누르면(기기 ✓) 하이라이트가 [출발]로 — 수련장(trainingHallView)과 같은 규칙. 이름·설명은 종족 설정 huntingGrounds
  // 스테이지 모험 (C.692): 사냥터 = 챕터 사냥터 하나(단계 잠김 없음 — 챕터 해금이 대신)
  const groundOpen = (g: GroundDef): boolean => (h.stageTitle ? g.id === exp.groundId : tierIndex >= g.unlockTierIndex);
  const groundLockText = (g: GroundDef): string => `${g.unlockTierIndex + 1}단계(${faction.tierNames[g.unlockTierIndex] ?? ''})에 열린다`;
  const grounds = el('div', 'bha-sdg__list bha-plan__grounds');
  grounds.setAttribute('role', 'listbox');
  grounds.setAttribute('aria-label', '사냥터');
  enableDragScrollY(grounds);
  const gArt = el('div', 'bha-sdg__art bha-plan__art');
  const gInfo = el('div', 'bha-plan__sub bha-plan__foes');
  // 무한 모험 난이도 고르기 (GDD 6-18, C.739 — 사용자 2026-12-09 "사막숲 그림 오른쪽 아래에 … 좌버튼 현재난이도 우버튼"):
  // 그림 칸 오른쪽 아래 작은 칩 [◀] 난이도 n [▶] — 설명 문장 없음, 끝(1 · 20)이면 그 쪽 버튼 흐림 (C.751 잠금 없음)
  // 지금 n = 추천 난이도면 숫자 옆 작은 '추천' (C.751 — 사용자 "추천하는 난이도에 추천난이도 표기하고")
  const endless = h.endless;
  const levelPick = endless ? el('div', 'bha-stepper bha-plan__level') : null;
  if (levelPick && endless) {
    const down = button({ label: '난이도 내리기', icon: 'i-chevron-left', iconOnly: true, size: 'small', disabled: endless.level <= 1, onClick: () => endless.onPick(endless.level - 1) });
    down.dataset.levelDown = '';
    const up = button({ label: '난이도 올리기', icon: 'i-chevron-right', iconOnly: true, size: 'small', disabled: endless.level >= BALANCE.provisional.endless.levels, onClick: () => endless.onPick(endless.level + 1) });
    up.dataset.levelUp = '';
    const lv = el('b', 'bha-num bha-plan__levelnum', `난이도 ${endless.level}`);
    levelPick.dataset.endlessLevel = String(endless.level);
    const rec = endless.level === endless.recommended ? el('span', 'bha-badge bha-plan__levelrec', '추천') : null;
    if (rec) levelPick.dataset.endlessRec = '';
    levelPick.append(down, lv, ...(rec ? [rec] : []), up);
  }
  let goBtn: HTMLButtonElement | null = null; // [출발] (아래에서 만든다)
  const gBtns = GROUNDS.map((g, i) => {
    const open = groundOpen(g);
    const b = el('button', `bha-sdg__item${open ? '' : ' is-locked'}`);
    b.type = 'button';
    b.setAttribute('role', 'option');
    b.dataset.ground = g.id;
    const name = el('span', 'bha-sdg__itemname');
    name.append(el('b', '', h.stageChapterName && g.id === exp.groundId ? h.stageChapterName : groundName(faction, g.id, i))); // '자주 나오는 속성' 글 삭제 (C.692 — 사용자 12-08, 자주 나오는 적 얼굴 바둑판이 대신)
    b.append(icon(open ? 'i-loop' : 'i-lock'), name);
    if (!open) b.title = groundLockText(g);
    b.onclick = () => {
      if (g !== curGround) return pick(g);
      if (goBtn && !goBtn.disabled) goBtn.dispatchEvent(new CustomEvent('bha-goto', { bubbles: true }));
    };
    grounds.append(b);
    return b;
  });
  let curGround: GroundDef = GROUNDS[0]!;
  let curStar = 1;
  const pick = (g: GroundDef) => {
    curGround = g;
    const open = groundOpen(g);
    if (open) chooseGround(exp, g.id); // 잠긴 곳은 보기만 — 원정 사냥터는 마지막에 고른 열린 곳 그대로
    gBtns.forEach((b, i) => {
      const on = GROUNDS[i]!.id === g.id;
      b.classList.toggle('is-selected', on);
      b.setAttribute('aria-selected', String(on));
    });
    // 그림 칸: 그 사냥터 무대 배경(걷기·전투와 같은 그림) + 이름. 잠기면 자물쇠 + 'n단계에 열린다'
    gArt.dataset.art = groundBgId(faction, g.id) ?? '';
    const bg = groundSceneBg(faction, g.id);
    const cap = el('div', 'bha-sdg__cap');
    cap.append(el('span', 'bha-label', h.stageChapterName ? '챕터' : '사냥터'), el('b', 'bha-sdg__title', h.stageChapterName ?? groundName(faction, g.id, GROUNDS.indexOf(g))));
    gArt.replaceChildren(...(bg ? [sceneBgEl(bg, false)] : []), cap);
    if (!open) {
      const lock = el('div', 'bha-sdg__lock');
      lock.dataset.groundLock = '';
      lock.append(icon('i-lock')); // '…에 열린다' 글 없음, 자물쇠만 (C.674) — 마우스 툴팁·누름 안내는 그대로
      gArt.append(lock);
    }
    if (levelPick && endless?.myPower !== undefined) {
      // 권장 전투력 (GDD 6-18 v6.495, C.764): 난이도 칩 바로 위 한 줄 — 둘을 한 덩어리(오른쪽 아래)로 쌓는다
      const box = el('div', 'bha-plan__levelbox');
      box.append(recPowerLine(endless.myPower, endlessRA(endless.level).R, 'bha-plan__levelpower'), levelPick);
      gArt.append(box);
    } else if (levelPick) gArt.append(levelPick);
    if (goBtn) goBtn.disabled = !open;
    // 설명 칸 = 자주 나오는 적 얼굴 바둑판 (C.692 — 사용자 2026-12-08 "자주나오는 적 미니 페이스 바둑판식으로 띄워서, 그거 누르면 적 정보 뜨게", 글 없음)
    gInfo.replaceChildren(foeFacesGrid(faction, h.foeElements ?? g.elements));
    syncDescMore();
  };

  // 난이도 ★ 고르기 (GDD 32-1 4번): 열린 ★ 만 고를 수 있고(n단계에 처음 닿으면 ★n), 기본 = 내 단계(권장 표시), 잠긴 ★ 는 열리는 단계를 보인다
  const L = difficultyLabels(faction);
  const unlocked = Math.max(1, Math.min(MAX_EXPEDITION_DIFFICULTY, h.unlockedDifficulty ?? 1));
  const rec = recommendedDifficulty(tierIndex);
  const diff = el('div', 'bha-plan__difficulty bha-plan__row');
  diff.setAttribute('role', 'group');
  diff.setAttribute('aria-label', L.name);
  const dInfo = el('p', 'bha-plan__sub');
  dInfo.dataset.difficultyInfo = '';
  // ★ 는 일반 모험 범위('다 키운 몸' ★ 포함, GDD 6-8 v6.367) — 그 ★ 는 마지막 단계에 열린다
  const dBtns = Array.from({ length: MAX_EXPEDITION_DIFFICULTY }, (_, i) => {
    const star = i + 1;
    const open = star <= unlocked;
    const b = button({ label: difficultyButtonText(faction, star), icon: open ? undefined : 'i-lock', size: 'small', disabled: !open, onClick: () => pickStar(star) });
    if (!open) b.title = L.locked.replace('{tier}', String(Math.min(star, MAX_DIFFICULTY)));
    if (star === rec) b.append(' ', el('span', 'bha-badge bha-plan__rec', L.recommended));
    b.dataset.difficulty = String(star);
    return b;
  });
  const pickStar = (star: number) => {
    if (h.stageTitle) return; // 스테이지 모험: ★ 는 스테이지 R 별칭(원정이 정함)
    chooseDifficulty(exp, star, unlocked);
    curStar = exp.difficulty;
    dBtns.forEach((b, i) => {
      const on = i + 1 === star;
      b.classList.toggle('is-on', on);
      b.setAttribute('aria-pressed', String(on));
    });
    dInfo.textContent = difficultyInfo(faction, star, tierIndex, h.streak?.star === star ? h.streak.count : 0);
    syncDescMore();
  };
  diff.append(el('span', 'bha-plan__label', L.name), ...dBtns);

  // 설명 칸 (PROMPT 5절 2): 고정 높이 움푹한 면, 넘치면 안에서 스크롤 + 바닥 '▼ 더 있음'(끝까지 내리면 숨김) — 고를 때마다 글 길이가 달라도 아래 길·[출발]이 안 움직인다 (GDD 173장 2)
  const desc = el('div', 'bha-well bha-plan__desc');
  const descScroll = el('div', 'bha-plan__descscroll');
  descScroll.dataset.scList = '';
  const descMore = el('div', 'bha-more bha-plan__more');
  descMore.setAttribute('aria-hidden', 'true');
  descMore.append(icon('i-chevron-down'), '더 있음');
  function syncDescMore(): void {
    descMore.hidden = descScroll.scrollTop + descScroll.clientHeight >= descScroll.scrollHeight - 2;
  }
  descScroll.addEventListener('scroll', syncDescMore, { passive: true });
  if (typeof ResizeObserver !== 'undefined') new ResizeObserver(syncDescMore).observe(descScroll);
  descScroll.append(gInfo, dInfo);
  // 숫자(적 체력·공격 %, 난이도 가산 %)는 설명 칸 오른쪽 위 ⓘ 하나로 (GDD 193장 11) — 고른 사냥터·★ 를 열 때마다 읽는다
  const descInfo = infoTip('사냥터·난이도', () => ({
    lead: '고른 사냥터와 난이도의 수치다',
    groups: [groundDetail(faction, curGround), difficultyDetail(faction, curStar, h.streak?.star === curStar ? h.streak.count : 0)],
  }));
  descInfo.classList.add('bha-plan__descinfo');
  desc.append(descScroll, descMore); // ⓘ 삭제 (C.692)
  void descInfo;

  const help = button({ label: '도움말', icon: 'i-help', iconOnly: true, variant: 'ghost', size: 'small', onClick: h.onHelp });
  const head = el('header', `bha-head bha-exp__head${h.stageTitle ? ' bha-depart-head' : ''}`);
  const grow = el('span', 'bha-grow');
  // 스토리 모험 (C.720 — 검수 1208 #4 → C.734 옛 [자유 모험|스토리] 탭 삭제): 머리 = '스토리 모험 · 1-1 · 챕터 이름'
  const stageHead = h.stageTitle ? el('h2', 'bha-plan__title', h.stageTitle) : null;
  if (stageHead) stageHead.dataset.stageHead = '';
  // 화면 안 [돌아가기] (C.739 — 사용자 2026-12-09 "무한모험에서 돌아가기 버튼 왜 없어"): 머리 줄 왼쪽, 챕터 맵 '월드맵으로'와 같은 작은 아이콘 + 글 버튼 → 챕터 맵
  const back = h.onBack ? button({ label: '돌아가기', icon: 'i-chevron-left', size: 'small', onClick: h.onBack }) : null;
  if (back) back.dataset.planBack = '';
  head.append(...(back ? [back] : []), stageHead ?? title, grow, help);

  // 체력이 문턱 아래면 [출발] 전에 확인 창 (GDD 193장 2) — 기본 선택 = 그만
  // auto = [자동 진행]으로 출발 (C.703): 갈림길·흡수를 자동으로 — 수동 [출발]은 늘 끈 채
  const depart = (auto: boolean) => {
    if (branchMode) pickBranchTiles(exp, branchPicked);
    setBranchAuto(exp, auto);
    h.onStart(finishPlanning(exp));
  };
  const tryDepart = (auto: boolean) => {
    if (h.hpNoWarn || !lowDepartHp(h.hpFraction)) return depart(auto);
    confirmDialog({
      title: '체력이 낮다',
      body: `체력이 ${Math.round((h.hpFraction ?? 1) * 100)}%다. 지면 이번에 얻은 것을 잃는다. 그래도 나간다.`,
      yes: '출발', no: '그만', danger: true, onYes: () => depart(auto),
    });
  };
  const start = button({ label: '출발', icon: 'i-play', variant: 'primary', size: 'lg', block: true, onClick: () => tryDepart(false) });
  const onAutoStart = h.onAutoStart;
  const autoLock = h.autoLocked;
  const autoStart = onAutoStart && branchMode && !h.placeOnly ? button({ label: '자동 진행', icon: autoLock ? 'i-lock' : 'i-loop', size: 'lg', onClick: () => { if (!autoLock) onAutoStart(() => tryDepart(true)); } }) : null;
  if (autoStart) autoStart.dataset.autoStart = autoLock ? 'locked' : '';
  if (autoStart && autoLock) {
    // 잠김 (C.732): 자물쇠 + '환생 1회' 짧은 표시만(설명 문장 없음) — 흐림·aria-disabled, 눌러도 아무 창도 안 열린다
    autoStart.classList.add('is-locked', 'is-disabled');
    autoStart.setAttribute('aria-disabled', 'true');
    autoStart.append(el('span', 'bha-btn__sub bha-plan__autolock', autoLock));
  }
  start.dataset.sc = 'go';
  goBtn = start;
  // [출발] = 화면 아래 고정 띠 (GDD 100장 #3·#22, v2 .bha-dock 56): 스크롤하지 않아도 늘 보인다. 왼쪽 = 출발 체력 n% (GDD 193장 2)
  const go = el('div', 'bha-dock bha-plan__go');
  if (h.hpFraction !== undefined) {
    const hpPct = Math.round(h.hpFraction * 100);
    const hpEl = el('span', `bha-plan__hp${h.hpNoWarn || lowDepartHp(h.hpFraction) ? ' is-low' : ''}`);
    hpEl.append(icon('i-heal'), '체력 ', el('b', 'bha-num', `${hpPct}%`));
    hpEl.dataset.departHp = String(hpPct);
    go.append(hpEl);
  }
  if (h.placeOnly) {
    // 배치만 하는 창 (241-D 7): 출발 대신 닫기 — 놓은 길은 프리셋으로 저장해 모험 때 불러온다
    const close = button({ label: '닫기', icon: 'i-return', variant: 'primary', size: 'lg', block: true, onClick: h.placeOnly.onClose });
    close.dataset.sc = 'go';
    go.replaceChildren(close); // 쓰는 법·규칙 덧붙임 줄 삭제 (C.671, 사용자 2026-12-07 "지워; 저게 왜필요해 대체")
  } else go.append(...(autoStart ? [autoStart] : []), start);
  // 처음 고른 곳 = 마지막에 간 사냥터(열린 곳만, GDD 6-2) · 내 단계 ★
  pick(GROUNDS.find((g) => g.id === exp.groundId && groundOpen(g)) ?? GROUNDS.find(groundOpen) ?? GROUNDS[0]!);
  if (h.stageTitle) {
    // 스테이지 모험 (C.692): ★ 줄 숨김, 사냥터 목록 = 그 챕터 사냥터 하나, 설명 줄 = 스테이지 제목
    diff.hidden = true;
    gBtns.forEach((b, i) => { b.hidden = GROUNDS[i]!.id !== exp.groundId; });
    dInfo.dataset.stageTitle = '';
  } else pickStar(Math.min(unlocked, exp.difficulty));
  // 한 줄 안내 (GDD 100장 #25): 배치 요령 긴 문단은 ? 도움말(툴팁)로, 화면엔 "타일 고르기 → 빈 칸 누르기 · 놓은 타일 n/최대"
  // 준비 탭은 길 미리보기 오른쪽에 'n/최대' 만, 타일 배치 탭은 한 줄 전부
  const sub = el('p', 'bha-plan__sub bha-plan__line');
  const countEl = el('b', 'bha-num');
  // 준비 탭 길 요약 (GDD 189장, 사용자 11-05 "엄청 작은 네모 12개 2줄로, 색깔로만"): 출발 포함 12칸을 6개씩 2줄 작은 네모로,
  // 타일 종류 색만(글자·아이콘·+ 없음, 누를 수 없음 — 놓기는 [타일 배치] 탭) + 옆에 '놓은 타일 n/최대'
  const miniRow = el('div', 'bha-plan__minirow');
  const mini = el('div', 'bha-plan__mini');
  mini.setAttribute('role', 'img');
  const miniCells = exp.slots.map(() => el('i', 'bha-plan__minicell'));
  mini.append(...miniCells);
  const miniCount = el('b', 'bha-num');
  const miniText = el('span', 'bha-plan__minitext');
  miniText.append('놓은 타일 ', miniCount);
  miniRow.append(mini, miniText);
  const paintCount = () => {
    const placed = exp.slots.slice(1).filter((x) => x !== null).length;
    const cap = `${placed}/${h.placeLimit ?? '∞'}`;
    countEl.textContent = cap;
    miniCount.textContent = cap;
    exp.slots.forEach((id, i) => {
      miniCells[i]!.className = `bha-plan__minicell${i === 0 ? ' is-nest' : id ? ` is-${tileCss(getTile(id).kind)}` : ''}`;
    });
    mini.setAttribute('aria-label', `길 ${exp.slots.length}칸 · 놓은 타일 ${cap}`);
  };
  if (h.tilesLocked) {
    // 타일 잠김 안내 글 삭제 (C.692 — 사용자 12-08 "쓰잘데기없는 설명")
    sub.dataset.tilesLocked = '';
  } else {
    // 두 탭 같은 말 '놓은 타일 n/최대' (GDD 193장 19) — 최대를 다 놓으면 남은 빈 칸은 흐려진다(road.ts is-full)
    sub.append(el('span', 'bha-plan__how', '타일 고르기 → 빈 칸 누르기 · 놓은 타일 '), countEl);
    sub.title = `가진 타일을 길 위 칸에 놓는다(최대 ${h.placeLimit ?? '∞'}칸, 놓은 타일이 보상으로 뽑힌다). 다 놓으면 남은 빈 칸은 흐려진다. 상점 배치 칸으로 최대가 는다. 안 놓은 칸에는 떠돌이 적이 나온다. 붙여 놓으면 시너지가 생긴다. 놓은 타일을 누른 뒤 빈 칸 = 이동, 다른 타일 = 교체, 같은 칸 = 손으로.`;
    paintCount();
  }
  // 배치 프리셋 (GDD 85장 11번, C.141): 이름 붙여 저장·불러오기·덮어쓰기·이름 바꾸기·삭제 (카드형)
  const presetEl = h.presets && !h.tilesLocked && !branchMode
    ? presetPanel({
      list: h.presets.list,
      save: (name, index) => h.presets!.save(cellsOfPlan(exp), name, index),
      rename: h.presets.rename,
      remove: h.presets.remove,
      load: (preset) => {
        const r = applyTilePreset(exp, preset);
        planner?.adopt();
        paintCount();
        return `불러옴 ${r.placed}칸${r.missing.length > 0 ? ` · 없음 ${r.missing.length}` : ''}`; // 짧게 (GDD 189장 12번)
      },
    }, (id) => tileName(id, faction.id), `최대 ${h.placeLimit ?? '∞'}칸`)
    : null;
  // 화면 탭 [준비] / [타일 배치] (GDD 179장, 사용자 2026-11-04 "b로 가자" — 옛 오른쪽 손패/프리셋 토글을 대신함):
  // 준비 = 사냥터·난이도·설명·길 요약·[출발]을 전체 폭으로, 타일 배치 = 길 · 가진 타일 · 배치 프리셋 판(오른쪽, GDD 193장 12 — 옛 준비 탭 오른쪽 1/3 에서 옮김). [출발]은 그대로. 탭은 머리 줄 오른쪽(도움말 왼쪽, v2 .bha-tabs)
  let setMode: ((k: 'prep' | 'place') => void) | null = null;
  if (planner && presetEl) {
    const hand = planner.el.querySelector<HTMLElement>('.bha-road__hand')!;
    presetEl.classList.add('bha-plan__side', 'bha-panel');
    const toggle = el('div', 'bha-tabs bha-plan__sidetabs bha-plan__modetabs');
    toggle.setAttribute('role', 'tablist');
    toggle.setAttribute('aria-label', '모험 준비 화면');
    const tabs = (['prep', 'place'] as const).map((k) => {
      const b = el('button', 'bha-tab');
      b.type = 'button';
      b.append(icon(k === 'prep' ? 'i-check' : 'i-deck'), k === 'prep' ? '준비' : '타일 배치');
      b.onclick = () => setMode?.(k);
      b.dataset.planSide = k;
      b.setAttribute('role', 'tab');
      return b;
    });
    setMode = (k) => {
      paintCount();
      placeGo(k);
      if (k === 'place' && !groundOpen(curGround)) pick(GROUNDS.find((g) => g.id === exp.groundId) ?? GROUNDS[0]!); // 잠긴 곳을 보던 중이면 원정 사냥터로 — 아래 띠 [출발]이 흐린 채 남지 않게
      hand.hidden = k !== 'place';
      presetEl.hidden = k !== 'place';
      toggle.closest('.bha-app')?.classList.toggle('is-place', k === 'place');
      tabs.forEach((b) => {
        const on = b.dataset.planSide === k;
        b.classList.toggle('is-on', on);
        b.setAttribute('aria-selected', String(on));
      });
    };
    toggle.append(...tabs);
    if (!h.placeOnly) head.insertBefore(toggle, help); // 배치만 하는 창은 탭 없음 (241-D 7)
    // 프리셋 칸은 배치판(planner.el) 안에 둔다: 끌어 놓기·선택 풀기가 배치판 범위를 본다
    planner.el.append(presetEl);
  }
  // [준비] 탭 = 왼쪽 사냥터 목록 · 오른쪽 그림 칸(bha-sdg__stage: 그림 · 설명 · ★ · 길 미리보기 · [출발] 줄) (GDD 6-2 v6.216).
  // 첫 진화 전(타일 잠김)은 길 미리보기 자리에 잠김 안내 한 줄 (GDD 6-2 · 64장 1번)
  const info = el('div', 'bha-sdg__info bha-plan__info');
  info.append(desc, diff, planner ? miniRow : branchMode && !h.tilesLocked ? branchPickRow() : sub);
  const stage = el('div', 'bha-sdg__stage bha-plan__stage');
  stage.append(gArt, info);
  const prep = el('div', 'bha-plan__prep');
  prep.dataset.planPrep = '';
  prep.append(grounds, stage);
  // [출발] 띠: [준비] 탭에서는 오른쪽 그림 칸 맨 아래 줄(특수던전 [입장]·수련장 [시작] 자리), [타일 배치] 탭에서는 화면 아래 고정 띠 그대로
  const placeGo = (k: 'prep' | 'place'): void => {
    go.classList.toggle('bha-sdg__go', k === 'prep');
    if (k === 'prep') info.append(go);
    else main.append(go);
  };
  const main = mountApp(root, { fixed: true, cls: `bha-plan bha-v2${h.tilesLocked ? ' is-locked' : ''}` }, head, prep, ...(planner ? [sub, planner.el] : []), ...(presetEl && !planner ? [presetEl] : []));
  if (!setMode) placeGo(h.placeOnly ? 'place' : 'prep');
  main.dataset.screen = 'expedition-plan';
  setMode?.(h.placeOnly ? 'place' : h.startMode ?? 'prep');
  if (h.placeOnly) {
    main.dataset.screen = 'tile-place';
    (main.closest('.bha-app') ?? main).classList.add('is-place'); // 탭 줄을 안 붙여 setMode 가 못 찾는다 — 배치 화면 배치(길·가진 타일·프리셋)로
    title.replaceChildren(icon('i-deck'), '타일 배치');
  }
  requestAnimationFrame(syncDescMore);
}
