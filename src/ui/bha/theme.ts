// 종족 테마 (HANDOFF 3, CLAUDE.md 규칙 2): 종족 설정의 theme 값을 루트 data-bha-theme 에 넣는다. 종족 id 로 분기하지 않는다.
import type { FactionConfig } from '../../engine/faction';

export function applyTheme(faction: Pick<FactionConfig, 'theme'>, doc: Document = document): void {
  doc.documentElement.dataset.bhaTheme = faction.theme;
}

/**
 * 화면 스킨 (GDD 14-1 v6.507, 사용자 2026-12-10 "패치 해볼래" — 픽셀 스킨 시안 docs/design/pixel-skin-draft 승인): 루트 data-bha-skin.
 * 'pixel' = src/ui/bha/pixel-skin.css (DOM·자리는 그대로, 모양만 도트 — 색은 테마·꾸밈 토큰 그대로). 지금은 전투 위 줄·블록 바 + 기기 밖 여백 무늬.
 * 종족과 무관(종족 차이는 테마 토큰으로만)
 */
export const UI_SKIN = 'pixel';
export function applySkin(doc: Document = document): void {
  doc.documentElement.dataset.bhaSkin = UI_SKIN;
}
