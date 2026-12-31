// 전투 화면 글: 블록 이름·기록 줄·숫자 칸 (battleView.ts 에서 나눔, C.940)

import { pickFaction, type SkillRole } from '../../data/schema';
import { FAMILY_TIERS } from '../../engine/faction';
import { TRAITS, traitName } from '../../data/traits';
import { isBasicBlockId, isFormBlockUse, sourceOf, type Block, type CombatEvent, type HitCategory, type ElemHit, type CombatParams, type CombatState, kitBlockOf, kitRiskOf, kitMasteryOn, stanceOf, evoSpecialOf, evoChainTierOf } from '../../engine/combat';
import { evoText } from '../../data/evolution/uniques';
import { consumableName, petUniqueName } from '../../inventory';
import { battleItemText } from '../../shop';
import { el, icon } from '../bha/dom';
import { LOG_ICON, pickAbbr, ABBR_LINE_CHARS, type LogRole } from '../bha/battle';
import { elementDamageAbbr, elementDamagePct } from '../bha/element';
import { categoryName, elementName } from '../../data/elements';
import { familySkillName, liberationBlockLabel, skillBlockLabel, type BattleLabels } from '../labels';
import { abilityProcText } from '../evolutionPanel';
import { shownName } from '../displayName';

/** 자동 진행 중 결과 창이 저절로 넘어가기까지 (C.732) */
export const AUTO_RESULT_MS = 1400;

/** 장비 발동 이름·효과 한 줄 (GDD 105장 수정 4) */
export function gearActiveText(p: CombatParams): string {
  const g = p.activeGear;
  if (!g) return '발동 장비 없음';
  const name = '장비';
  return g.effect === 'shield' ? `${name} — ${g.seconds}초 받는 피해 −${Math.round(g.reduction * 100)}%` : `${name} — 일반 공격 ${g.powerInAttacks}회분 피해`;
}

/** 블록 이름 (GDD 84장 4번, C.138): 스킬 = 계열 약어(조·탄·교)·`막기`·`회복`(속성은 색으로만), 공허 = `공허` */
export function blockName(b: Block, labels: BattleLabels, factionId: string, p: CombatParams): string {
  if (b.kind === 'void') return labels.voidBlock;
  if (b.kind === 'liberation') return liberationBlockLabel(factionId, p.playerElements[0]);
  // 초월자 전용 블록 (GDD 12-4 v6.048): 데이터의 블록 이름 (경화수월·귀도·프라고르)
  const kb = kitBlockOf(p, b.traitId);
  if (kb) return kb.name;
  const src = sourceOf(p, b.traitId);
  return skillNameOf({ traitId: b.traitId, family: b.family ?? src?.family, element: src?.element, role: src?.role ?? 'attack' }, labels, factionId, p);
}

/** 쓴(쓸) 블록 하나 — 바의 블록·사건·마무리 일격이 같은 모양으로 넘긴다 */
export interface UsedBlock {
  traitId: string | null;
  family?: string | null;
  element?: string | null;
  role?: SkillRole | null;
}

/** 진화체 고유 블록(특수 블록 포함)·보스 블록이면 정해 둔 이름, 아니면 null (C.1000 — 바·기록·크게 뜨는 이름·연습 결과가 모두 이 판정 하나).
 *  이름은 가방·흡수 화면과 같은 formBlockText 에서 온다(params.formBlock.name). 보스 블록도 자기 이름 — 속성·계열이 고유 블록과 같아도 먼저 (C.1002) */
export function ownBlockName(b: UsedBlock, factionId: string, p: CombatParams): string | null {
  const es = evoSpecialOf(p, b.traitId); // 진화체 특수 블록 (GDD 8-7 1차, C.499 — 노도 연격·실렌시오 등)
  if (es) return evoText(es.name, factionId);
  if ((b.role ?? 'attack') !== 'attack') return null;
  const t = TRAITS.find((x) => x.id === b.traitId);
  if (t?.prism) return traitName(t.id, factionId); // 전용 고유 블록 (C.808)
  if (t?.boss) return traitName(t.id, factionId);
  if (!p.formBlock?.name) return null;
  return isFormBlockUse(p, b.traitId, b.family, b.element) ? p.formBlock.name : null;
}

/** 스킬 블록 이름: 진화체 고유 블록·보스 블록 = 자기 이름, 그 밖 = 계열 약어·막기·회복 */
export function skillNameOf(b: UsedBlock, labels: BattleLabels, factionId: string, p: CombatParams): string {
  return ownBlockName(b, factionId, p) ?? skillBlockLabel(labels, b.family, b.role ?? 'attack') ?? (b.traitId && !isBasicBlockId(b.traitId) ? traitName(b.traitId, factionId) : labels.skillBlock);
}

/** 크게 뜨는 이름: sub = 뒤에 붙는 체인 수('3체인' — 이름이 길면 화면이 아래 작은 줄로 내린다, C.1002) */
export interface BigName { name: string; sub?: string }

/** 블록을 쓸 때 장면에 크게 뜨는 기술 이름 (없으면 null): 체인 상한을 넘긴 이름(over — 사현·칠성) → 고유·보스 블록 이름('알레테오' + '2체인') → 계열 단계 기술 이름 */
export function bigSkillParts(e: UsedBlock & { chain: number }, over: string | null, labels: BattleLabels, factionId: string, p: CombatParams): BigName | null {
  if (over) return { name: over };
  const own = ownBlockName(e, factionId, p);
  if (own) return e.chain > 1 ? { name: own, sub: `${e.chain}${labels.chain}` } : { name: own };
  const name = familySkillName(labels, e.family, Math.min(e.chain, FAMILY_TIERS));
  return name ? { name } : null;
}

/** bigSkillParts 를 한 줄로 ('알레테오 · 2체인') */
export function bigSkillName(e: UsedBlock & { chain: number }, over: string | null, labels: BattleLabels, factionId: string, p: CombatParams): string | null {
  const n = bigSkillParts(e, over, labels, factionId, p);
  return n && (n.sub ? `${n.name} · ${n.sub}` : n.name);
}

/** 허무형 오리지널 블록(낙화무흔·실렌시오)을 쓸 때 크게 뜨는 이름 (C.1002). 그 밖의 특수 블록(낙뢰·흑귀 등)은 null — 전처럼 발동 글자만 */
export function originalBlockName(special: string, factionId: string, p: CombatParams): string | null {
  const a = p.evo?.ability;
  const d = a?.originalBlock?.special === special ? a.specials?.[special] : undefined;
  return d ? evoText(d.name, factionId) : null;
}

/** 블록 약어 = 블록 이름. 한 줄(4자)을 넘으면 `_` 뒤에서 줄을 나눈다 (예 노멀_ 막기) */
export function blockAbbr(b: Block, labels: BattleLabels, factionId: string, p: CombatParams): string {
  const name = blockName(b, labels, factionId, p);
  return pickAbbr(undefined, Array.from(name).length > ABBR_LINE_CHARS ? name.replace('_', '_ ') : name);
}

/** 사건의 스킬 블록 표시 이름 (계열 약어·막기·회복, 84장 4번) */
function eventBlockLabel(e: Extract<CombatEvent, { kind: 'block' }>, s: CombatState, labels: BattleLabels, factionId: string): string {
  return skillNameOf(e, labels, factionId, s.params);
}

/** 피해 줄의 속성 피해 표시 (GDD 48장 4·7번): 0 이 아닐 때만 " (불 +50%)", 융합은 " (물·흙 +15%)" */
function elemText(elem: ElemHit | undefined, factionId: string): string {
  return elem && elem.pct !== 0 ? ` (${elem.ids.map((id) => elementDamageAbbr(id, factionId)).join('·')} ${elementDamagePct(elem.pct)})` : '';
}

export interface LogLine {
  role: LogRole;
  icon: string;
  text: string;
}

/** 사건 한 줄 (전투 연출 텍스트) */
/** 적 공격 분류 글자 '물리 '·'특수 ' (GDD 245장 11 — 혼합 적은 공격마다 굴린 결과). 분류가 없으면 '' */
export const catWord = (cat: HitCategory | undefined, factionId: string): string => (cat ? `${categoryName(cat, factionId)} ` : '');

export function eventLine(e: CombatEvent, s: CombatState, labels: BattleLabels, factionId: string): LogLine | null {
  const n = (v: number) => Math.round(v);
  switch (e.kind) {
    // 펫 고유 특성·부활 (GDD 9-4 v6.377, C.650)
    case 'pet-buff':
      return e.heal !== undefined
        ? { role: 'guard', icon: 'i-heal', text: `펫 — ${petUniqueName(e.petId, factionId)}! 체력 ${n(e.heal)} 회복` }
        : e.seconds > 0
          ? { role: 'guard', icon: 'i-care-pet', text: `펫 — ${petUniqueName(e.petId, factionId)}! ${Math.round(e.seconds * 10) / 10}초 동안 +${Math.round(e.value * 1000) / 10}%` }
          : { role: 'guard', icon: 'i-care-pet', text: `펫 — ${petUniqueName(e.petId, factionId)}!${e.buff === 'spawn' ? ' 블록 1개' : ` (${e.value})`}` };
    // 까마귀 방어막·미역대사 따라 쓰기 (C.659)
    case 'pet-ward':
      return { role: 'guard', icon: 'i-guard', text: `펫 방어막이 적 공격을 막았습니다 (${n(e.damage)} 무효)` };
    case 'pet-echo':
      return { role: 'attack', icon: 'i-care-pet', text: `펫 따라 쓰기! ${n(e.damage)} 피해` };
    // 추가 데미지 (GDD 7-3 v6.399, C.672): 그 타와 따로 한 줄
    case 'extra-hit':
      return { role: 'attack', icon: LOG_ICON.attack, text: `추가 데미지 ${n(e.damage)}` };
    case 'pet-revive':
      return { role: 'chain', icon: 'i-care-pet', text: `펫 공통 특성 — 부활! 체력 ${n(e.heal)} 회복하고 일어났습니다` };
    case 'block': {
      // 초월자 전용 블록 (GDD 12-4 v6.048): 기술 이름(체인 단계·마무리 기술) + 반격 성공
      if (e.kitName && e.kitCharge !== undefined) {
        // 충전 블록 (GDD 12-4 v6.069 월아천충): 피해 없이 다음 평타 충전
        return { role: e.chain > 1 ? 'chain' : 'attack', icon: e.chain > 1 ? `i-chain-${Math.min(3, e.chain)}` : LOG_ICON.attack, text: `${e.kitName}${e.chain > 1 ? ` ${labels.chain}${e.chain}` : ''} — 다음 일반 공격 ${e.kitName} ${e.kitCharge}번` };
      }
      if (e.kitName) {
        const kitText = `${e.kitName}${e.chain > 1 ? ` ${labels.chain}${e.chain}` : ''}! ${n(e.damage)} 피해${e.crit ? ' (치명!)' : ''}${e.kitCounter ? ' · 반격' : ''}${e.heal > 0 ? ` · 회복 +${n(e.heal)}` : ''}${e.kitFinisher ? ' · 적 공격 불능' : ''}`;
        return { role: e.chain > 1 || e.kitCounter || e.kitFinisher ? 'chain' : 'attack', icon: e.kitFinisher || e.kitCounter ? 'i-special' : e.chain > 1 ? `i-chain-${Math.min(3, e.chain)}` : LOG_ICON.attack, text: kitText };
      }
      // 블록 이름은 `속성_계열`(GDD 20장 v5.4), 계열 공격은 단계 기술 이름(17-3)을 뒤에 붙인다
      // 계열 단계를 넘긴 체인 (C.514 현음 '사현'·'칠성'): 진화체 고유 능력 이름
      const over = e.block === 'skill' && e.role === 'attack' && e.chain > s.params.chainMultipliers.length ? evoChainTierOf(s, e.chain) : null;
      const skillName = e.block === 'skill' ? (over ? evoText(over.name, factionId) : ownBlockName(e, factionId, s.params) ? null : familySkillName(labels, e.family, e.chain)) : null; // 고유 블록은 자기 이름뿐 (C.1000)
      const name = e.block === 'skill'
        ? `${eventBlockLabel(e, s, labels, factionId)}${e.chain > 1 ? ` ${labels.chain}${e.chain}` : ''}${skillName ? ` 「${skillName}」` : ''}`
        : e.block === 'liberation' ? liberationBlockLabel(factionId, e.element) : labels.voidBlock;
      // 피해 없는 진화체 블록 (GDD v6.133, C.499): 이름만
      if (e.noDamage) return { role: e.chain > 1 ? 'chain' : 'attack', icon: e.chain > 1 ? `i-chain-${Math.min(3, e.chain)}` : LOG_ICON.attack, text: `${name}!` };
      const parts = [`${name}! ${n(e.damage)} 피해${elemText(e.elem, factionId)}${e.crit ? ' (치명!)' : ''}`]; // 상성 문구 삭제 (C.704, 사용자 "효과가 굉장하다 안보여 빼")
      if (e.heal > 0) parts.push(`${labels.role.heal} +${n(e.heal)}`);
      if (e.guardSeconds > 0) {
        // 막기 (GDD 105장 수정 v5.233): 강공격만 완전히 막는다 — 막기 버튼은 피해 줄 없이 이 줄만
        const g = `${labels.role.guard} ${e.guardSeconds}초 (강공격 완전 막기)`;
        if (e.damage <= 0) return { role: 'guard', icon: 'i-guard', text: `${g}!` };
        parts.push(g);
      }
      if (e.bonus === 'reflect') parts.push('반사 준비');
      if (e.bonus === 'cleanse') parts.push('봉인 해제');
      if (e.block === 'void') parts.push(`${labels.riskGauge} ↑`);
      const text = parts.join(' · ');
      if (e.block === 'void') return { role: 'void', icon: 'i-void', text };
      if (e.block === 'liberation') return { role: 'chain', icon: 'i-special', text };
      if (e.chain > 1) return { role: 'chain', icon: `i-chain-${Math.min(3, e.chain)}`, text };
      const role: LogRole = e.role ?? 'attack';
      return { role, icon: LOG_ICON[role], text };
    }
    case 'player-attack':
      // 충전 평타·마무리 평타 (GDD 12-4 v6.069 월아천충·최후의 월아천충): 맞는 순간 한 줄 (보통 평타는 줄 없음)
      if (e.kitShot && e.landed) return { role: e.kitFinisher ? 'chain' : 'attack', icon: e.kitFinisher ? 'i-special' : LOG_ICON.attack, text: `${e.kitShot}! ${n(e.damage)} 피해${e.crit ? ' (치명!)' : ''}` };
      return null;
    case 'liberation-ready':
      // 게이지 소모형 (GDD 12-4 v6.069): 수련 게이지가 가득이면 두 번째 해방(무월)
      if (s.params.kit?.mastery && kitMasteryOn(s)) return { role: 'chain', icon: 'i-special', text: `${s.params.kit.mastery.name} 가득 — ${s.params.kit.mastery.releaseName} 준비, 캐릭터를 누르세요` };
      // 리스크 소모형 해방 (GDD 12-4 v6.050): 게이지 옆 [해방 이름] 버튼으로도
      if (s.params.kit?.riskRelease) return { role: 'chain', icon: 'i-special', text: `${labels.riskGauge} ${s.params.kit.riskRelease.minRisk} — ${labels.liberation.name}` };
      return { role: 'chain', icon: 'i-special', text: `${labels.liberation.name} 준비 — 캐릭터를 누르세요` }; // GDD 139장 3
    case 'heavy-cast':
      return { role: 'cast', icon: 'i-cast', text: `강공격 예고! ${e.seconds}초 안에 ${labels.role.guard} 버튼으로 막으세요` };
    // 허무 적의 처형 (GDD 8-8 v6.160 ④, C.531)
    case 'foe-execute':
      return { role: 'cast', icon: 'i-warn', text: '처형 시도! 줄어드는 원이 표식에 닿는 순간 눌러 막으세요' };
    case 'foe-execute-end':
      return e.ok
        ? { role: 'guard', icon: 'i-guard', text: `처형을 막았습니다! ${n(e.damage)} 피해 · 적 ${e.stunSeconds}초 스턴(받는 피해 ×${s.params.foeExecute?.stunTakenMult ?? 1})` }
        : { role: 'cast', icon: 'i-broken', text: '처형당했습니다.' };
    case 'heavy-hit':
      return e.guarded
        ? { role: 'guard', icon: 'i-guard', text: `강공격을 막았습니다! ${n(e.damage)} ${catWord(e.cat, factionId)}피해${e.reflected > 0 ? ` · ${n(e.reflected)} 반사` : ''}` }
        : { role: 'cast', icon: 'i-cast', text: `강공격 적중! ${n(e.damage)} ${catWord(e.cat, factionId)}피해` };
    case 'seal':
      return { role: 'cast', icon: 'i-seal', text: `봉인! ${e.seconds}초 동안 ${labels.skillBlock} 생성 정지` };
    case 'cell-seal':
      return { role: 'cast', icon: 'i-lock', text: `블록 봉인! ${labels.skillBlock} 1칸을 ${e.seconds}초 동안 쓸 수 없습니다` };
    case 'boss-phase':
      if (s.boss?.setup.rule) return s.boss.attackMult < 1 ? { role: 'cast', icon: 'i-warn', text: `${shownName(pickFaction(s.enemy.def.name, factionId))}의 공격이 빨라졌습니다` } : null;
      return { role: 'cast', icon: 'i-warn', text: `페이즈 ${e.phase}! ${shownName(pickFaction(s.enemy.def.name, factionId))}의 공격이 빨라졌습니다` };
    case 'boss-summon':
      return { role: 'cast', icon: 'i-warn', text: `졸개가 앞을 막아섭니다! 내 공격을 먼저 받습니다 (체력 ${n(e.hp)})` };
    case 'minion-attack':
      return { role: 'cast', icon: 'i-cast', text: `졸개의 공격 ${n(e.damage)} 피해${e.guarded ? ' (막기로 경감)' : ''}` };
    case 'minion-down':
      return { role: 'chain', icon: 'i-chain-3', text: '졸개를 쓰러뜨렸습니다!' };
    case 'kit-line':
      return { role: 'chain', icon: 'i-special', text: `「${e.text}」` };
    // 자세 모드 (GDD 12-4 천년혈전, C.460)
    case 'kit-stance':
      return { role: 'chain', icon: 'i-swap', text: `자세 — ${e.name}` };
    case 'kit-parry':
      return e.ok ? { role: 'guard', icon: 'i-guard', text: `${stanceOf(s)?.parry?.name ?? labels.role.guard} 성공! 적 자세가 무너졌습니다` } : { role: 'guard', icon: 'i-guard', text: `${stanceOf(s)?.parry?.name ?? labels.role.guard} 빗나감` };
    case 'kit-break': {
      const bt = s.params.kit?.stance?.stances.find((x) => x.draw)?.draw?.breakTaken ?? 0;
      return { role: 'void', icon: 'i-warn', text: `자세 무너짐! 일반 공격 취소 · ${e.seconds}초 동안 받는 피해 +${Math.round(bt * 100)}%` };
    }
    case 'kit-stack':
      return { role: 'chain', icon: 'i-special', text: `${s.params.kit?.stackName ?? '스택'} ${e.stack}/${e.full}` };
    case 'evade':
      // 폭주 중 회피 (GDD 101장 4번)
      return { role: 'guard', icon: 'i-guard', text: '회피! 적의 공격을 통째로 피했습니다' };
    case 'boss-element':
      return { role: 'cast', icon: 'i-weak', text: `${shownName(pickFaction(s.enemy.def.name, factionId))}의 속성이 ${elementName(e.element, factionId)}(으)로 바뀌었습니다!` };
    case 'stance':
      return { role: 'guard', icon: 'i-guard', text: `방어 자세! ${e.seconds}초 동안 내 블록 피해 감소 · 블록을 쓰면 반격` };
    case 'stance-end':
      return { role: 'guard', icon: 'i-guard', text: '방어 자세가 풀렸습니다' };
    case 'counter':
      return { role: 'cast', icon: 'i-cast', text: `반격! ${n(e.damage)} ${catWord(e.cat, factionId)}피해${e.guarded ? ' (막기로 경감)' : ''}` };
    case 'shuffle':
      return { role: 'chain', icon: 'i-swap', text: '블록 바의 순서가 섞였습니다' };
    case 'ability':
      // 진화체 특성 발동 (C.89, GDD 39장 5번)
      return { role: 'chain', icon: 'i-rare', text: `${abilityProcText(e.effect, factionId)}${e.damage > 0 ? ` ${n(e.damage)} 피해` : ''}` };
    case 'evo-proc':
      // 진화체 고유 능력 발동 (GDD 8-7 1차, C.499): 데이터 글자
      return { role: 'chain', icon: 'i-special', text: `${e.text}${e.damage > 0 ? ` ${n(e.damage)} 피해` : ''}` };
    case 'evo-special': {
      // 오리지널 블록 이름 줄 (C.1002 낙화무흔). 발동 글자가 이미 이름인 블록(실렌시오)은 그 줄 하나만
      const name = originalBlockName(e.special, factionId, s.params);
      if (!name || s.params.evo?.ability.rules?.some((r) => r.on === 'special' && r.special === e.special && r.proc)) return null;
      return { role: 'attack', icon: LOG_ICON.attack, text: `${name}!` };
    }
    case 'liberate':
      if (e.endless) return { role: 'chain', icon: 'i-special', text: e.name ?? labels.liberation.name };
      return { role: 'chain', icon: 'i-special', text: `${labels.liberation.cutin} ${e.seconds}초 동안 블록이 빠르게 나옵니다${e.unique ? ' · 공격 속도·체인 속도 ↑' : ''}` };
    case 'item':
      return { role: 'heal', icon: 'i-heal', text: `${consumableName(e.id)}! ${e.effect === 'heal' ? `체력 +${n(e.heal)}` : `${battleItemText(e.id)}`}` };
    case 'gear':
      return { role: 'chain', icon: e.effect === 'shield' ? 'i-guard' : 'i-attack', text: e.effect === 'shield' ? `장비 발동! ${gearActiveText(s.params)}` : `장비 발동! ${n(e.damage)} 피해` };
    case 'kit-risk':
      return { role: 'void', icon: 'i-risk', text: `${labels.riskGauge} ${e.spent < 0 ? '+' : '−'}${Math.round(Math.abs(e.spent) * 10) / 10} (${Math.round(e.risk)})` };
    case 'liberation-end':
      // 게이지 소모형 (GDD 12-4 v6.069): 호로화 0 → 각호고 풀림·무월수련 / 최후의 월아천충 → 무월 풀림·호로화 가득
      if (e.endless && s.params.kit?.riskDrain) return { role: 'void', icon: 'i-risk', text: (kitRiskOf(s) ?? 0) > 0 ? `${s.params.kit.mastery?.releaseName ?? labels.liberation.name} 풀림 — ${labels.riskGauge} ${s.params.kit.riskDrain.limit}` : `${labels.liberation.name} 풀림 — ${labels.riskGauge} 0${s.params.kit.mastery ? ` · ${s.params.kit.mastery.name} 시작` : ''}` };
      if (e.endless) return { role: 'void', icon: 'i-risk', text: `${labels.liberation.name} 풀림 — ${labels.riskGauge} ${s.params.kit?.riskRelease?.minRisk ?? 0} 밑` };
      return { role: 'void', icon: 'i-risk', text: e.risk > 0 ? `${labels.liberation.endText} ${labels.riskGauge} +${Math.round(e.risk * 10) / 10}` : labels.liberation.endText.split('.')[0] + '.' };
    case 'end':
      return e.status === 'won' ? { role: 'chain', icon: 'i-flag-win', text: `${shownName(pickFaction(s.enemy.def.name, factionId))}을(를) 쓰러뜨렸습니다!` } : null;
    default:
      return null;
  }
}

export function safeStorage(): Storage | null {
  try {
    return localStorage;
  } catch {
    return null;
  }
}

/** 상태 칩 하나: 아이콘 + 이름 + 값(시간·횟수) */
function statusChip(mod: 'guard' | 'seal' | undefined, iconId: string, label: string): { root: HTMLElement; value: HTMLElement } {
  const root = el('span', mod ? `bha-chip bha-chip--${mod}` : 'bha-chip');
  const value = el('span', 'bha-chip__time');
  root.append(icon(iconId), label, ' ', value);
  root.hidden = true;
  return { root, value };
}

/** 상태 바 값 글자(첫 글자 노드)만 바꾼다 */
function setMeterValue(root: HTMLElement, value: number, max?: number): void {
  const t = root.querySelector('.bha-meter__value')?.firstChild;
  const text = String(value);
  if (t && t.nodeValue !== text) t.nodeValue = text;
  // 최대값이 바뀌는 경우(해방 중 최대 체력, GDD 22-5)
  const small = max === undefined ? null : root.querySelector('.bha-meter__value small');
  if (small && max !== undefined && small.textContent !== ` / ${max}`) {
    small.textContent = ` / ${max}`;
    root.setAttribute('aria-valuemax', String(max));
  }
}
