// 붕옥 화면 (GDD 22-3·22-9 → 244장, C.414): 재료 3종으로 붕옥 개발 10단계(반각성 50% → 공명 100%) → 모든 트랙 등급 1위 → 합체 미리보기 → 확인 2번 → 연출.
// 왼쪽 = 붕옥 그림(개발 % 6단계, 불꽃은 뒤)·둘레 재료 3칸·총 효과, 오른쪽 = 고른 것의 상세 + 아래 고정 [강화], 오른쪽 위 탭 [합체][초월자 도감] = 별도 창 (C.425). 종족 문구는 각 트랙의 종족 설정에서 읽는다 (종족 분기 없음). 수치는 BALANCE.provisional.hogyoku.
import { elbowLine } from './bha/elbowLine';
import { rewardGrid } from './bha/rewardGrid';
import { rewardItemsOf } from './rewardItems';
import { BALANCE } from '../config/balance';
import { FACTIONS, getFaction } from '../data/factions';
import { formName, tryGetForm } from '../data/evolution';
import { JADE_NAME, TRADE_CURRENCY_NAME } from '../data/economy';
import { HOGYOKU_MATERIAL_NAMES, HOGYOKU_MATERIAL_ONLY_AT, HOGYOKU_MATERIAL_SOURCE, HOGYOKU_STAGE_NAMES, HOGYOKU_STEP_NAMES, HOGYOKU_TRACK_NAMES, ATTACK_CATEGORY_WORDS, transcendentComboText } from '../data/hogyoku';
import { HOGYOKU_TRACK_IDS, trackCostSum, type HogyokuCost, type HogyokuTrackId } from '../engine/transcend';
import { materialHave } from '../engine/hogyokuMaterials';
import { bulkEnhanceDialog } from './bha/bulkEnhance';
import { costChip, enhanceInfoBox, openEnhancePopup, stepBox, zoomIcon, type EnhancePopup } from './bha/enhancePopup';
import { TRANSCENDENTS, tryGetTranscendent, type TranscendentDef } from '../data/transcendents';
import { roomOf, type FactionConfig } from '../engine/faction';
import { currentStats, effectiveCarry, formDisplayName, refStatOf } from '../engine/evolution';
import type { FusionRecord } from '../engine/runLog';
import type { AttackCategory } from '../data/schema';
import { characterTracks, artSkinOf, artTierIndexOf, developAll, developGate, developReach, type DevelopToResult, hogyokuPercent, fusionGate, fusionInputOf, fusionPreview, statBonusOf, hogyokuDamageOfSave, trackIsTopRank, type DevelopBlock, type FusionBlock, type SaveData, type TrackKey } from '../game';
import { rankOf } from '../engine/rank';
import { button, chip, h, icon, mountApp, notice, panel } from './bha/dom';
import { dexCard, dexGrid } from './bha/dexGrid';
import { iconArt, imageArt, itemDialog } from './bha/itemUi';
import { heroArtOf } from './bha/battle';
import { bindAnim } from './bha/animPlayer';
import { MOSAIC_LOOK_PREFIX, MOSAIC_MARK } from '../data/art/manifest';
import { transcendentNameNode } from './bha/glitchName';

/** 글자·노드 섞인 요소 (초월자 이름 노드를 끼울 때) */
const hx = (tag: string, cls: string, ...parts: (Node | string)[]): HTMLElement => {
  const e = h(tag as 'p', cls);
  e.append(...parts);
  return e;
};
import { showToast, statsBlock } from './bha/nest';
import { artIcon, artSrc } from './bha/artIcon';
import { elementsMark } from './bha/element';
import type { Device } from './bha/device';
import { lcdHead, lcdPage } from './bha/lcdpage';
import { toward } from './bha/nestLogic';
import { rebirthMark } from './rebirthView';
import { rankLabel } from './rankView';
import { shownName } from './displayName';
import { asBack } from './bha/screenBack';

const HX = BALANCE.provisional.hogyoku;
/** 퍼센트 (강마다 +0.1% 라 소수 한 자리까지 — 끝의 .0 은 뺀다) */
const pct = (x: number) => `${Math.round(x * 1000) / 10}%`;

/** 받침이 있으면 '이', 없으면 '가' (한글이 아니면 '이(가)') */
export function subjectParticle(word: string): string {
  const code = word.charCodeAt(word.length - 1) - 0xac00;
  if (code < 0 || code > 11171) return '이(가)';
  return code % 28 === 0 ? '가' : '이';
}

/** 트랙 하나의 이름: 진화체 이름(없으면 단계 이름) */
export function trackName(t: Pick<SaveData, 'factionId' | 'evolution'>): string {
  const f = getFaction(t.factionId);
  return shownName(formDisplayName(t.evolution, f.id));
}

/** 합체가 막힌 이유 한 줄 */
export function fusionBlockText(b: FusionBlock): string {
  switch (b) {
    case 'tab': return '붕옥이 아직 나타나지 않았습니다.';
    case 'resonance': return '붕옥이 공명해야 합니다 — 두 종족 모두 스토리 모험 3챕터 보스를 잡으면.';
    case 'tracks': return '두 캐릭터가 모두 있어야 합니다.';
    case 'develop': return `붕옥 개발을 100%(세 강화 모두 ${HX.trackMax}강)까지 채워야 합니다.`;
    case 'rank': return '두 캐릭터 모두 등급 1위여야 합니다.';
    case 'expedition': return '진행 중인 모험이 있습니다. 모험을 끝내야 합니다.';
    case 'owned': return '이 조합의 초월자는 이미 있습니다 — 다른 분류로 키우세요.';
  }
}

/** 강화가 막힌 이유 한 줄 (트랙 하나) */
export function developBlockText(b: DevelopBlock, track: HogyokuTrackId): string {
  const m = HOGYOKU_MATERIALS.find((x) => x.id === track)!;
  switch (b) {
    case 'tab': return '붕옥이 아직 나타나지 않았습니다.';
    case 'max': return `${m.track} ${HX.trackMax}강 — 더 올릴 강이 없습니다.`;
    case 'resonance': return `공명 전 ${HX.trackHalf}강 한계 — 다른 종족도 스토리 모험 3챕터 보스를 잡으면 붕옥이 공명합니다.`;
    case 'short': return `${m.name}${subjectParticle(m.name)} 모자랍니다 — ${m.from()}에서 얻습니다.`;
  }
}

/** 보유 보너스 한 줄: "초월자 2종 = 전 능력치 +4%" (없으면 null). 붕옥 강화 몫은 C.679 에 % 능력치가 아니라 붕옥 데미지(상태 화면 피해 묶음) */
export function bonusLine(save: Pick<SaveData, 'transcendentDex'>): string | null {
  const b = statBonusOf(save);
  if (b.total <= 0) return null;
  return `초월자 ${save.transcendentDex.length}종 = 전 능력치 +${pct(b.total)}`;
}

/** 붕옥 상태 (GDD 244장 2 안 B): 반각성 → 공명 → 합체 가능 */
export function hogyokuStage(save: SaveData): keyof typeof HOGYOKU_STAGE_NAMES {
  if (!save.hogyoku.resonance) return 'half';
  return fusionGate(save).ok ? 'ready' : 'resonance';
}

/** 강화 트랙 3개 = 재료 3종 (GDD 12-3 v6.015): track 세공·정제·주입 · name 재료(고순도 윤활제·혼백 여과기·영압 결정) · 아이콘 · 얻는 곳.
 *  이름은 data/hogyoku 한 곳. 재료 그림이 없어 지금 스프라이트(보석·별·영압 방울)를 새 이름에 맞춰 대신 (마스터 추천안) */
const MAT_ICONS: Record<HogyokuTrackId, string> = { soul: 'i-rare', shard: 'i-special', essence: 'i-sp' };
export const HOGYOKU_MATERIALS: readonly { id: HogyokuTrackId; icon: string; name: string; track: string; from: () => string }[] = HOGYOKU_TRACK_IDS.map((id) => ({
  id, icon: MAT_ICONS[id] ?? 'i-rare', name: HOGYOKU_MATERIAL_NAMES[id], track: HOGYOKU_TRACK_NAMES[id], from: () => HOGYOKU_MATERIAL_ONLY_AT[id] ?? HOGYOKU_MATERIAL_SOURCE,
}));

type Material = (typeof HOGYOKU_MATERIALS)[number];
export type MaterialId = HogyokuTrackId;

/** 개발 % 단계 이름 (10% 구간, GDD 12-3 "단계 이름은 개발 % 10% 구간 이름으로 남긴다") — 0~9% = '개발 전' */
export function stepNameOf(percent: number): string {
  const i = Math.floor(Math.max(0, Math.min(100, percent)) / 10);
  return i > 0 ? HOGYOKU_STEP_NAMES[i - 1] ?? '' : '개발 전';
}

/** 지금 얻는 총 효과 (GDD 12-2·12-3 v6.406, C.679): main = 붕옥 데미지(내 피해 +%) · parts = 초월자 보유 보너스(전 능력치 +%) */
export function totalEffectText(save: Pick<SaveData, 'hogyoku' | 'transcendentDex'>): { main: string; parts: string } {
  const b = statBonusOf(save);
  return { main: `붕옥 데미지 +${pct(hogyokuDamageOfSave(save))}`, parts: `초월자 ${save.transcendentDex.length}종 · 전 능력치 +${pct(b.total)}` };
}

/** 붕옥 창 선택 (GDD 12-2 v6.014): 강화 트랙(재료 칸) 하나 또는 붕옥 그림(개발 % 요약). 처음 열면 첫 트랙 */
export type HogyokuSel = 'orb' | HogyokuTrackId;
let hogyokuSel: HogyokuSel = HOGYOKU_TRACK_IDS[0]!;

/** 붕옥 그림 단계 (C.423, GDD 12-2 — 사용자 "종합 해방도에 따라 0~19, 20~39, 40~59, 60~79, 80~99, 100일때 모습"):
 *  개발 %(0~100) 로 고른다. 0~59% = 상자 3종(hogyoku.stage1~3) · 60% 부터 드러난 붕옥 · 80~99% 작은 불꽃 · 100% 큰 불꽃 (불꽃은 붕옥 뒤) */
export interface HogyokuLook { art: string; flame: 'hogyoku.flame-calm' | 'hogyoku.flame' | null; band: number }
export function hogyokuLook(percent: number): HogyokuLook {
  const p = Math.max(0, Math.min(100, percent));
  if (p >= 100) return { art: 'hogyoku.orb', flame: 'hogyoku.flame', band: 5 };
  if (p >= 80) return { art: 'hogyoku.orb', flame: 'hogyoku.flame-calm', band: 4 };
  if (p >= 60) return { art: 'hogyoku.orb', flame: null, band: 3 };
  if (p >= 40) return { art: 'hogyoku.stage3', flame: null, band: 2 };
  if (p >= 20) return { art: 'hogyoku.stage2', flame: null, band: 1 };
  return { art: 'hogyoku.stage1', flame: null, band: 0 };
}

/** 큰 불꽃이 켜지는가: 개발 100%(세 트랙 모두 50강)일 때만. 합체 뒤 25강으로 내려가면 꺼진다 */
export function hogyokuFlameOn(save: Pick<SaveData, 'hogyoku'>): boolean {
  return hogyokuLook(hogyokuPercent(save.hogyoku)).flame === 'hogyoku.flame';
}

const absUrl = (src: string) => (typeof document === 'undefined' ? src : new URL(src, document.baseURI).href);

/** 붕옥 그림 칸: 112×116 칸 하나에 상자 그림(112×116)·붕옥(64, 칸 안 24·25 = 상자 속 붕옥 자리)·불꽃(96, 칸 안 8·1 = 불꽃 프레임 안 붕옥 자리 16·24)을 같은 배율(1.5)로 겹친다.
 *  칸 전체가 버튼 — 누르면 개발 % 요약 */
function orbArt(save: SaveData): HTMLButtonElement {
  const per = hogyokuPercent(save.hogyoku);
  const look = hogyokuLook(per);
  const box = h('button', 'bha-hgorb__art') as HTMLButtonElement;
  box.type = 'button';
  box.setAttribute('aria-label', `붕옥 개발 ${per}% 요약`);
  box.dataset.band = String(look.band);
  box.dataset.art = look.art;
  const flameSrc = look.flame ? artSrc(look.flame) : null;
  if (flameSrc) {
    const flame = h('span', `bha-hgorb__flame${look.flame === 'hogyoku.flame-calm' ? ' is-calm' : ''}`);
    flame.style.setProperty('--hg-flame', `url("${absUrl(flameSrc)}")`);
    flame.dataset.flame = look.flame!;
    flame.setAttribute('aria-hidden', 'true');
    box.append(flame);
  }
  const src = artSrc(look.art) ?? artSrc('hogyoku.orb');
  if (src) {
    const img = h('img', `bha-hgorb__img${look.art === 'hogyoku.orb' ? ' is-orb' : ' is-box'}`) as HTMLImageElement;
    img.src = src;
    img.alt = '';
    img.draggable = false;
    box.append(img);
  } else box.append(artIcon('prop.hogyoku', 'i-evolve'));
  return box;
}

/** 왼쪽 판: 가운데 붕옥 그림(누르면 개발 % 요약) · 둘레 재료 3칸 = 강화 트랙(n/50강, 누르면 그 트랙 상세) · 아래 개발 % · 단계 이름 · 지금 얻는 총 효과 */
function orbBoard(save: SaveData, pick: (sel: HogyokuSel) => void): HTMLElement {
  const hg = save.hogyoku;
  const per = hogyokuPercent(hg);
  const board = h('div', 'bha-hgorb');
  board.setAttribute('aria-label', `붕옥 개발 ${per}%`);
  board.dataset.percent = String(per);
  if (hogyokuFlameOn(save)) board.classList.add('is-full');
  const field = h('div', 'bha-hgorb__field');
  const SVG = 'http://www.w3.org/2000/svg';
  const lines = document.createElementNS(SVG, 'svg');
  lines.setAttribute('class', 'bha-hgorb__lines');
  lines.setAttribute('viewBox', '0 0 100 100');
  lines.setAttribute('preserveAspectRatio', 'none');
  lines.setAttribute('aria-hidden', 'true');
  // 재료 칸 → 가운데 붕옥: 꺾임 1번 직각 선 (C.660, 공용 elbowLine) — 왼쪽 위 = 세로 먼저(왼쪽에서 들어옴) · 오른쪽 위 = 가로 먼저(위에서) · 오른쪽 아래 = 세로 먼저(오른쪽에서): 세 선이 서로 다른 쪽에서 들어와 안 겹친다
  const spots: [number, number, 'h' | 'v'][] = [[13, 14, 'v'], [87, 14, 'h'], [87, 86, 'v']];
  HOGYOKU_MATERIALS.forEach((m, i) => {
    const [x, y, bend] = spots[i] ?? [13, 86, 'h'];
    const ln = elbowLine('bha-hgorb__line', x, y, 50, 50, bend);
    ln.dataset.material = m.id;
    lines.append(ln);
  });
  const art = orbArt(save);
  art.dataset.sel = 'orb';
  art.onclick = () => pick('orb');
  field.append(lines, art);
  for (const m of HOGYOKU_MATERIALS) {
    const lv = hg.tracks[m.id] ?? 0;
    const g = developGate(save, m.id);
    const b = h('button', `bha-hgmat bha-hgmat--${m.id}${g.ok ? ' is-ok' : lv >= HX.trackMax ? ' is-max' : ''}`) as HTMLButtonElement;
    b.type = 'button';
    b.dataset.material = m.id;
    b.dataset.sel = m.id;
    b.dataset.level = String(lv);
    b.setAttribute('aria-label', `${m.track}(${m.name}) ${lv} / ${HX.trackMax}강`);
    b.append(h('small', 'bha-hgmat__t', m.track), icon(m.icon), h('b', 'bha-hgmat__n', `${lv}/${HX.trackMax}강`));
    b.onclick = () => pick(m.id);
    field.append(b);
  }
  const who = h('div', 'bha-hgorb__who');
  who.append(h('b', '', `붕옥 개발 ${per}%`), h('small', '', stepNameOf(per)));
  const eff = totalEffectText(save);
  const total = h('p', 'bha-hgorb__total');
  total.setAttribute('aria-label', '지금 얻는 총 효과');
  total.dataset.bonus = String(statBonusOf(save).total);
  total.append(h('span', 'bha-hgorb__totalcap', '지금 얻는 효과'), h('b', '', eff.main), h('small', '', eff.parts));
  who.append(total);
  board.append(field, who);
  return board;
}

/** 상세 칸 줄 하나: 이름표(왼쪽, 줄바꿈 없음) · 값(남는 폭에서 줄바꿈) — 이름표가 폭 0 으로 눌려 한 글자씩 세로로 깨지지 않게 (C.425) */
function hgRow(label: string, value: string | Node, mod?: 'good' | 'bad' | 'em'): HTMLElement {
  const r = h('div', `bha-hgrow${mod ? ` bha-hgrow--${mod}` : ''}`);
  const v = h('span', 'bha-hgrow__value');
  v.append(value);
  r.append(h('span', 'bha-hgrow__label', label), v);
  return r;
}

/** 트랙 하나 지금 효과 한 줄: '33강 · 붕옥 데미지 +33%' (GDD 12-2·12-3 v6.406, C.679 — 세 트랙 모두 강마다 내 피해 +1%) */
export function trackNowText(lv: number): string {
  return `${lv}강 · 붕옥 데미지 +${pct(lv * HX.damagePerStep)}`;
}

/** 강화 창 내용 (GDD 12-2 v6.242): 'n강 → n+1강' · 재료(보유/필요) · 오르는 효과 + 막힌 이유 한 줄(없으면 null). 50강이면 완료 한 줄 */
export function developDialogInfo(save: SaveData, track: HogyokuTrackId): { step: string; cost: string | null; costOk: boolean; gain: string | null; lock: string | null; ok: boolean } {
  const m = HOGYOKU_MATERIALS.find((x) => x.id === track)!;
  const lv = save.hogyoku.tracks[track] ?? 0;
  const g = developGate(save, track);
  if (g.cost === null) return { step: `${lv}강 — 완료`, cost: null, costOk: true, gain: null, lock: developBlockText('max', track), ok: false };
  const first = g.missing[0] ?? null;
  return {
    step: `${lv}강 → ${g.next}강`,
    cost: `${m.name} ${g.have} / ${g.cost}`,
    costOk: g.have >= g.cost,
    gain: `붕옥 데미지 +${pct(HX.damagePerStep)}`,
    lock: first ? developBlockText(first, track) : null,
    ok: g.ok,
  };
}

/** 붕옥 트랙 강화 팝업 오른쪽 (C.824 GDD 12-3 v6.542 — 무기 부위 팝업과 같은 공용 부품, 사용자 2026-12-10 "붕옥 강화도 장비 강화처럼 수정 ㄱㄱ"):
 *  '세공 — 고순도 윤활제' · 'n강 / 50강' · 지금 → 다음(붕옥 데미지) · 얻는 곳 한 줄 · 재료 칩(가진 것 / 필요) · [강화 n+1강][일괄 강화] · 막힌 이유 한 줄 */
export function trackEnhanceInfo(save: SaveData, m: Material, onEnhance: () => void, onBulk: () => void): HTMLElement {
  const lv = save.hogyoku.tracks[m.id] ?? 0;
  const g = developGate(save, m.id);
  const info = developDialogInfo(save, m.id);
  const short = g.cost !== null && g.have < g.cost;
  const block = g.missing[0] ?? null;
  const why = g.ok ? null : block === 'short' ? `${m.name} 모자람` : block === 'max' ? '최대 강화' : block === 'resonance' ? `${HOGYOKU_STAGE_NAMES.resonance} 필요` : '붕옥 없음';
  return enhanceInfoBox({
    data: { material: m.id, level: String(lv) },
    name: m.track, // 무기 부위 이름처럼 짧게 — 재료 이름은 칩에
    level: String(lv), levelMax: ` / ${HX.trackMax}강`,
    now: { label: `지금 ${lv}강`, text: `붕옥 데미지 +${pct(lv * HX.damagePerStep)}` },
    next: g.cost !== null ? { label: `다음 ${g.next}강`, text: `붕옥 데미지 +${pct(g.next * HX.damagePerStep)}` } : null,
    extra: [h('p', 'bha-hgcap', `얻는 곳 · ${m.from()}`)],
    chips: g.cost !== null ? [costChip(m.icon, '', g.cost, g.have, short, m.name, true)] : null,
    enhanceLabel: g.cost !== null ? `강화 ${g.next}강` : '최대 강화',
    why, act: 'hogyoku-enhance', eyebrow: `${m.track} 강화`,
    onEnhance, onBulk,
    note: block && block !== 'short' && block !== 'max' ? info.lock : null,
  });
}

/** 붕옥 트랙 일괄 강화 창 (C.824 GDD 12-3 v6.542): 공용 일괄 강화 창 — 목표 'n강' [<<][<10][<] · [>][10>][>>] (지금+1 ~ 가진 재료·공명으로 갈 수 있는 최고, 최대 50강) ·
 *  재료 합계 칩 · 붕옥 데미지 지금 → 목표 · [취소][강화] */
export function openTrackBulk(save: SaveData, m: Material, done: (target: number) => void): void {
  const from = save.hogyoku.tracks[m.id] ?? 0;
  const reach = developReach(save, m.id);
  if (reach <= from) return;
  const have = materialHave(save, m.id);
  bulkEnhanceDialog({
    id: `hogyoku-bulk-${m.id}`, name: `${m.track} — ${m.name}`, art: iconArt(m.icon), from, reach, hardMax: HX.trackMax, fmt: (n) => `${n}강`,
    capNote: (r) => (r === HX.trackHalf && !save.hogyoku.resonance && trackCostSum(m.id, from, r + 1) <= have
      ? `${HOGYOKU_STAGE_NAMES.resonance} 전에는 ${HX.trackHalf}강까지 올릴 수 있습니다`
      : `${m.name}${subjectParticle(m.name)} 모자라 ${r}강까지 올릴 수 있습니다`),
    rows: (t) => {
      const need = trackCostSum(m.id, from, t);
      const chips = h('div', 'bha-wpcost');
      chips.append(costChip(m.icon, '', need, have, need > have, m.name, true));
      return [chips, stepBox(`지금 ${from}강`, `붕옥 데미지 +${pct(from * HX.damagePerStep)}`, `목표 ${t}강`, `붕옥 데미지 +${pct(t * HX.damagePerStep)}`)];
    },
    onConfirm: done,
  });
}

/** 상세: 붕옥 그림 = 개발 % 요약 — 세 트랙 강 수 · 평균 · 단계 이름 · 반각성/공명 안내 */
function orbDetail(save: SaveData): HTMLElement {
  const hg = save.hogyoku;
  const per = hogyokuPercent(hg);
  const p = panel({ title: '붕옥 개발', aside: `${per}%` });
  p.setAttribute('aria-label', '붕옥 개발 요약');
  p.dataset.percent = String(per);
  const rows = h('div', 'bha-hgrows');
  for (const m of HOGYOKU_MATERIALS) {
    const lv = hg.tracks[m.id] ?? 0;
    rows.append(hgRow(m.track, `${lv} / ${HX.trackMax}강`, lv >= HX.trackMax ? 'good' : undefined));
  }
  const avg = HOGYOKU_MATERIALS.reduce((a, m) => a + (hg.tracks[m.id] ?? 0), 0) / HOGYOKU_MATERIALS.length;
  rows.append(hgRow('평균', `${Math.round(avg * 10) / 10}강 → 개발 ${per}% · ${stepNameOf(per)}`, 'em'));
  p.append(rows, h('p', 'bha-faint', `개발 % = ${HOGYOKU_MATERIALS.map((x) => x.track).join('·')} 평균 ÷ ${HX.trackMax}. 강마다 붕옥 데미지 +${pct(HX.damagePerStep)}(기본 피해 기준). 1~${HX.trackHalf}강 = ${HOGYOKU_STAGE_NAMES.half}, ${HX.trackHalf + 1}강부터 = ${HOGYOKU_STAGE_NAMES.resonance} 필요. 100%(세 강화 모두 ${HX.trackMax}강)면 합체할 수 있습니다. 합체하면 세 강화가 ${HX.afterFusionLevel}강(개발 ${Math.round((HX.afterFusionLevel / HX.trackMax) * 100)}%)으로 돌아가지만 붕옥 데미지 +${pct(HX.trackMax * HOGYOKU_MATERIALS.length * HX.damagePerStep)}는 그대로입니다.`));
  return p;
}

export interface HogyokuHandlers {
  /** 강화 팝업 [강화 n강] = 그 트랙 1강 (저장까지 — 화면은 붕옥 창이 제자리에서 다시 그림). 올랐으면 true */
  onDevelop: (track: HogyokuTrackId) => boolean;
  /** 일괄 강화 창 [강화] = 그 트랙 목표 강까지 한 번에 (저장까지) */
  onDevelopTo: (track: HogyokuTrackId, target: number) => DevelopToResult;
  /** 오른쪽 위 탭 [합체] — 붕옥이 안 보이는 별도 창 */
  onFusion: () => void;
  /** 오른쪽 위 탭 [초월자 도감] — 별도 창 */
  onDex: () => void;
}

/** 붕옥 화면 (GDD 12-2 v6.014, C.425 사용자 재지시 "오른쪽 탭 다 지워" · "재료마다 따로 강화"): 왼쪽 판 = 붕옥 그림 + 강화 트랙 3칸 + 개발 % + 지금 얻는 총 효과,
 *  오른쪽 판 = 고른 것(트랙·붕옥 요약)의 상세 하나 + 아래 고정 [강화][일괄 강화]. 머리 오른쪽 위 탭 [합체][초월자 도감] = 별도 창 */
export function hogyokuView(dev: Device, save: SaveData, hd: HogyokuHandlers): void {
  const sub = h('span');
  const fusionTab = button({ label: '합체', icon: 'i-evolve', size: 'small', onClick: hd.onFusion });
  fusionTab.dataset.sc = 'hogyoku-fusion';
  if (fusionGate(save).ok) fusionTab.classList.add('is-on');
  const dexTab = button({ label: `초월자 도감 ${save.transcendentDex.length}/${TRANSCENDENTS.length}`, icon: 'i-dex', size: 'small', onClick: hd.onDex });
  dexTab.dataset.sc = 'hogyoku-dex';
  const head = lcdHead({ title: '붕옥', sub, aside: [fusionTab, dexTab] });

  // 오른쪽 판 = 붕옥 개발 요약 하나 (C.824): 재료 칸을 누르면 무기 부위처럼 가운데 강화 팝업 — 옛 '고른 트랙 상세 + [강화하기] → 별도 창' 대체
  const detail = h('div', 'bha-hgdetail');
  detail.setAttribute('aria-live', 'polite');
  let board: HTMLElement;
  let pop: EnhancePopup | null = null;
  let popTrack: HogyokuTrackId | null = null;
  /** 값이 바뀌면 제자리에서: 왼쪽 판 · 오른쪽 요약 · 합체 탭 표시 · (열려 있으면) 팝업 오른쪽 */
  const redraw = () => {
    const next = orbBoard(save, pick);
    board.replaceWith(next);
    board = next;
    markSel();
    detail.replaceChildren(orbDetail(save));
    fusionTab.classList.toggle('is-on', fusionGate(save).ok);
    pop?.refresh();
  };
  const markSel = () => board.querySelectorAll<HTMLElement>('[data-sel]').forEach((b) => {
    b.classList.toggle('is-on', b.dataset.sel === popTrack); // 팝업이 열린 칸만 (무기 부위 카드처럼 — 처음엔 고른 칸 없음)
    b.setAttribute('aria-pressed', String(b.dataset.sel === popTrack));
  });
  const enhance = () => {
    if (popTrack && hd.onDevelop(popTrack)) redraw();
  };
  const bulk = () => {
    const m = HOGYOKU_MATERIALS.find((x) => x.id === popTrack);
    if (!m) return;
    openTrackBulk(save, m, (target) => {
      const r = hd.onDevelopTo(m.id, target);
      if (!r.ok) return void showToast({ eyebrow: `${m.track} 강화`, title: '강화할 수 없습니다', meta: r.reason === 'target' ? '목표가 맞지 않습니다' : developBlockText(r.reason, m.id) }, 0, 2400);
      redraw();
      showToast({ eyebrow: `${m.track} 일괄 강화`, title: `${r.from}강 → ${r.level}강`, meta: `${m.name} ${r.spent} · 붕옥 개발 ${hogyokuPercent(save.hogyoku)}%` }, 0, 2400);
    });
  };
  const openTrack = (m: Material) => {
    pop?.close();
    popTrack = m.id;
    const p = openEnhancePopup(page, {
      data: { material: m.id },
      label: `${m.track} 강화`,
      // 그림 칸 = 큰 재료 아이콘만 (C.833: 트랙 이름은 오른쪽 제목 하나 — 그림 칸 라벨 '세공' 중복 제거)
      pic: (pic) => pic.append(zoomIcon(pic, m.icon)),
      info: () => trackEnhanceInfo(save, m, enhance, bulk),
      onClose: () => {
        if (pop === p) { pop = null; popTrack = null; markSel(); }
      },
    });
    pop = p;
    markSel();
  };
  const pick = (sel: HogyokuSel) => {
    hogyokuSel = sel;
    markSel();
    const m = HOGYOKU_MATERIALS.find((x) => x.id === sel);
    if (m) openTrack(m);
  };
  board = orbBoard(save, pick);
  markSel();
  detail.replaceChildren(orbDetail(save));
  const right = h('div', 'bha-hgright');
  right.append(detail);
  const { left } = lcdPage(dev.view, { cls: 'bha-hogyoku-page bha-hogyoku-main' }, head, [board], [right]);
  const page = left.parentElement as HTMLElement; // 팝업 자리 = 본문(머리 아래 두 열) — CSS .bha-hogyoku-main .bha-lcdpage__body { position: relative }
}

/** 일괄 강화 미리 계산 (확인 창 문구): 세이브를 건드리지 않고 복사본으로 developAll */
export function developAllPreview(save: SaveData): HogyokuCost {
  return developAll(structuredClone(save)).gained;
}

/** 일괄 강화 결과 한 줄: '세공 +3강 · 정제 +2강' (오른 것만) */
export function gainedText(g: HogyokuCost): string {
  return HOGYOKU_MATERIALS.filter((m) => g[m.id] > 0).map((m) => `${m.track} +${g[m.id]}강`).join(' · ') || '오른 강 없음';
}

/** 처음 열면 첫 트랙(세공) 선택 — 붕옥 창을 새로 열 때 부른다 */
export function resetHogyokuSel(): void {
  hogyokuSel = HOGYOKU_TRACK_IDS[0]!;
}

/** 슬롯의 두 캐릭터를 종족 설정 순서(FACTIONS 목록 순)로 (C.425 합체 창 "왼쪽 호로·오른쪽 사신" — 종족 id 분기 없이 설정 순서) */
export function tracksInFactionOrder(save: SaveData): Pick<SaveData, TrackKey>[] {
  const order = (id: string) => FACTIONS.findIndex((f) => f.id === id);
  return [...characterTracks(save)].sort((a, b) => order(a.factionId) - order(b.factionId)); // 초월자 트랙은 합체 재료가 아니다 (GDD 12-4 v6.028)
}

/** 캐릭터 그림 (방 그림과 같은 규칙 — 진화 외형·스킨 포함). 그림이 없으면 아이콘 */
export function trackArt(t: Pick<SaveData, TrackKey>): HTMLElement {
  const f = getFaction(t.factionId);
  const art = heroArtOf(roomOf(f), t.factionId, artTierIndexOf(t), artSkinOf(t));
  const box = h('span', 'bha-dexart');
  if (art.src) {
    const img = imageArt(art.src);
    img.style.setProperty('--art-scale', String(art.scale));
    img.style.setProperty('--art-dy', `${art.offsetY}%`);
    box.append(img);
  } else box.append(icon('i-evolve'));
  return box;
}

/** 캐릭터 상세 창 (합체 창 [상세 보기]): 공용 상세 창 틀(itemDialog, 도감 상세와 같은 틀) — 단계·등급·속성·히든·환생 + 능력치 표 */
function trackDetailDialog(save: SaveData, t: Pick<SaveData, TrackKey>): void {
  const f = getFaction(t.factionId);
  const inp = fusionInputOf(t);
  const top = trackIsTopRank(t);
  const rows = h('div', 'bha-hgrows');
  rows.append(
    hgRow('단계', `${t.evolution.tierIndex + 1}단계 ${f.tierNames[t.evolution.tierIndex] ?? ''}`),
    hgRow('등급', top ? `${rankLabel(f, rankOf(t.rank))} ✓` : `${rankLabel(f, rankOf(t.rank))} (합체엔 ${rankLabel(f, 1)} 필요)`, top ? 'good' : 'bad'),
    hgRow('속성', elementsMark([...inp.elements], f.id)),
    hgRow('진화체', inp.hidden ? '히든 진화체' : '일반 진화체'),
    hgRow(f.rebirth.name, `${inp.rebirths}회`),
  );
  const stats = statsBlock(f.id, currentStats(t.evolution, f.id, statBonusOf(save).total), t.evolution.ev, refStatOf(BALANCE.provisional.stats.tierTotals.length - 1), effectiveCarry(t.evolution)); // 4단계는 상한 안으로 자른 계승분 (C.575)
  itemDialog({ heading: `${f.name} · 합체 재료`, name: trackName(t), desc: '', art: trackArt(t), hero: true, cls: 'bha-dexmodal bha-hgtrackmodal', content: [rows, stats], actions: [] });
}

/** 합체 조건 하나 (GDD 12-2 v6.040 아래 띠 칩): 짧은 이름표 + 충족 여부 + 자세한 이유(칩을 누르면 띠 한 줄에) */
export interface FusionCond { key: FusionBlock; short: string; ok: boolean; detail: string }

/** 합체 조건 칩 5개 (순서 = 붕옥 100% · 공명 · 둘 다 1위 · 모험 없음 · 조합 미보유 — 화면 문구는 '원정' 대신 '모험', 159장) + 두 캐릭터가 없으면 맨 앞에 '두 캐릭터'. 막힌 이유 첫 번째 = 이 순서의 첫 ✗ */
export function fusionConds(save: SaveData): FusionCond[] {
  const missing = new Set(fusionGate(save).missing);
  const out: FusionCond[] = [];
  const add = (key: FusionBlock, short: string, ok: string, ng: string) => out.push({ key, short, ok: !missing.has(key), detail: missing.has(key) ? ng : ok });
  if (missing.has('tab')) add('tab', '붕옥', '', fusionBlockText('tab'));
  if (missing.has('tracks')) add('tracks', '두 캐릭터', '', fusionBlockText('tracks'));
  add('develop', '붕옥 100%', '붕옥 개발 100% — 완료.',
    `붕옥 개발 100% 필요 — 지금 ${hogyokuPercent(save.hogyoku)}% (${HOGYOKU_MATERIALS.map((m) => `${m.track} ${save.hogyoku.tracks[m.id] ?? 0}`).join(' · ')}강 / 각 ${HX.trackMax}강).`);
  add('resonance', HOGYOKU_STAGE_NAMES.resonance, `${HOGYOKU_STAGE_NAMES.resonance} — 완료.`, fusionBlockText('resonance'));
  const notTop = tracksInFactionOrder(save).filter((t) => !trackIsTopRank(t)).map((t) => `${getFaction(t.factionId).name} ${rankLabel(getFaction(t.factionId), rankOf(t.rank))}`);
  add('rank', '둘 다 1위', '두 캐릭터 모두 등급 1위 — 완료.', `두 캐릭터 모두 등급 1위여야 합니다 — 지금 ${notTop.join(' · ')}.`);
  add('expedition', '모험 없음', '진행 중인 모험 없음 — 완료.', fusionBlockText('expedition'));
  // 결과 초월자는 숨긴다 (GDD 12-4 v6.242 "합체 결과는 숨긴다") — 조합·이름 없이 가졌는지만
  add('owned', '조합 미보유', '아직 없는 조합 — 완료.', fusionBlockText('owned'));
  return out;
}

/** 합체 부모 카드 (사용자 v6.013 결정 유지 — 사각형·그림·[상세 보기]): 종족 이름표 · 그림 · 진화체 이름 · 단계 · 분류 칩 · 등급 칩 */
function fusionParentCard(save: SaveData, t: Pick<SaveData, TrackKey>, i: number): HTMLElement {
  const f = getFaction(t.factionId);
  const inp = fusionInputOf(t);
  const top = trackIsTopRank(t);
  const card = h('section', 'bha-fuse__parent');
  card.dataset.faction = t.factionId;
  card.setAttribute('aria-label', `${f.name} · ${trackName(t)}`);
  const chips = h('div', 'bha-fuse__chips');
  const cat = chip(ATTACK_CATEGORY_WORDS[inp.category]);
  cat.dataset.category = inp.category;
  const rank = chip(rankLabel(f, rankOf(t.rank)), top ? 'rare' : 'danger');
  rank.dataset.top = String(top);
  chips.append(cat, rank);
  const more = button({ label: '상세 보기', icon: 'i-chevron-right', size: 'small', block: true, onClick: () => trackDetailDialog(save, t) });
  more.dataset.sc = `fusion-detail-${i}`;
  card.append(
    h('span', 'bha-fuse__fac', f.name), trackArt(t),
    h('b', 'bha-fuse__name', trackName(t)),
    h('small', 'bha-fuse__tier', `${t.evolution.tierIndex + 1}단계 ${f.tierNames[t.evolution.tierIndex] ?? ''}`.trim()),
    chips, more,
  );
  return card;
}

/** 부모 → 결과 잇는 선 (가운데 ＋ 표, 결과 쪽 화살촉). 합체 가능이면 은은한 반짝임(움직임 줄이기면 정지) */
function fusionLink(side: 'left' | 'right'): HTMLElement {
  const link = h('span', `bha-fuse__link bha-fuse__link--${side}`);
  link.setAttribute('aria-hidden', 'true');
  link.append(h('span', 'bha-fuse__plus', '＋'));
  return link;
}

/** 가운데 결과 카드 (GDD 12-4 v6.242 "합체 결과는 숨긴다" — 사용자 "조건 다 채워도 그냥 검정 실루엣에 이름 ???로만"):
 *  조건과 상관없이 늘 검은 실루엣 + 이름 '???'. 실루엣 = 두 부모 그림을 겹쳐 검게(결과 초월자 그림은 쓰지 않는다 — 모양으로도 드러나지 않게).
 *  이미 가진 조합이면 막힘 이유 한 줄만 (조합 칩·얻는 것·머리 글 없음) */
function fusionResultCard(save: SaveData, tracks: readonly Pick<SaveData, TrackKey>[]): HTMLElement {
  const owned = fusionPreview(save).owned;
  const card = h('section', 'bha-fuse__result');
  card.setAttribute('aria-label', '합체 결과');
  card.dataset.owned = String(owned);
  const artBox = h('div', 'bha-fuse__resart');
  if (tracks.length) {
    const ghost = h('div', 'bha-fuse__ghost');
    ghost.setAttribute('aria-hidden', 'true');
    for (const t of tracks) ghost.append(trackArt(t));
    artBox.append(ghost);
  } else artBox.append(transcendentArt(false));
  card.append(artBox, h('b', 'bha-fuse__resname', '???'));
  if (owned) card.append(h('p', 'bha-fuse__resnote', fusionBlockText('owned')));
  return card;
}

/** 합체 창 (GDD 12-2 v6.040 "합체 창 배치 다시" — 여신전생 악마 합체·드퀘 몬스터즈 배합처럼 부모 둘 → 가운데 결과):
 *  가로 한 줄 [첫 종족 카드] ─＋→ [결과 카드(크게)] ←＋─ [둘째 종족 카드] (종족 설정 순서) + 아래 띠 = 조건 칩 5개(누르면 자세한 이유 한 줄) · 오른쪽 큰 [합체].
 *  '되돌릴 수 없다' 경고는 확인 창에서만 (확인 1 → 확인 2 → 자동 백업 흐름 그대로). 붕옥은 안 보인다 */
export function fusionPickView(dev: Device, save: SaveData, hd: { onPreview: () => void }): void {
  const tracks = tracksInFactionOrder(save);
  const sub = h('span', '', `${tracks.map((t) => getFaction(t.factionId).name).join(' + ')} → 초월자 `);
  const head = lcdHead({ title: '합체', sub });
  const fg = fusionGate(save);
  const stage = h('div', `bha-fuse${fg.ok ? ' is-ready' : ''}`);
  stage.setAttribute('aria-label', '합체할 두 캐릭터와 결과');
  const parents = tracks.map((t, i) => fusionParentCard(save, t, i));
  const result = fusionResultCard(save, tracks);
  stage.append(parents[0] ?? h('section', 'bha-fuse__parent is-empty'), fusionLink('left'), result, fusionLink('right'), parents[1] ?? h('section', 'bha-fuse__parent is-empty'));
  // 아래 띠: 조건 칩 한 줄 + 이유 한 줄(기본 = 첫 번째 막힌 이유, 칩을 누르면 그 조건의 자세한 이유) + 오른쪽 [합체]
  const conds = fusionConds(save);
  const first = conds.find((c) => !c.ok);
  const why = h('p', `bha-fusestrip__why${first ? ' is-bad' : ' is-ok'}`, first ? first.detail : '조건을 모두 채웠습니다 — 합체할 수 있습니다.');
  why.setAttribute('aria-live', 'polite');
  const chipRow = h('div', 'bha-fusestrip__conds');
  chipRow.setAttribute('aria-label', '합체 조건');
  const btns = conds.map((c) => {
    const b = h('button', `bha-fusecond ${c.ok ? 'is-ok' : 'is-bad'}`, `${c.ok ? '✓' : '✗'} ${c.short}`) as HTMLButtonElement;
    b.type = 'button';
    b.dataset.cond = c.key;
    b.dataset.ok = String(c.ok);
    b.setAttribute('aria-pressed', 'false');
    b.title = c.detail;
    b.addEventListener('click', () => {
      const on = b.getAttribute('aria-pressed') !== 'true';
      for (const x of btns) x.setAttribute('aria-pressed', 'false');
      b.setAttribute('aria-pressed', String(on));
      const shown = on ? c : first;
      why.textContent = shown ? shown.detail : '조건을 모두 채웠습니다 — 합체할 수 있습니다.';
      why.className = `bha-fusestrip__why${shown && !shown.ok ? ' is-bad' : ' is-ok'}`;
    });
    return b;
  });
  chipRow.append(...btns);
  const info = h('div', 'bha-fusestrip__info');
  info.append(chipRow, why);
  const go = button({ label: '합체', icon: 'i-chevron-right', variant: fg.ok ? 'danger' : 'ghost', disabled: !fg.ok, onClick: hd.onPreview });
  go.classList.add('bha-fusestrip__go');
  go.dataset.sc = 'hogyoku-preview';
  const strip = h('div', 'bha-fusestrip');
  strip.append(info, go);
  lcdPage(dev.view, { cls: 'bha-hogyoku-page bha-hgfusion-page', cols: 'minmax(0, 1fr)', foot: [strip] }, head, [stage], []);
}

/** 초월자 그림 칸 (C.430): 데이터 art 키의 그림이 있으면 그 그림(대기 프레임 반복 — 태초 = 검은 구슬 + 후광), 없으면 아이콘 자리 표시.
 *  못 모은 것은 실루엣·? (그림이 있어도 보여 주지 않는다) */
export function transcendentArt(known: boolean, def?: Pick<TranscendentDef, 'id' | 'art' | 'model'>): HTMLElement {
  const box = h('span', `bha-dexart${known ? '' : ' is-silhouette'}`);
  // 그림 키(art) 또는 조각 모델(model — C.431, 화면 관찰자가 합성 그림으로 바꿔 끼움)
  const key = def?.art ?? (def?.model ? `${MOSAIC_LOOK_PREFIX}${def.id}` : undefined);
  const art = known && key ? heroArtOf(roomOf(FACTIONS[0]!), FACTIONS[0]!.id, 0, key) : null;
  if (art?.src && (art.src.includes(MOSAIC_MARK) || (def?.art && art.src.includes(def.art.replace(/\./g, '-'))))) {
    const img = h('img', 'bha-itemart bha-itemart--img bha-trart') as HTMLImageElement;
    img.src = art.src;
    img.alt = '';
    img.draggable = false;
    if (art.scale !== 1) img.style.setProperty('--art-scale', String(art.scale)); // 조각 모델 표시 배율 (GDD 12-4 v6.037)
    box.classList.add('has-art');
    box.dataset.art = key!;
    box.append(img);
    bindAnim(box, img, art)?.setLoop('idle');
    return box;
  }
  box.append(icon(known ? 'i-evolve' : 'i-unknown'));
  return box;
}

/** 초월자 도감 창 (C.425, GDD 12-2 "기존 도감 화면 형식"): 진화체 도감과 같은 바둑판 카드(dexGrid·dexCard) — 누르면 공용 상세 창.
 *  모은 것 = 이름·컨셉·몇 번째 합체, 못 모은 것 = ??? (조합도 숨김 — GDD 12-4 v6.242 합체 결과는 숨긴다). 붕옥은 안 보인다 */
export function transcendentDexView(dev: Device, save: SaveData): void {
  const owned = new Map(save.transcendentDex.map((e) => [e.id, e]));
  const grid = dexGrid('초월자');
  grid.dataset.owned = String(owned.size);
  for (const d of TRANSCENDENTS) {
    const got = owned.get(d.id);
    const card = got
      ? dexCard({
        name: d.name, unknown: false, art: transcendentArt(true, d), marks: null, badge: `${got.fusionIndex}번째`,
        onOpen: () => itemDialog({ heading: `초월자 ${d.order}`, name: d.name, desc: '', art: transcendentArt(true, d), hero: true, cls: 'bha-dexmodal', actions: [],
          content: [h('p', 'bha-mddetail__body', d.concept), h('p', 'bha-faint', `${got.fusionIndex}번째 합체로 얻었습니다. 조합: ${transcendentComboText(d.combo)}`)] }),
      })
      : dexCard({
        name: '???', unknown: true, art: transcendentArt(false), marks: null,
        onOpen: () => itemDialog({ heading: `초월자 ${d.order}`, name: '미발견', desc: '아직 만나지 못한 초월자. 합체해야 정체를 알 수 있습니다.', art: transcendentArt(false), hero: true, cls: 'bha-dexmodal', actions: [] }),
      });
    card.dataset.transcendent = d.id;
    card.dataset.owned = String(!!got);
    grid.append(card);
  }
  const sub = h('span');
  const line = bonusLine(save);
  sub.append('모음 ', h('b', '', String(owned.size)), ` / ${TRANSCENDENTS.length} · ${line ? `보유 보너스 ${line}` : `1종마다 전 능력치 +${pct(HX.perTranscendentBonus)}`}`);
  const nodes: HTMLElement[] = [grid];
  if (owned.size >= TRANSCENDENTS.length) nodes.unshift(notice('rare', '초월자 6종을 모두 모았습니다. 칭호 「붕옥 완성」. 이후 합체는 막히고 육성은 계속됩니다.', { title: '붕옥 완성' }));
  lcdPage(dev.view, { cls: 'bha-dex-page bha-dexgrid-page bha-hgdex-page', cols: 'minmax(0, 1fr)' }, lcdHead({ title: '초월자 도감', sub }), nodes, []);
}

/** 합체 판정 줄 한 캐릭터: 종족 · 이름 · 속성 · 진화체 분류(초월자 조합 — GDD 12-4 v6.037, 쉬운 말) · 히든 · 환생 */
function charCard(t: Pick<SaveData, TrackKey>): HTMLElement {
  const f = getFaction(t.factionId);
  const inp = fusionInputOf(t);
  const p = panel({ title: `${f.name} · ${trackName(t)}`, aside: elementsMark([...inp.elements], f.id) });
  p.dataset.faction = t.factionId;
  const line = h('p', 'bha-small');
  line.append(`진화체 분류 ${ATTACK_CATEGORY_WORDS[inp.category]} · ${inp.hidden ? '히든 진화체' : '일반 진화체'} · 환생 ${inp.rebirths}회 `);
  const mark = rebirthMark(inp.rebirths);
  if (mark) line.append(mark);
  p.append(line);
  return p;
}

/** 합체로 사라지는 것 / 남는 것 (GDD 22-3) */
export function fusionLists(): { gone: string[]; keeps: string[] } {
  return {
    gone: [
      '지금 두 캐릭터 (초월자 도감에 전시되고, 초월자로 이어서 키웁니다)',
      '두 캐릭터 자리의 능력치·노력치·진화·특성·탐색한 방·등급·등급 이력·수련·환생 횟수 — 새 두 캐릭터는 1단계 완전 초기 (환생 계승 없음)',
      `붕옥 강화 세 가지의 ${HX.afterFusionLevel + 1}~${HX.trackMax}강 진행 (다음 합체를 위해 다시 강화)`,
    ],
    keeps: [
      '초월자 = 새 캐릭터 하나: 두 캐릭터의 능력치(높은 쪽)·블록·특성·속성 강화를 그대로 이어받습니다. 진화·등급전·환생 없음, 시간이 지나도 수치가 안 닳습니다',
      '도감·칭호 기록, 초월자 도감',
      `붕옥 강화 ${HX.afterFusionLevel}강까지·공명, 붕옥 데미지 +${pct(HX.trackMax * HOGYOKU_MATERIALS.length * HX.damagePerStep)} (새 캐릭터에도)`,
      `음식·가진 타일·${TRADE_CURRENCY_NAME}·${JADE_NAME}·남은 붕옥 재료`,
      '보스 도감·입은 스킨 · 스토리 모험 진행(초월자가 이어받음 — 새 두 캐릭터는 처음부터)',
    ],
  };
}

/** 합체 확인 1 (미리보기): 왼쪽 = 두 캐릭터, 오른쪽 = "이 조합이면 ○○" + 사라짐/남음 + [다음 — 최종 확인] */
export function fusionConfirmView(dev: Device, save: SaveData, hd: { onNext: (def: TranscendentDef) => void }): void {
  const pv = fusionPreview(save);
  const head = lcdHead({ title: '초월자 합체 — 확인 1/2', sub: `${characterTracks(save).map((t) => getFaction(t.factionId).name).join(' + ')} → 초월자` });
  const left: HTMLElement[] = characterTracks(save).map(charCard);
  const right: HTMLElement[] = [];
  if (pv.def) {
    // 결과는 합체 연출에서 처음 드러난다 (GDD 12-4 v6.242 합체 결과는 숨긴다): 실루엣 + '???'
    const p = panel({ title: '합체 결과', mod: 'accent' });
    p.setAttribute('aria-label', '합체 미리보기');
    p.append(transcendentArt(false), h('p', 'bha-lcdpage__title', '「???」')); // 쓰는 법·규칙 덧붙임 줄 삭제 (C.671, 사용자 2026-12-07 "지워; 저게 왜필요해 대체")
    if (save.transcendentDex.length === 0) p.append(h('p', 'bha-small', `첫 초월자 보상: ${JADE_NAME} +${HX.firstTranscendentJade}`));
    right.push(p);
  }
  const lists = fusionLists();
  const ul = (items: string[]) => {
    const u = h('ul', 'bha-stack bha-stack--tight');
    for (const t of items) u.append(h('li', 'bha-small', t));
    return u;
  };
  left.push(panel({ title: '사라지는 것' }, ul(lists.gone)), panel({ title: '남는 것' }, ul(lists.keeps)));
  const next = button({ label: '다음 — 최종 확인', icon: 'i-chevron-right', variant: 'danger', block: true, disabled: !pv.def, onClick: () => pv.def && hd.onNext(pv.def) });
  next.dataset.sc = 'fusion-next';
  right.push(next);
  lcdPage(dev.view, { cls: 'bha-hogyoku-page bha-fusion-page' }, head, left, right);
}

/** 최종 확인(확인 2) 문구 */
export function fusionFinalText(def: TranscendentDef): { title: string; body: string } {
  void def; // 이름은 연출에서 처음 드러난다 (GDD 12-4 v6.242)
  return { title: '합체 최종 확인', body: '되돌릴 수 없습니다. 두 캐릭터는 초월자 하나가 되어 이어서 키우고, 새 두 캐릭터가 1단계부터 시작합니다. (직전 상태는 자동 백업됩니다)' };
}

/**
 * 합체 연출: 하얗게 바랬다가 돌아오며 문구 3줄 → 결과(초월자 이름·컨셉, 사라진 두 캐릭터, 새 두 트랙 1단계, 보상) + [둥지로].
 * 3.4초 뒤 결과, [건너뛰기]로 바로. 환생 연출과 같은 bha-evolve 틀
 */
export function fusionView(root: HTMLElement, faction: FactionConfig, record: FusionRecord, save: SaveData, onDone: () => void): void {
  const def = tryGetTranscendent(record.transcendentId)!;
  let timer: ReturnType<typeof setTimeout> | undefined;
  const linesSection = h('section');
  const lines = h('div', 'bha-evolve__lines');
  lines.setAttribute('aria-live', 'polite');
  ['붕옥 합체.', '두 캐릭터가 합체했습니다.', null].forEach((t, i) => {
    const line = t === null ? hx('p', 'bha-evolve__line', '초월자 「', transcendentNameNode(def), '」.') : h('p', 'bha-evolve__line', t);
    line.style.setProperty('--k', String(i));
    lines.append(line);
  });
  const result = h('section', 'bha-evolve__result');
  result.hidden = true;
  const show = () => {
    if (timer !== undefined) clearTimeout(timer);
    linesSection.hidden = true;
    result.hidden = false;
  };
  linesSection.append(h('span'), lines, asBack(button({ label: '건너뛰기', variant: 'ghost', onClick: show })));

  const main = h('div', 'bha-evolve__resmain');
  main.append(transcendentArt(true, def), h('span', 'bha-evolve__eyebrow', `${record.index}번째 합체 · 초월자`), hx('h1', 'bha-evolve__title', transcendentNameNode(def)), h('p', 'bha-evolve__path', def.concept));
  const home = asBack(button({ label: toward(faction.nestName), icon: 'i-nest', variant: 'primary', size: 'lg', block: true, onClick: () => {
    if (timer !== undefined) clearTimeout(timer);
    onDone();
  } }));
  main.append(home);
  const side = h('div', 'bha-evolve__resside');
  const got = panel({ title: '합체 결과' });
  const dl = h('dl', 'bha-infotable');
  const row = (label: string, value: string) => {
    const r = h('div', 'bha-info__row bha-info__row--stack');
    r.append(h('dt', '', label), h('dd', '', value));
    dl.append(r);
  };
  row('하나가 된 두 캐릭터', record.characters.map((c) => {
    const f = getFaction(c.factionId);
    const form = c.formId ? tryGetForm(c.formId) : undefined;
    return `${f.name} ${shownName(form ? formName(form, f.id, c.elements) : f.tierNames[c.tierIndex]!)}`;
  }).join(' + '));
  row('새로 시작', characterTracks(save).map((t) => `${getFaction(t.factionId).name} 1단계 ${getFaction(t.factionId).tierNames[0]}`).join(' · '));
  row('초월자로 이어서', `${def.name} — 두 캐릭터가 키운 것을 그대로 (진화·${faction.rankBattleName}·${faction.rebirth.name} 없음)`);
  row('초월자 도감', `${save.transcendentDex.length} / ${TRANSCENDENTS.length}`);
  const bonus = bonusLine(save);
  if (bonus || !record.jade) row('보상', bonus || '없음');
  got.append(dl);
  if (record.jade) got.append(rewardGrid(rewardItemsOf(faction, save, [{ kind: 'jade', n: record.jade }]))); // 받은 영옥 = 획득 보상 바둑판 (GDD 6-12 v6.350, C.633)
  side.append(got);
  if (save.transcendentDex.length >= TRANSCENDENTS.length) side.append(chip('칭호 「붕옥 완성」', 'rare'));
  result.append(main, side);

  mountApp(root, { cls: 'bha-evolve bha-rebirth bha-fusion' }, h('span', 'bha-evolve__burst'), linesSection, result);
  timer = setTimeout(show, 3400);
}
