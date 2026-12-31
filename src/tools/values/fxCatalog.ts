// 옵션 목록 (C.1003, GDD 17-5): [옵션 추가]에서 고르는 순서 = 큰 종류 → 세부 → 수치. 게임이 아는 효과 종류(UniqueFx)는 모두 여기 한 번씩 있어야 한다(테스트가 센다).
// 기본값·권장 범위는 지금 게임의 물건들(전설·칭호·각인석)에서 읽는다 — 손으로 적은 값은 아직 쓰는 물건이 없는 종류(seed)뿐.
import type { PatchFx, PatchFxList } from '../../config/patch/core';
import { PATCH_RAW } from '../../config/patch/runtime';
import { FACTIONS } from '../../data/factions';
import { statName } from '../../data/elements';
import { RACE_IDS, raceName } from '../../data/enemies/races';
import { GEAR_GRADES } from '../../data/gear';
import { STAT_IDS, type Stats } from '../../data/schema';
import { FX_CONTEXTS, uniqueFxErrors, type UniqueFx, type UniqueFxKind } from '../../data/uniqueFx';
import { defaultCombatParams, speedFactorOf } from '../../engine/combat';
import { combatPower } from '../../engine/combatPower';
import { worldRefStat } from '../../engine/evolution/evolution';
import { addUniqueFx, applyGearToParams, emptyCarry } from '../../engine/gear';
import { ENGRAVE_EFFECTS, engraveFx, engraveId } from '../../engine/weapon';
import { allStatNames, uniqueFxLines } from '../../ui/uniqueText';

export interface FxField {
  key: string;
  label: string;
  unit: string;
  /** 정수만 */
  int?: boolean;
  /** 작을수록 센 값 (몇 초에 한 번) */
  small?: boolean;
  /** 이 값을 넘는 몫은 쓰이지 않는다 */
  cap?: number;
}
export interface FxDetail {
  /** 'dealt' · 'stat:atk' */
  id: string;
  kind: UniqueFxKind;
  name: string;
  /** 검색에 걸리는 다른 말 */
  words: string;
  fields: readonly FxField[];
  /** 종족을 고르는 효과 */
  race?: boolean;
  /** 같은 효과를 또 넣으면. 기본 = 더해진다 */
  stack?: string;
  note?: string;
  /** 새로 넣는 목록·찾기에는 안 보인다. 이미 저장된 줄만 그대로 열고 고친다 (C.1005) */
  old?: boolean;
  /** 늘 같은 칸 */
  fixed?: Record<string, string | readonly string[]>;
  /** 아직 이 효과를 가진 물건이 없는 종류의 기본값·권장 범위 (임시) */
  seed?: Record<string, readonly [def: number, min: number, max: number]>;
}
export interface FxGroup { id: string; name: string; desc: string; icon: string; details: readonly FxDetail[] }

const PCT: FxField = { key: 'pct', label: '수치', unit: '%' };
const PCT100: FxField = { ...PCT, cap: 100 };
const CHANCE: FxField = { ...PCT100, label: '확률' };
const SECONDS: FxField = { key: 'seconds', label: '시간', unit: '초' };
const EVERY: FxField = { key: 'seconds', label: '간격', unit: '초', small: true };
const CHAIN: FxField = { key: 'chain', label: '체인', unit: '체인 이상', int: true, small: true };
const BIG = '이미 있음 — 더해지지 않고 큰 쪽 하나만 쓰입니다';

const d = (kind: UniqueFxKind, name: string, words: string, fields: readonly FxField[] = [PCT], more: Partial<FxDetail> = {}): FxDetail => ({ id: kind, kind, name, words, fields, ...more });
const stat = (s: string, name: string, words: string): FxDetail => ({ id: `stat:${s}`, kind: 'stat', name, words, fields: [PCT], fixed: { stat: s } });
const NAME = (s: (typeof STAT_IDS)[number]): string => [...new Set(FACTIONS.map((f) => statName(s, f.id)))].join(' / ');

/** 큰 종류 — 이 순서로 보인다. 앞의 셋(스탯·속도·회복)은 사용자가 정한 순서 */
export const FX_GROUPS: readonly FxGroup[] = [
  { id: 'stat', name: '스탯 증가', desc: '힘·지능·체력·방어·정신력을 올립니다', icon: 'i-evolve', details: [
    stat('atk', NAME('atk'), '힘 공격력 물리 스탯'), stat('int', NAME('int'), '지능 블록 피해 스탯'), stat('hp', NAME('hp'), '체력 피통 hp 스탯'), stat('def', NAME('def'), '방어 방어력 스탯'), stat('spr', NAME('spr'), '정신력 스탯'),
    d('statAll', '올스탯', '올스탯 올스 모든 능력치 전체 스탯', [PCT], { note: `${allStatNames(FACTIONS[0]!.id)}만 오릅니다. 공격속도·블록속도는 '속도 증가'에서 따로 넣습니다` }),
  ] },
  { id: 'speed', name: '속도 증가', desc: '일반 공격이나 블록이 빨라집니다', icon: 'i-speed', details: [
    d('attackSpeed', '공격속도', '공속 공격 속도 일반 공격 빠르기', [PCT], { note: '일반 공격이 적은 수치만큼 빨라집니다' }), stat('bspd', NAME('bspd'), '블속 블록 속도 블록 생성 빠르기'),
    { ...stat('aspd', `${NAME('aspd')}(능력치)`, ''), old: true },
  ] },
  { id: 'heal', name: '회복', desc: '타격·시간·해방·승리 때 체력을 채웁니다', icon: 'i-heal', details: [
    d('hitHeal', '타격 시 회복', '회복 흡혈 피흡 체력', [CHANCE, { key: 'heal', label: '최대 체력의', unit: '%' }], { stack: '이미 있음 — 확률은 더해지고 회복량은 큰 쪽이 쓰입니다' }),
    d('tickHeal', '시간마다 회복', '회복 재생 초마다 리젠 체력', [EVERY, { key: 'heal', label: '최대 체력의', unit: '%' }], { stack: '이미 있음 — 저마다 따로 회복합니다', seed: { seconds: [5, 3, 10], heal: [1, 0.5, 2] } }),
    d('releaseHeal', '해방 시 회복', '회복 해방 만해 레스렉시온 체력', [{ ...PCT, label: '최대 체력의', unit: '%' }]),
    d('winHeal', '승리 시 회복', '회복 승리 이기면 체력', [{ ...PCT, label: '최대 체력의', unit: '%' }], { note: '이긴 뒤 이어지는 모험의 남은 체력에 더해집니다', seed: { pct: [5, 3, 10] } }),
  ] },
  { id: 'dealt', name: '피해 증가', desc: '내가 주는 피해가 늘어납니다', icon: 'i-attack', details: [
    d('dealt', '항상', '피해 데미지 딜 공격'), d('lowHp', '체력이 낮을수록', '피해 데미지 체력 낮을 때 광폭'), d('opener', '전투 시작 직후', '피해 데미지 시작 초반', [PCT, SECONDS]),
    d('riskLow', '리스크가 낮을 때', '피해 데미지 리스크 허무 게이지 낮을 때', [PCT, { key: 'at', label: '게이지', unit: '이하' }]), d('hurtRamp', '피격될 때마다', '피해 데미지 피격 누적', [PCT, { key: 'max', label: '최대', unit: '번', int: true }]),
    d('alternate', '다른 블록을 번갈아 쓸 때', '피해 데미지 블록 교대 번갈아'),
    d('matchup', '속성 상성', '피해 데미지 상성 속성 유리 불리', [{ key: 'strong', label: '유리할 때', unit: '배' }, { key: 'weak', label: '불리할 때', unit: '배' }], { stack: BIG }),
  ] },
  { id: 'taken', name: '받는 피해 감소', desc: '덜 아프게 맞습니다', icon: 'i-guard', details: [d('heavyTaken', '적 강공격', '받는 피해 감소 방어 강공격', [PCT100]), d('lowTaken', '체력이 낮을 때', '받는 피해 감소 방어 체력 낮을 때', [PCT100, { key: 'at', label: '체력', unit: '% 이하', cap: 100 }])] },
  { id: 'crit', name: '치명', desc: '치명타 확률·피해, 치명타가 터질 때', icon: 'i-target', details: [
    d('crit', '치명타 확률', '치명 크리 확률 치확', [PCT100], { seed: { pct: [5, 3, 10] } }), d('critDamage', '치명타 피해', '치명 크리 데미지 치피', [PCT], { seed: { pct: [20, 10, 40] } }),
    d('critNext', '치명타 뒤 다음 블록 피해', '치명 크리 다음 블록 피해'), d('critSpawn', '치명타 시 고유 블록 생성', '치명 크리 블록 생성', [EVERY], { stack: '이미 있음 — 더해지지 않고 짧은 쪽 하나만 쓰입니다' }),
  ] },
  { id: 'block', name: '블록', desc: '블록이 더 나오거나 한 번 더 나갑니다', icon: 'i-deck', details: [
    d('startBlock', '전투 시작 시 블록 생성', '블록 시작 생성', [{ ...PCT, label: '확률' }]), d('hurtBlock', '피격 시 블록 생성', '블록 피격 생성', [CHANCE]), d('blockRepeat', '블록이 한 번 더 나감', '블록 반복 두 번 한번더', [CHANCE]), d('ownShare', '고유 블록이 더 자주', '고유 블록 확률 메인', [PCT100]),
  ] },
  { id: 'chain', name: '체인', desc: '체인을 쓰면 켜집니다', icon: 'i-chain-3', details: [
    d('chainNext', '체인 뒤 다음 블록 피해', '체인 다음 블록 피해', [CHAIN, PCT], { stack: '이미 있음 — 피해는 더해지고 체인 수는 작은 쪽이 쓰입니다' }),
    d('chainShield', '체인을 쓰면 보호막', '체인 보호막 쉴드 실드', [CHAIN, { ...PCT, label: '최대 체력의', unit: '%' }, SECONDS], { stack: '이미 있음 — 보호막은 더해지고 체인 수는 작은 쪽이 쓰입니다' }),
  ] },
  { id: 'evade', name: '회피·버티기', desc: '피하거나 쓰러질 공격을 버팁니다', icon: 'i-pattern-fast', details: [
    d('dodge', '회피율', '회피 피하기', [PCT100]), d('evadePower', '회피하면 힘 증가', '회피 힘 증가', [PCT, SECONDS], { stack: '이미 있음 — 힘은 더해지고 시간은 긴 쪽이 쓰입니다' }),
    d('survive', '쓰러질 공격 한 번 버티기', '버티기 무적 부활 불사', [{ ...SECONDS, label: '무적' }], { stack: BIG, note: '전투당 한 번. 도전의 탑·번호 쟁탈전에서는 꺼집니다', fixed: { off: FX_CONTEXTS } }),
  ] },
  { id: 'release', name: '해방', desc: '해방 시간과 게이지', icon: 'i-release', details: [d('releaseSeconds', '해방 시간 증가', '해방 만해 레스렉시온 시간', [SECONDS]), d('voidGauge', '폭주 블록이 해방 게이지를 채움', '해방 게이지 폭주 블록', [{ key: 'amount', label: '게이지', unit: '만큼' }])] },
  { id: 'risk', name: '리스크·폭주', desc: '리스크 게이지와 폭주 블록', icon: 'i-risk', details: [d('riskGain', '리스크가 덜 오름', '리스크 허무 게이지 감소', [PCT100]), d('voidMult', '폭주 블록이 더 자주', '폭주 블록 확률', [{ key: 'mult', label: '확률', unit: '배' }], { stack: '이미 있음 — 곱해집니다' })] },
  { id: 'race', name: '종족 상대', desc: '사신·퀸시·호로·인간 적에게만', icon: 'i-swap-species', details: [
    d('raceDealt', '그 종족에게 주는 피해', '종족 사신 퀸시 호로 인간 피해', [PCT], { race: true }), d('raceTaken', '그 종족에게 받는 피해 감소', '종족 사신 퀸시 호로 인간 방어', [PCT100], { race: true }), d('raceExtra', '그 종족 타격 시 추가 데미지', '종족 사신 퀸시 호로 인간 추가 데미지', [PCT], { race: true }),
  ] },
  { id: 'trip', name: '모험', desc: '골드와 컨디션 (전투 밖)', icon: 'i-tile-combo', details: [d('goldGain', '모험 골드', '골드 돈'), d('winCondition', '승리 시 컨디션', '컨디션 승리 이기면', [{ key: 'amount', label: '컨디션', unit: '만큼' }])] },
];

export const FX_DETAILS: readonly { group: FxGroup; detail: FxDetail }[] = FX_GROUPS.flatMap((group) => group.details.map((detail) => ({ group, detail })));
/** 새로 넣을 때 보이는 세부 */
export const newDetails = (g: FxGroup): readonly FxDetail[] => g.details.filter((x) => !x.old);
const BY_ID = new Map(FX_DETAILS.map((x) => [x.detail.id, x]));
export const fxDetail = (id: string): { group: FxGroup; detail: FxDetail } | undefined => BY_ID.get(id);
/** 효과 한 줄 → 어느 종류·세부인가 (모르는 종류면 undefined) */
export const detailOf = (f: PatchFx): { group: FxGroup; detail: FxDetail } | undefined => BY_ID.get(f.kind === 'stat' ? `stat:${String(f.stat)}` : f.kind);
/** 같은 효과인가 (종족까지) */
export const sameFx = (a: PatchFx, b: PatchFx): boolean => a.kind === b.kind && a.stat === b.stat && a.race === b.race;

/** 지금 게임의 물건들이 가진 효과 (툴에서 고치기 전 값 — 목록을 만들 때 한 번 읽어 둔다) */
let known: PatchFx[] | null = null;
export function samples(): PatchFx[] {
  if (known) return known;
  const of = (tree: string): unknown => { const raw = PATCH_RAW.get(tree); return raw ? JSON.parse(raw) : null; };
  const gear = of('data/gear/gear') as { legends?: { unique?: PatchFx[] }[] } | null;
  const titles = of('data/titles/titles') as { effects?: PatchFx[] }[] | null;
  known = [...(gear?.legends ?? []).flatMap((l) => l.unique ?? []), ...(titles ?? []).flatMap((t) => t.effects ?? []), ...ENGRAVE_EFFECTS.flatMap((e) => GEAR_GRADES.map((g) => engraveFx(engraveId(e, g)) as PatchFx | null).filter((x): x is PatchFx => !!x))];
  return known;
}
export interface FxRange { def: number; min: number; max: number; /** 지금 게임에 있는 값인가 (아니면 권장 임시값) */ real: boolean }
/** 칸의 기본값(가운데 값)과 권장 범위 */
export function fxRange(det: FxDetail, key: string): FxRange {
  const v = samples().filter((f) => f.kind === det.kind).map((f) => f[key]).filter((x): x is number => typeof x === 'number').sort((a, b) => a - b);
  if (v.length) return { def: v[(v.length - 1) >> 1]!, min: v[0]!, max: v[v.length - 1]!, real: true };
  const [def, min, max] = det.seed?.[key] ?? [1, 1, 1];
  return { def, min, max, real: false };
}
/** 기본값으로 채운 효과 한 줄. from = 바꾸기 전 줄 (같은 뜻의 칸은 수치를 이어 쓴다) */
export function freshFx(det: FxDetail, from?: PatchFx): PatchFx {
  const was = from && detailOf(from)?.detail;
  const f: PatchFx = { kind: det.kind, ...det.fixed };
  if (det.race) f.race = typeof from?.race === 'string' ? from.race : RACE_IDS[0]!;
  for (const x of det.fields) {
    const old = from?.[x.key];
    const twin = was?.fields.find((y) => y.key === x.key);
    f[x.key] = typeof old === 'number' && twin && twin.unit === x.unit && twin.label === x.label && !fieldError(x, old) ? old : fxRange(det, x.key).def;
  }
  return f;
}
/** 숫자 칸 하나가 틀린 까닭 (괜찮으면 '') */
export const fieldError = (x: FxField, v: number): string => (!Number.isFinite(v) || v <= 0 ? '0보다 큰 숫자를 넣어 주세요.' : x.int && !Number.isInteger(v) ? '소수 없이 1, 2, 3처럼 넣어 주세요.' : '');

const n = (v: number): string => v.toLocaleString('ko-KR', { maximumFractionDigits: 4 });
export const rangeText = (det: FxDetail, x: FxField): string => {
  const r = fxRange(det, x.key);
  return `${r.real ? '지금 게임' : '권장'} ${r.min === r.max ? n(r.min) : `${n(r.min)}~${n(r.max)}`}${x.unit}`;
};
/** 막지 않고 알릴 것: 너무 센 값 · 넘치는 몫 */
export function fxWarnings(f: PatchFx): string[] {
  const det = detailOf(f)?.detail;
  if (!det) return [];
  return det.fields.flatMap((x) => {
    const v = f[x.key];
    if (typeof v !== 'number') return [];
    const r = fxRange(det, x.key);
    if (x.cap && v > x.cap) return [`${x.label} ${n(v)}${x.unit.startsWith('%') ? '%' : ''} — ${n(x.cap)} 값을 넘는 몫은 쓰이지 않습니다.`];
    if (x.int && x.small) return [];
    if (x.small ? v < r.min / 3 : v > r.max * 3) return [`${x.label} ${n(v)} — ${r.real ? '지금 게임에서 가장 센 값' : '권장 최대'}(${n(x.small ? r.min : r.max)})의 세 배를 넘습니다. 너무 셀 수 있습니다.`];
    return [];
  });
}

/** 속도 능력치 +%가 실제 빠르기로는 몇 %인가 (게임의 속도 곡선 그대로 — 능력치 15% 가 15% 빨라지는 것이 아니다). 속도 능력치가 아니면 null */
export function realSpeedPct(f: PatchFx): number | null {
  if (f.kind !== 'stat' || (f.stat !== 'bspd' && f.stat !== 'aspd') || typeof f.pct !== 'number') return null;
  return (1 / speedFactorOf(100, 100 + f.pct) - 1) * 100;
}
const about = (v: number): string => v.toLocaleString('ko-KR', { maximumFractionDigits: v < 10 ? 1 : 0 });
/** 속도 능력치 줄 밑에 붙는 설명 ('' = 없음) */
export function speedNote(f: PatchFx): string {
  const v = realSpeedPct(f);
  return v === null ? '' : `능력치가 오르는 양입니다. ${f.stat === 'bspd' ? '블록은' : '일반 공격은'} 실제로 약 ${about(v)}% 빨라집니다.`;
}

/** 게임에 보이는 글 한 줄 */
export const fxText = (f: PatchFx): string => (uniqueFxErrors(f).length ? '쓸 수 없는 옵션' : uniqueFxLines([f as unknown as UniqueFx], FACTIONS[0]!)[0]!);
export const fxListText = (v: PatchFxList): string => (v.length ? v.map(fxText).join(' · ') : '옵션 없음');
/** 무엇이 달라졌나: '+ 지능 +10% · − 방어 +25% · 피해 +5% → +8%' */
export function fxDiffText(from: PatchFxList, to: PatchFxList): string {
  const rows = matchFx(from, to);
  const out = [
    ...rows.gone.map((f) => `뺌: ${fxText(f)}`),
    ...to.flatMap((f, i) => { const was = rows.was[i]; return !was ? [`넣음: ${fxText(f)}`] : fxText(was) !== fxText(f) ? [`${fxText(was)} → ${fxText(f)}`] : []; }),
  ];
  return out.length ? out.join(' · ') : rows.moved ? '순서 바꿈' : '그대로';
}
/** 줄마다 원래 줄 찾기 (같은 종류·종족끼리 앞에서부터) */
export function matchFx(from: PatchFxList, to: PatchFxList): { was: (PatchFx | null)[]; gone: PatchFx[]; moved: boolean } {
  const left = from.map((f, i) => ({ f, i }));
  const at: number[] = [];
  const was = to.map((f) => {
    let k = left.findIndex((x) => fxText(x.f) === fxText(f) && sameFx(x.f, f));
    if (k < 0) k = left.findIndex((x) => sameFx(x.f, f) && !to.some((y) => y !== f && fxText(y) === fxText(x.f)));
    if (k < 0) return null;
    const [hit] = left.splice(k, 1);
    at.push(hit!.i);
    return hit!.f;
  });
  return { was, gone: left.map((x) => x.f), moved: at.some((x, i) => i > 0 && x < at[i - 1]!) };
}

/** 이 옵션들이 1단계 기준 몸의 전투력을 몇 배로 만드나 (어림 — 게임의 전투력 계산 그대로) */
export function fxPowerRatio(list: PatchFxList): number {
  const w = worldRefStat();
  const power = (fx: PatchFxList): number => {
    const params = { ...defaultCombatParams(), playerRefStat: w, playerStats: Object.fromEntries(STAT_IDS.map((s) => [s, w])) as unknown as Stats, liberationEnabled: true };
    const c = emptyCarry();
    addUniqueFx(c, fx.filter((f) => !uniqueFxErrors(f).length) as unknown as UniqueFx[]);
    applyGearToParams(params, c);
    return combatPower(params);
  };
  return power(list) / power([]);
}
/** 이만큼(배) 넘게 오르면 노란 경고 */
export const STRONG_RATIO = 1.3;

/** 흔한 다른 표기(스텟·스테이터스 = 스탯)도 같은 말로 */
const fold = (s: string): string => s.replace(/\s+/g, '').toLowerCase().replace(/스텟|스테이터스|스텍/g, '스탯');
/** '공속증가'·'블속업'처럼 붙여 쓴 꼬리말은 떼고도 찾는다 */
const bare = (w: string): string => w.replace(/(증가|상승|추가|업)$/, '') || w;
/** 검색: 이름·다른 말·큰 종류. 이름이 맞는 것이 앞 */
export function searchFx(q: string): { group: FxGroup; detail: FxDetail }[] {
  const words = q.trim().split(/\s+/).filter(Boolean).map(fold);
  if (!words.length) return [];
  const rank = (x: { group: FxGroup; detail: FxDetail }): number => (words.some((w) => fold(x.detail.name) === w || fold(x.detail.name) === bare(w)) ? 0 : words.every((w) => fold(x.detail.name).includes(w)) ? 1 : 2);
  return FX_DETAILS.filter(({ group, detail }) => { if (detail.old) return false; const hay = fold(`${group.name} ${detail.name} ${detail.words}`); return words.every((w) => hay.includes(w) || hay.includes(bare(w))); }).sort((a, b) => rank(a) - rank(b));
}
export const raceOptions = (): { id: string; name: string }[] => RACE_IDS.map((id) => ({ id, name: raceName(id) }));
