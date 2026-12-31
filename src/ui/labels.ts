// 전투 화면 텍스트: 전부 종족 설정(FactionConfig)에서 읽는다. 종족 id 로 분기하지 않는다.
import { numText } from '../numText';
import type { TerrainTileDef, TileEvent } from '../data/schema';
import type { EndReason, VariantMods } from '../engine/expedition';
import { BALANCE } from '../config/balance';
import { BLOCK_WORDS, familyOf, type BlockRole, type FactionConfig } from '../engine/faction';
import { elementName } from '../data/elements';
import type { SkillRole } from '../data/schema';
import type { CombatParams } from '../engine/combat';
import { fixParticles } from '../engine/josa';
import { formRelease, tryGetForm } from '../data/evolution';
import { hasUniqueLiberation } from '../engine/evolution';
import { FACTIONS } from '../data/factions';
import { HOGYOKU_MATERIAL_NAMES } from '../data/hogyoku';

export { BLOCK_WORDS };

const TV = BALANCE.provisional.tileVariants;

export interface BattleLabels {
  /** 블록 역할 이름 (공격/막기/회복) */
  role: Record<BlockRole, string>;
  skillBlock: string;
  /** 해방 (GDD 83장): 종족 설정 liberation 중 지금 단계의 이름·컷인·풀릴 때 문구 (저장형 필살기는 C.134 에 삭제) */
  liberation: LiberationLabels;
  /** 공허 블록 표시 이름 (v5.4 `공허`) */
  voidBlock: string;
  chain: string;
  /** 공격 계열 이름·약어·단계 기술 이름 (GDD 17-3, 종족 설정 families) */
  families: FactionConfig['families'];
  riskGauge: string;
  defeatState: string;
  huntingGround: string;
  factionName: string;
  /** 상성 문구 (GDD 20-2) */
  matchupText: FactionConfig['matchupText'];
}

/** 해방 표시 (GDD 83장): unique = 고유 효과가 있는 단계(레스렉시온/만해) */
export interface LiberationLabels {
  name: string;
  cutin: string;
  endText: string;
  unique: boolean;
}

/** 해방 이름·문구 (GDD 83장 → 126장 3, C.220): 아란칼화 / 만해 구상화 전은 영력 해방, 깬 뒤(unique)는 종족 이름(레스렉시온/만해) */
export function liberationLabels(f: Pick<FactionConfig, 'liberation'>, unique: boolean, formCutin: string | null = null): LiberationLabels {
  const lb = f.liberation;
  // GDD 198장: 고유 해방 컷인 = 진화체 이름으로 채운 틀(호로 '언령, 레스렉시온 이름!' / 사신 '만해 — 만해 이름!'), 없으면 종족 기본 cutin
  return unique
    ? { name: lb.name, cutin: formCutin ?? lb.cutin, endText: lb.endText, unique: true }
    : { name: lb.baseName, cutin: lb.baseCutin, endText: lb.baseEndText, unique: false };
}

/** 이 진화체가 깨면 고유 해방을 얻나 (진화체 데이터로만 판정) */
const releasable = (f: Pick<FactionConfig, 'id'>, formId: string | null | undefined): boolean => hasUniqueLiberation({ ascended: true, formId: formId ?? null }, f.id);

/** 아란칼화 / 만해 구상화 안내·완료 글 (C.1007): 고유 해방이 없는 진화체면 종족 설정 ascension.noRelease 의 글. card = 수련장 카드 한 줄 */
export function ascensionTexts(f: FactionConfig, formId: string | null | undefined): { desc: string; card: string; complete: readonly string[] } {
  const A = f.ascension;
  if (!releasable(f, formId)) return { desc: A.noRelease.desc, card: A.noRelease.desc, complete: A.noRelease.completeText };
  return { desc: A.desc, card: f.training.hall?.ascendDesc ?? A.desc, complete: A.completeText };
}

/** 도전 설명 창 (GDD 8-5, C.1008): 목표 / 체력 / 소모품 세 줄 */
export function ascensionIntroLines(f: FactionConfig): string[] {
  const T = BALANCE.provisional.ascension.trial;
  return [
    f.ascension.trial.intro.replace('{n}', String(T.spots)),
    `체력은 도전이 끝날 때까지 이어지고, 가짜를 이기면 ${Math.round(T.healFraction * 100)}% 회복합니다.`,
    `소모품은 모두 합쳐 ${T.items}번 쓸 수 있습니다.`,
  ];
}
export function ascensionIntro(f: FactionConfig): HTMLElement {
  const box = document.createElement('div');
  box.className = 'bha-trial-intro';
  for (const l of ascensionIntroLines(f)) {
    const p = document.createElement('p');
    p.textContent = l;
    box.append(p);
  }
  return box;
}

/** 아란칼화 / 만해 구상화를 깬 뒤 한 줄 (GDD 198장): "레스렉시온 '마르티요'을(를) 쓸 수 있다." — 진화체 이름이 없으면 종족 이름만,
 *  그 진화체에 고유 해방이 없으면 빈 글 (ascensionTexts 의 글이 대신 말한다, C.1007) */
export function ascensionUnlockText(f: FactionConfig, formId: string | null | undefined): string {
  const lb = f.liberation;
  const form = formId ? tryGetForm(formId) : undefined;
  if (!releasable(f, formId)) return '';
  const named = lb.formKey ? formRelease(form, f.id)?.[lb.formKey] : undefined;
  return fixParticles(named ? `${lb.name} '${named}'을(를) 쓸 수 있습니다.` : `${lb.name}을(를) 쓸 수 있습니다.`);
}

export function battleLabels(f: FactionConfig, _tierIndex = 0, liberationUnique = false, formCutin: string | null = null): BattleLabels {
  return {
    role: { ...f.roleNames },
    skillBlock: f.skillBlockName,
    liberation: liberationLabels(f, liberationUnique, formCutin),
    voidBlock: BLOCK_WORDS.void,
    chain: f.chainName,
    families: f.families,
    riskGauge: f.riskGaugeName,
    defeatState: f.defeatStateName,
    huntingGround: f.huntingGroundName,
    factionName: f.name,
    matchupText: { ...f.matchupText },
  };
}

/** 계열 단계 기술 이름 (계열·단계가 없으면 null): 예 호로 탄 계열 2단계 = "세로" */
export function familySkillName(labels: Pick<BattleLabels, 'families'>, familyId: string | null | undefined, chain: number): string | null {
  if (!familyId) return null;
  return familyOf(labels, familyId)?.tiers[chain - 1]?.name ?? null;
}

/** 계열 한 글자 약어 (없으면 undefined) */
export function familyAbbr(labels: Pick<BattleLabels, 'families'>, familyId: string | null | undefined): string | undefined {
  return familyId ? familyOf(labels, familyId)?.abbr : undefined;
}

/** 블록 이름에 쓰는 속성 이름: 괄호 한자 표기는 뺀다 (예 옛 허(虛) → 허 — 지금 속성 이름에는 괄호가 없다) */
export function blockElementName(elementId: string, factionId: string): string {
  return elementName(elementId, factionId).replace(/\s*\([^)]*\)/g, '').trim();
}

/**
 * 스킬 블록 표시 이름 (GDD 84장 4번, C.138): 공격 = 계열 약어만(조·탄·교 / 참·권·귀), 막기·회복 = `막기`·`회복`.
 * 속성은 이름에 넣지 않고 색으로만 보인다(79장). 계열 약어는 종족 설정 families 에서 읽는다. 공격인데 계열이 없으면 null
 */
export function skillBlockLabel(labels: Pick<BattleLabels, 'families'>, family: string | null | undefined, role: SkillRole | null): string | null {
  return role === 'guard' ? BLOCK_WORDS.guard : role === 'heal' ? BLOCK_WORDS.heal : familyAbbr(labels, family) ?? null;
}

/** 옛 해방 블록 표시 이름 (GDD 22-5 `속성_해방`, C.134 부터 생기지 않는다 — 옛 기록 표시용): 내 캐릭터 속성. 속성을 모르면 `해방` */
export function liberationBlockLabel(factionId: string, element: string | null | undefined): string {
  return element ? `${blockElementName(element, factionId)}_${BLOCK_WORDS.liberation}` : BLOCK_WORDS.liberation;
}

/** 해방 설명 한 줄 (GDD 95장 B2 ③·106장 4 확정): 게이지가 무엇으로 차는지 + 해방 중 블록이 빠르게 나옴(평소 출현표 그대로) */
export function liberationHint(): string {
  return '블록·주고받은 피해로 찹니다 · 해방 중 블록이 빠르게 나옵니다';
}

/** 흡수 행동 이름 = 종족 설정 absorbActionName(호로 '포식', 사신 '정화 흡수', GDD 222장 7). 종족을 모르면 엔진 낱말 '흡수' */
export function absorbWord(factionId = ''): string {
  return FACTIONS.find((f) => f.id === factionId)?.absorbActionName ?? '흡수';
}

/** 지형 타일 효과 설명: 효과 종류는 엔진, 흡수 낱말만 종족 설정(222장 7) */
export function tileHint(t: TerrainTileDef, factionId = ''): string {
  const e = t.effect;
  let base: string;
  const T = BALANCE.provisional.tiles;
  if (e.type === 'spawn' && e.hunter) base = `강적보다 센 사냥꾼 1마리 (체력 ×${T.hunter.hpMult}·공격 ×${T.hunter.attackMult}) · 이기면 ${absorbWord(factionId)} 후보 ×${T.hunter.absorbCandidateMult}`;
  else if (e.type === 'spawn' && e.mirror) return `내 능력치를 따라 한 적 1마리 · 이기면 골드 ×${T.mirror.goldMult[t.upgradeOf ? 1 : 0]}`;
  else if (e.type === 'spawn') base = e.enemyClass === 'elite' ? '강적 출현 + 좋은 보상' : '약한 적 출현';
  else if (e.type === 'rest' && e.spring) base = `회복 없음 · ${gaugeName(factionId)} −${T.spring.riskRelief * (t.upgradeOf ? (TV.upgrade[t.kind] as VariantMods).restMult ?? 1 : 1)} · 시간 소모`;
  // 휴식 칸 (GDD 210장 1, C.355): 배부름·컨디션·체력 = 최대치의 15% (바퀴마다 줄어듦), 리스크 내림 없음
  else if (e.type === 'rest') base = `배부름·컨디션·체력 ${Math.round(BALANCE.provisional.expedition.restRecover.base * 100)}% 회복(바퀴마다 줄어듦) · 시간 소모`;
  else if (e.type === 'event') return eventHint(e.event, factionId, t.upgradeOf !== undefined);
  else if (e.type === 'echo') return '바로 앞 칸 타일의 효과를 한 번 더 · 앞 칸이 빈 칸·메아리면 효과 없음';
  else {
    base = {
      reshuffle: '전투 중 블록 바 순서가 주기적으로 섞임', // 명사형 (C.726 GDD 14-6)
      power: '전투 공격 위력 ×1.3',
      shield: '전투에서 받는 피해 ↓',
      void: '전투 폭주 블록 ↑',
      training: `약한 적 · 이기면 노력치 +${T.training.ev} (그 적의 능력치 하나, 상한 안)`,
    }[e.preset];
  }
  return t.upgradeOf ? `${base} · 상위: ${variantModsText(TV.upgrade[t.kind] as VariantMods, factionId).join(' · ')}` : base;
}

/** 그 종족의 게이지 이름 (종족을 모르면 공통 말) */
const gaugeName = (factionId: string): string => FACTIONS.find((f) => f.id === factionId)?.riskGaugeName ?? '리스크';

/** 토벌전 도중 [귀환] 확인 글 */
export const RAID_RETURN_TEXT = '보상이 없고, 쓴 입장권은 돌아오지 않습니다.';

/** 이벤트 타일 한 줄 설명 (GDD 25-5 ③, 수치는 BALANCE 에서) */
export function eventHint(ev: TileEvent, factionId = '', up = false): string {
  const E = TV.events;
  const v = (pair: readonly [number, number]): number => pair[up ? 1 : 0]; // 상위("+") 방 값
  const pc = (n: number): string => `${Math.round(n * 100)}%`;
  return {
    merchant: '골드로 음식·타일 1개', // 사라짐 설명 삭제 (C.720 — 검수 1208 #9)
    altar: `${gaugeName(factionId)} +${E.altar.risk} 대신 장착 블록 하나 위력 +${Math.round(E.altar.traitPower * 100)}% (이번 모험) · 한 번`,
    treasure: `희귀 음식 1개 또는 골드 ${numText(E.treasure.gold[0])}~${numText(E.treasure.gold[1])} · 한 번`,
    trap: `다음 전투 시작 체력 −${Math.round((1 - E.trap.startHpFraction) * 100)}%, 이기면 보상 ×${E.trap.rewardMult} · 한 번`,
    crossroads: `둘 중 하나: 다음 전투 보호막 ${Math.round(E.crossroads.shield * 100)}% / 골드 ${numText(E.crossroads.gold)} 이상 · 한 번`,
    // 특수 방 (C.995)
    gamble: `골드를 걸고 ${pc(v(E.gamble.win))} 확률로 2배, 지면 잃음`,
    forge: `장비 능력치 +${pc(v(E.forge.gear))} (이번 모험)`,
    curse: `체력 ${pc(v(E.curse.hp))} 바치기 · 피해 +${pc(v(E.curse.power))} (이번 모험)`,
    shortcut: `다음 일반 전투 ${v(E.shortcut.skip)}번을 싸우지 않고 지나감`,
    blockspring: `다음 전투 시작 블록 +${v(E.blockspring.blocks)}`,
    statue: `고른 능력치의 노력치 +${v(E.statue.ev)}`,
    riddle: `문 셋 중 하나: 골드 / 체력 ${pc(v(E.riddle.heal))} 회복 / 함정(체력 −${pc(v(E.riddle.trap))})`,
    ore: `장비 재료 ${v(E.ore.count)}개`,
    seal: `다음 전투 ${E.seal.fights}번 블록 칸 −${E.seal.tray}, 대신 골드 ×${v(E.seal.gold)}`,
  }[ev];
}

const pct = (k: number) => `${k >= 1 ? '+' : '−'}${Math.round(Math.abs(k - 1) * 100)}%`;

/** 효과 묶음(시너지·바퀴 변이·상위 타일) → 짧은 문구 목록 (수치는 BALANCE 에서, 종족 무관) */
export function variantModsText(m: VariantMods, factionId = ''): string[] {
  const out: string[] = [];
  if (m.enemyFirstStrike) out.push('적이 먼저 공격');
  if (m.extraBattle) out.push('일반 적 2연전');
  if (m.rewardMult !== undefined) out.push(`보상 ×${m.rewardMult}`);
  if (m.goldMult !== undefined) out.push(m.goldMult >= 1 ? `골드 ×${m.goldMult}` : `골드 ${pct(m.goldMult)}`);
  if (m.foodMult !== undefined) out.push(`음식 드롭 ×${m.foodMult}`);
  if (m.foodChanceBonus) out.push(`음식 드롭 +${Math.round(m.foodChanceBonus * 100)}%p`);
  if (m.enemyAttackMult !== undefined) out.push(`적 공격 ${pct(m.enemyAttackMult)}`);
  if (m.enemyHpMult !== undefined) out.push(`적 체력 ${pct(m.enemyHpMult)}`);
  if (m.eliteHpMult !== undefined) out.push(`강적 체력 ${pct(m.eliteHpMult)}`);
  if (m.voidMult !== undefined) out.push(`폭주 블록 ×${m.voidMult}`);
  if (m.voidBonus) out.push('폭주 블록 ↑');
  if (m.elementBias) out.push(`${elementName(m.elementBias, factionId)} 속성 적 ↑`);
  if (m.absorbBonus) out.push(`${absorbWord(factionId)} 후보 +${m.absorbBonus}`);
  if (m.restMult !== undefined) out.push(`휴식 회복 ×${m.restMult}`);
  if (m.nextShield) out.push(`다음 전투 보호막 ${Math.round(m.nextShield * 100)}%`);
  if (m.riskOnce) out.push(`${gaugeName(factionId)} ${m.riskOnce > 0 ? '+' : '−'}${Math.abs(m.riskOnce)}`);
  if (m.hungerMult !== undefined) out.push(`배고파지는 속도 ×${m.hungerMult}`);
  if (m.eliteSoulBonus) out.push(`강적 처치 ${HOGYOKU_MATERIAL_NAMES.soul} +${m.eliteSoulBonus}`);
  if (m.envMult !== undefined) out.push(`효과 ×${m.envMult}`);
  return out;
}

/** 원정이 끝난 이유 문구 */
export function endReasonText(reason: EndReason, f: FactionConfig, died = false): string {
  // 빈사 중에 지거나 쓰러져 사망했으면 (GDD 3-6 v6.149): '빈사로 돌아왔다' 대신 사망 안내 (C.511 점검C)
  if (died && (reason === 'battle-lost' || reason === 'exhausted')) {
    const head = reason === 'battle-lost' ? `전투에서 졌습니다(${f.defeatStateName}).` : fixParticles(`${f.fullnessName}이(가) 바닥나 쓰러졌습니다.`);
    return `${head} 빈사 중이라 버티지 못하고 숨이 끊어졌습니다 — ${f.nestName}에서 [부활]해야 다시 움직입니다. 마지막 바퀴에서 얻은 것을 잃었습니다.`;
  }
  return {
    returned: `출발 칸에서 ${f.nestName}에 귀환했습니다.`,
    'forced-max-laps': '최대 바퀴를 채워 귀환했습니다.',
    // C.175 (GDD 102-3·102장 수정): 원정 패배 = 빈사(이미 빈사였으면 사망) — 남은 시간 안에 구급상자
    'battle-lost': `전투에서 졌습니다(${f.defeatStateName}). 빈사 상태로 ${f.nestName}에 돌아왔습니다 — 시간 안에 구급상자를 써야 삽니다. 마지막 바퀴에서 얻은 것을 잃었습니다.`,
    exhausted: fixParticles(`${f.fullnessName}이(가) 바닥나 쓰러졌습니다. 빈사 상태로 ${f.nestName}에 돌아왔습니다 — 시간 안에 구급상자를 써야 삽니다. 마지막 바퀴에서 얻은 것을 잃었습니다.`),
    'tutorial-clear': `첫 모험을 마치고 ${f.nestName}에 돌아왔습니다.`,
    'raid-clear': '토벌 작전을 마쳤습니다.', // C.566 토벌전 (결과는 특수던전 결과 화면이 보여 준다)
    'map-clear': `지도 끝의 보스를 쓰러뜨리고 ${f.nestName}에 귀환했습니다.`, // C.593 갈래 지도 (GDD 6-17)
    abort: `모험 도중 ${f.nestName}에 귀환했습니다. 이번 바퀴 완주 보상은 없습니다.`,
    // C.311 (GDD 192장 1): 나간 뒤 시한 초과·새 패치 — 패배와 같은 정산 (결과 화면 없이 방 안내 한 줄로 끝나지만 기록 표시용)
    // C.767 (GDD 6-18): 무한 모험 전투 시간 초과 = 모험 실패 — 빈사 아님, 체력 그대로, 이번 모험 보상 전부 없음
    'time-over': `전투 시간 제한(${BALANCE.provisional.battleTimeFail.seconds / 60}분)을 넘겨 모험에 실패했습니다. 체력은 그대로 ${f.nestName}에 돌아왔습니다 — 이번 모험의 보상은 하나도 받지 못합니다.`,
    abandoned: `모험을 이어 가지 못해 실패로 끝났습니다. 빈사 상태로 ${f.nestName}에 돌아왔습니다. 마지막 바퀴에서 얻은 것을 잃었습니다.`,
  }[reason];
}
