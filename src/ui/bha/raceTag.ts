// 적 종족 글자 (GDD 6-7, 7-4): 전투 화면 적 이름 옆 작은 글자. 색은 기존 글자 색 토큰만
import { enemyRaceName } from '../../data/enemies/races';
import type { EnemyDef } from '../../data/schema';

export function raceTag(def: Pick<EnemyDef, 'race'>, factionId: string): HTMLElement {
  const el = document.createElement('span');
  el.className = 'bha-racetag';
  el.textContent = enemyRaceName(def, factionId);
  return el;
}
