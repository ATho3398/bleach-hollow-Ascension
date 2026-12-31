// 성장 안내의 순수 계산 (Q-1, C.29 → C.47): 원정 결과 성장 요약. 엔진·수치는 읽기만 한다.
// 진화 타이밍은 숨긴다(GDD 20-5 v4.1): 남은 걸음·후보는 보이지 않고, 귀환해서 진화했을 때만 그 사실을 알린다.

export interface GrowthInput {
  newTraits: number;
  /** 귀환하며 진화했으면 새 진화체 이름, 아니면 null */
  evolvedTo: string | null;
  /** 걸음은 채웠지만 첫 진화 관문(챕터 클리어)에 걸려 기다리는 중이면 안내 문구 (C.848, GDD 8-1 v6.563) */
  evolveGate?: string | null;
  /** 이번 원정에서 새로 해금된 칭호 이름 */
  newTitles: string[];
  /** 이번 모험에서 흡수로 자란 전투력 전·후 (C.1006) — 화면은 바뀌었을 때만 한 줄 */
  power?: { from: number; to: number };
  /** 이 귀환으로 사망했다(빈사 중 패배·탈진, GDD 3-6) — 결과 문구를 '빈사'가 아니라 사망으로 (C.511) */
  died?: boolean;
}

/** 결과 화면 진화 안내 (GDD 176장 6): 진화체 이름은 둥지 진화 연출에서 처음 보이고, 결과에선 변화만 알린다 */
export const EVOLVE_HINT = '곧 진화합니다';

/** 첫 진화 관문 안내 (C.848, GDD 8-1 v6.563): 걸음을 채웠는데 그 챕터를 아직 못 깼을 때 — 결과 화면·원정 진화 임박 말풍선 */
export const evolveGateHint = (chapter: number): string => `${chapter}챕터 클리어 후 진화`;

/** 원정 결과 맨 위 성장 요약: 사실만 짧게. 귀환·패배 구분 없이 같은 항목.
 *  진화는 여기 넣지 않는다 (GDD 176장 6: 맨 위 줄은 노란 알림 띠에 가려지고 이름이 연출 전에 먼저 보였다) — 결과 왼쪽 열 EVOLVE_HINT */
export function growthLines(g: GrowthInput): string[] {
  const lines = [g.newTraits > 0 ? `새 블록 ${g.newTraits}개` : '새 블록 없음'];
  if (g.newTitles.length > 0) lines.push(`새 칭호 ${g.newTitles.map((n) => `「${n}」`).join(' ')}`);
  return lines;
}
