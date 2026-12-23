// 칭호 조건 글 (GDD 11-3): 데이터의 판정(titles.json condition)에서 바로 만든다 — 글과 판정이 어긋나지 않게 따로 적지 않는다. 이름은 종족 설정에서 읽는다
import { chapterName, getChapter } from './data/adventure';
import { bossName } from './data/bosses';
import type { TitleDef } from './data/schema';
import { towerLabels, type FactionConfig } from './engine/faction';
import { fixParticles } from './engine/josa';

/** 조건 한 줄. 히든 칭호는 해금 뒤에도 비공개라 null */
export function titleConditionText(def: Pick<TitleDef, 'hidden' | 'condition'>, faction: FactionConfig): string | null {
  const c = def.condition;
  if (def.hidden || !c) return null;
  switch (c.type) {
    case 'rankReached':
      return fixParticles(`${faction.rankBattleName}에서 이겨 ${faction.rankNames[c.rank - 1]}${c.rank > 1 ? ' 이상' : ''}이(가) 됩니다.`);
    case 'trainingCompleted':
      return fixParticles(`수련장에서 ${faction.training.title}을(를) 완료합니다.`);
    case 'transcendentsCollected':
      return `붕옥 합체로 서로 다른 초월자 ${c.min}명을 얻습니다.`;
    case 'chapterBossCleared': {
      const ch = getChapter(c.chapter);
      const last = ch?.stages[ch.stages.length - 1];
      return ch && last ? `스토리 모험 ${ch.no}챕터 '${chapterName(ch, faction.storyNames)}'의 보스(${last.id} 스테이지)를 일반 난이도로 이깁니다.` : null;
    }
    case 'bossDefeated':
      return fixParticles(`모험에서 보스 '${bossName(c.bossId, faction.id)}'을(를) 이깁니다.`);
    case 'towerFloorCleared':
      return `${towerLabels(faction).name} ${c.floor}층을 클리어합니다.`;
    default:
      return null;
  }
}
