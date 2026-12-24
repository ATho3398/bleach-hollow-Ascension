// 번호 보유자 임시 그림 (GDD 11-2, provisional): 전용 그림이 없어 같은 속성·패턴의 적 그림을 빌린다. 사람(내 종족에 따라 종족이 바뀌는 보유자)은 종족 변형 외형.
// 전용 그림(enemy-rank-holder-*.png)을 넣으면 그것이 먼저다. 종족 id 분기 없음 — 종족은 보유자 데이터 race 칸에서 읽는다
import { enemyPatternKind } from '../enemies';
import { raceOf, VARIANT_RACES } from '../enemies/races';
import { enemyArtKey, findArtFile } from '../art/files';
import type { RankHolderDef } from './index';

/** 이 보유자를 그릴 때 쓸 적 그림 id */
export function holderLookId(h: RankHolderDef, factionId: string): string {
  if (findArtFile(enemyArtKey(h.id))) return h.id;
  const base = `${h.element}-${enemyPatternKind(h)}`;
  const race = raceOf(h, factionId);
  return VARIANT_RACES.includes(race) ? `${base}@${race}` : base;
}
