// 특성 칸·펫 스킨 카드 (lcdScreens.ts 에서 나눔, C.940)

import { detachAt, detachedOf, detachEffectText, detachName, getDetachTrait, ownedTraits, tierGrade, traitPlus } from '../../engine/traitShop';
import { tierChip } from '../bha/traitTier';
import { pickDialog } from '../pickDialog';
import { openTraitEnhanceList } from '../traitEnhance';
import { marketOf, type FactionConfig } from '../../engine/faction';
import { combatFactionIdOf, type SaveData } from '../../game';
import { choosePetSkin, petName } from '../../inventory';
import { petCardArt } from '../bha/pet';
import { PET_IDS } from '../../data/pets';
import { iconArt, itemCard } from '../bha/itemUi';
import { equipTrait, TRAIT_LOCKED_IN_RUN, unequipTrait } from '../../shop';
import { evolutionAbilityLines } from '../evolutionPanel';
import { button, h } from '../bha/dom';
import { showToast } from '../bha/nest';
import { abilityIdLine, type AbilityLine, type EvolutionState } from '../../engine/evolution';
import { traitCondLine } from './openItem';

/** 특성 칸 묶음 (GDD 126-1 수정 → 147~149장, C.226 · 150장 5, C.227): 진화 특성은 보기 전용(받으면 영구), 탈착 특성(특성 상점) 칸에만 [빼기],
 *  빈 칸에는 가진 탈착 특성이 있으면 [끼우기](고르기 창). 원정 중에는 잠금(버튼 흐림 + 이유 한 줄). 바꾸면 changed()(저장 + 다시 그림) */
export function abilitySlotsBlock(faction: FactionConfig, save: SaveData, changed: () => void): HTMLElement {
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
  const spare = ownedTraits(save.shared.traits).filter((id) => !det.includes(id));
  const shop = marketOf(faction).props.traitShop;
  const plusOf = (id: string): number => traitPlus(save.shared.traits, id);
  if (ownedTraits(save.shared.traits).length > 0) { // 끼우지 않은 특성도 여기서 강화한다 (GDD 5-6)
    const up = button({ label: '특성 강화', size: 'small', disabled: locked !== null, onClick: () => openTraitEnhanceList(save, changed) });
    up.dataset.act = 'detach-enhance';
    head.append(' ', up);
  }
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
      p.append(h('b', t ? `bha-tiername is-grade-${tierGrade(t.tier)}` : '', `${i + 1}칸 · ${t ? detachName(t, plusOf(dId)) : dId}`), ...(t ? [' ', tierChip(t)] : []), ` — ${t ? detachEffectText(detachAt(t, plusOf(dId))) : ''} · ${shop}`, ' ');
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
          options: [...spare].sort((a, b) => getDetachTrait(b)!.tier - getDetachTrait(a)!.tier).map((sid) => {
            const t = getDetachTrait(sid)!;
            return { key: sid, label: `${detachName(t, plusOf(sid))} · ${detachEffectText(detachAt(t, plusOf(sid)))}`, lead: tierChip(t), onPick: () => { if (equipTrait(save, sid)) changed(); } };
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
export function petSkinIds(save: SaveData, faction: FactionConfig): string[] {
  return PET_IDS.filter((id) => faction.pets.includes(id) && !!save.shared.pets.owned[id]);
}

/** 펫 스킨 카드: '기본(그 펫 그대로)' + 가진 펫마다. 누르면 그 그림을 1번째 칸 펫 겉모습으로 (능력은 그대로) */
export function petSkinCards(save: SaveData, faction: FactionConfig, ids: string[], changed: () => void): HTMLElement[] {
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
