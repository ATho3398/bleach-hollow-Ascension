// 스토리 모험 3챕터 보스 첫 처치 표시 (C.734 — 옛 '스토리 전부 클리어', GDD 243장 1): 붕옥 등장·두 번째 트랙·공명 조건을 테스트에서 채운다.
// 그 종족의 캐릭터 트랙(지금·쉬는 트랙)의 모험 기록에 1~3챕터 스테이지 일반 클리어를 적는다. 그 종족 트랙이 아직 없으면 아무것도 안 한다
import { BALANCE } from '../../src/config/balance';
import { CHAPTERS } from '../../src/data/adventure';
import { DIFF_BIT } from '../../src/engine/adventure';
import type { SaveData } from '../../src/game';

export function clearStory(s: Pick<SaveData, 'factionId' | 'adventure' | 'otherTracks'> & Partial<Pick<SaveData, 'transcendentId'>>, factionId: string = s.factionId, through: number = BALANCE.provisional.adventure.unlockChapter.track): void {
  for (const t of [s, ...s.otherTracks]) {
    if (t.transcendentId || t.factionId !== factionId) continue;
    for (const c of CHAPTERS.slice(0, through)) for (const st of c.stages) t.adventure.cleared[st.id] = (t.adventure.cleared[st.id] ?? 0) | DIFF_BIT.normal;
  }
}
