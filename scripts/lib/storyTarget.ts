// 스토리 첫 시도 승률 목표 (GDD 7-16, C.958 — 수치 = balance adventure.storyTarget): 챕터 첫 스테이지 first → 보스 앞 스테이지 last 로 고르게 내려가고, 챕터 보스는 boss
import { BALANCE } from '../../src/config/balance';
import { CHAPTERS } from '../../src/data/adventure';

export function storyTargetOf(id: string): number {
  const c = CHAPTERS.find((x) => x.stages.some((s) => s.id === id))!;
  const t = BALANCE.provisional.adventure.storyTarget[c.no]!;
  const i = c.stages.findIndex((s) => s.id === id), n = c.stages.length;
  return i === n - 1 ? t.boss : t.first + ((t.last - t.first) * i) / Math.max(1, n - 2);
}
