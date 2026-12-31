// 진화 제단·진화 연출 (GDD 20-5). 문구는 종족 설정(tierNames, slotName, appearanceChange)·진화 데이터에서 읽는다.
// 진화 타이밍(걸음 수)·후보는 숨긴다(v4.1): 제단은 지금 진화체·속성·고유 특성만 보이고, 진화는 둥지에 돌아오면 저절로 일어난다.
import { traitCondLabel } from '../engine/evolution/traitPool';
import { elementLocalBox, elementLocalRect } from './bha/viewport';
import { formMainTraitId } from '../engine/evolution/formBlock';
import { abilityNameByEffect, formName, physProcText, tryGetForm } from '../data/evolution';
import { lookUnitName } from '../engine/evolution/lookDex';
import { STAT_IDS, type FormDef, type StatId, type Stats } from '../data/schema';
import { statName } from '../data/elements';
import { normalSlotNote } from '../data/help/textFormat';
import { ABILITY_SLOT_LABEL, abilityIdLine, abilityLines, combatEvolutionOf, equippedAbilitiesOf, transcendentTraitsOf, formAbilitiesOf, formDisplayName, isMaxTier, playerElementsOf, tierDisplayName, zeroStats, type AbilityGain, type AbilityLine, type EvolutionState } from '../engine/evolution';
import type { FactionConfig } from '../engine/faction';
import { BALANCE } from '../config/balance';
import { fixParticles } from '../engine/josa';
import { getDetachTrait } from '../engine/traitShop';
import { evoFormEntry, evoInvestOf, evoNumsOf, evoReleaseNums, evoText, fillEvoText } from '../data/evolution/uniques';
import { button, h, icon, mountApp, notice, panel } from './bha/dom';
import { elementDot, elementsMark } from './bha/element';
import { toward } from './bha/nestLogic';
import { playCosmeticFx } from './bha/cosmeticFx';
import { shownName } from './displayName';
import { asBack } from './bha/screenBack';
import { v2Icon } from './bha/iconMap';
import { moreHint } from './bha/itemUi';
import { heroEl } from './bha/battle';
import type { ArtUrls } from '../data/art/manifest';
import type { StatDisplay } from '../statDisplay';
import { loadPixelFx, playPixelFx, type PixelFxPlay } from './bha/pixelFx';
import { animOf } from './bha/animPlayer';
import { prefersReducedMotion } from './fxSettings';
import { confirmDialog } from './confirmDialog';
import { getFaction } from '../data/factions';
import { extraFxLines } from './uniqueText';

const EV = BALANCE.provisional.evolution;

/** 외형 변화 문구: 호로 = 본체 파츠, 사신 = 본체 그대로 참백도 외형 (종족 설정 appearanceChange) */
export function appearanceText(faction: FactionConfig): string {
  return faction.appearanceChange ? '본체의 파츠가 변합니다 (뿔·꼬리·가면 무늬)' : `본체는 그대로, ${faction.weaponName}의 외형이 변합니다`;
}

/** 종족값 한 줄 (예 "체력 61 · 힘 58 · …") */
export function statsLine(factionId: string, stats: Stats): string {
  return STAT_IDS.map((k) => `${statName(k, factionId)} ${stats[k]}`).join(' · ');
}

/** 진화체 설명 줄 (도감 상세): 종족값 · 외형 */
export function formEffectLines(faction: FactionConfig, form: FormDef): string[] {
  return [`종족값 ${statsLine(faction.id, form.stats)}`, form.stab ? `자기 속성 보정 ×${form.stab}` : '', appearanceText(faction)].filter(Boolean);
}

/** 지금 특성 줄 (GDD 39장 → 126-1 수정, C.220): 특성 칸에 낀 것 (보유·장착이 없는 옛 모양이면 진화체 특성 전부) */
export function evolutionAbilityLines(stat: EvolutionState, factionId: string): AbilityLine[] {
  // 초월자 전투 기반 (GDD 12-4 v6.037, C.436): 물공 블록 특성 등은 고른 기반의 진화체로 — 전투와 같은 규칙
  const evo = combatEvolutionOf(stat);
  const form = evo.formId ? tryGetForm(evo.formId) : undefined;
  return abilityLines(evo.abilities ? equippedAbilitiesOf(form ?? null, evo.abilities) : formAbilitiesOf(form ?? null, evo.ev, evo.ability), factionId);
}

/** 내 몸의 투자율 (상태 화면 설명의 지금 값, C.535): effort = 그 몸 타입 노력치 투자율(공속 몸은 간격 기준), blockLv = 그 속성 블록 투자율 — 전투와 같은 값 */
export interface EvoInvestNow {
  effort: number;
  blockLv: number;
}

/** 4단계 진화체 고유 능력 줄 (GDD 8-7 1차, C.499): 고유 능력 · 특수 블록(있으면) · 해방(레스렉시온/만해) 변형 · 해방 없음. 데이터가 없는 진화체면 빈 목록.
 *  숫자는 하나만 (GDD 8-7 v6.195, C.535): invest(내 몸 투자율)가 있으면 지금 내 값, 없으면(도감 등) 기본값 — 능력치 투자 안내 괄호는 쓰지 않는다 */
export function evoUniqueLines(formId: string | null | undefined, factionId: string, releaseName: string, invest?: EvoInvestNow): { label: string; text: string }[] {
  const extra = extraFxLines('forms', formId, getFaction(factionId)).map((text) => ({ label: '추가 효과', text })); // 패치 툴로 붙인 것 (C.1003)
  const entry = evoFormEntry(formId, factionId);
  if (!entry || !formId) return extra;
  const out: { label: string; text: string }[] = [];
  const n = evoNumsOf(formId, factionId);
  const base = Object.fromEntries(Object.entries(n).filter(([k]) => k !== 'release')) as Record<string, number>;
  const a = entry.ability;
  if (a) {
    const per = invest ? evoInvestOf(a, invest) : undefined;
    const fill = (t: string, nums: Record<string, number>): string => fillEvoText(t, nums, per);
    const name = evoText(a.name, factionId);
    out.push({ label: '고유 능력', text: `${name ? `${name} — ` : ''}${fill(evoText(a.description, factionId), base)}` });
    for (const sp of Object.values(a.specials ?? {})) {
      const d = evoText(sp.description, factionId);
      const off = evoText(sp.offNote, factionId); // 꺼진 동안 안내 (C.508)
      out.push({ label: '특수 블록', text: `「${evoText(sp.name, factionId)}」${d ? ` — ${fill(d, base)}` : ''}${off ? ` · ${fill(off, base)}` : ''}` });
    }
    if (a.releaseDescription) out.push({ label: releaseName, text: fill(evoText(a.releaseDescription, factionId), evoReleaseNums(n)) });
  }
  if (entry.release === 'none') out.push({ label: releaseName, text: '없음 — 해방하지 않습니다' });
  return [...out, ...extra];
}

/** 상태 화면 고유 능력 문단 (C.499): 줄마다 "고유 능력 — 설명". 없으면 null. 진화 정보 칸(진화체 이름·단계·속성 줄 아래)에 붙는다 (C.535, GDD 8-7 v6.195) */
export function evoUniqueParagraph(stat: EvolutionState, faction: FactionConfig, cls = 'bha-faint', invest?: EvoInvestNow): HTMLElement | null {
  const evo = combatEvolutionOf(stat);
  return evoUniqueLinesParagraph(evoUniqueLines(evo.formId, faction.id, faction.liberation.name, invest), cls);
}

/** 고유 능력 줄 → 문단 (상태 화면·도감 상세 공용, C.584). 줄이 없으면 null */
export function evoUniqueLinesParagraph(lines: readonly { label: string; text: string }[], cls = 'bha-faint'): HTMLElement | null {
  if (lines.length === 0) return null;
  const p = h('p', cls);
  p.dataset.evoUnique = String(lines.length);
  lines.forEach((l, i) => {
    if (i > 0) p.append(h('br'));
    p.append(h('b', '', l.label), ' ');
    appendTextLines(p, l.text);
  });
  return p;
}

/** 능력 설명 글을 줄마다 넣기 (C.753, GDD 8-7 표기 규칙 '한 줄 한 효과'): 설명의 줄바꿈(\n)마다 <br>. '· ' 로 시작하는 줄 = 위 줄의 하위 줄 */
export function appendTextLines(el: HTMLElement, text: string): void {
  text.split('\n').forEach((line, i) => {
    if (i > 0) el.append(h('br'));
    el.append(line);
  });
}

/** 도감용 특성 줄: 성향은 진화 순간 노력치로 정해지므로 규칙만, 속성·전용은 진화체 label 로 */
export function dexAbilityLines(form: FormDef, factionId: string): AbilityLine[] {
  const fa = formAbilitiesOf(form, zeroStats(), null);
  const twin = formAbilitiesOf(form, zeroStats(), 'hp').dispositions.length > 1;
  return [{ slot: '성향', name: twin ? '노력치 1·2위 둘' : '노력치 최고 능력치', description: '진화하는 순간 정해집니다' }, ...abilityLines(fa, factionId)];
}

/** 특성 줄 → 문단 (줄마다 "성향 특성 이름 — 설명"). 비면 "아직 없음" */
export function abilityParagraph(lines: readonly AbilityLine[], cls = 'bha-dim'): HTMLElement {
  const p = h('p', cls);
  p.dataset.abilities = String(lines.length);
  if (lines.length === 0) p.append('특성: 아직 없음 (진화하면 생깁니다)');
  lines.forEach((l, i) => {
    if (i > 0) p.append(h('br'));
    const tag = h('span', '', `${ABILITY_SLOT_LABEL[l.slot]} 특성 `);
    tag.dataset.abilitySlot = l.slot;
    p.append(tag, h('b', '', l.name));
    if (l.hidden) p.append(' ', h('span', 'bha-chip bha-chip--rare', '히든')); // 4단계 히든 특성 (GDD 8-6)
    p.append(` — ${l.description}`, l.cond ? ` · ${traitCondLabel(l.cond)}일 때` : '');
  });
  return p;
}

/** 초월 특성 칸 (GDD 12-4 v6.039, C.436): 초월자 트랙만 — 전투 기반과 상관없이 늘 붙는 특성(기반 특성 칸과 별도). 내용 [미정]이면 '효과 없음' + 임시 표.
 *  상태 화면·가방 빌드 탭이 같이 쓴다. 초월 특성이 없으면 null */
export function transcendentTraitBlock(evo: Pick<EvolutionState, 'transcendentTraits'>): HTMLElement | null {
  const list = transcendentTraitsOf(evo);
  if (list.length === 0) return null;
  const box = h('div', 'bha-stack bha-stack--tight');
  box.dataset.transcendentTraits = String(list.length);
  const head = h('p', 'bha-small');
  head.append(h('b', '', '초월 특성'), ' · 전투 기반과 상관없이 늘 붙습니다');
  box.append(head);
  for (const t of list) {
    const p = h('p', 'bha-faint');
    p.dataset.transcendentTrait = t.id;
    p.append(h('b', '', t.name), ` — ${t.description}`, t.empty ? ' · 효과 없음' : '');
    box.append(p);
  }
  return box;
}

/** 전투 중 특성 발동 글자 (연타! / 되갚기! / 다시 일어남! / 연쇄!) — 이름은 데이터에서 */
export function abilityProcText(effect: string, factionId: string): string {
  // 물공 블록·특성 발동 글자 (GDD 49장, 데이터 proc) → 없으면 특성 이름!
  return physProcText(effect, factionId) ?? `${abilityNameByEffect(effect, factionId) ?? effect}!`;
}

/**
 * 진화 제단 화면의 두 열: 왼쪽 = 단계·진화체 이름·속성·고유 특성 / 오른쪽 = 진화 안내(타이밍은 비밀) 또는 마지막 단계 안내.
 * own = 진화가 없는 트랙(초월자 — game.noEvolutionLabel)의 이름·종류: 진화체 이름·단계 대신 '초월자 이름 / 초월자 · 속성', 마지막 단계 안내 없음 (사용자 2026-11-15, GDD 12-4)
 */
export function evolutionColumns(faction: FactionConfig, evo: EvolutionState, own: { name: string; kind: string } | null = null): { left: HTMLElement[]; right: HTMLElement[] } {
  if (own) {
    const form = h('div', 'bha-evo__form');
    const els = h('span', 'bha-dim');
    els.append(`${own.kind} · 속성 `, elementsMark(playerElementsOf(evo), faction.id));
    form.append(h('span', 'bha-evo__formname', own.name), els);
    return { left: [form], right: [] };
  }
  // 실패형 줄기는 단계 이름·진화체 이름 모두 1단계 이름 (GDD 49-8 2번)
  const tierName = tierDisplayName(evo, faction.id);
  const current = evo.formId ? tryGetForm(evo.formId) : undefined;
  const form = h('div', 'bha-evo__form');
  const formName_ = h('span', 'bha-evo__formname', shownName(formDisplayName(evo, faction.id)));
  const els = h('span', 'bha-dim');
  els.append(`${evo.tierIndex + 1}단계 · ${tierName} · 속성 `, elementsMark(playerElementsOf(evo), faction.id));
  form.append(formName_, els);
  const left = [form, abilityParagraph(evolutionAbilityLines(evo, faction.id))];
  if (isMaxTier(evo)) {
    return {
      left,
      right: [notice('rare', `더 이상 진화하지 않습니다. ${faction.absorbActionName} 기록은 칭호 조건에 계속 쌓입니다.`, { title: `마지막 단계(${tierName})에 도달했습니다`, icon: 'i-rare' })],
    };
  }
  // 진화 안내 글(타이밍은 비밀 …)은 도움말 [진화]로 옮겼다 (GDD 241-C 9, C.406) — 상태 화면에는 지금 진화체 정보만
  return { left, right: [] };
}

/** 진화 결과 화면에 넘기는 지금 상태: 속성·성향 특성·노력치(실패형 2위 성향) */
export interface EvolutionExtra {
  elements: string[];
  ability: StatId | null;
  ev?: Stats;
  /** 실패형 줄기 (GDD 49-8 2번): 단계·진화체 이름을 1단계 이름으로 */
  failLine?: boolean;
  /** 진화 뒤 외형 id (evolution.look — 모델 단위 진화체 이름, GDD 8-5 v6.096). 없으면 진화체 이름 */
  look?: string | null;
  /** 실제 종족값 (실패형 줄기 낮춤 반영). 없으면 진화체 값 */
  stats?: Stats;
  /** 이 진화로 특성 받은 결과 (GDD 148·149장, C.225·C.226)와 받은 뒤 그 특성 세기. 있으면 특성 행은 이 한 줄 */
  abilityGain?: AbilityGain;
  abilityScale?: number;
  /** 이 진화로 늘어난 특성 칸 (GDD 151장 2: 4단계 진화 처음 +1)과 늘어난 뒤 칸 수 */
  abilitySlotsAdded?: number;
  abilitySlots?: number;
  /** 새 진화체 그림 (GDD 241-B 7): 진화 뒤 캐릭터 그림(종이인형·스프라이트 그대로 — 전투 heroArtOf 와 같은 것). 없으면 옛 아이콘만 */
  art?: ArtUrls;
  /** 진화 전 그림 — 도트 진화 연출(종족 evolveFx)은 이 모습으로 시작해 임팩트 순간 art 로 바뀐다. 없으면 옛 연출(빛 속에서 드러남) */
  fromArt?: ArtUrls;
  /** 진화 전·후 실제 능력치 (evolutionStatSnapshot — 상태 화면 값, 방어·정신력은 능력치 숫자 · 사용자 2026-12-09): 둘 다 있으면 바뀐 것만 '힘 120 → 180' 한 줄 */
  statsBefore?: Record<StatId, StatDisplay>;
  statsAfter?: Record<StatId, StatDisplay>;
}

/** 진화 결과 화면에 넘길 특성 결과 (받은 뒤 세기는 보유 목록에서) */
export function gainExtra(evo: EvolutionState, gain: AbilityGain, slotsAdded = 0): Pick<EvolutionExtra, 'abilityGain' | 'abilityScale' | 'abilitySlotsAdded' | 'abilitySlots'> {
  return {
    abilityGain: gain,
    ...(gain.kind !== 'none' && evo.abilities?.owned[gain.id] !== undefined ? { abilityScale: evo.abilities.owned[gain.id] } : {}),
    ...(slotsAdded > 0 && evo.abilities ? { abilitySlotsAdded: slotsAdded, abilitySlots: evo.abilities.slots } : {}),
  };
}

/** 진화 결과 특성 한 줄 (GDD 148·149장 · 8-5 v6 사용자 2026-12-09 머리말 삭제): 새로 받음 = '이름 — 효과' / 바뀜 = '앞 → 새 — 효과' / '이미 가짐 · 이름' / '칸 없음 · 이름'. 특성을 주지 않는 진화면 null */
export function abilityGainRow(gain: AbilityGain, scale: number, factionId: string): { icon: string; label: string; value: string; mod: 'good' | 'stack' } | null {
  if (gain.kind === 'none') return null;
  const line = abilityIdLine(gain.id, scale, factionId);
  if (!line) return null;
  const nameOf = (id: string) => abilityIdLine(id, 1, factionId)?.name ?? id;
  const gone = (ids: string[] | undefined) => (ids ?? []).map((id) => `${nameOf(id)} 사라짐 · `).join('');
  // 4단계 히든 특성 (GDD 8-6·14-6 기능 문구만): 라벨 '히든 특성!'
  const label = (gain.kind === 'new' || gain.kind === 'replaced') && gain.hidden ? '히든 특성!' : '특성';
  switch (gain.kind) {
    // 진화 특성 우선 (GDD 150장 3): 칸을 비우려고 뺀 탈착 특성은 안내 한 줄
    case 'new': return { icon: 'i-rare', label, value: `${line.name} — ${line.description}${gain.bumped ? fixParticles(` · 칸이 모자라 ${getDetachTrait(gain.bumped)?.name ?? gain.bumped}은(는) 보유 목록으로 뺐습니다`) : ''}`, mod: 'good' };
    case 'replaced': return { icon: 'i-rare', label, value: `${gone(gain.gone)}${nameOf(gain.from)} → ${line.name} — ${line.description}`, mod: 'good' };
    case 'owned': return { icon: 'i-rare', label: '특성', value: `${gone(gain.gone)}이미 가짐 · ${line.name}`, mod: 'stack' };
    case 'full': return { icon: 'i-rare', label: '특성', value: `칸 없음 · ${line.name}`, mod: 'stack' };
  }
}

/** 진화 전 → 후 실제 능력치 중 바뀐 것만 (글자 기준 — 방어·정신력은 능력치 숫자, evolutionStatSnapshot). 좋아짐 = 속도 간격만 내림, 나머지는 오름 */
export function statChanges(before: Record<StatId, StatDisplay>, after: Record<StatId, StatDisplay>): { id: StatId; from: string; to: string; up: boolean }[] {
  const lowerIsBetter = (k: StatId) => k === 'aspd' || k === 'bspd';
  // 속도 칸은 '0.80초에 1번' → '0.80초' (칩 한 칸에 들어가게 — 뜻은 상태 화면과 같다)
  const short = (t: string) => t.replace(/초에 1[번개]$/, '초');
  return STAT_IDS.filter((k) => before[k].text !== after[k].text).map((k) => ({
    id: k, from: short(before[k].text), to: short(after[k].text),
    up: lowerIsBetter(k) ? after[k].value < before[k].value : after[k].value > before[k].value,
  }));
}

/** 진화 후 달라진 점 행들(임시 수치): 슬롯·속성·특성·능력치(바뀐 실제 값) (GDD 8-5 — 체력 회복 줄·'기본 능력치가 바뀌었다' 줄 삭제, 사용자 2026-12-09) */
export function evolutionEffectRows(
  faction: FactionConfig, form: FormDef, extra?: EvolutionExtra,
): { icon: string; label: string; value: string | Node; sub?: string; mod?: 'good' | 'stack' }[] {
  const rows: { icon: string; label: string; value: string | Node; sub?: string; mod?: 'good' | 'stack' }[] = [
    // 진화체 고유 블록이 있으면 가운데 메인 칸이 열린다 (GDD 8-3). 서브 칸 수는 진화해도 그대로
    ...(formMainTraitId(form.id, faction.id) ? [{ icon: 'i-slot', label: faction.slotName, mod: 'good' as const, value: '메인 칸 열림' }] : []),
  ];
  if (extra) rows.push({ icon: 'i-weak', label: '속성', value: elementsMark(extra.elements, faction.id) });
  if (extra?.abilitySlotsAdded && extra.abilitySlots !== undefined) {
    rows.push({ icon: 'i-rare', label: '특성 칸', value: `+${extra.abilitySlotsAdded}칸`, mod: 'good' });
  }
  if (extra?.abilityGain) {
    const r = abilityGainRow(extra.abilityGain, extra.abilityScale ?? 1, faction.id);
    if (r) rows.push(r);
  } else {
    const lines = extra ? (extra.ev ? abilityLines(formAbilitiesOf(form, extra.ev, extra.ability), faction.id) : abilityLines(formAbilitiesOf(form, zeroStats(), extra.ability), faction.id)) : [];
    for (const l of lines) rows.push({ icon: 'i-rare', label: `${ABILITY_SLOT_LABEL[l.slot]} 특성`, value: `${l.name} — ${l.description}`, mod: 'stack' });
  }
  // 능력치 = 진화 전 → 후 실제 값(상태 화면 값) 중 바뀐 것만 칩으로 (사용자 2026-12-09 "진화체 기본능력치가 바뀌었다 … 문제") — 둘 다 없으면(도감 다시 보기) 줄 없음
  const changes = extra?.statsBefore && extra.statsAfter ? statChanges(extra.statsBefore, extra.statsAfter) : [];
  if (changes.length > 0) {
    const box = h('span', 'bha-evolve__stats');
    for (const c of changes) {
      const chip = h('span', `bha-evolve__stat bha-evolve__stat--${c.up ? 'up' : 'down'}`, `${statName(c.id, faction.id)} ${c.from} → ${c.to}`);
      chip.dataset.evolveStat = c.id;
      box.append(chip);
    }
    rows.push({ icon: 'i-cond', label: '능력치', value: box });
  }
  return rows;
}

/** 진화 연출 갈고리 (GDD 8-5 v6.254, C.568): onCommit = 애니가 끝나 결과로 넘어가는 순간(진짜 진화를 여기서) ·
 *  onCancel = 3번 연달아 터치 → "진화를 취소할까?" [취소한다] — 없으면 터치 취소 없음(강제 진화·튜토리얼·테스트 패널) */
export interface EvolveCutHooks {
  onCommit?: () => void;
  onCancel?: () => void;
  /** 도감 다시 보기 (GDD 14-8 v6.256, C.570): 결과 화면 버튼 = [닫기](둥지로 대신). 연출만 — 진화하지 않는다 */
  replay?: boolean;
}

export const EVOLVE_CANCEL_TITLE = '진화를 취소하시겠습니까?';

/** 연달아 터치 세기 (GDD 8-5 v6.254, C.568): 앞 터치와 간격이 gapMs 안이면 이어 세고 아니면 1부터. taps 번째면 true 를 돌려주고 0으로 */
export function tapCounter(taps: number, gapMs: number): (nowMs: number) => boolean {
  let n = 0;
  let last = -Infinity;
  return (nowMs) => {
    n = nowMs - last <= gapMs ? n + 1 : 1;
    last = nowMs;
    if (n < taps) return false;
    n = 0;
    last = -Infinity;
    return true;
  };
}

/** 멈출 수 있는 타이머 묶음 (C.568 연출 취소 창이 떠 있는 동안 애니·바뀌는 때·결과 넘김을 멈춘다) */
function pausableTimers() {
  type T = { fn: () => void; left: number; start: number; id: ReturnType<typeof setTimeout> | undefined };
  const list: T[] = [];
  let paused = false;
  const arm = (t: T) => {
    t.start = Date.now();
    t.id = setTimeout(() => {
      const i = list.indexOf(t);
      if (i >= 0) list.splice(i, 1);
      t.fn();
    }, t.left);
  };
  return {
    add(fn: () => void, ms: number): void {
      const t: T = { fn, left: ms, start: 0, id: undefined };
      list.push(t);
      if (!paused) arm(t);
    },
    pause(): void {
      if (paused) return;
      paused = true;
      for (const t of list) {
        if (t.id !== undefined) clearTimeout(t.id);
        t.id = undefined;
        t.left = Math.max(0, t.left - (Date.now() - t.start));
      }
    },
    resume(): void {
      if (!paused) return;
      paused = false;
      for (const t of list) arm(t);
    },
    clear(): void {
      for (const t of list.splice(0)) if (t.id !== undefined) clearTimeout(t.id);
    },
  };
}

/**
 * 진화 연출 → 결과 (evolve.html). 연출 = 화면 전체에 애니만(글줄·버튼·칩 등 다른 UI 없음 — GDD 8-5 v6.254, C.568), 3.6초 뒤 결과로 바뀐다.
 * hooks.onCancel 이 있으면 연출 중 화면을 3번 연달아(간격 balance evolution.cancel.tapGapMs 안) 누르면 연출이 멈추고 "진화를 취소할까?" [취소한다] [계속].
 * [계속](·기기 취소) = 멈춘 곳부터 이어서, [취소한다] = hooks.onCancel(진화하지 않음 — 화면을 닫는 것은 부른 쪽).
 */
export function evolutionView(
  root: HTMLElement,
  faction: FactionConfig,
  from: number,
  to: number,
  form: FormDef,
  onDone: () => void,
  extra?: EvolutionExtra,
  hooks: EvolveCutHooks = {},
): void {
  const timers = pausableTimers();
  const burst = h('span', 'bha-evolve__burst');

  const linesSection = h('section');
  const crack = h('div', 'bha-evolve__crack');
  crack.append(v2Icon('spark', 'xl')); // 리디자인 v2: 깨진 가면(해골) 대신 두 종족 공통 '변화' 도트 아이콘 (GDD 183장 화면 D)
  // 새 진화체 그림 (GDD 241-B 7): 연출 동안 빛 속에서 모습이 드러나고(.bha-evolve__fig--reveal), 결과 왼쪽 판 맨 위에도. 그림이 없으면 옛 아이콘만
  const hasArt = (a?: ArtUrls): a is ArtUrls => !!a && !!(a.src || a.frames?.length || a.rig);
  const figOf = (cls: string, art = extra?.art): HTMLElement | null => {
    if (!hasArt(art)) return null;
    const fig = h('div', `bha-evolve__fig ${cls}`);
    fig.dataset.evolveFig = '';
    fig.append(heroEl(art).root);
    return fig;
  };
  // 도트 진화 연출 (사용자 2026-11-25): 종족 evolveFx 시트를 진화체 몸 가운데에 맞춰 재생 — 지금 진화체로 시작해 swapMs 임팩트 순간 다음 진화체로
  // 특수 진화 연출 (사용자 2026-11-30 "진화체별 진화 애니 … 바스트로데 특수 진화만 · 일단 허무랑 사냥꾼부터" · "기존 진화체랑 진화 후 진화체 모델 안보여도 되니까"):
  // 종족 evolveFx.byKind[진화체 종류] 가 있으면 그 시트를 화면 가득(모델 숨김) — 끝나면 새 진화체가 나온다
  const evoFx = faction.evolveFx && !prefersReducedMotion() ? faction.evolveFx : null;
  const special = evoFx && hasArt(extra?.art) ? (evoFx.byForm?.[form.id] ?? evoFx.byKind?.[form.label.kind] ?? null) : null; // 진화체 id(혈 등) → 종류 순
  const pxCfg = !special && evoFx && hasArt(extra?.fromArt) && hasArt(extra?.art) ? evoFx : null;
  const cutFig = figOf(special ? 'bha-evolve__fig--px is-hidden' : pxCfg ? 'bha-evolve__fig--px' : 'bha-evolve__fig--reveal', pxCfg ? extra!.fromArt : extra?.art);
  if (cutFig) {
    crack.classList.add('has-fig');
    if (pxCfg || special) crack.classList.add('is-pixel');
    crack.append(cutFig);
  }
  const resultSection = h('section', 'bha-evolve__result');
  const resultMain = h('div', 'bha-evolve__resmain');
  const resultSide = h('div', 'bha-evolve__resside');
  resultSection.hidden = true;

  let pxPlay: PixelFxPlay | null = null;
  const stopPx = () => {
    pxPlay?.stop();
    timers.clear();
  };
  let cutDone = false;
  // 진짜 진화(C.568)는 애니가 끝나는 순간 한 번 — 새 진화체를 띄워 둔 채 기다리는 동안 게임을 꺼도 진화는 남는다(C.572). 건너뛰어 결과로 가도 한 번
  let committed = false;
  const commit = () => {
    if (committed) return;
    committed = true;
    hooks.onCommit?.();
  };
  const showResult = () => {
    if (cutDone) return;
    cutDone = true;
    stopPx();
    commit();
    linesSection.hidden = true;
    resultSection.hidden = false;
    moreHint(effects, resultSide); // 달라진 점이 칸을 넘으면 아래 화살표 — 잘린 줄이 끝처럼 보였다
  };
  // 연출 = 애니만 (GDD 8-5 v6.254 — 옛 연출 글줄·[건너뛰기]·제안 문구 표시 없음)
  // 애니가 끝나면 새 진화체를 계속 띄워 두고, 화면을 눌러야(기기 확정도) 결과로 (사용자 2026-11-30 "진화하고서, 진화체 계속 띄워놔. 화면 눌러야 연출 끝나게")
  linesSection.dataset.evolveCut = '';
  const tapGo = h('button', 'bha-evolve__tapgo') as HTMLButtonElement;
  tapGo.type = 'button';
  tapGo.setAttribute('aria-label', '계속');
  tapGo.append(h('span', 'bha-evolve__taphint', '화면을 누르면 계속'));
  tapGo.hidden = true;
  tapGo.onclick = () => showResult();
  let holding = false;
  const enterHold = () => {
    if (cutDone || holding) return;
    holding = true;
    commit();
    tapGo.hidden = false;
    tapGo.focus({ preventScroll: true });
  };
  linesSection.append(crack, tapGo);

  const path = h('p', 'bha-evolve__path');
  const failLine = extra?.failLine === true;
  const shownTo = faction.tierNames[failLine ? 0 : to]!;
  path.append(`${from + 1}단계 `, h('b', '', faction.tierNames[failLine && form.label.kind !== 'fail' ? 0 : from]!), icon('i-chevron-right'), `${to + 1}단계 `, h('b', '', shownTo));
  const created = h('div', 'bha-evolve__new');
  for (const e of extra?.elements ?? form.elements ?? []) created.append(elementDot(e, faction.id));
  created.append(` 새 진화체: ${shownName(failLine ? shownTo : lookUnitName(faction, form, extra?.look) ?? formName(form, faction.id, extra?.elements ?? []))}`);
  if (form.hidden) created.append(' ', h('span', 'bha-chip bha-chip--rare', '히든'));

  const effects = panel({ title: '달라진 점', mod: undefined });
  effects.classList.add('bha-evolve__effects');
  const dl = h('dl', 'bha-evolve__info'); // 옛 dl 목록 이름(.bha-info)은 v2 에서 ⓘ 버튼 — 이 화면은 제 이름으로
  for (const r of evolutionEffectRows(faction, form, extra)) {
    const row = h('div', `bha-info__row${r.mod ? ` bha-info__row--${r.mod}` : ''}`);
    const dt = h('dt');
    dt.append(icon(r.icon), r.label);
    const dd = h('dd');
    dd.append(r.value);
    if (r.sub && r.mod === 'good') dd.append(' ', h('small', '', r.sub));
    row.append(dt, dd);
    dl.append(row);
  }
  effects.append(dl);

  const home = asBack(button({ label: hooks.replay ? '닫기' : toward(faction.nestName), icon: hooks.replay ? 'i-close' : 'i-nest', variant: 'primary', onClick: () => {
    stopPx();
    onDone();
  } }));
  home.classList.add('bha-evolve__go');
  const title = h('h1', 'bha-evolve__title', `${shownTo}!`);
  // 결과 = 머리(진화 · 단계 이름!) / 왼쪽 판 = 단계 경로 · 새 진화체 (이유 글 삭제 — 사용자 2026-12-09) / 오른쪽 판 = 달라진 점 / 아래 줄 = [둥지로]
  const resHead = h('header', 'bha-head bha-evolve__head');
  resHead.append(h('span', 'bha-badge bha-badge--brass bha-evolve__eyebrow', '진화'), title);
  resultMain.classList.add('bha-panel');
  const resFig = figOf('bha-evolve__fig--result');
  resultMain.append(...(resFig ? [resFig] : []), path, created);
  resultSide.append(effects); // 개발 메모 줄(진화 트리 임시·기획 20-5)은 GDD 168장 4 에서 삭제
  const resDock = h('footer', 'bha-dock bha-evolve__dock');
  resDock.append(home);
  resultSection.append(resHead, resultMain, resultSide, resDock);

  const app = mountApp(root, { cls: 'bha-evolve bha-v2 bha-evolvev2' }, burst, linesSection, resultSection);
  playCosmeticFx('evo', app); // 진화 연출 꾸밈 (GDD 25-11): 변하는 순간(연출 동안). 결과는 그대로
  if (!special) timers.add(enterHold, 3600); // 특수 진화는 시트가 끝날 때
  // 3번 연달아 터치 → 취소 확인 (GDD 8-5 v6.254, C.568): 연출이 멈추고(시트·바뀌는 때·결과 넘김·CSS/WAAPI 애니) 창. 결과 화면에서는 세지 않는다
  if (hooks.onCancel) {
    const C = BALANCE.provisional.evolution.cancel;
    const tap = tapCounter(C.taps, C.tapGapMs);
    const anims = (): Animation[] => (typeof app.getAnimations === 'function' ? app.getAnimations({ subtree: true }) : []);
    let asking = false;
    const pause = () => {
      timers.pause();
      pxPlay?.pause();
      for (const a of anims()) a.pause();
    };
    const resume = () => {
      asking = false;
      for (const a of anims()) a.play();
      pxPlay?.resume();
      timers.resume();
    };
    app.addEventListener('pointerdown', () => {
      if (cutDone || asking || holding || !tap(performance.now())) return; // 애니가 끝나 진화가 정해진 뒤(기다림)에는 취소 없음
      asking = true;
      pause();
      confirmDialog({
        title: EVOLVE_CANCEL_TITLE,
        yes: '계속',
        no: '취소한다',
        cls: 'bha-evolve-cancel',
        onYes: resume,
        onCancel: resume, // 기기 취소·Esc = 계속 (실수로 취소되지 않게)
        onNo: () => {
          cutDone = true;
          stopPx();
          hooks.onCancel!();
        },
      });
    });
  }
  if (special && cutFig) {
    void loadPixelFx(special.fx).then((sheet) => {
      if (!cutFig.isConnected || cutDone) return;
      const showNew = () => {
        cutFig.classList.remove('is-hidden', 'bha-evolve__fig--px');
        cutFig.classList.add('bha-evolve__fig--reveal'); // 새 진화체가 빛 속에서 톡 드러남
        enterHold();
      };
      if (!sheet) return showNew(); // 시트를 못 받았다 → 새 진화체만
      // 화면 한 장을 화면 가득(덮기, 시트 가운데 = 화면 가운데) — 글·그림보다 위
      const a = elementLocalBox(app); // 기기 안 크기 (C.598): 화면 px 는 기기 배율마다 달라 연출 크기가 달랐다
      const scale = Math.max(a.width / sheet.frame[0], a.height / sheet.frame[1]);
      const play = playPixelFx(app, sheet, { x: a.width / 2 + (sheet.pivot[0] - sheet.frame[0] / 2) * scale, y: a.height / 2 + (sheet.pivot[1] - sheet.frame[1] / 2) * scale, scale, onEnd: showNew });
      play.el.classList.add('bha-evolve__pxfull');
      pxPlay = play;
    });
  }
  if (pxCfg && cutFig) playEvolvePixel(app, cutFig, pxCfg, extra!.fromArt!, extra!.art!, timers.add, (p) => { pxPlay = p; }, () => {
    // 시트를 못 받았다 → 옛 연출처럼 새 진화체가 빛 속에서 드러남
    cutFig.replaceChildren(heroEl(extra!.art!).root);
    cutFig.classList.replace('bha-evolve__fig--px', 'bha-evolve__fig--reveal');
    crack.classList.remove('is-pixel');
  });
}

/**
 * 도트 진화 연출 (사용자 2026-11-25 "사신 진화는 모델한테 영혼 모이면서, 점점 하얘지다가 다음 진화체로" · "임팩트 나오는 타이밍 맞춰서 다음 진화체 모델이 나오게" ·
 * "칼은 모델이 아니라 생각하고 몸만 기준으로 중앙배치"): 시트 기준점(= 진화체 몸 가운데)을 그림 상자 가운데에 놓는다 — 종이인형 그림 상자는 몸 가운데가
 * 상자 가운데라(무기는 몸 밖으로 뻗는다) 무기를 빼고 몸 기준이 된다. 하얘짐 = 같은 그림 한 겹을 흰 실루엣으로 덮어 투명도만 움직인다.
 */
function playEvolvePixel(
  app: HTMLElement, fig: HTMLElement, cfg: NonNullable<FactionConfig['evolveFx']>, fromArt: ArtUrls, toArt: ArtUrls,
  later: (fn: () => void, ms: number) => void, onPlay: (p: PixelFxPlay) => void, onFail: () => void,
): void {
  // 흰 겹 = 같은 그림을 한 장 더(종이인형은 동작을 따로 돌리므로 복사 대신 새로) — CSS 가 흰 실루엣으로 칠한다
  const whiteOf = (art: ArtUrls): HTMLElement => {
    const w = h('div', 'bha-evolve__fig-white');
    w.append(heroEl(art).root);
    return w;
  };
  const white = whiteOf(fromArt);
  if (cfg.whiten) fig.append(white);
  void loadPixelFx(cfg.fx).then((sheet) => {
    if (!fig.isConnected) return;
    if (!sheet) {
      white.remove();
      return onFail();
    }
    // 그림 상자(fig, 진화체 칸을 꽉 채움) 안에 붙인다 — 글줄이 떠오르며 칸이 움직여도 몸 가운데를 따라간다. 크기는 화면을 덮게(시트 = 화면 한 장)
    const a = elementLocalBox(app), host = fig.parentElement ?? fig; // 기기 안 크기 (C.598)
    const scale = Math.max(a.width / sheet.frame[0], a.height / sheet.frame[1]);
    // 중심도 화면 가운데 — 진화체 칸 가운데로 두면 칸이 화면보다 위에 있는 만큼 아래가 비었다 (3차 검수 50)
    const b = elementLocalRect(host), ar = elementLocalRect(app);
    const play = playPixelFx(host, sheet, { x: ar.left + ar.width / 2 - b.left, y: ar.top + ar.height / 2 - b.top, scale });
    play.el.classList.add('bha-evolve__px');
    onPlay(play);
    // 진화 전 모습은 해방 동작으로 (사용자 2026-11-30 "진화하기 전에도 그 해방 모션 보여주면서 애니 띄우고") — 해방1 이 없는 몸은 그대로 대기
    for (const r of fig.querySelectorAll('.bha-hero')) animOf(r)?.play('release');
    const w = cfg.whiten;
    if (w && typeof white.animate === 'function') white.animate([{ opacity: 0 }, { opacity: 1 }], { delay: w[0], duration: Math.max(1, w[1] - w[0]), easing: 'ease-in', fill: 'forwards' });
    later(() => {
      // 임팩트 순간: 다음 진화체로 (하얘졌다면 흰 채로 바뀌고 whiten[2] 동안 원래 색으로)
      const next = heroEl(toArt).root;
      fig.replaceChildren(next);
      if (!w) return;
      const wh = whiteOf(toArt);
      fig.append(wh);
      if (typeof wh.animate === 'function') wh.animate([{ opacity: 1 }, { opacity: 0 }], { duration: Math.max(1, w[2]), easing: 'ease-out', fill: 'forwards' });
      else wh.remove();
    }, cfg.swapMs);
  });
}
