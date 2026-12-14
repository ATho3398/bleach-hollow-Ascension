// 속성 스킨 숨은 조건 (GDD 15절 '속성 스킨', C.850): 스킨 데이터 unlockElement 가 있는 스킨은 그 속성 누적 흡수 수(진화 상태 lifeElementAbsorbs)가
// 기준(BALANCE.provisional.skinUnlock.elementAbsorbs)에 닿으면 홈에 왔을 때 얻는다. 어떤 스킨이 있는지는 스킨 데이터(종족 필드)에서만 — 종족 분기 없음. 순수(DOM 없음).
import { skinsFor, type SkinDef } from '../data/skins';
import { skinItemId } from '../data/shop';
import { BALANCE } from '../config/balance';

/** 숨은 조건 스킨인가 (스킨 탭에서 못 얻은 동안 '???' 칸) */
export function isSecretSkin(s: Pick<SkinDef, 'unlockElement'> | undefined): boolean {
  return typeof s?.unlockElement === 'string';
}

/** 이 종족의 숨은 조건 스킨 */
export function secretSkinsFor(factionId: string): SkinDef[] {
  return skinsFor(factionId).filter(isSecretSkin);
}

/** 지금 조건을 채웠지만 아직 보유하지 않은 스킨 (데이터 순서) */
export function skinUnlocksDue(factionId: string, life: Readonly<Record<string, number>> | undefined, owned: readonly string[], need: number = BALANCE.provisional.skinUnlock.elementAbsorbs): SkinDef[] {
  return secretSkinsFor(factionId).filter((s) => (life?.[s.unlockElement!] ?? 0) >= need && !owned.includes(skinItemId(s.id)));
}
