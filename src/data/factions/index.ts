// 종족 설정 목록. C.139 (GDD 88장 14): 이 폴더의 *.json 을 빌드 때 자동으로 모은다 — 새 종족은 json 파일 하나 + 테마 CSS(theme-<theme>.css) 하나.
// 목록 순서 = 파일 이름 순(맨 앞이 시작 화면 기본 테마). 필수 필드 누락·형식 오류는 parseFactionConfig 가, 종족 id 중복은 여기서 막는다.
import { parseFactionConfig, type FactionConfig } from '../../engine/faction';
import { storyNamesErrors } from '../adventure';

const files = import.meta.glob<{ default: unknown }>('./*.json', { eager: true });

/** 파일 모음 → 종족 목록 (파일 이름 순, id 중복 금지) */
export function collectFactions(mods: Record<string, { default: unknown }>): FactionConfig[] {
  const list = Object.keys(mods)
    .sort()
    .map((path) => {
      try {
        const f = parseFactionConfig(mods[path]!.default);
        const se = storyNamesErrors(f.storyNames); // 스토리 이름 덮어쓰기 (C.930) — 챕터 데이터가 있어야 검사돼 여기서
        if (se.length) throw new Error(se.join(', '));
        return f;
      } catch (e) {
        throw new Error(`종족 설정 ${path}: ${(e as Error).message}`);
      }
    });
  const seen = new Set<string>();
  for (const f of list) {
    if (seen.has(f.id)) throw new Error(`종족 id 중복: ${f.id}`);
    seen.add(f.id);
  }
  if (list.length === 0) throw new Error('종족 설정이 하나도 없다');
  return list;
}

export const FACTIONS: readonly FactionConfig[] = collectFactions(files);

export function getFaction(id: string): FactionConfig {
  const f = FACTIONS.find((x) => x.id === id);
  if (!f) throw new Error(`알 수 없는 종족: ${id}`);
  return f;
}

/** 품목 설명용 종족 기본 이름 (C.651, 사용자 2026-12-05): 초월체 키트가 덮어쓴 리스크 게이지 이름(아이젠 '붕옥 감응도' 등) 대신
 *  종족 설정의 원래 riskGaugeName 을 쓴다 — 품목 설명은 캐릭터마다 바뀌지 않는다. 모르는 종족 id 면 받은 그대로 */
export function withBaseItemNames<F extends { id: string; riskGaugeName?: string }>(f: F): F {
  const base = FACTIONS.find((x) => x.id === f.id)?.riskGaugeName;
  return base && base !== f.riskGaugeName ? { ...f, riskGaugeName: base } : f;
}
