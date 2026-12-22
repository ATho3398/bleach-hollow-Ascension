// 앱 화면 흐름의 짧은 표기 (app.ts 에서 나눔, C.940)

import { getFaction } from '../../data/factions';
import { TITLES, titleName } from '../../data/titles';
import type { AutoRunStop } from '../../engine/expedition';
import type { FactionConfig } from '../../engine/faction';
import { type SaveData, combatFactionIdOf } from '../../game';
import { combatEvolutionOf } from '../../engine/evolution';
import { withKitRiskName } from '../../engine/transcendKit';

/** 트랙의 종족 설정 (GDD 12-4 v6.050): 초월자 데이터가 리스크 게이지 이름을 덮으면(아이젠 '붕옥 감응도' v6.052) 그 이름으로 — 기반·종족과 상관없음 */
export function trackFaction(save: Pick<SaveData, 'factionId' | 'transcendentId'>): FactionConfig {
  return withKitRiskName(getFaction(save.factionId), save.transcendentId);
}

/** 전투 화면 기반 표시 (GDD 12-4 v6.037, C.436): 블록·계열·해방 이름 = 고른 전투 기반의 종족 설정, 해방 컷인 진화체 = 기반 진화체 */
export function battleBasis(save: SaveData): { combatFaction: FactionConfig; formId: string | null } {
  return { combatFaction: getFaction(combatFactionIdOf(save)), formId: combatEvolutionOf(save.evolution).formId };
}
/** 방이 뜬 뒤 그림 미리 디코드를 시작하기까지 (ms) — 방 그림·대기 보상 창을 먼저 (C.883) */
export const ROOM_PREDECODE_DELAY_MS = 1500;

/** 칭호 id → 종족별 표기 이름 */
export function titleLabel(id: string, factionId: string): string {
  const t = TITLES.find((x) => x.id === id);
  return t ? titleName(t, factionId) : id;
}

/** 자동 진행 종료 사유 한 줄 (GDD 6-17 자동 ④, C.864 — 문구 provisional) */
export const AUTO_STOP_TEXT: Record<AutoRunStop, string> = {
  defeated: '쓰러짐',
  'bag-full': '가방이 가득 참',
  evolve: '진화 조건 충족',
};
export const AUTO_STOP_CARE = '둥지 돌봄 필요';
