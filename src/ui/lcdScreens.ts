// 방 물건이 여는 기능 화면: 돌보기·상태 / 상자(슬롯·덱) / 제단(진화). LCD 가로 2단 배치 (T-3).
// 취소(뒤로)는 기기 버튼이 맡아 화면에는 돌아가기 버튼을 두지 않는다. 탭·돌보기·덱 조작은 화면을 다시 만들지 않고 그 자리에서 고쳐 선택 위치가 유지된다.
import { evNum } from '../statDisplay';
import { traitCondLabel, traitCondOn, type TraitCond } from '../engine/evolution/traitPool';
import { storyPlaceLabel } from '../data/adventure';
import { trait4CondsOfNest } from '../engine/evolution/traitPool';
import { detachedOf, detachEffectText, detachTotals, getDetachTrait } from '../engine/traitShop';
import { pickDialog } from './pickDialog';
import { infoTip, type InfoBody } from './bha/infoTip';
import { critChanceBonus } from '../engine/absorb/build';
import { marketOf, roomOf } from '../engine/faction';
import { BALANCE } from '../config/balance';
import { baseTilesFor, deckTilesFor, getTile, tileName } from '../data/tiles';
import { kitLevelMultiplier, kitLevelOf, kitUpgradeCost, upgradableBlocks } from '../engine/transcendKit';
import { basisChoices, combatFactionIdOf, upgradeTranscendentBlock, switchCombatBasis, kitModeChoices, switchKitMode, trackRulesOf, noEvolutionLabel, artSkinOf, canSynthesize, statBonusOf, hogyokuDamageOfSave, type SaveData, artTierIndexOf, trackIdOf } from '../game';
import { combatPowerOfSave, homeHp, homeMaxHp, shownAtStat, statConvertNote, statConvertTarget, statusStatDisplay, statusStatSteps, statusHitStats } from '../home';
import { nestShown, riseFrom, statusFillFx, type GaugeShown } from './bha/statusBox';
import { changeItems } from './bha/changeNote';
import { changedKeys } from './bha/gaugeBlink';
import { roomCharArt } from './bha/room';
import { ownedTileList } from '../tilePresets';
import { choosePet, choosePet2, choosePetSkin, petName, HEAL_ROOM_LOCK, equipInventoryItem, setBattleItem, gearSlotName, inventoryOf, petAffinityText, unequipInventoryItem, useInventoryItem, overfedToastTitle, type InventoryEntry } from '../inventory';
import { slotsForKind } from '../data/gear';
import { loadoutCarry } from '../weapon';
import { battleSlotButton, battleSlotName, equipTab, equipTitle, gearArt, openGear, openPet } from './equipView';
import { specialDungeonLabels } from '../engine/faction';
import { TICKET_KINDS, ticketsLeft } from '../engine/specialDungeon';
import { weaponTab } from './weaponView';
import { openEngraveEnhance, openEngraveFuse } from './engraveView';
import { isEngraveId, parseEngraveId } from '../engine/weapon';
import { screenSignal } from './bha/screenScope';
import { petCardArt } from './bha/pet';
import { PET_IDS } from '../data/pets';
import { fixParticles } from '../engine/josa';
import { categoryName, cosmeticToken, getCosmetic, getGoldItem, BATTLE_ITEMS_NAME, ITEM_CATEGORY_NAMES, MEDICINE_NAME, keyringShapeOf, SKIN_SUBTABS, SKIN_SUB_EMPTY, skinListed, skinSubOf, type SkinSubTab, type CosmeticCategory } from '../data/shop';
import { gateHint, gateOpen } from '../unlockGate';
import { openSortie, sortieArt, sortieSlotsRow, SORTIE_NAME } from './sortieView';
import { categoryTabs, iconArt, imageArt, itemCard, itemDialog, itemGrid, moreHint, moreHintTop, pixelFit, swatchArt } from './bha/itemUi';
import { bagArt, itemArtOr } from './bha/lootGrid';
import { afterFirstPaint } from './bha/afterPaint';
import { lateParts, onScreenReattach } from './bha/screenKeep';
import { deviceCards, deviceEntries } from './bha/deviceCards';
import { tileCss, tileIconId } from './bha/expedition';
import { skinItemId } from '../data/shop';
import { MATERIAL_DESC, materialDesc, MATERIALS_EMPTY, ownedMaterials } from '../data/materials';
import { unlockHintText } from '../engine/unlocks';
import { consumableGroupOf, equipTrait, TILES_LOCKED_TEXT, TRAIT_LOCKED_IN_RUN, unequipTrait } from '../shop';
import { bonusLine } from './hogyokuView';
import { characterSkinEntries } from '../data/skins/lookOptions';
import { characterSkinTab } from './bha/skinPick';
import { isTestMode } from './testMode';
import { shownName } from './displayName';
import { charArt } from '../data/art/manifest';
import { traitsTab, type TraitsTabState } from './buildPanel';
import { abilityParagraph, evoUniqueParagraph, evolutionAbilityLines, evolutionColumns, transcendentTraitBlock, type EvoInvestNow } from './evolutionPanel';
import { button, h, icon, notice, panel, seg } from './bha/dom';
import { powerRow } from './bha/combatPower';
import { featureLockScreen } from './bha/lockScreen';
import { FOOD_IDS, type FactionConfig } from '../engine/faction';
import { lcdHead, lcdPage, selectLast } from './bha/lcdpage';
import type { Device } from './bha/device';
import { evItemDialog } from './evItemDialog';
import { evItemOf, isEvItem } from '../engine/evItems';
import { evText, showToast, statRow, statsBlock, statusBlock, tileKindOf } from './bha/nest';
import { applyEvolutionToParams, evCapsOf, effectiveCarry, kitActive, combatEvolutionOf, abilityEffectsOf, abilityIdLine, combatAbilitiesOf, currentStats, transcendentTraitEffects, elementDamageOf, capTierOf, evCaps, evCounted, evTotal, playerElementsOf, refStatOf, zeroStats, type AbilityLine, type EvolutionState } from '../engine/evolution';
import { confirmDialog } from './confirmDialog';
import { tryGetForm } from '../data/evolution';
import { ATTACK_CATEGORY_WORDS } from '../data/hogyoku';
import { getFaction } from '../data/factions';
import { STAT_IDS, formCategoryOf, type StatId } from '../data/schema';
import { STAT_USE, statInfoLines } from '../data/help/statText';
import { elementName, statName } from '../data/elements';
import { canRebirth } from '../engine/rebirth';
import { carryLine, rebirthMark } from './rebirthView';
import { elementDamagePct, elementDot, elementsMark } from './bha/element';
import { ELEMENT_DAMAGE_IDS, evoBlockLvOf } from '../engine/combat';
import { buildCombatParams } from '../engine/absorb';
import { countText, toward } from './bha/nestLogic';
import { tileHint } from './labels';
import { logoMark } from './bha/logo';
import { bondStage, CARE_STATUS_NAMES, dyingLeftMs } from '../engine/nest';
import { BOND_STAGE_NAMES, careStatusShort, dyingClock, statusChips } from './bha/roomLogic';
import { statusInfo, type StatusInfoKind } from './bha/statusInfo';
import { openTileSynth } from './tileSynthView';

/** 치명 두 값 (GDD 126-1 확정 ②, C.220): 평타 치명 / 블록 치명 확률(0~1)과 상한·가산 내역. 기본 + 장착 특성 + 칸에 낀 진화체 특성 + 장비,
 *  블록 치명은 블록형 몸(물공 블록이 없는 몸)만 블록 보정(blockPlayCrit)을 더한다 — 전투와 같은 규칙 */
export function critChances(build: SaveData['build'], evo?: SaveData['evolution'], gearCrit = 0): { basic: number; block: number; basicMax: number; blockMax: number; bonus: number; blockPlay: number } {
  const CX = BALANCE.provisional.combat;
  // 전투와 같은 특성 묶음 (C.436): 전투 기반 진화체 + 초월 특성
  const fa = evo ? combatAbilitiesOf(evo) : null;
  const fromForm = fa ? abilityEffectsOf(fa).critChance : 0;
  const bonus = critChanceBonus(build) + fromForm + gearCrit;
  const blockPlay = fa?.phys ? 0 : CX.blockPlayCrit;
  const detach = detachTotals(detachedOf(evo?.abilities)).blockCrit + (evo ? transcendentTraitEffects(evo).totals.blockCrit : 0); // 탈착 특성 '집중' (GDD 150장 4)·초월 특성: 블록 치명만, 상한 70% 안 (C.529)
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
  const rebirthOk = canRebirth(evo) && trackRulesOf(save).rebirth; // 환생 없는 트랙 (초월자, GDD 12-4 v6.028)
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


// 옛 가방 머리 재화 칩 bagWallet(GDD 241-D 6)은 화면 공용 오른쪽 위 재화 칩(bha/corner.ts, GDD 14-4 v6.242 C.561)으로 합쳤다

// 상태 화면의 '가진 것' 칸(먹이·영혼 결정·골드·영옥)은 뺐다 (GDD 241-C 9, C.406) — 재화는 가방·상점 머리에서 본다

// 위 탭 (C.793 GDD 5-2 v6.517): 무기·장비·펫·슬롯·타일·소모품·스킨 — 옛 '기타' 탭은 소모품 안 하위 탭 '기타'·'입장권'으로, 펫은 장비 탭 하위 탭에서 위 탭으로
type ChestTab = 'weapon' | 'gear' | 'pet' | 'slots' | 'tiles' | 'items' | 'skin';
const chestUi: { tab: ChestTab; traits: TraitsTabState } = { tab: 'gear', traits: {} };

/** 가방을 장비 탭으로 연다 (상태 화면 장비 바로가기, GDD 109장 4번) */
/** 가방을 물건 탭의 소모품 분류로 연다 (튜토리얼 회복 안내 — 구급상자·체력 포션, GDD 123장 5 수정) */
export function openChestAtConsumables(): void {
  chestUi.tab = 'items';
  itemsUi.group = 'medicine';
}

export function openChestAtGear(): void {
  chestUi.tab = 'gear';
}

/** 가방을 펫 탭으로 연다 (장비 탭 펫 칸 — C.793) */
export function openChestAtPets(): void {
  chestUi.tab = 'pet';
}

/** 상자(보관함): 슬롯(왼쪽 슬롯 칸 / 오른쪽 보유 특성) · 타일(왼쪽 설명·배치 프리셋 / 오른쪽 가진 타일 — 덱 없음, GDD 85장 11번) · 물건(카테고리별 보관품, 쓰기·끼기 — GDD 86장 4·5번).
 *  C.140 최소 화면 — 카드형 UI 는 C.141 */
export function chestView(dev: Device, faction: FactionConfig, save: SaveData, title: string, persist: () => void, onWear?: () => void): void {
  const tileCount = () => ownedTileList(save.tiles, faction.id).length;
  const petCount = () => Object.keys(save.shared.pets.owned).filter((id) => faction.pets.includes(id)).length; // 이 종족 펫 목록 안에서만 (C.569)
  // 장비가 잠긴 동안(3단계 전, GDD 10-2)은 잠김 안내만 있는 장비 탭 대신 소모품 탭으로 연다 (C.511, GDD 5-2 v6.149). 2단계부터는 그 탭에 전투 소모품 칸이 있지만(C.518) 여는 탭은 그대로
  if ((chestUi.tab === 'gear' || chestUi.tab === 'weapon') && !gateOpen(save, 'gear')) chestUi.tab = 'items';

  // 위쪽 탭 [장비 · 슬롯 · 타일 · 소모품 · 스킨 · 펫 · 기타] (C.149, 94장 A-6 · 109장 4번 장비 = 첫 탭 · 154장 1 기타 = 재료 · 159장 24 물건 → 소모품, 스킨은 위 탭으로).
  // 장비·타일·펫·기타에는 가진 수를 같이 보인다 (기타 = 재료 + 수련권 등)
  // 펫은 장비 탭 안 '펫' 분류로 옮겼다 (GDD 241-D 3)
  const headTabs = (): HTMLElement => selectLast(categoryTabs([
    // 장비 탭 숫자 = 장비 수 (GDD 159장 27 → 193장 9: 전투 소모품은 소모품 탭 한 곳)
    // 무기 탭 = 장비 앞 (GDD 9-1 v6.297, C.595 — 사용자 2026-12-01 "장비 앞에 무기 탭 따로 만들어")
    { id: 'weapon', label: '무기' }, { id: 'gear', label: equipTitle(faction), count: save.shared.gear.items.length }, { id: 'pet', label: '펫', count: petCount() }, { id: 'slots', label: '슬롯' }, { id: 'tiles', label: '타일', count: tileCount() }, { id: 'items', label: ITEM_CATEGORY_NAMES.consumable }, { id: 'skin', label: ITEM_CATEGORY_NAMES.skin },
  ], chestUi.tab, (id) => {
    chestUi.tab = id as ChestTab;
    fill();
  }, `${title} 보기`));
  // 머리 = 탭. 재화(골드·영옥)는 머리 줄 오른쪽 끝 공용 칩 (GDD 14-4 v6.242, C.561 — 옛 가방 전용 bagWallet, GDD 241-D 6)
  const head = (): HTMLElement[] => [headTabs()];
  const page = lcdPage(dev.view, { cls: 'bha-chest-page', cols: '1fr 1fr' }, lcdHead({ title, aside: head() }), [], []);
  const signal = screenSignal(dev.view);
  /** 탭 그림마다 새로 받는 신호 (장비 탭 좌우 키 리스너가 다시 그릴 때마다 쌓이지 않게) */
  let tabCtl = new AbortController();
  signal.addEventListener('abort', () => tabCtl.abort());

  // 가방 탭 줄 좌우 키 (GDD 109장 4번 '탭 좌우 키'): 하이라이트가 탭 줄에 있을 때 옆 탭으로
  window.addEventListener('keydown', (e) => {
    if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
    if (document.querySelector('.bha-itemdialog, .bha-confirm')) return;
    const cur = page.app.querySelector<HTMLElement>('.bha-lcdpage__aside .bha-sel[role="tab"]');
    if (!cur) return;
    const all = [...cur.parentElement!.querySelectorAll<HTMLElement>('[role="tab"]')];
    all[(all.indexOf(cur) + (e.key === 'ArrowRight' ? 1 : -1) + all.length) % all.length]?.click();
    e.preventDefault();
  }, { signal });

  function fill(): void {
    tabCtl.abort();
    tabCtl = new AbortController();
    // 탭의 타일·펫 수와 눌린 탭을 새로 맞춘다 (탭 줄만 다시 만든다)
    dev.view.querySelector('.bha-chest-page .bha-lcdpage__aside')?.replaceChildren(...head());
    // 두 열/한 열 전환은 탭마다 먼저 맞춘다 (C.159 A2: 물건·펫 탭에서 숨긴 오른쪽 열이 슬롯 탭으로 돌아와도 숨은 채여서 장착 칸만 보였다)
    const body = page.left.parentElement!;
    if (!(['weapon', 'gear', 'pet', 'slots', 'tiles', 'items', 'skin'] as ChestTab[]).includes(chestUi.tab)) chestUi.tab = 'gear';
    const oneCol = chestUi.tab === 'items' || chestUi.tab === 'skin' || chestUi.tab === 'pet' || chestUi.tab === 'weapon';
    body.style.gridTemplateColumns = oneCol ? 'minmax(0, 1fr)' : chestUi.tab === 'gear' ? '252px minmax(0, 1fr)' : '1fr 1fr';
    page.right.hidden = oneCol;
    page.app.classList.toggle('bha-equip-page', chestUi.tab === 'gear');
    page.app.classList.toggle('bha-weapon-page', chestUi.tab === 'weapon');
    page.app.querySelector(':scope > .bha-eqfoot')?.remove();
    // 잠긴 탭 = 내용 영역 전체 잠김 화면 하나 (C.675, GDD 14 v6.402 — 사용자 "화면 전체를 잠금표시 해놓고, 아쥬커스 진화 후 해방 일케 해야지").
    //  탭마다 자기 해금 id (옛 버그: 무기 탭이 장비가 잠긴 동안 장비 카드·'…가 되면 장비가 열린다'를 띄웠다 — 무기는 4단계, 장비는 3단계)
    const lockId = chestUi.tab === 'weapon' && !gateOpen(save, 'weapon') ? 'weapon' as const : chestUi.tab === 'gear' && !gateOpen(save, 'gear') ? 'gear' as const : chestUi.tab === 'pet' && !gateOpen(save, 'pet') ? 'pet' as const : null;
    if (lockId) {
      body.style.gridTemplateColumns = 'minmax(0, 1fr)';
      page.right.hidden = true;
      page.app.classList.remove('bha-equip-page', 'bha-weapon-page');
      const lock = featureLockScreen(faction, lockId);
      // 전투 소모품 칸은 2단계에 먼저 열린다 (GDD 10-2 v6.158, C.518): 장비가 잠긴 동안에도 장비 탭에 그 칸만 — 잠김 화면 아래 한 칸
      if (lockId === 'gear' && gateOpen(save, 'battleItem')) {
        const slot = h('div', 'bha-lockscreen__extra');
        slot.dataset.battleSlotOnly = '';
        slot.append(battleSlotButton(faction, save, () => () => { persist(); fill(); }));
        lock.append(slot);
      }
      page.left.replaceChildren(lock);
      page.right.replaceChildren(h('div'));
      return;
    }
    if (chestUi.tab === 'weapon') {
      // 무기 탭 (GDD 9-1, L3 C.730): 본문 한 열 전체 = 부위 카드 4장 · 가로 칼 · 무기 능력, 부위 상세는 가운데 팝업
      page.left.replaceChildren(weaponTab(faction, save, {
        persist,
        // 각인 창 [각인 강화] → 소모품 '각인' 칸으로 넘어가 각인 강화 창 (C.796)
        onEngraveEnhance: () => {
          chestUi.tab = 'items';
          itemsUi.group = 'engrave';
          fill();
          openEngraveEnhance(faction, save, () => { persist(); fill(); });
        },
      }));
      page.right.replaceChildren(h('div'));
      return;
    }
    if (chestUi.tab === 'gear') {
      // 장비 탭 (GDD 109장 4번): C.179 장비 화면 → 리디자인 v2 S14 (아래 고정 줄은 화면 맨 아래 두 열에 걸쳐)
      const t = equipTab(dev, faction, save, { persist, rerender: fill, scope: () => page.app, signal: tabCtl.signal });
      page.left.replaceChildren(t.left);
      page.right.replaceChildren(t.right);
      page.app.append(t.foot);
      t.restore();
      return;
    }
    if (chestUi.tab === 'slots') {
      // 초월자 전투 기반 (GDD 12-4 v6.037): 블록 이름·분류는 고른 기반의 종족 설정으로
      const blockFaction = getFaction(combatFactionIdOf(save));
      const [slotsPanel, ownedPanel] = traitsTab(blockFaction, save.build, chestUi.traits, () => {
        persist();
        fill();
      }, save.evolution.tierIndex, kitActive(save.evolution) ? null : combatEvolutionOf(save.evolution).formId); // 지금 몸의 진화체 고유 블록 이름 (C.532 → C.757) — 초월자 kit 몸은 바뀜 없음(엔진과 같게)
      // 초월 특성 칸 (GDD 12-4 v6.039, C.436): 빌드 탭에도 — 기반과 상관없이 늘 붙는다
      const tt = transcendentTraitBlock(save.evolution);
      if (tt) slotsPanel!.append(tt);
      page.left.replaceChildren(slotsPanel!);
      page.right.replaceChildren(ownedPanel!);
      return;
    }
    // 물건 탭은 한 열 (카드 격자가 폭을 다 쓴다), 나머지는 두 열
    if (oneCol) {
      const [l, r] = itemsTab(faction, save, () => {
        persist();
        onWear?.();
        fill();
      }, chestUi.tab === 'skin' ? 'skin' : chestUi.tab === 'pet' ? 'pet' : 'items');
      page.left.replaceChildren(l);
      page.right.replaceChildren(r);
      return;
    }
    // 첫 진화 전에는 타일이 잠겨 있다 (GDD 64장 1번): 덱 대신 잠금 안내
    if (!save.tiles.unlocked) {
      body.style.gridTemplateColumns = 'minmax(0, 1fr)';
      page.right.hidden = true;
      page.left.replaceChildren(featureLockScreen(faction, 'tiles')); // 잠김 화면 공용 (C.675)
      page.right.replaceChildren(h('div'));
      return;
    }
    const info = panel({ title: '가진 타일', aside: h('span', 'bha-chip', `${tileCount()}장`) });
    info.querySelector('.bha-panel__title')?.prepend(icon('i-deck'));
    // 한 줄 요약만, 합성 규칙은 합성 목록을 열었을 때만 (GDD 159장 29)
    // 타일 합성 (GDD 6-6 v6.375, C.648): [합성] → 합성 창(위 결과 칸 1개 · 아래 재료 칸 3개). 같은 3장 = 그 타일 '+', 서로 다르면 무작위 '+'
    const synthBtn = button({
      label: '합성', icon: 'i-plus', block: true,
      onClick: () => openTileSynth(save, baseTilesFor(faction.id).filter((x) => canSynthesize(x.id)).map((x) => x.id), () => { persist(); fill(); }),
    });
    synthBtn.dataset.sc = 'synth';
    info.append(synthBtn);
    // 옛 [타일 배치하러 가기](길 배치판, GDD 241-D 7) 삭제 (C.790 — 미로 모험 = 모험 준비 [타일 배치]에서 가져갈 타일만 고른다, GDD 6-17)
    // 그 자리 = 안내 한 줄 (C.794 — 마스터 2026-12-10 "그 자리는 '모험 준비 화면 [타일 배치]에서 고른다' 안내 한 줄 정도로")
    const pickHint = h('p', 'bha-faint bha-tilepickhint', '가져갈 타일은 모험 스테이지 창의 타일 칸에서 고릅니다.');
    pickHint.dataset.tilePickHint = '';
    info.append(pickHint);
    // 가진 타일 목록 (GDD 100장 #57): 가져갈 타일 고르기는 모험 준비 [타일 배치]에서만 — 보관함은 보기·합성만
    const owned = deckTilesFor(faction.id).filter((t) => (save.tiles.collection[t.id] ?? 0) > 0);
    const list = h('div', 'bha-stack');
    list.dataset.ownedTiles = '';
    for (const t of owned) {
      const row = h('div', 'bha-deckrow');
      row.dataset.tile = t.id; // 타일 안내가 합성한 타일 줄을 가리킨다 (GDD 13-6 v6.568, C.854)
      const kind = tileKindOf(t);
      row.style.setProperty('--tile', `var(--bha-tile-${kind.cls})`);
      const ic = h('span', 'bha-deckrow__icon');
      ic.append(icon(kind.icon));
      const main = h('span', 'bha-deckrow__main');
      main.append(h('span', 'bha-deckrow__name', tileName(t.id, faction.id)), h('span', 'bha-deckrow__desc', `${tileHint(t, faction.id)} · 보유 ${save.tiles.collection[t.id]}`));
      row.append(ic, main);
      list.append(row);
    }
    if (owned.length === 0) list.append(h('p', 'bha-faint', '가진 타일이 없습니다.'));
    page.left.replaceChildren(info);
    page.right.replaceChildren(list);
  }
  fill();
}

/** 가방 소모품 탭 (GDD 86장 4·5번 · 159장 24): 칸 탭(음식 · 약 · 전투 소모품) + 카드 격자. 카드를 누르면 상세 창([사용]).
 *  스킨·펫은 위쪽 탭이 따로, 수련권 등은 위쪽 '기타' 탭 */
type BagGroup = 'food' | 'medicine' | 'battle' | 'sortie' | 'engrave' | 'etc' | 'ticket';
/** 소모품 '각인' 칸 이름 (C.796, GDD 9-1 — 사용자 2026-12-10 "소모품에 각인탭 만들어놓고, 각인 강화는 거기서 하는거로") */
const ENGRAVE_GROUP_NAME = '각인';
// 기타·입장권 (C.793 GDD 5-2 v6.517 — 사용자 2026-12-10 "기타를 그냥 소모품에 기타창 만들어서 거따 넣고, 소모품에 입장권 탭 만들어서 입장권 거따 몰아넣고"): 옛 위 '기타' 탭
const BAG_GROUPS: readonly [BagGroup, string][] = [['food', ITEM_CATEGORY_NAMES.food], ['medicine', MEDICINE_NAME], ['battle', BATTLE_ITEMS_NAME], ['sortie', SORTIE_NAME], ['engrave', ENGRAVE_GROUP_NAME], ['etc', '기타'], ['ticket', '입장권']]; // 출정품 칸 (GDD 241-D 5)
const itemsUi: { group: BagGroup; skinSub: SkinSubTab } = { group: 'food', skinSub: 'character' };
/** 가방 칸 하나가 드는 소모품 하위 탭 (나머지 null). 노력치 물건·설계도·제련석·각인석 = 'etc', 수련권 = 'ticket' (C.793) */
export function bagGroupOf(e: Pick<InventoryEntry, 'id' | 'category'>): BagGroup | null {
  if (e.category === 'food') return 'food';
  if (isEngraveId(e.id)) return 'engrave'; // 각인석 = 소모품 '각인' 칸 (C.796 — 옛 '기타' 탭)
  if (e.category === 'consumable') return consumableGroupOf(e.id);
  if (e.category === 'etc') return e.id === 'training-ticket' ? 'ticket' : 'etc';
  return null;
}
/** 소모품 '입장권' 하위 탭 카드 (C.793): 수련권 + 특수던전 입장권 3종(지금 트랙 장수 — 보기만, 쓰는 곳은 수련·특수던전) */
function ticketEntries(save: SaveData, faction: FactionConfig): InventoryEntry[] {
  const L = specialDungeonLabels(faction);
  const now = Date.now();
  const special = TICKET_KINDS.map((k) => ({ k, n: ticketsLeft(save.tower.tickets, k, now) })).filter((x) => x.n > 0)
    .map(({ k, n }): InventoryEntry => ({ id: `ticket-${k}`, category: 'etc', name: L.tickets[k], count: n, detail: `${L.name} ${L.tabs[k]} 입장 1번에 1장`, action: null, lock: null }));
  return [...inventoryOf(save, faction).filter((e) => bagGroupOf(e) === 'ticket'), ...special];
}

/** 카드 설명 한 줄 (C.146, 사용자 "i6"): 배지가 이미 말하는 "착용 중"·"보유"·"데리고 다니는 중"은 빼고, 스킨 카드는 꾸밈 분류 이름을 보인다 */
export function cardDetailOf(e: Pick<InventoryEntry, 'detail' | 'category' | 'cosmeticCategory' | 'brief'>): string {
  if (e.brief) return e.brief; // 음식·소모품은 짧은 효과 한 줄 (GDD 159장 25)
  // 캐릭터 스킨은 하위 탭이 이미 '캐릭터'라 카드마다 '스킨' 반복 줄을 뺀다 (GDD 100장 #61)
  if (e.category === 'skin' && (e.detail === '착용 중' || e.detail === '보유')) return e.cosmeticCategory && e.cosmeticCategory !== 'skin' ? categoryName(e.cosmeticCategory as CosmeticCategory) : '';
  return e.detail.replace(/^데리고 다니는 중 · /, '');
}
/** 카드 아래 동작 칩: 사용 · 착용/해제 · 데리고 가기/두고 가기 · 장착/강화 (없으면 undefined) */
export function actionChipOf(e: Pick<InventoryEntry, 'action' | 'gear'> & { lock?: string | null; battleSlot?: InventoryEntry['battleSlot']; sortie?: InventoryEntry['sortie'] }): string | undefined {
  if (e.gear) return e.gear.slot ? '해제·강화' : '장착·강화';
  if (e.sortie) return e.sortie.slots.length ? '칸에 넣음' : '칸에 넣기'; // 출정품 (GDD 241-D 5)
  // 전투에만 쓰는 소모품 (GDD 193장 9): 가방에서 [사용]은 없고 전투 소모품 칸에 넣는다
  if (e.action === null && e.battleSlot) return e.battleSlot.inSlot ? '칸에 넣음' : '칸에 넣기';
  switch (e.action) {
    // 지금 못 쓰면 '사용' 대신 쓰는 곳·이유 (GDD 176장 16: 방에서 회복 물건 카드가 '사용'인데 열면 꺼져 있었다)
    // 쓸 수 있으면 칩 없음 (C.648, 사용자 2026-12-05 "사용 왜 써놓은거임? 없어도 되지 않음?" — 카드를 누르면 상세 창 [사용])
    case 'use': return !e.lock ? undefined : e.lock === HEAL_ROOM_LOCK ? '모험 중' : '못 씀';
    case 'equip': return '착용';
    case 'unequip': return '해제';
    case 'take': return '데리고 가기';
    case 'leave': return '두고 가기';
    default: return undefined;
  }
}

/** 가방 스킨 탭 캐릭터 스킨 카드 그림 주소 (C.883 — 방에서 한가할 때 미리 디코드). 카드 그림과 같은 규칙 */
export function skinArtUrls(faction: FactionConfig, save: SaveData): string[] {
  const base = (import.meta as { env?: { BASE_URL?: string } }).env?.BASE_URL ?? '/';
  const out: string[] = [];
  for (const e of inventoryOf(save, faction)) {
    if (e.category !== 'skin') continue;
    const c = getCosmetic(e.id);
    if (c?.category !== 'skin' || !skinListed(c)) continue;
    const src = charArt(faction.id, artTierIndexOf(save), '', base, undefined, undefined, c.look).src;
    if (src) out.push(src);
  }
  return out;
}

function itemsTab(faction: FactionConfig, save: SaveData, changed: () => void, mode: 'items' | 'skin' | 'pet'): [HTMLElement, HTMLElement] {
  // 펫·스킨은 위쪽 탭이 따로 (C.149 · GDD 159장 24). 타일·장비도 위쪽 탭 (GDD 100장 #56 · 109장 4번)
  const all = inventoryOf(save, faction);
  // 스킨: 옛 기기 껍데기 색·견본·시험 기기는 빼고(GDD 99장 3, C.163), '기기' 하위 탭은 기본 + 가진 정식 기기 카드(누르면 장착)
  const listed = (e: InventoryEntry) => e.category !== 'skin' || skinListed(getCosmetic(e.id));
  const base = (import.meta as { env?: { BASE_URL?: string } }).env?.BASE_URL ?? '/';
  // 탭 숫자 = 그 탭의 카드(종류) 수 (C.146, 사용자 "i5": 이전에는 음식은 개수 합·스킨은 종류 수라 기준이 달랐다). 개수는 카드의 ×n
  const tabs = categoryTabs(BAG_GROUPS.map(([g, label]) => ({
    id: g, label, count: g === 'etc' ? ownedMaterials(save.shared.items).length + all.filter((e) => bagGroupOf(e) === 'etc').length : g === 'ticket' ? ticketEntries(save, faction).length : all.filter((e) => bagGroupOf(e) === g).length,
  })), itemsUi.group, (id) => {
    itemsUi.group = id as BagGroup;
    changed();
  }, '소모품 칸');
  const artOf = (e: InventoryEntry): HTMLElement => {
    // 장비 (GDD 91장 8번): 그림이 없으니 종류 아이콘 + 등급 색
    if (e.gear) return gearArt(e.gear.kind, e.gear.grade, e.gear.legend, e.gear.name, e.gear.opt);
    if (e.sortie) return sortieArt(e.id);
    if (e.category === 'tile') return iconArt(tileIconId(tileCss(getTile(e.id).kind)));
    if (e.category === 'pet') {
      return petCardArt(e.id, faction); // C.739: 칸에 맞춰 크게
    }
    if (e.category === 'skin') {
      const c = getCosmetic(e.id);
      if (c?.category === 'skin') {
        const src = charArt(faction.id, artTierIndexOf(save), '', base, undefined, undefined, c.look).src;
        return src ? imageArt(src) : iconArt('i-rare');
      }
      if (c && c.category !== 'device') return swatchArt(c.category, c.category === 'keyring' ? `var(--bha-cos-keyring-${keyringShapeOf(c, faction)}-body)` : `var(${cosmeticToken(c, ({ bar: 'line', shell: 'body', cut: 'line', room: 'line' } as Record<string, string>)[c.category] ?? '')})`, c.category === 'tint' ? `var(${cosmeticToken(c)})` : undefined);
      return iconArt('i-rare');
    }
    return bagArt(e.id, e.category); // 먹이 = 그림(있으면, C.741)·소모품·약 아이콘 = 보물 상자 바둑판과 같은 함수 (lootGrid.ts, C.629)
  };
  const rows = mode === 'pet' ? all.filter((e) => e.category === 'pet')
    : mode === 'skin' ? all.filter((e) => e.category === 'skin' && listed(e) && skinSubOf(e.cosmeticCategory) === itemsUi.skinSub)
    : all.filter((e) => bagGroupOf(e) === itemsUi.group);
  const devices = mode === 'skin' && itemsUi.skinSub === 'device' ? deviceCards(save, faction, changed) : null;
  // 카드는 쓰는 갈래에서만 만든다 (C.885 — 스킨 '캐릭터'·'펫' 하위 탭, 소모품 '기타'·'입장권'은 제 카드를 따로 그려 여기 카드를 버렸다: 스킨 탭 누름 약 −22ms@6배)
  const makeCards = (): HTMLElement[] => devices ?? rows.map((e) => itemCard({
    // 펫 카드 = 이름만, 그림 크게 (GDD 9-3 v6.297 · C.793 펫 탭 — 효과·강화는 눌러서 여는 펫 창)
    id: e.id, name: e.name, detail: e.category === 'pet' ? undefined : cardDetailOf(e), art: artOf(e),
    grade: e.gear?.grade ?? parseEngraveId(e.id)?.grade,
    badge: e.sortie?.slots.length ? `넣음 ×${e.count}` : e.gear ? (e.gear.slot ? (slotsForKind(e.gear.kind).length > 1 ? `장착 · ${gearSlotName(e.gear.slot, faction)}` : '장착') : undefined) : e.action === 'unequip' ? '착용 중' : e.action === 'leave' ? '동행 중' : e.category === 'pet' ? undefined : e.battleSlot?.inSlot ? `넣음 ×${e.count}` : e.category === 'consumable' ? `보유 ${e.count}` /* C.651: 소모품 = '보유 n' (상한 없음) */ : e.count > 1 || e.category !== 'skin' ? `×${e.count}` : undefined,
    // 전투 소모품 칸에 든 것 = 장비 칸에 낀 것과 같은 표시 (GDD 193장 9 — 장비 탭에 있던 '넣음' 카드가 이리로)
    state: e.action === 'unequip' || e.action === 'leave' || e.battleSlot?.inSlot || e.sortie?.slots.length ? 'worn' : e.lock ? 'locked' : undefined,
    foot: e.category === 'pet' ? undefined : actionChipOf(e), // 누르면 무엇을 하는지 (GDD 100장 #59)
    onClick: () => (e.sortie ? openSortie(save, e.id, changed) : openItem(faction, save, e, artOf(e), changed)),
  }));
  // 잠긴 칸 (GDD 243장 2): 전투 소모품 = 2단계(C.518) · 출정품 = 첫 환생 — 빈 칸이면 '상점에서 사면…' 대신 잠김 한 줄(자물쇠)만
  const gate = mode !== 'items' ? null : itemsUi.group === 'battle' ? 'battleItem' as const : itemsUi.group === 'sortie' ? 'sortie' as const : null;
  const lockedEmpty = gate !== null && !gateOpen(save, gate) && rows.length === 0; // 잠긴 분류는 소모품 탭뿐 — 카드 수 = 줄 수
  const empty = lockedEmpty ? '' : mode === 'skin' ? SKIN_SUB_EMPTY : mode === 'pet' ? '아직 펫이 없습니다. 첫 환생 선물·모험 바퀴 끝 보상·우라하라에게서 얻습니다.' : itemsUi.group === 'engrave' && mode === 'items' ? '가진 각인석이 없습니다. 강적·보스 드롭·우라하라에게서 얻습니다.' : '비어 있습니다. 상점에서 사면 여기에 들어옵니다.';
  const box = h('div', 'bha-stack bha-itembox');
  if (mode === 'items') box.append(tabs);
  if (mode === 'items' && itemsUi.group === 'sortie' && !lockedEmpty) box.append(sortieSlotsRow(faction, save, changed)); // 출정품 칸 2개 (GDD 241-D 5)
  if (mode === 'items' && itemsUi.group === 'engrave') box.append(engraveToolsRow(faction, save, changed)); // [각인 강화] [각인 합성] (C.796)
  if (mode === 'skin') {
    box.classList.add('bha-skinbox'); // C.677: 스킨 카드 = 3:4 세로, 그림이 카드 폭만큼 (shop.css .bha-skinbox)
    pixelFit(box); // 그림 = 정수 배율, 안 잘림
    // 스킨 하위 탭 (C.153, GDD 95장 A3): 상점과 같은 구분. 캐릭터 = 분류된 스킨 목록(C.440, GDD 5절 v6.044 — 가진 것·얻은 초월자, 테스트 모드 전부)
    const skins = all.filter((e) => e.category === 'skin' && listed(e));
    const test = isTestMode();
    const charCount = characterSkinEntries(faction.id, { test, owned: save.shared.cosmetics, dex: save.transcendentDex.map((x) => x.id) }).length;
    const petSkins = petSkinIds(save, faction);
    box.append(categoryTabs(SKIN_SUBTABS.map(([id, label]) => ({ id, label, count: id === 'device' ? deviceEntries(save, faction).length : id === 'character' ? charCount : id === 'pet' ? petSkins.length : skins.filter((e) => skinSubOf(e.cosmeticCategory) === id).length })), itemsUi.skinSub, (id) => { itemsUi.skinSub = id as SkinSubTab; changed(); }, '스킨 종류', true));
    if (itemsUi.skinSub === 'character') {
      box.classList.add('bha-skinpick');
      box.append(...characterSkinTab(faction, save, test, changed));
      return [box, h('div')];
    }
    // 펫 스킨 (GDD 5절 v6.377, C.650 — 사용자 2026-12-05 "스킨에 펫도 만들어. 일단 내가 가진 펫들은 스킨으로 다 쓸 수 있게"): 기본 + 가진 펫 그림 카드, 누르면 데리고 가는 펫 겉모습
    if (itemsUi.skinSub === 'pet') {
      box.dataset.petSkins = '';
      box.append(itemGrid(petSkinCards(save, faction, petSkins, changed), '아직 펫이 없습니다. 첫 환생 선물·모험 바퀴 끝 보상·우라하라에게서 얻습니다.'));
      return [box, h('div')];
    }
  }
  if (mode === 'items' && itemsUi.group === 'etc') { box.append(materialsGrid(faction, save, changed)); return [box, h('div')]; }
  if (mode === 'items' && itemsUi.group === 'ticket') { box.append(ticketsGrid(faction, save, changed)); return [box, h('div')]; }
  if (mode === 'pet') {
    const grid = itemGrid(makeCards(), empty);
    grid.classList.add('bha-itemgrid--equip'); // 장비 탭 카드와 같은 큰 그림 칸 (C.793)
    grid.dataset.petTab = '';
    box.append(grid);
    return [box, h('div')];
  }
  // 잠긴 분류(전투 소모품·출정품)는 카드 격자 자리 전체를 잠김 화면 공용으로 (C.675)
  box.append(lockedEmpty ? featureLockScreen(faction, gate!) : itemGrid(makeCards(), empty));
  return [box, h('div')];
}

/** 소모품 '각인' 칸 머리 줄 (C.796): [각인 강화] [각인 합성] — 각각 별도 창 */
function engraveToolsRow(faction: FactionConfig, save: SaveData, changed: () => void): HTMLElement {
  const row = h('div', 'bha-wpacts');
  row.dataset.engraveTools = '';
  const up = button({ label: '각인 강화', icon: 'i-plus', variant: 'primary', block: true, onClick: () => openEngraveEnhance(faction, save, changed) });
  up.dataset.act = 'engrave-enhance';
  const fuse = button({ label: '각인 합성', block: true, onClick: () => openEngraveFuse(faction, save, changed) });
  fuse.dataset.act = 'engrave-fuse-open';
  row.append(up, fuse);
  return row;
}

/** 노력치 물건·권 카드 그림 */
function etcArt(id: string): HTMLElement {
  const k = evItemOf(id)?.kind;
  return itemArtOr(id, k === 'traitReset' ? 'i-slot' : k === 'reset' || k === 'resetAll' ? 'i-return' : k === 'book' ? 'i-dex' : id.startsWith('ticket-') ? 'i-timer' : 'i-practice');
}

/** 소모품 '기타' 하위 탭 (C.793 — 옛 위 '기타' 탭, GDD 154장 1~4 · C.229): 노력치 물건·설계도·제련석·각인석 + 가진 재료 카드 격자. 누르면 상세 창 */
function materialsGrid(faction: FactionConfig, save: SaveData, changed: () => void): HTMLElement {
  const etc = inventoryOf(save, faction).filter((e) => bagGroupOf(e) === 'etc').map((e) =>
    itemCard({ id: e.id, name: e.name, detail: e.brief ?? e.detail, art: etcArt(e.id), badge: `×${e.count}`, state: e.lock ? 'locked' : undefined, onClick: () => openItem(faction, save, e, etcArt(e.id), changed) }));
  const cards = ownedMaterials(save.shared.items).map(({ def, count }) => {
    const art = () => itemArtOr(def.id, def.icon); // 재료 그림 파일이 있으면 그림 (C.828)
    return itemCard({
      id: def.id, name: def.name, detail: MATERIAL_DESC, art: art(), badge: `×${count}`,
      onClick: () => itemDialog({ id: def.id, heading: '재료', name: def.name, desc: materialDesc(def), art: art(), have: `보유 ${count}`, actions: [] }),
    });
  });
  const grid = itemGrid([...etc, ...cards], MATERIALS_EMPTY);
  grid.dataset.materials = '';
  return grid;
}

/** 소모품 '입장권' 하위 탭 (C.793): 수련권 + 특수던전 입장권 — 보기만(상세 창 행동 없음) */
function ticketsGrid(faction: FactionConfig, save: SaveData, changed: () => void): HTMLElement {
  const grid = itemGrid(ticketEntries(save, faction).map((e) =>
    itemCard({ id: e.id, name: e.name, detail: e.brief ?? '', art: etcArt(e.id), badge: `×${e.count}`, onClick: () => openItem(faction, save, e, etcArt(e.id), changed) })), '가진 입장권이 없습니다.');
  grid.dataset.tickets = '';
  return grid;
}

/** 상태 화면의 장비 바로가기 한 줄 (GDD 108장 1번 · 109장 4번): [가방 · 장비] 버튼(가방 장비 탭) + 장비 합산 능력치 숫자 */
function gearShortcut(faction: FactionConfig, save: SaveData, onGear: () => void): HTMLElement {
  const c = loadoutCarry(save);
  const sum = c ? [
    ...STAT_IDS.filter((k) => c.stats[k]).map((k) => `${statName(k, faction.id)} +${c.stats[k]}`),
    ...(c.crit > 0 ? [`치명 +${Math.round(c.crit * 1000) / 10}%`] : []),
  ].join(' · ') : '';
  const row = h('div', 'bha-row bha-gearshortcut');
  row.dataset.gear = '';
  const btn = button({ label: `${roomOf(faction).props.chest} · ${equipTitle(faction)}`, icon: 'i-attack', size: 'small', onClick: onGear });
  btn.dataset.act = 'gear-screen';
  // 장비 합계 줄은 낀 장비가 있을 때만 (C.673, GDD 14-6 v6.400 — 옛 '장비 없음' 안내 줄 삭제). 버튼은 그대로
  row.append(btn);
  if (sum) row.append(h('span', 'bha-small', `장비 합계: ${sum}`));
  return row;
}

/**
 * 아이템 쓰기 연출 (GDD 132장 3 · 201장): 상태창이 가려진 가방 화면이라 머리 위 상태창(같은 박스 + 발밑 체력 막대)을 잠깐 띄워
 * 오른 값이 0.8초 동안 차오르게 한다(회복 수치 글자 없음). 바뀐 값이 없으면(구급상자 등) false — 부르는 쪽이 예전처럼 알림 띠
 */
function useFx(faction: FactionConfig, save: SaveData, e: InventoryEntry, itemArt: HTMLElement, before: GaugeShown): boolean {
  const to = nestShown(save.nest, homeHp(save).fraction);
  const from = riseFrom(before, to);
  // 바뀐 값(오름·내림 — 광기 내림 약 등)이 있으면 상태창을 띄워 그 막대·아이콘만 깜빡임 (GDD 208장 3·4). 오른 값만 차오른다.
  // 상태창 창 제목('…을(를) 썼다')이 알림 띠와 같은 말이고 자리(화면 위 가운데)도 같아 겹치므로, 창을 띄우면 띠는 없다. 바뀐 값이 없으면(구급상자 등) 아무것도 안 띄운다 (GDD 233장 5)
  const blink = changedKeys(before, to);
  if (!from && blink.length === 0) return false;
  const src = roomCharArt(roomOf(faction, save.wear.talk), faction.id, artTierIndexOf(save), artSkinOf(save)).src;
  statusFillFx({ title: fixParticles(`${e.name}을(를) 썼습니다`), art: src ? imageArt(src) : (itemArt.cloneNode(true) as HTMLElement), chips: () => statusChips(save.nest, faction), from: from ?? to, to, maxHp: homeMaxHp(save), owner: save.nest, blink, note: changeItems(before, to, faction, blink) }); // 바뀐 값 칩 (GDD 209장)
  return true;
}

/** 보관함 카드 상세 창: 쓰기·장착·해제 (GDD 86장 5번) */
function openItem(faction: FactionConfig, save: SaveData, e: InventoryEntry, art: HTMLElement, changed: () => void): void {
  if (e.gear) return openGear(faction, save, e.id, changed);
  if (e.category === 'pet') return openPet(faction, save, e.id, changed); // 펫 = 상세 + 강화 한 창 (C.793)
  const actions: Parameters<typeof itemDialog>[0]['actions'] = [];
  let close: () => void = () => {};
  if (e.action === 'use') {
    actions.push({
      key: 'use', label: () => '사용', disabled: e.lock !== null,
      onClick: () => {
        close();
        if (isEvItem(e.id)) return void evItemDialog(faction, save, e.id, changed); // 노력치 초기화권·책 = 사용 창 (GDD 8-1 v6.266, C.582)
        const before = nestShown(save.nest, homeHp(save).fraction);
        const r = useInventoryItem(save, faction, e.id);
        // 오른 값이 있으면 상태창 차오름만 (GDD 201장 2: 회복 수치 알림 없음). '사용' 확인 알림은 뺐다 (GDD 233장 5) — 뱉음·못 씀만 알림 띠 (233장 6)
        // 상태이상을 풀었을 때만 알림 한 줄 '○○이(가) 풀렸다' (GDD 234장 1) — 상태창(차오름)이 같은 자리에 뜨면 겹치지 않게 띠만
        if (r.ok && r.cured?.length) showToast({ eyebrow: '가방', title: fixParticles(`${r.cured.join('·')}이(가) 풀렸습니다`) }, 0, 2400);
        else if (r.ok && r.overfed) showToast({ eyebrow: '가방', title: overfedToastTitle() }, 0, 3200); // 과식 (C.915, GDD 3-5 v6.631)
        else if (r.ok) useFx(faction, save, e, art, before);
        else showToast({ eyebrow: '가방', title: '쓸 수 없습니다', meta: r.reason }, 0, 2400);
        if (r.ok) changed();
      },
    });
  } else if (e.action === 'take' || e.action === 'leave') {
    const on = e.action === 'take';
    actions.push({
      key: on ? 'take' : 'leave', label: () => (on ? '데리고 가기' : '두고 가기'), variant: on ? 'primary' : 'ghost', disabled: e.lock !== null,
      onClick: () => {
        close();
        if (!on && save.shared.pets.active2 === e.id ? choosePet2(save, null) : choosePet(save, on ? e.id : null)) changed(); // 데리고 다님·두고 감 알림은 뺐다 (GDD 233장 5) · 2번째 칸(C.506)
      },
    });
  } else if (e.action === 'equip' || e.action === 'unequip') {
    const on = e.action === 'equip';
    actions.push({
      key: on ? 'equip' : 'unequip', label: () => (on ? '장착' : '해제'), variant: on ? 'primary' : 'ghost',
      onClick: () => {
        close();
        if (on ? equipInventoryItem(save, e.id) : unequipInventoryItem(save, e.id)) changed();
      },
    });
  }
  // 전투 소모품 칸 넣기·빼기 (GDD 193장 9 — 장비 탭 '전투 소모품' 분류를 없애고 여기 한 곳에서): 원정 중에는 못 바꾼다(장비와 같이)
  if (e.battleSlot) {
    const slot = battleSlotName(faction);
    const inSlot = e.battleSlot.inSlot;
    const lock = save.activeExpedition != null ? '모험 중에는 바꿀 수 없습니다' : null;
    actions.push({
      key: inSlot ? 'battle-out' : 'battle-in', label: () => (inSlot ? `${slot} 칸에서 빼기` : `${slot} 칸에 넣기`), variant: inSlot ? 'ghost' : actions.length > 0 ? undefined : 'primary', disabled: lock !== null,
      note: lock ?? undefined,
      onClick: () => {
        close();
        if (setBattleItem(save, inSlot ? null : e.id)) changed(); // 넣음·뺌 알림은 뺐다 (GDD 233장 5)
      },
    });
  }
  close = itemDialog({
    // 상세 창은 자세한 수치(detail), 목록 칸만 짧은 한 줄(brief) — GDD 159장 25. 머리 = 소모품 칸 이름(음식·약·전투 소모품)
    id: e.id, heading: BAG_GROUPS.find(([g]) => g === bagGroupOf(e))?.[1] ?? ITEM_CATEGORY_NAMES[e.category], name: e.name, desc: '', flavor: e.flavor, effects: detailLines(e), art, have: `보유 ${e.count}`,
    tag: getCosmetic(e.id)?.category === 'skin' ? '미리보기' : undefined, lock: e.lock, actions,
  });
}

/** 상세 창 효과 목록 (C.815 — 줄마다 하나, '·' 로 잇지 않음): 먹이 = 효과마다 한 줄, 그 밖 = 상세 글의 줄 그대로 */
function detailLines(e: InventoryEntry): string[] {
  const text = cardDetailOf({ ...e, brief: undefined });
  return (e.category === 'food' ? text.split(' · ') : text.split('\n')).map((t) => t.trim()).filter(Boolean);
}

/** 4단계 특성 조건 한 줄 (GDD 8-6): 둥지 값으로 지금 켜짐/꺼짐, 전투 안에서만 정해지는 조건(체력·해방 중)은 '전투 중' */
function traitCondLine(cond: TraitCond, save: SaveData): HTMLElement {
  const n = save.nest;
  const on = traitCondOn(cond, { bond: n.bond ?? 0, condition: n.condition, fullness: BALANCE.provisional.expedition.hungerMax - n.hunger, risk: n.risk });
  const el = h('span', 'bha-small', ` · ${traitCondLabel(cond)}: ${on === null ? '전투 중' : on ? '켜짐' : '꺼짐'}`);
  el.dataset.traitCond = on === null ? 'battle' : on ? 'on' : 'off';
  return el;
}

/** 특성 칸 묶음 (GDD 126-1 수정 → 147~149장, C.226 · 150장 5, C.227): 진화 특성은 보기 전용(받으면 영구), 탈착 특성(특성 상점) 칸에만 [빼기],
 *  빈 칸에는 가진 탈착 특성이 있으면 [끼우기](고르기 창). 원정 중에는 잠금(버튼 흐림 + 이유 한 줄). 바꾸면 changed()(저장 + 다시 그림) */
function abilitySlotsBlock(faction: FactionConfig, save: SaveData, changed: () => void): HTMLElement {
  const evo = save.evolution;
  const box = h('div', 'bha-stack bha-stack--tight');
  box.dataset.abilitySlots = '';
  const l = evo.abilities!;
  const det = detachedOf(l);
  const used = l.equipped.length + det.length;
  const head = h('p', 'bha-small');
  head.append(h('b', '', `특성 칸 ${used}/${l.slots}`)); // 설명 덧붙임 삭제 (C.671, 사용자 2026-12-07 "지워; 저게 왜필요해")
  box.append(head);
  const locked = save.activeExpedition ? TRAIT_LOCKED_IN_RUN : null;
  const spare = save.shared.traits.filter((id) => !det.includes(id));
  const shop = marketOf(faction).props.traitShop;
  for (let i = 0; i < l.slots; i++) {
    const p = h('p', 'bha-faint');
    p.dataset.abilitySlot = String(i);
    const id = l.equipped[i];
    const dId = id ? undefined : det[i - l.equipped.length];
    if (id) {
      const line = abilityIdLine(id, l.owned[id] ?? 1, combatFactionIdOf(save)); // 특성 이름 = 전투 기반 종족 표기 (C.436)
      if (line) {
        p.append(h('b', '', `${i + 1}칸 · ${line.name}`));
        // 4단계 특성 풀 (GDD 8-6, 코딩381): 히든이면 작은 '히든' 표시 · 조건부면 지금 켜짐/꺼짐 한 줄
        if (line.hidden) { const tag = h('span', 'bha-chip bha-chip--rare', '히든'); tag.dataset.traitHidden = ''; p.append(' ', tag); }
        p.append(` — ${line.description}`, id === l.pending ? ' · 4단계 진화 때 바뀝니다' : '');
        if (line.cond) p.append(traitCondLine(line.cond, save));
      }
      else p.append(`${i + 1}칸 · 비어 있음`);
    } else if (dId) {
      const t = getDetachTrait(dId);
      p.dataset.detach = dId;
      p.append(h('b', '', `${i + 1}칸 · ${t?.name ?? dId}`), ` — ${t ? detachEffectText(t) : ''} · ${shop}`, ' ');
      const out = button({ label: '빼기', size: 'small', disabled: locked !== null, onClick: () => { if (unequipTrait(save, dId)) changed(); } });
      out.dataset.act = 'detach-out';
      p.append(out);
    } else {
      p.append(`${i + 1}칸 · 비어 있음`);
      if (spare.length > 0) {
        p.append(' ');
        const put = button({ label: '끼우기', size: 'small', disabled: locked !== null, onClick: () => pickDialog({
          title: '탈착 특성 끼우기',
          body: `${i + 1}칸에 끼울 특성을 고르세요.`,
          options: spare.map((sid) => {
            const t = getDetachTrait(sid)!;
            return { key: sid, label: `${t.name} · ${detachEffectText(t)}`, onPick: () => { if (equipTrait(save, sid)) changed(); } };
          }),
        }) });
        put.dataset.act = 'detach-in';
        p.append(put);
      }
    }
    box.append(p);
  }
  if (locked && (det.length > 0 || spare.length > 0)) box.append(h('p', 'bha-faint', `탈착 특성: ${locked}`));
  return box;
}

/** 상태 화면 특성 줄: 진화체가 있으면 성향(비었으면 생략) + 속성·전용, 1단계면 null (C.93) */
export function statusAbilityLines(evo: EvolutionState, factionId: string): AbilityLine[] | null {
  return evo.formId ? evolutionAbilityLines(evo, factionId) : null;
}

/** 펫 스킨으로 쓸 수 있는 펫 = 이 종족 펫 목록 안의 가진 펫 (GDD 5절 v6.377) */
function petSkinIds(save: SaveData, faction: FactionConfig): string[] {
  return PET_IDS.filter((id) => faction.pets.includes(id) && !!save.shared.pets.owned[id]);
}

/** 펫 스킨 카드: '기본(그 펫 그대로)' + 가진 펫마다. 누르면 그 그림을 1번째 칸 펫 겉모습으로 (능력은 그대로) */
function petSkinCards(save: SaveData, faction: FactionConfig, ids: string[], changed: () => void): HTMLElement[] {
  const ps = save.shared.pets;
  const lock = save.activeExpedition != null ? '모험 중에는 바꿀 수 없습니다' : null;
  const pick = (id: string | null) => {
    if (lock) return showToast({ eyebrow: '펫 스킨', title: lock }, 0, 2400);
    if (choosePetSkin(save, id)) changed();
  };
  const art = (id: string) => petCardArt(id, faction); // C.739
  const activeName = ps.active ? petName(ps.active, faction) : null;
  const base = itemCard({
    id: 'pet-skin-none', name: activeName ? `기본 · ${activeName}` : '기본', // C.677: 카드 = 그림 + 이름 한 줄 (설명 줄 없음)
    art: ps.active ? art(ps.active) : iconArt('i-care-pet'), badge: ps.skin === null ? '착용 중' : undefined, state: ps.skin === null ? 'worn' : undefined,
    onClick: () => pick(null),
  });
  if (ids.length === 0) return [];
  return [base, ...ids.map((id) => itemCard({
    id: `pet-skin-${id}`, name: petName(id, faction), art: art(id),
    badge: ps.skin === id ? '착용 중' : undefined, state: ps.skin === id ? 'worn' : undefined,
    onClick: () => pick(id),
  }))];
}
