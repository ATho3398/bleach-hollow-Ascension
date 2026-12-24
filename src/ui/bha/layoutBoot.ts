// 게임이 켜질 때 배치 얹기 (C.978, GDD 17-5): 저장소의 배치 파일 → 종족 설정 위에. 패치 툴 [내 게임에서 해보기] 탭이면 이 브라우저의 편집본과 바꿀 그림을 얹는다.
// 평소 게임은 툴 저장본을 읽지 않는다. 세이브는 건드리지 않는다.
import committed from '../../config/patch/layout.json';
import { patchTryOn, tryExtra } from '../../config/patch/tryout';
import { FACTIONS } from '../../data/factions';
import { applyDraft, LAYOUT_STORE_KEY, loadDraft } from './layoutDraft';
import { diffLayout, parseLayout } from './layoutFile';

export async function startLayout(): Promise<void> {
  let trying = false;
  try {
    const file = parseLayout(committed);
    trying = patchTryOn();
    const mine = trying && localStorage.getItem(LAYOUT_STORE_KEY) ? loadDraft() : null;
    if (mine) tryExtra.n += diffLayout(file, mine).length;
    applyDraft(mine ?? file, FACTIONS);
  } catch (e) {
    console.warn('[배치] 배치 파일을 못 읽어 처음 배치로 켠다', e);
  }
  if (!trying) return;
  try {
    const m = await import('../../config/patch/tryArt');
    tryExtra.n += m.applyPics(await m.readPics());
  } catch (e) {
    console.warn('[그림] 해볼 그림을 못 읽었다', e);
  }
}
