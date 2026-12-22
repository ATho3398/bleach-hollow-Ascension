// 상태 화면 (능력치·둥지·초월자 판) (lcdScreens.ts 에서 나눔, C.940)

import { evNum } from '../../statDisplay';
import { storyPlaceLabel } from '../../data/adventure';
import { trait4CondsOfNest } from '../../engine/evolution/traitPool';
import { detachedOf, detachTotals } from '../../engine/traitShop';
import { infoTip, type InfoBody } from '../bha/infoTip';
import { critChanceBonus } from '../../engine/absorb/build';
import { BALANCE } from '../../config/balance';
import { kitLevelMultiplier, kitLevelOf, kitUpgradeCost, upgradableBlocks } from '../../engine/transcendKit';
import { basisChoices, upgradeTranscendentBlock, switchCombatBasis, kitModeChoices, switchKitMode, trackRulesOf, noEvolutionLabel, statBonusOf, hogyokuDamageOfSave, type SaveData, trackIdOf } from '../../game';
import { combatPowerOfSave, shownAtStat, statConvertNote, statConvertTarget, statusStatDisplay, statusStatSteps, statusHitStats } from '../../home';
import { loadoutCarry } from '../../weapon';
import { moreHint, moreHintTop } from '../bha/itemUi';
import { afterFirstPaint } from '../bha/afterPaint';
import { lateParts, onScreenReattach } from '../bha/screenKeep';
import { wornTitle } from '../../titleWear';
import { titleName } from '../../data/titles';
import { bonusLine } from '../hogyokuView';
import { abilityParagraph, evoUniqueParagraph, evolutionColumns, transcendentTraitBlock, type EvoInvestNow } from '../evolutionPanel';
import { button, h, icon, panel, seg } from '../bha/dom';
import { powerRow } from '../bha/combatPower';
import type { FactionConfig } from '../../engine/faction';
import { lcdHead, lcdPage } from '../bha/lcdpage';
import type { Device } from '../bha/device';
import { evText, statRow, statsBlock, statusBlock } from '../bha/nest';
import { applyEvolutionToParams, evCapsOf, effectiveCarry, kitActive, abilityEffectsOf, combatAbilitiesOf, currentStats, transcendentTraitEffects, evCounted, evTotal, playerElementsOf, refStatOf, zeroStats } from '../../engine/evolution';
import { tryGetForm } from '../../data/evolution';
import { ATTACK_CATEGORY_WORDS } from '../../data/hogyoku';
import { STAT_IDS, formCategoryOf, type StatId } from '../../data/schema';
import { STAT_USE, statInfoLines } from '../../data/help/statText';
import { elementName, statName } from '../../data/elements';
import { canRebirth } from '../../engine/rebirth';
import { carryLine, rebirthMark } from '../rebirthView';
import { elementDamagePct, elementDot, elementsMark } from '../bha/element';
import { ELEMENT_DAMAGE_IDS, evoBlockLvOf } from '../../engine/combat';
import { buildCombatParams } from '../../engine/absorb';
import { logoMark } from '../bha/logo';
import { bondStage, CARE_STATUS_NAMES, dyingLeftMs } from '../../engine/nest';
import { BOND_STAGE_NAMES, careStatusShort, dyingClock } from '../bha/roomLogic';
import { statusInfo, type StatusInfoKind } from '../bha/statusInfo';
import { statusAbilityLines, abilitySlotsBlock } from './traitLines';
import { gearShortcut } from './chest';

/** 치명 두 값 (GDD 126-1 확정 ②, C.220): 평타 치명 / 블록 치명 확률(0~1)과 상한·가산 내역. 기본 + 장착 특성 + 칸에 낀 진화체 특성 + 장비,
 *  블록 치명은 블록형 몸(물공 블록이 없는 몸)만 블록 보정(blockPlayCrit)을 더한다 — 전투와 같은 규칙 */
export function critChances(build: SaveData['build'], evo?: SaveData['evolution'], gearCrit = 0): { basic: number; block: number; basicMax: number; blockMax: number; bonus: number; blockPlay: number } {
  const CX = BALANCE.provisional.combat;
  // 전투와 같은 특성 묶음 (C.436): 전투 기반 진화체 + 초월 특성
  const fa = evo ? combatAbilitiesOf(evo) : null;
  const fromForm = fa ? abilityEffectsOf(fa).critChance : 0;
  const bonus = critChanceBonus(build) + fromForm + gearCrit;
  const blockPlay = fa?.phys ? 0 : CX.blockPlayCrit;
  const detach = detachTotals(detachedOf(evo?.abilities), evo?.abilities?.detachPlus).blockCrit + (evo ? transcendentTraitEffects(evo).totals.blockCrit : 0); // 탈착 특성 '집중' (GDD 150장 4)·초월 특성: 블록 치명만, 상한 70% 안 (C.529)
  // 상한 70% (GDD 7-4 v6.182, C.529): 물 치명 특성(fromForm)만 상한을 같이 올린다
  const basicMax = CX.critChanceMax + fromForm;
  const blockMax = CX.blockCritChanceMax + fromForm;
  return { basic: Math.min(basicMax, CX.critChance + bonus), block: Math.min(blockMax, CX.blockCritChance + bonus + blockPlay + detach), basicMax, blockMax, bonus, blockPlay };
}

const pctText = (x: number) => `${Math.round(x * 100)}%`;

/** 옛 이름: 평타 치명 확률 "5%" */
export function critPercentText(build: SaveData['build'], evo?: SaveData['evolution'], gearCrit = 0): string {
  return pctText(critChances(build, evo, gearCrit).basic);
}

/** 상태 자리: 왼쪽 상태 3바(배부름·컨디션·리스크) / 오른쪽 능력치 6줄·속성·고유 특성(GDD 20-3) + 쇠약 안내. 돌보기(먹이·재우기·쓰다듬기)는 홈 하단 독으로 옮겼다 (GDD 18-2) */
export interface CareHandlers {
  /** 진화 정보 패널(C.137, GDD 85장 7): 진화체 도감·진화 도움말·환생 */
  onDex: () => void;
  onHelp: () => void;
  onRebirth: () => void;
  /** 가방 장비 탭 바로가기 (GDD 108장 1번 · 109장 4번): 장착 칸 대신 바로가기 한 줄 */
  onGear: () => void;
}

/** 상태 화면 고유 능력 설명의 지금 값 (C.535): 전투와 같은 재료(buildCombatParams + applyEvolutionToParams)로 effort·blockLv */
function evoInvestNowOf(save: SaveData, factionId: string): EvoInvestNow {
  const params = buildCombatParams(save.build, factionId);
  applyEvolutionToParams(params, save.evolution, factionId, statBonusOf(save).total, save.training.completed, hogyokuDamageOfSave(save));
  if (params.trait4) params.trait4 = { ...params.trait4, conds: trait4CondsOfNest(save.nest, save.rebirth.count) }; // 4단계 특성 조건 (GDD 8-6)
  return { effort: params.evo?.effort ?? 0, blockLv: params.evo ? evoBlockLvOf({ skills: params.skills ?? [], evo: params.evo }) : 0 };
}

export function careView(dev: Device, faction: FactionConfig, save: SaveData, title: string, persist: () => void, hd: CareHandlers): void {
  const n = save.nest;
  const RX = BALANCE.provisional.risk;
  const runs = save.runLog.runs;
  const sub = h('span');
  sub.append('스토리 ', h('b', '', storyPlaceLabel(save.adventure?.last?.stage, faction.storyNames)), ' · 모험 ', h('b', '', String(runs.length)), '회 · 귀환 ', h('b', '', String(runs.filter((r) => r.outcome === 'returned').length)), ' · 패배 ', h('b', '', String(runs.filter((r) => r.outcome === 'defeated').length)));

  const status = panel({ title: '상태' });
  status.setAttribute('aria-label', '상태');
  // 상태이상 칸 (183장 S15): 맨 위 '상태이상' 이름 + 칩 줄. 걸린 게 없으면 칸째 숨김 (GDD 160장 5)
  const weakSlot = h('section', 'bha-care__ailments');
  weakSlot.setAttribute('aria-label', '상태이상');
  const weakList = h('div', 'bha-care__ailmentlist');
  const paint = () => {
    status.querySelector('.bha-nest__status')?.remove();
    status.append(statusBlock(faction, {
      hunger: n.hunger, condition: n.condition, risk: n.risk, riskLimit: RX.limit, condWarn: 40, riskWarn: 60,
      // 교감 (GDD 102-6 · 109장 3번): 따로 떨어진 줄 대신 상태 수치 목록 안 같은 막대 한 줄
      // 설명 글은 이름 옆 ⓘ 창 (C.176, GDD 104장 2)
      bond: {
        value: n.bond, max: BALANCE.provisional.nest.bond.max, stage: BOND_STAGE_NAMES[bondStage(n.bond)],
      },
    }));
    /** 돌봄 상태 블록 (GDD 3-2, v6.004): 모든 블록 같은 폭 — [아이콘 | 윗줄 '이름 · 푸는 법' / 아랫줄 '남은 시간'(있는 것만) | ⓘ 오른쪽 끝] */
    const fix = careStatusShort(n, { feedName: faction.nestActionsShort?.feed ?? faction.nestActions.feed });
    const stateRow = (kind: 'danger' | 'warn', iconId: string, title: string, info: StatusInfoKind, short: string, left?: string) => {
      const row = h('div', `bha-small bha-nest__state bha-nest__state--${kind}`);
      const text = h('span', 'bha-nest__statetext');
      const top = h('span', 'bha-nest__stateline');
      top.append(h('b', '', title), ' ', h('span', 'bha-faint', `· ${short}`));
      text.append(top);
      if (left) text.append(h('span', 'bha-nest__stateleft', left));
      row.append(icon(iconId), text, infoTip(title, () => statusInfo(info, faction)));
      return row;
    };
    // C.185 (GDD 111장 4): 설명은 상태 ⓘ 창과 같은 문구 (손해 → 풀리는 법)
    const states = [
      ...(n.dead ? [stateRow('danger', 'i-broken', CARE_STATUS_NAMES.dead, 'dead', fix.dead)] : []),
      ...(n.collapsed && !n.dead ? [stateRow('danger', 'i-broken', CARE_STATUS_NAMES.collapsed, 'collapsed', fix.collapsed, `남은 시간 ${dyingClock(dyingLeftMs(n, Date.now()) ?? 0)}`)] : []),
      ...(n.weakened ? [stateRow('warn', 'i-hunger', CARE_STATUS_NAMES.weak, 'weak', fix.weak)] : []),
      ...(n.tired ? [stateRow('warn', 'i-cond', CARE_STATUS_NAMES.tired, 'tired', fix.tired)] : []),
    ];
    weakList.replaceChildren(...states);
    weakSlot.replaceChildren(h('p', 'bha-care__label', '상태이상'), weakList);
    weakSlot.hidden = states.length === 0; // 걸린 상태이상이 없으면 칸째 안 보이고 능력치가 위로 (GDD 160장 5)
  };
  paint();
  // 광기·자아 설명 패널(C.141)은 C.176 에 상태 막대 이름 옆 ⓘ 창으로 옮겼다 (GDD 104장 2, bha/statusInfo.ts)
  const evo = save.evolution;
  const stats = panel({ title: '능력치', aside: elementsMark(playerElementsOf(evo), faction.id) });
  stats.setAttribute('aria-label', '능력치');
  // 막대 기준 = 마지막 단계 기준 능력치 (고정, GDD 32-1): 내 단계로 나누지 않아 진화·노력치가 막대로 보인다
  const shown = statusStatDisplay(save); // 화면 값 (GDD 245장 4): 체력·속도·방어·정신력은 전투에서 쓰는 모양으로
  // 능력치 환산 (C.655, GDD 7-2 v6.382): 일반 공격 없는 몸은 공격속도 칸 값 자리에 '블록속도로 적용' (간격은 블록속도 칸에 실림)
  const convTo = statConvertTarget(save);
  const statBox = statsBlock(faction.id, currentStats(evo, faction.id, statBonusOf(save).total), evo.ev, refStatOf(BALANCE.provisional.stats.tierTotals.length - 1), effectiveCarry(evo), { hp: shown.hp, aspd: convTo ? { ...shown.aspd, text: convTo } : shown.aspd, bspd: shown.bspd, def: shown.def, spr: shown.spr }, currentStats(evo, faction.id));
  if (convTo) statBox.querySelector<HTMLElement>('[data-real="aspd"]')?.setAttribute('data-stat-convert', 'aspd');
  // 능력치 칸 = 이름·값만 (GDD 189장 6): 칸마다 있던 ⓘ 를 빼고 칸 전체가 설명 단추 — 누르면(기기 버튼으로 골라도) 예전 ⓘ 와 같은 창.
  // 단추는 칸을 덮는 투명 ⓘ(cellTip) 라 글자 폭을 먹지 않는다. 전체 설명은 제목 옆 ⓘ 그대로
  // 능력치 카드 = 같은 틀 (C.779, 사용자 2026-12-09 "스텟창 존나 중구난방됐네. 최대체력 이런거 장난치냐진짜"): 윗줄 = 이름(왼쪽) · 값 +노력치(오른쪽),
  // 아랫줄 = 환산 값(최대 체력·받는 피해·초당) 작게 오른쪽, 앞 '·' 없이. 환산 값이 없는 칸(힘·지능)도 아랫줄 자리를 비워 두어 모든 카드 높이가 같다
  [...statBox.children].forEach((row, i) => {
    const r = row as HTMLElement;
    const val = h('span', 'bha-care__val');
    val.append(...r.querySelectorAll(':scope > .bha-statrow__value, :scope > .bha-ev'));
    const real = r.querySelector<HTMLElement>(':scope > .bha-statrow__real');
    const sub = h('span', 'bha-care__sub');
    if (real) {
      real.textContent = (real.textContent ?? '').replace(/^·\s*/, '');
      sub.append(real);
    } else sub.append('\u00a0');
    r.querySelector(':scope > .bha-statrow__name')?.after(val);
    r.append(sub);
    r.classList.add('bha-care__statcard');
    const id = STAT_IDS[i];
    if (id) cellTip(r, statName(id, faction.id), () => statStepLines(save, id));
  });
  // 전투력 (GDD 8-1 v6.495, C.764): 능력치 창 맨 위 한 줄 — 방 상태 박스와 같은 숫자·같은 떠오름 기억
  // C.779: 전투력은 '능력치' 제목 줄 가운데(맨 위 줄 그대로) — 따로 한 줄을 쓰면 능력치 카드 넷째 줄이 '▼ 더 있음' 띠에 덮였다
  const powerEl = powerRow(combatPowerOfSave(save), trackIdOf(save), 'bha-care__power bha-care__power--head');
  const headEl = stats.querySelector('.bha-panel__head');
  if (headEl) headEl.querySelector('.bha-panel__title')?.after(powerEl);
  else stats.append(powerEl);
  stats.append(statBox);
  // 치명타 (C.63, GDD 28장 5번 · C.131 77장 ②③): 속도 밑에 다른 능력치처럼 한 줄에 하나. 확률 줄에 마우스를 올리면(폰은 터치) 최대치
  const gc = loadoutCarry(save);
  // 치명 두 값 (GDD 126-1 확정 ②, C.220): 일반 공격 / 블록. 설명은 능력치 ⓘ 창 (GDD 160장 7·165장 2 — 최대만, '기본 n%' 없음)
  const cc = critChances(save.build, save.evolution, gc?.crit ?? 0);
  // 능력치 설명은 전부 제목 옆 ⓘ 창 한 곳 (GDD 141장 2 · 160장 7 · 165장 2): 능력치마다 한 줄 '이름 = 하는 일'
  const infoLines = () => statInfoLines(faction, { basic: pctText(cc.basicMax), block: pctText(cc.blockMax) });
  stats.querySelector('.bha-panel__title')?.append(infoTip('능력치', infoLines));
  // 첫 화면 아래(오른쪽 스크롤 칸 위 약 120px 밖) = 피해 묶음·환생 줄·특성 칸·진화 정보: 만들기·붙이기를 첫 화면을 그린 뒤로 미룬다 (C.882 — 창 열 때 끊김).
  //  순서·모양은 한꺼번에 붙일 때와 같다. stats 에 붙이는 환생·특성 줄도 여기서
  const lowerParts = (): { extraBox: HTMLElement; evoPanel: HTMLElement } => {
    // 피해 묶음 (GDD 7-3·14 v6.399, C.672 — 사용자 2026-12-07 던파식 '증가 데미지 / 추가 데미지'): 속성 피해 한 줄 → [일반 공격 | 블록] 두 열 5줄씩.
    //  값 = 전투 밖 상시 값(장비·각인·무기·특성 상시분·노력치). 전투 중에만 켜지는 버프는 빼고 ⓘ 에 한 줄
    const hs = statusHitStats(save);
    const ownEls = playerElementsOf(evo);
    const elemLine = h('div', 'bha-statrow bha-care__wide');
    elemLine.dataset.elemLine = ownEls.map((id) => `${id}:${hs.elementDamage[id] ?? 0}`).join(',');
    const elemVal = h('b', 'bha-statrow__value bha-num bha-care__elemval');
    for (const id of ownEls) {
      const one = h('span', 'bha-care__elemone');
      one.append(elementDot(id, faction.id), ` ${elementDamagePct(hs.elementDamage[id] ?? 0)}`);
      elemVal.append(one);
    }
    elemLine.append(h('span', 'bha-statrow__name', '속성 피해'), elemVal);
    cellTip(elemLine, '속성 피해', () => [
      '속성 피해 = 그 속성 공격 피해 +% (지금 내 속성 칸 값을 위에 보여 줍니다)',
      ...ELEMENT_DAMAGE_IDS.map((id) => `${elementName(id, faction.id)} 피해 ${elementDamagePct(hs.elementDamage[id] ?? 0)}`),
    ]);
    const hitInfo = () => [
      '증가 데미지 = 내가 때리는 1대의 피해가 커지는 몫',
      '추가 데미지 = 1대 때릴 때마다 그 피해의 n% 만큼 피해가 하나 더 들어갑니다 (숫자가 따로 뜹니다)',
      '붕옥 데미지 = 기본 피해 기준 — 1대마다 상성·속성·치명·증가 데미지 전 피해의 n% 를 더합니다',
      `치명타 확률 = 치명타로 터질 확률 (일반 공격 최대 ${pctText(cc.basicMax)} · 블록 최대 ${pctText(cc.blockMax)})`,
      '치명타 데미지 = 치명타가 터지면 들어가는 피해 배율',
      '전투 중에만 켜지는 버프(해방·펫·출정품·진화체 능력 발동 등)는 빼고 보여 줍니다',
    ];
    const incText = (x: number) => `${x < 0 ? '−' : '+'}${Math.round(Math.abs(x) * 100)}%`;
    const mulText = (x: number) => `×${Math.round(x * 100) / 100}`;
    const group = (key: 'basic' | 'block', speedName: string, speed: string, crit: number): HTMLElement[] => {
      const v = hs[key];
      const head = h('p', 'bha-care__grouphead', key === 'basic' ? '일반 공격' : '블록');
      const rowsOf: [string, string, string][] = [
        ['speed', speedName, speed],
        ['inc', '증가 데미지', incText(v.inc)],
        ...(v.hogyoku > 0 ? [['hogyoku', '붕옥 데미지', incText(v.hogyoku)] as [string, string, string]] : []),
        ['extra', '추가 데미지', incText(v.extra)],
        ['crit', '치명타 확률', pctText(crit)],
        ['critDmg', '치명타 데미지', mulText(v.critMul)],
      ];
      return [head, ...rowsOf.map(([id, name, val]) => {
        const r = statRow(name, val);
        r.dataset.hit = `${key}:${id}`;
        r.classList.add('bha-care__statcard', id === 'speed' ? 'bha-care__statcard--speed' : 'bha-care__statcard--one'); // C.781: 속도 두 칸('0.79초에 1번')은 이름과 한 줄에 안 들어가 맞붙었다 — 값을 아랫줄 오른쪽으로(같은 행 두 칸 같은 높이) // C.780: 피해 묶음 칸도 같은 틀(이름 왼쪽 위 · 값 오른쪽 한 줄) — 속도 칸만 값이 아랫줄로 내려가 줄마다 이름 자리가 달랐다
        if (id === 'speed' && key === 'basic' && convTo) r.dataset.statConvert = 'aspd';
        cellTip(r, `${key === 'basic' ? '일반 공격' : '블록'} ${name}`, id === 'speed' ? () => statStepLines(save, key === 'basic' ? 'aspd' : 'bspd') : hitInfo);
        return r;
      })];
    };
    const basicCol = group('basic', '공격 속도', convTo ?? shown.aspd.text, cc.basic);
    const blockCol = group('block', '블록 속도', shown.bspd.text, cc.block); // C.781: '블록 생성 속도'는 한 줄 카드에서 값과 맞붙었다 — 능력치 이름(블록속도)과 같은 뜻의 짧은 이름
    // 두 열 = 줄마다 [일반 공격 칸 | 블록 칸] (2열 격자를 줄 순서로 채운다)
    const paired = basicCol.flatMap((b, i) => [b, blockCol[i]!]);
    // 치명·속성 피해 칸 (능력치 6칸 아래 노력치 줄 다음, GDD 189장)
    const extraBox = h('div', 'bha-stack bha-stats bha-care__stats2');
    extraBox.append(elemLine, ...paired);
    const mark = rebirthMark(save.rebirth.count);
    if (mark) {
      const line = h('p', 'bha-faint');
      line.append(mark, ` ${faction.rebirth.name} ${save.rebirth.count}회 · 계승 노력치 `, evText(carryLine(faction.id, evo.carry ?? zeroStats())));
      stats.append(line);
    }
    // 특성 2줄 (GDD 39장): 성향 / 속성·전용. 성향이 비어 있어도(C.89 전 세이브·테스트 모드 몸) 속성·전용 특성은 전투에 실리므로 진화체면 보인다 (C.93)
    // 특성 칸 (GDD 126-1 수정 → 147~151장, C.226): 3·4단계 진화 때 받은 특성(보기 전용). 칸 = 기본 1 + 4단계 진화 1 + 환생당 1 (최대 4). 칸이 없는 옛 모양(점검 도구)이면 진화체 특성 줄
    const abil = evo.abilities ? null : statusAbilityLines(evo, faction.id);
    if (abil) stats.append(abilityParagraph(abil, 'bha-faint'));
    if (evo.abilities) stats.append(abilitySlotsBlock(faction, save, () => { persist(); careView(dev, faction, save, title, persist, hd); }));
    // 초월 특성 칸 (GDD 12-4 v6.039, C.436): 기반 특성 칸 아래 따로 — 기반을 바꿔도 그대로
    const tt = transcendentTraitBlock(evo);
    if (tt) stats.append(tt);
    // 진화 정보 (옛 제단 화면, C.137 85장 7): 능력치 아래로 내려 보인다
    // 진화 없는 트랙(초월자)은 진화 단계·진화체 대신 초월자 이름·'초월자' (사용자 2026-11-15, GDD 12-4)
    const own = noEvolutionLabel(save);
    const evoTitle = own ? `${own.kind} 정보` : '진화 정보';
    const evoPanel = panel({ title: evoTitle });
    evoPanel.setAttribute('aria-label', evoTitle);
    evoPanel.dataset.evolution = '';
    const cols = evolutionColumns(faction, evo, own);
    const evoMark = rebirthMark(save.rebirth.count);
    if (evoMark) cols.left[0]?.querySelector('.bha-evo__formname')?.append(' ', evoMark);
    const worn = wornTitle(save); // 단 칭호 = 이름 옆 (GDD 11-3)
    if (worn) {
      const chip = h('span', 'bha-chip', titleName(worn, faction.id));
      chip.dataset.wornTitle = worn.id;
      cols.left[0]?.querySelector('.bha-evo__formname')?.append(' ', chip);
    }
    // 이름 줄 전체 폭 (GDD 189장 16): 임시 칩은 이름 줄에서 빼 아래 '단계 · 속성' 줄 앞으로
    const formEl = cols.left[0];
    const formTag = formEl?.querySelector('.bha-evo__formname > .bha-tag');
    if (formTag) formEl?.querySelector('.bha-evo__formname + .bha-dim')?.prepend(formTag, ' ');
    evoPanel.append(...cols.left.slice(0, 1));
    // 4단계 진화체 고유 능력·특수 블록·해방 변형 한 줄씩 (GDD 8-7 1차, C.499) — 진화 정보 칸의 진화체 이름·단계·속성 줄 아래, 숫자 = 지금 내 값 하나 (C.535, GDD 8-7 v6.195)
    const uniq = evoUniqueParagraph(evo, faction, 'bha-faint', evoInvestNowOf(save, faction.id));
    if (uniq) evoPanel.append(uniq);
    evoPanel.append(...cols.right);
    return { extraBox, evoPanel };
  };
  // 초월자 보유 보너스 (GDD 12-4 v6.406, C.679): 능력치에 이미 곱해져 있다(999 위로도). 붕옥 강화 몫은 피해 묶음 '붕옥 데미지' 줄로
  const bonus = bonusLine(save);
  if (bonus) {
    const line = h('p', 'bha-small');
    line.dataset.bonus = String(statBonusOf(save).total);
    line.append('초월자 보너스: ', h('b', '', bonus));
    stats.append(line);
  }
  // 노력치 합계 / 이 단계 상한 (GDD 182장 3): '노력치가 가득 찼다'가 왜인지 보이게
  const cap = evCapsOf(evo);
  const evLineP = h('p', 'bha-faint bha-care__evline');
  evLineP.dataset.evTotal = String(evTotal(evo.ev));
  // 튜토리얼 보상(상한 밖, GDD 217장 2)은 상한 숫자에 세지 않고 따로 적는다
  const counted = evTotal(evCounted(evo));
  const free = evo.evFree ? evTotal(evo.evFree) : 0;
  // GDD 243장 9-6: 한 번에 읽히게 — '모은 양 / 이 단계 최대'와 따로 받은 튜토리얼 몫을 나눠 쓴다
  // C.575 (GDD 8-1·11 v6.263): 4단계 = 노력치 + 계승 합 / 총력 3200, 능력치 하나는 999 − 종족값까지
  const carried = cap.withCarry ? evTotal(effectiveCarry(evo)) : 0;
  const sumText = carried > 0 ? `${evNum(counted)} + 계승 ${evNum(carried)} / ${cap.total}` : `${evNum(counted)} / ${cap.total}`;
  evLineP.dataset.evCap = String(cap.total);
  // C.673 (GDD 14-6 v6.400, 사용자 "이딴 설명 왜 필요해 — 다 빼"): 줄 = '노력치 n / 상한'만. 뜻 풀이(총력·능력치 하나 끝·초록 +n·계승 괄호·튜토리얼 몫)는 줄 끝 ⓘ 안으로
  evLineP.append('노력치 ', evText(sumText));
  evLineP.append(infoTip('노력치', () => [
    cap.withCarry
      ? `노력치 총력(이 단계 최대, 계승 포함). 능력치 하나는 ${BALANCE.provisional.stats.statMax} − 종족값까지`
      : `이 단계에서 모을 수 있는 최대 (능력치 하나는 ${cap.perStat}까지)`,
    `능력치 옆 초록 +숫자 = 노력치로 오른 몫, 괄호 (+숫자) = ${faction.rebirth.name} 계승`,
    ...(free > 0 ? [`튜토리얼 보상 +${Math.round(free * 100) / 100} — 최대치에 세지 않습니다`] : []),
  ]));
  statBox.after(evLineP);
  const rebirthOk = canRebirth(evo) && trackRulesOf(save).rebirth && !save.nest.dead; // 환생 없는 트랙 (초월자, GDD 12-4 v6.028)
  // 아래 고정 버튼 줄 (183장 S15): [진화체 도감][도움말][환생] — 환생을 못 할 때도 흐리게 자리 유지 (PROMPT 5절 1)
  const rb = button({ label: faction.rebirth.name, icon: 'i-evolve', variant: 'danger', disabled: !rebirthOk, onClick: hd.onRebirth });
  rb.dataset.sc = 'rebirth';
  const evoBtns = h('div', 'bha-care__actions');
  evoBtns.append(button({ label: '진화체 도감', icon: 'i-dex', onClick: hd.onDex }), button({ label: '도움말', icon: 'i-help', onClick: hd.onHelp }), rb);
  // GDD 108장 1번 (C.179): 장착 5칸 대신 바로가기 한 줄 + 장비 합산 숫자만. 바로가기 = 가방 장비 탭 (109장 4번)
  const gear = gearShortcut(faction, save, hd.onGear);
  // 오른쪽 = 스크롤 칸(능력치 → 진화 정보) + 아래 고정 버튼 줄. 개발 정보·버전 문단은 뺐다 (183장 S15)
  const rightScroll = h('div', 'bha-care__scroll');
  const basis = basisPanel(save, () => { persist(); careView(dev, faction, save, title, persist, hd); });
  if (basis) rightScroll.append(basis);
  const modeP = kitModePanel(save, () => { persist(); careView(dev, faction, save, title, persist, hd); });
  if (modeP) rightScroll.append(modeP);
  const kitP = kitPanel(save, () => { persist(); careView(dev, faction, save, title, persist, hd); });
  if (kitP) rightScroll.append(kitP);
  rightScroll.append(stats);
  // 아래쪽(늦게 붙는 조각): 처음엔 첫 화면을 그린 뒤 만들고, 보관됐다가 다시 붙을 때(C.885 screenKeep)도 잠깐 떼었다가 첫 화면 뒤에 제자리로 — 첫 프레임 요소 수가 같다
  const late = lateParts<ChildNode>({
    build: () => {
      const before = new Set<Element>(stats.children);
      const { extraBox, evoPanel } = lowerParts();
      evLineP.after(extraBox);
      rightScroll.append(evoPanel);
      return [...[...stats.children].filter((c) => !before.has(c)), evoPanel]; // 문서 순서: 능력치 판 안(피해 묶음·환생·특성 줄) → 진화 정보 판
    },
    connected: () => rightScroll.isConnected, // 그사이 화면을 떠났거나 다시 그렸다
    afterPaint: afterFirstPaint,
    done: () => rightScroll.dispatchEvent(new Event('scroll')), // 바닥 '더 있음' 띠가 늘어난 길이에 맞게
    detach: (n) => n.remove(),
    insert: (n, parent, before) => (parent as Node).insertBefore(n, before as Node | null),
  });
  // 루트에 아직 bha-v2 를 달지 않는다. 옛 dl.bha-info 는 .bha-infotable 로 바뀌어(C.296) 이름 겹침은 없지만, v2 .bha-info(ⓘ 36 칸·여백 −8)가 능력치 줄 ⓘ 자리를 바꾸므로 달 때는 화면 쪽에서 ⓘ 자리를 같이 본다
  // [진화체 도감][도움말][환생] = 두 열 아래 전체 폭 띠 (GDD 189장 7: 오른쪽 열 아래에 붙어 표를 덮고 판 밖으로 튀어나오던 것). 두 열은 그 위에서 각자 스크롤
  lcdPage(dev.view, { cls: 'bha-care-page', foot: [evoBtns] }, lcdHead({ title, sub, logo: logoMark(faction, 'bha-logo--md') ?? undefined }), [weakSlot, status, gear], [rightScroll]);
  // 오른쪽 스크롤 칸이 넘치면 바닥 '▼ 더 있음' (C.770 UI 전수조사: 맨 아래 노력치 줄이 반쯤 잘린 채 끝난 것처럼 보였다 — 폰은 스크롤 막대가 없다)
  // 화면 밖에서 미리 만든 경우(C.885)는 화면에 붙을 때(onScreenReattach) 단다
  let hinted = false;
  const hint = (): void => {
    if (hinted || !rightScroll.isConnected || !rightScroll.parentElement) return;
    hinted = true;
    moreHint(rightScroll, rightScroll.parentElement);
    moreHintTop(rightScroll, rightScroll.parentElement); // C.853: 내리면 위 끝에 반쯤 잘린 줄(능력치 표 '증가 데미지')을 띠로 덮는다
  };
  requestAnimationFrame(hint);
  onScreenReattach(() => {
    late.reattach();
    requestAnimationFrame(() => {
      if (!rightScroll.isConnected) return;
      if (hinted) rightScroll.dispatchEvent(new Event('scroll')); // 스크롤이 맨 위로 돌아왔다 — 띠 다시
      else hint();
    });
  });
}

/** 전투 기반 고르기 (GDD 12-4 v6.037 — 초월자 트랙만): [초월자][키웠던 호로][키웠던 사신] 세그먼트 + 지금 기반의 공격 분류·블록·특성 수.
 *  능력치·외형은 그대로, 블록·특성·공격 분류만 바뀐다. 모험 중엔 잠김(추천안). '초월자' = 초월자 전용 스킬 [미정] 동안 합친 빌드(임시) */
function basisPanel(save: SaveData, rerender: () => void): HTMLElement | null {
  const choices = basisChoices(save);
  if (choices.length === 0) return null;
  const p = panel({ title: '전투 기반' });
  p.setAttribute('aria-label', '전투 기반');
  p.dataset.basis = choices.find((c) => c.current)?.key ?? '';
  const locked = save.activeExpedition != null;
  const cur0 = choices.find((c) => c.current)?.key ?? '';
  const pick = seg(choices.map((c) => ({ id: c.key, label: c.label })), cur0, (id) => {
    if (id !== cur0 && switchCombatBasis(save, id).ok) rerender();
  }, { small: true });
  pick.setAttribute('aria-label', '전투 기반 고르기');
  for (const b of pick.querySelectorAll<HTMLButtonElement>('.bha-seg__item')) {
    b.dataset.sc = `basis-${b.dataset.id}`;
    b.disabled = locked && b.dataset.id !== cur0;
  }
  const cur = save.evolution.basis?.builds[save.evolution.basis.current];
  const form = cur?.formId ? tryGetForm(cur.formId) : undefined;
  const cat = (form && cur ? formCategoryOf(form, cur.factionId) : undefined) ?? 'mixed'; // 종족별 타입 (GDD 8-8, C.497)
  const traits = save.build.slots.filter((x) => x !== null).length;
  const abil = save.evolution.abilities ? Object.keys(save.evolution.abilities.owned).length : 0;
  const info = h('p', 'bha-small');
  info.append('공격 분류 ', h('b', '', ATTACK_CATEGORY_WORDS[cat]), ` · 장착 블록 ${traits} · 보유 블록 ${save.build.owned.length} · 특성 ${abil}`);
  p.append(pick, info, h('p', 'bha-faint', locked ? '모험 중에는 바꿀 수 없습니다.' : '바꾸면 공격 분류·나오는 블록·특성·속성 블록이 그 기반으로 바뀝니다. 능력치·외형은 그대로. 기반마다 빌드 편집은 따로 남습니다.'));
  return p;
}

/** 전투 모드 (GDD 12-4 이치고 기본/천년혈전, C.460 — 모드 체인지 초월자 트랙만): [기본][천년혈전] 세그먼트. 모험 중엔 잠김(추천안) */
function kitModePanel(save: SaveData, rerender: () => void): HTMLElement | null {
  const choices = kitModeChoices(save);
  if (choices.length < 2) return null;
  const p = panel({ title: '전투 모드' });
  p.setAttribute('aria-label', '전투 모드');
  const cur = choices.find((c) => c.current)?.id ?? choices[0]!.id;
  p.dataset.kitMode = cur;
  const locked = save.activeExpedition != null;
  const pick = seg(choices.map((c) => ({ id: c.id, label: c.name })), cur, (id) => {
    if (id !== cur && switchKitMode(save, id).ok) rerender();
  }, { small: true });
  pick.setAttribute('aria-label', '전투 모드 고르기');
  for (const b of pick.querySelectorAll<HTMLButtonElement>('.bha-seg__item')) {
    b.dataset.sc = `kit-mode-${b.dataset.id}`;
    b.disabled = locked && b.dataset.id !== cur;
  }
  p.append(pick, h('p', 'bha-faint', locked ? '모험 중에는 바꿀 수 없습니다.' : '모험에 나가기 전에 고릅니다. 두 모드는 나오는 블록·해방이 다릅니다.'));
  return p;
}

/** 전용 블록 강화 (GDD 12-4 v6.048, C.441 — 초월자 트랙 + 전용 블록이 있는 초월자만): 초월 조각(슬롯 공유)으로 블록마다 1~10강.
 *  강마다 그 블록 피해·회복 +8%, n강 비용 = 10×n 조각 (provisional). 모험 중엔 잠김 */
function kitPanel(save: SaveData, rerender: () => void): HTMLElement | null {
  const k = save.evolution.kit;
  if (!save.transcendentId || !k) return null;
  const blocks = upgradableBlocks(save.transcendentId);
  if (blocks.length === 0) return null;
  const G = BALANCE.provisional.transcendentGrowth;
  const p = panel({ title: '전용 블록 강화' });
  p.setAttribute('aria-label', '전용 블록 강화');
  p.dataset.kitPanel = '';
  const locked = save.activeExpedition != null;
  const have = save.shared.transcendShards;
  const head = h('p', 'bha-small');
  head.append('초월 조각 ', h('b', '', String(have)), ` · 강마다 그 블록 피해 +${Math.round(G.perLevel * 100)}% · 최대 ${G.maxLevel}강`);
  p.append(head);
  const list = h('div', 'bha-stack bha-stack--tight');
  for (const b of blocks) {
    const lv = kitLevelOf(k, b.id);
    const cost = kitUpgradeCost(k, b.id);
    const row = h('div', 'bha-row');
    row.dataset.kitBlock = b.id;
    const name = h('span', 'bha-small');
    name.append(h('b', '', b.name), ` ${lv}강 (+${Math.round((kitLevelMultiplier(lv) - 1) * 100)}%)`);
    const btn = button({
      label: cost === null ? '최대' : `강화 · 조각 ${cost}`, size: 'small', icon: 'i-evolve',
      disabled: locked || cost === null || have < cost,
      onClick: () => { if (upgradeTranscendentBlock(save, b.id).ok) rerender(); },
    });
    btn.dataset.sc = `kit-up-${b.id}`;
    row.append(name, btn);
    list.append(row);
  }
  p.append(list, h('p', 'bha-faint', locked ? '모험 중에는 강화할 수 없습니다.' : kitActive(save.evolution) ? '초월 조각은 초월자로 이긴 전투마다 나옵니다 (일반 1 · 강적 3 · 보스 8).' : '전용 블록은 전투 기반이 초월자일 때만 나옵니다.'));
  return p;
}

/** 칸 전체 설명 단추 (GDD 189장 6): 칸을 덮는 투명 ⓘ — 눌렀을 때·기기로 골랐을 때 예전 ⓘ 와 같은 창. 칸 글자는 그대로 읽힌다 */
/** 능력치 칸 상세 보기 (GDD v6.081 8절, C.457 마스터 추천안·provisional): 하는 일 한 줄 + 지금 실제 값 + '노력치 10 더 넣으면 → 실제 값' + 구간 예시(+20·+50·+100).
 *  속도 곡선은 갈수록 덜 오르므로 지금 값 기준으로 그때그때 셈한다(statusStatSteps = 원정 전투와 같은 식) */
export function statStepLines(save: SaveData, id: StatId): string[] {
  const steps = statusStatSteps(save, id, [0, 10, 20, 50, 100]);
  const real = (t: { shown: { text: string } }) => (id === 'hp' ? Number(t.shown.text).toLocaleString('ko-KR') : t.shown.text);
  const diff = (a: { shown: { value: number } }, b: { shown: { value: number } }): string => {
    const d = b.shown.value - a.shown.value;
    if (id === 'aspd' || id === 'bspd') return `${d <= 0 ? '−' : '+'}${Math.abs(d).toFixed(2)}초`;
    if (id === 'def' || id === 'spr') return `${d <= 0 ? '−' : '+'}${Math.abs(d).toFixed(2)}`;
    return `+${Math.round(d)}`;
  };
  const [now, ten, ...more] = steps;
  const conv = id === 'aspd' ? statConvertNote(save) : null; // 능력치 환산 (C.655): 일반 공격 없는 몸
  const lines = [
    ...(conv ? [conv] : []),
    STAT_USE[id],
    `지금 능력치 ${Math.round(now!.stat)} → ${real(now!)}`,
    `노력치 +10 = ${real(ten!)} (${diff(now!, ten!)})`, // 예시 나열(구간 +20·+50·+100) 삭제 (C.676)
  ];
  // 속도 상한 두 겹 (GDD 7절 v6.263, C.575): 능력치로 닿는 끝(능력치 999) · 모든 수(특성·장비·해방·가속)를 다 써도 닿는 끝
  if (id === 'aspd' || id === 'bspd') lines.push(speedCapLine(save, id));
  return lines;
}

/** 속도 상한 한 줄 (GDD 7절 v6.373 두 단계): '능력치만 끝 0.50초 · 능력치 999 + 지금 특성·장비 0.42초 · 모든 수 끝 0.30초'
 *  능력치만 끝 = 노력치를 다 채워도 닿는 끝(장비·특성 밖), 999 + 지금 = 이 몸이 능력치 999 일 때(지금 특성·장비 그대로), 모든 수 끝 = 전투 상한 */
export function speedCapLine(save: SaveData, id: 'aspd' | 'bspd'): string {
  const C = BALANCE.provisional.combat;
  const max = BALANCE.provisional.stats.statMax;
  const statEnd = shownAtStat(save, id, max).value;
  const allEnd = id === 'aspd' ? C.attackSecondsMin : C.spawnSecondsMin;
  const statOnly = id === 'aspd' ? C.attackSecondsStatMin : C.spawnSecondsStatMin;
  return `능력치만 끝 ${statOnly.toFixed(2)}초 · 능력치 ${max} + 지금 특성·장비 ${Math.max(allEnd, statEnd).toFixed(2)}초 · 모든 수 끝 ${allEnd.toFixed(2)}초`;
}

function cellTip(row: HTMLElement, label: string, body: () => InfoBody): void {
  const tip = infoTip(label, body);
  tip.classList.add('bha-care__celltip');
  tip.setAttribute('aria-label', `${row.getAttribute('aria-label') ?? (row.textContent ?? '').replace(/\s+/g, ' ').trim()} — 설명`);
  row.classList.add('has-celltip');
  // 값 + 노력치(+n·계승)를 한 덩어리로: 칸이 좁으면(폰·글자 확대) 이름 아래 줄 오른쪽으로 통째 내려간다 — 자르거나 칸 밖으로 안 나간다
  const parts = [...row.querySelectorAll(':scope > .bha-statrow__value, :scope > .bha-ev, :scope > .bha-statrow__real')];
  if (parts.length) {
    const val = h('span', 'bha-care__val');
    parts[0]!.before(val);
    val.append(...parts);
  }
  row.append(tip);
}
