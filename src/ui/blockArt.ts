// 블록 → 안 그림 고르기 (GDD 7-6, C.998): 블록창·흡수 후보·전투 바·모험·상태·도감·무기 능력이 모두 이 규칙 하나를 쓴다.
// 순서 = 진화체 전용(forms) → 물공 블록(phys, 속성별) → 블록 id(traits) → 계열 기본(종족 설정 families[].blockArt) → 없음(글자).
// 배정은 데이터(src/data/blockArtMap.json)만 — 종족·속성 분기 없음. 표에 없는 종족은 계열 기본 그림으로 내려간다.
import MAP from '../data/blockArtMap.json';
import { FACTIONS } from '../data/factions';
import { formRelease, tryGetForm } from '../data/evolution';
import { FORM_RELEASES } from '../data/evolution/releases';
import { physBlockName } from '../data/evolution/physBlocks';
import { getTrait, traitNameWithElement, TRAITS } from '../data/traits';
import { blockPlainName, formBlockGloss, formBlockTarget, formBlockText, formMainTraitId, traitIsFormBlock } from '../engine/evolution/formBlock';
import type { FactionConfig } from '../engine/faction';
import { h } from './bha/dom';
import { blockArtUrl, blockTileEl, type BlockTileKind } from './bha/blockTile';
import { v2AttackKind } from './bha/v2/battle';

type Row = Partial<Record<string, string>>;
type Table = Readonly<Record<string, Row>>;
const T = MAP as unknown as { provisional: string[]; forms: Table; phys: Table; traits: Table };
const of = (table: Table, id: string | null | undefined, factionId: string): string | null => (id ? table[id]?.[factionId] ?? table[id]?.['*'] ?? null : null);

/** 그림 키 (순수). own = 이 블록이 지금 진화체의 고유 블록으로 바뀐 블록인가 */
export function pickBlockArt(faction: Pick<FactionConfig, 'id' | 'families'>, b: { traitId?: string | null; family?: string | null; own?: boolean; formId?: string | null }): string | null {
  if (b.own && b.formId) {
    const form = of(T.forms, b.formId, faction.id);
    if (form) return form;
    if (formBlockTarget(b.formId, faction.id)?.tech === 'phys') {
      const phys = of(T.phys, tryGetForm(b.formId)?.label.elements[0], faction.id);
      if (phys) return phys;
    }
  }
  return of(T.traits, b.traitId, faction.id) ?? faction.families.find((f) => f.id === b.family)?.blockArt ?? null;
}

/** 흡수·노멀 블록 id 의 그림 키. formId = 지금 몸의 진화체 (초월자 kit 몸이면 null) */
export function traitBlockArt(faction: FactionConfig, id: string, formId: string | null = null): string | null {
  return pickBlockArt(faction, { traitId: id, family: getTrait(id).family, formId, own: traitIsFormBlock(formId, faction.id, id) });
}

/** 미리 받을 그림 주소: 이 블록들 + 계열 기본 + 그 진화체의 고유 블록·해방 */
export function blockArtUrls(faction: FactionConfig, ids: readonly (string | null | undefined)[], formId: string | null = null): string[] {
  const main = formMainTraitId(formId, faction.id);
  const keys = [
    ...[...ids, main].filter((id): id is string => !!id && TRAITS.some((t) => t.id === id)).map((id) => traitBlockArt(faction, id, formId)),
    ...faction.families.map((f) => f.blockArt),
    formRelease(formId ? tryGetForm(formId) : undefined, faction.id)?.blockArt,
  ];
  return [...new Set(keys.map(blockArtUrl).filter((u): u is string => !!u))];
}

/** 고유 블록·해방 그림 줄 (도감 상세 · 무기 능력 · 상태 화면). 고유 블록이 없는 진화체 = null, 해방은 그림이 있을 때만 */
export function ownBlockRow(faction: FactionConfig, formId: string | null | undefined): HTMLElement | null {
  const id = formMainTraitId(formId, faction.id);
  if (!id || !formId) return null;
  const row = h('div', 'bha-ownblk');
  const add = (label: string, name: string, tile: HTMLElement, gloss = ''): void => {
    const cell = h('span', 'bha-ownblk__cell');
    const text = h('span', 'bha-ownblk__text');
    text.append(h('small', '', label), h('b', '', name), ...(gloss ? [h('small', 'bha-gloss', gloss)] : []));
    cell.append(tile, text);
    row.append(cell);
  };
  const name = blockPlainName(faction.id, id, formId);
  add('고유 블록', name, blockTileEl(v2AttackKind(getTrait(id).element), traitBlockArt(faction, id, formId), 'sm'), blockGlossText(faction, id, formId));
  const rel = formRelease(tryGetForm(formId), faction.id);
  if (rel?.blockArt) add(faction.liberation.name, rel.name, blockTileEl('release', rel.blockArt, 'sm'));
  return row;
}

/** 고유 블록 이름 아래 작은 줄 '狐火 · 도깨비불' (C.1001 — 블록 상세·고유 블록 줄만, 카드·칸은 이름만). 고유 블록이 아니면 '' */
export function blockGlossText(faction: Pick<FactionConfig, 'id'>, id: string, formId: string | null | undefined): string {
  const g = formBlockGloss(formId, faction.id, id);
  return g ? `${g.ruby} · ${g.meaning}` : '';
}

export interface BlockArtUse { key: string; kind: BlockTileKind; names: string[] }

/** 쓰는 그림 전부와 그 그림이 나오는 블록 이름 (패치 툴 그림 바꾸기 목록 — 손으로 적지 않는다) */
export function blockArtUses(): BlockArtUse[] {
  const out = new Map<string, BlockArtUse>();
  const add = (key: string | null | undefined, kind: BlockTileKind, name: string): void => {
    if (!key) return;
    const u = out.get(key) ?? { key, kind, names: [] };
    if (!u.names.includes(name)) u.names.push(name);
    out.set(key, u);
  };
  for (const f of FACTIONS) {
    for (const t of TRAITS) if (t.kind === 'skill' && t.role === 'attack') add(traitBlockArt(f, t.id), v2AttackKind(t.element), traitNameWithElement(t.id, f.id));
    for (const el of Object.keys(T.phys)) add(of(T.phys, el, f.id), v2AttackKind(el), physBlockName(el, f.id) ?? el);
    for (const id of Object.keys(T.forms)) {
      const main = formMainTraitId(id, f.id);
      add(of(T.forms, id, f.id), v2AttackKind(main ? getTrait(main).element : 'normal'), formBlockText(formBlockTarget(id, f.id), f.id)?.name ?? id);
    }
    for (const r of Object.values(FORM_RELEASES)) add(r?.[f.id]?.blockArt, 'release', `${f.liberation.name} ${r?.[f.id]?.name}`);
  }
  return [...out.values()];
}
