// 상점·보관함 스킨 '기기' 하위 탭 (GDD 99장 3, C.163): 실제 기기 디자인만 — 기본(그림 없는 기본형) + 가진 정식 기기(사신대행증·11번대 …).
// 옛 기기 껍데기 색(shell)·견본·시험 기기는 skinListed 로 뺀다. 카드 = 기기 앞면 미리보기, 누르면 바로 장착(✓ 착용 중). 종족 무관 — 이름은 데이터에서.
import { thumbOf } from '../../data/art/thumbs';
import { cosmeticName, deviceArt, skinListed, sourceNote } from '../../data/shop';
import type { FactionConfig } from '../../engine/faction';
import type { SaveData } from '../../game';
import { ownedDeviceDesigns, unwearCategory, wearCosmetic } from '../../shop';
import { iconArt, imageArt, itemCard } from './itemUi';

const BASE = (import.meta as { env?: { BASE_URL?: string } }).env?.BASE_URL ?? '/';

export interface DeviceEntry {
  /** null = 기본형(기기 벗기) */
  id: string | null;
  name: string;
  note: string;
  /** 앞면 그림 경로 (기본형은 null) */
  front: string | null;
}

/** 기기 탭에 보일 것 (순수에 가까움: 세이브·그림 목록만 읽는다). 맨 앞 = 기본 */
export function deviceEntries(save: Pick<SaveData, 'shared'>, faction: FactionConfig, files?: readonly string[]): DeviceEntry[] {
  return [
    { id: null, name: '기본', note: '기본 제공', front: null },
    ...ownedDeviceDesigns(save, files).filter(skinListed).map((c) => ({ id: c.id, name: cosmeticName(c, faction), note: sourceNote(c), front: deviceArt(c, files)?.front ?? null })),
  ];
}

/** 기기 카드들: 지금 입은 기기는 ✓ 착용 중. 고르면 바로 입고 changed() (저장·화면 다시 그리기는 부르는 쪽) */
/** 기기 스킨 카드 그림 주소 (C.886 — 큰 그림이라 보이는 부분 상자를 한가할 때 미리 잰다) */
export function deviceCardUrls(save: Pick<SaveData, 'shared'>, faction: FactionConfig): string[] {
  return deviceEntries(save, faction).flatMap((e) => (e.front ? [`${BASE}${thumbOf(e.front)}`] : []));
}

export function deviceCards(save: SaveData, faction: FactionConfig, changed: () => void): HTMLElement[] {
  const cur = save.wear.device ?? null;
  return deviceEntries(save, faction).map((e) => {
    const worn = e.id === cur;
    return itemCard({
      id: e.id ?? 'device-basic', name: e.name, detail: e.note,
      // 카드 그림 = 구운 작은 그림 (C.887 — 원본 670만 화소가 카드에선 0.01MP 로 보였다. 없으면 원본)
      art: e.front ? imageArt(`${BASE}${thumbOf(e.front)}`) : iconArt('i-frame'),
      badge: worn ? '✓ 착용 중' : undefined,
      state: worn ? 'worn' : undefined,
      onClick: () => {
        if (worn) return;
        if (e.id === null) unwearCategory(save, 'device');
        else if (!wearCosmetic(save, e.id)) return;
        changed(); // 장착 알림은 뺐다 (GDD 233장 5) — 카드 '✓ 착용 중'·기기 모습이 바뀐다
      },
    });
  });
}
