// 방에서 보이는 맡겨 둔 수련 (GDD 8-9 v6.725): 수련장 물건 이름표 자리에 남은 시간만 작게, 캐릭터는 가끔 이미 있는 공격·특수 동작.
import type { SaveData } from '../game';
import type { AnimPlayer } from './bha/animPlayer';
import { anyWindowOpen } from './bha/windowState';
import { watchTraining } from './trainingTimer';

/** 동작 사이 간격(ms) */
const MOVE_MS = 6000;

export function trainingInRoom(main: HTMLElement, save: SaveData, altar: HTMLElement | undefined, altarName: string, anim: AnimPlayer | null | undefined, done: () => void): void {
  const tag = altar?.querySelector('.bha-prop__tag');
  watchTraining(main, save, (text) => {
    if (!tag || !altar) return;
    tag.textContent = `수련 ${text}`;
    altar.dataset.trainRemain = text;
    altar.setAttribute('aria-label', `${altarName}, 수련 남은 시간 ${text}`);
  }, done, 3);
  const n = save.nest;
  if (!save.training.active || !anim || n.tired || n.weakened) return; // 지친 몸은 지친 자세 그대로
  const moves = (['attack', 'skill'] as const).filter((a) => anim.has(a));
  let i = 0;
  const timer = window.setInterval(() => {
    if (!main.isConnected || !save.training.active) return window.clearInterval(timer);
    if (moves.length > 0 && !anyWindowOpen()) anim.play(moves[i++ % moves.length]!, { onEnd: () => anim.stop() });
  }, MOVE_MS);
}
