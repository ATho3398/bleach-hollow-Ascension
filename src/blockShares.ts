// 블록 칸별 등장 확률 (GDD 7-6·8-3): 원정 전투와 같은 출현표(spawnTableOf)에서 칸 하나하나의 몫을 읽는다. 화면 표시·끼우기 전후 비교용
import { BALANCE } from './config/balance';
import { slotKind, seatTraitId, type BuildState } from './engine/absorb';
import { spawnTableOf } from './engine/combat';
import { getTrait } from './data/traits';
import type { SaveData } from './game';
import { expeditionParamsOf } from './home';

/** 칸마다 등장 확률(0~1, 폭주 블록을 뺀 블록들 가운데). 전용 블록만 쓰는 초월자 몸은 null — 칸이 전투에 안 쓰인다. build 를 넘기면 그 배치로 */
export function cellShares(save: SaveData, build: BuildState = save.build): number[] | null {
  const p = expeditionParamsOf(build === save.build ? save : { ...save, build });
  if (p.kit) return null;
  const entries = spawnTableOf(p).entries.filter((e) => e.kind === 'skill');
  const sum = entries.reduce((a, e) => a + e.chance, 0);
  const equipped = new Set(p.skills.map((s) => s.id));
  return build.slots.map((id, i) => {
    const kind = slotKind(build, i);
    const hit = kind === 'main' || kind === 'block' ? entries.find((e) => e.source?.id === id)
      : kind === 'basic' ? entries.find((e) => !equipped.has(e.source?.id ?? '') && e.family === getTrait(seatTraitId(build, i)!).family) : undefined;
    return hit && sum > 0 ? hit.chance / sum : 0;
  });
}

/** 메인 블록 확률 옵션 설명 한 줄 (GDD 7-6): 지금 메인 블록 등장 %와 상한. 메인 블록이 없는 몸이면 안 듣는다는 안내 */
export function mainShareNote(save: SaveData): string {
  const now = save.build.main ? cellShares(save)?.[0] : undefined;
  return now === undefined ? '메인 블록이 없어 메인 블록 확률은 효과 없음'
    : `지금 메인 블록 등장 ${Math.round(now * 1000) / 10}% (최대 ${Math.round(BALANCE.provisional.blockPool.mainShareMax * 100)}%)`;
}
